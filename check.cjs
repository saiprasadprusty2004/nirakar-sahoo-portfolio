const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const url = process.env.PORTFOLIO_URL || "http://127.0.0.1:3217";
(async () => {
  fs.mkdirSync("test-results", { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  try {
    const test = async (width, height, reduce = false, touch = false) => {
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: touch ? 2 : 1,
        hasTouch: touch,
        isMobile: touch,
        reducedMotion: reduce ? "reduce" : "no-preference",
      });
      page.setDefaultTimeout(7000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (res) => {
        if (res.status() >= 400) errors.push(res.url() + " " + res.status());
      });
      const snap = async (name, fullPage = false) =>
        page.screenshot({
          path: "test-results/" + width + "-" + name + ".png",
          scale: "css",
          fullPage,
        });
      const press = async (target) => (touch ? target.tap() : target.click());
      await page.goto(url, { timeout: 30000 });
      await page.locator(".arrival").waitFor({ state: "hidden" });
      await page.evaluate(() => document.fonts.ready);
      if (!reduce) await page.locator("canvas[data-live=true]").waitFor();
      else await page.locator(".still").waitFor();
      await page.waitForTimeout(925);
      await snap("home");
      const layout = await page.evaluate(() => ({
        screen: innerWidth,
        content: document.documentElement.scrollWidth,
        cta: document.querySelector(".actions").getBoundingClientRect().bottom,
        figure: document.querySelector(".worktop").getBoundingClientRect()
          .bottom,
      }));
      console.log(width, layout);
      assert.equal(layout.screen, layout.content);
      const location = page.locator(".location");
      assert.match(
        await location.textContent(),
        /Anandpur, Odisha, India\s*Open to relocating/i,
      );
      assert(
        await location.evaluate((row) => {
          const last = row.getBoundingClientRect().right;
          const next = row.nextElementSibling.getBoundingClientRect().left;
          return (
            last <= next &&
            [...row.querySelectorAll("span")].every(
              (item) => item.clientHeight < 24,
            )
          );
        }),
        "Location, relocation and time should fit without overlap",
      );
      assert(
        await page
          .locator(".detail > :last-child")
          .evaluateAll(
            (columns) =>
              columns.length === 4 &&
              columns.every(
                (column) => getComputedStyle(column).opacity === "1",
              ),
          ),
        "Offscreen sections must remain legible in full-page captures",
      );
      const theme = page.locator(".themeToggle");
      await press(theme);
      await page.waitForTimeout(500);
      assert.equal(
        await page.locator("html").getAttribute("data-theme"),
        "dark",
      );
      await snap("dark", width === 1366 || width === 390);
      if (width === 1366) {
        await page.reload();
        await page.locator("canvas[data-live=true]").waitFor();
        await page.waitForTimeout(800);
        assert.equal(
          await page.locator("html").getAttribute("data-theme"),
          "dark",
        );
        const file = await page.request.get(url + "/Nirakar-Sahoo.pdf");
        assert.equal(file.status(), 200);
        assert.equal((await file.body()).subarray(0, 5).toString(), "%PDF-");
        await page.keyboard.press("3");
        assert.match(await page.locator(".sr").textContent(), /98%/);
      }
      await press(theme);
      for (const i of [1, 2, 3, 4]) {
        await press(page.locator('[data-key="' + i + '"]'));
        assert.equal(
          await page
            .locator('[data-key="' + (i % 4) + '"]')
            .getAttribute("aria-pressed"),
          "true",
        );
      }
      const dial = page.locator(".dial");
      await press(dial);
      assert.match(await page.locator(".sr").textContent(), /140/);
      if (!touch) {
        await dial.press("ArrowRight");
        assert.match(await page.locator(".sr").textContent(), /98%/);
        const b = await dial.boundingBox();
        const x = b.x + b.width / 2,
          y = b.y + b.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + b.width * 0.35, y, { steps: 7 });
        await snap("drag");
        await page.mouse.up();
        assert.match(await page.locator(".sr").textContent(), /25%/);
        await page.mouse.move(0, 0);
      }
      await page.waitForTimeout(600);
      await snap("choice");
      if (width <= 740) {
        await press(page.locator(".menu"));
        await page.waitForTimeout(270);
        await snap("menu");
      }
      await press(page.locator('nav a[href="#experience"]'));
      await page.waitForTimeout(900);
      assert.equal(
        await page.locator("nav a[aria-current]").getAttribute("href"),
        "#experience",
      );
      const role = page.locator("details").nth(1);
      await press(role.locator("summary"));
      await page.waitForTimeout(500);
      assert(await role.locator("li").first().isVisible());
      await press(role.locator("summary"));
      if (width === 1366) {
        await page.waitForTimeout(450);
        await snap("roles");
      }
      if (width <= 740) await press(page.locator(".menu"));
      await press(page.locator('nav a[href="#contact"]'));
      await page.waitForTimeout(950);
      assert.equal(
        await page.locator("nav a[aria-current]").getAttribute("href"),
        "#contact",
      );
      assert.match(
        await page.locator(".email").getAttribute("href"),
        /^mailto:nirakarsahoo77@/,
      );
      await press(page.locator("footer .scroll"));
      await page.waitForTimeout(1100);
      assert.equal(await page.evaluate(() => scrollY), 0);
      await page.close();
    };
    await test(1366, 768);
    await test(390, 844, false, true);
    await test(820, 1050, true, true);
    await test(320, 670, true, true);
    assert.deepEqual(errors, []);
    console.log(
      "Theme, keyboard, touch, dial, navigation, experience panels, fallback and PDF checks passed.",
    );
  } finally {
    if (errors.length) console.error(errors);
    await browser.close();
  }
})();
