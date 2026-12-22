// Uniforms and GLSL shared by every material: sky, aerial perspective, territory tint, noise.
import * as THREE from 'three';

const v3 = (r, g, b) => new THREE.Vector3(r, g, b);
/** Player identity colours (linear). Used as accents, never as flat paint. */
export const PLAYER = [
  { id: 1, key: 'blue', name: 'नीला', css: '#3d9bff', glow: v3(.10, .42, 1.0), cloth: v3(.045, .13, .42) },
  { id: 2, key: 'yellow', name: 'पीला', css: '#ffc526', glow: v3(1.0, .60, .045), cloth: v3(.62, .34, .03) },
  { id: 3, key: 'pink', name: 'गुलाबी', css: '#ff5fae', glow: v3(1.0, .13, .46), cloth: v3(.52, .07, .22) },
  { id: 4, key: 'green', name: 'हरा', css: '#58e04a', glow: v3(.20, 1.0, .12), cloth: v3(.07, .27, .06) },
];

export const U = {
  uTime: { value: 0 }, uSunDir: { value: v3(0, 1, 0) }, uSunCol: { value: v3(1, 1, 1) },
  uZen: { value: v3(.1, .2, .5) }, uHor: { value: v3(.6, .7, .8) }, uGlow: { value: v3(1, .6, .3) },
  uFog: { value: new THREE.Vector2(.00042, .0045) },     // density, height falloff
  uCloud: { value: new THREE.Vector4(.47, .24, 0, 0) },   // threshold, softness
  uCloudLit: { value: v3(1, 1, 1) }, uCloudDark: { value: v3(.4, .4, .5) }, uDisc: { value: 1 }, uStars: { value: 0 },
  uAmbSky: { value: v3(.3, .4, .5) }, uAmbGnd: { value: v3(.1, .1, .05) },
  uGl: { value: 1 }, uNoise: { value: null }, uTerr: { value: null }, uFieldH: { value: null }, uFieldC: { value: null },
  uCol: { value: PLAYER.map(p => p.glow) },
  uWave: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 0)) },   // x, z, radius, strength
  uRun: { value: new THREE.Vector4(0, 0, 0, 0) }, uRunCol: { value: v3(0, 0, 0) },
  uWind: { value: new THREE.Vector3(.8, .6, 1) },
};

export const GLSL = /* glsl */`
uniform float uGl,uTime,uDisc,uStars; uniform vec3 uSunDir,uSunCol,uZen,uHor,uGlow,uCloudLit,uCloudDark,uAmbSky,uAmbGnd,uCol[4],uRunCol; uniform vec2 uFog; uniform vec4 uCloud,uWave[4],uRun;
uniform sampler2D uNoise,uTerr,uFieldH,uFieldC;
vec3 haze(vec3 r){ float s=max(dot(r,uSunDir),0.); return mix(uHor,uGlow,clamp(pow(s,5.)*.55*smoothstep(.75,.0,abs(r.y)),0.,1.)); }
vec3 aerial(vec3 c,vec3 w){
  vec3 v=w-cameraPosition; float d=length(v); vec3 r=v/max(d,1e-3);
  float y0=max(cameraPosition.y,0.),dy=r.y*d*uFog.y; float hf=exp(-y0*uFog.y)*(abs(dy)>.001?(1.-exp(-dy))/dy:1.);
  float f=1.-exp(-d*uFog.x*clamp(hf,0.,4.)); return mix(c,haze(r),clamp(f,0.,1.)); }
vec3 grassTint(vec2 p){ float a=texture2D(uNoise,p*.0031).r,b=texture2D(uNoise,p*.021+.37).g; return mix(vec3(.70,.92,.62),vec3(1.42,1.10,.66),smoothstep(.30,.72,a*.7+b*.3))*(.72+.56*b); }
// cov = how strongly this point is owned, line = glowing border, tint = owner colour
void territory(vec2 p,out vec3 tint,out float cov,out float line){
  vec2 uv=(p+256.)/512.; tint=vec3(0.);cov=0.;line=0.; if(uv.x<=0.||uv.y<=0.||uv.x>=1.||uv.y>=1.)return;
  vec4 c=texture2D(uTerr,uv); float m=max(max(c.x,c.y),max(c.z,c.w)); if(m<.012)return;
  vec4 k=c.x>=m?vec4(1.,0.,0.,0.):c.y>=m?vec4(0.,1.,0.,0.):c.z>=m?vec4(0.,0.,1.,0.):vec4(0.,0.,0.,1.);
  tint=uCol[0]*k.x+uCol[1]*k.y+uCol[2]*k.z+uCol[3]*k.w; cov=smoothstep(.44,.56,m);
  if(m<.985){ float e=1./512.; vec2 g=vec2(dot(texture2D(uTerr,uv+vec2(e,0.))-texture2D(uTerr,uv-vec2(e,0.)),k),dot(texture2D(uTerr,uv+vec2(0.,e))-texture2D(uTerr,uv-vec2(0.,e)),k))*.5;
    float d=abs(m-.5)/max(length(g),.045); line=exp(-d*d*48.)+.22*exp(-d*1.9); }
  vec4 w=uWave[0]*k.x+uWave[1]*k.y+uWave[2]*k.z+uWave[3]*k.w; float q=(distance(p,w.xy)-w.z)*.55; line+=cov*w.w*(exp(-q*q)*.8+exp(-abs(q)*.35)*.12);
}`;

/** Adds shared uniforms, world position and aerial perspective to a built-in material. */
export function patch(mat, { vert = '', vertHead = '', head = '', map = '', rough = '', normal = '', emissive = '', ao = '', noFog = false, key = '' } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mat.userData.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${vertHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvW=(modelMatrix*q).xyz;}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${GLSL}\n${head}`);
    if (map) f = f.replace('#include <map_fragment>', map);
    if (rough) f = f.replace('#include <roughnessmap_fragment>', rough);
    if (normal) f = f.replace('#include <normal_fragment_maps>', normal);
    if (emissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`);
    if (ao) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ao}`);
    if (!noFog) f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=aerial(gl_FragColor.rgb,vW);');  // before tone mapping
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key + mat.type;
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
