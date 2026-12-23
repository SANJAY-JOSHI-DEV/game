// Fighting between players: weapons, health, knock-outs. Runs inside the simulation, so the server decides everything.
// The rules live in ./combat; this file joins them and carries what phones need to know. No graphics, no DOM.
import { hash } from './world.js';
import { WEAPONS, KEYS, HP, SAFE, num } from './combat/data.js';
import { Fight, fresh } from './combat/fight.js';
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export class Combat {
  constructor(sim) {
    this.sim = sim; this.remote = false; this.men = new Map(); this.n = 0; this.fight = new Fight(this); this.sentTo = new Map(); const F = this.fight;
    /** Commands from players: name → handler(r, c) that returns { ok } or { ok: false, why }. */
    this.orders = { attack: (r, c) => F.attack(r, c), reload: r => F.reload(r), weapon: (r, c) => F.draw(r, c), roll: (r, c) => F.roll(r, c), aim: (r, c) => this.aim(r, c) };
  }
  rnd() { return hash(this.sim.tick & 0xffff, ++this.n & 0xffff, 5171); }
  emit(e) { this.sim.emit(e); }
  /** Fighting state of a player; made when first needed. */
  of(r) { let p = this.men.get(r.id); if (!p) this.men.set(r.id, p = fresh()); return p; }
  aim(r, c) { const p = this.of(r), W = WEAPONS[p.w]; p.aim = Number.isFinite(c.f) && !!W?.mag && !r.car && !r.ko; p.face = p.aim ? Math.atan2(Math.sin(c.f), Math.cos(c.f)) : 0; return { ok: true }; }
  /** Which way the body looks while the feet go somewhere else, or null. */
  facing(r) { const p = this.men.get(r.id); return p?.aim ? p.face : r.turnT > this.sim.time ? r.face2 : null; }
  step() { if (this.remote) this.glide(); else this.fight.step(); }
  // ---- what a phone gets: own numbers and other fighters, when they change
  net(r) {
    const S = this.sim, t = S.time, p = this.of(r); let q = this.sentTo.get(r.id); if (!q || t - q.t > 3 || t < q.t) this.sentTo.set(r.id, q = { t, own: '', rest: '', full: t }); q.t = t; const all = t - q.full > 2; if (all) q.full = t; const o = {};
    const own = { h: Math.ceil(p.hp), w: KEYS.indexOf(p.w ?? null), g: KEYS.slice(1).map(k => (Array.isArray(p.guns[k]) ? p.guns[k] : p.guns[k] ? 1 : 0)), k: r.ko ? r2(r.ko - t) : 0, s: p.safe > t ? Math.ceil(p.safe - t) : 0, r: p.load ? r1(p.load - t) : 0 };
    const a = JSON.stringify(own); if (all || a !== q.own) { o.o = own; q.own = a; } const rest = []; for (const v of S.players.values()) if (v !== r && v.online) { const u = this.men.get(v.id); if (!u) continue; const f = (v.ko ? 1 : 0) | (u.aim || v.turnT > t ? 2 : 0) | (u.safe > t ? 4 : 0), w = KEYS.indexOf(u.w ?? null); if (f || w || u.hp < HP) rest.push([v.id, w, f, Math.ceil(u.hp)]); } const b = JSON.stringify(rest); if (all || b !== q.rest) { o.p = rest; q.rest = b; }
    return o.o || o.p ? o : null;
  }
  take(d, me) {
    const S = this.sim, t = S.time; if (d.o) {
      const q = d.o, p = this.of(me), was = p.w; p.hp = q.h; p.safe = q.s ? t + q.s : 0; const quick = t - (p.touch || -9) < .7; if (!quick) p.w = KEYS[q.w]; if (p.w) p.last = p.w; q.g.forEach((g, i) => { const k = KEYS[i + 1]; if (!g) { delete p.guns[k]; return; } if (Array.isArray(g) && quick && k === was && p.guns[k]) p.guns[k] = [Math.min(g[0], p.guns[k][0]) || g[0], g[1]]; else p.guns[k] = g; }); if (q.k && !me.ko) { me.roll = null; me.climb = null; } me.ko = q.k ? t + q.k : 0; if (me.ko) p.aim = false; if (!quick) p.load = q.r ? t + q.r : 0;
    }
    if (d.p) { const on = new Set(); for (const [id, w, f, h] of d.p) { const r = S.get(id); if (!r) continue; on.add(id); const p = this.of(r); p.w = KEYS[w]; p.hp = h; r.ko = f & 1 ? t + 9 : 0; p.aim = !!(f & 2); p.safe = f & 4 ? t + 3 : 0; } for (const [id, p] of this.men) if (id !== me.id && !on.has(id)) { const r = S.get(id); p.w = null; p.hp = HP; p.aim = false; p.safe = 0; if (r) r.ko = 0; } }
  }
  /** On the phone: a reload ends by itself, a picked tool puts the weapon away. */
  glide() {
    const S = this.sim, t = S.time, l = this.fight.swings; if (l.length) this.fight.swings = l.filter(s => s.t > t); for (const [id, p] of this.men) { const r = S.get(id); if (r && p.load && t >= p.load) { p.load = 0; const G = p.guns[p.w], W = WEAPONS[p.w]; if (G && W?.mag && G[0] < W.mag) { const n = Math.min(W.mag - G[0], G[1]); G[0] += n; G[1] -= n; } } if (r && p.w && r.tool !== 'hands' && t - (p.touch || -9) > .7) p.w = null; }
  }
  /** A phone does its own weapon moves at once; the server's answer follows. */
  guess(r, c) { const q = this.orders[c.t](r, c); if (q.ok) this.of(r).touch = this.sim.time; return q; }
  /** The server said no to something: believe its numbers again at once. */
  touchless() { for (const p of this.men.values()) p.touch = -9; }
  share() { return null; }
  save() { return { men: [...this.men].filter(([id]) => { const r = this.sim.get(id); return r && !r.bot && !r.botState; }).map(([id, p]) => [id, { guns: p.guns, last: p.last }]) }; }
  restore(s) {
    if (!Array.isArray(s?.men)) return; for (const e of s.men) { const [id, q] = Array.isArray(e) ? e : []; if (!q || typeof q !== 'object' || !this.sim.get(id)) continue; const p = fresh(); p.guns = { fists: 1 }; for (const [k, W] of Object.entries(WEAPONS)) { const g = q.guns && Object.hasOwn(q.guns, k) ? q.guns[k] : null; if (!g || k === 'fists') continue; p.guns[k] = W.mag ? (Array.isArray(g) ? [Math.round(num(g[0], 0, W.mag)), Math.round(num(g[1], 0, W.max))] : [W.mag, 0]) : 1; } p.last = p.guns[q.last] ? q.last : 'fists'; this.men.set(id, p); }
  }
}
export { SAFE };
