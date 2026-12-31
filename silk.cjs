// Render high-resolution satin once. Each side has three overlapping folds.
// Their edges and shadows are part of the textures, so the browser only has
// to composite transforms while the hem swings and the fabric gathers.
const sharp = require("sharp");
const { sin, cos, exp, atan, max, min, PI } = Math;
const tau = 2 * PI;
const gauss = (x) => exp(-x * x);
const clamp = (x) => min(1, max(0, x));
const ramp = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const width = 720,
  height = 1536;
const configs = [
  // Length, depth and phase of the primary and secondary pleating.
  [2.13, 0.79, 1.49],
  [2.44, 0.88, 2.2],
  [1.84, 0.73, 4.9],
  [2.52, 0.79, 2.12],
  [2.16, 0.81, 0.42],
  [2.03, 0.76, 4.35],
];
async function render(i) {
  const [frequency, amplitude, phase] = configs[i];
  const front = i % 3 === 2,
    back = i % 3 === 0,
    side = i > 2 ? 1 : -1;
  const day = Buffer.alloc(width * height * 4),
    night = Buffer.alloc(day.length);
  const depth = new Float32Array(width);
  let seed = 732 + i;
  for (let y = 0; y < height; y++) {
    const v = y / height;
    const bend = sin(v * 5.4 + phase * 0.65);
    const drape =
      0.072 * bend + 0.19 * (v - 0.63) ** 2 - 0.046 * cos(v * 7 + phase * 0.54);
    // Silhouette and foreground crest follow the same hanging curve.
    const edge = back ? 0 : 0.16 + drape + 0.017 * cos(v * 9 + phase);
    const lip = front
      ? 0.949 +
        0.026 * sin(5.13 * v + 0.32 + side * 0.4) +
        0.012 * cos(8.3 * v + side * 0.55)
      : 1;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const t = (u - edge) / (lip - edge);
      const s =
        t +
        0.035 * sin(8.4 * t - 3 * v + phase) +
        0.021 * sin(11 * t + v * 5.7) +
        0.032 * cos(v * 6.3 - 3.9 * t + phase) * sin(t * PI);
      const crest =
        tau * (s * frequency + 0.052 * sin(s * 7 + v * 3 + phase) + 0.69);
      const broad =
        cos(crest) * (0.91 + 0.13 * sin(3.4 * v + 8 * s)) +
        0.136 * sin(2 * crest + 0.6);
      const mid =
        0.173 * cos(s * 28.3 + phase + 1.3 * sin(4 * v + phase + s * 7.1));
      const small = 0.063 * sin(s * 47 + 1.36 * cos(s * 9.7 + v * 5.2) + phase);
      depth[x] =
        ((broad + mid + small) * amplitude * (lip - edge) * width) /
        (tau * frequency);
    }
    // Estimate horizon angles on both sides. Occluded valleys collect warm
    // bounced light, while the silk fibres pick up a narrow grazing highlight.
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const t = (u - edge) / (lip - edge);
      const slope = (depth[min(x + 1, width - 1)] - depth[max(x - 1, 0)]) * 0.5;
      let left = 0,
        right = 0;
      for (let k = 9; k < width; k = Math.ceil(k * 1.48)) {
        if (x >= k) left = max(left, (depth[x - k] - depth[x]) / k);
        if (x + k < width) right = max(right, (depth[x + k] - depth[x]) / k);
      }
      const normal = atan(slope);
      const occlusion = clamp(1 - (atan(left) + atan(right)) * 0.45);
      const key =
        normal + 0.48 * side - 0.27 * bend + 0.1 * sin(v * 7 + u * 3 + phase);
      const band = gauss((v - 0.42 + 0.14 * cos(t * 4 + phase)) / 0.38);
      const fill = 0.5 + 0.5 * cos(key * 2.32);
      const spec =
        gauss(key * 4.9) * (0.25 + 0.75 * band) +
        0.25 * gauss((key - 0.16) * 2.4);
      const rim = gauss((normal - 0.88 * side - 0.12 * bend) * 5.7);
      const glint = spec * 0.48 + rim * (0.16 + 0.24 * band);
      const pearl = gauss((v - 0.43) / 0.31);
      const rose = gauss((v - 0.94 + 0.095 * sin(4.2 * v + phase)) / 0.32);
      const hem = front ? gauss((1 - t) * 21) : 0;
      const seam = front ? gauss((1 - t) * 102) : 0;
      const fade = front ? 0.32 * ramp(t) * pearl : 0;
      const light = clamp(
        0.045 +
          occlusion * (0.36 + fill * 0.34 + glint) +
          fade -
          0.18 * hem +
          0.47 * seam,
      );
      const shade = (1 - light) * (0.9 + 0.11 * cos(v * 5.7));
      const satin = clamp(
        0.035 +
          occlusion * (0.16 + fill * 0.18 + glint * 0.72) +
          0.26 * seam -
          0.05 * hem,
      );
      const offset = 4 * (y * width + x);
      seed = (seed * 16807) % 2147483647;
      const thread =
        (seed / 2147483647 - 0.5) * 2.2 + 0.43 * sin(y * 2.42 + t * 1.4);
      const alpha =
        (back ? 1 : ramp(t * 100)) * (front ? ramp((1 - t) * 520) : 1);
      const shadow = back ? 0 : 0.205 * gauss(t * 10) * ramp(u * 15);
      const opacity = alpha + (1 - alpha) * shadow;
      const a = opacity ? alpha / opacity : 0;
      const ivory = [
        255 - shade * (69 - 8 * rose),
        253 - shade * (102 + 25 * rose) - rose * 18,
        244 - shade * (123 + 15 * rose) - rose * 23 + 5 * light,
      ];
      const graphite = [
        4 + satin * satin * 96,
        7 + satin * satin * 107,
        12 + satin * satin * 121,
      ];
      for (let j = 0; j < 3; j++) {
        day[offset + j] = Math.max(
          0,
          Math.min(
            255,
            Math.round(a * (ivory[j] + thread) + (1 - a) * [84, 39, 26][j]),
          ),
        );
        night[offset + j] = Math.max(0, Math.round(a * (graphite[j] + thread)));
      }
      day[offset + 3] = night[offset + 3] = Math.round(opacity * 255);
    }
  }
  const raw = { width, height, channels: 4 };
  for (const [name, pixels] of [
    ["ivory", day],
    ["graphite", night],
  ]) {
    await sharp(pixels, { raw })
      .webp({ quality: 96, alphaQuality: 98, effort: 5 })
      .toFile("public/sky/silk-" + name + "-" + i + ".webp");
  }
}
(async () => {
  for (let i = 0; i < configs.length; i++) await render(i);
})();
