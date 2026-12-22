// Third-person camera: free look, zoom, gentle follow, recentre, and collision with ground, walls, trees and rocks.
import * as THREE from 'three';
import { PIECES, segDist } from '../core/build.js';
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class CameraRig {
  constructor(camera, sim, set) { this.cam = camera; this.sim = sim; this.s = set; this.yaw = 0; this.pitch = .2; this.pivot = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.k = 1; this.idle = 9; this.shake = 0; this.dip = this.vdip = 0; this.aim = false; this.fov = 0; this.first = true; this.side = 0; this.v = new THREE.Vector3(); }
  look(dx, dy) { const S = this.s, k = .0052 * S.get('camSens'); this.yaw = wrap(this.yaw - dx * k * (S.get('invertX') ? -1 : 1)); this.pitch = clamp(this.pitch + dy * k * S.get('camSpeed') * (S.get('invertY') ? -1 : 1), -.42, 1.25); this.idle = 0; this.back = null; }
  /** Right stick: a turning speed instead of a distance. */
  turn(x, y, dt) { if (!x && !y) return; const S = this.s, k = S.get('stickLook') * dt; this.yaw = wrap(this.yaw - x * 2.9 * k * (S.get('invertX') ? -1 : 1)); this.pitch = clamp(this.pitch + y * 1.7 * k * S.get('camSpeed') / .8 * (S.get('invertY') ? -1 : 1), -.42, 1.25); this.idle = 0; this.back = null; }
  zoom(f) { this.s.set('dist', clamp(Math.round(this.s.get('dist') * f * 100) / 100, 2.4, 11)); }
  recentre(dir) { this.back = dir; }
  /** True when a camera-sized ball at this point would touch something solid. */
  hit(x, y, z) {
    const g = this.sim.g; if (y < Math.max(0, g.raw(x, z)) + .28) return true; if (g.onDeck(x, z)) { const d = g.at(x, z); if (y < d + .3 && y > d - 1.4) return true; }
    for (const [l, s] of this.sim.segs(x, z)) { const P = PIECES[s.kind]; if (!P || s.kind === 'fence' || s.kind === 'lamp') continue; if (segDist(x, z, l[0], l[1], l[2], l[3]) < l[4] + .28) { const top = g.raw(l[0], l[1]) + (P.h || 3) * (s.kind === 'house' ? (s.levels || 1) : 1) * (s.top || 1) + (s.kind === 'house' ? 2.4 : .5); if (y < top) return true; } }
    if (this.sim.blocks.size && this.sim.blocks.gap(x, z, y - .2, y + .2, .2) < 0) return true;
    for (const o of this.sim.near(x, z, .3)) { const d = Math.hypot(o.x - x, o.z - z), top = o.kind[0] === 'r' ? o.y + o.scale * .9 : o.y + 9; if (d < o.r + .22 && y < top) return true; } return false;
  }
  update(dt, x, y, z, speed, dir, focusY = 1.5) {
    const S = this.s, calm = S.get('calm'); this.idle += dt; const want = S.get('dist') * (this.cam.aspect < .8 ? 1.06 : 1);
    if (this.back !== null && this.back !== undefined) { const d = wrap(this.back - this.yaw); this.yaw = wrap(this.yaw + d * (1 - Math.exp(-dt * 9))); this.pitch = damp(this.pitch, .2, 7, dt); if (Math.abs(d) < .02) this.back = null; }
    else if (speed > .6 && this.idle > .7 && S.get('autoCam') === 'move') { const d = wrap(dir - this.yaw), side = Math.max(0, Math.cos(d) + .35) / 1.35; this.yaw = wrap(this.yaw + d * (1 - Math.exp(-dt * 2.6 * S.get('follow') * side * Math.min(1, (this.idle - .7) * 1.5) * Math.min(1, speed / 4)))); }
    const sm = S.get('camSmooth'), P = this.v.set(x, y + focusY + S.get('height') * .5 - this.dip, z); this.vdip += (-this.dip * 160 - this.vdip * 18) * Math.min(dt, .04); this.dip = clamp(this.dip + this.vdip * Math.min(dt, .04), -.1, .5); if (this.first || P.distanceTo(this.pivot) > 12) { this.pivot.copy(P); } const r = 30 - 22 * sm; this.pivot.x = damp(this.pivot.x, P.x, r, dt); this.pivot.z = damp(this.pivot.z, P.z, r, dt); this.pivot.y = damp(this.pivot.y, P.y, 11 - 5 * sm, dt);
    const cp = Math.cos(this.pitch), sx = Math.sin(this.yaw), cz = Math.cos(this.yaw), bx = -sx * cp, by = Math.sin(this.pitch), bz = -cz * cp, p = this.pivot, sh = (S.get('shoulder') + (this.aim ? .45 : 0)) * Math.min(1, want / 4) * (this.cam.aspect < .8 ? .7 : 1); let ox = p.x, oz = p.z; for (let i = 1; i <= 3; i++) { const q = sh * i / 3; if (this.hit(p.x - cz * q, p.y, p.z + sx * q)) break; ox = p.x - cz * q; oz = p.z + sx * q; }
    let free = want; for (let d = .5; d <= want + .01; d += .22) if (this.hit(ox + bx * d, p.y + by * d + S.get('height') * .5 * d / want, oz + bz * d)) { free = Math.max(.7, d - .3); break; } const t = free / want; this.k = this.first ? t : damp(this.k, t, t < this.k ? 22 : 3.2, dt); const d = want * this.k; this.pos.set(ox + bx * d, p.y + by * d + S.get('height') * .5 * this.k, oz + bz * d); const g = Math.max(0, this.sim.g.raw(this.pos.x, this.pos.z)) + .3; if (this.pos.y < g) this.pos.y = g;
    this.near = d; const c = this.cam; c.position.copy(this.pos); c.rotation.set(-this.pitch * .96, this.yaw + Math.PI, 0, 'YXZ'); const fv = damp(this.fov, calm ? 0 : clamp((speed - 4.2) / 2.2, 0, 1) * 5, 3.5, dt); if (Math.abs(fv - this.fov) > .002) { c.fov += fv - this.fov; this.fov = fv; c.updateProjectionMatrix(); } if (this.shake > 0) { if (!calm) { const t = performance.now() * .034, a = this.shake * this.shake; c.position.x += Math.sin(t) * .06 * a; c.position.y += Math.sin(t * 1.3 + 2) * .06 * a; c.rotation.z += Math.sin(t * .9) * .012 * a; } this.shake = Math.max(0, this.shake - dt * 2.4); } this.first = false; c.updateMatrixWorld();
  }
}
