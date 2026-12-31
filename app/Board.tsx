"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiMousePointer } from "react-icons/fi";
import { metrics } from "./data";
import { isTypingTarget } from "./input";
import type { keyboard } from "./scene";
import "./board.css";

export default function Board() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const machine = useRef<ReturnType<typeof keyboard> | null>(null);
  const selected = useRef(0);
  const [index, setIndex] = useState(0);
  const [live, setLive] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    start: number;
    moved: boolean;
  } | null>(null);
  const choose = useCallback((next: number, key = -1) => {
    const value = ((next % metrics.length) + metrics.length) % metrics.length;
    selected.current = value;
    setIndex(value);
    setInteracted(true);
    machine.current?.select(value, key);
  }, []);

  useEffect(() => {
    const node = canvas.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    function fallback() {
      machine.current?.dispose();
      machine.current = null;
      setLive(false);
    }
    async function setup() {
      if (motion.matches || !window.WebGL2RenderingContext) return fallback();
      try {
        const { keyboard, loadTypeface } = await import("./scene");
        await loadTypeface();
        if (disposed || motion.matches || machine.current) return;
        machine.current = keyboard(node, selected.current);
        setLive(true);
      } catch {
        fallback();
      }
    }
    const key = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        isTypingTarget(e.target)
      )
        return;
      const i = ["1", "2", "3", "4"].indexOf(e.key);
      if (i < 0) return;
      const bounds = node.parentElement!.getBoundingClientRect();
      if (bounds.bottom > 130 && bounds.top < innerHeight - 90) choose(i, i);
    };
    setup();
    motion.addEventListener("change", setup);
    node.addEventListener("webglcontextlost", fallback);
    window.addEventListener("keydown", key);
    return () => {
      disposed = true;
      motion.removeEventListener("change", setup);
      node.removeEventListener("webglcontextlost", fallback);
      window.removeEventListener("keydown", key);
      machine.current?.dispose();
      machine.current = null;
    };
  }, [choose]);

  const current = metrics[index];
  return (
    <figure className="board" aria-label="Interactive career highlights">
      <div
        className="worktop"
        onPointerLeave={() => machine.current?.point(0, 0, -1)}
        onPointerMove={(e) => {
          if (
            !machine.current ||
            e.pointerType !== "mouse" ||
            drag.current ||
            (!e.movementX && !e.movementY)
          )
            return;
          const r = e.currentTarget.getBoundingClientRect();
          const id = (e.target as HTMLElement).dataset.key;
          machine.current.point(
            ((e.clientX - r.left) / r.width) * 2 - 1,
            ((e.clientY - r.top) / r.height) * 2 - 1,
            id ? Number(id) : -1,
          );
        }}
      >
        <div className="marks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="instrument">
          {!live && (
            <div
              className="still"
              style={{ backgroundImage: "url(/console/" + index + ".webp)" }}
            />
          )}
          <canvas ref={canvas} data-live={live} aria-hidden="true" />
          {[...metrics.map((m) => m.label), "Next metric"].map((name, i) => (
            <button
              key={name}
              data-key={i}
              className="hotspot"
              aria-label={name}
              aria-keyshortcuts={i < 4 ? String(i + 1) : undefined}
              aria-pressed={i < 4 ? i === index : undefined}
              style={{
                left: 31.8 + 10.66 * i + "%",
                top: 65.65 - 2.727 * i + "%",
              }}
              onClick={() => choose(i === 4 ? selected.current + 1 : i, i)}
            />
          ))}
          <button
            className="dial hotspot"
            aria-label="Turn dial to change metric"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                start: selected.current,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const turn = drag.current;
              if (!turn || !e.currentTarget.hasPointerCapture(e.pointerId))
                return;
              const difference = e.clientX - turn.x - (e.clientY - turn.y);
              if (!turn.moved && Math.abs(difference) < 4) return;
              turn.moved = true;
              const shift =
                difference / Math.max(21, e.currentTarget.clientWidth * 0.36);
              const next = Math.min(
                metrics.length - 1,
                Math.max(0, turn.start + shift),
              );
              machine.current?.turn(next);
              if (selected.current !== Math.round(next))
                choose(Math.round(next));
            }}
            onPointerCancel={() => {
              machine.current?.turn(null);
              drag.current = null;
            }}
            onPointerUp={() => {
              machine.current?.turn(null);
              if (drag.current && !drag.current.moved) drag.current = null;
            }}
            onClick={(e) => {
              if (!drag.current?.moved || e.detail === 0)
                choose(selected.current + 1);
              drag.current = null;
            }}
            onKeyDown={(e) => {
              if (
                ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"].includes(
                  e.key,
                )
              ) {
                e.preventDefault();
                choose(selected.current + (/Right|Up/.test(e.key) ? 1 : -1));
              }
            }}
          />
        </div>
      </div>
      <figcaption>
        {!interacted ? (
          <span className="hint">
            <FiMousePointer aria-hidden="true" />
            Press a key or turn the dial
          </span>
        ) : (
          <span key={index} className="reading" aria-hidden="true">
            <span>{current.note}</span>
            <span>
              {current.value} {current.label}
            </span>
          </span>
        )}
        <span className="sr" aria-live="polite" aria-atomic="true">
          {current.value} {current.label}. {current.note}
        </span>
      </figcaption>
    </figure>
  );
}
