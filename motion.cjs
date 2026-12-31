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
    for (const width of [1366, 390]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 768 },
        deviceScaleFactor: width === 390 ? 2 : 1,
        hasTouch: width === 390,
      });
      // Exercise the direct WebGL fallback, where the GL context is
      // inspectable. performance.cjs covers the normal worker path.
      await page.addInitScript(() => {
        delete HTMLCanvasElement.prototype.transferControlToOffscreen;
      });
      await page.goto(url);
      await page.locator(".arrival").waitFor({ state: "hidden" });
      await page.locator("canvas[data-live=true]").waitFor({ timeout: 10000 });
      await page.waitForTimeout(1000);
      const report = await page.evaluate(async () => {
        const gl = document.querySelector(".model canvas").getContext("webgl2");
        const initialWidth = gl.drawingBufferWidth;
        const draw = gl.drawElements.bind(gl);
        let calls = 0;
        let resizes = 0;
        let width = initialWidth;
        gl.drawElements = (...args) => {
          if (width !== gl.drawingBufferWidth) {
            width = gl.drawingBufferWidth;
            resizes++;
          }
          calls++;
          draw(...args);
        };
        const frames = [];
        const slowFrames = [];
        const keys = [...document.querySelectorAll("button[data-key]")];
        let last = 0,
          index = 0,
          start,
          lastCalls = 0,
          activeFrames = 0;
        await new Promise((resolve) => {
          function next(t) {
            if (!start) start = t;
            const elapsed = t - start;
            if (elapsed >= index * 520 && index < 6) keys[++index % 4].click();
            if (last) {
              frames.push(t - last);
              if (t - last > 50 && slowFrames.length < 10)
                slowFrames.push({
                  atMs: Math.round(elapsed),
                  duration: Math.round(t - last),
                  width,
                });
            }
            last = t;
            if (calls !== lastCalls) activeFrames++;
            lastCalls = calls;
            if (elapsed < 3120) requestAnimationFrame(next);
            else resolve();
          }
          requestAnimationFrame(next);
        });
        frames.sort((a, b) => a - b);
        await new Promise((resolve) => setTimeout(resolve, 700));
        const before = calls;
        await new Promise((resolve) => setTimeout(resolve, 400));
        const idleDraws = calls - before;
        // Count whole console frames, independent of the number of meshes.
        const clear = gl.clear.bind(gl);
        let themeFrames = 0;
        gl.clear = (...args) => {
          themeFrames++;
          clear(...args);
        };
        document.querySelector(".themeToggle").click();
        await new Promise((resolve) => setTimeout(resolve, 750));
        return {
          intervals: frames.length,
          activeFrames,
          medianMs: frames[Math.floor(frames.length * 0.5)].toFixed(1),
          p95Ms: frames[Math.floor(frames.length * 0.95)].toFixed(1),
          over50ms: frames.filter((t) => t > 50).length,
          slowFrames,
          idleDraws,
          themeFrames,
          initialWidth,
          resizes,
          viewportWidth: gl.getParameter(gl.VIEWPORT)[2],
          bufferWidth: gl.drawingBufferWidth,
        };
      });
      console.log(width, report);
      assert(report.activeFrames > 0);
      assert.equal(report.idleDraws, 0);
      assert.equal(
        report.themeFrames,
        1,
        "One full-size console draw on theme change",
      );
      assert.equal(report.resizes, 0);
      assert.equal(report.viewportWidth, report.bufferWidth);
      assert.equal(
        report.bufferWidth,
        report.initialWidth,
        "Return to full resolution once idle",
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.locator(".still").waitFor();
      await page.keyboard.press("4");
      assert.match(await page.locator(".sr").textContent(), /25%/);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.locator("canvas[data-live=true]").waitFor({ timeout: 7000 });
      await page.close();
    }
    const fallback = await browser.newPage();
    await fallback.addInitScript(() =>
      Object.defineProperty(window, "WebGL2RenderingContext", {
        value: undefined,
      }),
    );
    await fallback.goto(url);
    for (let i = 0; i < 4; i++) {
      await fallback.locator('[data-key="' + i + '"]').click();
      await fallback.waitForFunction(
        (i) =>
          document
            .querySelector(".still")
            ?.style.backgroundImage.includes(i + ".webp"),
        i,
        { timeout: 4000 },
      );
      const src = await fallback
        .locator(".still")
        .evaluate((n) => getComputedStyle(n).backgroundImage.slice(5, -2));
      const res = await fallback.request.get(src);
      assert.equal(res.status(), 200);
      assert.equal(res.headers()["content-type"], "image/webp");
    }
    console.log("No-WebGL readouts and reduced-motion switching passed.");
  } finally {
    await browser.close();
  }
})();
