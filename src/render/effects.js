// Territory coverage texture with capture wave, energy trails and pooled particles.
import * as THREE from 'three';
import { U, GLSL, PLAYER } from './shared.js';
const N = 512, HALF = 256;

/** One channel per player, blurred so borders are smooth curves; cells appear as the wave passes. */
export class TerritoryView {
  constructor(sim) {
    this.sim = sim; this.show = Uint8Array.from(sim.t.owner); this.data = new Uint8Array(N * N * 4); this.tmp = new Uint8Array(N * N * 4); this.waves = []; this.acc = 0;
    const t = this.tex = new THREE.DataTexture(this.data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; U.uTerr.value = t; this.blur(0, 0, N - 1, N - 1);
  }
  capture(id, cells, x, z) {
    const cx = x + HALF, cz = z + HALF, l = cells.map(i => [Math.hypot((i % N) - cx, ((i / N) | 0) - cz), i]).sort((a, b) => a[0] - b[0]), R = l.length ? l[l.length - 1][0] : 0;
    this.waves.push({ id, l, k: 0, r: 0, v: Math.max(16, R / 1.1), R: R + 7, x, z });
  }
  update(dt) {
    if (!this.waves.length) return; let x0 = N, y0 = N, x1 = -1, y1 = -1; this.acc += dt; const paint = this.acc > .04;
    for (const w of this.waves) { w.r += w.v * dt; U.uWave.value[w.id - 1].set(w.x, w.z, w.r, 1 - Math.max(0, w.r - w.R + 7) / 7); }
    if (paint) {
      this.acc = 0; for (const w of this.waves) while (w.k < w.l.length && w.l[w.k][0] <= w.r) { const i = w.l[w.k++][1], x = i % N, y = (i / N) | 0; this.show[i] = this.sim.t.owner[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) this.blur(Math.max(0, x0 - 3), Math.max(0, y0 - 3), Math.min(N - 1, x1 + 3), Math.min(N - 1, y1 + 3));
    }
    this.waves = this.waves.filter(w => { if (w.r < w.R || w.k < w.l.length) return true; U.uWave.value[w.id - 1].w = 0; return false; });
  }
  blur(x0, y0, x1, y1) {                                                     // separable 5-tap binomial
    const s = this.show, t = this.tmp, d = this.data, K = [1, 4, 6, 4, 1], c = v => (v < 0 ? 0 : v > N - 1 ? N - 1 : v);
    for (let y = Math.max(0, y0 - 2); y <= Math.min(N - 1, y1 + 2); y++) for (let x = x0; x <= x1; x++) { const q = (y * N + x) * 4; let a = 0, b = 0, g = 0, h = 0; for (let k = -2; k <= 2; k++) { const o = s[y * N + c(x + k)], w = K[k + 2]; if (o === 1) a += w; else if (o === 2) b += w; else if (o === 3) g += w; else if (o === 4) h += w; } t[q] = a * 15; t[q + 1] = b * 15; t[q + 2] = g * 15; t[q + 3] = h * 15; }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = (y * N + x) * 4; for (let e = 0; e < 4; e++) { let v = 0; for (let k = -2; k <= 2; k++) v += t[(c(y + k) * N + x) * 4 + e] * K[k + 2]; d[q + e] = Math.min(255, v / 15); } }
    this.tex.needsUpdate = true;
  }
}

const MAX = 1500;
export class Trail {
  constructor(scene, player, at) {
    this.at = at; this.n = 0; this.pts = []; this.state = 0; this.uni = { ...U, uC: { value: player.glow }, uLen: { value: 0 }, uBreak: { value: 0 } };
    const g = this.g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(MAX * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage); this.a = new THREE.BufferAttribute(new Float32Array(MAX * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('a', this.a);
    const idx = []; for (let i = 0; i < MAX - 1; i++) { const q = i * 4, r = q + 4; idx.push(q, q + 1, r, r, q + 1, r + 1, q + 2, q + 3, r + 2, r + 2, q + 3, r + 3); } g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec3 a; varying vec3 vA; varying vec3 vW; void main(){ vA=a; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */`varying vec3 vA; varying vec3 vW; uniform vec3 uC; uniform float uLen,uBreak; ${GLSL}
      void main(){ float s=vA.x,v=vA.y; float n=texture2D(uNoise,vec2(s*.045-uTime*.55,v*.10+.3)).r,n2=texture2D(uNoise,vec2(s*.13-uTime*1.1,v*.2)).g; float al,gl;
        float head=smoothstep(uLen-2.5,uLen,s); float pulse=pow(.5+.5*sin(s*.9-uTime*8.),4.);
        if(vA.z<.5){ float d=abs(v*2.-1.); float w=.24+.13*n; float core=smoothstep(w,w-.13,d); float halo=pow(max(1.-d,0.),2.2); gl=core*(.95+.55*pulse+n2*.45)+halo*.30; al=core*.7; }
        else { float y=v; float h=.30+.62*n; gl=pow(max(1.-y/h,0.),1.6)*(.28+.32*n2+.22*pulse); al=0.; }
        float br=1.; if(uBreak>0.){ float c=texture2D(uNoise,vW.xz*.23+vW.y*.2).r; br=smoothstep(uBreak*1.25-.22,uBreak*1.25,c); gl=gl*br+(1.-br)*smoothstep(.12,0.,abs(c-uBreak*1.25+.1))*4.; al*=br; }
        vec3 col=mix(uC,vec3(1.),vA.z<.5?smoothstep(1.5,2.4,gl)*.16:0.)*gl*(1.+head*.6)*smoothstep(0.,1.2,s+.4); float f=exp(-distance(cameraPosition,vW)*.004); gl_FragColor=vec4(col*f*uGl*1.25,al*f);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; scene.add(this.mesh);
  }
  start() { this.n = 0; this.pts.length = 0; this.state = 1; this.uni.uBreak.value = 0; this.len = 0; }
  row(i, x, z, nx, nz, s) {
    const W = .27, h = (X, Z) => this.at(X, Z), P = this.p.array, A = this.a.array, q = i * 12, y = h(x, z); const lx = x - nx * W, lz = z - nz * W, rx = x + nx * W, rz = z + nz * W;
    P.set([lx, h(lx, lz) + .07, lz, rx, h(rx, rz) + .07, rz, x, y + .02, z, x, y + .72, z], q); A.set([s, 0, 0, s, 1, 0, s, 0, 1, s, 1, 1], q);
  }
  add(x, z) {
    if (this.state !== 1) return; const L = this.pts, l = L[L.length - 1]; if (!l) { L.push([x, z, 0]); this.n = 1; this.row(0, x, z, 1, 0, 0); return; }
    const dx = x - l[0], dz = z - l[1], d = Math.hypot(dx, dz); if (d < .02) return; const nx = dz / d, nz = -dx / d, i = L.length; this.row(i, x, z, nx, nz, l[2] + d); this.uni.uLen.value = l[2] + d;
    if (i === 1) this.row(0, l[0], l[1], nx, nz, 0); else { const p = L[i - 2], ax = x - p[0], az = z - p[1], b = Math.hypot(ax, az) || 1; this.row(i - 1, l[0], l[1], az / b, -ax / b, l[2]); }
    this.n = i + 1; if (d > .55 && i < MAX - 2) L.push([x, z, l[2] + d]); this.p.needsUpdate = this.a.needsUpdate = true; this.g.setDrawRange(0, (this.n - 1) * 12);
  }
  close() { this.state = 3; } break() { this.state = 2; }
  update(dt) { const b = this.uni.uBreak; if (this.state > 1) { b.value += dt * (this.state === 2 ? .85 : 1.6); if (b.value > 1) { this.state = 0; this.g.setDrawRange(0, 0); } } }
}

/** One pool, one draw call: sparks, dust, motes. Positions are integrated on the GPU from birth data. */
export class Particles {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; const g = new THREE.BufferGeometry(); const mk = k => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); this.p = mk(3); this.v = mk(4); this.c = mk(4); this.t = mk(3); g.setAttribute('position', this.p); g.setAttribute('v', this.v); g.setAttribute('c', this.c); g.setAttribute('t', this.t); this.t.array.fill(-99);
    this.uH = { value: 800 }; const m = new THREE.ShaderMaterial({ uniforms: { ...U, uH: this.uH }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 v,c; attribute vec3 t; uniform float uTime,uH,uGl; varying vec4 vC; void main(){ float a=(uTime-t.x)/t.y; if(a<0.||a>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;} float s=uTime-t.x; float dr=(1.-exp(-s*2.2))/2.2; vec3 p=position+v.xyz*dr+vec3(0.,-.5*v.w*s*s,0.); p.xz+=sin(vec2(s*3.+t.x*50.,s*2.6+t.x*31.))*.05; float f=smoothstep(0.,.08,a)*(1.-a)*(1.-a*.4); vC=vec4(c.rgb*f*(c.a>0.?1.:uGl),c.a*f); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize=min(90.,t.z*(c.a>0.?1.+a*2.5:1.)*uH/gl_Position.w); }',
      fragmentShader: 'varying vec4 vC; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; float k=vC.a>0.?smoothstep(1.,.1,d):exp(-d*d*5.)-.0067; if(k<=0.)discard; gl_FragColor=vec4(vC.rgb*k*(vC.a>0.?vC.a:1.),vC.a*k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.m = new THREE.Points(g, m); this.m.frustumCulled = false; this.m.renderOrder = 14; scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, grav, col, k, alpha, life, size) { const i = this.i = (this.i + 1) % this.n; this.p.setXYZ(i, x, y, z); this.v.setXYZW(i, vx, vy, vz, grav); this.c.setXYZW(i, col.x * k, col.y * k, col.z * k, alpha); this.t.setXYZ(i, U.uTime.value, life, size); this.dirty = true; }
  flush() { if (this.dirty) { for (const a of [this.p, this.v, this.c, this.t]) a.needsUpdate = true; this.dirty = false; } }
}
export { PLAYER };
