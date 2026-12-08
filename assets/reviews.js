(() => {
  "use strict";

  const section = document.querySelector("[data-review-slider]");
  if (!section) return;

  const viewport = section.querySelector("[data-review-window]");
  const controls = section.querySelector("[data-review-controls]");
  const toggle = section.querySelector("[data-review-toggle]");
  const list = viewport.querySelector(".reviews__list");
  const cards = Array.from(list.children);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const copy = list.cloneNode(true);
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  list.after(copy);

  const pixelsPerMillisecond = .036;
  let frame = 0;
  let lastTime = null;
  let position = 0;
  let paused = false;
  let hovered = false;
  let inView = false;

  function move(time) {
    if (lastTime !== null) {
      const elapsed = Math.min(time - lastTime, 50);
      position = (position + elapsed * pixelsPerMillisecond) % list.offsetWidth;
      viewport.scrollLeft = position;
    }
    lastTime = time;
    frame = requestAnimationFrame(move);
  }

  function sync() {
    const running = inView && !paused && !hovered && !motion.matches
      && !document.hidden && document.activeElement !== viewport;

    if (running && !frame) {
      position = viewport.scrollLeft % list.offsetWidth;
      lastTime = null;
      frame = requestAnimationFrame(move);
    } else if (!running && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    toggle.textContent = paused ? "Play" : "Pause";
    toggle.setAttribute("aria-label", paused ? "Play review scrolling" : "Pause review scrolling");
  }

  function stopForInput() {
    paused = true;
    sync();
  }

  function step(direction) {
    stopForInput();
    const offset = viewport.scrollLeft % list.offsetWidth;
    const maxOffset = viewport.scrollWidth - viewport.clientWidth;
    const starts = cards.map((card) => Math.min(card.offsetLeft, maxOffset));
    const target = direction > 0
      ? starts.find((start) => start > offset + 4) ?? 0
      : starts.findLast((start) => start < offset - 4) ?? starts.at(-1);

    viewport.scrollTo({ left: target, behavior: motion.matches ? "instant" : "smooth" });
  }

  function updateMotion() {
    copy.hidden = motion.matches;
    toggle.hidden = motion.matches;
    sync();
  }

  section.querySelector("[data-review-prev]").addEventListener("click", () => step(-1));
  section.querySelector("[data-review-next]").addEventListener("click", () => step(1));
  toggle.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  viewport.addEventListener("pointerenter", (event) => {
    hovered = event.pointerType === "mouse" || event.pointerType === "pen";
    sync();
  });
  viewport.addEventListener("pointerleave", () => {
    hovered = false;
    sync();
  });
  viewport.addEventListener("pointerdown", stopForInput);
  viewport.addEventListener("wheel", (event) => {
    if (event.deltaX || event.shiftKey) stopForInput();
  }, { passive: true });
  viewport.addEventListener("focus", sync);
  viewport.addEventListener("blur", sync);
  viewport.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", updateMotion);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(viewport);
  controls.hidden = false;
  updateMotion();
})();
