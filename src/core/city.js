// City life: weapons, fighting, traffic, walkers, police and missions. Runs inside the simulation, so the server decides everything.
// The parts live in ./city; this file joins them and carries what phones need to know. No graphics, no DOM.
import { hash } from './world.js';
import { Nav } from './path.js';
import { newCar, stance } from './car.js';
import { WEAPONS, KEYS, ST, HP, START, PURSE, SAFE, num } from './city/data.js';
import { Fight, fresh } from './city/fight.js';
import { Folk } from './city/folk.js';
import { Cars } from './city/cars.js';
import { Law, starsOf } from './city/law.js';
import { Jobs, JOBS, JOBKEYS } from './city/jobs.js';
const STEP = 1 / 30, SHOW = 105, FAR = 185, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
/** Where a car last seen as L is after T seconds. */
const guessCar = (L, T) => { const d = L.d + L.w * T, m = L.d + L.w * T / 2; return { x: L.x + Math.sin(m) * L.v * T, z: L.z + Math.cos(m) * L.v * T, d }; };
export class City {
  constructor(sim) {
    this.sim = sim; this.remote = false; this.men = new Map(); this.here = []; this.calm = 0; this.n = 0; this.folk = new Folk(this); this.cars = new Cars(this); this.fight = new Fight(this); this.law = new Law(this); this.jobs = new Jobs(this); this.sentTo = new Map(); this.busy = true;
    const F = this.fight, J = this.jobs;
    /** Commands from players: name → handler(r, c) that returns { ok } or { ok: false, why }. */
    this.orders = { attack: (r, c) => F.attack(r, c), reload: r => F.reload(r), weapon: (r, c) => F.draw(r, c), roll: (r, c) => F.roll(r, c), aim: (r, c) => this.aim(r, c), buy: (r, c) => J.buy(r, c), job: (r, c) => J.begin(r, c), quit: r => J.quit(r) };
  }
  rnd() { return hash(this.sim.tick & 0xffff, ++this.n & 0xffff, 5171); }
  emit(e) { this.sim.emit(e); }
  /** Fighting state of a player; made when first needed. */
  of(r) { let p = this.men.get(r.id); if (!p) this.men.set(r.id, p = fresh()); return p; }
  aim(r, c) { const p = this.of(r), W = WEAPONS[p.w]; p.aim = Number.isFinite(c.f) && !!W?.mag && !r.car && !r.ko; p.face = p.aim ? Math.atan2(Math.sin(c.f), Math.cos(c.f)) : 0; return { ok: true }; }
  /** Which way the body looks while the feet go somewhere else, or null. */
  facing(r) { const p = this.men.get(r.id); return p?.aim ? p.face : r.turnT > this.sim.time ? r.face2 : null; }
  step() {
    if (this.remote) { this.glide(); return; } const S = this.sim, t = S.tick; S.nav ||= new Nav(S); if (t % 10 === 1 || !this.here.length) { this.here = []; for (const r of S.players.values()) if (r.online && !r.bot) { this.of(r); this.here.push(r); } }
    if (!this.here.length && !this.folk.up.length && !this.cars.pool.some(p => p.car)) { this.fight.step(); return; } this.calm += STEP;
    if (t % 10 === 3) this.folk.fill(); else if (t % 10 === 5 && S.withCars) this.cars.fill(); else if (t % 60 === 7) this.law.fill();
    this.folk.step(); if (S.withCars) this.cars.step(); this.fight.step(); if (t % 3 === 0) { this.law.step(.1); this.jobs.step(.1); }
  }
  // ---- what a phone gets: own numbers when they change, people near by when they do something unexpected
  net(r) {
    const S = this.sim, t = S.time, p = this.of(r); let q = this.sentTo.get(r.id); if (!q || t - q.t > 3 || t < q.t) this.sentTo.set(r.id, q = { t, own: '', rest: '', folk: new Map(), cars: new Map(), full: t }); q.t = t; const all = t - q.full > 2; if (all) q.full = t; const o = {}, j = p.job;
    const own = { h: Math.ceil(p.hp), w: KEYS.indexOf(p.w ?? null), g: KEYS.slice(1).map(k => (Array.isArray(p.guns[k]) ? p.guns[k] : p.guns[k] ? 1 : 0)), m: p.money, l: starsOf(p), e: p.heat ? (p.eyes ? 1 : 0) : 0, k: r.ko ? r2(r.ko - t) : 0, s: p.safe > t ? Math.ceil(p.safe - t) : 0, r: p.load ? r1(p.load - t) : 0, n: JOBKEYS.map(k => Math.max(0, Math.ceil(((p.next[k] || 0) - t) / 5) * 5)) }; if (j) own.j = [JOBKEYS.indexOf(j.k), j.s, Math.ceil(j.t), Math.floor(j.n), j.need, j.x === null ? null : r1(j.x), j.x === null ? null : r1(j.z), j.r];
    const a = JSON.stringify(own); if (all || a !== q.own) { o.o = own; q.own = a; } const rest = []; for (const v of S.players.values()) if (v !== r && v.online) { const u = this.men.get(v.id); if (!u) continue; const f = (v.ko ? 1 : 0) | (u.aim || v.turnT > t ? 2 : 0) | (u.safe > t ? 4 : 0), w = KEYS.indexOf(u.w ?? null); if (f || w || u.hp < HP) rest.push([v.id, w, f, Math.ceil(u.hp)]); } const b = JSON.stringify(rest); if (all || b !== q.rest) { o.p = rest; q.rest = b; }
    const F = []; for (const n of this.folk.up) { if (Math.abs(n.x - r.x) > SHOW || Math.abs(n.z - r.z) > SHOW) continue; const L = q.folk.get(n.i), T = L ? t - L.t : 0, s = n.st | (KEYS.indexOf(n.arm ?? null) << 3); if (L && L.s === s && T < 1.9 && Math.hypot(L.x + Math.sin(L.d) * L.v * T - n.x, L.z + Math.cos(L.d) * L.v * T - n.z) < .32 && Math.abs(n.v - L.v) < .7 && Math.abs(Math.atan2(Math.sin(n.dir - L.d), Math.cos(n.dir - L.d))) < .3) continue; const h = n.hp < n.max ? Math.max(0, Math.ceil(n.hp / n.max * 9)) : 9, row = [n.i, r1(n.x), r1(n.z), r2(n.dir), r1(n.v), s]; if (h < 9) row.push(h); F.push(row); q.folk.set(n.i, { x: n.x, z: n.z, d: n.dir, v: n.v, s, t }); } if (F.length) o.f = F;
    const C = []; for (const [i, s] of this.cars.pool.entries()) { const c = s.car; if (!c?.npc || Math.abs(c.x - r.x) > FAR || Math.abs(c.z - r.z) > FAR) continue; const L = q.cars.get(i), T = L ? t - L.t : 0, f = (c.brake ? 1 : 0) | (c.siren ? 2 : 0) | c.tint << 2; if (L) { const e = guessCar(L, T); if (L.f === f && T < 1.9 && Math.hypot(e.x - c.x, e.z - c.z) < .22 && Math.abs(c.v - L.v) < .6 && Math.abs(Math.atan2(Math.sin(e.d - c.dir), Math.cos(e.d - c.dir))) < .05) continue; } C.push([i, r1(c.x), r1(c.z), r2(c.dir), r1(c.v), r2(c.steer), f]); q.cars.set(i, { x: c.x, z: c.z, d: c.dir, v: c.v, w: c.v * Math.tan(c.steer) / 2.6, f, t }); } if (C.length) o.c = C;
    return o.o || o.p || o.f || o.c ? o : null;
  }
  take(d, me) {
    const S = this.sim, t = S.time; if (d.o) {
      const q = d.o, p = this.of(me), was = p.w; p.hp = q.h; p.money = q.m; p.stars = q.l; p.eyes = !!q.e; p.next2 = q.n; p.safe = q.s ? t + q.s : 0; const quick = t - (p.touch || -9) < .7; if (!quick) p.w = KEYS[q.w]; if (p.w) p.last = p.w; q.g.forEach((g, i) => { const k = KEYS[i + 1]; if (!g) { delete p.guns[k]; return; } if (Array.isArray(g) && quick && k === was && p.guns[k]) { p.guns[k] = [Math.min(g[0], p.guns[k][0]) || g[0], g[1]]; } else p.guns[k] = g; }); if (q.k && !me.ko) { me.roll = null; me.climb = null; } me.ko = q.k ? t + q.k : 0; if (me.ko) p.aim = false; if (!quick) p.load = q.r ? t + q.r : 0;
      p.job = q.j ? { k: JOBKEYS[q.j[0]], s: q.j[1], t: q.j[2], n: q.j[3], need: q.j[4], x: q.j[5], z: q.j[6], r: q.j[7], got: t } : null;
    }
    if (d.p) { const on = new Set(); for (const [id, w, f, h] of d.p) { const r = S.get(id); if (!r) continue; on.add(id); const p = this.of(r); p.w = KEYS[w]; p.hp = h; r.ko = f & 1 ? t + 9 : 0; p.aim = !!(f & 2); p.safe = f & 4 ? t + 3 : 0; } for (const [id, p] of this.men) if (id !== me.id && !on.has(id)) { const r = S.get(id); p.w = null; p.hp = HP; p.aim = false; p.safe = 0; if (r) r.ko = 0; } }
    for (const [i, x, z, dir, v, s, h = 9] of d.f || []) { const n = this.folk.all[i - 1]; if (!n) continue; if (!n.on || Math.hypot(n.x - x, n.z - z) > 6) { n.on = true; Object.assign(n, { x, z, px: x, pz: z, y: S.floorAt(x, z), dir, pdir: dir }); n.py = n.y; if (!this.folk.up.includes(n)) this.folk.up.push(n); } Object.assign(n, { tx: x, tz: z, tdir: dir, v, st: s & 7, arm: KEYS[s >> 3], hp: n.max * h / 9, heard: t }); }
    for (const [i, x, z, dir, v, st, f] of d.c || []) { const s = this.cars.pool[i]; if (!s) continue; let c = S.cars.get(s.id); if (c && !c.npc) continue; if (!c || Math.hypot(c.x - x, c.z - z) > 12) { if (!c) { c = newCar(s.id, x, z, dir, f >> 2); S.cars.set(s.id, c); } Object.assign(c, { x, z, px: x, pz: z, y: S.floorAt(x, z), dir, pdir: dir }); c.y = c.py = stance(S, x, z, dir).y; } Object.assign(c, { npc: s.kind, tint: f >> 2, tx: x, tz: z, tdir: dir, v, aim: st, brake: !!(f & 1), siren: !!(f & 2), heard: t }); }
  }
  /** On the phone people keep walking the way they were last seen going, and slide to where they really are. */
  glide() {
    const S = this.sim, t = S.time; for (const n of [...this.folk.up]) { n.px = n.x; n.py = n.y; n.pz = n.z; n.pdir = n.dir; if (t - n.heard > 4.5 || n.heard - t > 5) { this.folk.sleep(n); continue; } const dx = Math.sin(n.tdir) * n.v * STEP, dz = Math.cos(n.tdir) * n.v * STEP; n.tx += dx; n.tz += dz; n.x += dx + (n.tx - n.x) * .14; n.z += dz + (n.tz - n.z) * .14; n.dir += Math.atan2(Math.sin(n.tdir - n.dir), Math.cos(n.tdir - n.dir)) * .22; n.speed = Math.abs(n.v); n.yaw = Math.atan2(Math.sin(n.dir - n.pdir), Math.cos(n.dir - n.pdir)) / STEP; const y = S.floorAt(n.x, n.z, n.y + 1); n.y += (y - n.y) * .4; }
    for (const s of this.cars.pool) { const c = S.cars.get(s.id); if (!c?.npc) continue; c.px = c.x; c.py = c.y; c.pz = c.z; c.pdir = c.dir; if (t - c.heard > 4.5 || c.heard - t > 5) { S.cars.delete(s.id); continue; } const w = c.v * Math.tan(c.aim) / 2.6 * STEP; c.tx += Math.sin(c.tdir + w / 2) * c.v * STEP; c.tz += Math.cos(c.tdir + w / 2) * c.v * STEP; c.tdir += w; c.steer += (c.aim - c.steer) * .3; const dx = Math.sin(c.tdir) * c.v * STEP, dz = Math.cos(c.tdir) * c.v * STEP; c.x += dx + (c.tx - c.x - dx) * .16; c.z += dz + (c.tz - c.z - dz) * .16; c.dir += Math.atan2(Math.sin(c.tdir - c.dir), Math.cos(c.tdir - c.dir)) * .22; const y = stance(S, c.x, c.z, c.dir, c.y).y; c.y += (y - c.y) * .5; }
    const l = this.fight.swings; if (l.length) this.fight.swings = l.filter(s => s.t > t); for (const [id, p] of this.men) { const r = S.get(id); if (r && p.load && t >= p.load) { p.load = 0; const G = p.guns[p.w], W = WEAPONS[p.w]; if (G && W?.mag && G[0] < W.mag) { const n = Math.min(W.mag - G[0], G[1]); G[0] += n; G[1] -= n; } } if (r && p.w && r.tool !== 'hands' && t - (p.touch || -9) > .7) p.w = null; }
  }
  /** A phone does its own weapon moves at once; the server's answer follows. */
  guess(r, c) { const f = this.orders[c.t]; if (!f || c.t === 'buy' || c.t === 'job' || c.t === 'quit') return { ok: true }; const q = f(r, c); if (q.ok) this.of(r).touch = this.sim.time; return q; }
  /** The server said no to something: believe its numbers again at once. */
  touchless() { for (const p of this.men.values()) p.touch = -9; }
  /** World state a phone gets when it joins a room (same form as save, without private things). */
  share() { return null; }
  save() { return { men: [...this.men].filter(([id]) => { const r = this.sim.get(id); return r && !r.bot && !r.botState; }).map(([id, p]) => [id, { money: p.money, guns: p.guns, last: p.last, done: p.done }]) }; }
  restore(s) {
    if (!Array.isArray(s?.men)) return; for (const e of s.men) { const [id, q] = Array.isArray(e) ? e : []; if (!q || typeof q !== 'object' || !this.sim.get(id)) continue; const p = fresh(); p.money = Math.round(num(q.money, 0, PURSE, START.money)); p.guns = { fists: 1 }; for (const [k, W] of Object.entries(WEAPONS)) { const g = q.guns && Object.hasOwn(q.guns, k) ? q.guns[k] : null; if (!g || k === 'fists') continue; p.guns[k] = W.mag ? (Array.isArray(g) ? [Math.round(num(g[0], 0, W.mag)), Math.round(num(g[1], 0, W.max))] : [W.mag, 0]) : 1; } p.last = p.guns[q.last] ? q.last : 'fists'; for (const k of Object.keys(JOBS)) if (Number.isFinite(q.done?.[k])) p.done[k] = Math.round(num(q.done[k], 0, 1e6)); this.men.set(id, p); }
  }
}
export { SAFE, ST };
