/* sangkottt. — navigasi: bar bawah (mobile) menciut saat scroll turun, menu kembali saat scroll naik;
   lompat antarbagian stabil walau galeri memuat bertahap; scrollspy untuk menandai bagian aktif. */
(() => {
  "use strict";
  const { $, $$ } = SK;

  const dock = $("#dock");
  const topnav = $(".topnav");
  const cover = $("#cover");
  const navLinks = $$("[data-nav]");
  const sections = ["galeri", "cerita", "kita"].map((id) => document.getElementById(id));

  /* ---------- scrollspy & topnav solid ---------- */
  function setActive(id) {
    navLinks.forEach((a) => {
      if (id && a.dataset.nav === id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  function updateTopnav() {
    if (!topnav || !cover) return;
    topnav.classList.toggle("is-solid", cover.getBoundingClientRect().bottom <= topnav.offsetHeight);
  }

  function updateSpy() {
    updateTopnav();
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll > 0 && window.scrollY >= maxScroll - 24) {
      setActive("kita");
      return;
    }
    const line = window.innerHeight * 0.36;
    let active = null;
    for (const s of sections) {
      if (s && s.getBoundingClientRect().top <= line) active = s.id;
    }
    setActive(active);
  }

  /* ---------- lompat ke bagian (tanpa tergeser pemuatan batch galeri) ---------- */
  let jumpTimer = 0;
  function jumpTo(id) {
    const target = id === "top" ? document.body : document.getElementById(id);
    if (!target) return;
    SK.state.navJumping = true;
    clearTimeout(jumpTimer);
    if (id !== "top") setActive(id);

    const topOffset = window.matchMedia("(min-width: 900px)").matches ? 64 : 12;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const destY = id === "top" ? 0 : Math.max(0, window.scrollY + target.getBoundingClientRect().top - topOffset);
    const far = Math.abs(destY - window.scrollY) > window.innerHeight * 1.8;

    window.scrollTo({ top: destY, behavior: reduced || far ? "instant" : "smooth" });
    lastY = destY;

    const settle = () => {
      if (id !== "top") {
        const drift = target.getBoundingClientRect().top - topOffset;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (Math.abs(drift) > 16 && (window.scrollY < maxScroll - 4 || drift < 0)) {
          window.scrollTo({ top: Math.max(0, Math.min(maxScroll, window.scrollY + drift)), behavior: "instant" });
        }
      }
      lastY = Math.max(0, window.scrollY);
      updateSpy();
      jumpTimer = setTimeout(() => {
        SK.state.navJumping = false;
      }, 150);
    };

    if (reduced || far) requestAnimationFrame(settle);
    else jumpTimer = setTimeout(settle, 600);
  }

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = (a.getAttribute("href") || "").slice(1);
      if (!id || (!document.getElementById(id) && id !== "top")) return;
      e.preventDefault();
      if (history.replaceState) history.replaceState(null, "", "#" + id);
      jumpTo(id);
    });
  });

  /* ---------- dock menciut / muncul ---------- */
  let lastY = window.scrollY;
  let ticking = false;
  const THRESHOLD = 10;

  function update() {
    ticking = false;
    updateSpy();
    if (SK.state.navJumping) return;
    const y = Math.max(0, window.scrollY);
    const delta = y - lastY;
    if (Math.abs(delta) < THRESHOLD) return;
    if (y < 120) dock.classList.remove("is-compact");
    else if (delta > 0) {
      const el = document.activeElement;
      const keyboardInMenu = el && el.closest && el.closest(".dock-menu") && el.matches(":focus-visible");
      if (!keyboardInMenu) dock.classList.add("is-compact");
    } else dock.classList.remove("is-compact");
    lastY = y;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  dock.addEventListener("focusin", (e) => {
    if (e.target.closest(".dock-menu") && e.target.matches(":focus-visible")) dock.classList.remove("is-compact");
  });
  updateSpy();
})();
