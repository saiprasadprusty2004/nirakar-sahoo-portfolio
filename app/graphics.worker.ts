import { createGraphics } from "./graphics";
import type { View } from "./stage";

// Each surface owns its animation clock. A delayed shader compile or texture
// upload on one surface doesn't block the other or the browser's event loop.
let scene: Awaited<ReturnType<typeof createGraphics>>;
self.onmessage = async ({
  data,
}: MessageEvent<{ canvas?: OffscreenCanvas; view: View }>) => {
  if (data.canvas) {
    try {
      const canvas = data.canvas;
      canvas.addEventListener("webglcontextlost", () =>
        self.postMessage("lost"),
      );
      scene = await createGraphics(canvas, data.view);
      requestAnimationFrame(() => self.postMessage("ready"));
    } catch {
      self.postMessage("unsupported");
    }
  } else {
    scene.update(data.view);
  }
};
