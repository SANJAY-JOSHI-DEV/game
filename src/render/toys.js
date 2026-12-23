// Loose things that move by physics: footballs from the simulation, and short-lived rubble that only exists in the picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from './shared.js';
import { BALL_R } from '../core/ball.js';
import { ITEMS } from '../core/craft/items.js';
import { L } from '../play/craft/textures.js';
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
/** Sticks and stones lying about: drawn near the camera only, gone once somebody has picked them up. */
export class Loose {
  constructor(scene, sim, rock, n = 90) {
    this.sim = sim; this.n = n; this.at = [1e9, 0]; this.seen = -1; const cyl = (r0, r1, l, x, y, z, rz, ry) => { const g = new THREE.CylinderGeometry(r1, r0, l, 5, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / l + .5; p.setX(i, p.getX(i) + Math.sin(y * 5.1 + l * 9) * .018 * l); } g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
    const stick = mergeGeometries([cyl(.026, .017, .95, 0, .03, 0, 1.52, 0), cyl(.015, .007, .38, .24, .065, .10, 1.36, -.62), cyl(.012, .006, .26, -.12, .055, -.08, 1.40, .75)]); stick.computeVertexNormals(); const stone = new THREE.IcosahedronGeometry(.13, 2), p = stone.attributes.position; for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); const k = 1 + .16 * Math.sin(P.x * 31 + 1) * Math.cos(P.z * 27) + .10 * Math.sin(P.y * 45 + P.x * 20); p.setXYZ(i, P.x * k * 1.2, P.y * k * .72 + .05, P.z * k); } stone.computeVertexNormals();
    const tint = "{ float n=texture2D(uNoise,vO.xz*3.1+vO.y*2.).r,m=texture2D(uNoise,vO.zy*9.+.3).r; diffuseColor.rgb*=.62+.75*n*m*1.7; }", mk = (c, key) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: .92 }), { key, lamps: true, vertHead: 'varying vec3 vO;', vert: 'vO=position;', head: 'varying vec3 vO;', map: tint }); this.m = { stick: new THREE.InstancedMesh(stick, mk(0x7a5a3c, 'loose'), n), stone: new THREE.InstancedMesh(stone, mk(0x96918a, 'loose'), n) }; for (const m of Object.values(this.m)) { m.count = 0; m.frustumCulled = false; m.receiveShadow = true; /* pebbles and twigs are too small for a shadow worth a draw */ scene.add(m); }
  }
  update(cam) {
    const S = this.sim; if (Math.hypot(cam.x - this.at[0], cam.z - this.at[1]) < 5 && this.seen === S.gone.size + S.g.version * 1e5 && !this.dirty) return; this.at = [cam.x, cam.z]; this.seen = S.gone.size + S.g.version * 1e5; this.dirty = false; const R = 34, c = { stick: 0, stone: 0 };
    for (let i = Math.floor((cam.x - R) / 64); i <= Math.floor((cam.x + R) / 64); i++) for (let j = Math.floor((cam.z - R) / 64); j <= Math.floor((cam.z + R) / 64); j++) for (const o of S.g.loose(i, j)) { if (Math.hypot(o.x - cam.x, o.z - cam.z) > R || S.gone.has(o.id) || c[o.kind] >= this.n) continue; const y = S.g.raw(o.x, o.z), sx = S.g.raw(o.x + .3, o.z) - S.g.raw(o.x - .3, o.z), sz = S.g.raw(o.x, o.z + .3) - S.g.raw(o.x, o.z - .3); Q.setFromUnitVectors(A.set(0, 1, 0), P.set(-sx / .6, 1, -sz / .6).normalize()).multiply(Q2.setFromAxisAngle(A, o.yaw)); this.m[o.kind].setMatrixAt(c[o.kind]++, M4.compose(P.set(o.x, y + .03, o.z), Q, SC.setScalar(o.s))); }
    for (const k in c) { this.m[k].count = c[k]; this.m[k].instanceMatrix.needsUpdate = true; }
  }
}
const Q2 = new THREE.Quaternion(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), P = new THREE.Vector3(), SC = new THREE.Vector3(), M4 = new THREE.Matrix4(), E = new THREE.Euler();
/** Tumbling chips and stones: gravity, bounce, friction, then they sink away. */
export class Rubble {
  constructor(scene, sim, n = 140) { this.sim = sim; this.n = n; this.i = 0; this.p = []; const g = new THREE.IcosahedronGeometry(1, 0); g.scale(1, .72, .85); this.m = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), { key: 'rubble' }), n); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); this.m.frustumCulled = false; this.m.castShadow = true; this.m.count = 0; scene.add(this.m); }
  add(x, y, z, vx, vy, vz, c, size, flat = 1) { const o = { x, y, z, vx, vy, vz, a: Math.random() * 6, b: Math.random() * 6, w: (Math.random() - .5) * 16, s: size, f: flat, t: 2.4 + Math.random() * 1.6, c: c.map(v => v * (.75 + Math.random() * .5)) }; if (this.p.length < this.n) this.p.push(o); else this.p[this.i = (this.i + 1) % this.n] = o; }
  burst(x, y, z, c, n, { spread = .5, up = 2.6, out = 1.8, size = .07, flat = 1 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(); this.add(x + Math.cos(a) * r * spread, y + (Math.random() - .5) * spread, z + Math.sin(a) * r * spread, Math.cos(a) * out * r, up * (.35 + Math.random()), Math.sin(a) * out * r, c, size * (.4 + Math.random()), flat); } }
  update(dt) {
    if (!this.p.length) { this.m.count = 0; return; } this.p = this.p.filter(o => (o.t -= dt) > 0); let i = 0; for (const o of this.p) { o.vy -= 14.5 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.w * dt; o.b += o.w * .7 * dt; const g = this.sim.floorAt(o.x, o.z, o.y + .5) + o.s * .5; if (o.y < g) { o.y = g; if (o.vy < -.8) { o.vy *= -.34; o.w *= .5; } else { o.vy = 0; o.w *= .7; } o.vx *= .62; o.vz *= .62; } const k = o.s * Math.min(1, o.t * 2.2); M4.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.a, o.b, 0)), SC.set(k, k * o.f, k * (2 - o.f))); this.m.setMatrixAt(i, M4); this.m.instanceColor.setXYZ(i++, ...o.c); } this.m.count = i; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}

/** How a dropped item looks: texture layer and half sizes. */
function lump(k) {
  if (k === 'backpack') return [L.planks, .2, .24, .14];
  if (k === 'stick') return [L.planks, .03, .24, .03]; if (ITEMS[k].tool) return [L[ITEMS[k].tier === 1 ? 'planks' : ITEMS[k].tier === 2 ? 'cobble' : 'iron_block'], .05, .24, .05]; if (k === 'iron') return [L.iron_block, .14, .06, .09]; if (k === 'gold') return [L.gold_block, .14, .06, .09];
  const ore = { coal: 'coal_ore', raw_iron: 'iron_ore', raw_gold: 'gold_ore' }[k]; if (ore) return [L[ore], .1, .1, .1]; const p = ITEMS[k].place;
  return [L[p] ?? L[{ log: 'bark', log_pine: 'bark_pine', grass: 'grass_side', door: 'door_low', chest: 'chest_front', furnace: 'furnace_front', brick: 'brick' }[p] || (p[0] === 'c' ? 'cobble' : 'planks')], .14, .14, .14];
}
/** Things lying about after digging and chopping: small turning pieces, all in one mesh. */
export class Drops {
  constructor(scene, sim, material, Buf) { this.sim = sim; this.Buf = Buf; this.m = new THREE.Mesh(new THREE.BufferGeometry(), material); this.m.frustumCulled = false; this.m.castShadow = true; this.m.visible = false; scene.add(this.m); this.seen = new Map(); this.flying = []; }
  /** A picked-up piece jumps into the hands instead of just vanishing. */
  fly(id, to) { const d = this.seen.get(id); if (d) { this.seen.delete(id); this.flying.push({ ...d, to, at: performance.now(), from: [d.x, d.y, d.z] }); } }
  update(cam) {
    const now = performance.now(); this.flying = this.flying.filter(q => { const k = (now - q.at) / 200; if (k >= 1) return false; q.x = q.from[0] + (q.to.x - q.from[0]) * k; q.z = q.from[2] + (q.to.z - q.from[2]) * k; q.y = q.from[1] + (q.to.y + .9 - q.from[1]) * k + Math.sin(k * 3.14) * .5; return true; });
    const list = [...(this.sim.sys.craft.drops.values())].filter(d => Math.hypot(d.x - cam.x, d.z - cam.z) < 45).concat(this.flying); for (const d of this.sim.sys.craft.drops.values()) this.seen.set(d.id, d); if (this.seen.size > 600) this.seen.clear(); this.m.visible = !!list.length; if (!list.length) return;
    const B = new this.Buf(), t = performance.now() / 1000;
    for (const d of list) {
      const [layer, hx, hy, hz] = lump(d.k), y = d.y + hy + .1 + Math.sin(t * 2.4 + d.id) * .06, a = t * 1.3 + d.id, c = Math.cos(a), s = Math.sin(a), copies = d.n > 16 ? 3 : d.n > 1 ? 2 : 1;
      for (let k = 0; k < copies; k++) { const from = B.p.length / 3; for (let f = 0; f < 6; f++) B.face(0, 0, 0, f, [-hx, -hy, -hz, hx, hy, hz], layer, hx * 2, null); for (let i = from * 3; i < B.p.length; i += 3) { const px = B.p[i] + k * .09, pz = B.p[i + 2] + k * .07, nx = B.n[i], nz = B.n[i + 2]; B.p[i] = d.x + px * c + pz * s; B.p[i + 1] += y + k * .07; B.p[i + 2] = d.z - px * s + pz * c; B.n[i] = nx * c + nz * s; B.n[i + 2] = -nx * s + nz * c; } }
    }
    this.m.geometry.dispose(); this.m.geometry = B.geometry();
  }
}
