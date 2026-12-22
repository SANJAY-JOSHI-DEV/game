// Pooled particles, rain and claim pulses.
import * as THREE from 'three';
import { U } from './shared.js';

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

/** Rain streaks in a box that wraps around the camera. */
export class Rain {
  constructor(scene, n = 2600) { const p = new Float32Array(n * 6), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set([...a, a[0], a[1] + 2, a[2]], i * 6); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.n = n; this.uC = { value: new THREE.Vector3() }; this.k = 0;
    this.m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { ...U, uC: this.uC }, transparent: true, depthWrite: false, vertexShader: 'uniform vec3 uC; uniform float uTime,uRain; varying float vA; void main(){ float t=step(1.5,position.y); vec3 q=vec3(position.x,position.y-t*2.,position.z); vec3 B=vec3(26.,16.,26.); vec3 w=q*B; w.y-=uTime*(13.+4.*q.x); w.xz+=uTime*vec2(1.2,.8); w=mod(w-uC,B)-B*.5+uC; w+=t*vec3(-.05,.55,-.03); vA=t; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'uniform vec3 uAmbSky; uniform float uRain; varying float vA; void main(){ gl_FragColor=vec4(uAmbSky*1.6,uRain*.30*vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 16; this.m.visible = false; scene.add(this.m); }
  update(cam, on, density) { this.m.visible = on && density > 0; this.uC.value.copy(cam); this.m.geometry.setDrawRange(0, 2 * Math.round(this.n * density)); }
}
/** Up to four soft rings that run over owned land when something is claimed or won. */
export class Pulses { constructor() { this.l = []; } add(x, z, R) { this.l.push({ x, z, r: 0, R }); if (this.l.length > 4) this.l.shift(); } update(dt) { this.l = this.l.filter(p => (p.r += dt * 14) < p.R); U.uWave.value.forEach((u, i) => { const p = this.l[i]; p ? u.set(p.x, p.z, p.r, 1 - p.r / p.R) : (u.w = 0); }); } }
/** Sparks and slow motes that rise from territory borders near the camera. Owners are read from the land itself. */
export class Border {
  constructor(sim) { this.sim = sim; this.l = []; this.t = 0; this.acc = 0; }
  scan(x, z, R) { const L = this.sim.land, o = this.l; o.length = 0; const x0 = Math.floor(x - R), z0 = Math.floor(z - R), n = R * 2 | 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = x0 + i, b = z0 + j, id = L.get(a, b); for (const [u, v] of [[1, 0], [0, 1]]) { const q = L.get(a + u, b + v); if (q !== id && Math.hypot(a - x, b - z) < R) o.push(a + u, b + v, v, u, id && q ? (Math.random() < .5 ? id : q) : id || q); } } }
  /** k = share of particles from the settings, glow(id) = colour of an owner. */
  update(dt, cam, dir, fx, k, glow) {
    this.t -= dt; const x = cam.x + dir.x * 11, z = cam.z + dir.z * 11; if (this.t <= 0) { this.t = .5; this.scan(x, z, 21); } const n = this.l.length / 5; if (!n || k <= 0) return; this.acc = Math.min(12, this.acc + dt * k * Math.min(110, n * 1.4)); const r = () => Math.random() - .5;
    while (this.acc > 1) { this.acc--; const q = (Math.random() * n | 0) * 5, t = Math.random(), a = this.l[q] + this.l[q + 2] * t + r() * .5, b = this.l[q + 1] + this.l[q + 3] * t + r() * .5, y = this.sim.g.raw(a, b), c = glow(this.l[q + 4]); if (!c) continue; if (Math.random() < .3) fx.emit(a, y + .1, b, r() * .25, .25 + Math.random() * .5, r() * .25, -.02, c, 1.6, 0, 1.6 + Math.random() * 1.4, .11 + Math.random() * .08); else fx.emit(a, y + .05, b, r() * .9, .9 + Math.random() * 1.7, r() * .9, 1.6, c, 5, 0, .5 + Math.random() * .7, .07 + Math.random() * .06); }
  }
}
