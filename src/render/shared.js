// Uniforms and GLSL shared by every material: sky, aerial perspective, territory tint, noise.
import * as THREE from 'three';

const v3 = (r, g, b) => new THREE.Vector3(r, g, b);
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
/** Player identity colours: map/UI colour, land glow and cloth accent (linear). Never used as flat paint. */
export const COLOR = [['Blue', '#4a9bf5', [.10, .42, 1], [.045, .13, .42]], ['Amber', '#f0b429', [1, .60, .045], [.62, .34, .03]], ['Rose', '#ee6a9c', [1, .13, .46], [.52, .07, .22]], ['Green', '#5cc65a', [.20, 1, .12], [.07, .27, .06]], ['Orange', '#f27b3a', [1, .27, .03], [.55, .16, .03]], ['Violet', '#9b7bea', [.42, .18, 1], [.19, .10, .44]], ['Teal', '#35c2b4', [.03, .85, .72], [.03, .30, .28]], ['Red', '#e24f4a', [1, .07, .05], [.46, .04, .035]]]
  .map(([name, css, g, c]) => ({ name, css, rgb: hex(css), glow: v3(...g), cloth: v3(...c) }));
export const colorOf = p => COLOR[((p?.color || 1) - 1) % COLOR.length];

export const U = {
  uTime: { value: 0 }, uSunDir: { value: v3(0, 1, 0) }, uSunCol: { value: v3(1, 1, 1) },
  uZen: { value: v3(.1, .2, .5) }, uHor: { value: v3(.6, .7, .8) }, uGlow: { value: v3(1, .6, .3) },
  uFog: { value: new THREE.Vector2(.00042, .0045) },     // density, height falloff
  uCloud: { value: new THREE.Vector4(.47, .24, 0, 0) },   // threshold, softness
  uCloudLit: { value: v3(1, 1, 1) }, uCloudDark: { value: v3(.4, .4, .5) }, uDisc: { value: 1 }, uStars: { value: 0 },
  uAmbSky: { value: v3(.3, .4, .5) }, uAmbGnd: { value: v3(.1, .1, .05) },
  uGl: { value: 1 }, uNoise: { value: null }, uTerr: { value: null }, uFar: { value: null }, uFieldH: { value: null }, uFieldC: { value: null }, uWin: { value: new THREE.Vector4(0, 0, 0, 0) },
  uCol: { value: COLOR.map(p => p.glow) }, uSubtle: { value: 1 }, uLamp: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uTreeFar: { value: 400 }, uRain: { value: 0 }, uCloudQ: { value: 2 },
  uWave: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 0)) },   // x, z, radius, strength
  uRun: { value: new THREE.Vector4(0, 0, 0, 0) }, 
  uWind: { value: new THREE.Vector3(.8, .6, 1) },
};

export const GLSL = /* glsl */`
uniform float uGl,uTime,uDisc,uStars; uniform vec3 uSunDir,uSunCol,uZen,uHor,uGlow,uCloudLit,uCloudDark,uAmbSky,uAmbGnd,uCol[8]; uniform vec2 uFog; uniform vec4 uCloud,uWave[4],uRun,uWin,uLamp[6]; uniform float uSubtle,uTreeFar,uRain,uCloudQ;
uniform sampler2D uNoise,uTerr,uFar,uFieldH,uFieldC;
float fieldH(vec2 p){ return texture2D(uFieldH,(p+.5)/512.).r; }
vec4 fieldC(vec2 p){ return texture2D(uFieldC,(p+.5)/512.); }
float inWin(vec2 p){ vec2 d=abs(p-uWin.xy); return step(max(d.x,d.y),200.)*uWin.z; }
vec3 lampLight(vec3 w,vec3 n){ vec3 c=vec3(0.); if(uLamp[0].w<=0.) return c; /* by day: the nearest lamp comes first */ for(int i=0;i<6;i++){ vec3 d=uLamp[i].xyz-w; float q=dot(d,d); c+=vec3(1.,.55,.22)*uLamp[i].w*max(dot(n,d)/sqrt(q+.01),.0)/(1.+q*.22); } return c; }
vec3 haze(vec3 r){ float s=max(dot(r,uSunDir),0.); return mix(uHor,uGlow,clamp(pow(s,5.)*.55*smoothstep(.75,.0,abs(r.y)),0.,1.)); }
vec3 aerial(vec3 c,vec3 w){
  vec3 v=w-cameraPosition; float d=length(v); vec3 r=v/max(d,1e-3);
  float y0=max(cameraPosition.y,0.),dy=r.y*d*uFog.y; float hf=exp(-y0*uFog.y)*(abs(dy)>.001?(1.-exp(-dy))/dy:1.);
  float f=1.-exp(-d*uFog.x*clamp(hf,0.,4.)); f+=(1.-f)*min(uFog.x*520.,.42)*smoothstep(70.,480.,d)*exp(-max(w.y-3.,0.)*.09);  // mist lies in the valleys
  return mix(c,haze(r),clamp(f,0.,1.)); }
/** Worn earth breaks up into patches instead of fading evenly; ground and grass share it. */
float worn(float d,vec2 p){ float n=texture2D(uNoise,p*.034+.11).g*.6+texture2D(uNoise,p*.127).b*.4; return mix(d,smoothstep(.30,.62,d+(n-.5)*1.15),step(.02,d)); }
vec3 grassTint(vec2 p){ float a=texture2D(uNoise,p*.0031).r,b=texture2D(uNoise,p*.021+.37).g; return mix(vec3(.86,.90,.76),vec3(1.36,1.12,.82),smoothstep(.26,.70,a*.65+b*.35))*(.70+.56*b); }
// cov = how strongly this point is owned, line = border glow, tint = owner colour. Near: 1 m texels around the camera; far: 2 m texels for the whole map.
void territory(vec2 p,out vec3 tint,out float cov,out float line){
  tint=vec3(0.);cov=0.;line=0.;
  if(inWin(p)<.5){ vec2 uv=(p+1024.)/2048.; if(uv.x<=0.||uv.y<=0.||uv.x>=1.||uv.y>=1.)return; vec4 f=texture2D(uFar,uv); if(f.a<.02)return; tint=pow(f.rgb/f.a,vec3(2.2)); cov=smoothstep(.3,.7,f.a); return; }
  float m=texture2D(uTerr,p/512.).r; if(m<.012)return;
  // borders wander like a natural edge; only looked up where there is one
  if(m<.985)p+=(texture2D(uNoise,p*.043).rg-.5)*1.5+(texture2D(uNoise,p*.19).ba-.5)*.55;
  vec2 uv=p/512.; vec4 c=texture2D(uTerr,uv); m=c.r; int id=int(texelFetch(uTerr,ivec2(mod(floor(p),512.)),0).a*8.5); tint=uCol[min(id,7)]; cov=smoothstep(.47,.53,m);
  if(m<.985&&m>.012){ float e=1./512.; vec2 g=vec2(texture2D(uTerr,uv+vec2(e,0.)).r-texture2D(uTerr,uv-vec2(e,0.)).r,texture2D(uTerr,uv+vec2(0.,e)).r-texture2D(uTerr,uv-vec2(0.,e)).r)*.5; float d=abs(m-.5)/max(length(g),.045);
    float fl=texture2D(uNoise,p*.021+vec2(uTime*.021,-uTime*.017)).r,fk=texture2D(uNoise,p*.17-uTime*.09).g; line=(exp(-d*d*95.)*(.75+.9*smoothstep(.42,.72,fl))+.17*exp(-d*2.4)*(.5+fk)); }
  if(c.g>.05)line=max(line,smoothstep(.62,.98,c.g)*.95);
}
/** How much of the owner's colour lies on the ground: a hint underfoot, more from afar where borders are hard to see. */
float stain(float cov,float d){ return cov*mix(.13,.42,smoothstep(30.,220.,d))*uSubtle; }
/** Rings of light that run over owned land after a claim. */
float wave(vec2 p){ float l=0.; for(int i=0;i<4;i++){ float q=(distance(p,uWave[i].xy)-uWave[i].z)*.55; l+=uWave[i].w*exp(-q*q)*.30; } return l; }`;

/** Adds shared uniforms, world position and aerial perspective to a built-in material. */
export function patch(mat, { vert = '', vertHead = '', head = '', map = '', rough = '', metal = '', normal = '', emissive = '', ao = '', noFog = false, lamps = false, key = '' } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mat.userData.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${vertHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\n#ifdef USE_BATCHING\nq=batchingMatrix*q;\n#endif\nvW=(modelMatrix*q).xyz;}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${GLSL}\n${head}`);
    if (map) f = f.replace('#include <map_fragment>', map);
    if (rough) f = f.replace('#include <roughnessmap_fragment>', rough);
    if (metal) f = f.replace('#include <metalnessmap_fragment>', metal);
    if (normal) f = f.replace('#include <normal_fragment_maps>', normal);
    if (emissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`);
    if (ao) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ao}`);
    if (lamps) f = f.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*lampLight(vW,normalize((vec4(normal,0.)*viewMatrix).xyz));\n#include <opaque_fragment>');
    if (!noFog) f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=aerial(gl_FragColor.rgb,vW);');  // before tone mapping
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key + mat.type + (lamps ? 'L' : '');
  return mat;
}

/** 256px tileable fbm in four channels: the one noise texture everything reuses. */
export function makeNoise() {
  const n = 256, d = new Uint8Array(n * n * 4);
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const o = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let g = c === 3 ? 32 : 4; g <= 128; g *= 2) {
      const G = Float32Array.from({ length: g * g }, rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n * g, v = y / n * g, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % g, j1 = (j + 1) % g;
        o[y * n + x] += amp * ((G[j * g + i] * (1 - a) + G[j * g + i1] * a) * (1 - b) + (G[j1 * g + i] * (1 - a) + G[j1 * g + i1] * a) * b);
      }
      tot += amp; amp *= .56;
    }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, ((o[i] / tot - .5) * 1.7 + .5) * 255));
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  U.uNoise.value = t; return t;
}
