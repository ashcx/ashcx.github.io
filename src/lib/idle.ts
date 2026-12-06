export function runWhenIdle(callback: () => void, timeout: number) {
  if ("requestIdleCallback" in window) window.requestIdleCallback(callback, { timeout });
  else setTimeout(callback, 1000);
}

export function afterLoad(callback: () => void) {
  if (document.readyState === "complete") callback();
  else window.addEventListener("load", callback, { once: true });
}
