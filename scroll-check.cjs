// Compare continuous scrolling, idle rendering and device resolution at rest.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = process.env.PORTFOLIO_URL || "http://127.0.0.1:3217";
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const [width, height, scale] of [
      [1440, 900, 1.5],
      [390, 844, 3],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: scale,
        hasTouch: width < 500,
        isMobile: width < 500,
      });
      // Inspect GL draw calls on the same renderer without a worker.
      await page.addInitScript(() => {
        delete HTMLCanvasElement.prototype.transferControlToOffscreen;
      });
      await page.goto(url);
      await page.locator(".arrival").waitFor({ state: "hidden" });
      await page.locator("canvas[data-live=true]").waitFor({ timeout: 20000 });
      await page.locator(".landscape[data-ready]").waitFor({ timeout: 20000 });
      await page.waitForTimeout(1300);
      const report = await page.evaluate(async () => {
        const board = document.querySelector(".instrument canvas");
        const sky = document.querySelector(".landscape canvas");
        const max = document.documentElement.scrollHeight - innerHeight;
        const initial = board.width;
        const track = (canvas) => {
          const gl = canvas.getContext("webgl2"),
            draw = gl.drawElements.bind(gl);
          let counts = 0,
            pixels = 0;
          gl.drawElements = (...args) => {
            counts++;
            pixels += gl.drawingBufferWidth * gl.drawingBufferHeight;
            draw(...args);
          };
          return () => ({ calls: counts, MP: Math.round(pixels / 1e6) });
        };
        const device = track(board),
          background = track(sky);
        const intervals = [];
        const sweep = () =>
          new Promise((resolve) => {
            let first, last;
            function step(t) {
              if (last) intervals.push(t - last);
              last = t;
              first ??= t;
              const p = Math.min((t - first) / 4600, 1);
              window.scrollTo({
                top: max * (0.5 - 0.5 * Math.cos(p * Math.PI * 2)),
                behavior: "instant",
              });
              if (p < 1) requestAnimationFrame(step);
              else resolve();
            }
            requestAnimationFrame(step);
          });
        await sweep();
        const scrolling = { device: device(), sky: background() };
        intervals.sort((a, b) => a - b);
        await new Promise((resolve) => setTimeout(resolve, 1100));
        return {
          frames: intervals.length,
          p50: +intervals[Math.floor(intervals.length * 0.5)].toFixed(1),
          p95: +intervals[Math.floor(intervals.length * 0.95)].toFixed(1),
          over50: intervals.filter((t) => t > 50).length,
          scrolling,
          initial,
          final: board.width,
          css: board.clientWidth,
          dpr: devicePixelRatio,
        };
      });
      console.log(width, JSON.stringify(report));
      assert(report.scrolling.sky.calls > 0);
      assert.equal(
        report.scrolling.device.calls,
        0,
        "A scroll should only move the existing device layer",
      );
      assert.equal(
        report.final,
        report.initial,
        "The display should stay sharp after scroll",
      );
      assert(
        report.final >= report.css * 2,
        "Use at least twice the CSS width at rest",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
