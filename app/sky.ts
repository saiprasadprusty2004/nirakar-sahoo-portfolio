import * as T from "three";
import { modestDevice, framePressure } from "./quality";
import { onFrame } from "./timeline";

// A single screen-space pass. The maps contain density and elevation only.
// The sky, reflected sky, terrain, sunlight and wave crests share one sun.
const fragment = /* glsl */ `
uniform sampler2D wind, ranges;
uniform float time, progress, night, aspect, portrait;
varying vec2 coords;

float noiseAt(vec2 uv) { return texture2D(wind, uv).r; }
float sq(float x) { return x*x; }

void main() {
  float p = progress;
  float evening = smoothstep(0.22, 1., p);
  float late = smoothstep(.56,1.,p);
  float warm = smoothstep(.02, .74, p);
  float valley = mix(.219,.695,portrait);
  float height = mix(.125,.183,p) - portrait*.036;
  float scale = clamp(aspect,.65,1.6);
  vec2 sun = vec2(
    mix(mix(.514,.856,portrait),valley,1.-pow(1.-p,2.75)),
    mix(.727,height+.169-.016*portrait,pow(p,.78))
  );
  float radius = mix(.034,.064,evening)*min(1.,scale*1.17);
  vec2 uv = coords;
  float depth = max(0.,height-uv.y);
  float lake = smoothstep(0., .0015, depth);
  float wave=0.;
  float swell=0.;
  float mirrorX = (uv.x-sun.x)*aspect;
  if(depth>0.) {
    // Two wavelengths travel across the water in opposite directions.
    // The decreasing frequency towards the viewer gives perspective.
    vec2 v = vec2(uv.x*scale,log(.04+depth)*1.3);
    wave = noiseAt(v*vec2(1.78,2.04)+time*vec2(.008,-.046))-.5;
    swell = noiseAt(v*vec2(.57,.78)+time*vec2(-.004,.023))-.5;
    uv.x += (swell+wave)*(.011+depth*.18);
    uv.y = height+max(0.,depth+(swell*.54+wave)*(.015+depth*.59));
  }
  vec2 delta = (uv-sun)*vec2(aspect,1.);
  float d = length(delta);
  float glow = exp(-d*4.1);
  float line = exp(-abs(delta.y)*7.8 - abs(delta.x)*1.15);
  float y = clamp((uv.y-height)/(1.-height),0.,1.);

  // Interpolate through daylight, gold and coral. Dark mode retains a
  // navy zenith and uses the same positions and timing as light mode.
  vec3 zenith = mix(vec3(.61,.799,.925),vec3(.584,.66,.824),warm);
  zenith = mix(zenith, vec3(.415,.436,.66),late);
  vec3 middle = mix(vec3(.876,.916,.941),vec3(1.,.791,.642),warm);
  middle = mix(middle,vec3(1.,.535,.457),late);
  vec3 low = mix(vec3(1.,.918,.803),vec3(1.,.73,.415),warm);
  low = mix(low,vec3(1.,.607,.309),late);
  zenith=mix(zenith,mix(vec3(.032,.075,.142),vec3(.067,.047,.144),evening),night);
  middle=mix(middle,mix(vec3(.143,.235,.344),vec3(.406,.177,.271),warm),night);
  low=mix(low,mix(vec3(.359,.43,.538),vec3(.975,.368,.16),warm),night);
  vec3 sky = mix(low,middle,smoothstep(.01,.49,y));
  sky=mix(sky,zenith,pow(smoothstep(.24,1.24,y),.74));
  vec3 gold = mix(vec3(1.,.988,.857),vec3(1.,.67,.292),warm);
  vec3 halo = mix(vec3(.345,.232,.092),vec3(.72,.358,.057),warm);
  sky += halo*(glow*.44+line*.33)*mix(.72,.67,night);

  // Uneven translucent wisps, with denser warm banks low on the horizon.
  vec2 cloudUV=vec2(uv.x*scale*.42,y*1.18)+vec2(-time*.0017+p*.08,.09+p*.105);
  float high = noiseAt(cloudUV+vec2(0.,uv.x*.156));
  float strand = noiseAt(cloudUV*vec2(1.45,2.55)+vec2(-time*.0013,.23));
  float vapor = smoothstep(.49,.88,high*.77+strand*.37);
  float lowBank = noiseAt(cloudUV*vec2(1.12,4.2)+vec2(time*.0012,.2));
  float bank = smoothstep(.585,.83,lowBank*.75+high*.36)*(1.-smoothstep(.19,.58,y));
  float clouds = min(.86, vapor*.71 + bank*.63);
  vec3 scatter = mix(vec3(1.,.991,.98),vec3(1.,.779,.599),warm);
  scatter=mix(scatter,mix(vec3(.36,.468,.618),vec3(.82,.39,.317),evening),night);
  vec3 shade = mix(vec3(.91,.94,.985),vec3(.633,.417,.537),evening);
  shade=mix(shade,vec3(.101,.132,.24),night);
  vec3 cloudLight=mix(scatter,shade,smoothstep(.26,.9,clouds)*.88);
  cloudLight+=halo*(line*.85+glow*.44);
  sky=mix(sky,cloudLight,clouds*(.73+evening*.18));
  // Roll the brightest highlights towards the sky colour. Keep the sun
  // distinct against thin clouds, including in the middle of the transition.
  vec3 air = mix(vec3(.836,.907,.951),vec3(1.,.706,.332),warm);
  sky = mix(sky, min(sky,air),.81*exp(-max(0.,d-radius)*5.5)*(1.-night));
  sky+=gold*.105*exp(-max(0.,d-radius)*19.);
  float disc = 1.-smoothstep(radius-.0015,radius+.0015,d);
  vec3 core = mix(vec3(1.,1.,.994),vec3(1.,.998,.819),warm);
  core = mix(core,vec3(1.,.895,.617),night*warm);
  sky=mix(sky,core,disc*(1.-bank*.15));
  sky+=gold*exp(-abs(d-radius)*76.)*.026;

  // Compress the mountain range into the lower part of the screen. The
  // different planes drift at different rates as the viewer scrolls.
  vec3 color = sky;
  if (uv.y < height + .355) {
  float u = mix(uv.x, .22+(valley-uv.x)*.42, portrait);
  u = (u-.5)*.922+.5 + .043*(1.-p);
  float topoY=(uv.y-height)/(mix(.26,.355,p)*(1.-portrait*.15));
  vec3 relief = texture2D(ranges,vec2(u,clamp(topoY,0.,1.))).rgb;
  float terrain=smoothstep(.076,.13,relief.r)*(1.-smoothstep(.9,1.,topoY));
  float nearHill = smoothstep(.08,.965,relief.r);
  vec3 back = mix(vec3(.678,.777,.834),vec3(.879,.466,.346),warm);
  vec3 front = mix(vec3(.292,.454,.538),vec3(.214,.191,.29),evening);
  back=mix(back,mix(vec3(.208,.298,.413),vec3(.565,.251,.267),evening),night);
  front=mix(front,vec3(.024,.061,.119),night);
  vec3 hills = mix(back,front,nearHill);
  hills+=(relief.g-.5)*.13 + .03*relief.b;
  hills+=halo*(.34+warm*.51)*exp(-abs(delta.x)*3.9)*(1.-nearHill*.83);
  hills = mix(hills,low, (.035+.19*(1.-evening))*(1.-night*.77));
  color=mix(sky,hills,terrain);
  }
  if(depth>0.) {
    vec3 water = mix(vec3(.565,.746,.829),vec3(.395,.293,.48),warm);
    water = mix(water,vec3(.033,.07,.139),night);
    float reflected = exp(-abs(mirrorX)*3.9);
    vec3 tint = mix(water,low,.2+.31*reflected);
    color = mix(color,tint,lake*(.42+depth*1.1));
    color += (wave*.123+swell*.086)*(.74+warm*.45);
    float path = exp(-sq(mirrorX/(.044+depth*.5)));
    float sparkle=smoothstep(.18,.48, wave+.56*swell+.36*path);
    color+=gold*path*(sparkle*.66+.18)*(.24+evening*1.15);
  }

  // A light veil keeps the hero copy clear while leaving the ridgelines visible.
  float veil=(1.-smoothstep(.22,.78,coords.x))*(1.-smoothstep(.02,.29,p));
  color=mix(color,mix(vec3(.974,.975,.964),vec3(.033,.065,.116),night),
    (.34+night*.24)*veil+(.11*(1.-evening)));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor=vec4(color+(grain-.5)*.018,1.);
}`;

export async function landscape(canvas: HTMLCanvasElement) {
  const loader = new T.TextureLoader();
  const [wind, ranges] = await Promise.all(
    ["wind", "ranges"].map((name) =>
      loader.loadAsync("/sky/" + name + ".webp"),
    ),
  );
  wind.wrapS = wind.wrapT = T.RepeatWrapping;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    depth: false,
    powerPreference: "low-power",
  });
  const uniforms = {
    wind: { value: wind },
    ranges: { value: ranges },
    progress: { value: 0 },
    night: { value: 0 },
    aspect: { value: 1 },
    portrait: { value: 0 },
    time: { value: 0 },
  };
  const surface = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 coords;
    void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: fragment,
    }),
  );
  const scene = new T.Scene();
  scene.add(surface);
  const camera = new T.Camera();
  const modest = modestDevice();
  const pressure = framePressure();
  let pixels = modest ? 305000 : 670000;
  const floor = modest ? 220000 : 390000;
  let dirty = true;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const k = Math.min(devicePixelRatio, Math.sqrt(pixels / (w * h)), 1.5);
    uniforms.aspect.value = w / h;
    uniforms.portrait.value = w <= 740 ? 1 : 0;
    const width = Math.round(w * k),
      height = Math.round(h * k);
    if (width !== canvas.width || height !== canvas.height) {
      renderer.setSize(width, height, false);
      dirty = true;
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let target = 0,
    dark = 0,
    elapsed = 0;
  const stop = onFrame((dt) => {
    elapsed += dt;
    const moving =
      Math.abs(uniforms.progress.value - target) > 0.00015 ||
      Math.abs(uniforms.night.value - dark) > 0.0008;
    // Keep the sky on its own budget. Let native scrolling and the dial
    // use every refresh even on fast displays. Avoid accumulating idle
    // time into the first frame of a new scroll gesture.
    const period = moving ? 1 / 72 : 1 / 18;
    if (moving && pressure(dt) && pixels > floor) {
      pixels = Math.max(floor, pixels * 0.76);
      resize();
    }
    if (!dirty && elapsed + 0.0006 < period) return;
    dirty = false;
    const advance = Math.min(elapsed, 0.05);
    uniforms.time.value += elapsed;
    elapsed = 0;
    uniforms.progress.value = T.MathUtils.damp(
      uniforms.progress.value,
      target,
      19,
      advance,
    );
    uniforms.night.value = T.MathUtils.damp(
      uniforms.night.value,
      dark,
      10,
      advance,
    );
    renderer.render(scene, camera);
  });
  return {
    update(progress: number, night: boolean, instant = false) {
      target = progress;
      dark = Number(night);
      if (instant) {
        uniforms.progress.value = progress;
        uniforms.night.value = dark;
        renderer.render(scene, camera);
      }
    },
    dispose() {
      observer.disconnect();
      stop();
      surface.geometry.dispose();
      surface.material.dispose();
      wind.dispose();
      ranges.dispose();
      renderer.dispose();
    },
  };
}
