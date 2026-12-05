(() => {
  "use strict";

  const viewer = document.querySelector(".music-viewer");
  if (typeof viewer?.showModal !== "function") return;

  const title = viewer.querySelector("#music-viewer-title");
  const close = viewer.querySelector("[data-video-close]");
  const host = viewer.querySelector("[data-video-frame]");
  const external = viewer.querySelector("[data-video-external]");
  let opener;

  for (const link of document.querySelectorAll("[data-video-title]")) {
    const url = new URL(link.href);
    const id = url.searchParams.get("v");
    if (url.origin !== "https://www.youtube.com" || url.pathname !== "/watch" || !/^[\w-]{11}$/.test(id ?? "")) continue;

    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      opener = link;
      title.textContent = link.dataset.videoTitle;
      external.href = url.href;

      const frame = document.createElement("iframe");
      frame.title = `${link.dataset.videoTitle} music video on YouTube`;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;

      viewer.showModal();
      host.replaceChildren(frame);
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
  });
})();
