// Profile a cold opening at desktop size and on a throttled mobile viewport.
// Run the same build and Chrome settings before and after animation changes.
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
    for (const mobile of [false, true]) {
      const page = await browser.newPage({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1366, height: 768 },
        hasTouch: mobile,
        isMobile: mobile,
        deviceScaleFactor: mobile ? 3 : 1,
      });
      const cdp = await page.context().newCDPSession(page);
      if (mobile) {
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        await cdp.send("Emulation.setHardwareConcurrencyOverride", {
          hardwareConcurrency: 4,
        });
      }
      // Inspect actual calls inside the dedicated animation worker separately
      // from the page's requestAnimationFrame clock.
      const cloth = [];
      page.on("console", (message) => {
        if (message.text().startsWith("curtain "))
          cloth.push(JSON.parse(message.text().slice(8)));
      });
      await page.route("**/silk.js", async (route) => {
        const response = await route.fetch();
        const instrument = `
          const frame = self.requestAnimationFrame.bind(self), times=[];
          self.requestAnimationFrame = cb => frame(t=>{
            times.push(t);
            cb(t);
          });
          const send=self.postMessage.bind(self);
          self.postMessage = message => {
            if (message==="done") {
              const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
              console.log("curtain "+JSON.stringify({frames:times.length,
                p95Ms:Math.round(gaps[Math.floor(gaps.length*.95)]),
                over50ms:gaps.filter(t=>t>50).length,
                maxMs:Math.round(gaps.at(-1))}));
            }
            send(message);
          };
        `;
        await route.fulfill({
          response,
          body: instrument + (await response.text()),
        });
      });
      await page.addInitScript(() => {
        const data = (window.report = {
          frames: [],
          tasks: [],
          phases: [],
          contexts: [],
          clothReady: 0,
          method: null,
          playback: null,
        });
        document.addEventListener(
          "ended",
          (e) => {
            if (e.target.id !== "silk-film") return;
            const quality = e.target.getVideoPlaybackQuality();
            data.playback = {
              frames: quality.totalVideoFrames,
              dropped: quality.droppedVideoFrames,
            };
          },
          true,
        );
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...params) {
          if (type === "webgl2")
            data.contexts.push([
              this.parentElement?.className,
              Math.round(performance.now()),
            ]);
          return get.call(this, type, ...params);
        };
        new PerformanceObserver((list) => {
          for (const e of list.getEntries())
            data.tasks.push([Math.round(e.startTime), Math.round(e.duration)]);
        }).observe({ type: "longtask", buffered: true });
        new MutationObserver(() => {
          const phase = document.documentElement?.dataset.arrival || "end";
          data.phases.push([phase, Math.round(performance.now())]);
        }).observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-arrival"],
        });
        new MutationObserver(() => {
          if (document.documentElement.dataset.fabric) {
            data.method = document.documentElement.dataset.fabric;
            data.clothReady = Math.round(performance.now());
          }
        }).observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-fabric"],
        });
        requestAnimationFrame(function tick(t) {
          data.frames.push(t);
          if (t < 7000) requestAnimationFrame(tick);
        });
      });
      await page.goto(
        url +
          "/?intro=" +
          (process.argv.includes("--ivory") ? "ivory" : "black"),
      );
      await page.waitForFunction(() => performance.now() > 5150);
      await page.locator(".model canvas[data-live=true]").waitFor();
      await page.locator(".landscape[data-ready]").waitFor();
      const report = await page.evaluate(() => {
        const { frames, tasks, phases, contexts } = window.report;
        const start = phases.find(([p]) => p === "opening")?.[1];
        const end = phases.find(([p]) => p === "end")?.[1];
        function sample(a, b) {
          const deltas = frames
            .slice(1)
            .flatMap((t, i) => (t >= a && frames[i] < b ? [t - frames[i]] : []))
            .sort((a, b) => a - b);
          return {
            frames: deltas.length,
            p95Ms: Math.round(deltas[Math.floor(deltas.length * 0.95)]),
            worstMs: Math.round(deltas.at(-1)),
            over50ms: deltas.filter((x) => x > 50).length,
          };
        }
        const silk = performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes("/silk"));
        return {
          phases,
          clothReady: window.report.clothReady,
          method: window.report.method,
          playback: window.report.playback,
          contexts,
          tasks,
          silkBytes: silk.reduce((s, r) => s + r.encodedBodySize, 0),
          opening: sample(start, end),
          intro: sample(0, end),
          first5s: sample(0, 5000),
        };
      });
      console.log(
        mobile ? "Phone (4x CPU slowdown)" : "Desktop",
        JSON.stringify(report),
      );
      console.log("Three.js curtain", cloth);
      assert(report.phases.some(([p]) => p === "end"));
      if (!process.argv.includes("--ivory"))
        assert(report.method, "Use the live or pre-rendered Three.js fabric");
      assert.equal(report.contexts.length, 0, "No WebGL work on the UI thread");
      assert.equal(
        page.workers().length,
        2,
        "Both renderers are running off the UI thread",
      );
      const motion = await page.evaluate(async () => {
        const canvas = document.querySelector(".model canvas");
        const width = canvas.width;
        const heights = new Set(),
          sizes = new Set();
        const gaps = [];
        await new Promise((resolve) => {
          let start,
            last,
            step = 0;
          requestAnimationFrame(function move(t) {
            start ??= t;
            const age = t - start;
            if (last) gaps.push(t - last);
            last = t;
            if (step < 4 && age > step * 400)
              document
                .querySelector('[data-key="' + (++step % 4) + '"]')
                .click();
            if (age > 1800)
              window.scrollTo({
                top:
                  (document.documentElement.scrollHeight - innerHeight) *
                  (0.5 - 0.5 * Math.cos((Math.PI * 2 * (age - 1800)) / 3000)),
                behavior: "instant",
              });
            sizes.add(canvas.width);
            heights.add(canvas.height);
            if (age < 4800) requestAnimationFrame(move);
            else resolve();
          });
        });
        return {
          width,
          sizes: [...sizes],
          heights: [...heights],
          frames: gaps.length,
          over50: gaps.filter((t) => t > 50).length,
          p95Ms: Math.round(
            gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.95)],
          ),
        };
      });
      console.log("Interaction and scroll", motion);
      assert.deepEqual(motion.sizes, [motion.width]);
      assert.equal(motion.heights.length, 1);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
