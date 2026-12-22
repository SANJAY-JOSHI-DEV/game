// Computer players. They use the same input and commands as people, so every rule applies to them too.
import { STEP, wrap, HOME_R, CONTEST } from './sim.js';
import { hash, common, place } from './world.js';
import { Nav } from './path.js';
import { outline, PIECES, perimeter } from './build.js';
export const BOT_NAMES = ['Rowan', 'Isla', 'Kestrel', 'Bram', 'Juniper', 'Orin', 'Sable', 'Wren', 'Tamsin', 'Flint', 'Maren', 'Aldo'];
/** Temperament: how much each bot likes to expand, build and raid, and which shape its walls take. */
const KINDS = [{ grow: 1, build: .7, raid: .15, shape: 'polygon' }, { grow: .7, build: 1.2, raid: 0, shape: 'circle' }, { grow: 1.2, build: .4, raid: .6, shape: 'triangle' }, { grow: .8, build: 1, raid: .3, shape: 'square' }];
export class Bot {
  constructor(sim, id, st) { this.nav = sim.nav || (sim.nav = new Nav(sim)); this.k = KINDS[id % KINDS.length]; this.seed = id * 131; this.n = st?.n || 0; this.stage = st?.stage || 0; this.goal = null; this.path = null; this.wait = 1 + hash(id, 1, 7) * 3; this.say = 'Looking around'; this.stuck = 0; this.fails = 0; }
  save() { return { n: this.n, stage: this.stage }; }
  rnd() { return hash(this.seed, ++this.n, 77); }
  stop(r) { r.want.m = 0; r.want.s = false; }
  /** Walks along the planned path. Returns true on arrival. */
  go(r, sim, x, z, near = 1.2, fast = false) {
    const d = Math.hypot(x - r.x, z - r.z); if (d < near) { this.stop(r); this.path = null; return true; }
    if (!this.path || this.tx !== x || this.tz !== z) { if (sim.navTick === sim.tick) { this.stop(r); return false; } sim.navTick = sim.tick; this.tx = x; this.tz = z; this.path = d < 7 ? [[x, z]] : this.nav.find(r, x, z); this.stuck = 0; if (!this.path) { this.fail(); return false; } }
    while (this.path.length > 1 && (Math.hypot(this.path[0][0] - r.x, this.path[0][1] - r.z) < 2.6 || this.line(r, sim, this.path[1]))) this.path.shift(); const [a, b] = this.path[0], e = Math.hypot(a - r.x, b - r.z); if (this.path.length === 1 && e < .7) { this.path = null; return d < near + 1.5; }
    if ((this.beat = (this.beat || 0) + 1) % 15 === 0) { const m = Math.hypot(r.x - (this.ox ?? 1e9), r.z - this.oz); this.ox = r.x; this.oz = r.z; this.stuck = m < .5 ? this.stuck + .5 : Math.max(0, this.stuck - .5); } let t = Math.atan2(a - r.x, b - r.z); if (this.stuck > .8) t += (Math.floor(this.stuck / 1.2) % 2 ? 1.25 : -1.25); if (this.stuck > 5) { this.fail(); return false; }
    r.want.a = wrap(t); r.want.m = 1; r.want.s = fast && this.path.length > 1 && e > 6; return false;
  }
  line(r, sim, p) { const d = Math.hypot(p[0] - r.x, p[1] - r.z); if (d > 9) return false; for (let t = .8; t < d; t += .8) { const x = r.x + (p[0] - r.x) * t / d, z = r.z + (p[1] - r.z) * t / d; if (sim.clearance(x, z, r) < 0 || !sim.dry(x, z)) return false; } return Math.abs(sim.g.at(p[0], p[1]) - sim.g.at(r.x, r.z)) < d * .7; }
  fail() { this.path = null; this.goal = null; this.wait = .5; this.fails++; }
  step(r, sim) {
    const al = r.alarm; if (al && sim.time - al.t < 14 && Math.hypot(al.x - r.x, al.z - r.z) < 260 && this.goal?.type !== 'defend') { this.goal = { type: 'defend', until: sim.time + 40 }; this.path = null; }
    if (this.wait > 0) { this.wait -= STEP; this.stop(r); return; } if (r.busy > 0) return; if (!this.goal) this.think(r, sim); if (!this.goal) return; this.goal.t = (this.goal.t || 0) + STEP; if (this.goal.t > 90) { this.fail(); return; } this[this.goal.type](r, sim, this.goal);
  }
  // ---- choosing what to do
  think(r, sim) {
    const own = [...sim.builds.values()].filter(b => b.owner === r.id), hurt = own.find(b => b.hp < b.max * .7), next = this.design(r, sim), k = this.k; this.stop(r);
    if (hurt && r.inv.wood + r.inv.stone > 4) { const p = hurt.pts[0]; this.goal = { type: 'repair', s: hurt, x: p[0], z: p[1] }; return; }
    if (next?.clear) { const o = next.clear; this.goal = { type: 'gather', tool: o.kind.startsWith('rock') ? 'pick' : 'axe', o }; return; } if (next?.claim) { this.goal = { type: 'grow', x: next.claim[0], z: next.claim[1], leg: 1 }; return; }
    if (next) { const c = next.fee; if (r.inv.wood >= c.wood && r.inv.stone >= c.stone) { this.goal = { type: 'raise', p: next }; return; } if (this.rnd() < .6) { const t = r.inv.wood < c.wood ? 'axe' : 'pick', o = this.resource(r, sim, t); if (o) { this.goal = { type: 'gather', tool: t, o }; return; } } }
    if (sim.land.areaOf(r.id) > 700 && this.rnd() < .22 * k.raid) { const p = this.weak(r, sim); if (p) { this.goal = { type: 'raid', ...p }; return; } }
    if (this.rnd() < .08) { this.goal = { type: 'rest', x: r.home.x + 2, z: r.home.z + 2 }; return; } const p = this.frontier(r, sim); this.goal = p ? { type: 'grow', ...p } : { type: 'rest', x: r.home.x + 2, z: r.home.z + 2 };
  }
  /** Unclaimed ground next to own land, close to home first, so territory stays in one compact piece. */
  frontier(r, sim) {
    let b = null, s = 1e9; const R = 12 + Math.sqrt(sim.land.areaOf(r.id) / 3.1) * 1.25; for (let i = 0; i < 70; i++) { const a = this.rnd() * 6.283, d = 6 + this.rnd() * R, x = r.home.x + Math.cos(a) * d, z = r.home.z + Math.sin(a) * d; if (sim.land.get(x, z) || !sim.claimable(x, z)) continue; let e = 0; for (let q = 0; q < 6.2; q += 1.05) { const o = sim.land.get(x + Math.cos(q) * 4.5, z + Math.sin(q) * 4.5); if (o === r.id) e++; else if (o) e -= .4; } const c = Math.hypot(x - r.x, z - r.z) * .7 + d * .9 - e * 9; if (c < s) { s = c; b = { x, z }; } } return b;
  }
  grow(r, sim, g) { this.say = 'Claiming land'; if (this.go(r, sim, g.x, g.z, 1.4)) { if (!g.leg) { g.leg = 1; const a = Math.atan2(g.x - r.home.x, g.z - r.home.z) + 1.571 * (this.seed % 2 ? 1 : -1); for (const d of [18, 11, 6]) { const x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d; if (sim.claimable(x, z) && !sim.land.get(x, z)) { g.x = x; g.z = z; this.path = null; return; } } } const n = (g.n || 0) + 1, p = n < 7 && this.frontier(r, sim); if (p && !(this.rnd() < .1)) { this.goal = { type: 'grow', ...p, n, leg: 1 }; return; } this.goal = null; if (this.rnd() < .3) this.wait = .6 + this.rnd() * 2; } }
  resource(r, sim, tool) { let b = null, s = 95; for (const o of sim.near(r.x, r.z, 60)) { if (o.kind.startsWith('rock') !== (tool === 'pick')) continue; const w = sim.land.get(o.x, o.z); if (w && w !== r.id) continue; const d = Math.hypot(o.x - r.x, o.z - r.z) + Math.hypot(o.x - r.home.x, o.z - r.home.z) * .7 + this.rnd() * 6 - (w === r.id ? 14 : 0); if (d < s) { s = d; b = o; } } return b; }
  gather(r, sim, g) { const o = g.o; this.say = g.tool === 'axe' ? 'Chopping wood' : 'Mining stone'; if (sim.gone.has(o.id)) { this.goal = null; return; } if (!g.p) { const a = Math.atan2(r.x - o.x, r.z - o.z), d = o.r + .95; g.p = [o.x + Math.sin(a) * d, o.z + Math.cos(a) * d]; } if (g.on || this.go(r, sim, g.p[0], g.p[1], .8)) { g.on = true; this.stop(r); if (r.speed > .2) return; r.dir = wrap(r.dir + Math.max(-.2, Math.min(.2, wrap(Math.atan2(o.x - r.x, o.z - r.z) - r.dir)))); if (r.tool !== g.tool) sim.command(r.id, { t: 'tool', tool: g.tool }); const q = sim.command(r.id, { t: 'act' }); if (!q.ok && (g.miss = (g.miss || 0) + 1) > 40) this.fail(); } }
  /** Base plan: a ring of walls with a gate, then a tower and a house. Each stage is a list of pieces inside owned land. */
  design(r, sim) {
    const A = sim.land.areaOf(r.id), need = [420, 420, 900, 1500, 2300, 3200][this.stage]; if (need === undefined || A * this.k.build < need * .55) return null; const h = r.home, mk = (kind, shape, o) => { const s = outline(kind, shape, o), c = { kind, ...s, levels: o.levels || 1, tone: hash(this.seed, 1, 1) }, p = sim.plan({ ...r, x: h.x, z: h.z, inv: { wood: 1e9, stone: 1e9 } }, c); if (p.item && !o.last) this.block = p.item; return p.why ? null : { c, fee: p.fee }; }; this.block = null;
    const ring = this.ring(r, sim); if (this.stage <= 1 || this.stage === 3) { const open = ring.filter(e => !e.built); if (open.length) for (const e of open) { const p = sim.plan({ ...r, x: e.mx, z: e.mz, inv: { wood: 1e9, stone: 1e9 } }, e.c); if (!p.why) return { c: e.c, fee: p.fee, at: [e.mx, e.mz] }; if (p.item && !p.guarded) return { clear: p.item }; if (p.spot && sim.claimable(...p.spot) && !sim.land.get(...p.spot)) return { claim: p.spot }; } this.stage++; return null; }
    const tries = [[7, 7], [-7, 7], [7, -7], [-7, -7], [0, 9], [9, 0], [0, -9], [-9, 0], [12, 4], [-4, 12]], o = this.stage === 2 ? ['house', 'square', { size: 6.4, yaw: hash(this.seed, 3, 3) * 1.5, levels: 1 }] : this.stage === 4 ? ['tower', this.k.shape === 'triangle' ? 'triangle' : this.k.shape === 'circle' ? 'circle' : 'polygon', { size: 4.6, sides: 6 }] : ['house', 'polygon', { size: 8, sides: 6, levels: 2 }];
    for (const [u, v] of tries) { const p = mk(o[0], o[1], { ...o[2], x: h.x + u, z: h.z + v }); if (p) return { ...p, at: [h.x + u, h.z + v] }; } if (this.block && (this.cleared = (this.cleared || 0) + 1) < 8) return { clear: this.block }; this.stage++; return null;
  }
  ring(r, sim) {
    const h = r.home, R = { triangle: 25, square: 21, circle: 17 }[this.k.shape] || 19, n = this.k.shape === 'triangle' ? 3 : this.k.shape === 'square' ? 4 : this.k.shape === 'circle' ? 12 : 6, o = [], a0 = hash(this.seed, 2, 2) * 6.283, V = Array.from({ length: n }, (_, i) => [h.x + Math.cos(a0 + i / n * 6.283) * R, h.z + Math.sin(a0 + i / n * 6.283) * R]), kind = this.k.build >= 1 ? 'wall' : 'palisade';
    V.forEach((a, i) => { const b = V[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], add = (kd, s, e) => { const p = at(s), q = at(e), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; o.push({ c: { kind: kd, pts: [p, q], closed: false }, mx, mz, built: [...sim.builds.values()].some(k => k.owner === r.id && k.pts.length === 2 && Math.hypot((k.pts[0][0] + k.pts[1][0]) / 2 - mx, (k.pts[0][1] + k.pts[1][1]) / 2 - mz) < .6) }); };
      const G = PIECES.gate.len / L; if (i === 0 && G < .9) { add('gate', .5 - G / 2, .5 + G / 2); if (.5 - G / 2 > .12) { add(kind, 0, .5 - G / 2); add(kind, .5 + G / 2, 1); } } else { const m = Math.max(1, Math.round(L / 9)); for (let q = 0; q < m; q++) add(kind, q / m, (q + 1) / m); } }); return o;
  }
  raise(r, sim, g) { this.say = 'Building'; const [x, z] = g.p.at; if (!g.spot) { const a = Math.atan2(r.home.x - x, r.home.z - z) + (g.p.c.closed ? 3.14 : 0), d = g.p.c.closed ? 7 : 3; g.spot = [x + Math.sin(a) * d, z + Math.cos(a) * d]; } if (g.on || this.go(r, sim, g.spot[0], g.spot[1], 2.4)) { this.stop(r); if (!g.on) { g.on = 1; sim.command(r.id, { t: 'tool', tool: 'hammer' }); this.wait = 1.2; return; } const q = sim.command(r.id, { t: 'build', ...g.p.c }); this.goal = null; this.wait = q.ok ? 1 : .4; if (!q.ok && ++this.fails % 6 === 5) this.stage++; } }
  repair(r, sim, g) { this.say = 'Repairing'; if (!sim.builds.has(g.s.id) || g.s.hp >= g.s.max || r.inv.wood + r.inv.stone < 1) { this.goal = null; return; } const s = g.s, a = s.pts[0], b = s.pts[1] || a, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, e = Math.atan2(r.home.x - x, r.home.z - z); if (!g.q) g.q = [x + Math.sin(e) * 1.3, z + Math.cos(e) * 1.3]; if (g.on || this.go(r, sim, g.q[0], g.q[1], 1.6)) { g.on = 1; this.stop(r); sim.command(r.id, { t: 'tool', tool: 'hammer' }); r.dir = wrap(r.dir + Math.max(-.2, Math.min(.2, wrap(Math.atan2(x - r.x, z - r.z) - r.dir)))); if (!sim.command(r.id, { t: 'act' }).ok && (g.miss = (g.miss || 0) + 1) > 40) this.fail(); } }
  /** The closest cell of a rival that no building protects. */
  weak(r, sim) { let b = null, s = 150; for (let i = 0; i < 120; i++) { const a = this.rnd() * 6.283, d = 20 + this.rnd() * 130, x = r.home.x + Math.cos(a) * d, z = r.home.z + Math.sin(a) * d, o = sim.land.get(x, z); if (!o || o === r.id || sim.friend(o, r.id) || d > s || sim.guard(x, z)) continue; s = d; b = { x, z, o }; } return b; }
  raid(r, sim, g) { this.say = 'Contesting land'; if (r.contest) { this.stop(r); return; } if (g.sent) { this.goal = null; this.wait = 1; return; } if (this.go(r, sim, g.x, g.z, 1.2, true)) { this.stop(r); if (r.speed > .1) return; g.sent = 1; if (!sim.command(r.id, { t: 'contest' }).ok) this.goal = null; } }
  defend(r, sim, g) { this.say = 'Defending'; const a = r.alarm, p = sim.get(a.by); if (sim.time > g.until || !p || (sim.time - a.t > 14 && !p.contest)) { this.goal = null; r.alarm = null; return; } if (this.go(r, sim, a.x, a.z, 4, true)) { this.stop(r); this.goal.t = 0; r.dir = wrap(r.dir + Math.max(-.12, Math.min(.12, wrap(Math.atan2(p.x - r.x, p.z - r.z) - r.dir)))); } }
  rest(r, sim, g) { this.say = 'Resting'; if (this.go(r, sim, g.x, g.z, 3)) { this.goal = null; this.wait = 3 + this.rnd() * 7; if (r.tool !== 'hands') sim.command(r.id, { t: 'tool', tool: 'hands' }); } }
}
export { HOME_R, CONTEST, common, place, perimeter };
