import type { View } from "./stage";

export async function createGraphics(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  view: View,
) {
  if (view.part === "sky") {
    const { landscape } = await import("./sky");
    return landscape(canvas, view);
  }
  const { keyboard, loadTypeface } = await import("./scene");
  await loadTypeface();
  return keyboard(canvas, view);
}
