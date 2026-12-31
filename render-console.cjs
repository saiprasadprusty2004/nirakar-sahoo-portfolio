// Render the model with an alpha channel for first paint and the no-WebGL path.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
(async () => {
  fs.mkdirSync("public/console", { recursive: true });
  fs.mkdirSync("test-results", { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    page.on("pageerror", console.error);
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error(msg.text().slice(0, 400));
    });
    await page.addInitScript(() => {
      delete HTMLCanvasElement.prototype.transferControlToOffscreen;
      const ctx = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return ctx.call(
          this,
          type,
          type === "webgl2"
            ? { ...options, preserveDrawingBuffer: true }
            : options,
        );
      };
    });
    const canvas = page.locator("canvas[data-live=true]");
    await page.goto(process.env.PORTFOLIO_URL || "http://127.0.0.1:3217/");
    await page.locator(".arrival").waitFor({ state: "hidden" });
    await canvas.waitFor({ timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    for (let i = 0; i < 4; i++) {
      if (i) await page.keyboard.press(String(i + 1));
      await page.waitForTimeout(1300);
      await page.waitForFunction(() => {
        const node = document.querySelector("canvas[data-live=true]");
        return node && !node.style.transform;
      });
      if (!i)
        await page.screenshot({ path: "test-results/home.png", scale: "css" });
      await page.screenshot({
        path: "test-results/display-" + i + ".png",
        scale: "css",
        clip: { x: 700, y: 190, width: 690, height: 550 },
      });
      const url = await canvas.evaluate((c) => c.toDataURL("image/webp", 0.96));
      fs.writeFileSync(
        "public/console/" + i + ".webp",
        Buffer.from(url.split(",")[1], "base64"),
      );
    }
  } finally {
    await browser.close();
  }
})();
