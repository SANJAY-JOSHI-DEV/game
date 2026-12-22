// Loose things that move by physics: footballs from the simulation, and short-lived rubble that only exists in the picture.
import * as THREE from 'three';
import { patch } from './shared.js';
import { BALL_R } from '../core/ball.js';
const lerp = (a, b, t) => a + (b - a) * t;
export class Balls {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.map = new Map(); this.geo = new THREE.SphereGeometry(BALL_R, 28, 20); const g = (1 + 5 ** .5) / 2, V = []; for (const a of [-1, 1]) for (const b of [-g, g]) V.push([0, a, b], [a, b, 0], [b, 0, a]); const n = Math.hypot(1, g), D = V.map(v => `vec3(${v.map(q => (q / n).toFixed(5)).join(',')})`).join(',');
    this.mat = patch(new THREE.MeshStandardMaterial({ roughness: .42 }), { key: 'ball', lamps: true, vertHead: 'varying vec3 vO;', vert: 'vO=normalize(position);', head: `varying vec3 vO; const vec3 BD[12]=vec3[12](${D});`, map: '{ float a=0.,b=0.; vec3 o=normalize(vO); for(int i=0;i<12;i++){ float d=dot(o,BD[i]); if(d>a){ b=a; a=d; } else if(d>b) b=d; } float black=smoothstep(.938,.944,a),seam=1.-smoothstep(.0,.012,abs(a-b)); diffuseColor.rgb=mix(vec3(.80,.79,.76),vec3(.018,.018,.02),black); diffuseColor.rgb*=mix(1.,.35,seam*(1.-black)); diffuseColor.rgb*=.82+.18*texture2D(uNoise,o.xy*.7+o.z).r; }' });
  }
  update(k, cam) {
    for (const [id, m] of this.map) if (!this.sim.balls.has(id)) { this.scene.remove(m); this.map.delete(id); }
    for (const b of this.sim.balls.values()) { const x = lerp(b.px, b.x, k), y = lerp(b.py, b.y, k), z = lerp(b.pz, b.z, k); let m = this.map.get(b.id); const far = Math.hypot(x - cam.x, z - cam.z) > 110; if (far) { if (m) m.visible = false; continue; } if (!m) { m = new THREE.Mesh(this.geo, this.mat); m.castShadow = m.receiveShadow = true; m.last = [x, z]; this.scene.add(m); this.map.set(b.id, m); } m.visible = true; const dx = x - m.last[0], dz = z - m.last[1], d = Math.hypot(dx, dz); if (d > 1e-4 && d < 3) m.quaternion.premultiply(Q.setFromAxisAngle(A.set(dz / d, 0, -dx / d), d / BALL_R)); m.last = [x, z]; m.position.set(x, y, z); }
  }
}
const Q = new THREE.Quaternion(), A = new THREE.Vector3(), P = new THREE.Vector3(), SC = new THREE.Vector3(), M4 = new THREE.Matrix4(), E = new THREE.Euler();
/** Tumbling chips and stones: gravity, bounce, friction, then they sink away. */
export class Rubble {
  constructor(scene, sim, n = 140) { this.sim = sim; this.n = n; this.i = 0; this.p = []; const g = new THREE.IcosahedronGeometry(1, 0); g.scale(1, .72, .85); this.m = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), { key: 'rubble' }), n); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); this.m.frustumCulled = false; this.m.castShadow = true; this.m.count = 0; scene.add(this.m); }
  add(x, y, z, vx, vy, vz, c, size, flat = 1) { const o = { x, y, z, vx, vy, vz, a: Math.random() * 6, b: Math.random() * 6, w: (Math.random() - .5) * 16, s: size, f: flat, t: 2.4 + Math.random() * 1.6, c: c.map(v => v * (.75 + Math.random() * .5)) }; if (this.p.length < this.n) this.p.push(o); else this.p[this.i = (this.i + 1) % this.n] = o; }
  burst(x, y, z, c, n, { spread = .5, up = 2.6, out = 1.8, size = .07, flat = 1 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(); this.add(x + Math.cos(a) * r * spread, y + (Math.random() - .5) * spread, z + Math.sin(a) * r * spread, Math.cos(a) * out * r, up * (.35 + Math.random()), Math.sin(a) * out * r, c, size * (.4 + Math.random()), flat); } }
  update(dt) {
    if (!this.p.length) { this.m.count = 0; return; } this.p = this.p.filter(o => (o.t -= dt) > 0); let i = 0; for (const o of this.p) { o.vy -= 14.5 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.w * dt; o.b += o.w * .7 * dt; const g = this.sim.floorAt(o.x, o.z, o.y + .5) + o.s * .5; if (o.y < g) { o.y = g; if (o.vy < -.8) { o.vy *= -.34; o.w *= .5; } else { o.vy = 0; o.w *= .7; } o.vx *= .62; o.vz *= .62; } const k = o.s * Math.min(1, o.t * 2.2); M4.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.a, o.b, 0)), SC.set(k, k * o.f, k * (2 - o.f))); this.m.setMatrixAt(i, M4); this.m.instanceColor.setXYZ(i++, ...o.c); } this.m.count = i; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
