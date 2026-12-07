(() => {
  "use strict";

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const plainClick = (event) => event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
  const wrap = (index, length) => (index + length) % length;
  const scrollStyle = () => motion.matches ? "instant" : "smooth";
  document.documentElement.classList.add("enhanced");

  function setupMenu() {
    const menu = document.querySelector("#site-menu");
    const trigger = document.querySelector("[data-menu-toggle]");
    if (typeof menu.showModal !== "function") return;
    const close = menu.querySelector("[data-menu-close]");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", menu.id);
    trigger.setAttribute("aria-expanded", "false");

    trigger.addEventListener("click", (event) => {
      if (!plainClick(event)) return;
      event.preventDefault();
      menu.showModal();
      trigger.setAttribute("aria-expanded", "true");
      close.focus();
    });
    close.addEventListener("click", () => menu.close());
    menu.addEventListener("click", (event) => {
      if (event.target === menu) menu.close();
    });
    menu.addEventListener("close", () => trigger.setAttribute("aria-expanded", "false"));
    menu.querySelectorAll("a[href^='#']").forEach((link) => {
      link.addEventListener("click", (event) => {
        if (!plainClick(event)) return;
        const destination = document.querySelector(link.getAttribute("href"));
        menu.close();
        destination.tabIndex = -1;
        destination.focus({ preventScroll: true });
      });
    });
  }

  function setupSlider(frame) {
    const rail = frame.querySelector("[data-rail]");
    const previous = frame.querySelector("[data-slider-prev]");
    const next = frame.querySelector("[data-slider-next]");
    const items = [...rail.children];
    let pointer;
    let suppressClickUntil = 0;
    let updatePending = false;

    function updateControls() {
      updatePending = false;
      const end = rail.scrollWidth - rail.clientWidth;
      previous.disabled = rail.scrollLeft <= 2;
      next.disabled = rail.scrollLeft >= end - 2;
    }

    function onScroll() {
      if (updatePending) return;
      updatePending = true;
      requestAnimationFrame(updateControls);
    }

    function slide(direction) {
      const offset = items[1].offsetLeft - items[0].offsetLeft;
      const restingIndex = Math.round(rail.scrollLeft / offset);
      rail.scrollTo({ left: (restingIndex + direction) * offset, behavior: scrollStyle() });
    }

    previous.addEventListener("click", () => slide(-1));
    next.addEventListener("click", () => slide(1));
    rail.addEventListener("scroll", onScroll, { passive: true });
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(onScroll).observe(rail);
    } else {
      window.addEventListener("resize", onScroll);
    }
    rail.addEventListener("dragstart", (event) => event.preventDefault());
    rail.addEventListener("pointerdown", (event) => {
      suppressClickUntil = 0;
      if (event.pointerType !== "mouse" || !event.isPrimary || !plainClick(event) || rail.scrollWidth <= rail.clientWidth) return;
      pointer = {
        id: event.pointerId,
        startX: event.clientX,
        startScroll: rail.scrollLeft,
        lastX: event.clientX,
        lastAt: event.timeStamp,
        velocity: 0,
        dragged: false,
      };
    });
    rail.addEventListener("pointermove", (event) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      const distance = pointer.startX - event.clientX;
      if (!pointer.dragged) {
        if (Math.abs(distance) <= 8) return;
        pointer.dragged = true;
        pointer.startScroll = rail.scrollLeft;
        rail.setPointerCapture(event.pointerId);
        rail.classList.add("is-dragging");
      }
      const elapsed = event.timeStamp - pointer.lastAt;
      if (elapsed > 0) {
        const sample = (pointer.lastX - event.clientX) / elapsed;
        pointer.velocity = pointer.velocity * .35 + sample * .65;
      }
      pointer.lastX = event.clientX;
      pointer.lastAt = event.timeStamp;
      rail.scrollLeft = pointer.startScroll + distance;
    });
    function finishDrag(event) {
      if (!pointer || pointer.id !== event.pointerId) return;
      const drag = pointer;
      pointer = null;
      if (!drag.dragged) return;
      suppressClickUntil = event.timeStamp + 250;
      const offset = items[1].offsetLeft - items[0].offsetLeft;
      const end = rail.scrollWidth - rail.clientWidth;
      const recent = event.timeStamp - drag.lastAt < 100;
      const coastLimit = Math.min(180, offset * .7);
      const coast = !motion.matches && recent ? Math.max(-coastLimit, Math.min(coastLimit, drag.velocity * 120)) : 0;
      const projected = Math.max(0, Math.min(end, rail.scrollLeft + coast));
      const step = Math.min(end, Math.round(projected / offset) * offset);
      const target = end - projected < Math.abs(step - projected) ? end : step;
      rail.classList.remove("is-dragging");
      if (event.type === "pointerup") rail.scrollTo({ left: target, behavior: scrollStyle() });
    }
    rail.addEventListener("pointerup", finishDrag);
    rail.addEventListener("pointercancel", finishDrag);
    rail.addEventListener("lostpointercapture", finishDrag);
    rail.addEventListener("pointerleave", (event) => {
      if (pointer && !pointer.dragged) finishDrag(event);
    });
    rail.addEventListener("click", (event) => {
      if (suppressClickUntil && event.timeStamp <= suppressClickUntil && event.detail > 0 && plainClick(event)) {
        suppressClickUntil = 0;
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    updateControls();
  }

  function setupReleaseDeck() {
    const deck = document.querySelector("[data-deck]");
    const covers = [...deck.querySelectorAll("[data-cover]")];
    const links = covers.map((cover) => cover.querySelector("a"));
    const label = deck.querySelector("[data-deck-name]");
    const description = deck.querySelector("[data-deck-caption]");
    const listen = deck.querySelector("[data-deck-link]");
    const stage = deck.querySelector("[data-deck-surface]");
    const wheel = deck.querySelector("[data-deck-wheel]");
    const half = Math.floor(covers.length / 2);
    const detent = 360 / covers.length;
    let turn = 0;
    let selected = -1;
    let drag;
    let ignoreClickUntil = 0;

    function show(nextTurn) {
      turn = nextTurn;
      deck.style.setProperty("--wheel-turn", `${turn * detent}deg`);
      const index = wrap(turn % covers.length, covers.length);
      if (index === selected) return;

      selected = index;
      covers.forEach((cover, position) => {
        const offset = wrap(position - selected + half, covers.length) - half;
        const previous = Number(cover.style.getPropertyValue("--offset"));
        cover.classList.toggle("is-wrapping", Math.abs(previous - offset) > half);
        cover.style.setProperty("--offset", offset);
        if (offset === 0) links[position].setAttribute("aria-current", "true");
        else links[position].removeAttribute("aria-current");
      });
      const current = links[selected];
      label.textContent = current.dataset.releaseName;
      description.textContent = current.dataset.releaseMeta;
      listen.href = current.href;
      listen.textContent = "Listen on " + current.dataset.releasePlatform;
    }

    function select(index) {
      const distance = wrap(index - selected + half, covers.length) - half;
      show(turn + distance);
    }

    function angle(x, y) {
      return Math.atan2(y, x) * 180 / Math.PI;
    }

    function startDrag(event) {
      if (!event.isPrimary) return;
      ignoreClickUntil = 0;
      if (!plainClick(event)) return;

      const wheelBox = wheel.contains(event.target) ? wheel.getBoundingClientRect() : null;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startTurn: turn,
        stepWidth: Math.min(114, Math.max(72, stage.clientWidth * .14)),
        rotation: 0,
        active: false,
      };
      if (wheelBox) {
        const centerX = wheelBox.left + wheelBox.width / 2;
        const centerY = wheelBox.top + wheelBox.height / 2;
        const relativeX = drag.x - centerX;
        const relativeY = drag.y - centerY;
        if (Math.hypot(relativeX, relativeY) > wheelBox.width * .22) {
          drag.circle = { centerX, centerY, relativeX, relativeY, lastAngle: angle(relativeX, relativeY), deadZone: wheelBox.width * .15 };
        }
      }
    }

    function beginDrag(event, xOffset, yOffset) {
      if (Math.hypot(xOffset, yOffset) < 8) return false;

      const circle = drag.circle;
      if (circle) {
        const tangential = Math.abs(circle.relativeX * yOffset - circle.relativeY * xOffset);
        const radial = Math.abs(circle.relativeX * xOffset + circle.relativeY * yOffset);
        if (tangential < radial) drag.circle = null;
      }
      if (Math.abs(yOffset) >= Math.abs(xOffset) && (event.pointerType === "touch" || !drag.circle)) {
        drag = null;
        return false;
      }

      stage.setPointerCapture(event.pointerId);
      drag.active = true;
      deck.classList.add("is-dragging");
      return true;
    }

    function followDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const xOffset = event.clientX - drag.x;
      const yOffset = event.clientY - drag.y;
      if (!drag.active && !beginDrag(event, xOffset, yOffset)) return;

      if (drag.circle) {
        const { centerX, centerY, lastAngle, deadZone } = drag.circle;
        const x = event.clientX - centerX;
        const y = event.clientY - centerY;
        const nextAngle = angle(x, y);
        const outsideSpindle = Math.hypot(x, y) > deadZone;
        if (outsideSpindle && lastAngle !== null) {
          drag.rotation += (nextAngle - lastAngle + 540) % 360 - 180;
        }
        drag.circle.lastAngle = outsideSpindle ? nextAngle : null;
      } else {
        drag.rotation = -xOffset / drag.stepWidth * detent;
      }

      const travel = drag.rotation / detent;
      const steps = Math.round(travel);
      const nextTurn = drag.startTurn + steps;
      if (nextTurn !== turn) show(nextTurn);
      if (!motion.matches) {
        deck.style.setProperty("--wheel-turn", `${drag.startTurn * detent + drag.rotation}deg`);
        deck.style.setProperty("--wheel-travel", travel - steps);
      }
    }

    function finishDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.active) {
        const completed = event.type === "pointerup";
        if (completed) {
          followDrag(event);
          ignoreClickUntil = performance.now() + 650;
        }
        deck.classList.remove("is-dragging");
        deck.style.removeProperty("--wheel-travel");
        show(completed ? turn : drag.startTurn);
      }
      drag = null;
    }

    deck.querySelector("[data-deck-prev]").addEventListener("click", () => show(turn - 1));
    deck.querySelector("[data-deck-next]").addEventListener("click", () => show(turn + 1));
    wheel.addEventListener("click", () => show(turn + 1));
    links.forEach((link, index) => {
      link.addEventListener("click", (event) => {
        if (!plainClick(event) || index === selected) return;
        event.preventDefault();
        select(index);
      });
      link.addEventListener("focus", () => {
        if (link.matches(":focus-visible") && index !== selected) select(index);
      });
    });
    deck.addEventListener("keydown", (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        show(turn + (event.key === "ArrowLeft" ? -1 : 1));
        if (links.includes(event.target)) links[selected].focus({ preventScroll: true });
      } else if (event.target === wheel && (event.key === "Home" || event.key === "End")) {
        event.preventDefault();
        select(event.key === "Home" ? 0 : covers.length - 1);
      }
    });
    stage.addEventListener("pointerdown", startDrag);
    stage.addEventListener("pointermove", followDrag);
    stage.addEventListener("pointerup", finishDrag);
    stage.addEventListener("pointercancel", finishDrag);
    stage.addEventListener("lostpointercapture", (event) => {
      if (event.target === stage) finishDrag(event);
    });
    stage.addEventListener("pointerleave", (event) => {
      if (drag && !drag.active && drag.id === event.pointerId) drag = null;
    });
    stage.addEventListener("dragstart", (event) => event.preventDefault());
    stage.addEventListener("click", (event) => {
      if (event.detail === 0 || performance.now() >= ignoreClickUntil) return;
      event.preventDefault();
      event.stopPropagation();
      ignoreClickUntil = 0;
    }, true);
    motion.addEventListener?.("change", () => {
      if (motion.matches) deck.style.removeProperty("--wheel-travel");
    });
    wheel.hidden = false;
    show(0);
  }

  function setupPhotoViewer() {
    const viewer = document.querySelector(".photo-viewer");
    if (typeof viewer.showModal !== "function") return;
    const image = viewer.querySelector("[data-photo-image]");
    const caption = viewer.querySelector("#photo-title");
    const close = viewer.querySelector("[data-photo-close]");
    let links = [];
    let current = 0;
    let opener;
    let swipe;

    function show(index) {
      current = wrap(index, links.length);
      image.src = links[current].href;
      image.alt = links[current].querySelector("img").alt;
      caption.textContent = links[current].querySelector("span").textContent;
    }
    for (const gallery of document.querySelectorAll("[data-gallery-group]")) {
      const groupLinks = [...gallery.querySelectorAll("[data-gallery]")];
      groupLinks.forEach((link, index) => {
        link.setAttribute("aria-haspopup", "dialog");
        link.addEventListener("click", (event) => {
          if (!plainClick(event)) return;
          event.preventDefault();
          links = groupLinks;
          opener = link;
          show(index);
          viewer.showModal();
          close.focus();
        });
      });
    }
    viewer.querySelector("[data-photo-prev]").addEventListener("click", () => show(current - 1));
    viewer.querySelector("[data-photo-next]").addEventListener("click", () => show(current + 1));
    close.addEventListener("click", () => viewer.close());

    function resetSwipe() {
      swipe = null;
      viewer.classList.remove("is-swiping");
      viewer.style.removeProperty("--portrait-swipe");
    }

    function horizontalSwipe(event, threshold) {
      const distance = event.clientX - swipe.x;
      const vertical = event.clientY - swipe.y;
      return Math.abs(distance) >= threshold && Math.abs(distance) > Math.abs(vertical) * 1.25 ? distance : 0;
    }

    image.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.pointerType !== "touch") return;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      image.setPointerCapture(event.pointerId);
    });
    image.addEventListener("pointermove", (event) => {
      if (!swipe || swipe.id !== event.pointerId || motion.matches) return;
      const distance = horizontalSwipe(event, 10);
      viewer.classList.add("is-swiping");
      viewer.style.setProperty("--portrait-swipe", Math.max(-24, Math.min(24, distance * .18)) + "px");
    });
    function finishSwipe(event) {
      if (!swipe || swipe.id !== event.pointerId) return;
      const distance = event.type === "pointerup" ? horizontalSwipe(event, 40) : 0;
      if (distance) show(current + (distance < 0 ? 1 : -1));
      resetSwipe();
    }
    image.addEventListener("pointerup", finishSwipe);
    image.addEventListener("pointercancel", finishSwipe);
    image.addEventListener("lostpointercapture", finishSwipe);

    viewer.addEventListener("close", () => {
      resetSwipe();
      opener?.focus({ preventScroll: true });
    });
    viewer.addEventListener("click", (event) => {
      if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      show(current + (event.key === "ArrowLeft" ? -1 : 1));
    });
  }

  function setupPlayer() {
    const dock = document.querySelector("#audio-dock");
    const title = dock.querySelector("[data-player-title]");
    const frameHost = dock.querySelector("[data-player-frame]");
    const external = dock.querySelector("[data-player-out]");
    const close = dock.querySelector("[data-player-close]");
    const launcher = document.querySelector("[data-audio-toggle]");
    const note = dock.querySelector("[data-player-note]");
    const tracks = [...document.querySelectorAll("[data-play]")];
    let selected = tracks[0];
    let opener;
    let autoplayRequested;
    let widgetApi;
    let widgetControl;
    let releaseWidget;
    let seekControl;

    function requestWidgetApi() {
      if (!widgetApi) {
        widgetApi = new Promise((resolve) => {
          const script = document.createElement("script");
          script.src = "https://w.soundcloud.com/player/api.js";
          script.addEventListener("load", () => resolve(window.SC?.Widget), { once: true });
          script.addEventListener("error", () => resolve(null), { once: true });
          document.head.append(script);
        });
      }
      return widgetApi;
    }

    function clearTrackState() {
      seekControl?.element.remove();
      seekControl = null;
      selected.removeAttribute("aria-current");
      selected.removeAttribute("data-playing");
      selected.style.removeProperty("--play-progress");
      selected.setAttribute("aria-label", "Play " + selected.dataset.play + " on SoundCloud");
      releaseWidget?.();
      releaseWidget = null;
      widgetControl = null;
    }

    function attachSeek(player, track, isCurrent) {
      player.getDuration((milliseconds) => {
        if (!isCurrent() || seekControl || !Number.isFinite(milliseconds) || milliseconds < 1000) return;
        const durationSeconds = Math.floor(milliseconds / 1000);
        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "0";
        slider.max = String(durationSeconds);
        slider.step = "1";
        slider.className = "waveform-seek";
        slider.setAttribute("aria-label", "Playback position for " + track.dataset.play);
        let pointerId = null;
        let lastPosition = 0;
        let waitForSeek = 0;

        function clock(seconds) {
          return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
        }

        function paint(position) {
          const seconds = Math.max(0, Math.min(durationSeconds, Math.floor(position / 1000)));
          slider.value = String(seconds);
          const description = clock(seconds) + " of " + clock(durationSeconds);
          if (slider.getAttribute("aria-valuetext") !== description) {
            slider.setAttribute("aria-valuetext", description);
          }
          const progress = Math.max(0, Math.min(1, position / milliseconds)) * 100;
          track.style.setProperty("--play-progress", progress + "%");
        }

        function sync(position, confirmed = false) {
          if (!Number.isFinite(position)) return;
          lastPosition = position;
          if (confirmed) waitForSeek = 0;
          if (pointerId === null && performance.now() >= waitForSeek) paint(position);
        }

        slider.addEventListener("pointerdown", (event) => {
          if (event.isPrimary) pointerId = event.pointerId;
        });
        slider.addEventListener("pointerup", (event) => {
          if (pointerId === event.pointerId) pointerId = null;
        });
        slider.addEventListener("lostpointercapture", (event) => {
          if (pointerId === event.pointerId) pointerId = null;
        });
        slider.addEventListener("pointercancel", (event) => {
          if (pointerId !== event.pointerId) return;
          pointerId = null;
          paint(lastPosition);
        });
        slider.addEventListener("input", () => paint(Number(slider.value) * 1000));
        slider.addEventListener("change", () => {
          const position = Number(slider.value) * 1000;
          pointerId = null;
          waitForSeek = performance.now() + 550;
          player.seekTo(position);
        });
        seekControl = { element: slider, sync };
        paint(0);
        track.after(slider);
        note.textContent = "Use the track waveform to seek";
        player.getPosition((position) => {
          if (isCurrent()) sync(position);
        });
      });
    }

    function attachWidget(frame, track) {
      requestWidgetApi().then((Widget) => {
        if (frameHost.firstElementChild !== frame) return;
        if (!Widget) {
          note.textContent = "Use the embedded playback controls";
          return;
        }
        const player = Widget(frame);
        const events = Widget.Events;
        const isCurrent = () => frameHost.firstElementChild === frame;
        function setPlaying(playing) {
          if (!isCurrent()) return;
          track.toggleAttribute("data-playing", playing);
          track.setAttribute("aria-label", (playing ? "Pause " : "Play ") + track.dataset.play + " on SoundCloud");
        }
        function showProgress(event, confirmed = false) {
          if (!isCurrent()) return;
          if (seekControl && Number.isFinite(event.currentPosition)) {
            seekControl.sync(event.currentPosition, confirmed);
            return;
          }
          if (!Number.isFinite(event.relativePosition)) return;
          const percent = Math.min(1, Math.max(0, event.relativePosition)) * 100;
          track.style.setProperty("--play-progress", percent + "%");
        }
        const callbacks = [
          [events.READY, () => {
            if (!isCurrent()) return;
            widgetControl = player;
            player.isPaused((paused) => setPlaying(!paused));
            attachSeek(player, track, isCurrent);
          }],
          [events.PLAY, () => setPlaying(true)],
          [events.PAUSE, () => setPlaying(false)],
          [events.PLAY_PROGRESS, showProgress],
          [events.SEEK, (event) => showProgress(event, true)],
          [events.FINISH, () => {
            setPlaying(false);
            track.style.removeProperty("--play-progress");
            seekControl?.sync(0, true);
          }],
          [events.ERROR, () => {
            if (isCurrent()) note.textContent = "Player unavailable";
            setPlaying(false);
          }]
        ];
        callbacks.forEach(([event, handler]) => player.bind(event, handler));
        releaseWidget = () => callbacks.forEach(([event]) => player.unbind(event));
      });
    }

    function show(track, autoplay, trigger) {
      if (frameHost.firstElementChild && track === selected) {
        if (autoplay && widgetControl) {
          widgetControl.toggle();
          return;
        }
        if (!autoplay || autoplayRequested) {
          frameHost.firstElementChild.focus({ preventScroll: true });
          return;
        }
      }
      clearTrackState();
      opener = trigger;
      selected = track;
      autoplayRequested = autoplay;
      requestWidgetApi();
      const widget = new URL("https://w.soundcloud.com/player/");
      widget.search = new URLSearchParams({
        url: selected.href, auto_play: String(autoplay), color: "#e8652a", visual: "false",
        show_comments: "false", show_reposts: "false", show_teaser: "false", show_user: "true"
      });
      const frame = document.createElement("iframe");
      frame.title = "SoundCloud player for " + selected.dataset.play;
      frame.allow = "autoplay";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.width = "100%";
      frame.height = "166";
      frame.src = widget.href;
      frameHost.replaceChildren(frame);
      attachWidget(frame, selected);
      title.textContent = selected.dataset.play + " · Gary Hayward";
      note.textContent = "SoundCloud player";
      external.href = selected.href;
      selected.setAttribute("aria-current", "true");
      dock.hidden = false;
      launcher.hidden = true;
      launcher.setAttribute("aria-expanded", "true");
      close.focus({ preventScroll: true });
    }

    function dismiss() {
      clearTrackState();
      frameHost.replaceChildren();
      dock.hidden = true;
      launcher.hidden = false;
      launcher.setAttribute("aria-expanded", "false");
      opener?.focus({ preventScroll: true });
    }
    tracks.forEach((track) => {
      track.addEventListener("click", (event) => {
        if (!plainClick(event)) return;
        event.preventDefault();
        show(track, true, track);
      });
    });
    launcher.hidden = false;
    launcher.addEventListener("click", () => show(selected, false, launcher));
    close.addEventListener("click", dismiss);
    dock.addEventListener("keydown", (event) => {
      if (event.key === "Escape") dismiss();
    });
    if (typeof IntersectionObserver === "function") {
      new IntersectionObserver(([entry]) => {
        document.body.classList.toggle("hero-visible", entry.intersectionRatio > .33);
      }, { threshold: .33 }).observe(document.querySelector(".hero"));
    }
  }

  setupMenu();
  document.querySelectorAll("[data-slider]").forEach(setupSlider);
  setupReleaseDeck();
  setupPhotoViewer();
  setupPlayer();
})();
