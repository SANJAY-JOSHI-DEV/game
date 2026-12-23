// Shots you can see: a flash at the barrel, a streak in the air, dust where it lands. Few objects, all reused.
import * as THREE from 'three';
import { U } from '../../render/shared.js';
import { DROP } from '../../core/combat/data.js';
const V = new THREE.Vector3(), W = new THREE.Vector3(), C = new THREE.Vector3(), N = 14, rnd = () => Math.random() - .5;
function star() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); const g = x.createRadialGradient(0, 0, 0, 0, 0, 60); g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(.22, 'rgba(255,205,110,.95)'); g.addColorStop(.6, 'rgba(255,120,30,.28)'); g.addColorStop(1, 'rgba(255,90,10,0)'); x.fillStyle = g; for (let i = 0; i < 7; i++) { x.rotate(Math.PI * 2 / 7 + (i % 2) * .16); x.beginPath(); x.moveTo(-9, 0); x.lineTo(0, i % 2 ? -36 : -60); x.lineTo(9, 0); x.fill(); } x.beginPath(); x.arc(0, 0, 25, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export class Effects {
  constructor(ctx) {
    this.c = { ctx, sun: () => U.uSunCol.value.y }; const s = ctx.view.scene, m = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: true, ...o });
    this.flashes = Array.from({ length: 5 }, () => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map ||= star(), color: 0xffd2a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); e.visible = false; e.renderOrder = 15; s.add(e); return { e, t: 0 }; });
    const g = new THREE.CylinderGeometry(.011, .011, 1, 5, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, .5); this.lines = new THREE.InstancedMesh(g, m({ color: 0xffd9a0, opacity: .75 }), N); this.lines.frustumCulled = false; this.lines.renderOrder = 15; this.lines.count = 0; s.add(this.lines); this.shots = []; this.i = 0; this.o = new THREE.Object3D();
    // One lamp shared by all flashes would change the light setup of every material, so a flash lights the ground with a soft disc instead.
    const d = document.createElement('canvas'); d.width = d.height = 64; const x = d.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,190,110,.7)'); q.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(d); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-Math.PI / 2); this.pool = new THREE.Mesh(p, m({ map: t, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.pool.visible = false; this.pool.renderOrder = 4; s.add(this.pool);
  }
  /** An arrow in the air flies here exactly as the rules fly it; the rules say where it stopped. */
  arrow(e) {
    if (!this.shafts) { const g = new THREE.BoxGeometry(.018, .018, .62), f = new THREE.BoxGeometry(.07, .004, .14), m = new THREE.MeshLambertMaterial({ color: 0x8a6a42 }), w = new THREE.MeshLambertMaterial({ color: 0xe8e2d0 }); this.shafts = Array.from({ length: 24 }, () => { const o = new THREE.Group(), v = new THREE.Mesh(f, w); v.position.z = -.26; o.add(new THREE.Mesh(g, m), v); o.visible = false; this.c.ctx.view.scene.add(o); return { o, t: 9 }; }); this.ia = 0; }
    const s = this.shafts[this.ia++ % this.shafts.length]; Object.assign(s, { n: e.n, t: 0, fly: true, x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, a: 0 }); s.o.visible = true; s.o.position.set(e.x, e.y, e.z); s.o.lookAt(e.x + e.vx, e.y + e.vy, e.z + e.vz);
  }
  /** It stays stuck where it hit for a while; in a body it is gone. */
  arrowStop(e) { const s = this.shafts?.find(q => q.n === e.n && q.t < 4); if (!s) return; s.fly = false; s.t = 0; s.o.position.set(e.x, e.y, e.z); if (e.h === 2) s.o.visible = false; else if (e.h === 1) this.puff(e.x, e.y, e.z, 4, [.42, .37, .30], { a: .5 }); }
  near(p) { return p.distanceTo(this.c.ctx.view.camera.position); }
  light(k) { return .35 + this.c.sun() * .11 * k; }
  puff(x, y, z, n, rgb, o = {}) { const { view, set } = this.c.ctx, f = set.get('parts'); C.set(...rgb).multiplyScalar(this.light(1)); for (let i = 0; i < n * f; i++) view.fx.emit(x + rnd() * .1, y + rnd() * .1, z + rnd() * .1, (o.x || 0) + rnd() * (o.s ?? 1.6), (o.y ?? .9) + Math.random() * (o.s ?? 1.6) * .6, (o.z || 0) + rnd() * (o.s ?? 1.6), o.g ?? 1.2, C, 1, (o.a ?? .5) * .55, .3 + Math.random() * (o.l ?? .5), (o.r ?? .09) * (.6 + Math.random())); }
  spark(x, y, z, n) { const { view, set } = this.c.ctx; C.set(1, .62, .22); for (let i = 0; i < n * set.get('parts'); i++) view.fx.emit(x, y, z, rnd() * 7, Math.random() * 4, rnd() * 7, 9, C, 2.2, 0, .12 + Math.random() * .22, .018 + Math.random() * .02); }
  /** from = end of the barrel; e = the event of the shot. */
  shot(from, e, long) {
    const f = this.flashes[this.i++ % this.flashes.length], b = V.set(e.X, e.Y, e.Z), a = W.copy(from), d = a.distanceTo(b); f.t = this.near(a) < 1 ? 0 : .055; f.e.visible = f.t > 0; f.e.position.copy(a); f.e.scale.setScalar(long ? .46 : .36); f.e.material.rotation = Math.random() * 6.28; this.flashAt = [a.x, a.z, .07];
    if (d > 3 && this.near(a) > .9) { this.shots.push({ a: a.clone(), d: b.clone().sub(a).divideScalar(d), l: d, s: Math.min(d * .4, Math.random() * 3), n: Math.min(7, d * .5) }); if (this.shots.length > N) this.shots.shift(); }
    const dx = (e.x - e.X) / (d || 1), dy = (e.y - e.Y) / (d || 1), dz = (e.z - e.Z) / (d || 1); if (e.h === 1) { this.puff(e.X, e.Y, e.Z, 7, [.42, .37, .30], { x: dx * 1.4, y: .5 + dy, z: dz * 1.4, a: .6 }); this.spark(e.X, e.Y, e.Z, 2); } else if (e.h === 3) { this.spark(e.X, e.Y, e.Z, 9); this.puff(e.X, e.Y, e.Z, 2, [.3, .3, .3], { a: .35 }); }
  }
  /** Dust knocked out of the clothes; nothing red. */
  thump(x, y, z, a, k = 1) { this.puff(x, y + 1.25, z, 5 * k, [.33, .30, .26], { x: Math.sin(a) * 1.3, z: Math.cos(a) * 1.3, y: .25, s: 1.1, a: .34, l: .25, r: .05 }); }
  frame(dt) {
    for (const s of this.shafts || []) { if (!s.o.visible) continue; s.t += dt; if (s.fly) { for (s.a += dt; s.a >= 1 / 30; s.a -= 1 / 30) { s.vy -= DROP / 30; s.x += s.vx / 30; s.y += s.vy / 30; s.z += s.vz / 30; } const k = s.a, x = s.x + s.vx * k, y = s.y + s.vy * k, z = s.z + s.vz * k; s.o.position.set(x, y, z); s.o.lookAt(x + s.vx, y + s.vy, z + s.vz); if (s.t > 3 || y < this.c.ctx.at(x, z) - .1) s.fly = false; } else if (s.t > 12) s.o.visible = false; }
    for (const f of this.flashes) if (f.t > 0) { f.t -= dt; f.e.visible = f.t > 0; f.e.material.opacity = Math.min(1, f.t / .03); }
    const F = this.flashAt; if (F) { F[2] -= dt; const on = F[2] > 0 && this.c.ctx.view.sky.night > .15; this.pool.visible = on; if (on) { this.pool.position.set(F[0], this.c.ctx.at(F[0], F[1]) + .06, F[1]); this.pool.scale.setScalar(5.5); this.pool.material.opacity = F[2] / .07 * this.c.ctx.view.sky.night; } if (F[2] <= 0) this.flashAt = null; }
    let n = 0; const o = this.o; this.shots = this.shots.filter(s => (s.s += dt * 190) < s.l); for (const s of this.shots) { const l = Math.min(s.n, s.l - s.s); o.position.copy(s.a).addScaledVector(s.d, s.s); V.copy(o.position).add(s.d); const fr = this.c.ctx.view.camera.position, u = Math.min(l, Math.max(0, W.copy(fr).sub(o.position).dot(s.d))); if (W.copy(o.position).addScaledVector(s.d, u).distanceTo(fr) < 1.2) continue; o.lookAt(V); o.scale.set(1, 1, l); o.updateMatrix(); this.lines.setMatrixAt(n++, o.matrix); } this.lines.count = n; if (n) this.lines.instanceMatrix.needsUpdate = true;
  }
}
