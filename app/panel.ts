import { metrics } from "./data";

export type Surface =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const ink = "#181c22";

// Coordinates on the faceplate are in the same units as the 3D case.
export function surface(w: number, h: number, resolution = 3) {
  const canvas =
    typeof document === "undefined"
      ? new OffscreenCanvas(w * resolution, h * resolution)
      : document.createElement("canvas");
  canvas.width = w * resolution;
  canvas.height = h * resolution;
  const c = canvas.getContext("2d")!;
  c.scale(resolution, resolution);
  return c;
}

function rect(
  c: Surface,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function stroke(c: Surface, d: string, color: string, width = 1) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(d));
}
// One tiny repeatable grain tile avoids reading the entire panel and each
// key back from the GPU and looping over millions of pixels during startup.
let grainTile: HTMLCanvasElement | OffscreenCanvas | undefined;
function grain(c: Surface, amplitude: number) {
  if (!grainTile) {
    const tile = surface(127, 127, 1);
    const data = tile.createImageData(127, 127);
    let seed = 173;
    for (let i = 0; i < data.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const n = seed / 2147483647;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = n > 0.5 ? 255 : 0;
      data.data[i + 3] = Math.abs(n - 0.5) * 255;
    }
    tile.putImageData(data, 0, 0);
    grainTile = tile.canvas;
  }
  c.save();
  c.resetTransform();
  c.globalAlpha = amplitude / 127;
  c.fillStyle = c.createPattern(grainTile, "repeat")!;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}
function shade(
  c: Surface,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  blur: number,
  color: string,
) {
  c.save();
  c.filter = "blur(" + blur * c.getTransform().a + "px)";
  rect(c, x, y, w, h, r, color);
  c.restore();
}

export function shadow() {
  const c = surface(790, 610, 1);
  shade(c, 154, 164, 510, 359, 24, 33, "#1a213856");
  shade(c, 150, 150, 505, 355, 20, 18, "#16182665");
  shade(c, 147, 136, 502, 349, 16, 10, "#15192758");
  shade(c, 145, 130, 501, 352, 16, 3, "#18152556");
  return c;
}

function screw(c: Surface, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.scale(1.15, 1.15);
  rect(c, -5.6, -4.7, 11.2, 11.2, 6, "#fffe");
  rect(c, -5.6, -5.6, 11.2, 11.2, 6, "#999b9f");
  rect(c, -4.8, -4.8, 9.6, 9.6, 6, "#353639");
  const metal = c.createLinearGradient(-3, -4, 4, 4);
  metal.addColorStop(0, "#f7f8f4");
  metal.addColorStop(0.44, "#8f9396");
  metal.addColorStop(0.74, "#e6e7e7");
  metal.addColorStop(1, "#6c6d69");
  rect(c, -4.2, -4.2, 8.4, 8.4, 5, metal);
  c.rotate((x + y) * 0.19);
  c.fillStyle = "#20242a";
  c.fill(new Path2D("M-2.5 0L-1.3 -2.2H1.3L2.5 0L1.3 2.2H-1.3Z"));
  c.restore();
}

export function faceplate() {
  const c = surface(510, 362, 4);
  const body = c.createLinearGradient(20, 0, 490, 319);
  body.addColorStop(0, "#f3f4f5");
  body.addColorStop(0.28, "#d2d5da");
  body.addColorStop(0.54, "#e1e4e6");
  body.addColorStop(0.76, "#d0d3d6");
  body.addColorStop(1, "#b4b7bd");
  rect(c, 0, 0, 510, 362, 0, body);
  for (const x of [16, 494]) for (const y of [16, 346]) screw(c, x, y);
  c.fillStyle = ink;
  c.font = "690 19px " + family;
  c.fillText("NS–01", 34, 38);
  stroke(c, "M105 25V39", "#848480");
  c.font = "580 12px " + family;
  c.letterSpacing = "1.85px";
  c.fillText("HR OPERATIONS", 119, 37);
  c.letterSpacing = "0px";
  for (let i = 0; i < 15; i++) {
    const x = 355 + 8.25 * i;
    rect(c, x, 24, 4.8, 19, 2.4, "#ffffffba");
    rect(c, x, 22.8, 4.8, 19, 2.4, "#77797d");
    rect(c, x + 0.45, 23, 3.9, 18, 2, "#15171a");
    stroke(c, "M" + (x + 1) + " 26v12", "#45484b", 0.85);
  }

  // Recesses, edge highlights, and contact shadows around moving parts.
  shade(c, 34, 60, 282, 149, 13, 5, "#22283866");
  rect(c, 28, 52, 293, 162, 16, "#fff");
  rect(c, 28, 50, 293, 162, 16, "#94969a");
  rect(c, 29, 51, 291, 161, 15, "#383b42");
  rect(c, 30, 52, 289, 158, 14, "#06080a");
  stroke(c, "M34 221H476", "#ffffffbd");
  stroke(c, "M34 220H476", "#9f9f99", 1);
  shade(c, 34, 262, 451, 76, 13, 7, "#14192295");
  rect(c, 28, 248, 454, 91, 13, "#fafaf8");
  rect(c, 28, 246, 454, 91, 13, "#737578");
  rect(c, 29, 247, 452, 89, 12, "#2b3037");
  rect(c, 30, 247, 450, 87, 11, "#0d1015");

  shade(c, 369, 94, 117, 116, 65, 11, "#2017219a");
  shade(c, 357, 89, 120, 119, 60, 7, "#1f1313b0");
  shade(c, 349, 83, 123, 123, 62, 3, "#271809a8");
  rect(c, 350, 82, 116, 116, 60, "#7d7b75");
  rect(c, 351, 83, 114, 114, 60, "#292622");
  for (let i = -24; i <= 24; i++) {
    c.save();
    c.translate(408, 140);
    c.rotate(i * 0.099);
    const major = i % 6 === 0;
    stroke(c, major ? "M0 -80V-66" : "M0 -73V-66", ink, major ? 2.5 : 1.25);
    c.restore();
  }
  c.fillStyle = ink;
  c.textAlign = "center";
  c.font = "bold 16px Arial";
  c.fillText("−", 369, 208);
  c.fillText("+", 448, 208);
  for (let i = 0; i < 5; i++) {
    const x = 77 + i * 89;
    c.font = "630 11.5px " + family;
    c.letterSpacing = ".6px";
    c.fillStyle = "#22262a";
    c.fillText(i === 4 ? "NEXT" : "0" + (i + 1), x + (i === 4 ? 0 : 7), 235.5);
    if (i !== 4) {
      rect(c, x - 16, 231, 6.5, 6.5, 4, "#fff9");
      rect(c, x - 16, 230, 6.5, 6.5, 4, "#73746f");
      rect(c, x - 15.5, 230.5, 5.5, 5.5, 4, "#8a8b86");
    }
  }
  grain(c, 22);
  return c;
}

export function light() {
  const c = surface(26, 26);
  const glow = c.createRadialGradient(13, 13, 0, 13, 13, 12);
  glow.addColorStop(0, "#ff4000");
  glow.addColorStop(0.28, "#ff4400af");
  glow.addColorStop(1, "#ff410000");
  rect(c, 0, 0, 26, 26, 0, glow);
  rect(c, 9.65, 9.65, 6.7, 6.7, 4, "#ff4b00");
  rect(c, 10.6, 10.6, 4.8, 4.8, 3, "#ffb174");
  return c;
}

export function keyPrint(i: number) {
  const c = surface(80, 74, 4);
  const gradient = c.createRadialGradient(55, 63, 3, 45, 50, 63);
  gradient.addColorStop(0, i === 4 ? "#42454d" : "#fdfdfc");
  gradient.addColorStop(0.77, i === 4 ? "#303239" : "#e9ebef");
  gradient.addColorStop(1, i === 4 ? "#24262c" : "#d4d8dd");
  rect(c, 0, 0, 80, 74, 0, gradient);
  const paths = [
    "M1.5 21v-1.8A4.2 4.2 0 0 1 5.7 15h6.6a4.2 4.2 0 0 1 4.2 4.2V21 M13 7.4a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M16.4 3.7a3.9 3.9 0 0 1 0 7.5 M19.1 15a4.4 4.4 0 0 1 3.4 4.2V21",
    "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M12 6v6l4 2.5",
    "M12 1.6L21 5v6q0 7-9 11.5Q3 18 3 11V5Z M8.5 11.5l2.5 2.6 5.2-5.2",
    "M4 21v-8M12 21V3M20 21V8",
    "M3 12H21 M13 4l8 8-8 8",
  ];
  c.translate(40, 37);
  c.scale(1.42, 1.42);
  c.translate(-12, -12);
  c.lineJoin = "round";
  c.lineCap = i === 3 ? "butt" : "round";
  stroke(c, paths[i], i === 4 ? "#fafaf7" : ink, i === 3 ? 3.5 : 2.1);
  grain(c, 16);
  return c;
}

export function connectors() {
  const c = surface(466, 26);
  for (const x of [0, 456]) {
    rect(c, x, 9, 10, 10, 5, "#ffffff8f");
    rect(c, x, 7, 10, 10, 5, "#46474d");
    rect(c, x + 1, 8, 8, 8, 4, "#121318");
  }
  rect(c, 27, 5, 35, 16, 8, "#ffffff87");
  rect(c, 27, 3.5, 35, 16, 8, "#484a4e");
  rect(c, 28.5, 5, 32, 13, 6, "#0b0a0c");
  rect(c, 34, 9.5, 21, 3.5, 1.5, "#656a71");
  rect(c, 34, 10.5, 21, 3, 1.5, "#393d46");
  for (let i = 0; i < 11; i++) {
    const x = 345 + 8.6 * i;
    rect(c, x, 5, 4, 17, 2, "#e3e4ecab");
    rect(c, x, 4, 4, 16, 2, "#30343c");
    rect(c, x + 0.75, 4, 3, 13, 1.5, "#101216");
  }
  return c;
}

// The faceplate and the LCD use the same locally served variable family.
// Resolve it before drawing, as WebGL textures don't repaint when fonts load.
let family = "Arial, sans-serif";
export async function loadTypeface() {
  if (typeof document === "undefined") {
    const url = new URL(
      "../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
      import.meta.url,
    );
    family = "Geist";
    const face = new FontFace(family, 'url("' + url.href + '")', {
      weight: "100 900",
    });
    const fonts = (self as unknown as { fonts: FontFaceSet }).fonts;
    fonts.add(await face.load());
    return;
  }
  family = getComputedStyle(document.body).fontFamily;
  await document.fonts.load("300 84px " + family, "1,000+%");
}

function reading(c: Surface, value: string, label: string) {
  const silver = c.createLinearGradient(0, 24, 0, 90);
  silver.addColorStop(0, "#ffffff");
  silver.addColorStop(0.7, "#f4f8ff");
  silver.addColorStop(1, "#d6e1ef");

  // Keep the cap height stable across all four readings. Set the signs
  // independently so the plus and percent don't dominate the figures.
  const [, number, signs] = /^(.*?)([%+]*)$/.exec(value)!;
  c.save();
  c.translate(16, 87);
  c.font = "285 85px " + family;
  c.letterSpacing = "-2px";
  const numberWidth = c.measureText(number).width;
  const markWidth =
    (signs.includes("%") ? 50 : 0) + (signs.includes("+") ? 41 : 0);
  c.scale(Math.min(1, 174 / (numberWidth + markWidth)), 1);
  c.fillStyle = silver;
  c.fillText(number, 0, 0);
  c.translate(numberWidth + 3, 0);
  if (signs.includes("%")) {
    c.font = "315 60px " + family;
    c.fillText("%", 0, -9, 48);
    c.translate(51, 0);
  }
  if (signs.includes("+")) {
    c.fillRect(2, -34, 35, 4.6);
    c.fillRect(17.2, -49.2, 4.6, 35);
  }
  c.restore();

  c.save();
  c.font = "510 15.5px " + family;
  c.letterSpacing = "2.4px";
  c.fillStyle = "#e1eaf6";
  c.fillText(label.toUpperCase(), 20, 124, 243);
  c.restore();
}

const bars = [
  [12, 21, 18, 32, 40, 36, 56],
  [19, 31, 43, 29, 37, 53, 42],
  [33, 39, 36, 44, 51, 48, 56],
  [56, 47, 50, 38, 30, 32, 19],
];
export function display(index: number) {
  const c = surface(280, 148, 4);
  const glass = c.createLinearGradient(25, 0, 100, 175);
  glass.addColorStop(0, "#111720");
  glass.addColorStop(0.55, "#060a11");
  glass.addColorStop(1, "#040508");
  rect(c, 0, 0, 280, 148, 0, glass);
  const { value, label } = metrics[index];
  reading(c, value, label);
  const amber = c.createLinearGradient(0, 31, 0, 87);
  amber.addColorStop(0, "#ff9c57");
  amber.addColorStop(1, "#ff5d1b");
  c.fillStyle = amber;
  bars[index].forEach((h, i) => {
    const x = 209 + i * 8;
    rect(c, x, 87 - h * 0.92, 3.7, h * 0.92, 0.65, amber);
  });
  stroke(c, "M20 103H261", "#b5d2ee4a", 0.8);
  return c;
}
