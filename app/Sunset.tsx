"use client";
import { useEffect, useRef } from "react";
import { stage } from "./stage";

export default function Sunset() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current!;
    let height = 1,
      live = false;
    const scene = stage(node, "sky", (active) => {
      live = active;
      if (active) node.dataset.ready = "true";
      else {
        delete node.dataset.ready;
        sync();
      }
    });
    function sync() {
      const progress = Math.max(0, Math.min(1, window.scrollY / height));
      if (!live) node.style.setProperty("--dusk", String(progress));
      scene?.change({ progress });
    }
    const measure = () => {
      height = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      sync();
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(document.body);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      size.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", measure);
      scene.dispose();
    };
  }, []);
  return (
    <div ref={root} className="landscape" aria-hidden="true">
      <span />
    </div>
  );
}
