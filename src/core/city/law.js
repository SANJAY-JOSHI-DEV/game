// The police: crimes raise a wanted level, officers come on foot and by car, and the level falls again while they cannot see you.
import { CRIME, STARS, LOSE, OFFICERS, PATROL, ARREST, wrap } from './data.js';
import { roads, spots, sees } from './space.js';
const STEP = 1 / 30, BEAT = 6;
export const starsOf = p => Math.min(STARS, Math.max(0, Math.ceil(p.heat - 1e-6)) + 0);
export class Law {
  constructor(city) { this.c = city; this.sim = city.sim; }
  of(r) { return this.c.men.get(r.id); }
  /** Something against the law. It only counts when somebody saw it; a hit victim who can still talk is enough. */
  crime(r, what, v = null) {
    if (this.c.remote || !r || r.bot || r.role || r.ko) return; const p = this.c.of(r); if (!this.witness(r, v)) return; const was = starsOf(p); if (what === 'shot') { if (p.heat < 2) p.heat = Math.min(2, p.heat + CRIME.shot); } else p.heat = Math.min(STARS, p.heat + CRIME[what]); if (what === 'police') p.heat = Math.max(p.heat, 2);
    p.lost = 0; p.spot = { x: r.x, z: r.z }; const now = starsOf(p); if (now !== was) this.c.emit({ type: 'wanted', id: r.id, n: now, why: what }); p.call ||= this.sim.time + 1.5;
  }
  witness(r, v) { if (v && (v.role === 'officer' || v.npc || v.role && v.st !== 3 || v.bot && !v.ko)) return true; for (const n of this.c.folk.up) if (n !== v && n.role !== 'raider' && n.st !== 3 && Math.hypot(n.x - r.x, n.z - r.z) < 55) return true; for (const q of this.sim.players.values()) if (q !== r && q !== v && q.online && !q.ko && Math.hypot(q.x - r.x, q.z - r.z) < 45) return true; for (const s of this.c.cars.pool) if (s.car?.npc && Math.hypot(s.car.x - r.x, s.car.z - r.z) < 60) return true; return false; }
  heat(r, n) { const p = this.c.of(r); p.heat = Math.max(p.heat, n); p.lost = 0; p.spot = { x: r.x, z: r.z }; p.call = this.sim.time + 1; this.c.emit({ type: 'wanted', id: r.id, n: starsOf(p), why: 'job' }); }
  clear(r) { const p = this.c.of(r); if (p.heat) this.c.emit({ type: 'wanted', id: r.id, n: 0 }); p.heat = 0; p.lost = 0; p.call = 0; p.hold = 0; p.close = false; for (const n of this.c.folk.up) if (n.role === 'officer' && n.tgt === r.id) this.rest(n); for (const s of this.c.cars.pool) if (s.car?.npc === 2 && s.car.tgt === r.id) { s.car.tgt = null; s.car.siren = false; } }
  rest(n) { n.tgt = null; n.arm = null; n.st = 0; n.face = null; n.want = 0; n.path = null; n.way = roads(this.sim).ways[0]; n.wi = undefined; let b = 1e9; for (const w of roads(this.sim).ways) for (const p of w.p) { const d = Math.hypot(p.x - n.x, p.z - n.z); if (d < b) { b = d; n.way = w; } } n.go = 1; this.c.folk.next(n); }
  /** Ten times a second for everyone who is wanted. */
  watch(r, dt) {
    const p = this.c.of(r), S = this.sim; if (!p.heat || r.ko) return; const L = starsOf(p); let seen = false, near = 1e9;
    for (const n of this.c.folk.up) if (n.role === 'officer' && n.st !== 3) { const d = Math.hypot(n.x - r.x, n.z - r.z); if (n.tgt === r.id) near = Math.min(near, d); if (!seen && d < 55 && (n.tgt === r.id && n.clear || d < 40 && sees(S, n, r))) { seen = true; if (!n.tgt) n.tgt = r.id; } }
    if (!seen) for (const s of this.c.cars.pool) { const c = s.car; if (c?.npc === 2 && c.tgt === r.id && Math.hypot(c.x - r.x, c.z - r.z) < 60 && sees(S, c, r)) { seen = true; break; } }
    p.close = near < 12; p.eyes = seen; if (seen) { p.lost = 0; p.spot = { x: r.x, z: r.z }; } else { p.lost += dt; if (p.lost > LOSE[L]) { p.lost = 0; p.heat = L - 1; this.c.emit({ type: 'wanted', id: r.id, n: L - 1, why: 'lost' }); if (!p.heat) { this.clear(r); this.c.jobs.escaped(r); return; } } }
    // Standing next to an officer long enough means handcuffs, at the wheel of a standing car as well.
    const c = r.car && S.cars.get(r.car), slow = c ? Math.abs(c.v) < 2.5 : r.speed < 2.6; p.hold = near < (c ? 3.1 : ARREST.r) && slow && !(p.safe > S.time) ? (p.hold || 0) + dt : Math.max(0, (p.hold || 0) - dt * 2); if (p.hold > ARREST.time) { this.arrest(r, L); return; }
    if (S.time > (p.call || 0)) { p.call = S.time + 2.4; this.send(r, p, L); }
  }
  arrest(r, L) { const p = this.c.of(r), n = Math.min(p.money, ARREST.fine * L); p.money -= n; this.c.emit({ type: 'busted', id: r.id, n, x: r.x, z: r.z }); this.c.fight.knock(r, null, 'busted'); }
  /** Calls one more officer or car, always from out of sight. */
  send(r, p, L) {
    const S = this.sim, F = this.c.folk, on = F.up.filter(n => n.role === 'officer' && n.tgt === r.id && n.st !== 3).length, pool = this.c.cars.pool.filter(s => s.kind === 2), mine = pool.filter(s => s.car?.npc === 2 && s.car.tgt === r.id).length, at = p.spot;
    const idle = F.up.find(n => n.role === 'officer' && !n.tgt && n.st !== 3 && Math.hypot(n.x - at.x, n.z - at.z) < 90); if (idle && on < OFFICERS[L]) { idle.tgt = r.id; return; }
    if (S.withCars && mine < PATROL[L]) { const s = pool.find(s => !s.car || s.car.npc === 2 && !s.car.tgt); if (s?.car) { s.car.tgt = r.id; s.car.siren = true; s.car.crew ??= 2; return; } if (s) { const l = spots(roads(S), at.x, at.z, 65, 150); for (let i = 0; i < 8 && l.length; i++) { const q = l[Math.floor(this.c.rnd() * l.length)]; if (!this.c.cars.clear(q.x, q.z, 12) || !F.hidden(q.x, q.z, 60)) continue; const go = q.dx * (at.x - q.x) + q.dz * (at.z - q.z) > 0 ? 1 : -1, c = this.c.cars.onRoad(s, q, go, { tgt: r.id, siren: true, crew: 2 }); if (c) { c.v = 11; return; } } } }
    if (on < OFFICERS[L]) { const n = F.free('officer'); if (n) for (let i = 0; i < 10; i++) { const a = this.c.rnd() * 6.283, d = 32 + this.c.rnd() * 22, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d; if (F.can(n, x, z) && F.hidden(x, z, 28)) { F.wake(n, x, z, Math.atan2(at.x - x, at.z - z), { tgt: r.id }); return; } } }
  }
  officer(n) {
    const S = this.sim, r = n.tgt && S.get(n.tgt), p = r && this.c.men.get(r.id); if (!r || !r.online || r.ko || !p?.heat) { if (n.tgt) this.rest(n); this.c.folk.stroll(n); return; } const L = starsOf(p), d = Math.hypot(r.x - n.x, r.z - n.z), soft = L < 3 && !p.w;
    if (d > 95) { this.c.folk.sleep(n); return; } if (n.clear || d < 14 || p.eyes) this.c.folk.hunt(n, r, { gun: L >= 5 ? 'rifle' : L >= 3 || (L === 2 && (p.w === 'pistol' || p.w === 'rifle')) ? 'pistol' : null, reach: 26, w: 'fists', every: L >= 4 ? .9 : 1.25, soft: true });
    else { const q = p.spot || r, e = Math.hypot(q.x - n.x, q.z - n.z); n.st = 4; n.face = null; if (S.time > n.seenT) { n.seenT = S.time + .4; n.clear = d < 60 && sees(S, n, r); } if (e > 3) { n.want = 5; this.c.folk.way(n, q.x, q.z, e); } else { n.want = 1.4; if (S.time > (n.lookT || 0)) { n.lookT = S.time + 2; n.aim = this.c.rnd() * 6.283; } } } n.arm = L >= 5 ? 'rifle' : L >= 3 ? 'pistol' : n.arm === 'fists' ? null : n.arm; if (soft && d < 2.4) n.want = d < .95 ? 0 : 2.6;
  }
  /** A police car follows the roads to the last known place and lets two officers out when it is there. */
  drive(c) {
    const S = this.sim, C = this.c.cars, r = c.tgt && S.get(c.tgt), p = r && this.c.men.get(r.id); if (!r || !r.online || r.ko || !p?.heat || c.hp <= 0) { if (c.hp <= 0) { c.ai.th = c.v > 1 ? -1 : 0; c.ai.s = true; c.siren = false; if (this.c.folk.close(c.x, c.z) > 60) C.sleep(C.slot(c)); return; } c.siren = false; C.follow(c); return; }
    c.siren = true; const at = p.eyes ? r : p.spot || r, d = Math.hypot(at.x - c.x, at.z - c.z), ride = r.car && S.cars.get(r.car); if (d < 170) c.fade = 0; else if ((c.fade = (c.fade || 0) + .1) > 6) { C.sleep(C.slot(c)); return; }
    if (d < 15 && (!ride || Math.abs(ride.v) < 3)) { c.ai.th = c.v > .8 ? -1 : 0; c.ai.st = 0; c.ai.s = Math.abs(c.v) < 3; c.stuck = 0; if (Math.abs(c.v) < 1 && c.crew > 0 && S.time > (c.outT || 0)) { c.outT = S.time + .7; const n = this.c.folk.free('officer'); if (n) for (const e of [1.6, -1.6]) { const k = c.crew % 2 ? e : -e, x = c.x + Math.cos(c.dir) * k, z = c.z - Math.sin(c.dir) * k; if (this.c.folk.can({ y: c.y }, x, z)) { this.c.folk.wake(n, x, z, c.dir, { tgt: r.id }); c.crew--; break; } } } return; }
    if (d < 34) { C.steer(c, at.x, at.z, ride ? Math.min(20, Math.abs(ride.v) + 4) : 8, !!ride && d < 14); return; }
    if (S.tick > (c.planT || 0)) { c.planT = S.tick + BEAT * 5; let b = null, e = 1e9; for (const q of spots(roads(S), at.x, at.z, 0, 70)) { const f = Math.hypot(q.x - at.x, q.z - at.z); if (f < e) { e = f; b = q; } } c.goal = b; }
    if (!c.goal) { C.steer(c, at.x, at.z, 12); return; } c.i = C.index(c); const w = this.route(c.way, c.goal.w), to = w ? w.i : c.goal.i; if (w && Math.abs(c.i - w.i) < 3) { c.way = w.w; c.i = w.j; } const k = (w ? w.i : c.goal.i) - c.i; if (Math.abs(k) > 1) c.go = Math.sign(k); else if (!w) { C.steer(c, at.x, at.z, 9); return; } c.met = c.way.join.find(j => Math.abs(j.i - c.i) < 2) || c.met; C.follow(c, to === undefined ? 10 : 19);
  }
  /** The first junction on the way from one road to another, or null when it is the same road. */
  route(a, b) { if (a === b) return null; const from = new Map([[a, null]]), q = [a]; while (q.length) { const w = q.shift(); for (const j of w.join) if (!from.has(j.w)) { from.set(j.w, { w, j }); if (j.w === b) { let e = from.get(b); while (e.w !== a) e = from.get(e.w); return e.j; } q.push(j.w); } } return null; }
  /** One officer walks a beat in the village people are in. */
  fill() { const F = this.c.folk; if (F.up.some(n => n.role === 'officer')) return; const w = F.up.find(n => n.role === 'walker' && n.place && F.close(n.x, n.z) > 24); if (!w) return; const n = F.free('officer'); if (!n) return; for (let i = 0; i < 6; i++) { const a = this.c.rnd() * 6.283, x = w.place.x + Math.cos(a) * w.place.r * .7, z = w.place.z + Math.sin(a) * w.place.r * .7; if (F.can(n, x, z) && F.hidden(x, z, 24)) { F.wake(n, x, z, a, { place: w.place }); F.next(n); return; } } }
  step(dt) { for (const r of this.c.here) if (!r.bot) this.watch(r, dt); }
}
export { STEP, wrap };
