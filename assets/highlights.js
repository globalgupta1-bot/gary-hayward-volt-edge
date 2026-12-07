(() => {
  "use strict";

  const section = document.querySelector("#highlights");
  const gallery = section?.querySelector("[data-artwork-gallery]");
  const controls = section?.querySelector("[data-highlight-controls]");
  if (!gallery || !controls) return;

  const frames = [...gallery.querySelectorAll("[data-highlight-frame]")];
  const selectors = [...controls.querySelectorAll("[data-highlight-select]")];
  const previous = controls.querySelector("[data-highlight-prev]");
  const next = controls.querySelector("[data-highlight-next]");
  const status = controls.querySelector("[data-highlight-status]");
  if (frames.length < 2 || frames.length !== selectors.length || !previous || !next || !status) return;

  let activeIndex = -1;

  function show(index) {
    const selectedIndex = (index + frames.length) % frames.length;
    if (selectedIndex === activeIndex) return;
    activeIndex = selectedIndex;

    frames.forEach((frame, position) => {
      const active = position === activeIndex;
      const button = selectors[position];
      frame.hidden = !active;
      button.setAttribute("aria-pressed", String(active));
      if (active) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });

    gallery.dataset.artworkTone = frames[activeIndex].dataset.highlightTone;
    status.textContent = `${activeIndex + 1} of ${frames.length}`;
  }

  selectors.forEach((button, index) => button.addEventListener("click", () => show(index)));
  previous.addEventListener("click", () => show(activeIndex - 1));
  next.addEventListener("click", () => show(activeIndex + 1));

  controls.addEventListener("keydown", (event) => {
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!direction || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const onSelector = selectors.includes(event.target);
    if (!onSelector && event.target !== previous && event.target !== next) return;
    event.preventDefault();
    show(activeIndex + direction);
    if (onSelector) selectors[activeIndex].focus({ preventScroll: true });
  });

  show(0);
  controls.hidden = false;
})();
