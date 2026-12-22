// The phone's side of an online room. It offers the same calls as the solo Host (join, message, step), keeps a copy of the world that
// follows the server, moves your own character at once and gently corrects it, and shows everyone else a moment behind.
import { Sim, STEP, cleanLook } from '../core/sim.js';
import { PROTOCOL, EMOTES, TOOLKEYS } from '../core/room.js';
import { maxHp } from '../core/build.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), LATE = .16;
export const niceCode = c => `${c.slice(0, 3)} ${c.slice(3)}`;
const ask = async (path, o) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(path, { ...o, signal: c.signal }); return r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); } };
/** Is there a room server behind this copy of the game? */
export const hasServer = async () => (await ask('/api/ok'))?.game === 'kabza-kar';
export const newRoom = async () => (await ask('/api/room', { method: 'POST' }))?.code || null;
export const roomInfo = code => ask(`/api/room/${code}`);
const WHY = { old: 'The game was updated. Reload the page', full: 'This room is full', gone: 'No room with this code', elsewhere: 'You joined from another tab or phone', idle: 'You were away for 10 minutes', flood: 'The connection was closed' };

export class Remote {
  constructor(code, store) { this.code = code; this.store = store; this.key = `room.${code}`; this.token = store.get(this.key); this.online = true; this.id = null; this.n = 0; this.hist = []; this.snaps = []; this.inbox = []; this.seq = 0; this.state = 'connecting'; this.wait = new Map(); this.sent = { a: 0, m: 0, s: false, at: -9 }; this.tries = 0; }
  /** First connection: resolves once the world has arrived. */
  start() { return new Promise((ok, no) => { this.first = { ok, no }; this.connect(); setTimeout(() => no(new Error('The room did not answer')), 15000); }); }
  connect() {
    const s = this.ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/room/${this.code}/ws`); this.heard = performance.now(); s.onopen = () => s.send(JSON.stringify({ t: 'open', v: PROTOCOL, token: this.token, since: this.sim ? this.seq : undefined, epoch: this.epoch }));
    s.onmessage = e => { if (s !== this.ws) return; this.heard = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } this.receive(m); }; s.onclose = e => { if (s === this.ws) this.lost(e.reason); };
  }
  lost(why) {
    this.ws = null; if (this.state === 'left') return; if (WHY[why]) { this.state = 'closed'; this.first?.no(new Error(WHY[why])); this.first = null; this.onState?.('closed', WHY[why]); return; } this.state = 'connecting'; if (this.sim) this.onState?.('connecting');
    if (++this.tries > (this.sim ? 40 : 3)) { this.first?.no(new Error('Could not reach the room')); this.state = 'closed'; this.onState?.('closed', 'Could not reach the room. Check your internet'); return; } this.timer = setTimeout(() => this.connect(), Math.min(5000, 300 * 1.6 ** this.tries));
  }
  receive(m) {
    if (m.t === 'world' && this.sim) { this.onState?.('reload'); return; }
    if (m.t === 'world') { const s = this.sim = new Sim(m.world); s.drain(); s.balls.clear(); for (const [id, x, y, z] of m.balls) s.balls.set(id, { id, x, y, z, px: x, py: y, pz: z, tx: x, ty: y, tz: z, vx: 0, vy: 0, vz: 0 }); this.seq = m.seq; this.epoch = m.epoch; this.cards(m.cards); }
    if (m.t === 'world' || m.t === 'more') { this.known = m.known; this.tries = 0; this.state = 'open'; if (m.t === 'more') { this.seq = m.seq; this.cards(m.cards); this.inbox.push(...m.ev.filter(e => e.type !== 'chat' && e.type !== 'alarm')); this.sim.time = m.time; if (this.id) this.tx({ t: 'join', token: this.token }); } this.first?.ok(this); this.first = null; this.onState?.('open'); return; }
    if (m.t === 'joined') { if (m.ok) { this.id = m.id; this.token = m.token; this.store.set(this.key, m.token); if (m.card) this.cards([m.card]); this.mine(m.me, true); this.hist = []; this.sent.at = -999; } this.joining?.(m); this.joining = null; return; }
    if (m.t === 'no') { this.wait.clear(); this.inbox.push({ type: 'no', id: this.id, why: m.why, of: m.of }); return; }
    if (m.t !== 's' || !this.sim) return; this.seq = m.q; if (m.cards) this.cards(m.cards); if (m.ev) this.inbox.push(...m.ev); if (m.b) for (const [id, x, y, z] of m.b) { const b = this.sim.balls.get(id); if (b) Object.assign(b, { tx: x, ty: y, tz: z }); else this.sim.balls.set(id, { id, x, y, z, px: x, py: y, pz: z, tx: x, ty: y, tz: z }); }
    if (Math.abs(this.sim.time - m.time) > .4) this.sim.time = m.time; this.snaps.push({ time: m.time, p: new Map(m.p.map(r => [r[0], r])) }); if (this.snaps.length > 12) this.snaps.shift(); if (m.me && this.id) { this.mine(m.me); this.correct(m.n, m.me); }
  }
  cards(l) { const S = this.sim; for (const c of l) { let r = S.players.get(c.id); if (!r) { S.add({ ...c, bot: null, x: c.home.x, z: c.home.z }); S.drain(); for (const [k, b] of S.balls) if (b.tx === undefined) S.balls.delete(k); r = S.players.get(c.id); r.online = false; } const was = [r.name, r.color, r.look?.person].join(); Object.assign(r, { name: c.name, bot: c.bot, botState: null, color: c.color, look: cleanLook(c.look), home: c.home, allow: c.allow }); if (r.online !== c.online && c.online) r.fresh = true; r.online = c.online; if (was !== [r.name, r.color, r.look.person].join()) this.inbox.push({ type: 'look', id: r.id }); } }
  mine(m, all) { const r = this.sim.get(this.id); if (!r || !m) return; r.inv = m.inv; r.goal = m.goal; r.score = m.score; r.contest = m.contest; if (all) Object.assign(r, { x: m.x, y: m.y, z: m.z, px: m.x, py: m.y, pz: m.z, dir: m.dir, pdir: m.dir, tool: m.tool, speed: 0, vy: 0, air: false }); }
  /** Compares where the server says I was with where I thought I was at that moment. */
  correct(n, m) {
    const r = this.sim.get(this.id); let h = this.hist[n % 256]; if (!h || h.n !== n) { if (n <= this.n || r.speed > .01) return; h = r; } // a slow phone that stands still compares with now
    const x = m.x - h.x, y = m.y - h.y, z = m.z - h.z, d = Math.hypot(x, z); if (d > 3 || Math.abs(y) > 2.5) { Object.assign(r, { x: m.x, y: m.y, z: m.z, px: m.x, py: m.y, pz: m.z }); this.hist = []; return; }
    if (d < (r.speed > .1 ? .3 : .02)) return; const k = r.speed > .1 ? .12 : .25; for (const q of [r, ...this.hist]) if (q) { q.x += x * k; q.z += z * k; } r.px += x * k; r.pz += z * k;
  }
  // ---- the same calls as Host
  tx(m) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; }
  join(_, o) { return new Promise(ok => { this.joining = ok; if (!this.tx({ t: 'join', ...o, token: this.token })) ok({ ok: false, why: 'No connection to the room' }); setTimeout(() => ok({ ok: false, why: 'The room did not answer' }), 8000); }); }
  message(_, m) {
    const r = this.sim.get(this.id); if (!r) return { ok: false, why: 'Join first' }; if (m.t === 'input') { this.sim.input(r.id, m); const q = this.sent, a = r.want.a, d = Math.abs(wrap(a - q.a)), t = this.n - q.at, stop = (r.want.m > .08) !== (q.m > .08) || r.want.s !== q.s || r.want.c !== q.c; if (stop || (r.want.m > .08 && t >= 3 && (d > .02 || Math.abs(r.want.m - q.m) > .03)) || t > 150) { Object.assign(q, { a, m: r.want.m, s: r.want.s, c: r.want.c, at: this.n }); this.tx({ t: 'input', a: Math.round(a * 1000) / 1000, m: Math.round(r.want.m * 100) / 100, s: r.want.s, c: r.want.c, n: this.n }); } return { ok: true }; }
    if (this.state !== 'open') return { ok: false, why: 'Reconnecting to the room' }; let q = { ok: true };
    if (m.t === 'jump' || m.t === 'tool' || m.t === 'emote') q = this.sim.command(r.id, m); else if (m.t === 'act' || m.t === 'pick') { q = this.sim.command(r.id, m); r.act = null; } else if (m.t === 'build') { const p = this.sim.plan(r, m); if (p.why) q = { ok: false, why: p.why }; } else if (m.t === 'block' || m.t === 'mine') { const k = `${m.t}${m.x},${m.y},${m.z}`, w = m.t === 'block' && this.sim.planBlock(r, m); if (w) q = { ok: false, why: w }; else if (this.wait.get(k) > this.n) q = { ok: false, why: 'Busy' }; else this.wait.set(k, this.n + (m.t === 'block' ? 30 : 6)); if (this.wait.size > 60) this.wait.clear(); } else if (m.t === 'say') { if (r.said > this.sim.time) q = { ok: false, why: 'One message at a time' }; else r.said = this.sim.time + 1; }
    if (q.ok) this.tx(m); return q;
  }
  step() {
    const S = this.sim, me = S.get(this.id); this.n++; S.time += STEP; if (this.ws?.readyState === 1 && performance.now() - this.heard > 7000) { const w = this.ws; this.ws = null; w.onclose = null; w.close(); this.lost(''); }
    if (me) { me.px = me.x; me.py = me.y; me.pz = me.z; me.pdir = me.dir; if (me.busy > 0) me.busy -= STEP; if (this.state === 'open') { S.walk(me); this.hist[this.n % 256] = { n: this.n, x: me.x, y: me.y, z: me.z }; } else me.speed = 0; }
    // everyone else: a point a little in the past, between two reports
    const L = this.snaps, last = L[L.length - 1]; if (last) { this.play = Math.abs((this.play ?? -9) - (last.time - LATE)) > .5 ? last.time - LATE : this.play + STEP * (this.play > last.time - LATE ? .92 : 1.06); let i = L.length - 1; while (i > 0 && L[i].time > this.play) i--; const a = L[i], b = L[Math.min(i + 1, L.length - 1)], k = b === a ? 0 : Math.min(1, Math.max(0, (this.play - a.time) / (b.time - a.time)));
      for (const r of S.players.values()) { if (r.id === this.id) continue; r.px = r.x; r.py = r.y; r.pz = r.z; r.pdir = r.dir; const p = a.p.get(r.id) || b.p.get(r.id), q = b.p.get(r.id) || p; if (!p) continue; const mix = j => p[j] + (q[j] - p[j]) * k; r.x = mix(1); r.y = mix(2); r.z = mix(3); r.dir = wrap(p[4] + wrap(q[4] - p[4]) * k); r.speed = mix(5); r.yaw = mix(6); r.air = !!(q[7] & 1); r.busy = q[7] & 2 ? .5 : 0; r.low = !!(q[7] & 4); r.tool = TOOLKEYS[q[8]] || 'hands'; r.emote = EMOTES[q[9]] || null; r.vy = q[10]; if (r.fresh || Math.hypot(r.x - r.px, r.z - r.pz) > 3) { r.px = r.x; r.py = r.y; r.pz = r.z; r.pdir = r.dir; r.fresh = false; } } }
    for (const b of S.balls.values()) { b.px = b.x; b.py = b.y; b.pz = b.z; const k = Math.hypot(b.tx - b.x, b.tz - b.z) > 6 ? 1 : .3; b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; b.z += (b.tz - b.z) * k; }
    const l = this.inbox; this.inbox = []; for (const e of l) { this.apply(e); S.emit(e); }
  }
  /** Brings the copy of the world up to date with one event from the server. */
  apply(e) {
    const S = this.sim; if (e.type === 'claim') for (let i = 0; i < e.cells.length; i += 2) S.land.set(e.cells[i], e.cells[i + 1], e.id); if (e.type === 'block') { S.blocks.set(e.x, e.y, e.z, { t: e.b, o: e.id, h: 0 }); this.wait.delete(`block${e.x},${e.y},${e.z}`); } if (e.type === 'mine' && e.done) S.blocks.del(e.x, e.y, e.z);
    if (e.ground) { const box = new Map(); for (let i = 0; i < e.ground.length; i += 3) box.set(e.ground[i] + ',' + e.ground[i + 1], e.ground[i + 2]); for (let z = e.box.z0; z <= e.box.z1; z++) for (let x = e.box.x0; x <= e.box.x1; x++) { const d = (box.get(x + ',' + z) || 0) - S.g.delta(x, z); if (Math.abs(d) > 5e-4) S.g.shift(x, z, d); } S.g.version++; }
    if (e.type === 'build') { const s = e.s; s.max = maxHp(s); if (!S.builds.has(s.id)) { S.builds.set(s.id, s); S.index(s); } } if (e.type === 'remove') { const s = S.builds.get(e.s.id); if (s) { S.drop(s); e.s = s; } } for (const k of ['damage', 'repair']) if (e[k]) { const s = S.builds.get(e[k].id); if (s) { s.hp = e[k].hp; e[k] = s; if (e.broken) S.drop(s); } else { delete e[k]; delete e.broken; } }
    if (e.type === 'got') S.gone.set(e.lie, S.time); if (e.type === 'back') S.gone.delete(e.lie); if (e.type === 'hit' && e.done && e.item) S.gone.set(e.item.id, S.time); if (e.type === 'regrow') S.gone.delete(e.item.id);
  }
  leave() { this.id = null; this.state = 'left'; clearTimeout(this.timer); this.ws?.close(); this.ws = null; }
  setBots() {} recolour() {} get humans() { return this.sim.list.filter(r => !r.bot); }
}
