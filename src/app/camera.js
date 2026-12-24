// Third-person camera. It looks after itself: swings in behind you when you move, steps back when you run or drive, looks where a reversing car
// goes, slides past walls before it touches them and never ends up inside anything. Your own drag always has priority for a moment.
import * as THREE from 'three';
import { PIECES, segDist } from '../core/build.js';
import { holdCover } from '../core/holds.js';
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const BALL = .28, REST = .2;
export class CameraRig {
  constructor(camera, sim, set) { this.cam = camera; this.sim = sim; this.s = set; this.yaw = 0; this.pitch = REST; this.pivot = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.k = 1; this.idle = 9; this.shake = 0; this.dip = this.vdip = 0; this.aim = false; this.fov = 0; this.first = true; this.v = new THREE.Vector3(); this.far = 1; this.sh = 0; this.turnV = 0; this.hold = 0; this.block = 0; this.slope = 0; this.driving = false; this.near = 4; }
  look(dx, dy) { const S = this.s, k = .0052 * S.get('camSens'); this.yaw = wrap(this.yaw - dx * k * (S.get('invertX') ? -1 : 1)); this.pitch = clamp(this.pitch + dy * k * S.get('camSpeed') * (S.get('invertY') ? -1 : 1), -.42, 1.25); this.idle = 0; this.back = null; this.turnV = 0; }
  /** Right stick: a turning speed instead of a distance. */
  turn(x, y, dt) { if (!x && !y) return; const S = this.s, k = S.get('stickLook') * dt; this.yaw = wrap(this.yaw - x * 2.9 * k * (S.get('invertX') ? -1 : 1)); this.pitch = clamp(this.pitch + y * 1.7 * k * S.get('camSpeed') / .8 * (S.get('invertY') ? -1 : 1), -.42, 1.25); this.idle = 0; this.back = null; this.turnV = 0; }
  zoom(f) { if (this.driving) { this.s.set('carDist', clamp(Math.round(this.s.get('carDist') * f * 100) / 100, 4.5, 14)); return; } this.s.set('dist', clamp(Math.round(this.s.get('dist') * f * 100) / 100, 2.4, 11)); }
  recentre(dir) { this.back = dir; }
  /** What a camera-sized ball at this point would touch: 0 nothing, 1 something solid, 2 a tree or pole that sight may pass. */
  touch(x, y, z, r = BALL) {
    const g = this.sim.g; if (g.holes.size && g.holes.near(x, z) ? g.holes.earth(x, y - r, z) : y < Math.max(this.under ? -99 : 0, g.raw(x, z)) + r) return 1; if (g.onDeck(x, z)) { const d = g.at(x, z); if (y < d + r && y > d - 1.4) return 1; }
    for (const [l, s] of this.sim.segs(x, z)) { if (s.hold && s.y1 - s.y0 > 1.3 && y > s.y0 - r && y < s.y1 + r && segDist(x, z, l[0], l[1], l[2], l[3]) < l[4] + r) return 1; const P = PIECES[s.kind]; if (!P || s.kind === 'fence' || s.kind === 'lamp') continue; if (segDist(x, z, l[0], l[1], l[2], l[3]) < l[4] + r) { const top = g.raw(l[0], l[1]) + (P.h || 3) * (s.kind === 'house' ? (s.levels || 1) : 1) * (s.top || 1) + (s.kind === 'house' ? 2.4 : .5); if (y < top) return 1; } }
    if (holdCover(x, y, z, r)) return 1; if (this.sim.blocks.size && this.sim.blocks.gap(x, z, y - .2, y + .2, r - .08) < 0) return 1;
    if (!this.driving && !this.leave) for (const c of this.sim.cars.values()) { if (Math.abs(c.x - x) > 3 || Math.abs(c.z - z) > 3 || y > c.y + 2 || y < c.y) continue; const s = Math.sin(c.dir), k = Math.cos(c.dir), dx = x - c.x, dz = z - c.z; if (Math.abs(dx * k - dz * s) < .95 + r && Math.abs(dx * s + dz * k) < 2.1 + r) return 1; }
    for (const o of this.sim.near(x, z, .3)) { const d = Math.hypot(o.x - x, o.z - z), rock = o.kind[0] === 'r', top = rock ? o.y + o.scale * .9 : o.y + 9; if (d < o.r + r - .06 && y < top) return rock ? 1 : 2; } return 0;
  }
  hit(x, y, z) { return this.touch(x, y, z) > 0; }
  /** Is this point among the leaves of a standing tree? Crowns start above head height and are widest half way up. */
  leaves(x, y, z) {
    for (const o of this.sim.near(x, z, 4.5)) { if (o.kind[0] === 'r') continue; const pine = o.kind[0] === 'p', k = o.scale || 1, h = (y - o.y) / k, from = pine ? 1.6 : 2.1, to = pine ? 9.5 : 8.6; if (h < from || h > to) continue; const R = (pine ? 2.4 * (1 - (h - from) / (to - from)) + .5 : 3.4 * Math.sin(Math.PI * (.14 + .82 * (h - from) / (to - from)))) * k; if (Math.hypot(o.x - x, o.z - z) < R) return true; }
    return false;
  }
  /** How much of the way to `d` metres is free of foliage between the eye and the head: 1 when clear. */
  clearOfLeaves(ox, oy, oz, yaw, pitch, d, lift) {
    const c = Math.cos(pitch), bx = -Math.sin(yaw) * c, by = Math.sin(pitch), bz = -Math.cos(yaw) * c, min = 1.5;
    for (let q = min; q <= d + .01; q += .45) if (this.leaves(ox + bx * q, oy + by * q + lift * q / d, oz + bz * q)) return Math.max(min, q - .6) / d;
    return 1;
  }
  /** Free way from the pivot backwards at this angle, up to `want` metres. Thin trunks count only when the camera would stand in one. */
  way(ox, oy, oz, yaw, pitch, want, lift, step = .22) {
    const c = Math.cos(pitch), bx = -Math.sin(yaw) * c, by = Math.sin(pitch), bz = -Math.cos(yaw) * c; let thin = 0; for (let d = .5; d <= want + .01; d += step) { const t = this.touch(ox + bx * d, oy + by * d + lift * d / want, oz + bz * d); if (t === 1) return [Math.max(.7, d - .3), 1]; if (t === 2) thin ||= d; else if (thin && d - thin > .9 && d < want - .5) { /* passed it */ } }
    if (!thin) return [want, 0]; const e = this.touch(ox + bx * want, oy + by * want + lift, oz + bz * want); return e === 2 ? [Math.max(.7, thin - .3), 2] : [Math.max(.7, thin - .3), 3];
  }
  /** m: { x, y, z, speed, dir, focus = eye height, low, sprint, car: { v, s, steer } or null } */
  update(dt, m) {
    const S = this.s, calm = S.get('calm'), car = m.car || null, auto = S.get('autoCam') === 'move', tall = this.cam.aspect < .8, C = this.cam; this.idle += dt; this.leave = Math.max(0, (this.leave || 0) - dt); if (!!car !== this.driving) { this.driving = !!car; this.leave = car ? 0 : 1.1 /* s: getting out starts inside the car, which must not push the camera into the person */; this.hold = 0; this.idle = Math.max(this.idle, 1); if (car) this.back = m.dir; }
    this.under = !!m.under; // the eye follows a diver below the surface
    // How far away: a step back for running, a bigger one for the car, growing with speed; closer when crouching.
    const v = car ? Math.abs(car.v) : m.speed, base = S.get('dist'), far = car ? (S.get('carDist') + (calm ? 0 : Math.min(1.9, v * .075))) / base : 1 + (calm ? 0 : .07 * smooth(2.2, 4.2, v) + .11 * smooth(4.6, 6.4, v)) - (m.low ? .12 : 0); this.far = this.first ? far : damp(this.far, far, car ? 2.4 : 2.0, dt); const want = base * this.far * (tall ? 1.06 : 1);
    // Which way: behind the walk, behind the car, or over the shoulder of a reversing driver.
    if (this.back !== null && this.back !== undefined) { const d = wrap(this.back - this.yaw); this.yaw = wrap(this.yaw + d * (1 - Math.exp(-dt * 9))); this.pitch = damp(this.pitch, REST, 7, dt); if (Math.abs(d) < .02 && Math.abs(this.pitch - REST) < .01) this.back = null; }
    else if (auto) {
      const wait = car ? .9 : .7, on = clamp((this.idle - wait) * 1.5, 0, 1), f = S.get('follow') * 2; let to = 0, pull = 0;
      if (car) { this.rev = car.v < -2.2 ? 1 : car.v > .6 ? 0 : this.rev || 0; const slip = clamp(Math.atan2(car.s, Math.max(3, v)), -.5, .5); to = m.dir + (this.rev ? Math.PI : slip * .8 + (calm ? 0 : car.steer * .16 * Math.min(1, v / 8))); pull = v > .5 ? 1.5 + 1.9 * Math.min(1, v / 14) : 0; }
      else if (m.speed > .6) { const d = wrap(m.dir - this.yaw), side = Math.max(0, Math.cos(d) + .35) / 1.35; to = m.dir; pull = (1.3 + .9 * smooth(3, 6, m.speed)) * side * Math.min(1, m.speed / 4); }
      const d = wrap(to - this.yaw), goal = pull * f * on * d; this.turnV = damp(this.turnV, clamp(goal, -3.2, 3.2), 10, dt); this.yaw = wrap(this.yaw + this.turnV * dt);
      if (pull && this.idle > wait + .6) { const g = this.sim.g, a = m.dir, L = car ? 5 : 3, up = car ? 0 : Math.atan2(g.at(m.x + Math.sin(a) * L, m.z + Math.cos(a) * L) - g.at(m.x, m.z), L); this.slope = damp(this.slope, clamp(up, -.35, .4), 1.6, dt); this.pitch = damp(this.pitch, (car ? .21 : REST) - this.slope * .55, .9 * f * on * Math.min(1, v / 4), dt); }
    }
    const sm = S.get('camSmooth'), hi = car ? S.get('carHeight') : S.get('height') * .5, P = this.v.set(m.x, m.y + (car ? 1.62 : m.focus ?? 1.5) + hi - this.dip, m.z); this.vdip += (-this.dip * 160 - this.vdip * 18) * Math.min(dt, .04); this.dip = clamp(this.dip + this.vdip * Math.min(dt, .04), -.1, .5); if (this.first || P.distanceTo(this.pivot) > 12) this.pivot.copy(P);
    const r = car ? 60 : 30 - 22 * sm; this.pivot.x = damp(this.pivot.x, P.x, r, dt); this.pivot.z = damp(this.pivot.z, P.z, r, dt); this.pivot.y = damp(this.pivot.y, P.y, car ? 9 : 11 - 5 * sm, dt); const p = this.pivot;
    // Feelers to both sides: turn away from a corner before it blocks the view, unless the player is looking around.
    if (this.idle > .35 && auto && v > .5) { const w = .42, [c] = this.way(p.x, p.y, p.z, this.yaw, this.pitch, want, hi, .4), [a] = this.way(p.x, p.y, p.z, this.yaw + w, this.pitch, want, hi, .4), [b] = this.way(p.x, p.y, p.z, this.yaw - w, this.pitch, want, hi, .4); if (c < want - .2 || a < want - .2 || b < want - .2) this.yaw = wrap(this.yaw + clamp((a - b) / want, -1, 1) * dt * (c < want - .2 ? 1.1 : .5)); }
    const sx = Math.sin(this.yaw), cz = Math.cos(this.yaw), full = car ? 0 : (S.get('shoulder') + (this.aim ? .45 : 0)) * Math.min(1, want / 4) * (tall ? .7 : 1); this.sh = this.first ? full : damp(this.sh, full, 6, dt); let ox = p.x, oz = p.z; for (let i = 1; i <= 3; i++) { const q = this.sh * i / 3; if (this.hit(p.x - cz * q, p.y, p.z + sx * q)) break; ox = p.x - cz * q; oz = p.z + sx * q; }
    // In fast, out slowly and only after the way has been free for a moment; a trunk that just flits by is ignored.
    let [free, why] = this.way(ox, p.y, oz, this.yaw, this.pitch, want, hi); if (why === 3) { this.block += dt; if (this.block < .45 || v > 3) free = want; } else this.block = 0; const t = free / want; this.hold = t < this.k - .01 ? .28 : Math.max(0, this.hold - dt); this.k = this.first ? t : t < this.k ? damp(this.k, t, why === 1 ? 26 : 14, dt) : this.hold > 0 ? this.k : damp(this.k, t, 3, dt); if (why === 1 && this.k > t + .12) this.k = t + .12;
    // Leaves hide everything when the eye is in a crown: come closer than the first of them, gently in and out.
    const open = car ? 1 : this.clearOfLeaves(ox, p.y, oz, this.yaw, this.pitch, want * this.k, hi * this.k); this.near0 = this.first ? open : damp(this.near0 ?? 1, open, open < (this.near0 ?? 1) ? 12 : 2.5, dt);
    const place = () => { const c = Math.cos(this.pitch), d = want * this.k * this.near0; const n = this.near0, mx = p.x + (ox - p.x) * n, mz = p.z + (oz - p.z) * n; this.pos.set(mx - sx * c * d, p.y + Math.sin(this.pitch) * d + hi * this.k * n, mz - cz * c * d); return d; }; let d = place(); for (let i = 0; i < 8 && this.touch(this.pos.x, this.pos.y, this.pos.z, .22) && this.k * want > .75; i++) { this.k *= .86; d = place(); }
    if (!this.sim.g.holes.near(this.pos.x, this.pos.z)) { const g = Math.max(this.under ? -99 : 0, this.sim.g.raw(this.pos.x, this.pos.z)) + .3; if (this.pos.y < g) this.pos.y = g; if (this.under && this.pos.y > -.32) this.pos.y = Math.max(-.32, g - .1); } this.near = d; C.position.copy(this.pos); C.rotation.set(-this.pitch * .96, this.yaw + Math.PI, 0, 'YXZ');
    const fv = damp(this.fov, calm ? 0 : car ? 9 * smooth(6, 30, v) : clamp((v - 4.2) / 2.2, 0, 1) * 5, 3.5, dt); if (Math.abs(fv - this.fov) > .002) { C.fov += fv - this.fov; this.fov = fv; C.updateProjectionMatrix(); }
    if (this.shake > 0) { if (!calm) { const t = performance.now() * .034, a = this.shake * this.shake * S.get('shake'); C.position.x += Math.sin(t) * .06 * a; C.position.y += Math.sin(t * 1.3 + 2) * .06 * a; C.rotation.z += Math.sin(t * .9) * .012 * a; } this.shake = Math.max(0, this.shake - dt * 2.4); } C.updateMatrixWorld(); this.first = false;
  }
}
