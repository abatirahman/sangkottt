/* sangkottt. — galeri: acak per kunjungan, muat per batch, penampil foto, caption, unduh, hapus. */
(() => {
  "use strict";
  const { $, sb, config } = SK;
  const { TABLE, BUCKET } = config;
  const BATCH = 12;

  const grid = $("#gGrid");
  const statusEl = $("#gStatus");
  const sentinel = $("#gSentinel");

  const S = { ids: [], cursor: 0, photos: [], loading: false, done: true, idx: -1 };

  /* ---------- util ---------- */
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function setStatus(text, retry) {
    statusEl.textContent = text || "";
    if (retry) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.textContent = "Coba lagi";
      b.addEventListener("click", retry);
      statusEl.appendChild(b);
    }
  }
  function isMissingColumn(err) {
    const m = ((err && err.message) || "") + " " + ((err && err.code) || "");
    return /caption/i.test(m) && /(column|PGRST204|42703)/i.test(m);
  }

  /* ---------- data ---------- */
  async function fetchAllIds() {
    const ids = [];
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb.from(TABLE).select("id").order("id").range(from, from + PAGE - 1);
      if (error) throw error;
      ids.push(...data.map((r) => r.id));
      if (data.length < PAGE) break;
    }
    return ids;
  }

  async function init() {
    if (!sb) {
      setStatus("Galeri belum bisa dimuat. Muat ulang halaman ya.");
      return;
    }
    setStatus("Memuat foto...");
    try {
      S.ids = shuffle(await fetchAllIds()); // diacak sekali per kunjungan
      S.cursor = 0;
      S.done = S.ids.length === 0;
      S.photos = [];
      grid.replaceChildren();
      if (S.done) {
        renderEmpty();
        setStatus("");
        return;
      }
      await loadMore();
    } catch (err) {
      console.error(err);
      setStatus("Galeri belum bisa dimuat.", init);
    }
  }

  async function loadMore() {
    if (S.loading || S.done || SK.state.navJumping) return;
    const batch = S.ids.slice(S.cursor, S.cursor + BATCH);
    if (!batch.length) {
      S.done = true;
      return;
    }
    S.loading = true;
    setStatus("Memuat foto...");
    try {
      const { data, error } = await sb.from(TABLE).select("*").in("id", batch);
      if (error) throw error;
      const byId = new Map(data.map((r) => [r.id, r]));
      const rows = batch.map((id) => byId.get(id)).filter(Boolean); // urutan sesuai acakan
      S.cursor += batch.length;
      S.done = S.cursor >= S.ids.length;
      const start = S.photos.length;
      S.photos.push(...rows);
      grid.append(...rows.map((p, k) => makeItem(p, start + k)));
      setStatus("");
    } catch (err) {
      console.error(err);
      setStatus("Gagal memuat foto.", loadMore);
    } finally {
      S.loading = false;
      if (!S.done && !SK.state.navJumping) {
        // cek ulang kalau sentinel masih di bawah/dekat layar setelah batch masuk
        io.unobserve(sentinel);
        io.observe(sentinel);
      }
    }
  }

  const io =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting && e.boundingClientRect.top >= -20)) loadMore();
          },
          { rootMargin: "0px 0px 600px 0px" },
        )
      : { observe() {}, unobserve() {} };
  io.observe(sentinel);

  /* ---------- render ---------- */
  function altFor(p, i) {
    return p.caption ? p.caption : `Foto kenangan sangkottt ke-${i + 1}`;
  }
  function makeItem(p, i) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "g-item";
    b.dataset.id = String(p.id);
    const img = new Image();
    img.decoding = "async";
    img.loading = "lazy";
    img.alt = altFor(p, i);
    img.addEventListener(
      "load",
      () => {
        if (img.naturalWidth > img.naturalHeight * 1.05) b.classList.add("is-wide");
        img.classList.add("is-loaded");
      },
      { once: true },
    );
    img.addEventListener("error", () => img.classList.add("is-loaded"), { once: true });
    img.src = p.url;
    b.setAttribute("aria-label", "Buka foto: " + img.alt);
    b.appendChild(img);
    return b;
  }
  function renderAll() {
    grid.replaceChildren(...S.photos.map(makeItem));
    if (!S.photos.length) renderEmpty();
  }
  function renderEmpty() {
    const d = document.createElement("p");
    d.className = "g-empty";
    d.textContent = SK.state.authed ? "Belum ada foto. Yuk unggah momen pertama!" : "Belum ada foto di sini.";
    grid.replaceChildren(d);
  }

  grid.addEventListener("click", (e) => {
    const item = e.target.closest(".g-item");
    if (!item) return;
    const i = S.photos.findIndex((p) => String(p.id) === item.dataset.id);
    if (i > -1) openViewer(i);
  });

  /* ---------- penampil ---------- */
  const V = {
    dlg: $("#viewer"),
    img: $("#vImg"),
    stage: $("#vStage"),
    count: $("#vCount"),
    caption: $("#vCaption"),
    meta: $("#vMeta"),
    editForm: $("#vEditForm"),
    editInput: $("#vEditInput"),
    editError: $("#vEditError"),
    editSave: $("#vEditSave"),
  };
  const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" });

  function current() {
    return S.photos[S.idx];
  }
  function renderViewer(swap) {
    const p = current();
    if (!p) return;
    const apply = () => {
      V.img.src = p.url;
      V.img.alt = altFor(p, S.idx);
      V.img.classList.remove("is-swapping");
    };
    if (swap) {
      V.img.classList.add("is-swapping");
      setTimeout(apply, 90);
    } else apply();
    V.count.textContent = `${S.idx + 1} dari ${Math.max(S.ids.length, S.photos.length)}`;
    V.caption.textContent = p.caption || "";
    V.meta.textContent = !p.caption && SK.state.authed ? "Belum ada caption." : p.created_at ? "Diunggah " + dateFmt.format(new Date(p.created_at)) : "";
    closeEdit();
    // siapkan foto tetangga
    [S.idx + 1, S.idx - 1].forEach((n) => {
      const q = S.photos[n];
      if (q) new Image().src = q.url;
    });
    if (S.idx >= S.photos.length - 3) loadMore();
  }
  function openViewer(i) {
    S.idx = i;
    renderViewer(false);
    SK.openDialog(V.dlg);
    $("#vClose").focus();
  }
  async function step(d) {
    if (!S.photos.length) return;
    if (d > 0 && S.idx >= S.photos.length - 1 && !S.done) await loadMore();
    S.idx = (S.idx + d + S.photos.length) % S.photos.length;
    renderViewer(true);
  }
  $("#vClose").addEventListener("click", () => V.dlg.close());
  $("#vPrev").addEventListener("click", () => step(-1));
  $("#vNext").addEventListener("click", () => step(1));
  V.dlg.addEventListener("keydown", (e) => {
    if (e.target.closest("textarea")) return;
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });
  V.dlg.addEventListener("close", () => {
    V.img.removeAttribute("src");
  });

  // geser (swipe) di layar sentuh
  let sx = 0,
    sy = 0,
    dx = 0,
    tracking = false;
  V.stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".v-nav")) return;
    tracking = true;
    sx = e.clientX;
    sy = e.clientY;
    dx = 0;
  });
  V.stage.addEventListener("pointermove", (e) => {
    if (!tracking) return;
    dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8 && e.pointerType !== "mouse") {
      V.img.style.transform = `translateX(${dx * 0.35}px)`;
    }
  });
  const endSwipe = (e) => {
    if (!tracking) return;
    tracking = false;
    const dy = (e.clientY || sy) - sy;
    V.img.style.transform = "";
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };
  V.stage.addEventListener("pointerup", endSwipe);
  V.stage.addEventListener("pointercancel", () => {
    tracking = false;
    V.img.style.transform = "";
  });

  /* ---------- unduh ---------- */
  function fileNameFor(p) {
    const ext = ((p.path || p.url || "").split("?")[0].split(".").pop() || "jpg").toLowerCase().slice(0, 5);
    return `sangkottt-${String(p.id).slice(0, 8)}.${ext}`;
  }
  async function downloadPhoto(p) {
    const name = fileNameFor(p);
    // Utama: Supabase Storage ?download=<nama> → header Content-Disposition: attachment.
    // Jalan di mobile & desktop, lintas-origin, tanpa CORS.
    if (/\/storage\/v1\/object\/public\//.test(p.url)) {
      const a = document.createElement("a");
      a.href = p.url + (p.url.includes("?") ? "&" : "?") + "download=" + encodeURIComponent(name);
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      SK.toast("Foto lagi diunduh...");
      return;
    }
    // Cadangan: URL di luar Supabase → fetch ke Blob.
    try {
      const res = await fetch(p.url);
      if (!res.ok) throw new Error(res.status);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      SK.toast("Foto tersimpan.", "ok");
    } catch (err) {
      console.error(err);
      SK.toast("Gagal mengunduh foto. Coba lagi ya.", "error");
    }
  }
  $("#vDownload").addEventListener("click", () => current() && downloadPhoto(current()));

  /* ---------- caption ---------- */
  function openEdit() {
    const p = current();
    if (!p || !SK.state.authed) return;
    V.editInput.value = p.caption || "";
    V.editError.textContent = "";
    V.editForm.hidden = false;
    V.caption.hidden = true;
    V.editInput.focus();
  }
  function closeEdit() {
    V.editForm.hidden = true;
    V.caption.hidden = false;
  }
  $("#vEdit").addEventListener("click", openEdit);
  $("#vEditCancel").addEventListener("click", closeEdit);
  V.editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = current();
    if (!p) return;
    const value = V.editInput.value.trim();
    V.editError.textContent = "";
    V.editSave.disabled = true;
    try {
      const { data, error } = await sb.from(TABLE).update({ caption: value || null }).eq("id", p.id).select("id");
      if (error) {
        if (isMissingColumn(error)) {
          V.editError.textContent = "Kolom caption belum ada di database. Jalankan SQL migrasinya dulu.";
        } else {
          V.editError.textContent = "Caption belum tersimpan. Pastikan aksesmu masih terbuka, lalu coba lagi.";
          console.error(error);
        }
        return;
      }
      if (!data || !data.length) {
        V.editError.textContent = "Nggak ada yang berubah. Akses kamu mungkin sudah kedaluwarsa. Buka akses lagi ya.";
        return;
      }
      p.caption = value || null;
      const item = grid.querySelector(`.g-item[data-id="${CSS.escape(String(p.id))}"] img`);
      if (item) item.alt = altFor(p, S.idx);
      renderViewer(false);
      SK.toast("Caption tersimpan.", "ok");
    } catch (err) {
      console.error(err);
      V.editError.textContent = "Ada kendala jaringan. Coba lagi ya.";
    } finally {
      V.editSave.disabled = false;
    }
  });

  /* ---------- hapus ---------- */
  $("#vDelete").addEventListener("click", async () => {
    const p = current();
    if (!p || !SK.state.authed) return;
    const ok = await SK.confirm({
      title: "Hapus foto ini?",
      text: "Fotonya hilang dari galeri dan nggak bisa dikembalikan.",
      ok: "Ya, hapus",
    });
    if (!ok) return;
    try {
      // hapus baris dulu (yang kelihatan), baru file-nya
      const { data, error } = await sb.from(TABLE).delete().eq("id", p.id).select("id");
      if (error || !data || !data.length) {
        console.error(error);
        SK.toast("Foto belum terhapus. Pastikan aksesmu masih terbuka.", "error");
        return;
      }
      const { error: sErr } = await sb.storage.from(BUCKET).remove([p.path]);
      if (sErr) {
        console.error(sErr);
        SK.toast("Foto sudah hilang dari galeri, tapi file aslinya belum terhapus dari penyimpanan.", "error", 6000);
      } else {
        SK.toast("Foto dihapus.", "ok");
      }
      removeLocal(p.id);
    } catch (err) {
      console.error(err);
      SK.toast("Gagal menghapus foto. Coba lagi ya.", "error");
    }
  });

  function removeLocal(id) {
    const key = String(id);
    const pi = S.photos.findIndex((p) => String(p.id) === key);
    if (pi > -1) S.photos.splice(pi, 1);
    const ii = S.ids.findIndex((x) => String(x) === key);
    if (ii > -1) {
      S.ids.splice(ii, 1);
      if (ii < S.cursor) S.cursor--;
    }
    renderAll();
    if (!S.photos.length) {
      V.dlg.close();
      return;
    }
    S.idx = Math.min(S.idx, S.photos.length - 1);
    renderViewer(false);
  }

  /* ---------- dipakai modul unggah ---------- */
  SK.gallery = {
    addPhotos(rows) {
      S.photos.unshift(...rows);
      S.ids.unshift(...rows.map((r) => r.id));
      S.cursor += rows.length;
      renderAll();
    },
  };

  SK.onAuth(() => {
    if (S.done && !S.photos.length) renderEmpty();
    if (V.dlg.open) renderViewer(false);
  });

  init();
})();
