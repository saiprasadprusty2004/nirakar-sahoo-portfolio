const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const base = process.env.PORTFOLIO_URL || "http://127.0.0.1:3217";
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await b.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Emulation.setHardwareConcurrencyOverride", {
      hardwareConcurrency: 4,
    });
    await page.goto(base + "/#experience", { waitUntil: "domcontentloaded" });
    await page.locator(".landscape[data-ready]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      let last;
      const panel = document.querySelector(".roles");
      new ResizeObserver(([entry]) => {
        if (window.sample && last !== entry.contentRect.height)
          window.sample.heights++;
        last = entry.contentRect.height;
      }).observe(panel);
      panel.addEventListener(
        "touchstart",
        () => {
          const sample = (window.sample = {
            start: performance.now(),
            heights: 0,
            frames: [],
          });
          let last = sample.start;
          requestAnimationFrame(function next() {
            const now = performance.now();
            sample.frames.push(now - last);
            last = now;
            if (now - sample.start < 500) requestAnimationFrame(next);
          });
        },
        { passive: true },
      );
      panel.addEventListener("click", () => {
        if (window.sample)
          window.sample.click = performance.now() - window.sample.start;
      });
      panel.addEventListener(
        "toggle",
        () => {
          if (window.sample)
            window.sample.toggle = performance.now() - window.sample.start;
        },
        true,
      );
    });
    const report = [];
    for (const mode of ["light", "dark"]) {
      if (mode === "dark") await page.locator(".themeToggle").tap();
      assert.equal(
        (await page.locator("html").getAttribute("data-theme")) || "light",
        mode,
      );
      for (const index of [1, 2, 3]) {
        const role = page.locator(".roles details").nth(index);
        const button = role.locator(".expand");
        await button.evaluate((el) =>
          el.scrollIntoView({ behavior: "instant", block: "center" }),
        );
        await page.waitForTimeout(460);
        for (const open of [true, false]) {
          const box = await button.boundingBox();
          const tap = () =>
            page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
          await tap();
          await page.waitForTimeout(550);
          assert.equal(await role.evaluate((el) => el.open), open);
          const result = await page.evaluate(() => {
            const { heights, click, toggle, frames } = window.sample;
            window.sample = null;
            return {
              heights,
              click: Math.round(click),
              toggle: Math.round(toggle),
              worst: Math.round(Math.max(...frames)),
              over33: frames.filter((n) => n > 33.4).length,
            };
          });
          report.push(result);
          const after = await button.boundingBox();
          const drift = Math.abs(
            after.y + after.height / 2 - box.y - box.height / 2,
          );
          assert(drift < 2, "Button shifted during toggle");
          assert.equal(result.heights, 1, "Expected one panel resize per tap");
        }
      }
    }
    console.log(
      "12 touch toggles",
      Object.fromEntries(
        Object.keys(report[0]).map((k) => [
          k,
          {
            mean: +(
              report.reduce((sum, r) => sum + r[k], 0) / report.length
            ).toFixed(1),
            max: Math.max(...report.map((r) => r[k])),
          },
        ]),
      ),
    );
    // Keep the same touch point while the previous icon rotation is still in flight.
    const role = page.locator(".roles details").last();
    const box = await role.locator(".expand").boundingBox();
    for (const open of [true, false, true, false]) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(70);
      assert.equal(
        await role.evaluate((el) => el.open),
        open,
        "Missed a quick tap",
      );
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await role.locator("summary").press("Enter");
    assert(await role.evaluate((el) => el.open));
    assert.equal(
      await role
        .locator(".responsibilities")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    await role.locator("summary").press("Space");
    assert.equal(await role.evaluate((el) => el.open), false);
    assert.deepEqual(errors, []);
    console.log("Rapid taps, reduced motion and keyboard toggles passed.");
  } finally {
    await b.close();
  }
})();
