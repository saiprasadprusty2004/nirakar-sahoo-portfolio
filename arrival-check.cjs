const { chromium } = require("playwright-core");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const base = process.env.PORTFOLIO_URL || "http://127.0.0.1:3217";
(async () => {
  fs.mkdirSync("test-results", { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.addInitScript(() => {
      window.arrivals = [];
      new MutationObserver(() => {
        const state = document.documentElement?.dataset.arrival;
        if (state !== window.arrivals.at(-1)?.state)
          window.arrivals.push({ state, time: Math.round(performance.now()) });
      }).observe(document, {
        attributes: true,
        subtree: true,
        attributeFilter: ["data-arrival"],
      });
    });
    // Use the real public entry point. Replay parameters can hide a bypass.
    for (const visit of ["initial", "reload"]) {
      if (visit === "initial")
        await page.goto(base, { waitUntil: "domcontentloaded" });
      else await page.reload({ waitUntil: "domcontentloaded" });
      await page
        .locator(".arrival")
        .waitFor({ state: "visible", timeout: 3000 });
      await page.waitForFunction(
        () =>
          window.arrivals.length >= 2 &&
          !document.documentElement.dataset.arrival,
        null,
        { timeout: 10000 },
      );
      const phases = await page.evaluate(() => window.arrivals);
      console.log(visit, phases);
      assert.deepEqual(
        phases.map((row) => row.state),
        ["waiting", "opening", undefined],
      );
      assert(
        ["graphite", "drape"].includes(
          await page.locator("html").getAttribute("data-silk"),
        ),
      );
    }
    await page.goto(base + "/?intro=1#experience");
    assert.equal(
      await page.evaluate(() => window.arrivals.length),
      0,
      "Deep links skip the curtain",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(base + "/?intro=1");
    assert.equal(await page.evaluate(() => window.arrivals.length), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(base + "/?intro=1&skip=key", {
      waitUntil: "domcontentloaded",
    });
    await page.locator(".arrival").waitFor({ state: "visible", timeout: 3000 });
    await page.keyboard.press("Escape");
    await page.locator(".arrival").waitFor({ state: "hidden", timeout: 1000 });
    for (const action of ["wheel", "tap"]) {
      await page.goto(base + "/?intro=black&skip=" + action, {
        waitUntil: "domcontentloaded",
      });
      if (action === "wheel") await page.mouse.wheel(0, 50);
      else await page.mouse.click(16, 216);
      await page
        .locator(".arrival")
        .waitFor({ state: "hidden", timeout: 1400 });
    }
    // A mobile visitor on a slow connection must see the curtain even
    // when the video and all six supplementary textures are unavailable.
    await page.setViewportSize({ width: 390, height: 844 });
    const media = /\/sky\/silk-(portrait\.webm|graphite-\d\.webp)$/;
    await page.route(media, (route) => route.abort());
    await page.goto(base + "/?intro=film", { waitUntil: "domcontentloaded" });
    await page.locator("html[data-silk=drape]").waitFor({ state: "attached" });
    const halves = await page
      .locator(".wing")
      .evaluateAll((wings) =>
        wings.map((wing) => getComputedStyle(wing, "::before").backgroundImage),
      );
    assert.equal(halves.length, 2);
    assert(halves.every((layer) => layer.includes("silk-portrait.webp")));
    await page.locator(".arrival").waitFor({ state: "hidden", timeout: 6000 });
    await page.unroute(media);
    await page.goto(base + "/?intro=ivory#overview");
    await page.locator(".arrival").waitFor({ state: "hidden", timeout: 6500 });
    assert.equal(await page.locator("html").getAttribute("data-silk"), null);
    // Inspect deterministic poses without making the actual site wait.
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1250);
    for (const [width, height, shade] of [
      [1280, 800, "ivory"],
      [390, 844, "ivory"],
      [1280, 800, "graphite"],
      [390, 844, "graphite"],
    ]) {
      const prefix =
        "test-results/" + width + (shade === "ivory" ? "" : "-black");
      await page.setViewportSize({ width, height });
      await page.evaluate(async (shade) => {
        const root = document.documentElement;
        root.dataset.silk = shade === "graphite" ? "drape" : shade;
        root.dataset.arrival = "waiting";
        const preload = [...document.querySelectorAll(".silk")].map((node) => {
          const image = new Image();
          image.src = getComputedStyle(node).backgroundImage.slice(5, -2);
          return image.decode();
        });
        await Promise.all(preload);
        document
          .querySelector(".signature")
          .getAnimations()
          .forEach((a) => a.finish());
      }, shade);
      await page.screenshot({ path: prefix + "-silk.png" });
      await page.evaluate(() => {
        document.documentElement.dataset.arrival = "opening";
        const node = document.querySelector(".arrival");
        for (const a of node.getAnimations({ subtree: true })) {
          a.pause();
          a.currentTime = 525;
        }
      });
      await page.screenshot({ path: prefix + "-reveal.png" });
      await page.evaluate(
        () => delete document.documentElement.dataset.arrival,
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Opening, repeat visits, deep links, skip and reduced motion passed",
    );
  } finally {
    await browser.close();
  }
})();
