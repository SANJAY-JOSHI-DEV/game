// Authoritative world simulation at a fixed 30 Hz. No DOM, no renderer: the page runs it locally, a server can run it unchanged.
// Clients never change state directly. They send input() and command(); every rule is checked here.
import { TILE, inWorld, common, hash, PLACES, BRIDGES, pathDist } from './world.js';
import { Ground, tkey, inside } from './ground.js';
import { Land } from './land.js';
import { landmarks } from './landmarks.js';
import { PIECES, badShape, cost, lines, maxHp, segDist, centre, perimeter, surface, freehand } from './build.js';
export const STEP = 1 / 30, SPEED = { walk: 1.7, jog: 4.2, sprint: 6.6 }, CLAIM_R = 2.5, HOME_R = 16, REACH = 2.7, BUILD_RANGE = 34, CONTEST = { time: 6, r: 5, guard: 14 }, REGROW = 900, MAX_PIECES = 160;
export const TOOLS = { hands: 'Hands', spade: 'Shovel', axe: 'Axe', pick: 'Pickaxe', hammer: 'Hammer' };
export const COLORS = 8;
const TURN = 7.5, PAD = .3, BUSY = { spade: 1.0, axe: .95, pick: 1.05, hammer: .85 }, HIT = .45, BAG = 400;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const num = (v, a, b, d = 0) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), no = why => ({ ok: false, why }), yes = o => ({ ok: true, ...o });

export class Sim {
  constructor(save) {
    this.g = new Ground(); this.land = new Land(); this.players = new Map(); this.builds = new Map(); this.gone = new Map(); this.time = 0; this.nextId = 1; this.nextBuild = 1; this.events = []; this.seg = new Map(); this.stat = new Map(); this.tick = 0;
    const L = landmarks(); this.fixed = L.pieces; for (const s of L.pieces) this.index(s);
    for (const p of L.props) { if (p.seg) this.line(p.seg, p); const c = Math.cos(p.yaw), n = Math.sin(p.yaw); for (const [x, z, r] of p.c) { const o = { x: p.x + x * c + z * n, z: p.z - x * n + z * c, r: r * (p.s || 1), kind: p.kind }; const k = this.sk(o.x, o.z); (this.stat.get(k) || this.stat.set(k, []).get(k)).push(o); } }
    if (save) this.restore(save);
  }
  // ---- collision
  sk(x, z) { return (Math.floor(x / 4) + 1024) * 4096 + Math.floor(z / 4) + 1024; }
  line(l, s) { const [ax, az, bx, bz, t] = l, m = t + 1.2; for (let i = Math.floor((Math.min(ax, bx) - m) / 8); i <= Math.floor((Math.max(ax, bx) + m) / 8); i++) for (let j = Math.floor((Math.min(az, bz) - m) / 8); j <= Math.floor((Math.max(az, bz) + m) / 8); j++) { const k = i * 8192 + j; (this.seg.get(k) || this.seg.set(k, []).get(k)).push([l, s]); } }
  index(s) { for (const l of lines(s)) this.line(l, s); if (s.kind === 'floor') { const X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]); s.y = Math.max(...s.pts.map(p => this.g.raw(...p))) + PIECES.floor.h; Object.assign(s, { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }); this.g.floors.push(s); } }
  unindex(s) { for (const [k, l] of this.seg) { const n = l.filter(e => e[1] !== s); if (n.length !== l.length) this.seg.set(k, n); } this.g.floors = this.g.floors.filter(f => f !== s); }
  segs(x, z) { return this.seg.get(Math.floor(x / 8) * 8192 + Math.floor(z / 8)) || []; }
  /** Free distance to the nearest wall, trunk or rock (negative = inside it). Gates open for the owner's friends. */
  clearance(x, z, r) {
    let d = 9; for (const [l, s] of this.segs(x, z)) { if (l[5] && r && (s.owner === r.id || this.friend(s.owner, r.id))) continue; d = Math.min(d, segDist(x, z, l[0], l[1], l[2], l[3]) - l[4] - PAD); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.stat.get(this.sk(x + i * 4, z + j * 4)); if (l) for (const o of l) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r - PAD); }
    for (const o of this.near(x, z, 3)) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r - PAD); return d;
  }
  *near(x, z, R) { for (let i = Math.floor((x - R) / TILE); i <= Math.floor((x + R) / TILE); i++) for (let j = Math.floor((z - R) / TILE); j <= Math.floor((z + R) / TILE); j++) for (const o of this.g.trees(i, j)) if (Math.abs(o.x - x) < R + o.r && Math.abs(o.z - z) < R + o.r && !this.gone.has(o.id)) yield o; }
  dry(x, z) { return this.g.onDeck(x, z) || this.g.raw(x, z) > -.3; }
  open(r, x, z) {
    if (!inWorld(x, z) && Math.hypot(x, z) > Math.hypot(r.x, r.z)) return false; const y0 = this.g.at(r.x, r.z);
    if (!this.dry(x, z) && (this.dry(r.x, r.z) || this.g.raw(x, z) < this.g.raw(r.x, r.z))) return false; const L = Math.hypot(x - r.x, z - r.z) || 1, k = .7 / L, y = this.g.at(r.x + (x - r.x) * k, r.z + (z - r.z) * k); if (y - y0 > .85 || y - y0 < -1.9) return false;
    const c = this.clearance(x, z, r); return c >= 0 || c > this.clearance(r.x, r.z, r) + 1e-6;
  }
  // ---- players
  get list() { return [...this.players.values()]; }
  get(id) { return this.players.get(id); }
  add({ name = 'Player', bot = null, color = 1, look = {}, x, z, dir = 0, id = this.nextId }) {
    const r = { id, name: clean(name), bot, color: ((color - 1) % COLORS + COLORS) % COLORS + 1, look: cleanLook(look), x, z, px: x, pz: z, dir, pdir: dir, yaw: 0, speed: 0, want: { a: 0, m: 0, s: false }, home: { x, z }, tool: 'hands', busy: 0, act: null, inv: { wood: 40, stone: 24 }, allow: [], online: true, left: 0, contest: null, lcx: 1e9, lcz: 0, score: { built: 0, takeover: 0 } };
    this.nextId = Math.max(this.nextId, id) + 1; this.players.set(id, r); const cells = this.land.disc(id, x, z, 9, (a, b, o) => !o && this.claimable(a, b)); this.emit({ type: 'claim', id, cells, x, z, start: true }); return r;
  }
  setOnline(id, on) { const r = this.get(id); if (!r || r.online === on) return; r.online = on; r.left = this.time; r.want.m = 0; r.contest = null; this.emit({ type: on ? 'join' : 'leave', id }); }
  friend(owner, id) { return owner === id || !!this.get(owner)?.allow.includes(id); }
  /** While someone is away their land cannot be contested and their buildings cannot be damaged. */
  shielded(owner) { const r = this.get(owner); return !!r && !r.online; }
  emit(e) { this.events.push(e); } drain() { const e = this.events; this.events = []; return e; }
  // ---- land rules
  claimable(x, z) { return inWorld(x, z) && this.g.raw(x, z) > .1 && !common(x, z); }
  canEdit(id, x, z) { const o = this.land.get(x, z); return !!o && this.friend(o, id); }
  /** Why a rival spot cannot be taken over, or null when it can. */
  guard(x, z) {
    const o = this.land.get(x, z), p = this.get(o); if (!p) return 'Nobody owns this land'; if (this.shielded(o)) return `${p.name} is away, so this land is protected`; if (Math.hypot(x - p.home.x, z - p.home.z) < HOME_R + CONTEST.r) return 'Home land can never be taken';
    for (const s of this.builds.values()) if (s.owner === o && PIECES[s.kind].guard) { const R = PIECES[s.kind].guard; for (const l of lines(s)) if (segDist(x, z, l[0], l[1], l[2], l[3]) < R) return `Protected by a ${PIECES[s.kind].name.toLowerCase()}. Break it first`; } return null;
  }
  // ---- client entry points
  input(id, i) { const r = this.get(id); if (!r || !i) return; r.want.a = wrap(num(i.a, -1e3, 1e3)); r.want.m = num(i.m, 0, 1); r.want.s = !!i.s; }
  command(id, c) {
    const r = this.get(id); if (!r || !r.online || !c || typeof c !== 'object') return no('Not in this world');
    const f = { tool: 'cmdTool', act: 'cmdAct', build: 'cmdBuild', remove: 'cmdRemove', contest: 'cmdContest', allow: 'cmdAllow', look: 'cmdLook' }[c.t]; return f ? this[f](r, c) : no('Unknown command');
  }
  cmdTool(r, c) { if (!Object.hasOwn(TOOLS, c.tool)) return no('Unknown tool'); if (r.busy > 0) return no('Busy'); r.tool = c.tool; return yes(); }
  cmdLook(r, c) { r.look = cleanLook(c.look); if (Number.isInteger(c.color)) r.color = ((c.color - 1) % COLORS + COLORS) % COLORS + 1; if (typeof c.name === 'string') r.name = clean(c.name); this.emit({ type: 'look', id: r.id }); return yes(); }
  cmdAllow(r, c) { if (!this.get(c.id) || c.id === r.id) return no('Unknown player'); r.allow = r.allow.filter(i => i !== c.id); if (c.on) r.allow.push(c.id); return yes(); }
  /** What the current tool would act on right now. */
  target(r, tool = r.tool) {
    const fx = r.x + Math.sin(r.dir) * .8, fz = r.z + Math.cos(r.dir) * .8;
    if (tool === 'axe' || tool === 'pick') { let b = null, d = REACH; for (const o of this.near(r.x, r.z, REACH + 1.5)) if (o.kind.startsWith('rock') === (tool === 'pick')) { const e = Math.hypot(o.x - fx, o.z - fz) - o.r; if (e < d - .8) { d = e + .8; b = o; } } return b && { item: b, x: b.x, z: b.z }; }
    if (tool === 'hammer') { let b = null, d = REACH; for (const [l, s] of this.segs(r.x, r.z)) if (s.owner) { const e = segDist(fx, fz, l[0], l[1], l[2], l[3]); if (e < d) { d = e; b = s; } } return b && { build: b, x: fx, z: fz }; }
    if (tool === 'spade') return { ground: true, x: r.x + Math.sin(r.dir) * 1.5, z: r.z + Math.cos(r.dir) * 1.5 }; return null;
  }
  blockAct(r, t, c) {
    if (!t) return { axe: 'Stand next to a tree', pick: 'Stand next to a boulder', hammer: 'Stand next to a building' }[r.tool] || 'Choose a tool first';
    if (t.item) { const o = this.land.get(t.x, t.z); if (o && !this.friend(o, r.id)) return `This belongs to ${this.get(o).name}`; if (r.inv.wood >= BAG && r.tool === 'axe' || r.inv.stone >= BAG && r.tool === 'pick') return 'Your backpack is full'; }
    if (t.ground) { if (!this.canEdit(r.id, t.x, t.z)) return 'You can only shape land you own'; if (this.g.onDeck(t.x, t.z)) return 'Not here'; }
    if (t.build && !this.friend(t.build.owner, r.id)) { if (this.shielded(t.build.owner)) return `${this.get(t.build.owner).name} is away, so this is protected`; const p = this.get(t.build.owner); if (r.home && Math.hypot(t.x - p.home.x, t.z - p.home.z) < 5) return 'Home land can never be taken'; }
    else if (t.build && t.build.hp >= t.build.max) return 'Already in good shape'; else if (t.build && r.inv.wood + r.inv.stone < 1) return 'You need wood or stone'; return null;
  }
  cmdAct(r, c) { if (r.busy > 0) return no('Busy'); if (r.speed > 5) return no('Slow down first'); const t = this.target(r), w = this.blockAct(r, t); if (w) return no(w); r.busy = BUSY[r.tool]; r.act = { tool: r.tool, mode: ['dig', 'raise', 'smooth', 'level'].includes(c.mode) ? c.mode : 'dig', t: r.busy * HIT }; if (t.item || t.build) r.face = Math.atan2(t.x - r.x, t.z - r.z); this.emit({ type: 'act', id: r.id, tool: r.tool, x: t.x, z: t.z }); return yes(); }
  strike(r) {
    const a = r.act, t = this.target(r, a.tool); r.act = null; if (this.blockAct(r, t)) return; const e = { type: 'hit', id: r.id, tool: a.tool, x: t.x, z: t.z };
    if (t.item) { const o = t.item; o.cut = (o.cut || 0) + 1; e.item = o; if (o.cut >= 4) { o.cut = 0; this.gone.set(o.id, this.time); const k = a.tool === 'axe' ? 'wood' : 'stone', n = Math.round(k === 'wood' ? 9 + 7 * o.scale : 6 + 9 * o.scale); r.inv[k] = Math.min(BAG, r.inv[k] + n); Object.assign(e, { done: true, gain: { [k]: n } }); } }
    else if (t.ground) { const R = 2.3, near = (x, z) => this.canEdit(r.id, x, z) && !this.touching(x, z); e.box = this.g.edit(t.x, t.z, R, a.mode, .32, near); if (!e.box) e.why = 'Too close to a building'; }
    else { const s = t.build, own = this.friend(s.owner, r.id); if (own) { if (r.inv.wood >= r.inv.stone) r.inv.wood--; else r.inv.stone--; s.hp = Math.min(s.max, s.hp + 45); e.repair = s; } else { s.hp -= 34; e.damage = s; this.alarm(s.owner, r, 'attack', t.x, t.z); if (s.hp <= 0) { this.drop(s); e.broken = true; } } }
    this.emit(e);
  }
  alarm(owner, by, why, x, z) { const p = this.get(owner); if (p) { p.alarm = { by: by.id, x, z, t: this.time, why }; if (!(p.warned > this.time)) { p.warned = this.time + 12; this.emit({ type: 'alarm', id: owner, by: by.id, why, x, z }); } } }
  touching(x, z) { for (const [l] of this.segs(x, z)) if (segDist(x, z, l[0], l[1], l[2], l[3]) < l[4] + 1) return true; return this.g.floors.some(f => x > f.x0 - 1 && x < f.x1 + 1 && z > f.z0 - 1 && z < f.z1 + 1); }
  drop(s) { this.builds.delete(s.id); this.unindex(s); }
  // ---- building
  /** Normalises a request and says why it cannot be built. Used for the preview too, so what you see is what the server accepts. */
  plan(r, c) {
    if (!Object.hasOwn(PIECES, c.kind)) return { why: 'Unknown piece' }; const P = PIECES[c.kind], f = c.free ? freehand(Array.isArray(c.pts) ? c.pts.filter(p => Array.isArray(p)) : [], !!P.closed) : { pts: Array.isArray(c.pts) ? c.pts.map(p => [+p?.[0], +p?.[1]]) : null, closed: !!c.closed };
    const s = { kind: c.kind, pts: f.pts, closed: f.closed, levels: P.levels ? num(Math.round(c.levels), 1, P.levels, 1) : 1, tone: num(c.tone, 0, 1, .5) }; let why = badShape(s); if (why) return { s, why };
    const L = lines(s.kind === 'floor' ? { ...s, kind: 'fence' } : s), fee = cost(s); s.max = s.hp = maxHp(s); const out = { s, fee };
    for (const [x, z] of s.pts) if (Math.hypot(x - r.x, z - r.z) > BUILD_RANGE) return { ...out, why: 'Move closer' };
    const mine = [...this.builds.values()].filter(b => b.owner === r.id); if (mine.length >= MAX_PIECES) return { ...out, why: 'You have reached the building limit' };
    for (const [ax, az, bx, bz, t] of L) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .8)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (!this.canEdit(r.id, x, z)) return { ...out, spot: [x, z], why: this.land.get(x, z) ? 'This land belongs to someone else' : 'Claim this land first' }; if (this.g.raw(x, z) < .05) return { ...out, why: 'Too wet to build here' };
      for (const o of this.near(x, z, 1)) if (Math.hypot(o.x - x, o.z - z) < o.r + t + .1) return { ...out, item: o, why: o.kind.startsWith('rock') ? 'A boulder is in the way' : 'A tree is in the way' };
      for (const p of this.players.values()) if (p.online && s.kind !== 'floor' && Math.hypot(p.x - x, p.z - z) < t + .55) return { ...out, why: 'Someone is standing there' };
      if (s.kind !== 'floor') for (const [q, b] of this.segs(x, z)) { const solid = b.kind === 'tower' || b.kind === 'house' || s.kind === 'house' || s.kind === 'tower'; if (i % n && segDist(x, z, q[0], q[1], q[2], q[3]) < (solid ? t + q[4] : .12)) return { ...out, why: 'Another building is in the way' }; } } }
    if (s.closed) { if (surface(s.pts) > 14 || PIECES[s.kind].solid) for (const p of this.players.values()) if (PIECES[s.kind].solid && p.online && inside(s.pts, p.x, p.z)) return { ...out, why: 'Someone is standing there' }; if (s.kind === 'house' || s.kind === 'tower') { const [cx, cz] = centre(s); for (const o of this.near(cx, cz, 14)) if (inside(s.pts, o.x, o.z)) return { ...out, item: o, why: o.kind.startsWith('rock') ? 'A boulder is in the way' : 'A tree is in the way' }; const y = s.pts.map(p => this.g.raw(...p)); if (Math.max(...y) - Math.min(...y) > 2.4) return { ...out, why: 'Too steep. Level the ground first' }; } }
    if (r.inv.wood < fee.wood) return { ...out, why: `Needs ${fee.wood} wood` }; if (r.inv.stone < fee.stone) return { ...out, why: `Needs ${fee.stone} stone` }; return out;
  }
  cmdBuild(r, c) { const p = this.plan(r, c); if (p.why) return no(p.why); const s = p.s; s.id = 'b' + this.nextBuild++; s.owner = r.id; r.inv.wood -= p.fee.wood; r.inv.stone -= p.fee.stone; this.builds.set(s.id, s); const box = s.kind === 'house' ? this.pad(r, s) : null; this.index(s); r.score.built++; const [x, z] = centre(s); this.emit({ type: 'build', id: r.id, s, x, z, box }); return yes({ id: s.id }); }
  /** Houses come with a level floor: the ground inside is flattened and blends out over 2.5 m of the builder's own land. */
  pad(r, s) {
    const h = s.pts.map(p => this.g.raw(...p)), y = (Math.max(...h) + Math.min(...h)) / 2, X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]), b = { x0: Math.floor(Math.min(...X) - 3), x1: Math.ceil(Math.max(...X) + 3), z0: Math.floor(Math.min(...Z) - 3), z1: Math.ceil(Math.max(...Z) + 3) }, set = [];
    for (let j = b.z0; j <= b.z1; j++) for (let i = b.x0; i <= b.x1; i++) { let d = 0; if (!inside(s.pts, i, j)) { d = 9; s.pts.forEach((p, k) => { const q = s.pts[(k + 1) % s.pts.length]; d = Math.min(d, segDist(i, j, p[0], p[1], q[0], q[1])); }); } if (d > 3 || (d > .9 && (!this.canEdit(r.id, i, j) || this.touching(i, j)))) continue; const k = d < .9 ? 1 : 1 - (d - .9) / 2.1, v = (y - this.g.raw(i, j)) * k * k * (3 - 2 * k); if (Math.abs(v) > .01) set.push(i, j, v); }
    for (let q = 0; q < set.length; q += 3) this.g.shift(set[q], set[q + 1], set[q + 2]); return b;
  }
  cmdRemove(r, c) { const s = this.builds.get(c.id); if (!s) return no('Nothing to remove'); if (s.owner !== r.id) return no('You can only remove your own buildings'); const [x, z] = centre(s); if (Math.hypot(x - r.x, z - r.z) > BUILD_RANGE) return no('Move closer'); const f = cost(s); r.inv.wood = Math.min(BAG, r.inv.wood + (f.wood >> 1)); r.inv.stone = Math.min(BAG, r.inv.stone + (f.stone >> 1)); this.drop(s); this.emit({ type: 'remove', id: r.id, s, x, z }); return yes(); }
  // ---- takeover: stand still on unguarded rival land; the owner standing close stops it
  cmdContest(r) { const o = this.land.get(r.x, r.z); if (!o || o === r.id) return no('Stand on land owned by someone else'); if (this.friend(o, r.id)) return no('You are friends with the owner'); const w = this.guard(r.x, r.z); if (w) return no(w); r.contest = { x: r.x, z: r.z, o, t: 0 }; this.alarm(o, r, 'contest', r.x, r.z); return yes(); }
  contest(r) {
    const c = r.contest; if (Math.hypot(r.x - c.x, r.z - c.z) > 1.6 || this.land.get(c.x, c.z) !== c.o || this.guard(c.x, c.z)) { r.contest = null; this.emit({ type: 'contestEnd', id: r.id, won: false }); return; }
    c.held = this.list.some(p => p.online && this.friend(c.o, p.id) && Math.hypot(p.x - c.x, p.z - c.z) < 12); if (c.held) return; c.t += STEP; if (c.t < CONTEST.time) return;
    const cells = this.land.disc(r.id, c.x, c.z, CONTEST.r, (x, z, o) => (!o || o === c.o) && this.claimable(x, z) && !this.guard1(x, z, o)); r.contest = null; r.score.takeover++; this.emit({ type: 'claim', id: r.id, cells, x: c.x, z: c.z, from: c.o }); this.emit({ type: 'contestEnd', id: r.id, won: true, from: c.o, x: c.x, z: c.z });
  }
  guard1(x, z, o) { const p = this.get(o); return !!p && Math.hypot(x - p.home.x, z - p.home.z) < HOME_R; }
  // ---- step
  step() {
    this.time += STEP; this.tick++; for (const r of this.players.values()) {
      if (!r.online) continue; r.px = r.x; r.pz = r.z; r.pdir = r.dir; if (r.bot) r.bot.step(r, this); if (r.busy > 0) { r.busy -= STEP; if (r.act && (r.act.t -= STEP) <= 0) this.strike(r); }
      const w = r.want, act = r.busy > 0, m = act ? 0 : w.m; let top = m < .08 ? 0 : w.s ? SPEED.sprint : m < .6 ? SPEED.walk * Math.max(.6, m / .6) : SPEED.jog;
      if (top) { const q = this.g.at(r.x + Math.sin(r.dir) * .8, r.z + Math.cos(r.dir) * .8) - this.g.at(r.x, r.z); top *= Math.max(.6, Math.min(1.08, 1 - q * (q > 0 ? .5 : .1))); if (!this.g.onDeck(r.x, r.z) && this.g.raw(r.x, r.z) < 0) top *= .55; const off = Math.abs(wrap(w.a - r.dir)); if (off > 1.2) top *= .45; }
      r.speed += Math.max(-(act ? 16 : 11) * STEP, Math.min(8.5 * STEP, top - r.speed)); if (r.speed < .02 && !top) r.speed = 0;
      const aim = act && r.face !== undefined ? r.face : top ? w.a : r.dir, d = wrap(aim - r.dir), k = (r.speed > 5 ? TURN * .62 : TURN) * STEP, t = Math.max(-k, Math.min(k, d * .28)); r.yaw = t / STEP; r.dir = wrap(r.dir + t); if (!act) r.face = undefined;
      if (r.speed > 0) this.slide(r); if (Math.hypot(r.x - r.lcx, r.z - r.lcz) > .5) { r.lcx = r.x; r.lcz = r.z; const cells = this.land.disc(r.id, r.x, r.z, CLAIM_R, (x, z, o) => !o && this.claimable(x, z)); if (cells.length) this.emit({ type: 'claim', id: r.id, cells, x: r.x, z: r.z }); } if (r.contest) this.contest(r);
    }
    if (this.tick % 150 === 0) for (const [id, t] of this.gone) if (this.time - t > REGROW) { const [tx, tz] = id.split(',').map(Number), o = this.g.trees(tx, tz).find(q => q.id === id); if (!o || this.list.some(p => p.online && Math.hypot(p.x - o.x, p.z - o.z) < 14) || this.touching(o.x, o.z) || this.land.get(o.x, o.z)) continue; this.gone.delete(id); this.emit({ type: 'regrow', item: o }); }
  }
  slide(r) { const s = r.speed * STEP; for (const a of [0, .3, -.3, .65, -.65, 1.05, -1.05, 1.45, -1.45]) { const k = s * Math.max(.25, Math.cos(a)), x = r.x + Math.sin(r.dir + a) * k, z = r.z + Math.cos(r.dir + a) * k; if (this.open(r, x, z)) { r.x = x; r.z = z; if (a) r.speed *= .985; return; } } r.speed = Math.min(r.speed, .4); }
  // ---- starter land: dry, level, unclaimed, away from others
  starters(n = 6, near = { x: 0, z: 0 }) {
    const c = []; for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) { const x = (i + hash(i, j, 900) * .7) * 38, z = (j + hash(i, j, 901) * .7) * 38; if (Math.hypot(x, z) > 900) continue; c.push([Math.hypot(x - near.x, z - near.z), x, z]); } c.sort((a, b) => a[0] - b[0]); const o = [];
    for (const [, x, z] of c) { if (o.length >= n) break; if (o.some(q => Math.hypot(q.x - x, q.z - z) < 85) || !this.spot(x, z)) continue; const p = PLACES.reduce((b, q) => { const d = Math.hypot(q.x - x, q.z - z); return d < b[0] ? [d, q] : b; }, [1e9])[1]; o.push({ x, z, near: p.name }); } return o;
  }
  spot(x, z) {
    if (this.list.some(p => Math.hypot(p.home.x - x, p.home.z - z) < 60)) return false; const h = this.g.raw(x, z); if (h < 1.2) return false; for (let a = 0; a < 6.2; a += .79) for (const R of [5, 10, 17]) { const u = x + Math.cos(a) * R, v = z + Math.sin(a) * R; if (this.land.get(u, v) || !this.claimable(u, v) || Math.abs(this.g.raw(u, v) - h) > .9 + R * .16) return false; }
    if (this.clearance(x, z) < .6) return false; let t = 0; for (const o of this.near(x, z, 10)) if (o) t++; return t < 7;
  }
  // ---- persistence
  save() { return { v: 2, time: this.time, nextId: this.nextId, nextBuild: this.nextBuild, land: this.land.save(), edits: this.g.save(), gone: [...this.gone], builds: [...this.builds.values()].map(({ id, owner, kind, pts, closed, levels, tone, hp }) => ({ id, owner, kind, pts: pts.map(p => p.map(v => Math.round(v * 100) / 100)), closed, levels, tone, hp: Math.round(hp) })), players: this.list.map(r => ({ id: r.id, name: r.name, bot: r.bot ? r.bot.save() : null, color: r.color, look: r.look, x: r.x, z: r.z, dir: r.dir, home: r.home, inv: r.inv, allow: r.allow, tool: r.tool, score: r.score })) }; }
  restore(s) {
    if (!s || s.v !== 2) throw new Error('Unknown save version'); this.time = num(s.time, 0, 1e12); this.nextId = s.nextId; this.nextBuild = s.nextBuild; this.land.restore(s.land); this.g.restore(s.edits); this.gone = new Map(s.gone);
    for (const p of s.players) { const r = { px: p.x, pz: p.z, pdir: p.dir, yaw: 0, speed: 0, want: { a: 0, m: 0, s: false }, busy: 0, act: null, online: false, left: this.time, contest: null, lcx: p.x, lcz: p.z, ...p, bot: null, botState: p.bot }; this.players.set(p.id, r); }
    for (const b of s.builds) { if (badShape(b)) continue; b.max = maxHp(b); this.builds.set(b.id, b); this.index(b); }
  }
}
const clean = n => String(n).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Player';
const cleanLook = l => ({ who: l?.who === 'female' ? 'female' : 'male', outfit: num(Math.round(l?.outfit), 0, 9), skin: num(Math.round(l?.skin), 0, 5), hair: num(Math.round(l?.hair), 0, 5), extra: num(Math.round(l?.extra ?? 1), 0, 2) });
export { tkey, BRIDGES, pathDist, perimeter };
