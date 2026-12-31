// All short timelines share one display callback. Keep fractional time on
// displays faster than 144 Hz, and never catch up after a background tab.
type Tick = (seconds: number) => void;
const active = new Set<Tick>();
let frame = 0,
  previous = 0,
  due = 0;
const interval = 1000 / 144;
function draw(now: number) {
  frame = 0;
  if (typeof document !== "undefined" && document.hidden) return;
  if (now >= due - 0.6) {
    const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    due = (previous && now - due < interval ? due : now) + interval;
    previous = now;
    active.forEach((fn) => fn(dt));
  }
  if (active.size && !frame) frame = requestAnimationFrame(draw);
}
function resume() {
  previous = due = 0;
  if (
    (typeof document === "undefined" || !document.hidden) &&
    active.size &&
    !frame
  )
    frame = requestAnimationFrame(draw);
}
export function onFrame(fn: Tick) {
  active.add(fn);
  if (active.size === 1) {
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", resume);
    resume();
  }
  return () => {
    active.delete(fn);
    if (!active.size) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (typeof document !== "undefined")
        document.removeEventListener("visibilitychange", resume);
    }
  };
}
