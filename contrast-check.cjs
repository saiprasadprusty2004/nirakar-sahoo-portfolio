const { chromium } = require("playwright-core");
const sharp = require("sharp");
const assert = require("node:assert/strict");
const url = process.env.PORTFOLIO_URL || "http://127.0.0.1:3217";

// Compare each title and the text in Experience with the composited pixels
// beneath its lines. Hide just the glyph paint for the background sample.
const linear = (n) =>
  n <= 10 ? n / 3294.6 : Math.pow((n / 255 + 0.055) / 1.055, 2.4);
const luminance = (r, g, b) =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

async function check(page, width, height, mode) {
  await page.setViewportSize({ width, height });
  const active =
    (await page.locator("html").getAttribute("data-theme")) || "light";
  if (active !== mode) {
    await page.locator(".themeToggle").click();
    // Navigation links interpolate between the two ink colors on toggle.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.transitionProperty === "color")
          .map((a) => a.finished),
      ),
    );
  }
  const colors = await page
    .locator(
      "h1,h2,h3,p,.serial,.job,.company,li,.period,nav a,.button,.location,.email",
    )
    .evaluateAll((nodes) => [
      ...new Set(nodes.map((node) => getComputedStyle(node).color)),
    ]);
  assert.deepEqual(
    colors,
    [mode === "light" ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)"],
    "Consistent high-contrast text across controls and copy",
  );
  const sections = [
    "overview",
    "experience",
    "expertise",
    "credentials",
    "contact",
  ];
  const min = {};
  for (const id of sections) {
    await page.evaluate(
      (id) =>
        document.getElementById(id).scrollIntoView({ behavior: "instant" }),
      id,
    );
    await page.waitForTimeout(470);
    const boxes = await page.evaluate((id) => {
      const copy = document.getElementById(id);
      return [
        ...copy.querySelectorAll(
          "h1,h2,.intro p,.serial,.job,.company,details[open] li,.period",
        ),
      ].flatMap((el) => {
        const style = getComputedStyle(el);
        const color = style.color.match(/\d+/g).map(Number);
        const range = document.createRange();
        return [...el.childNodes]
          .filter((n) => n.nodeType === 3 && n.textContent.trim())
          .flatMap((node) => {
            range.selectNodeContents(node);
            return [...range.getClientRects()].map((r) => ({
              type: el.matches("h1,h2")
                ? el.localName
                : el.className || el.localName,
              color,
              x0: r.left,
              x1: r.right,
              y0: r.top + r.height * 0.18,
              y1: r.bottom - r.height * 0.18,
            }));
          });
      });
    }, id);
    const { data, info } = await sharp(await page.screenshot({ scale: "css" }))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (const { type, color, x0, x1, y0, y1 } of boxes) {
      const fg = luminance(...color);
      for (
        let y = Math.max(Math.ceil(y0), 76);
        y < Math.min(y1, height);
        y += 4
      ) {
        for (
          let x = Math.max(Math.ceil(x0), 0);
          x < Math.min(x1, width);
          x += 4
        ) {
          const i = 3 * (y * info.width + x);
          const bg = luminance(data[i], data[i + 1], data[i + 2]);
          const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
          if (!min[type] || ratio < min[type]) min[type] = ratio;
        }
      }
    }
  }
  console.log(
    width,
    mode,
    Object.fromEntries(
      Object.entries(min).map(([name, ratio]) => [name, +ratio.toFixed(2)]),
    ),
  );
  assert(
    min.h1 > 4.5 && min.h2 > 4.5 && min.job > 4.5,
    "Name and section headings",
  );
  assert(
    min.company > 4.5 && min.li > 4.5 && min.p > 4.5,
    "Experience and introduction copy",
  );
}
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
    });
    await page.goto(url);
    await page.locator(".arrival").waitFor({ state: "hidden" });
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({
      content:
        "h1,h2,.intro p,.serial,.job,.company,li,.period {-webkit-text-fill-color:transparent !important;text-shadow:none!important}",
    });
    for (const [w, h] of [
      [1366, 768],
      [815, 780],
      [390, 844],
    ])
      for (const mode of ["light", "dark"]) await check(page, w, h, mode);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await check(page, 390, 844, "dark");
    await check(page, 1366, 768, "light");
  } finally {
    await browser.close();
  }
})();
