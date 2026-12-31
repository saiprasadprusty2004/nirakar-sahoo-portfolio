const { chromium } = require("playwright-core");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const url = process.env.PORTFOLIO_URL || "http://127.0.0.1:3217";
const render = process.argv.includes("--render");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  fs.mkdirSync("test-results", { recursive: true });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 2000));
        errors.push(m.text());
      }
    });
    if (render)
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
    await page.goto(url, { timeout: 45000 });
    await page.locator(".arrival").waitFor({ state: "hidden" });
    await page.locator(".landscape[data-ready]").waitFor({ timeout: 14000 });
    await page.locator(".instrument canvas[data-live=true]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      for (const mode of ["light", "dark"]) {
        if (
          ((await page.locator("html").getAttribute("data-theme")) ||
            "light") !== mode
        )
          await page.locator(".themeToggle").click();
        const steps = !render
          ? ["overview", "experience", "expertise", "credentials", "contact"]
          : ["overview", "contact"];
        for (const id of steps) {
          await page.evaluate(
            (id) =>
              document
                .getElementById(id)
                .scrollIntoView({ behavior: "instant" }),
            id,
          );
          await page.waitForTimeout(id === "overview" ? 1230 : 890);
          if (render) {
            const data = await page
              .locator(".landscape canvas")
              .evaluate((c) => c.toDataURL("image/webp", 0.91));
            fs.writeFileSync(
              "public/sky/" +
                (width < 740 ? "mobile-" : "") +
                mode +
                "-" +
                id +
                ".webp",
              Buffer.from(data.split(",")[1], "base64"),
            );
          } else {
            // A locator click auto-scrolls by half the viewport when the
            // sticky button lies inside the document's scroll padding.
            const toggle = async () => {
              const rect = await page.locator(".menu").boundingBox();
              assert(rect && rect.y >= 0 && rect.y + rect.height < height);
              const y = await page.evaluate(() => scrollY);
              await page.mouse.click(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2,
              );
              assert.equal(await page.evaluate(() => scrollY), y);
            };
            if (width <= 740) {
              await toggle();
              await page.locator("nav.open").waitFor({ timeout: 1500 });
            }
            const drift = await page.evaluate(() => {
              const a = document
                .querySelector("nav a[aria-current]")
                .getBoundingClientRect();
              const b = document
                .querySelector(".navGlow")
                .getBoundingClientRect();
              return Math.max(
                Math.abs(a.left - b.left),
                Math.abs(a.right - b.right),
                Math.abs(a.top - b.top),
                Math.abs(a.bottom - b.bottom),
              );
            });
            assert(drift < 2, "Active pill should frame link, drift " + drift);
            if (width <= 740) {
              if (id === "experience") {
                await page.waitForTimeout(300);
                await page.screenshot({
                  path: "test-results/" + width + "-" + mode + "-menu.png",
                });
              }
              await toggle();
              await page
                .locator("nav")
                .waitFor({ state: "hidden", timeout: 1500 });
            }
            assert.equal(
              await page.locator("nav a[aria-current]").getAttribute("href"),
              "#" + id,
            );
          }
          await page.screenshot({
            path: "test-results/" + width + "-" + mode + "-" + id + ".png",
          });
          console.log(width, mode, id);
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
