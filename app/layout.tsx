import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./style.css";
import "./glass.css";
import "./arrival.css";
import Arrival from "./Arrival";

// Decide before the first paint. Without JavaScript the document stays open.
const appearance = `
(() => {
  const page = document.documentElement;
  try {
    if (localStorage.getItem("ns:theme") === "dark") page.dataset.theme = "dark";
  } catch {}
  if (["#experience","#expertise","#credentials","#contact"].includes(location.hash)) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const intro = new URLSearchParams(location.search).get("intro");
  const graphite = intro !== "ivory";
  const portrait = matchMedia("(orientation: portrait)").matches;
  if (graphite) {
    page.dataset.silk = "graphite";
    const poster = new Image();
    poster.fetchPriority = "high";
    poster.src = "/sky/silk-" + (portrait ? "portrait" : "wide") + ".webp";
  }
  page.dataset.arrival = "waiting";

  // Every homepage load gets a curtain. A background tab should still
  // have its full opening ahead of it when the visitor first sees it.
  const events = new AbortController();
  let worker, timer, film, attached = false;
  const stopMedia = () => {
    worker?.terminate();
    worker = null;
    if (film) {
      film.pause();
      film.removeAttribute("src");
      film.load();
      film = null;
    }
  };
  const done = () => {
    if (events.signal.aborted) return;
    events.abort();
    clearTimeout(timer);
    stopMedia();
    delete page.dataset.arrival;
    delete page.dataset.fabric;
  };
  for(const event of ["pointerdown","keydown","wheel","touchstart","hashchange","pagehide"]) {
    addEventListener(event, done, { passive: true, signal: events.signal });
  }
  const reveal = () => {
    if (page.dataset.arrival === "waiting") page.dataset.arrival = "opening";
  };
  const fallback = () => {
    if (events.signal.aborted) return;
    if (graphite) page.dataset.silk = "drape";
    stopMedia();
    clearTimeout(timer);
    delete page.dataset.fabric;
    addEventListener("animationend", e => {
      if (e.animationName === "part-silk") done();
    }, { signal: events.signal });
    setTimeout(reveal, attached ? 80 : 820);
    timer = setTimeout(done, 3100);
  };

  const canRender = window.Worker && window.WebGL2RenderingContext &&
      HTMLCanvasElement.prototype.transferControlToOffscreen;
  const modest = (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory || 8) <= 4 || matchMedia("(pointer: coarse)").matches;
  // When the existing 60 fps mesh render covers the full pixel buffer,
  // start it immediately instead of compiling another WebGL context first.
  const scale = Math.min(devicePixelRatio, Math.sqrt(2560000/(innerWidth*innerHeight)));
  const width = Math.round(innerWidth*scale), height = Math.round(innerHeight*scale);
  const fullSize = portrait ? width <= 900 && height <= 1600 : width <= 1600 && height <= 1000;
  const useFilm = intro === "film" || ((modest || fullSize) && intro !== "live");
  function playRender() {
    if (events.signal.aborted) return;
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    const video = document.getElementById("silk-film");
    // WebKit can report VP9 playback without transparent video support.
    if (!video || navigator.vendor === "Apple Computer, Inc." ||
        !video.canPlayType('video/webm; codecs="vp9"')) return fallback();
    film = video;
    film.muted = true;
    film.src = "/sky/silk-" + (portrait ? "portrait" : "wide") + ".webm";
    const options = {signal:events.signal, once:true};
    film.addEventListener("playing", () => {
      if (!film) return;
      clearTimeout(timer);
      timer = setTimeout(done, 3700);
      page.dataset.fabric = "film";
    }, options);
    film.addEventListener("timeupdate", () => {
      if (film && film.currentTime >= .75) reveal();
    }, {signal:events.signal});
    film.addEventListener("ended", done, options);
    film.addEventListener("error", fallback, options);
    // Slow media should reveal the page with the CSS folds, never a cut.
    timer = setTimeout(fallback, 2700);
    film.play().catch(() => {if (film) fallback()});
  }
  function start() {
    if (events.signal.aborted) return;
    const element = document.getElementById("silk-canvas");
    if (!element || !document.getElementById("silk-film")) return requestAnimationFrame(start);
    clearTimeout(timer);
    if (!worker) return playRender();
    try {
      const canvas = element.transferControlToOffscreen();
      worker.postMessage({canvas, width, height},[canvas]);
      attached = true;
      timer = setTimeout(playRender, intro === "live" ? 4300 : 1300);
    } catch { playRender(); }
  }
  function begin() {
    if (document.hidden || events.signal.aborted) return;
    document.removeEventListener("visibilitychange", begin);
    if (!graphite) return fallback();
    if (canRender && !(useFilm && navigator.vendor !== "Apple Computer, Inc.")) {
      try {
        worker = new Worker("/silk.js");
        worker.onerror = () => {if(attached) playRender(); else worker = null;};
        worker.onmessage = ({data}) => {
          if (events.signal.aborted || !worker) return;
          if (data === "ready") {
            clearTimeout(timer);
            page.dataset.fabric = "live";
            timer = setTimeout(done, 4000);
          } else if (data === "open") reveal();
          else if (data === "done") done();
          else playRender();
        };
      } catch {}
    }
    requestAnimationFrame(start);
    timer = setTimeout(done, 5000);
  }
  if (document.hidden) document.addEventListener("visibilitychange", begin, {signal:events.signal});
  else begin();
})();
`;

export const metadata = {
  title: "Nirakar Sahoo | HR Operations & Shared Services",
  description:
    "Nirakar Sahoo’s experience in HR operations, employee relations, timekeeping and workforce planning across fulfillment, transportation and last-mile delivery in India.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <head>
        <script
          id="appearance"
          dangerouslySetInnerHTML={{ __html: appearance }}
        />
      </head>
      <body>
        <Arrival />
        {children}
      </body>
    </html>
  );
}
