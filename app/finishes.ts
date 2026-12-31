import * as T from "three";

// Keep the brushed reflections fixed to the light source as the dial rotates.
// UV coordinates stay on the part, including its recessed position marker.
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec2 axis;
  void main() {
    vUv = uv;
    axis = (mat3(modelViewMatrix) * vec3(position.x, 0., position.z)).xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;

export function finishes() {
  const uniforms = {
    view: { value: new T.Vector2() },
    night: { value: 0 },
  };
  const orange = new T.ShaderMaterial({
    vertexShader,
    uniforms,
    fragmentShader: /* glsl */ `
      uniform vec2 view;
      uniform float night;
      varying vec2 vUv,axis;
      float line(float d,float width) {
        float aa=max(.003, fwidth(d)*.55);
        return 1.-smoothstep(width-aa,width+aa,abs(d));
      }
      float slot(vec2 v) {
        v.y-=clamp(v.y,.525,.886);
        return length(v);
      }
      void main(){
        vec2 xy=vUv*2.-1.;
        float r=length(xy);
        vec2 radial=normalize(axis+vec2(.001));
        float a=atan(radial.y,radial.x)+view.x*.23+view.y*.3;
        // Directional sheen of a lathe-cut surface under two broad lights.
        float lobe=abs(cos(a-2.03));
        float highlight=pow(lobe,9.)*.56+pow(abs(cos(a-.32)),24.)*.19;
        float grooves=cos(181.*r)*.018*(1.-smoothstep(.019,.042,fwidth(r)));
        float light=.93+.075*sin(a-.71)+.114*sin(2.*a)+grooves;
        vec3 anodized=vec3(.997,.292,.027)*light;
        anodized+=vec3(.15,.286,.116)*highlight;
        anodized+=vec3(.018,.084,.03)*(1.-r);
        anodized-=vec3(.138,.074,.025)*line(r-.914,.009);
        anodized+=vec3(.11,.122,.07)*line(r-.929,.007);
        anodized+=vec3(.13,.15,.09)*line(r-.987,.01);
        anodized-=vec3(.09,.058,.02)*line(r-.956,.012);
        float dark=slot(xy);
        float aa=max(.004,fwidth(dark)*.48);
        anodized+=.37*(1.-smoothstep(.049-aa,.049+aa,slot(xy+vec2(-.006,.013))));
        anodized=mix(anodized,vec3(.18,.046,.014),1.-smoothstep(.056-aa,.056+aa,dark));
        anodized=mix(anodized,vec3(.072,.075,.086),1.-smoothstep(.043-aa,.043+aa,dark));
        gl_FragColor=vec4(anodized*vec3(1.-.065*night,1.-.095*night,1.),1.);
      }
    `,
  });

  const glass = new T.ShaderMaterial({
    vertexShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec2 view;
      uniform float night;
      void main(){
        vec2 uv=vUv;
        float sweep=uv.x-.51*uv.y+view.x*.32+view.y*.23;
        float window=1.-smoothstep(-.21,.016,sweep);
        float glint=exp(-pow(abs(sweep+.095)*6.5,2.));
        float second=exp(-pow(abs(sweep-.58)*3.95,2.));
        float border=min(min(uv.x,1.-uv.x)*1.9,min(uv.y,1.-uv.y));
        float spec=exp(-abs(border-.009)*170.)*(.08+.39*uv.y);
        float sheen=(window*.095+glint*.054+second*.037+.016)*(.5+.5*uv.y);
        vec3 tint=vec3(.79,.884,1.);
        gl_FragColor=vec4(tint, spec + sheen*(1.-night*.53));
      }
    `,
  });
  return { orange, glass, uniforms };
}
