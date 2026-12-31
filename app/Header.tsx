"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { FiMenu, FiX, FiMapPin, FiClock, FiNavigation } from "react-icons/fi";
import { sections } from "./data";
import ThemeToggle from "./ThemeToggle";

export function LocalTime() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const tick = () => setTime(format.format(new Date()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="location mono">
      <span>
        <FiMapPin /> Anandpur, Odisha, India
      </span>
      <span>
        <FiNavigation aria-hidden="true" /> Open to relocating
      </span>
      <span>
        <FiClock /> {time || "––:––:––"} IST
      </span>
    </div>
  );
}

export function Mark() {
  return (
    <svg
      aria-hidden="true"
      width="61"
      height="29"
      viewBox="0 0 61 29"
      fill="currentColor"
    >
      <path d="M0 28V1H7.4L18 16.5V1H25V28H18L7 12V28Z" />
      <path d="M27 19h7.3c.4 2.6 2.4 3.9 5.7 3.9 2.3 0 4.2-.9 4.2-2.7 0-1.6-1.3-2.3-5-3.1L36 16.4C30.1 15.2 27.6 13 27.6 8.6 27.6 3.5 32.2.4 39 .4c7.2 0 11.3 3.5 11.7 9h-7c-.3-2.3-1.9-3.4-4.9-3.4-2.3 0-3.9 1-3.9 2.4 0 1.5 1.3 2.1 5 2.9l3 .6c6 1.3 8.6 3.8 8.6 8 0 5.5-4.6 8.7-11.8 8.7-7.6 0-12.1-3.2-12.7-9.6Z" />
      <path fill="var(--accent)" d="M54 21H61V28H54z" />
    </svg>
  );
}

export default function Header() {
  const [open, toggle] = useState(false);
  const [current, mark] = useState(sections[0]);
  const menu = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const rail = nav.current!;
    const links = Array.from(rail.querySelectorAll("a"));
    let positions: { left: number; width: number }[] = [];
    const elements = sections.map((t) =>
      document.getElementById(t.toLowerCase())!,
    );
    let starts: number[] = [],
      bottom = 0,
      active = -1;
    function align() {
      const position = positions[active];
      if (!position?.width) return;
      rail.style.setProperty("--start", position.left + "px");
      rail.style.setProperty("--width", position.width + "px");
    }
    const scroll = () => {
      const y = window.scrollY;
      const line = y + window.innerHeight * 0.34;
      let index = starts.length - 1;
      while (index > 0 && starts[index] > line) index--;
      if (y >= bottom) index = sections.length - 1;
      if (active !== index) {
        active = index;
        align();
        mark(sections[index]);
      }
    };
    const measure = () => {
      // Read geometry only when the layout changes, never on a scroll.
      positions = links.map((link) => ({
        left: link.offsetLeft,
        width: link.offsetWidth,
      }));
      bottom = document.documentElement.scrollHeight - window.innerHeight - 2;
      starts = elements.map(
        (section) => section.getBoundingClientRect().top + window.scrollY,
      );
      align();
      scroll();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    links.forEach((link) => observer.observe(link));
    elements.forEach((element) => observer.observe(element));
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!bar.current?.contains(e.target as Node)) toggle(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        toggle(false);
        menu.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [open]);
  return (
    <header ref={bar}>
      <div className="wrap bar">
        <a
          className="brand"
          href="#overview"
          aria-label="Nirakar Sahoo home"
          onClick={() => toggle(false)}
        >
          <Mark />
        </a>
        <div className="barActions">
          <ThemeToggle />
          <button
            ref={menu}
            className="menu"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-controls="site-nav"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            {open ? <FiX /> : <FiMenu />}
          </button>
        </div>
        <nav
          ref={nav}
          aria-label="Main"
          id="site-nav"
          className={open ? "open" : ""}
        >
          <span
            className="navGlow"
            style={{ "--row": sections.indexOf(current) } as CSSProperties}
            aria-hidden="true"
          />
          {sections.map((t) => (
            <a
              key={t}
              aria-current={current === t ? "location" : undefined}
              href={"#" + t.toLowerCase()}
              onClick={() => toggle(false)}
            >
              {t}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
