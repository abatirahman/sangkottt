/* sangkottt. — inti: konfigurasi, Supabase client, auth, dialog, toast.
   Catatan keamanan: kunci di bawah adalah ANON key (memang publik). Jangan pernah
   menaruh service_role key di kode front-end. Perlindungan sebenarnya ada di RLS. */
(() => {
  "use strict";

  const SK = (window.SK = {});

  SK.config = {
    URL: "https://cthyyftfyylzfkjvizdc.supabase.co",
    ANON_KEY:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN0aHl5ZnRmeXlsemZranZpemRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzczOTI2ODYsImV4cCI6MjA5Mjk2ODY4Nn0.QMsdxYnPE8vQAuB7y8M9qZ1rtvsJ0iy0rjxIIEVDDcw",
    BUCKET: "galeri",
    TABLE: "photos",
    ADMIN_EMAIL: "admin@sangkottt.app",
  };

  SK.$ = (sel, root = document) => root.querySelector(sel);
  SK.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  SK.sb = window.supabase ? window.supabase.createClient(SK.config.URL, SK.config.ANON_KEY) : null;
  SK.state = { authed: false };

  /* ---------- Toast ---------- */
  const toasts = SK.$("#toasts");
  SK.toast = (msg, type = "info", ms = 3800) => {
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " is-error" : type === "ok" ? " is-ok" : "");
    el.textContent = msg;
    toasts.appendChild(el);
    setTimeout(() => el.remove(), ms);
  };

  /* ---------- Dialog (native <dialog>) ---------- */
  const stack = [];
  function retargetToasts() {
    const top = stack[stack.length - 1];
    (top || document.body).appendChild(toasts);
  }
  SK.openDialog = (dlg) => {
    if (dlg.open) return;
    dlg.showModal();
    stack.push(dlg);
    document.body.classList.add("no-scroll");
    retargetToasts();
  };
  SK.closeDialog = (dlg) => {
    if (dlg.open) dlg.close();
  };
  SK.$$("dialog").forEach((dlg) => {
    dlg.addEventListener("close", () => {
      const i = stack.indexOf(dlg);
      if (i > -1) stack.splice(i, 1);
      if (!stack.length) document.body.classList.remove("no-scroll");
      retargetToasts();
    });
  });
  SK.$$(".sheet").forEach((sheet) => {
    // klik di luar kotak (backdrop) menutup
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet) sheet.close();
    });
  });
  SK.$$("[data-close]").forEach((btn) => btn.addEventListener("click", () => btn.closest("dialog").close()));

  /* ---------- Konfirmasi ---------- */
  const cDlg = SK.$("#confirmDialog");
  SK.confirm = ({ title, text, ok = "Ya" }) =>
    new Promise((resolve) => {
      SK.$("#confirmTitle").textContent = title;
      SK.$("#confirmText").textContent = text;
      SK.$("#confirmYes").textContent = ok;
      let result = false;
      const yes = () => {
        result = true;
        cDlg.close();
      };
      const no = () => cDlg.close();
      const done = () => {
        SK.$("#confirmYes").removeEventListener("click", yes);
        SK.$("#confirmNo").removeEventListener("click", no);
        resolve(result);
      };
      SK.$("#confirmYes").addEventListener("click", yes);
      SK.$("#confirmNo").addEventListener("click", no);
      cDlg.addEventListener("close", done, { once: true });
      SK.openDialog(cDlg);
      SK.$("#confirmNo").focus();
    });

  /* ---------- Auth ---------- */
  const authListeners = [];
  SK.onAuth = (fn) => authListeners.push(fn);

  function setAuthed(value) {
    value = Boolean(value);
    if (SK.state.authed === value) return;
    SK.state.authed = value;
    document.body.dataset.auth = value ? "1" : "0";
    authListeners.forEach((fn) => fn(value));
  }

  async function initAuth() {
    if (!SK.sb) return;
    try {
      const { data } = await SK.sb.auth.getSession();
      setAuthed(data && data.session);
    } catch (err) {
      console.error(err);
    }
    // jangan await panggilan Supabase lain di dalam callback ini
    SK.sb.auth.onAuthStateChange((_event, session) => setAuthed(session));
  }

  const authDlg = SK.$("#authDialog");
  const authForm = SK.$("#authForm");
  const authPass = SK.$("#authPassword");
  const authError = SK.$("#authError");
  const authSubmit = SK.$("#authSubmit");
  let afterAuth = null;

  SK.requireAuth = (then) => {
    if (SK.state.authed) {
      then();
      return;
    }
    afterAuth = then;
    authError.textContent = "";
    authPass.value = "";
    SK.openDialog(authDlg);
    authPass.focus();
  };
  authDlg.addEventListener("close", () => {
    afterAuth = null;
  });

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.textContent = "";
    if (!SK.sb) {
      authError.textContent = "Koneksi ke server belum siap. Muat ulang halaman ya.";
      return;
    }
    const password = authPass.value;
    if (!password.trim()) {
      authError.textContent = "Isi sandinya dulu ya.";
      authPass.focus();
      return;
    }
    authSubmit.disabled = true;
    authSubmit.textContent = "Memeriksa...";
    try {
      const { error } = await SK.sb.auth.signInWithPassword({ email: SK.config.ADMIN_EMAIL, password });
      if (error) {
        const msg = (error.message || "").toLowerCase();
        if (msg.includes("invalid login") || msg.includes("invalid_credentials")) {
          authError.textContent = "Sandinya belum pas. Coba lagi ya.";
        } else if (msg.includes("rate") || msg.includes("too many")) {
          authError.textContent = "Kebanyakan percobaan. Tunggu sebentar, lalu coba lagi.";
        } else {
          authError.textContent = "Belum bisa masuk. Cek koneksi internetmu, lalu coba lagi.";
        }
        authPass.select();
        return;
      }
      authPass.value = "";
      setAuthed(true);
      const next = afterAuth;
      afterAuth = null;
      authDlg.close();
      SK.toast("Akses terbuka. Selamat menata galeri!", "ok");
      if (next) next();
    } catch (err) {
      console.error(err);
      authError.textContent = "Ada kendala jaringan. Coba lagi sebentar lagi.";
    } finally {
      authSubmit.disabled = false;
      authSubmit.textContent = "Buka akses";
    }
  });

  SK.$("#lockBtn").addEventListener("click", async () => {
    try {
      if (SK.sb) await SK.sb.auth.signOut();
      setAuthed(false);
      SK.toast("Dikunci lagi. Galeri tetap bisa dilihat semua orang.");
    } catch (err) {
      console.error(err);
      SK.toast("Gagal mengunci. Coba lagi ya.", "error");
    }
  });

  SK.$("#openUpload").addEventListener("click", () => {
    SK.requireAuth(() => SK.upload && SK.upload.open());
  });

  initAuth();
})();
