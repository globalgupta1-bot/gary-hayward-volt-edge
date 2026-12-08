(() => {
  "use strict";

  const section = document.querySelector("[data-review-slider]");
  if (!section || !("IntersectionObserver" in window)) return;

  const viewport = section.querySelector("[data-review-window]");
  const status = section.querySelector("[data-review-status]");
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
  let idleTimer = 0;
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
    const running = inView && !paused && !hovered && !idleTimer && !motion.matches && !document.hidden;

    if (running && !frame) {
      position = viewport.scrollLeft % list.offsetWidth;
      lastTime = null;
      frame = requestAnimationFrame(move);
    } else if (!running && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function pauseForInput() {
    if (motion.matches) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      idleTimer = 0;
      sync();
    }, 2000);
    sync();
  }

  function togglePause() {
    if (motion.matches) return;
    paused = !paused;
    status.textContent = paused ? "Review scrolling paused." : "Review scrolling will resume.";
    sync();
  }

  function step(direction) {
    pauseForInput();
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
    sync();
  }

  viewport.addEventListener("pointermove", (event) => {
    if (hovered || event.pointerType === "touch" || (!event.movementX && !event.movementY)) return;
    hovered = true;
    sync();
  });
  viewport.addEventListener("pointerleave", () => {
    hovered = false;
    sync();
  });
  viewport.addEventListener("pointerdown", pauseForInput);
  viewport.addEventListener("touchmove", pauseForInput, { passive: true });
  viewport.addEventListener("click", togglePause);
  viewport.addEventListener("wheel", (event) => {
    if (event.deltaX || event.shiftKey) pauseForInput();
  }, { passive: true });
  viewport.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === " " && !motion.matches) {
      event.preventDefault();
      if (!event.repeat) togglePause();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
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
  updateMotion();
})();
