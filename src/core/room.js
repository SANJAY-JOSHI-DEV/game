// One online room: a Host plus everything needed to keep many phones in step with it. No sockets and no platform code in here:
// `send(session, text)` and `close(session, why)` are given by the server around it.
import { Host } from './host.js';
import { TOOLS, STEP } from './sim.js';
import { leanBits } from './car.js';
export const PROTOCOL = 3, EMOTES = [null, 'wave', 'clap', 'cheer', 'dance', 'sit'], TOOLKEYS = Object.keys(TOOLS), ROOM_BOTS = 5, ROOM_SIZE = 8;
const EVERY = 3, LOG = 3000, IDLE = 600, r2 = v => Math.round(v * 100) / 100;
/** What everyone may know about a player. Tokens, bags and bot memories stay on the server. */
export const card = r => ({ id: r.id, name: r.name, bot: !!r.bot, color: r.color, look: r.look, home: r.home, allow: r.allow, online: r.online });
/** Events as they travel: only plain data, with changed ground and building state written out. */
export function pack(sim, e) {
  const o = { ...e }; if (e.box) { o.ground = []; for (let z = e.box.z0; z <= e.box.z1; z++) for (let x = e.box.x0; x <= e.box.x1; x++) { const d = sim.g.delta(x, z); if (d) o.ground.push(x, z, Math.round(d * 1000) / 1000); } }
  if (e.s) o.s = plain(e.s); for (const k of ['damage', 'repair']) if (e[k]) o[k] = { id: e[k].id, hp: e[k].hp }; if (e.item) { const { id, kind, x, y, z, scale, yaw, r } = e.item; o.item = { id, kind, x, y, z, scale, yaw, r }; } return o;
}
const plain = ({ id, owner, kind, pts, closed, levels, tone, hp }) => ({ id, owner, kind, pts, closed, levels, tone, hp });
/** Events only the person they are about needs, and events that person already plays by prediction. */
const PRIVATE = new Set(['goal', 'gift', 'alarm', 'warned']), PREDICTED = new Set(['jump', 'climb', 'land', 'act', 'crash', 'swing', 'shot', 'roll', 'reload', 'splash']);
/** Moments of a fight: only sent to people near by, and not kept for phones that come back later. */
const BRIEF = new Set(['splash', 'swing', 'shot', 'roll', 'reload', 'hurt', 'spared', 'arrow', 'arrowhit', 'animalhit']);

export class Room {
  constructor({ save, send, close, bots = ROOM_BOTS, token } = {}) { this.host = new Host({ save, bots, capacity: ROOM_SIZE, token }); this.sim = this.host.sim; this.epoch = Math.random().toString(36).slice(2); this.send = send; this.close = close; this.on = new Map(); this.seq = 0; this.log = []; this.out = []; this.tick = 0; this.sim.drain(); }
  get people() { return this.on.size; }
  /** A phone connects and may ask only for what it missed (`since`), or gets the whole world. */
  open(session, { token, since, epoch, v } = {}) {
    if (v !== PROTOCOL) { this.close(session, 'old'); return; } if (this.on.size >= ROOM_SIZE * 2) { this.close(session, 'full'); return; }
    this.flush(); const known = typeof token === 'string' ? this.host.tokens.get(token) || null : null, c = { n: 0, at: 0, last: this.sim.time, budget: 60, queue: [] }, first = this.log[0]?.[0] ?? this.seq + 1; this.on.set(session, c);
    if (epoch === this.epoch && Number.isInteger(since) && since <= this.seq && since >= first - 1) { this.send(session, JSON.stringify({ t: 'more', known, seq: this.seq, time: this.sim.time, cards: this.sim.list.map(card), cars: this.cars(true), ev: this.log.filter(l => l[0] > since).map(l => l[1]) })); return; }
    const w = this.host.save().world; w.sys = this.sim.sys.share(); w.players = w.players.map(({ bot, inv, score, goal, ...p }) => ({ ...p, bot: null, inv: { wood: 0, stone: 0 }, score: { built: 0, takeover: 0 }, goal: 0 })); this.send(session, JSON.stringify({ t: 'world', known, epoch: this.epoch, seq: this.seq, world: w, cards: this.sim.list.map(card), balls: this.balls(true), cars: this.cars(true) }));
  }
  balls(all) { const o = []; for (const b of this.sim.balls.values()) if (all || Math.abs(b.x - b.sx) + Math.abs(b.y - b.sy) + Math.abs(b.z - b.sz) > .01) { b.sx = b.x; b.sy = b.y; b.sz = b.z; o.push([b.id, r2(b.x), r2(b.y), r2(b.z)]); } return o; }
  /** Cars that moved, turned or changed driver since the last report. */
  cars(all) { const o = []; for (const c of this.sim.cars.values()) { const q = [c.id, r2(c.x), r2(c.y), r2(c.z), r2(c.dir), r2(c.v), r2(c.s), r2(c.steer), (c.air ? 1 : 0) | (c.brake ? 2 : 0) | (c.hand ? 4 : 0) | leanBits(c), c.driver || 0], k = q.join(); if (all || k !== c.sent) o.push(q); if (!all) c.sent = k; } return o; }
  me(r) { return { sys: this.sim.sys.net(r), inv: r.inv, goal: r.goal, score: r.score, contest: r.contest && { t: r2(r.contest.t), held: !!r.contest.held }, tool: r.tool, x: r2(r.x), y: r2(r.y), z: r2(r.z), dir: r2(r.dir), car: r.car ? (c => [c.id, r2(c.v), r2(c.s), r2(c.steer), Math.round(c.dir * 1e3) / 1e3])(this.sim.cars.get(r.car)) : undefined }; }
  message(session, m) {
    const c = this.on.get(session); if (!c || !m || typeof m !== 'object') return; if (--c.budget < 0) { if (c.budget < -400) this.drop(session, 'flood'); return; }
    if (m.t === 'join') { const h = this.host, id = h.tokens.get(m.token); if (id) for (const [s, i] of h.sessions) if (i === id && s !== session) this.drop(s, 'elsewhere'); const q = h.join(session, m); if (q.ok) { c.last = this.sim.time; c.n = 0; h.recolour(q.id); this.cards = true; } const r = q.ok && this.sim.get(q.id); this.flush(); this.send(session, JSON.stringify({ t: 'joined', ...q, home: r && r.home, me: r && this.me(r), card: r && card(r) })); return; }
    if (m.t === 'input') { if (Number.isInteger(m.n)) { c.n = m.n; c.at = this.tick; } if (m.m > .05 || m.s || m.th) c.last = this.sim.time; this.host.message(session, m); return; }
    c.last = this.sim.time; this.run(session, c, m, 0);
  }
  /** Orders that arrive a moment too early (the phone's swing ended just before the server's) wait instead of failing. */
  run(session, c, m, tries) { const q = this.host.message(session, m); if (q.ok) { if (m.t === 'look') this.host.recolour(this.host.sessions.get(session)); if (m.t === 'look' || m.t === 'allow') this.cards = true; return; } if (q.why === 'Busy' && tries < 12) { if (c.queue.length < 3) c.queue.push([m, tries + 1]); return; } if (q.why !== 'Busy') this.send(session, JSON.stringify({ t: 'no', of: m.t, why: q.why })); }
  leave(session) { if (!this.on.delete(session)) return; this.host.leave(session); this.cards = true; }
  drop(session, why) { this.leave(session); this.close(session, why); }
  /** New events get a number and go to everyone, so a phone that lost its connection can ask for the rest. */
  flush() { for (const e of this.sim.drain()) { const t = pack(this.sim, e); if (BRIEF.has(e.type)) { this.out.push(t); continue; } this.log.push([++this.seq, t]); this.out.push(t); if (e.type === 'join' || e.type === 'leave' || e.type === 'look' || e.start) this.cards = true; } if (this.log.length > LOG) this.log.splice(0, this.log.length - LOG); }
  step() {
    this.tick++; for (const [s, c] of this.on) { if (c.budget < 60) c.budget += 2; if (c.queue.length) { const q = c.queue; c.queue = []; for (const [m, t] of q) this.run(s, c, m, t); } }
    this.host.step(); if (this.tick % EVERY) return; this.flush(); const ev = this.out, all = this.tick % 30 === 0, cards = this.cards ? this.sim.list.map(card) : undefined, balls = this.balls(all), cars = this.cars(false); this.out = []; this.cards = false;
    const row = r => [r.id, r2(r.x), r2(r.y), r2(r.z), r2(r.dir), r2(r.speed), r2(r.yaw), (r.air ? 1 : 0) | (r.busy > 0 ? 2 : 0) | (r.low ? 4 : 0) | (r.climb ? 8 : 0) | (r.swim ? 16 : 0), TOOLKEYS.indexOf(r.tool), EMOTES.indexOf(r.emote), r2(r.vy)], rows = this.sim.list.filter(r => r.online).map(r => [r, row(r)]);
    for (const [s, c] of this.on) {
      const id = this.host.sessions.get(s), me = id && this.sim.get(id); if (this.sim.time - c.last > IDLE) { this.drop(s, 'idle'); continue; }
      const mine = ev.filter(e => PRIVATE.has(e.type) ? e.id === id : e.type === 'chat' ? me && Math.hypot(e.x - me.x, e.z - me.z) < 30 : BRIEF.has(e.type) && e.id !== id && e.by !== id ? me && Math.hypot(e.x - me.x, e.z - me.z) < 130 : !(PREDICTED.has(e.type) && e.id === id)), o = { t: 's', q: this.seq, time: r2(this.sim.time), p: (all || !me ? rows : rows.filter(([r]) => Math.hypot(r.x - me.x, r.z - me.z) < 190)).map(l => l[1]) };
      if (mine.length) o.ev = mine; if (cards) o.cards = cards; if (balls.length) o.b = balls; if (cars.length) o.c = cars; if (me && this.sim.wild) { const w = this.sim.wild.rows(me.x, me.z, 125, all); if (w.length) o.w = w; } if (me) { o.n = c.n + this.tick - c.at; o.me = this.me(me); } this.send(s, JSON.stringify(o));
    } this.sim.wild?.sent();
  }
  save() { return this.host.save(); }
}
export { STEP };
