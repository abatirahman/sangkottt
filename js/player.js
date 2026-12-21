/* sangkottt. — pemutar musik. Tanpa autoplay; lagu baru dimuat saat pertama kali ditekan play. */
(() => {
  "use strict";
  const { $ } = SK;

  const tracks = [
    { src: "music/Dan.mp3", title: "Dan", artist: "Sheila On 7" },
    { src: "music/Cincin.mp3", title: "Cincin", artist: "Hindia" },
    { src: "music/Nina.mp3", title: "Nina", artist: ".Feast" },
  ];

  const audio = new Audio();
  audio.preload = "none";

  const playBtn = $("#playBtn");
  const nextBtn = $("#nextBtn");
  const playIcon = $("#playIcon");
  const titleEl = $("#trackTitle");
  const artistEl = $("#trackArtist");
  const progress = $("#dockProgress");

  let idx = 0;
  let loaded = false;

  function setPlayingUI(playing) {
    playIcon.setAttribute("href", playing ? "#i-pause" : "#i-play");
    playBtn.setAttribute("aria-label", playing ? "Jeda lagu" : "Putar lagu");
  }

  function load(i) {
    idx = (i + tracks.length) % tracks.length;
    const t = tracks[idx];
    audio.src = t.src;
    loaded = true;
    titleEl.textContent = t.title;
    artistEl.textContent = t.artist;
    progress.style.width = "0%";
    if ("mediaSession" in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: "sangkottt." });
    }
  }

  async function play() {
    if (!loaded) load(idx);
    try {
      await audio.play();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      console.error(err);
      setPlayingUI(false);
      SK.toast("Lagunya belum bisa diputar. Coba tap play lagi.", "error");
    }
  }

  playBtn.addEventListener("click", () => {
    if (!loaded || audio.paused) play();
    else audio.pause();
  });
  nextBtn.addEventListener("click", () => {
    load(idx + 1);
    play(); // tombol "berikutnya" langsung memutar
  });

  audio.addEventListener("play", () => setPlayingUI(true));
  audio.addEventListener("pause", () => setPlayingUI(false));
  audio.addEventListener("ended", () => {
    load(idx + 1);
    play();
  });
  audio.addEventListener("error", () => {
    if (!loaded) return;
    setPlayingUI(false);
    SK.toast("File lagunya nggak kebuka.", "error");
  });
  audio.addEventListener("timeupdate", () => {
    if (audio.duration) progress.style.width = (audio.currentTime / audio.duration) * 100 + "%";
  });

  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", play);
    navigator.mediaSession.setActionHandler("pause", () => audio.pause());
    navigator.mediaSession.setActionHandler("nexttrack", () => nextBtn.click());
    navigator.mediaSession.setActionHandler("previoustrack", () => {
      load(idx - 1);
      play();
    });
  }
})();
