// How a bot gets from here to there on foot: far path, near path, jumping up edges, opening its doors, noticing that it is stuck and getting out.
import { holdAt } from '../holds.js';
import { wrap, STEP, CLIMB } from '../sim.js';
import { Nav, nearSearch, footing } from '../path.js';
import { INFO } from '../blocks.js';
/** `walk` for close by, `brisk` for most ways, `jog` for long ones, `run` when it matters. */
export const PACE = { walk: [.5, false], brisk: [.72, false], jog: [.92, false], run: [1, true] };
export const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
/** One heavy piece of thinking per step for all bots together. */
export const heavy = sim => sim.botHeavy === sim.tick ? false : (sim.botHeavy = sim.tick, true);
export function stop(r) { r.want.m = 0; r.want.s = false; }
/** Turns on the spot, as fast as a person looks round. */
export function face(r, x, z, rate = .16) { const a = Math.atan2(x - r.x, z - r.z), d = wrap(a - r.dir); if (r.speed < .3) { const q = Math.min(rate, .24, Math.abs(d) * .22 + .012); r.dir = wrap(r.dir + Math.max(-q, Math.min(q, d))); } return Math.abs(d) < .25; }
/** Is the straight way to (x, z) open? Only sensible for short ways. */
export function clearWay(sim, r, x, z, far = 14) { const d = dist(r, x, z); if (d > far) return false; let y = r.y; for (let t = .7; t < d; t += .7) { y = footing(sim, r, r.x + (x - r.x) * t / d, r.z + (z - r.z) * t / d, y, .55); if (y === null) return false; } return true; }
export class Walker {
  constructor(bot) { this.bot = bot; this.door = null; this.reset(); }
  reset() { this.path = null; this.job = null; this.tx = null; this.stuck = 0; this.t = 0; this.side = 0; this.best = 1e9; this.since = 0; this.ticks = 0; this.far = false; }
  /** One step towards (x, z). Returns 'there', 'way', or 'no' when there is no getting there. */
  go(x, z, near = 1.2, pace = 'brisk') {
    const { r, sim } = this.bot, d = dist(r, x, z);
    this.doors();
    if (d < near && !r.climb) { stop(r); this.reset(); return 'there'; }
    if (this.tx === null || Math.hypot(x - this.tx, z - this.tz) > 1.5) { this.reset(); this.tx = x; this.tz = z; }
    if (r.climb) return 'way';
    this.since += STEP; if (d < this.best - 1) { this.best = d; this.since = 0; } if (this.since > (this.best > 60 ? 45 : 22)) { this.reset(); stop(r); return 'no'; }
    if (!this.path && !this.job) this.plan(x, z, d);
    if (this.job) {
      if (heavy(sim)) { const p = this.job.step(); if (p !== undefined) { this.job = null; if (!p) { if (this.far) { this.far = false; this.job = nearSearch(sim, r, x, z); return 'way'; } stop(r); this.reset(); return 'no'; } this.path = p; } }
      if (this.job) { if (!this.path) stop(r); return this.path ? this.follow(x, z, near, pace) : 'way'; }
    }
    return this.follow(x, z, near, pace);
  }
  plan(x, z, d) {
    const { r, sim } = this.bot; this.far = false; if (clearWay(sim, r, x, z)) this.path = [[x, z]]; else if (d < 28) this.job = nearSearch(sim, r, x, z); else { this.far = true; this.job = (sim.nav || (sim.nav = new Nav(sim))).search(r, x, z); }
  }
  follow(x, z, near, pace) {
    const { r, sim } = this.bot, P = this.path; if (!P) { stop(r); return 'way'; }
    this.ticks++;
    while (P.length > 1) { const e = Math.hypot(P[0][0] - r.x, P[0][1] - r.z); if (e < (this.far ? 2.8 : this.tight ? .3 : .75) || this.ticks % 8 === 0 && e < 12 && clearWay(sim, r, P[1][0], P[1][1])) P.shift(); else break; }
    let [a, b] = P[0]; const e = Math.hypot(a - r.x, b - r.z);
    if (P.length === 1 && e < .5) { this.path = null; if (dist(r, x, z) < near + 1.2) { stop(r); this.reset(); return 'there'; } return 'way'; }
    // on a long way a person stops now and then, to look about or get a breath
    if (pace !== 'run' && sim.time > (this.breath ?? (this.breath = sim.time + 14 + this.bot.rnd() * 20))) { if (sim.time < this.breath + 1.2 && dist(r, x, z) > 10) { stop(r); this.t = 0; this.since = 0; return 'way'; } this.breath = sim.time + 18 + this.bot.rnd() * 25; }
    let ang = Math.atan2(a - r.x, b - r.z); if (this.side > 0) { this.side -= STEP; ang += this.turn; }
    const d = dist(r, x, z); let p = pace === 'run' ? 'run' : d < 7 ? 'walk' : pace; const [m, s] = PACE[p]; r.want.a = wrap(ang); r.want.m = m; r.want.s = s && e > 3;
    if (this.ticks % 4 === 0) this.hop(ang);
    if ((this.t += STEP) >= 1) { this.t = 0; const moved = Math.hypot(r.x - (this.ox ?? 1e9), r.z - this.oz); this.ox = r.x; this.oz = r.z; if (moved < .4) this.unstick(x, z, ang); else if (moved > 1) { this.stuck = 0; this.tight = false; } if (this.stuck > 7) { this.reset(); stop(r); return 'no'; } }
    return 'way';
  }
  /** An edge in the way that a person would pull up onto. */
  hop(ang) { const { r, sim } = this.bot; if (r.air || r.busy > 0) return; const x = r.x + Math.sin(ang) * .65, z = r.z + Math.cos(ang) * .65, h = sim.floorAt(x, z, r.y + CLIMB) - r.y; if (h > .6 && h < CLIMB && sim.canClimb(r)) this.bot.cmd('jump'); }
  unstick(x, z, ang) {
    const { r, sim } = this.bot, n = ++this.stuck; this.bot.stuckFor = (this.bot.stuckFor || 0) + 1;
    this.tight = n > 1; if (n === 1) { if (!r.air) this.bot.cmd('jump'); }
    else if (n === 2 || n === 5) { const q = this.path && this.path.length > 1 ? this.path[1] : [x, z], d = dist(r, q[0], q[1]), k = Math.min(1, 24 / d); this.far = false; this.job = nearSearch(sim, r, r.x + (q[0] - r.x) * k, r.z + (q[1] - r.z) * k); this.path = null; }
    else if (n === 3) { this.side = 1; this.turn = (this.bot.rnd() < .5 ? 1 : -1) * (1.4 + this.bot.rnd()); }
    else if (n === 4) this.dig(ang);
    // caught inside one of the ready-made places: leave by its door
    else if (n === 6 && holdAt(r.x, r.z)) { const [dx, dz] = holdAt(r.x, r.z).door; this.tight = true; this.far = false; this.job = nearSearch(sim, r, dx, dz); this.path = null; }
    else if (n === 6) { this.side = 1.2; this.turn = 3.14; }
  }
  /** Own block in the way or round the body: take it away. */
  dig(ang) {
    const { r, sim } = this.bot; for (const [d, q] of [[.6, 0], [.6, 1], [0, 2]]) { const x = Math.floor(r.x + Math.sin(ang) * d), y = Math.floor(r.y + q + .3), z = Math.floor(r.z + Math.cos(ang) * d), b = sim.blocks.get(x, y, z); if (b && b.o === r.id) return this.bot.cmd('mine', { x, y, z }); } return null;
  }
  /** Opens a closed friendly door just ahead and shuts it again behind. */
  doors() {
    const { r, sim } = this.bot; if (!sim.blocks.size) return;
    if (this.door) { const [x, y, z] = this.door, d = Math.hypot(x + .5 - r.x, z + .5 - r.z); if (d > 2.2) { const b = sim.blocks.get(x, y, z); if (b && INFO[b.t].base === 'doorx') this.bot.cmd('c_use', { x, y, z }); this.door = null; } return; }
    if (r.want.m < .1 && r.speed < .1) return; const x = Math.floor(r.x + Math.sin(r.want.a) * .8), z = Math.floor(r.z + Math.cos(r.want.a) * .8);
    for (const dy of [.5, -.2, 1.2]) { const y = Math.floor(r.y + dy), b = sim.blocks.get(x, y, z); if (b && INFO[b.t].base === 'door') { if (this.bot.cmd('c_use', { x, y, z }).ok) this.door = [x, y, z]; return; } }
  }
}
/** Walks there; returns true on arrival, false if it cannot be reached in time. Used inside tasks: `yield* walk(...)`. */
export function* walk(b, x, z, near = 1.2, pace = 'brisk', limit = 80) {
  const t = b.sim.time; for (;;) { const q = b.walker.go(x, z, near, typeof pace === 'function' ? pace() : pace); if (q === 'there') return true; if (q === 'no' || b.sim.time - t > limit) { stop(b.r); b.walker.reset(); return false; } yield; }
}
/** Waits, standing. */
export function* pause(b, sec, look) { const t = b.sim.time + sec; while (b.sim.time < t) { stop(b.r); const p = !look && near(b); if (look) face(b.r, look[0], look[1], .1); else if (p) face(b.r, p.x, p.z, .12); yield; } }
/** Whoever stands close enough to be looked at. */
function near(b) { const { r, sim } = b; let best = null, bd = 7; for (const p of sim.players.values()) { if (p === r || !p.online) continue; const d = dist(r, p.x, p.z); if (d < bd) { bd = d; best = p; } } return best; }
/** Stands on dry open ground `d` metres from (x, z), preferably on the near side; null if there is none. */
export function spotBy(sim, r, x, z, d, from = r) {
  const a0 = Math.atan2(from.x - x, from.z - z); for (let i = 0; i < 12; i++) { const a = a0 + (i + 1 >> 1) * (i & 1 ? .52 : -.52), u = x + Math.sin(a) * d, w = z + Math.cos(a) * d; if (footing(sim, r, u, w, sim.g.at(u, w), 1) !== null) return [u, w]; } return null;
}
