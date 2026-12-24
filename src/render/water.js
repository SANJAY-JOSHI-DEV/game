// River, lake, plateau stream and waterfall: waves on three scales with real slopes, colour by depth, lace of foam, rings, a view from below, sky or mirror picture.
import * as THREE from 'three';
import { U, GLSL } from './shared.js';
import { finished } from '../app/gpu.js';
import { SKY } from './atmosphere.js';
import { FALLS, LAKE, SPRING, SPRING_Y, TERRACE, pondY, riverX, riverW } from '../core/world.js';
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** The two swells near the eye: direction, waves per metre (rad), height, speed. The rules know nothing of them; swimmers and floating cars are drawn riding on them. */
const SWELL = [[.80, .60, .86, .030], [-.42, .907, 1.55, .017], [.98, -.19, 1.95, .010]].map(w => [...w, Math.sqrt(9.81 * w[2])]), PATCH = 80, CELLS = 64, RINGS = 16;
const f3 = v => v.toFixed(4), SWELL_GLSL = `vec3 swell(vec2 p){ vec3 o=vec3(0.); float a; ${SWELL.map(([x, z, k, h, w]) => `a=dot(p,vec2(${f3(x * k)},${f3(z * k)}))-uTime*${f3(w)}; o+=vec3(${f3(h * k * x)}*cos(a),${f3(h)}*sin(a),${f3(h * k * z)}*cos(a));`).join(' ')} return o; }`;
/** Height of the drawn surface over its level at a place, metres. */
export const surf = (x, z) => { const t = U.uTime.value; let y = 0; for (const [a, b, k, h, w] of SWELL) y += h * Math.sin((x * a + z * b) * k - t * w); return y * Math.min(1, U.uWind.value.z); };
/** A square of open water that repeats without a seam, made of 140 real waves in two independent sets: slopes of the first (r, g), heights of both (b, a). Every reading at another size and speed adds waves that cross. */
export function makeWaves() {
  const n = 256, S = new Float32Array(n), H = [0, 1, 2, 3].map(() => new Float32Array(n * n)); for (let i = 0; i < n; i++) S[i] = Math.sin(i / n * Math.PI * 2); let q = 77; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let w = 0; w < 140; w++) { const set = w & 1, k = 3 * 14 ** (((w >> 1) + rnd()) / 70), a = .6 + (rnd() + rnd() - 1) * (set ? 3.1 : 1.9), kx = Math.round(k * Math.cos(a)), kz = Math.round(k * Math.sin(a)), K = Math.hypot(kx, kz) || 1, h = K ** -1.35 * (.5 + rnd()), p = rnd() * n | 0, A = H[2 + set];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, f = kx * x + kz * y + p; A[i] += h * S[f & 255]; if (!set) { const c = h * S[f + 64 & 255]; H[0][i] += c * kx; H[1][i] += c * kz; } } }
  const d = new Uint8Array(n * n * 4); H.forEach((A, c) => { let s = 0; for (const v of A) s += v * v; s = Math.sqrt(s / A.length) * 3.1; for (let i = 0; i < A.length; i++) d[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + 127.5 * A[i] / s)); });
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const FRAG = /* glsl */`varying vec3 vW; varying vec4 vP; varying vec2 vS; uniform sampler2D uRefl,uWaveT; uniform float uReflOn,uFine,uUnder,uRingN; uniform vec4 uRing[${RINGS}],uPatch; ${GLSL} ${SKY}
      const mat2 R1=mat2(.8,.6,-.6,.8),R2=mat2(-.5,.866,-.866,-.5);
      /** Sky as water shows it: the colours, the glow and one soft layer of clouds, without the disc of the sun. */
      vec3 skyW(vec3 r){ float s=max(dot(r,uSunDir),0.); vec3 c=mix(haze(r),uZen,1.-exp(-r.y*3.4)); c+=uGlow*(pow(s,9.)*.20+pow(s,60.)*.25); if(uCloudQ>.5){ vec2 p=r.xz/(r.y+.16)*1.15+uTime*.0035; float n=texture2D(uNoise,p*.105).r*.62+.19; c=mix(c,mix(uCloudDark,uCloudLit,.62),smoothstep(uCloud.x,uCloud.x+uCloud.y,n)*smoothstep(.02,.25,r.y)*.8); } return c; }
      void main(){
        #ifndef PATCH
        if(uPatch.z>0.&&vW.y<1.&&max(abs(vW.x-uPatch.x),abs(vW.z-uPatch.y))<uPatch.z) discard;
        #endif
        vec3 v=cameraPosition-vW; float d=length(v); v/=d; vec2 p=vW.xz; float up=step(20.,vW.y),pond=step(2.,vW.y)*(1.-up),lake=step(distance(p,vec2(${LAKE.x}.,${LAKE.z}.)),140.)*(1.-up),river=(1.-lake)*(1.-up)*(1.-pond);
        // the river is read along its own bed, so its pattern follows every bend; the lake drifts with the wind
        vec2 q=p; if(river>.5) q.x-=142.+46.*sin(p.y/150.+.6)+19.*sin(p.y/57.); vec2 f=river>.5?vec2(0.,.42):up>.5?vec2(.75,-.12):uWind.xy*.05*(1.-pond); vec2 g=q-f*uTime; float t=uTime,calm=(1.-.6*pond);
        vec4 a=texture2D(uWaveT,(g-uWind.xy*t*.55)*.047),b=texture2D(uWaveT,R1*(g*1.)*.139+vec2(-.052,.031)*t); vec4 c4=uFine>.5&&d<70.?texture2D(uWaveT,R2*g*.43+vec2(.09,.05)*t):vec4(.5);
        float gu=.62+.62*smoothstep(.36,.66,texture2D(uNoise,p*.0071-uWind.xy*t*.004).r); vec2 sl=((a.rg-.5)*.30+((b.rg-.5)*R1)*.34*uFine+((b.rg-.5)*R1)*.18*(1.-uFine)+((c4.rg-.5)*R2)*.32*smoothstep(70.,14.,d))*gu*calm*(1.+uRain*.8); sl=sl*mix(1.,.62,smoothstep(30.,300.,d))+vS; vec2 soft=((a.rg-.5)*.34+((b.rg-.5)*R1)*.20*smoothstep(90.,8.,d))*gu+vS;
        float in1=inWin(p); float dep=in1>.5?max(0.,vW.y-fieldH(p)):2.4; sl*=mix(.45,1.,smoothstep(.02,.55,dep));
        // rings of whatever moves in it (strength > 0) and lapping round whatever stands in it (< 0)
        float rf=0.; if(d<60.) for(int i=0;i<${RINGS};i++){ if(float(i)>=uRingN) break; vec4 k=uRing[i]; vec2 e=p-k.xy; float l=length(e),x=l-k.z; if(abs(x)>1.9) continue; float o; if(k.w>0.){ o=exp(-x*x*5.)*k.w; sl-=e/max(l,.05)*cos(x*8.)*o*.42; rf+=o*o*smoothstep(.25,.0,abs(x+.05)); } else { o=exp(-max(x,0.)*2.4)*-k.w*step(-.35,x); sl-=e/max(l,.05)*cos(x*11.-t*5.)*o*.20; rf+=-k.w*.8*smoothstep(.34,.0,abs(x-.06-.10*sin(t*2.1+k.x))); } }
        vec3 n=normalize(vec3(-sl.x,1.,-sl.y));
        if(uUnder>.5){ // from below: the bright round window straight up, the deep mirrored around it
          vec3 r=refract(-v,-n,1.33); float wn=step(.01,dot(r,r)); vec3 deep=uHor*.8; float F=wn>.5?pow(1.-max(dot(-n,v),0.),3.):1.; vec3 c=mix(wn>.5?skyW(normalize(vec3(r.x,abs(r.y)+.02,r.z)))*vec3(.62,.86,.84):deep,deep*(1.+.8*(b.b-.5)),clamp(F,0.,1.)); c+=uSunCol*wn*.35*pow(max(dot(r,uSunDir),0.),60.); gl_FragColor=vec4(mix(uHor,c,exp(-d*.075)),1.);
          ${OUT} return; }
        float nv=max(dot(n,v),0.),F=.02+.90*pow(1.-max(nv,.035),5.); vec3 r=reflect(-v,n); r.y=abs(r.y)+.01; r=normalize(r); vec3 rc;
        if(uReflOn>.5&&up<.5&&pond<.5){ vec4 m=vP; m.xy+=mix(soft,sl,.25)*vec2(.30,-.50)*vP.w*mix(1.,.30,smoothstep(5.,80.,d)); rc=texture2DProj(uRefl,m).rgb; } else rc=skyW(r); float lr=dot(rc,vec3(.3,.5,.2)); rc/=1.+max(0.,lr-1.1)*.55;
        // what is seen through it: longer ways through the water take more of the bed and turn it from clear over green to deep blue-green
        float way=dep*(1.+.55/max(v.y,.22)),mur=a.a*.6+b.a*.4; vec3 am=mix(vec3(dot(uAmbSky,vec3(.3,.5,.2))),uAmbSky,.55),li=am*1.35+uSunCol*.30*max(uSunDir.y,.04); vec3 sh=mix(vec3(.050,.082,.050),vec3(.036,.090,.078),max(lake,pond)),dp=mix(vec3(.016,.040,.032),vec3(.007,.036,.046),lake); vec3 body=mix(sh,dp,smoothstep(.35,2.6,dep))*(.78+.44*mur)*li; body+=vec3(.010,.050,.040)*li*max(0.,a.b-.52)*2.4*smoothstep(.6,2.,dep);
        vec3 c=mix(body,rc,F);
        // sun: many small mirrors. Far away the waves are finer than a pixel, so the light spreads there instead of turning into a white plate
        vec3 h=normalize(v+uSunDir); float hn=max(dot(n,h),.05),tn=1./(hn*hn)-1.,s2=.0011+.0150*smoothstep(4.,170.,d)+uRain*.01,sp=exp(-tn/s2)*.0021/s2,tw=uFine>.5?smoothstep(.50,.74,mix(c4.b,b.b,smoothstep(20.,70.,d))*.55+b.a*.45):.35; c+=uSunCol*min(sp*(.25+2.4*tw),1.)*mix(1.1,.75,smoothstep(20.,120.,d))*(1.-.6*uRain); c+=lampLight(vW,vec3(0.,1.,0.))*.04;
        // foam: a thin lace that runs up the shore with each small wave, and round things and in the falls
        float lace=b.a*.50+(uFine>.5?c4.a:a.b)*.50,run=dep+.045*sin(t*1.25+mur*9.+p.x*.21)+.10*(a.b-.5),edge=smoothstep(.13,.02,run)*.9+.55*smoothstep(.05,.0,abs(run-.20-.06*sin(t*.7+p.y*.3)))*smoothstep(.40,.62,a.a); float swirl=river*smoothstep(.60,.80,a.a)*smoothstep(.5,.75,b.b)*.30*smoothstep(.4,1.2,dep); float pl=distance(p,vec2(${FALLS.x + 9}.,${FALLS.z}.)),ch=(1.-up)*smoothstep(17.,3.,pl+3.*lace);
        float want=clamp(in1*edge+min(rf,.62)*(.35+1.1*lace)+swirl+ch*1.25+up*.5,0.,1.35),foam=smoothstep(1.02-want*.58,1.26-want*.50,lace+.30)*smoothstep(0.,.25,want); foam=min(foam,.92); c=mix(c,(uAmbSky*.95+uSunCol*.24*max(uSunDir.y,.05))*(.45+.6*lace),foam*.78);
        float al=clamp(1.-exp(-way*.62)+F,0.,1.)*smoothstep(0.,.07,dep); gl_FragColor=vec4(aerial(c,vW),max(al,foam*.75*smoothstep(-.02,.03,dep)));
        ${OUT}}`;
export class Water {
  constructor(scene) {
    this.scene = scene; U.uWaveT.value ||= makeWaves(); this.uni = { ...U, uRefl: { value: null }, uReflOn: { value: 0 }, uTexM: { value: new THREE.Matrix4() }, uFine: { value: 1 }, uPatch: { value: new THREE.Vector4() }, uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) }, uRingN: { value: 0 } };
    const mk = (vert, defines = {}) => new THREE.ShaderMaterial({ defines, uniforms: this.uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: vert, fragmentShader: FRAG });
    const mat = this.mat = mk('uniform mat4 uTexM; varying vec3 vW; varying vec4 vP; varying vec2 vS; void main(){ vS=vec2(0.); vW=(modelMatrix*vec4(position,1.)).xyz; vP=uTexM*vec4(vW,1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }');
    // near the eye a fine sheet takes the place of the great plane: its corners rise and fall, calmer towards the shore and flat at its rim
    this.fineMat = mk(`uniform mat4 uTexM; uniform sampler2D uFieldH; uniform vec3 uWind; uniform float uTime; uniform vec4 uPatch; varying vec3 vW; varying vec4 vP; varying vec2 vS; ${SWELL_GLSL}
      void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vec2 e=abs(vW.xz-uPatch.xy)/uPatch.z; float k=min(uWind.z,1.)*(1.-smoothstep(.62,.96,max(e.x,e.y)))*smoothstep(.05,1.1,-textureLod(uFieldH,(vW.xz+.5)/512.,0.).r); vec3 s=swell(vW.xz)*k; vS=s.xz; vP=uTexM*vec4(vW,1.); vW.y+=s.y; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, { PATCH: 1 });
    this.group = new THREE.Group(); scene.add(this.group); const add = (g, m, o = 8) => { const e = new THREE.Mesh(g, m); e.renderOrder = o; this.group.add(e); return e; };
    this.mesh = add(new THREE.PlaneGeometry(1500, 9000).rotateX(-Math.PI / 2).translate(142, 0, 0), mat); this.sheet = add(new THREE.PlaneGeometry(PATCH, PATCH, CELLS, CELLS).rotateX(-Math.PI / 2), this.fineMat); this.sheet.frustumCulled = false; this.sheet.visible = false; this.rings = []; this.still = [];
    // plateau stream: a wide ribbon, the carved bed decides its visible shore
    const [sx, sz] = FALLS.spring, dx = FALLS.x - sx, dz = FALLS.z - sz, L = Math.hypot(dx, dz), P = [], I = [], N = 40; for (let i = 0; i <= N; i++) { const q = i / N, k = Math.min(q, 1), x = sx + dx * k + 6 * Math.sin(k * 9) * (1 - k) * k * 4, z = sz + dz * k + 9 * Math.sin(k * 7) * (1 - k) * k * 4, w = q < .16 ? 13 : 6 - 4.2 * Math.min(1, Math.max(0, (q - .9) / .06)); for (const s of [-1, 1]) P.push(x - dz / L * s * w, FALLS.y - .02, z + dx / L * s * w); if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); add(g, mat);
    { const c = add(new THREE.CircleGeometry(5.6, 32).rotateX(-Math.PI / 2), mat); c.position.set(SPRING.x, SPRING_Y(), SPRING.z); }   // hot spring
    // falling sheets: a ballistic curve from the lip to the pool, three layers
    const fp = [], fu = [], fi = [], hN = 22, wN = 10; const sheet = (x, y, z, dx, dz, W, T, v = 1) => { for (const [ly, off, sp] of [[0, 0, 1], [1, .5, 1.12], [2, 1, .9]]) { const b = fp.length / 3; for (let i = 0; i <= hN; i++) for (let j = 0; j <= wN; j++) { const t = i / hN * T, s = j / wN * 2 - 1, f = -.8 + off * v + (.5 + 1.9 * sp) * t * v + .5 * Math.cos(s * 3 + ly) * t * .4 * v, l = s * W * (1 + .17 * t + ly * .1); fp.push(x + dx * f - dz * l, y - .05 - 4.905 * t * t, z + dz * f + dx * l); fu.push(j / wN + ly * .37, t, ly); if (i < hN && j < wN) { const q = b + i * (wN + 1) + j; fi.push(q, q + 1, q + wN + 1, q + wN + 1, q + 1, q + wN + 2); } } } };
    sheet(FALLS.x, FALLS.y, FALLS.z, 1, 0, 2.9, 2.28); this.spots = [{ x: FALLS.x + 5, y: .4, z: FALLS.z, dx: 1, dz: 0, w: 9 }];
    // two springs break out of the rock below the terrace and fall into small ponds
    for (const f of TERRACE.falls) { const y = TERRACE.y - 1.1, p = pondY(f), T = Math.sqrt((y - p) / 4.905); sheet(f.x + f.dx * 3.8, y, f.z + f.dz * 3.8, f.dx, f.dz, 1.9, T, .8); const c = add(new THREE.CircleGeometry(8.4, 40).rotateX(-Math.PI / 2), mat); c.position.set(f.px, p, f.pz); this.spots.push({ x: f.x + f.dx * 9.5, y: p + .3, z: f.z + f.dz * 9.5, dx: f.dx, dz: f.dz, w: 5 }); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('a', new THREE.Float32BufferAttribute(fu, 3)); fg.setIndex(fi);
    this.fall = add(fg, new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 a; varying vec3 vA,vW; void main(){ vA=a; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vA,vW; ${GLSL} void main(){ float u=vA.x,t=vA.y; float n=texture2D(uNoise,vec2(u*.55,t*.16-uTime*.33)).r*.6+texture2D(uNoise,vec2(u*1.9+.3,t*.33-uTime*.62)).g*.4; float s=texture2D(uNoise,vec2(u*4.1,t*.12-uTime*.45)).b; float e=smoothstep(0.,.14,fract(u-vA.z*.37))*smoothstep(1.,.86,fract(u-vA.z*.37)); float al=e*smoothstep(.26,.62,n+.22*s+.10*t)*(.92-.18*vA.z); vec3 c=(uAmbSky*.55+uSunCol*(.05+.07*max(uSunDir.x,0.)+.04*uSunDir.y))*(.35+.75*s); c=mix(vec3(.05,.11,.11)*uAmbSky*2.,c,smoothstep(.1,.7,n+t*.25)); gl_FragColor=vec4(aerial(c,vW),al);\n${OUT}}` }), 9); this.fall.frustumCulled = true;
    this.cam = new THREE.PerspectiveCamera(); this.plane = new THREE.Plane(); this.q = new THREE.Vector4();
  }
  setQuality({ reflect, fine }) { this.age = 99; const on = reflect > 0; this.uni.uReflOn.value = 0; this.on = on; this.uni.uFine.value = fine ? 1 : 0; if (this.rt && (!on || this.rt.width !== reflect)) { this.rt.dispose(); this.rt = null; } if (on && !this.rt) this.rt = new THREE.WebGLRenderTarget(reflect, reflect, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.uni.uRefl.value = this.rt?.texture || null; }
  /** A ring that starts at (x, z) and runs outwards; `s` 0..1 how strong. */
  ring(x, z, s, r = .15) { if (s <= .02) return; if (this.rings.length >= 40) this.rings.shift(); this.rings.push({ x, z, r, s: Math.min(1, s), t: 0 }); }
  /** Once a frame: the sheet follows the eye, rings grow and fade; the strongest close ones reach the shader. `still`: what stands in the water now, [x, z, radius, strength]. */
  flow(dt, cam, under) {
    const u = this.uni, C = PATCH / CELLS * 2, wet = !under && u.uFine.value > 0 && cam.y < 30 && this.near(cam) < 34; this.sheet.visible = wet; if (wet) { const x = Math.round(cam.x / C) * C, z = Math.round(cam.z / C) * C; this.sheet.position.set(x, 0, z); u.uPatch.value.set(x, z, PATCH / 2, 0); } else u.uPatch.value.z = 0;
    for (const r of this.rings) { r.t += dt; r.r += dt * (1.25 - .25 * Math.min(1, r.t)); } this.rings = this.rings.filter(r => r.t < 2.6); const l = this.still.map(s => [s[0], s[1], s[2], -s[3]]); for (const r of this.rings) l.push([r.x, r.z, r.r, r.s * (1 - r.t / 2.6) ** 1.4 * Math.min(1, r.t * 9 + .2)]);
    const n = u.uFine.value ? RINGS : 6, w = a => Math.abs(a[3]) / (4 + Math.hypot(a[0] - cam.x, a[1] - cam.z)); if (l.length > n) l.sort((a, b) => w(b) - w(a)); u.uRingN.value = Math.min(n, l.length); for (let i = 0; i < u.uRingN.value; i++) u.uRing.value[i].set(...l[i]); this.below(under);
  }
  /** Under water everything beyond a few metres dissolves into blue-green; the sky's own values come back above. */
  below(on) {
    if (on !== !!this.kept) { if (on) this.kept = { f: U.uFog.value.clone(), h: U.uHor.value.clone(), g: U.uGlow.value.clone() }; else { if (U.uFog.value.x === this.fog) { U.uFog.value.copy(this.kept.f); U.uHor.value.copy(this.kept.h); U.uGlow.value.copy(this.kept.g); } this.kept = null; } U.uUnder.value = on ? 1 : 0; }
    if (!on) return; if (U.uFog.value.x !== this.fog) { this.kept.f.copy(U.uFog.value); this.kept.h.copy(U.uHor.value); this.kept.g.copy(U.uGlow.value); } const k = this.kept, l = U.uSunCol.value.y * Math.max(.1, U.uSunDir.value.y) * .035 + (k.h.x + k.h.y + k.h.z) * .05; this.fog = .088; U.uFog.value.set(this.fog, .0045); U.uHor.value.set(.12, .56, .66).multiplyScalar(l * 1.5); U.uGlow.value.copy(U.uHor.value).multiplyScalar(1.25);
  }
  /** Metres to the closest open water at y = 0. */
  near(p) { return Math.min(Math.abs(p.x - riverX(p.z)) - riverW(p.z), Math.hypot(p.x - LAKE.x, p.z - LAKE.z) - LAKE.r); }
  /** Spray where the fall hits the pool. */
mist(fx, cam, dt, k) { let S0 = null, d = 170; for (const s of this.spots) { const q = Math.hypot(cam.x - s.x, cam.z - s.z); if (q < d) { d = q; S0 = s; } } if (!S0 || k <= 0) return; this.acc = (this.acc || 0) + dt * 26 * k; const A = U.uAmbSky.value, S = U.uSunCol.value, c = { x: A.x * .8 + S.x * .10, y: A.y * .8 + S.y * .10, z: A.z * .8 + S.z * .10 }, r = () => Math.random() - .5; while (this.acc > 1) { this.acc--; const f = r() * 5, l = r() * S0.w, v = 1.6 + r() * 3; fx.emit(S0.x + S0.dx * f - S0.dz * l, S0.y, S0.z + S0.dz * f + S0.dx * l, S0.dx * v + r() * 2, 1.5 + Math.random() * 2.6, S0.dz * v + r() * 2, .35, c, 1, .16, 2.2 + Math.random() * 1.5, 2.2 + Math.random() * 1.6); } }
  /** Whether this frame draws the mirror picture: only near open water that is in view, and every second or third frame. Between two pictures the last one stays pinned to the world. */
  plan(camera, fast) {
    const p = camera.position; if (!this.rt || p.y < 0 || p.y > 46 || this.near(p) > 90) { this.uni.uReflOn.value = 0; this.age = 99; return false; } const f = camera.matrixWorld.elements, m = this.eye ||= { x: 0, z: 0, a: 0 }, a = Math.atan2(f[8], f[10]), jump = Math.hypot(p.x - m.x, p.z - m.z) > 3 || Math.abs(Math.sin(a - m.a)) > .25; if (++this.age < (fast ? 3 : 2) && !jump) return false; this.age = 0; m.x = p.x; m.z = p.z; m.a = a; return true;
  }
  /** Mirror pass. `hide` lists objects that are too small or too costly to matter in a reflection. */
  reflect(renderer, camera, hide) {
    const p = camera.position; this.uni.uReflOn.value = 1; const c = this.cam; c.projectionMatrix.copy(camera.projectionMatrix); c.far = camera.far;
    const d = camera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z).negate(); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.updateMatrixWorld();
    this.uni.uTexM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -.05, 0)).applyMatrix4(c.matrixWorldInverse); const P = this.plane, e = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(P.normal.x) + e[8]) / e[0], (Math.sign(P.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const k = 2 / (P.normal.x * q.x + P.normal.y * q.y + P.normal.z * q.z + P.constant * q.w); e[2] = P.normal.x * k; e[6] = P.normal.y * k; e[10] = P.normal.z * k + 1; e[14] = P.constant * k; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o && o.visible); hide.forEach(o => o && (o.visible = false)); this.group.visible = false; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const t = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, c); finished(renderer, this.rt); renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = au; this.group.visible = true; hide.forEach((o, i) => o && (o.visible = vis[i]));
  }
}
