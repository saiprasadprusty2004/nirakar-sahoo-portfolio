import * as T from "three";
import { roundedContour } from "./key-well";
import { onFrame } from "./timeline";
import { modestDevice, framePressure } from "./quality";
import * as paint from "./panel";
import { metrics } from "./data";
import { finishes } from "./finishes";
export { loadTypeface } from "./panel";

type Ring = [height: number, inset: number, color: string];

// Loft the original keyboard's rounded case contours. Each ring carries a
// different finish so we can render the seam and bevels in one draw call.
function shell(
  w: number,
  d: number,
  radius: number,
  rings: Ring[],
  ribs = false,
) {
  const geometry = new T.BufferGeometry();
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  rings.forEach(([y, inset, tint], level) => {
    const color = new T.Color(tint);
    const layer = ribs
      ? []
      : roundedContour({
          halfWidth: w / 2 - inset,
          halfDepth: d / 2 - inset,
          radius: radius - inset,
          y,
        });
    if (ribs) {
      for (let i = 0; i < 384; i++) {
        const angle = (i * Math.PI) / 192;
        const r = w / 2 - inset - (i % 4 === 0 && inset < 1.4 ? 1.15 : 0);
        layer.push(r * Math.cos(angle), y, r * Math.sin(angle));
      }
    }
    positions.push(...layer);
    const n = layer.length / 3;
    for (let i = 0; i < n; i++) {
      const occlusion = ribs && i % 4 === 0 && inset < 1.4 ? 0.39 : 1;
      colors.push(
        color.r * occlusion,
        color.g * occlusion,
        color.b * occlusion,
      );
      if (level === 0) continue;
      const a = (level - 1) * n + i,
        b = (level - 1) * n + ((i + 1) % n);
      indices.push(a, a + n, b, b, a + n, b + n);
    }
  });
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({
      vertexColors: true,
      specular: ribs ? 0xff9655 : 0x656b73,
      shininess: ribs ? 32 : 28,
    }),
  );
}

function texture(c: paint.Surface) {
  const map = new T.CanvasTexture(c.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// A textured, rounded face with a planar UV projection.
function surface(
  c: paint.Surface,
  w: number,
  d: number,
  radius: number,
  transparent = false,
) {
  const contour = roundedContour({
    halfWidth: w / 2,
    halfDepth: d / 2,
    radius,
    y: 0,
  });
  const positions = [0, 0, 0, ...contour],
    uv = [0.5, 0.5],
    indices = [];
  for (let i = 0; i < contour.length / 3; i++) {
    uv.push(0.5 + contour[i * 3] / w, 0.5 - contour[i * 3 + 2] / d);
    indices.push(0, ((i + 1) % (contour.length / 3)) + 1, i + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      transparent,
      depthWrite: !transparent,
      map: texture(c),
    }),
  );
}

function instrument() {
  const finish = finishes();
  const body = new T.Group();
  const base = shell(510, 362, 19, [
    [-30, 9, "#14171e"],
    [-28, 4, "#2d313a"],
    [-25, 2, "#4b515d"],
    [-18, 1.5, "#34383e"],
    [-17, 2.5, "#101213"],
    [-15, 2.5, "#11141a"],
    [-14, 0.65, "#9fa6b3"],
    [-13, 0, "#d1d5de"],
    [-11, 0, "#b2b6bd"],
    [16, 0, "#d2d6dc"],
    [19.7, 0.45, "#a1a6b2"],
    [21.6, 1, "#e3e4e6"],
    [23, 2, "#fafafc"],
    [24, 3.2, "#ffffff"],
    [24, 4, "#a7a9ae"],
  ]);
  const ports = surface(paint.connectors(), 466, 26, 0, true);
  ports.rotation.x = Math.PI / 2;
  ports.position.set(0, 2.5, 181.12);
  const panel = surface(paint.faceplate(), 503, 355, 15.5);
  panel.position.y = 24.05;
  const shadow = surface(paint.shadow(), 790, 610, 1, true);
  shadow.position.y = -31;
  body.add(base, panel, shadow, ports);
  const maps = metrics.map((_, i) => paint.display(i));
  const screen = surface(maps[0], 278, 146, 11);
  const readouts = [screen.material.map!, ...maps.slice(1).map(texture)];
  screen.position.set(-79, 25.4, -49);
  const bezel = shell(286, 154, 14, [
    [0, 0, "#0c0e12"],
    [0.55, 0.5, "#737982"],
    [1.2, 2.1, "#1a1c1f"],
    [1.3, 4.3, "#08090b"],
  ]);
  bezel.position.set(-79, 24.08, -49);
  const glass = new T.Mesh(screen.geometry, finish.glass);
  glass.position.copy(screen.position);
  glass.position.y += 0.25;
  glass.renderOrder = 2;
  body.add(bezel, glass);
  // Crossfade the LCD using two pre-painted faces. No text shaping or
  // texture uploads are required during a dial turn.
  const previous = screen.clone();
  previous.material = screen.material.clone();
  previous.material.transparent = true;
  previous.material.depthWrite = false;
  previous.position.y += 0.08;
  previous.visible = false;
  const indicator = surface(paint.light(), 26, 26, 2, true);
  indicator.position.set(-188, 24.6, 51);
  body.add(screen, previous, indicator);
  const collar = shell(120, 120, 60, [
    [0, 0, "#34363a"],
    [1, 0.35, "#0d1013"],
    [3, 1.2, "#89919d"],
    [4, 2.2, "#f6fbff"],
    [4, 3.1, "#22252c"],
    [4, 6, "#101319"],
  ]);
  collar.position.set(151, 24.1, -40);
  body.add(collar);
  const knob = new T.Group();
  const rim = shell(
    110,
    110,
    55,
    [
      [0, 3, "#381602"],
      [4, 2.5, "#451a02"],
      [6, 1.55, "#fc5b10"],
      [7, 0, "#c03500"],
      [12, 0, "#f84600"],
      [32, 0, "#ff5302"],
      [34, 1.1, "#ff6617"],
      [34.6, 1.5, "#ff5b0c"],
      [35.6, 1.55, "#ff701b"],
      [36.6, 2.65, "#ffd797"],
      [36.8, 3.3, "#ff6417"],
      [36.8, 4, "#f65008"],
    ],
    true,
  );
  const top = new T.Mesh(
    new T.CircleGeometry(51.8, 128).rotateX(-Math.PI / 2),
    finish.orange,
  );
  top.position.y = 36.85;
  knob.add(rim, top);
  knob.position.set(151, 24.2, -40);
  body.add(knob);
  const keys = Array.from({ length: 5 }, (_, i) => {
    const key = new T.Group();
    const cap = shell(83, 78, 10, [
      [-19, 0.5, "#151613"],
      [-14, 0, i === 4 ? "#151514" : "#686962"],
      [-10, 0, i === 4 ? "#1d1e22" : "#8c9199"],
      [0, 1, i === 4 ? "#282a2e" : "#c1c5ce"],
      [2, 1.5, i === 4 ? "#393c44" : "#e6e8ed"],
      [3.4, 2.8, i === 4 ? "#545961" : "#fafaff"],
      [4, 4, i === 4 ? "#646460" : "#ffffff"],
      [4, 5, i === 4 ? "#424440" : "#f4f4ee"],
    ]);
    const legend = surface(paint.keyPrint(i), 75, 70, 6);
    legend.position.y = 4.05;
    key.position.set((i - 2) * 87.7, 39, 107);
    key.add(cap, legend);
    body.add(key);
    return { key, legend, depth: 0, hold: 0 };
  });
  return {
    body,
    knob,
    keys,
    screen,
    previous,
    readouts,
    indicator,
    panel,
    finish,
  };
}

export function keyboard(canvas: HTMLCanvasElement, initial: number) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    // Super-sampling already smooths the silhouette. A separate multisample
    // buffer would have to be resolved for the entire canvas on each turn.
    antialias: false,
    powerPreference: "default",
  });
  const camera = new T.OrthographicCamera(-400, 400, 315, -315, 1, 2400);
  camera.position.set(0, 840, 540);
  camera.lookAt(0, 0, 0);
  const scene = new T.Scene();
  const keyLight = new T.DirectionalLight(0xfffdf7, 2.2);
  keyLight.position.set(-370, 710, -340);
  const skyLight = new T.HemisphereLight(0xf7faff, 0xfff8ed, 1.61);
  scene.add(keyLight, skyLight);
  const {
    body,
    knob,
    keys,
    screen,
    previous,
    readouts,
    indicator,
    panel,
    finish,
  } = instrument();
  screen.material.map = readouts[initial];
  const pivot = new T.Group();
  pivot.add(body);
  scene.add(pivot);

  let selected = initial,
    angle = 0,
    tilt = 0,
    pan = 0,
    hover = -1;
  let x = 0,
    z = 0;
  let stop: (() => void) | undefined;
  const pressure = framePressure();
  const modest = modestDevice();
  // Allocate once per layout size. Reallocating the WebGL drawing buffer
  // during a turn can block the GPU for several frames. Render into its
  // lower-left corner during motion and let the compositor scale that region.
  let motionScale = 1;
  let cssWidth = canvas.clientWidth;
  let visible = true;
  let pending = false;
  let settleTimer = 0;
  let interacting = false;
  let activeWidth = 0;
  function size(moving: boolean) {
    const dpr = window.devicePixelRatio || 1;
    if (cssWidth <= 0) return;
    const density = Math.min(3.75, Math.max(2.65, dpr * 1.35));
    const full = Math.min(Math.round(cssWidth * density), modest ? 1880 : 2304);
    const resolution = Math.max(
      Math.min(dpr, 1.7),
      Math.min(2.5, Math.max(1.8, dpr)) * motionScale,
    );
    const width = moving
      ? Math.min(Math.round(cssWidth * resolution), 1480, full)
      : full;
    if (activeWidth === width && canvas.width === full) return;
    if (canvas.width !== full || !activeWidth)
      renderer.setSize(full, Math.round((full * 630) / 800), false);
    activeWidth = width;
    const height = Math.round((width * 630) / 800);
    renderer.setViewport(0, 0, width, height);
    renderer.setScissor(0, 0, width, height);
    renderer.setScissorTest(width !== full);
    canvas.style.transform =
      width === full ? "" : `scale(${full / width}, ${canvas.height / height})`;
  }

  let dragPosition: number | null = null;
  const targetAngle = () => (1.5 - (dragPosition ?? selected)) * 1.188;
  const inDark = () =>
    Number(document.documentElement.dataset.theme === "dark");
  let dark = inDark();
  let night = dark;
  function light() {
    dark = inDark();
    wake();
  }
  function draw(elapsed: number) {
    const dt = elapsed || 1 / 120;
    let moving = false;
    function approach(a: number, b: number, speed: number) {
      if (Math.abs(b - a) < 0.002) return b;
      moving = true;
      return T.MathUtils.damp(a, b, speed, dt);
    }
    tilt = approach(tilt, z, 9);
    pan = approach(pan, x, 9);
    angle = approach(angle, targetAngle(), dragPosition === null ? 13 : 32);
    night = approach(night, dark, 10);
    finish.uniforms.view.value.set(pan, tilt);
    finish.uniforms.night.value = night;
    keyLight.position.set(-370 + pan * 150, 710, -340 + tilt * 120);
    keyLight.intensity = 2.24 - night * 0.53;
    skyLight.intensity = 1.61 - night * 0.64;
    panel.material.color.setRGB(
      1 - night * 0.39,
      1 - night * 0.34,
      1 - night * 0.25,
    );
    pivot.rotation.set(-tilt * 0.048, pan * 0.052, -pan * 0.023);
    body.rotation.y = 0.235;
    knob.rotation.y = angle;
    if (screen.material.map !== readouts[selected]) {
      previous.material.map = screen.material.map;
      previous.material.opacity = 1;
      previous.visible = true;
      screen.material.map = readouts[selected];
    }
    if (previous.visible) {
      previous.material.opacity = Math.max(
        0,
        previous.material.opacity - dt * 7,
      );
      previous.visible = previous.material.opacity > 0;
      moving ||= previous.visible;
    }
    indicator.position.x = -188.1 + selected * 87.8;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      k.hold = Math.max(0, k.hold - dt);
      const target = k.hold > 0 ? 1 : i === hover ? -0.13 : 0;
      k.depth = approach(k.depth, target, target === 1 ? 55 : 23);
      k.legend.material.color
        .copy(panel.material.color)
        .multiplyScalar(1 - 0.17 * k.depth);
      k.key.position.y = 39 - 11 * k.depth;
      if (k.hold > 0) moving = true;
    }
    if (moving && pressure(dt))
      motionScale = Math.max(0.72, motionScale * 0.85);
    if (moving) interacting = true;
    size(interacting);
    renderer.render(scene, camera);
    if (!moving) {
      stop?.();
      stop = undefined;
      // A short pause between key presses shouldn't cause two expensive
      // drawing-buffer reallocations. Restore full size once per gesture.
      if (interacting) {
        settleTimer = window.setTimeout(() => {
          settleTimer = 0;
          interacting = false;
          wake();
        }, 180);
      }
    }
  }
  function wake() {
    if (settleTimer) {
      clearTimeout(settleTimer);
      settleTimer = 0;
    }
    if (visible) stop ??= onFrame(draw);
    else pending = true;
  }
  angle = targetAngle();
  for (const map of readouts) renderer.initTexture(map);
  draw(0);
  const observer = new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (width === cssWidth) return;
    cssWidth = width;
    wake();
  });
  observer.observe(canvas);
  // The browser composites the exit tilt from the last sharp frame. Never
  // run a second WebGL scene just to move that layer while scrolling.
  const viewport = new IntersectionObserver(
    ([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      if (!visible) {
        pending = !!stop || !!tilt || !!pan || hover !== -1;
        stop?.();
        stop = undefined;
        x = z = 0;
        hover = -1;
        return;
      }
      if (pending) {
        pending = false;
        wake();
      }
    },
    { rootMargin: "80px" },
  );
  viewport.observe(canvas);
  const theme = new MutationObserver(light);
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return {
    turn(position: number | null) {
      dragPosition = position;
      wake();
    },
    select(index: number, key: number) {
      selected = index;
      if (keys[key]) keys[key].hold = 0.105;
      wake();
    },
    point(horizontal: number, vertical: number, index: number) {
      x = horizontal;
      z = vertical;
      hover = index;
      wake();
    },
    dispose() {
      clearTimeout(settleTimer);
      theme.disconnect();
      canvas.style.transform = "";
      viewport.disconnect();
      stop?.();
      observer.disconnect();
      const textures = new Set(readouts);
      body.traverse((node) => {
        if (node instanceof T.Mesh) {
          node.geometry.dispose();
          if (node.material.map) textures.add(node.material.map);
          node.material.dispose();
        }
      });
      textures.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
