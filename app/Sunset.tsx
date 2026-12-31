"use client";
import { useEffect, useRef } from "react";
import type { landscape } from "./sky";

export default function Sunset() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current!;
    const canvas = node.querySelector("canvas")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let height = 1;
    let scene: Awaited<ReturnType<typeof landscape>> | undefined;
    let version = 0;
    function sync(instant = false) {
      const progress = Math.max(0, Math.min(1, window.scrollY / height));
      const night = document.documentElement.dataset.theme === "dark";
      if (scene) scene.update(progress, night, instant);
      else node.style.setProperty("--dusk", String(progress));
    }
    const onScroll = () => sync();
    const measure = () => {
      height = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      sync();
    };
    function fallback() {
      version++;
      scene?.dispose();
      scene = undefined;
      sync();
      delete node.dataset.ready;
    }
    async function setup() {
      if (reduced.matches || !window.WebGL2RenderingContext) return fallback();
      const mount = ++version;
      try {
        const { landscape } = await import("./sky");
        if (version !== mount) return;
        const sky = await landscape(canvas);
        if (version !== mount) return sky.dispose();
        scene = sky;
        sync(true);
        node.dataset.ready = "true";
      } catch {
        if (version === mount) fallback();
      }
    }
    measure();
    setup();
    const size = new ResizeObserver(measure);
    size.observe(document.body);
    const theme = new MutationObserver(onScroll);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    reduced.addEventListener("change", setup);
    canvas.addEventListener("webglcontextlost", fallback);
    return () => {
      version++;
      size.disconnect();
      theme.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      reduced.removeEventListener("change", setup);
      canvas.removeEventListener("webglcontextlost", fallback);
      scene?.dispose();
    };
  }, []);
  return (
    <div ref={root} className="landscape" aria-hidden="true">
      <canvas />
    </div>
  );
}
