// City people: walkers, officers and raiders. They sleep when nobody is near, so an empty world costs nothing.
import { PLACES, inWorld } from '../world.js';
import { FOLK, ROLE, ST, WEAPONS, clamp, wrap, roleOf } from './data.js';
import { roads, spots, sees } from './space.js';
const STEP = 1 / 30, NEAR = 22, FAR = 78, SLEEP = 112, [WALK, IDLE, FLEE, DOWN, FIGHT, HANDS] = ST.map((_, i) => i);
export class Folk {
  constructor(city) {
    this.c = city; this.sim = city.sim; this.up = []; this.all = []; const n = FOLK.walker + FOLK.officer + FOLK.raider;
    for (let i = 1; i <= n; i++) { const role = roleOf(i); this.all.push({ id: 'n' + i, i, role, max: ROLE[role].hp, hp: 0, on: false, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, dir: 0, pdir: 0, v: 0, w: 0, want: 0, aim: 0, st: 0, t: 0, side: i % 2 ? 1 : -1, arm: null }); }
  }
  get(id) { return typeof id === 'string' && id[0] === 'n' ? this.all[id.slice(1) - 1] : undefined; }
  free(role) { return this.all.find(n => n.role === role && !n.on); }
  wake(n, x, z, dir = 0, o = {}) { const y = this.sim.floorAt(x, z); Object.assign(n, { on: true, x, y, z, px: x, py: y, pz: z, dir, pdir: dir, aim: dir, v: 0, want: 0, yaw: 0, st: WALK, t: 0, hp: n.max, tgt: null, way: null, place: null, turn: null, path: null, stuck: 0, kx: 0, kz: 0, cool: 0, hurt: -9, arm: null, miss: 0, job: 0, low: false, tx: x, tz: z, car: null, look: 0, seenT: 0, ...o }); this.up.push(n); return n; }
  sleep(n) { n.on = false; const i = this.up.indexOf(n); if (i >= 0) this.up.splice(i, 1); }
  /** Where a person may stand. */
  can(n, x, z) { const S = this.sim; return inWorld(x, z) && S.dry(x, z) && S.clearance(x, z) > -.05 && S.carGap(x, z, n) > .02; }
  /** Metres to the closest player who is here. */
  close(x, z) { let d = 1e9; for (const r of this.c.here) d = Math.min(d, Math.hypot(r.x - x, r.z - z)); return d; }
  hidden(x, z, d0 = 34) { for (const r of this.c.here) { const d = Math.hypot(r.x - x, r.z - z); if (d < d0) return false; if (d < 70 && Math.abs(wrap(Math.atan2(x - r.x, z - r.z) - r.dir)) < .9 && sees(this.sim, r, { x, y: this.sim.g.at(x, z), z })) return false; } return true; }
  fill() {
    const H = this.c.here; for (const n of [...this.up]) { const d = this.close(n.x, n.z); if (d > SLEEP || n.role === 'raider' && !n.job && (n.st === DOWN || d > 60)) this.sleep(n); } if (!H.length) return;
    for (let k = 0; k < 2; k++) { const n = this.free('walker'); if (!n) return; const r = H[Math.floor(this.c.rnd() * H.length)], first = this.c.calm < 4; let at = null;
      const P = PLACES.find(p => p.common && Math.hypot(p.x - r.x, p.z - r.z) < p.common + 60); if (P && this.c.rnd() < .7) for (let i = 0; i < 6 && !at; i++) { const a = this.c.rnd() * 6.283, d = 4 + this.c.rnd() * (P.r - 6), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (this.close(x, z) > (first ? 8 : NEAR) && this.can(n, x, z) && (first || this.hidden(x, z, 24))) at = { x, z, place: P }; }
      if (!at) { const l = spots(roads(this.sim), r.x, r.z, first ? 12 : NEAR + 12, FAR + 18); for (let i = 0; i < 5 && !at && l.length; i++) { const p = l[Math.floor(this.c.rnd() * l.length)], s = this.c.rnd() < .5 ? 1 : -1, x = p.x + p.dz * s * 3.5, z = p.z - p.dx * s * 3.5; if (this.can(n, x, z) && (first || this.hidden(x, z))) at = { x, z, way: p.w, side: s, go: this.c.rnd() < .5 ? 1 : -1 }; } }
      if (at) { const { x, z, ...o } = at; this.wake(n, x, z, this.c.rnd() * 6.28, o); this.next(n); } }
  }
  /** The next point of a stroll: along the verge of a road, or about a village square. */
  next(n) {
    const R = () => this.c.rnd(); n.t = 14; if (n.place) { for (let i = 0; i < 5; i++) { const a = R() * 6.283, d = 3 + R() * (n.place.r - 6), x = n.place.x + Math.cos(a) * d, z = n.place.z + Math.sin(a) * d; if (this.can(n, x, z)) { n.tx = x; n.tz = z; return; } } return; }
    if (n.way) { const P = n.way.p; for (let i = 0; i < 4; i++) { let k = n.wi ?? 0; if (n.wi === undefined || n.wayOf !== n.way) { let b = 1e9; P.forEach((p, j) => { const d = Math.hypot(p.x - n.x, p.z - n.z); if (d < b) { b = d; k = j; } }); n.wayOf = n.way; } k += n.go * 4; if (k < 1 || k > P.length - 2) { n.go *= -1; continue; } n.wi = k; const p = P[k], x = p.x + p.dz * n.side * 3.5, z = p.z - p.dx * n.side * 3.5; if (this.can(n, x, z)) { n.tx = x; n.tz = z; return; } if (R() < .4) n.side *= -1; } }
  }
  /** A shot or a scream: people run, a few freeze with their hands up. */
  bang(by, x, z, R = 38) { for (const n of this.up) if (n.role === 'walker' && n !== by && n.st !== DOWN) { const d = Math.hypot(n.x - x, n.z - z); if (d < R) { if (d < 9 && n.st !== FLEE && n.st !== HANDS && this.c.rnd() < .35) { n.st = HANDS; n.t = 2 + this.c.rnd() * 2; n.want = 0; n.from = { x, z }; } else if (n.st !== HANDS) this.run(n, x, z); } } }
  run(n, x, z) { n.st = FLEE; n.t = 6 + this.c.rnd() * 5; n.from = { x, z }; n.want = ROLE[n.role].run; n.aim = Math.atan2(n.x - x, n.z - z) + (this.c.rnd() - .5) * .8; }
  struck(n, by, out) { if (out) { n.st = DOWN; n.t = 9 + this.c.rnd() * 4; n.v = n.want = 0; n.hp = 0; return; } if (n.role === 'walker') { if (by) this.run(n, by.x, by.z); } else if (by && !by.role) { n.tgt = by.id; if (n.st !== FIGHT) n.st = FIGHT; } }
  /** Runs at someone and fights: guns keep their distance and need a clear view, the rest closes in. Returns the distance. */
  hunt(n, v, { gun = null, reach = 24, w = 'fists', every = 1, soft = false } = {}) {
    const S = this.sim, t = S.time, dx = v.x - n.x, dz = v.z - n.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), R = ROLE[n.role]; n.st = FIGHT; n.arm = gun || (w === 'fists' ? 'fists' : w); if (t > n.seenT) { n.seenT = t + .4; n.clear = d < 60 && sees(S, n, v); if (n.clear) n.saw = t; }
    if (gun && n.clear && d < reach) { n.want = d < 5 ? -1.2 : 0; n.face = a; n.aim = a; if (Math.abs(wrap(a - n.dir)) < .25 && t > n.cool) { const W = WEAPONS[gun]; n.shots = (n.shots || 0) + 1; n.cool = t + (n.shots % 4 ? W.gap * 2.2 : 1.5 + this.c.rnd()) * every; n.miss = .05 + Math.min(.07, d * .0022) + Math.min(.05, (v.speed || 0) * .009); this.c.fight.shoot(n, gun, a, 0, v.id); } return d; }
    n.face = null; const K = WEAPONS[w]; if (d < K.range - .25) { n.want = 0; n.face = a; if (!soft && t > n.cool && Math.abs(wrap(a - n.dir)) < .6) { n.cool = t + K.gap * (1.7 + this.c.rnd()) * every; n.combo = ((n.combo || 0) + 1) % 3; this.c.fight.swings.push({ t: t + K.hit + .1, r: n, a, K: { ...K, dmg: K.dmg * .7 }, w }); this.c.emit({ type: 'swing', id: n.id, k: w === 'bat' ? 3 : n.combo % 2, x: n.x, z: n.z }); } }
    else { n.want = d > 3 ? R.run : R.run * .7; this.way(n, v.x, v.z, d, a); } return d;
  }
  /** Straight at the goal; when that does not get anywhere, a path round the obstacle. */
  way(n, x, z, d, a = Math.atan2(x - n.x, z - n.z)) {
    n.beat = (n.beat || 0) + 1; if (n.beat % 30 === 0) { const m = Math.hypot(n.x - (n.ox ?? 1e9), n.z - n.oz); n.ox = n.x; n.oz = n.z; n.stuck = m < 1.2 ? n.stuck + 1 : 0; const S = this.sim, N = S.nav; if (n.stuck > 1 && !n.path && N && S.navTick !== S.tick) { S.navTick = S.tick; n.path = N.find({ x: n.x, z: n.z, id: 0 }, x, z, 700); n.pathT = S.time + 8; } }
    if (n.path) { while (n.path.length && Math.hypot(n.path[0][0] - n.x, n.path[0][1] - n.z) < 2.2) n.path.shift(); if (!n.path.length || d < 5 || this.sim.time > n.pathT) n.path = null; else { n.aim = Math.atan2(n.path[0][0] - n.x, n.path[0][1] - n.z); return; } } n.aim = a;
  }
  step() {
    const S = this.sim; for (const n of this.up) {
      n.px = n.x; n.py = n.y; n.pz = n.z; n.pdir = n.dir; if (n.t > 0) n.t -= STEP; if (n.kx || n.kz) this.c.fight.shoved(n);
      if (n.st === DOWN) { if (n.t <= 0) { if (n.role === 'walker') { n.hp = n.max; this.run(n, n.x + Math.sin(n.dir), n.z + Math.cos(n.dir)); } else this.sleepy = true; } continue; }
      if ((S.tick + n.i) % 6 === 0) this.think(n); this.move(n);
    } if (this.sleepy) { this.sleepy = false; for (const n of [...this.up]) if (n.st === DOWN && n.t <= 0) this.sleep(n); }
  }
  think(n) {
    if (n.role === 'officer') { this.c.law.officer(n); return; } if (n.role === 'raider') { this.c.jobs.raider(n); return; } this.stroll(n);
  }
  /** Everyday life: walk, stop for a moment, run when frightened, step aside for cars. */
  stroll(n) {
    if (n.st === FIGHT) { n.st = WALK; n.face = null; }
    if (n.st === WALK) { const d = Math.hypot(n.tx - n.x, n.tz - n.z); if (d < 1.1 || n.t <= 0) { this.next(n); if (this.c.rnd() < .12) { n.st = IDLE; n.t = 2 + this.c.rnd() * 5; n.want = 0; return; } } n.want = ROLE[n.role].walk * (.88 + n.i % 5 * .06); n.aim = Math.atan2(n.tx - n.x, n.tz - n.z); }
    else if (n.st === IDLE || n.st === HANDS) { n.want = 0; if (n.t <= 0) { if (n.st === HANDS) this.run(n, n.from.x, n.from.z); else { n.st = WALK; this.next(n); } } }
    else if (n.st === FLEE && n.t <= 0) { n.st = WALK; n.wi = undefined; if (!n.place && !n.way) n.way = roads(this.sim).ways[0]; this.next(n); }
    if (n.st === WALK || n.st === IDLE) for (const c of this.sim.cars.values()) { const v = Math.abs(c.v); if (v < 5 && !(c.held && c.npc)) continue; const g = c.v < -1 ? -1 : 1, s = Math.sin(c.dir) * g, k = Math.cos(c.dir) * g, dx = n.x - c.x, dz = n.z - c.z, u = dx * s + dz * k, q = dx * k - dz * s; if (u > 0 && u < v * 1.3 + 4.5 && Math.abs(q) < 1.7) { n.st = FLEE; n.t = .9; n.want = 4.5; n.aim = Math.atan2(k * Math.sign(q || 1), -s * Math.sign(q || 1)); } }
  }
  move(n) {
    const S = this.sim, R = ROLE[n.role], run = n.want; let aim = n.aim; const back = run < 0;
    if (run > .1 || n.v > .3) { if ((S.tick + n.i) % 4 === 0) { const d = Math.max(.7, n.v * .4); n.turn = null; for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { const q = n.aim + a * (n.bias || 1); if (this.can(n, n.x + Math.sin(q) * d, n.z + Math.cos(q) * d)) { n.turn = q; if (a) n.bias = Math.sign(a) * (n.bias || 1); break; } } if (n.turn === null) n.turn = n.dir + 2; } aim = n.turn ?? aim; } if (n.face !== null && n.face !== undefined && n.st === FIGHT && run <= .1) aim = n.face;
    const off = wrap(aim - n.dir), top = run * (run > 0 ? (Math.abs(off) > 1.2 ? .25 : Math.abs(off) > .5 ? .7 : 1) : 1); n.v += clamp(top - n.v, -12 * STEP, 7 * STEP); if (!run && Math.abs(n.v) < .06) n.v = 0; const lim = n.v > 3 ? 4.5 : 6.5; n.yaw = (n.yaw || 0) + (clamp(off * 7, -lim, lim) - (n.yaw || 0)) * .35; if (Math.abs(off) < .01 && Math.abs(n.yaw) < .05) n.yaw = 0; n.dir = wrap(n.dir + n.yaw * STEP); n.speed = Math.abs(n.v);
    if (n.v) { const s = n.v * STEP; let ok = false; for (const a of back ? [0] : [0, .5, -.5, 1.1, -1.1]) { const k = s * Math.cos(a), x = n.x + Math.sin(n.dir + a) * k, z = n.z + Math.cos(n.dir + a) * k; if (this.can(n, x, z) || a === 0 && !this.can(n, n.x, n.z) && S.clearance(x, z) >= S.clearance(n.x, n.z) && inWorld(x, z)) { n.x = x; n.z = z; ok = true; break; } } if (!ok) n.v *= .5; }
    if ((S.tick + n.i) % 2 === 0) { for (const o of this.up) if (o !== n && o.st !== DOWN) this.apart(n, o.x, o.z); for (const r of this.c.here) if (!r.car) this.apart(n, r.x, r.z); }
    const y = S.floorAt(n.x, n.z, n.y + .6); n.y += clamp(y - n.y, -.18 - n.speed * STEP, .14 + n.speed * STEP); if (Math.abs(n.y - y) > 3) n.y = y;
  }
  apart(n, x, z) { const dx = n.x - x, dz = n.z - z; if (Math.abs(dx) > .62 || Math.abs(dz) > .62) return; const d = Math.hypot(dx, dz) || .01; if (d > .62) return; const q = Math.min(.08, .62 - d), u = n.x + dx / d * q, w = n.z + dz / d * q; if (this.can(n, u, w)) { n.x = u; n.z = w; } }
}
export { WALK, IDLE, FLEE, DOWN, FIGHT, HANDS };
