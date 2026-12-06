import justifiedLayout from "justified-layout";
import { breakpoints } from "@lib/breakpoints";

const gallery = document.querySelector("[data-gallery]");
const lightbox = document.querySelector("[data-lightbox]");
const viewer = lightbox?.querySelector(".lightbox-viewer");
const stage = lightbox?.querySelector(".lightbox-stage");
const preview = lightbox?.querySelector(".lightbox-preview");
const full = lightbox?.querySelector(".lightbox-full");
const counter = lightbox?.querySelector(".lightbox-counter");
const spinner = lightbox?.querySelector(".lightbox-loading");
const thumbs = lightbox ? [...lightbox.querySelectorAll(".lightbox-thumb")] : [];
const peeks = lightbox ? [...lightbox.querySelectorAll(".lightbox-peek")] : [];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const desktopLayout = {
  boxSpacing: 10,
  targetRowHeight: 255
};
const mobileLayout = {
  boxSpacing: 8,
  targetRowHeight: 168
};
let resizeFrame = 0;

const currentLayout = () => (window.innerWidth <= breakpoints.mobile ? mobileLayout : desktopLayout);

function layoutConfig(containerWidth) {
  const responsive = currentLayout();
  return {
    containerWidth,
    containerPadding: 0,
    boxSpacing: responsive.boxSpacing,
    targetRowHeight: responsive.targetRowHeight,
    targetRowHeightTolerance: 0.25,
    showWidows: true,
    widowLayoutStyle: "left"
  };
}

function applyFallbackLayout(shots) {
  const rowHeight = currentLayout().targetRowHeight;
  gallery.style.removeProperty("height");
  gallery.style.removeProperty("--gallery-gap");

  for (const shot of shots) {
    const ratio = Number(shot.dataset.ratio || 1.5);
    shot.style.position = "relative";
    shot.style.left = "auto";
    shot.style.top = "auto";
    shot.style.width = `${Math.max(120, ratio * rowHeight)}px`;
    shot.style.height = `${rowHeight}px`;
  }
}

function layoutGallery() {
  if (!gallery) return;

  const shots = [...gallery.querySelectorAll(".shot")];
  if (shots.length === 0) {
    gallery.style.height = "0px";
    return;
  }

  const width = gallery.clientWidth;
  if (!width) {
    applyFallbackLayout(shots);
    return;
  }

  try {
    const layout = justifiedLayout(
      shots.map((shot) => Number(shot.dataset.ratio || 1.5)),
      layoutConfig(width)
    );

    gallery.style.height = `${layout.containerHeight}px`;
    gallery.style.setProperty("--gallery-gap", `${currentLayout().boxSpacing}px`);

    layout.boxes.forEach((box, index) => {
      const shot = shots[index];
      if (!shot) return;
      shot.style.position = "absolute";
      shot.style.left = `${box.left}px`;
      shot.style.top = `${box.top}px`;
      shot.style.width = `${box.width}px`;
      shot.style.height = `${box.height}px`;
    });
  } catch {
    applyFallbackLayout(shots);
  }
}

function scheduleLayout() {
  if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
  resizeFrame = window.requestAnimationFrame(() => {
    resizeFrame = 0;
    layoutGallery();
  });
}

// Large images for the active photo and its neighbours. Kept to three because each
// decoded 2550px photo holds roughly 25 MB of bitmap memory.
const decoded = new Map();
let activeIndex = -1;
let spinnerTimer = 0;

function wrap(index) {
  return (index + thumbs.length) % thumbs.length;
}

function neighbourhood(index) {
  return new Set([index, wrap(index - 1), wrap(index + 1)]);
}

function evictExcept(keep) {
  for (const [index, entry] of decoded) {
    if (keep.has(index)) continue;
    entry.image.removeAttribute("src");
    decoded.delete(index);
  }
}

function decodeLarge(index) {
  if (!decoded.has(index)) {
    const image = new Image();
    image.decoding = "async";
    image.src = thumbs[index].dataset.large;
    const entry = { image, ready: image.decode(), done: false };
    entry.ready.then(
      () => {
        entry.done = true;
        if (decoded.get(index) === entry && index !== activeIndex) showPeeks();
      },
      () => decoded.get(index) === entry && decoded.delete(index)
    );
    decoded.set(index, entry);
  }
  return decoded.get(index).ready;
}

function settle(index, decodedOk) {
  if (index !== activeIndex) return;
  clearTimeout(spinnerTimer);
  spinner.hidden = true;
  if (!decodedOk) return;
  full.src = thumbs[index].dataset.large;
  full.hidden = false;
}

// The photos either side of the active one, a page away, shown while swiping.
function showPeeks() {
  if (activeIndex === -1) return;
  for (const peek of peeks) {
    const index = wrap(activeIndex + Number(peek.dataset.side));
    const thumb = thumbs[index];
    peek.style.setProperty("--ratio", thumb.style.getPropertyValue("--ratio"));
    peek.src = decoded.get(index)?.done ? thumb.dataset.large : thumb.querySelector("img").src;
  }
}

function show(index, scrollBehavior = "smooth") {
  finishSlide();
  const shown = wrap(index);
  const thumb = thumbs[shown];
  activeIndex = shown;
  thumbs.forEach((button, i) => (i === shown ? button.setAttribute("aria-current", "true") : button.removeAttribute("aria-current")));
  thumb.scrollIntoView({ block: "nearest", inline: "center", behavior: scrollBehavior });
  counter.textContent = `${shown + 1} / ${thumbs.length}`;
  stage.style.setProperty("--ratio", thumb.style.getPropertyValue("--ratio"));
  stage.setAttribute("aria-label", thumb.dataset.alt);
  full.hidden = true;
  preview.src = thumb.querySelector("img").src;
  clearTimeout(spinnerTimer);
  spinnerTimer = setTimeout(() => (spinner.hidden = false), 120);

  evictExcept(neighbourhood(shown));
  showPeeks();
  decodeLarge(shown)
    .then(() => settle(shown, true), () => settle(shown, false))
    .then(() => shown === activeIndex && neighbourhood(shown).forEach(decodeLarge));
}

function step(delta) {
  finishSlide();
  if (thumbs.length > 1) show(activeIndex + delta);
}

lightbox?.addEventListener("close", () => {
  drag = null;
  slide?.animation.cancel();
  slide = null;
  resetStage();
  activeIndex = -1;
  clearTimeout(spinnerTimer);
  spinner.hidden = true;
  evictExcept(new Set());
  full.removeAttribute("src");
  preview.removeAttribute("src");
});

lightbox?.addEventListener("click", (event) => {
  const target = event.target;
  const thumb = target.closest(".lightbox-thumb");
  if (target === lightbox || target === stage || target === viewer) lightbox.close();
  else if (target.closest(".lightbox-close")) lightbox.close();
  else if (target.closest(".lightbox-prev")) step(-1);
  else if (target.closest(".lightbox-next")) step(1);
  else if (thumb) show(thumbs.indexOf(thumb));
});

lightbox?.addEventListener("keydown", (event) => {
  const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!delta || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  step(delta);
});

// Touch paging. The stage follows the finger 1:1; on release it finishes the page turn
// or slides back, starting at the finger's speed and easing out without overshoot.
const easeOut = "cubic-bezier(0.2, 0.6, 0.3, 1)";
const easeOutStartSlope = 3;
let drag = null;
let slide = null;
let offset = 0;

function setOffset(x) {
  offset = x;
  stage.style.translate = x ? `${x}px 0` : "";
}

function resetStage() {
  setOffset(0);
  stage.classList.remove("is-swiping");
}

function finishSlide() {
  if (!slide) return;
  const { animation, done } = slide;
  slide = null;
  animation.cancel();
  done();
}

function slideTo(target, velocity, done) {
  const distance = Math.abs(target - offset);
  const speed = Math.max(Math.abs(velocity), 1.2);
  const duration = reducedMotion.matches ? 0 : Math.min(360, Math.max(180, (easeOutStartSlope * distance) / speed));
  const animation = stage.animate({ translate: [`${offset}px 0`, `${target}px 0`] }, { duration, easing: easeOut });
  setOffset(target);
  slide = { animation, done };
  animation.onfinish = () => slide?.animation === animation && finishSlide();
}

function releaseVelocity(samples, now) {
  const recent = samples.filter((sample) => now - sample.t < 80);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent.at(-1);
  return last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
}

function release(event, cancelled) {
  if (drag?.pointerId !== event.pointerId) return;
  const { axis, samples } = drag;
  drag = null;
  if (axis !== "x") return;

  const page = stage.clientWidth + parseFloat(getComputedStyle(stage).getPropertyValue("--page-gap"));
  const velocity = cancelled ? 0 : releaseVelocity(samples, event.timeStamp);
  const flung = Math.abs(velocity) > 0.3 && Math.sign(velocity) === Math.sign(offset);
  if (!cancelled && (flung || Math.abs(offset) > page / 2)) {
    const delta = offset < 0 ? 1 : -1;
    slideTo(-delta * page, velocity, () => {
      resetStage();
      show(activeIndex + delta);
    });
  } else {
    slideTo(0, velocity, resetStage);
  }
}

viewer?.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" || thumbs.length < 2) return;
  if (!event.isPrimary) {
    if (drag) release({ pointerId: drag.pointerId }, true);
    return;
  }
  finishSlide();
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, axis: null, samples: [] };
});

lightbox?.addEventListener("pointermove", (event) => {
  if (drag?.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.axis) {
    if (Math.hypot(dx, dy) < 8) return;
    drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (drag.axis === "x") stage.classList.add("is-swiping");
  }
  if (drag.axis !== "x") return;
  drag.samples.push({ x: event.clientX, t: event.timeStamp });
  if (drag.samples.length > 12) drag.samples.shift();
  setOffset(dx);
});
lightbox?.addEventListener("pointerup", (event) => release(event, false));
lightbox?.addEventListener("pointercancel", (event) => release(event, true));

gallery?.querySelectorAll(".shot").forEach((shot) => {
  shot.addEventListener("click", () => {
    lightbox.showModal();
    show(Number(shot.dataset.index), "instant");
  });
});

window.addEventListener("resize", scheduleLayout);
layoutGallery();
