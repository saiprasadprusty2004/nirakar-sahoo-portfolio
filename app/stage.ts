import type { createGraphics } from "./graphics";
import { modestDevice } from "./quality";

export interface View {
  part: "sky" | "board";
  width: number;
  height: number;
  dpr: number;
  modest: boolean;
  visible: boolean;
  night: boolean;
  progress: number;
  index: number;
  strike: number;
  key: number;
  turn: number | null;
  x: number;
  z: number;
  hover: number;
}

// Keep input, layout and visibility on the main thread. Transfer only a
// snapshot of the latest state, at most once per display refresh.
export function stage(
  host: HTMLElement,
  part: View["part"],
  ready: (live: boolean) => void,
  index = 0,
) {
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const modest = modestDevice();
  const view: View = {
    part,
    modest,
    index,
    width: 0,
    height: 0,
    dpr: 1,
    night: false,
    visible: true,
    progress: 0,
    key: -1,
    strike: 0,
    turn: null,
    x: 0,
    z: 0,
    hover: -1,
  };
  let worker: Worker | undefined;
  let local: Awaited<ReturnType<typeof createGraphics>> | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let live = false,
    inFrame = true,
    stopped = false,
    failed = false;
  let frame = 0,
    startTimer = 0;

  function sync() {
    frame = 0;
    if (!live) return;
    if (worker) worker.postMessage({ view });
    else local?.update({ ...view });
  }
  function change(delta: Partial<View>) {
    Object.assign(view, delta);
    if (live && !frame) frame = requestAnimationFrame(sync);
  }
  function measure() {
    change({
      width: host.clientWidth,
      height: host.clientHeight,
      dpr: devicePixelRatio,
    });
  }
  function appearance() {
    change({ night: root.dataset.theme === "dark" });
  }
  function close() {
    const wasLive = live;
    clearTimeout(startTimer);
    startTimer = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    live = false;
    worker?.terminate();
    worker = undefined;
    local?.dispose();
    local = undefined;
    canvas?.remove();
    canvas = undefined;
    if (!stopped && wasLive) ready(false);
  }
  function lost() {
    failed = true;
    close();
  }

  async function start(useWorker: boolean) {
    if (stopped || motion.matches || failed || canvas) return;
    const surface = document.createElement("canvas");
    canvas = surface;
    surface.setAttribute("aria-hidden", "true");
    if (part === "board") surface.dataset.live = "false";
    host.prepend(surface);
    measure();
    function firstPaint() {
      if (surface !== canvas) return;
      live = true;
      sync();
      if (part === "board") surface.dataset.live = "true";
      ready(true);
    }
    function retry() {
      if (surface !== canvas) return;
      close();
      void start(false);
    }
    if (
      useWorker &&
      surface.transferControlToOffscreen &&
      typeof Worker !== "undefined"
    ) {
      try {
        worker = new Worker(new URL("./graphics.worker.ts", import.meta.url));
        worker.onmessage = ({ data }) => {
          if (surface !== canvas) return;
          if (data === "ready") firstPaint();
          else if (data === "lost") lost();
          else retry();
        };
        worker.onerror = retry;
        const output = surface.transferControlToOffscreen();
        worker.postMessage({ canvas: output, view }, [output]);
        return;
      } catch {
        return retry();
      }
    }
    // Older WebKit and browsers without worker WebGL use the same scene.
    surface.addEventListener("webglcontextlost", lost, { once: true });
    try {
      const { createGraphics } = await import("./graphics");
      if (surface !== canvas) return;
      const scene = await createGraphics(surface, { ...view });
      if (surface !== canvas) return scene.dispose();
      local = scene;
      firstPaint();
    } catch {
      if (surface === canvas) lost();
    }
  }

  function schedule() {
    if (motion.matches || !window.WebGL2RenderingContext) return close();
    if (root.dataset.arrival || canvas || !view.visible || startTimer || failed)
      return;
    // The stills are renders of the same Three.js scenes. Let the curtain
    // finish before warming the two GPU contexts, and separate their starts.
    startTimer = window.setTimeout(
      () => {
        startTimer = 0;
        if (view.visible) void start(true);
      },
      part === "sky" ? 48 : modest ? 460 : 250,
    );
  }
  function visibility() {
    const visible = inFrame && !document.hidden;
    if (visible) {
      change({ visible });
      schedule();
    } else {
      // A hidden tab can be suspended before its next animation callback.
      // Stop both workers immediately, including other open preview tabs.
      cancelAnimationFrame(frame);
      Object.assign(view, { visible, x: 0, z: 0, hover: -1, turn: null });
      sync();
    }
  }
  const intersect = new IntersectionObserver(
    ([entry]) => {
      inFrame = entry.isIntersecting;
      visibility();
    },
    { rootMargin: "80px" },
  );
  intersect.observe(host);
  const dimensions = new ResizeObserver(measure);
  dimensions.observe(host);
  const theme = new MutationObserver(appearance);
  theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  const intro = new MutationObserver(schedule);
  intro.observe(root, { attributes: true, attributeFilter: ["data-arrival"] });
  document.addEventListener("visibilitychange", visibility);
  motion.addEventListener("change", schedule);
  appearance();
  visibility();
  return {
    change,
    select(index: number, key: number) {
      change({ index, key, strike: view.strike + 1 });
    },
    point(x: number, z: number, hover: number) {
      change({ x, z, hover });
    },
    turn(turn: number | null) {
      change({ turn });
    },
    dispose() {
      stopped = true;
      intersect.disconnect();
      dimensions.disconnect();
      intro.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      motion.removeEventListener("change", schedule);
      close();
    },
  };
}
