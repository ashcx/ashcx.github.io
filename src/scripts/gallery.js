import justifiedLayout from "justified-layout";

const gallery = document.querySelector("[data-gallery]");
const lightbox = document.querySelector("[data-lightbox]");
const viewer = lightbox?.querySelector(".lightbox-viewer");
const stage = lightbox?.querySelector(".lightbox-stage");
const preview = lightbox?.querySelector(".lightbox-preview");
const full = lightbox?.querySelector(".lightbox-full");
const counter = lightbox?.querySelector(".lightbox-counter");
const spinner = lightbox?.querySelector(".lightbox-loading");
const thumbs = lightbox ? [...lightbox.querySelectorAll(".lightbox-thumb")] : [];

const desktopLayout = {
  boxSpacing: 10,
  targetRowHeight: 255
};
const mobileLayout = {
  boxSpacing: 8,
  targetRowHeight: 168
};
let resizeFrame = 0;

function layoutConfig(containerWidth) {
  const responsive = window.innerWidth <= 620 ? mobileLayout : desktopLayout;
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
  const rowHeight = window.innerWidth <= 620 ? mobileLayout.targetRowHeight : desktopLayout.targetRowHeight;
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
    gallery.style.setProperty("--gallery-gap", `${window.innerWidth <= 620 ? mobileLayout.boxSpacing : desktopLayout.boxSpacing}px`);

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
    const entry = { image, ready: image.decode() };
    entry.ready.catch(() => decoded.get(index) === entry && decoded.delete(index));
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

function show(index, scrollBehavior = "smooth") {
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
  decodeLarge(shown)
    .then(() => settle(shown, true), () => settle(shown, false))
    .then(() => shown === activeIndex && neighbourhood(shown).forEach(decodeLarge));
}

function step(delta) {
  if (thumbs.length > 1) show(activeIndex + delta);
}

lightbox?.addEventListener("close", () => {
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

let swipe = null;

function endSwipe(event, commit) {
  if (swipe?.pointerId !== event.pointerId) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  stage.style.removeProperty("transition");
  stage.style.removeProperty("translate");
  if (commit && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
}

viewer?.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" || !event.isPrimary || thumbs.length < 2) return;
  swipe = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  stage.style.transition = "none";
});

lightbox?.addEventListener("pointermove", (event) => {
  if (swipe?.pointerId === event.pointerId) stage.style.translate = `${event.clientX - swipe.x}px 0`;
});
lightbox?.addEventListener("pointerup", (event) => endSwipe(event, true));
lightbox?.addEventListener("pointercancel", (event) => endSwipe(event, false));

gallery?.querySelectorAll(".shot").forEach((shot) => {
  shot.addEventListener("click", () => {
    lightbox.showModal();
    show(Number(shot.dataset.index), "instant");
  });
});

window.addEventListener("resize", scheduleLayout);
layoutGallery();
