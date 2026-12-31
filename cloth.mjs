// Loaded in a dedicated worker before the application hydrates. All motion
// is evaluated on the GPU, including the travelling wave from the rail.
import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  PlaneGeometry,
  Mesh,
  ShaderMaterial,
  DoubleSide,
} from "three";

const vertexShader = /* glsl */ `
uniform float time, pull, side, aspect;
varying vec3 silk;
varying vec2 coord;
varying float lift;
const float PI=3.14159265;

// u increases from the outside of the frame to the free edge.
// v runs from the top rail to the loose hem. Each horizontal row
// receives the pull later than the row above it.
vec3 fabric(float u, float v) {
  float phase=1.35*side;
  float wind = sin(5.8*v + 3.1*u - 2.64*time + phase);
  float breeze = sin(8.8*v - 4.6*u - 3.48*time - phase);
  float lag = (.21+.07*side)*v + .085*(1.-u);
  float p = smoothstep(0., 1., (pull-lag)/1.22);
  float strain = 4.*p*(1.-p);
  float bow = sin(v*4.8+u*3.25 - time*2.03 + .45*wind);
  float gust = sin(8.3*v - pull*6.2 + u*2.84 + phase);
  float sweep = strain*(.067*gust - .095*sin(PI*v)) + .003*wind;
  float center = (.013*sin(v*5.2 - time*2.35) + .011*cos(7.9*v - time*3.1))*(1.-p);
  float x = -1.08-.47*p + (1.085-.71*p)*u;
  x += pow(u,3.)*sweep + .017*sin(PI*u)*wind*(.75+v);
  x = -side*x + center*pow(u,4.);
  float y = 1.14-2.28*v + .046*sin(v*PI)*(breeze + strain*gust);
  // The panels narrow during the pull. Long folds gather, small waves
  // travel across their grain and the free edge flicks back into place.
  float s = u + (.029+.069*v)*bow + .034*wind + .015*breeze
     + .012*sin(13.*u-3.7*v+time+phase) + strain*(.063*gust+.032*breeze);
  float count=mix(2.78,4.65,smoothstep(.38,1.63,aspect));
  float f=6.283185*(s*count+.12*sin(10.2*s-3.1*v+time*1.8+phase)+.06*side);
  float g=6.283185*(s*count*1.71+.16*sin(8.2*s+3.5*v-time*1.57+phase));
  float h=6.283185*(s*count*2.56+.18*sin(12.*s-4.8*v+time*2.04));
  float ripple=.66+.33*cos(5.2*u+v*5.8-time*2.84+phase);
  float z = (.82*cos(f)+.26*cos(g)+.143*cos(h)*ripple+.062*sin(2.*f+.4))*(1.+.23*strain);
  return vec3(x,y,z);
}
void main() {
  vec2 st=vec2(uv.x,1.-uv.y);
  vec3 pos = fabric(st.x,st.y);
  vec3 across = fabric(st.x+.001,st.y) - fabric(st.x-.001,st.y);
  vec3 down = fabric(st.x,st.y+.002) - fabric(st.x,st.y-.002);
  float density=mix(2.78,4.65,smoothstep(.38,1.63,aspect));
  float dz = .158/density;
  vec3 tangent=vec3(across.x*aspect,across.y,across.z*dz*aspect);
  vec3 hanging=vec3(down.x*aspect,down.y,down.z*dz*aspect);
  silk=normalize(cross(tangent,hanging))*side;
  lift=pos.z;
  coord=st;
  gl_Position = vec4(pos.xy,-pos.z*.14+.25*side,1.);
}
`;

const fragmentShader = /* glsl */ `
uniform float time, side;
varying vec2 coord;
varying vec3 silk;
varying float lift;
float lobe(float v, float k) { return exp(-v*v*k); }
void main(){
  vec3 n=normalize(silk);
  float u=coord.x,v=coord.y;
  float bending = sin(4.8*v+3.8*u+side*1.4-1.6*time);
  float inclination=n.x+.23*n.y+.14*bending;
  float key=inclination+.37;
  float bank=.33+.67*lobe(v-.37+.16*bending,6.4);
  float ao=smoothstep(-1.31,.93,lift);
  float visibility=.24+.76*ao;
  // A broad softbox, a narrow strip and the grazing return on the
  // reverse slope. Each slides along the fibre as the normal turns.
  float wide=lobe(key,4.7);
  float strip=lobe(key-.075,35.);
  float rim=lobe(inclination-.72,15.);
  float fresnel=pow(1.-abs(n.z),3.);
  float sheen=(.35*wide+.35*strip)*bank+.31*rim*(1.-bank*.45)+.16*fresnel;
  vec3 ink=vec3(.019,.024,.036)+vec3(.039,.045,.057)*ao;
  vec3 color=ink+visibility*sheen*vec3(.49,.532,.601);
  color+=vec3(.065,.046,.029)*wide*ao*v;
  color*=1.-.44*lobe(1.-u,220.);
  color+=vec3(.072,.079,.092)*lobe(1.-u,21000.);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  color+=(grain-.5)*.012;
  gl_FragColor=vec4(color,1.);
}
`;

self.onmessage = ({ data }) => {
  try {
    const { canvas, width, height } = data;
    const renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    });
    renderer.setSize(width, height, false);
    renderer.setClearColor(0, 0);
    const scene = new Scene(),
      camera = new OrthographicCamera(-1, 1, 1, -1, 0, 10);
    const plane = new PlaneGeometry(1, 1, 192, 72);
    const time = { value: 0 },
      pull = { value: -1 };
    const panels = [-1, 1].map((side) => {
      const material = new ShaderMaterial({
        uniforms: {
          time,
          pull,
          side: { value: side },
          aspect: { value: width / height },
        },
        vertexShader,
        fragmentShader,
        side: DoubleSide,
      });
      const panel = new Mesh(plane, material);
      panel.frustumCulled = false;
      scene.add(panel);
      return panel;
    });
    let start,
      opening = false;
    const paint = (now) => {
      if (start === undefined) {
        start = now;
        self.postMessage("ready");
      }
      const age = (now - start) * 0.001;
      time.value = age * 0.81;
      pull.value = age - 1.04;
      if (!opening && age >= 0.9) {
        opening = true;
        self.postMessage("open");
      }
      renderer.render(scene, camera);
      if (pull.value < 1.57) requestAnimationFrame(paint);
      else {
        self.postMessage("done");
        panels.forEach((m) => m.material.dispose());
        plane.dispose();
        renderer.dispose();
      }
    };
    renderer.render(scene, camera);
    requestAnimationFrame(paint);
  } catch (error) {
    self.postMessage("fallback");
  }
};
