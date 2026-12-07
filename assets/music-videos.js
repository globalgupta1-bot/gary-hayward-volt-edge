(() => {
  "use strict";

  const viewer = document.querySelector(".music-viewer");
  if (typeof viewer?.showModal !== "function") return;

  const title = viewer.querySelector("#music-viewer-title");
  const close = viewer.querySelector("[data-video-close]");
  const host = viewer.querySelector("[data-video-frame]");
  const external = viewer.querySelector("[data-video-external]");
  const previous = viewer.querySelector("[data-video-prev]");
  const next = viewer.querySelector("[data-video-next]");
  if (!title || !close || !host || !external) return;

  const videos = new Map();
  let opener;
  let activeIndex = -1;

  for (const link of document.querySelectorAll("a[href][data-video-title]")) {
    const url = new URL(link.href);
    const id = url.searchParams.get("v");
    if (url.origin !== "https://www.youtube.com" || url.pathname !== "/watch" || !/^[\w-]{11}$/.test(id ?? "")) continue;
    videos.set(link, { id, title: link.dataset.videoTitle, url: url.href });
  }

  const playlist = Array.from(document.querySelectorAll(".video-card [data-video-title]"), (link) => videos.get(link)).filter(Boolean);
  title.setAttribute("aria-live", "polite");

  function showVideo(video, index) {
    activeIndex = index;
    title.textContent = video.title;
    external.href = video.url;
    previous?.setAttribute("aria-disabled", String(index <= 0));
    next?.setAttribute("aria-disabled", String(index < 0 || index >= playlist.length - 1));

    const frame = document.createElement("iframe");
    frame.title = `${video.title} music video on YouTube`;
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`;
    host.replaceChildren(frame);
  }

  function step(offset) {
    if (!viewer.open || activeIndex < 0) return;
    const index = activeIndex + offset;
    const video = playlist[index];
    if (video) showVideo(video, index);
  }

  previous?.addEventListener("click", () => step(-1));
  next?.addEventListener("click", () => step(1));

  for (const [link, video] of videos) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      opener = link;
      showVideo(video, playlist.findIndex((item) => item.id === video.id));
      viewer.showModal();
      close.focus();
    });
  }

  close.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => {
    host.replaceChildren();
    opener?.focus({ preventScroll: true });
    opener = null;
    activeIndex = -1;
  });
})();
