// Build the elevation and noise maps for the sky shader once, outside the browser.
const sharp = require("sharp");
const fs = require("node:fs");
fs.mkdirSync("public/sky", { recursive: true });
let seed = 1989;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grid = Float32Array.from({ length: 256 * 256 }, () => rand() * 2 - 1);
const mix = (a, b, t) => a + (b - a) * t;
function point(x, y, period) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const a = ix & (period - 1),
    b = (ix + 1) & (period - 1);
  const c = 256 * (iy & (period - 1)),
    d = 256 * ((iy + 1) & (period - 1));
  const u = x - ix,
    v = y - iy;
  const sx = u * u * (3 - 2 * u),
    sy = v * v * (3 - 2 * v);
  return mix(
    mix(grid[a + c], grid[b + c], sx),
    mix(grid[a + d], grid[b + d], sx),
    sy,
  );
}
function noise(x, y, period, layers, decay) {
  let v = 0,
    amp = 1;
  for (let i = 0; i < layers; i++) {
    v += amp * point(x, y, period);
    x = x * 2 + 3.73;
    y = y * 2 + 0.91;
    amp *= decay;
    period = Math.min(period * 2, 256);
  }
  return v;
}
const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)));
function clouds() {
  const n = 1024;
  const data = Buffer.alloc(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (8 * i) / n,
        y = (8 * j) / n;
      const wind = noise(x + 6, y, 8, 4, 0.52);
      data[j * n + i] = clamp(
        128 + 78 * noise(x + 0.34 * wind, y + 0.13 * wind, 8, 8, 0.65),
      );
    }
  return sharp(data, { raw: { width: n, height: n, channels: 1 } })
    .webp({ quality: 92 })
    .toFile("public/sky/wind.webp");
}

function ridges() {
  const width = 2048,
    height = 480;
  const pixels = Buffer.alloc(width * height * 3);
  // Project a succession of hills onto a depth map, with a gap in the
  // western ridge. Store slope illumination separately from aerial depth.
  const profiles = [
    [
      0.6, 0.62, 0.5, 0.39, 0.38, 0.48, 0.54, 0.45, 0.5, 0.59, 0.66, 0.74, 0.7,
      0.62, 0.73, 0.66, 0.81,
    ],
    [
      0.58, 0.48, 0.42, 0.28, 0.3, 0.34, 0.42, 0.41, 0.36, 0.4, 0.52, 0.56,
      0.48, 0.57, 0.69, 0.74, 0.69,
    ],
    [
      0.5, 0.39, 0.31, 0.25, 0.19, 0.22, 0.31, 0.37, 0.41, 0.33, 0.3, 0.33,
      0.51, 0.47, 0.52, 0.56, 0.63,
    ],
    [
      0.39, 0.31, 0.24, 0.16, 0.12, 0.16, 0.24, 0.29, 0.28, 0.21, 0.25, 0.29,
      0.32, 0.4, 0.49, 0.51, 0.57,
    ],
    [
      0.31, 0.23, 0.14, 0.09, 0.05, 0.08, 0.14, 0.19, 0.18, 0.12, 0.09, 0.13,
      0.21, 0.27, 0.35, 0.39, 0.46,
    ],
    [
      0.22, 0.14, 0.06, 0.005, -0.04, -0.05, -0.04, -0.03, -0.04, -0.03, -0.01,
      0.01, 0.06, 0.13, 0.19, 0.26, 0.29,
    ],
  ];
  profiles.forEach((profile, k) => {
    const tops = new Int32Array(width);
    const terrain = new Float32Array(width);
    const layers = 144;
    for (let z = 0; z < layers; z++) {
      const f = z / layers;
      for (let i = 0; i < width; i++) {
        const x = i / width;
        const p = x * (profile.length - 1);
        const segment = Math.floor(p);
        const slope = mix(profile[segment], profile[segment + 1], p - segment);
        const dx = x * 18 + k * 23 + 0.5 * f * Math.sin(x * 23 + k);
        const dy = 8 + k * 17 + f * 1.1;
        const ridge = noise(dx, dy, 256, 8, 0.61);
        const summit = slope + (0.081 - 0.006 * k) * ridge - f * f * 0.88;
        terrain[i] = summit * height;
      }
      for (let i = 0; i < width; i++) {
        const h = Math.round(terrain[i]);
        const dz =
          terrain[Math.min(width - 1, i + 3)] - terrain[Math.max(0, i - 3)];
        const light = clamp(119 + dz * 5 + rand() * 16);
        if (z === 0) tops[i] = h;
        for (let y = Math.max(0, h); y < tops[i]; y++) {
          const idx = ((height - y - 1) * width + i) * 3;
          pixels[idx] = Math.round(38 + k * 39 + f * 17);
          pixels[idx + 1] = light;
          pixels[idx + 2] = clamp(255 * f);
        }
        tops[i] = Math.min(tops[i], h);
      }
    }
  });
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 94 })
    .toFile("public/sky/ranges.webp");
}
Promise.all([clouds(), ridges()]).then((files) =>
  console.log(files.map((f) => f.size)),
);
