/* sangkottt. — unggah foto: kompres di browser, caption opsional, unggah ke Storage + tabel photos. */
(() => {
  "use strict";
  const { $, sb, config } = SK;
  const { TABLE, BUCKET } = config;

  const MAX_SIDE = 2000;
  const QUALITY = 0.82;
  const MAX_FILE_MB = 30;
  const MAX_FILES = 20;

  const dlg = $("#uploadDialog");
  const input = $("#fileInput");
  const list = $("#upList");
  const errEl = $("#upError");
  const progEl = $("#upProgress");
  const submit = $("#upSubmit");
  const pick = $("#pickBtn");

  let queue = []; // {key, file, url, caption, state, stateText}
  let busy = false;
  let seq = 0;

  /* ---------- kompres ---------- */
  function loadImageEl(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("decode"));
      };
      img.src = url;
    });
  }
  function toBlob(canvas, type, q) {
    return new Promise((resolve) => canvas.toBlob(resolve, type, q));
  }
  async function compress(file) {
    // GIF/SVG dibiarkan apa adanya
    if (/^image\/(gif|svg)/.test(file.type)) return { blob: file, type: file.type, ext: file.type.split("/")[1].replace("svg+xml", "svg") };
    let bmp;
    try {
      bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bmp = await loadImageEl(file); // cadangan; browser modern sudah menghormati EXIF
    }
    const w = bmp.width || bmp.naturalWidth;
    const h = bmp.height || bmp.naturalHeight;
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(bmp, 0, 0, cw, ch);
    if (bmp.close) bmp.close();

    let blob = await toBlob(canvas, "image/webp", QUALITY);
    if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", QUALITY);
    if (!blob) throw new Error("encode");
    const type = blob.type;
    // kalau hasilnya malah lebih besar & ukurannya sudah pas, pakai file asli
    if (scale === 1 && blob.size >= file.size && /^image\/(jpeg|webp|png)$/.test(file.type)) {
      return { blob: file, type: file.type, ext: file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1] };
    }
    return { blob, type, ext: type === "image/webp" ? "webp" : "jpg" };
  }

  /* ---------- antrean ---------- */
  function revokeAll() {
    queue.forEach((q) => URL.revokeObjectURL(q.url));
  }
  function render() {
    list.replaceChildren(
      ...queue.map((q) => {
        const li = document.createElement("li");
        li.className = "up-item";
        const img = document.createElement("img");
        img.src = q.url;
        img.alt = "Pratinjau " + q.file.name;
        const meta = document.createElement("div");
        meta.className = "up-meta";
        const name = document.createElement("span");
        name.className = "up-name";
        name.textContent = q.file.name;
        const cap = document.createElement("input");
        cap.type = "text";
        cap.className = "cap";
        cap.maxLength = 300;
        cap.placeholder = "Caption (opsional)";
        cap.value = q.caption;
        cap.disabled = busy;
        cap.setAttribute("aria-label", "Caption untuk " + q.file.name);
        cap.addEventListener("input", () => (q.caption = cap.value));
        meta.append(name, cap);
        if (q.stateText) {
          const st = document.createElement("span");
          st.className = "up-state " + (q.state === "error" ? "is-error" : q.state === "ok" ? "is-ok" : "");
          st.textContent = q.stateText;
          meta.append(st);
        }
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "icon-btn";
        rm.setAttribute("aria-label", "Buang " + q.file.name);
        rm.disabled = busy;
        rm.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-x"/></svg>';
        rm.addEventListener("click", () => {
          URL.revokeObjectURL(q.url);
          queue = queue.filter((x) => x !== q);
          render();
        });
        li.append(img, meta, rm);
        return li;
      }),
    );
    submit.disabled = busy || !queue.length;
    pick.disabled = busy;
  }

  function addFiles(fileList) {
    errEl.textContent = "";
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    const rejected = fileList.length - incoming.length;
    const msgs = [];
    if (rejected) msgs.push(`${rejected} file dilewati karena bukan foto.`);
    for (const f of incoming) {
      if (queue.length >= MAX_FILES) {
        msgs.push(`Maksimal ${MAX_FILES} foto sekali unggah.`);
        break;
      }
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        msgs.push(`${f.name} terlalu besar (maks. ${MAX_FILE_MB} MB).`);
        continue;
      }
      queue.push({ key: ++seq, file: f, url: URL.createObjectURL(f), caption: "", state: "", stateText: "" });
    }
    errEl.textContent = msgs.join(" ");
    render();
  }

  pick.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    addFiles(input.files);
    input.value = "";
  });
  dlg.addEventListener("dragover", (e) => {
    if (busy) return;
    e.preventDefault();
    dlg.classList.add("is-drag");
  });
  dlg.addEventListener("dragleave", (e) => {
    if (e.target === dlg) dlg.classList.remove("is-drag");
  });
  dlg.addEventListener("drop", (e) => {
    e.preventDefault();
    dlg.classList.remove("is-drag");
    if (!busy && e.dataTransfer) addFiles(e.dataTransfer.files);
  });
  dlg.addEventListener("close", () => {
    if (busy) return;
    revokeAll();
    queue = [];
    errEl.textContent = "";
    progEl.textContent = "";
    render();
  });
  dlg.addEventListener("cancel", (e) => {
    if (busy) e.preventDefault(); // jangan tutup saat lagi mengunggah
  });

  /* ---------- unggah ---------- */
  function friendlyError(err) {
    const m = ((err && err.message) || "").toLowerCase();
    if (m === "decode" || m === "encode") return "Format foto ini belum didukung";
    if (m.includes("row-level security") || m.includes("unauthorized") || (err && (err.statusCode === "403" || err.status === 403))) return "Akses ditolak. Buka akses lagi ya";
    return "Gagal diunggah";
  }

  submit.addEventListener("click", async () => {
    if (busy || !queue.length) return;
    if (!SK.state.authed) {
      dlg.close();
      SK.requireAuth(() => SK.upload.open());
      return;
    }
    busy = true;
    errEl.textContent = "";
    const total = queue.length;
    const added = [];
    let n = 0;
    for (const q of [...queue]) {
      n++;
      progEl.textContent = `Mengunggah ${n} dari ${total}...`;
      q.state = "";
      q.stateText = "Memproses...";
      render();
      let path = null;
      try {
        const { blob, type, ext } = await compress(q.file);
        path = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: e1 } = await sb.storage.from(BUCKET).upload(path, blob, { cacheControl: "31536000", upsert: false, contentType: type });
        if (e1) throw e1;
        const { data: urlData } = sb.storage.from(BUCKET).getPublicUrl(path);
        const row = { url: urlData.publicUrl, path, created_at: new Date().toISOString() };
        const cap = q.caption.trim();
        if (cap) row.caption = cap;
        const { data, error: e2 } = await sb.from(TABLE).insert(row).select().single();
        if (e2) throw e2;
        added.push(data);
        q.state = "ok";
        q.stateText = "Berhasil";
      } catch (err) {
        console.error(err);
        if (path) await sb.storage.from(BUCKET).remove([path]).catch(() => {}); // bersihkan file yatim
        q.state = "error";
        q.stateText = friendlyError(err);
      }
    }
    busy = false;
    progEl.textContent = "";
    if (added.length) SK.gallery.addPhotos(added);
    const failed = queue.filter((q) => q.state === "error");
    queue.filter((q) => q.state === "ok").forEach((q) => URL.revokeObjectURL(q.url));
    queue = failed;
    render();
    if (added.length) SK.toast(`${added.length} foto sudah masuk galeri.`, "ok");
    if (!failed.length) dlg.close();
    else errEl.textContent = `${failed.length} foto belum berhasil. Cek keterangannya, lalu coba lagi.`;
  });

  SK.upload = {
    open() {
      render();
      SK.openDialog(dlg);
    },
  };
  SK.onAuth((authed) => {
    if (!authed && dlg.open && !busy) dlg.close();
  });
})();
