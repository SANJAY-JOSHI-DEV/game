// Traffic, police cars and the cars of missions. They are ordinary cars of the world with a computer at the wheel, so walls, water and slopes stop them too.
import { newCar, stance, room, CAR } from '../car.js';
import { deck, BRIDGES } from '../world.js';
import { CARS, clamp, wrap } from './data.js';
import { roads, spots } from './space.js';
const KEEP = 190, GRIP = 3.6;
export const TRAFFIC = 1, POLICE = 2, RUNNER = 3;
export class Cars {
  constructor(city) { this.c = city; this.sim = city.sim; this.pool = []; for (let i = 1; i <= CARS.traffic; i++) this.pool.push({ id: 't' + i, kind: TRAFFIC, i }); for (let i = 1; i <= CARS.police; i++) this.pool.push({ id: 'p' + i, kind: POLICE, i }); this.pool.push({ id: 'r1', kind: RUNNER, i: 1 }, { id: 'r2', kind: RUNNER, i: 2 }); }
  static own(id) { return /^[tpr]\d/.test(id); }
  get up() { return this.pool.filter(p => p.car).map(p => p.car); }
  wake(slot, x, z, dir, o = {}) { const S = this.sim, c = newCar(slot.id, x, z, dir, slot.kind === POLICE ? 4 : slot.i % 6, 0); c.y = c.py = stance(S, x, z, dir).y; Object.assign(c, { npc: slot.kind, ai: { th: 0, st: 0, s: true }, hp: 100, top: 9.5 + (slot.i * 7 % 5) * .7, stuck: 0, rev: 0, siren: false, scared: 0, lane: 1.02 }, o); slot.car = c; S.cars.set(c.id, c); return c; }
  sleep(slot) { const c = slot.car; if (!c) return; if (!c.npc) { this.sim.emit({ type: 'cargone', c: c.id }); if (c.driver) return; } this.sim.cars.delete(c.id); slot.car = null; }
  slot(c) { return this.pool.find(p => p.car === c); }
  clear(x, z, R = 9) { for (const c of this.sim.cars.values()) if (Math.hypot(c.x - x, c.z - z) < R) return false; for (const r of this.sim.players.values()) if (r.online && Math.hypot(r.x - x, r.z - z) < R) return false; return true; }
  /** Puts cars on roads out of sight and takes them away again when everybody has left. */
  fill() {
    const H = this.c.here, t = this.sim.time; for (const s of this.pool) { const c = s.car; if (!c) continue; const d = this.c.folk.close(c.x, c.z); if (c.npc === 0) { if (c.driver) c.left = t; else if (t - (c.left || 0) > 45 && d > 60 || d > 260) this.sleep(s); continue; } if (c.npc !== RUNNER && (d > KEEP || c.stuck > 14 && d > 30 && this.c.folk.hidden(c.x, c.z, 30) || c.stuck > 45)) this.sleep(s); }
    if (!H.length) return; const s = this.pool.find(p => p.kind === TRAFFIC && !p.car); if (!s) return; const r = H[Math.floor(this.c.rnd() * H.length)], first = this.c.calm < 4, l = spots(roads(this.sim), r.x, r.z, first ? 35 : 80, 160);
    for (let i = 0; i < 6 && l.length; i++) { const p = l[Math.floor(this.c.rnd() * l.length)], g = this.c.rnd() < .5 ? 1 : -1; if (p.i < 4 || p.i > p.w.p.length - 5 || !this.clear(p.x, p.z, 16) || !first && !this.c.folk.hidden(p.x, p.z, 75)) continue; const c = this.onRoad(s, p, g); if (c) { c.v = 7; return; } }
  }
  /** The bridge at a place, `m` metres of approach included. */
  bridge(x, z, m = 0) { return BRIDGES.find(b => { const u = (x - b.x) * b.ux + (z - b.z) * b.uz, v = (x - b.x) * b.uz - (z - b.z) * b.ux; return Math.abs(u) < b.len / 2 + m && Math.abs(v) < b.w / 2 + 2; }); }
  /** Somebody on foot on a bridge goes first. */
  walked(b) { for (const r of this.c.here) if (!r.car && this.bridge(r.x, r.z, 1) === b) return true; return false; }
  onRoad(slot, p, go, o) { if (this.bridge(p.x, p.z, 8)) return null; const x = p.x + p.dz * go * 1.02, z = p.z - p.dx * go * 1.02, dir = Math.atan2(p.dx * go, p.dz * go); const probe = { ...newCar('x', x, z, dir), y: this.sim.g.at(x, z) }; if (room(this.sim, probe, x, z, dir) < 0) return null; return this.wake(slot, x, z, dir, { way: p.w, i: p.i, go, ...o }); }
  // ---- driving
  step() { const S = this.sim; for (const s of this.pool) { const c = s.car; if (!c?.npc) continue; if ((S.tick + s.i * 2 + s.kind) % 3 === 0) { if (c.npc === POLICE) this.c.law.drive(c); else this.follow(c); } } this.meet(); }
  /** Nearest point index of the way the car is on: looked for close by first, everywhere when lost. */
  index(c) { const P = c.way.p; let b = 1e9, k = c.i; const see = j => { const d = Math.hypot(P[j].x - c.x, P[j].z - c.z); if (d < b) { b = d; k = j; } }; for (let j = Math.max(0, c.i - 6); j <= Math.min(P.length - 1, c.i + 6); j++) see(j); if (b > 25) for (let j = 0; j < P.length; j++) see(j); return k; }
  /** Keeps to the lane: aims at a point ahead, slows for bends, people, cars and the end of the road. */
  follow(c, top = c.scared > this.sim.time ? c.top * 1.7 : c.top) {
    let P = c.way.p, k = c.i = this.index(c);
    for (const q of c.way.join) if (Math.abs(q.i - k) < 2 && c.met !== q) { c.met = q; if (this.c.rnd() < .55) { const d = q.w.p[q.j], dot = d.dx * Math.sin(c.dir) + d.dz * Math.cos(c.dir), L = q.w.p.length, from = c.way; let go = dot >= 0 ? 1 : -1; if (go > 0 && q.j > L - 8) go = -1; else if (go < 0 && q.j < 8) go = 1; c.way = q.w; c.i = k = q.j; c.go = go; c.met = q.w.join.find(e => e.w === from); P = c.way.p; break; } }
    const left = c.go > 0 ? P.length - 1 - k : k, v = Math.max(0, c.v); if (left < 3) c.go *= -1;
    const j = clamp(k + Math.max(2, Math.round((4.5 + v * .62) / 3)) * c.go, 0, P.length - 1), p = P[j], side = c.pass > this.sim.time ? -1.25 : 1, off = c.lane * (deck(p.x, p.z) !== null ? 1 : side), x = p.x + p.dz * c.go * off, z = p.z - p.dx * c.go * off;
    let want = top; const far = Math.min(10, 2 + Math.round(v * v / 24)); for (let q = 0; q <= far; q += 2) { const a = P[clamp(k + q * c.go, 0, P.length - 1)], e = P[clamp(k + (q + 3) * c.go, 0, P.length - 1)], turn = Math.abs(wrap(Math.atan2(e.dx, e.dz) - Math.atan2(a.dx, a.dz))); if (turn > .05) want = Math.min(want, Math.sqrt((c.npc === RUNNER ? 5.5 : GRIP) * 9 / turn + Math.max(0, q * 3 - 3) * 6)); } if (left < 12) want = Math.min(want, 2.5 + left * .8);
    if (c.npc === TRAFFIC && !this.bridge(c.x, c.z, 2.5)) for (let q = 1; q < 7; q++) { const a = P[clamp(k + q * c.go, 0, P.length - 1)], b = this.bridge(a.x, a.z, 2); if (b) { if (c.stuck > 8) c.brave = this.sim.time + 14; if (!(c.brave > this.sim.time) && this.walked(b)) want = Math.min(want, q < 2 ? 0 : (q - 1) * 1.6); break; } }
    this.steer(c, x, z, want);
  }
  /** Turns the wheel towards a point and chooses gas or brake for `want` m/s, minding whatever is in front. */
  steer(c, x, z, want, bold = false) {
    const A = c.ai, d = Math.hypot(x - c.x, z - c.z) || 1, e = wrap(Math.atan2(x - c.x, z - c.z) - c.dir), v = c.v, lock = .58 / (1 + (v / 13) ** 2) + .035; A.st = clamp(Math.atan(2 * CAR.base * Math.sin(clamp(e, -1.5, 1.5)) / Math.max(3.5, Math.min(d, 14))) * 1.15 / lock, -1, 1); if (Math.abs(e) > 1) want = Math.min(want, 3.2); else if (Math.abs(e) > .45) want = Math.min(want, 5.5);
    const block = bold ? 1e9 : this.gap(c); if (block < 40) want = Math.min(want, block < 2.6 ? 0 : Math.sqrt(9 * (block - 2.2))); c.held = block < 5;
    const T = this.sim.time; if (c.rev > T) { A.th = -1; A.st = -A.st; A.s = false; return; } if (want < .3) { A.th = v > 1.2 ? -1 : 0; A.s = v < 2.5; } else { A.s = false; A.th = v < want - .2 ? clamp((want - v) * .6, .25, 1) : v > want + .6 ? -clamp((v - want) * .4, .15, 1) : 0; }
    if (Math.abs(v) < .4) { c.stuck += .1; if (want > .3 && c.stuck > 1.2 && T > (c.revT || 0)) { c.rev = T + 1.1; c.revT = T + 3.5; } if (c.held && c.npc !== POLICE && T > (c.pass || 0) + 2) { if (c.stuck > 11) { c.go *= -1; c.stuck = 3; c.pass = T; } else if (c.stuck > 3.5) { c.rev = T + 1.5; c.revT = T + 5; c.pass = T + 6.5; } } if (c.held && c.npc === TRAFFIC && c.stuck > 4 && T > (c.honk || 0)) { c.honk = T + 7; this.sim.emit({ type: 'horn', id: 0, x: c.x, z: c.z }); } } else if (Math.abs(v) > 1.5) c.stuck = 0;
  }
  /** Free metres in front of the bumper: people, cars, animals. */
  gap(c) {
    const S = this.sim, s = Math.sin(c.dir), k = Math.cos(c.dir), bend = Math.tan(c.steer) / CAR.base * .5, R = 9 + c.v * c.v / 9; let b = 1e9; const see = (x, z, r, vx = 0, vz = 0) => { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > R + 4 || Math.abs(dz) > R + 4) return; const u = dx * s + dz * k, q = dx * k - dz * s; if (u < 1 || u > R + 4) return; const lat = q - bend * u * u, m = CAR.wid / 2 + r + .25, side = lat + (vx * k - vz * s) * Math.min(1.2, u / Math.max(3, c.v)); if (Math.abs(lat) < m || Math.abs(side) < m && Math.abs(lat) < m + 1.5) b = Math.min(b, u - CAR.len / 2 - r); };
    for (const r of S.players.values()) if (r.online && !r.car) see(r.x, r.z, .35, Math.sin(r.dir) * r.speed, Math.cos(r.dir) * r.speed); for (const n of this.c.folk.up) see(n.x, n.z, .35, Math.sin(n.dir) * n.v, Math.cos(n.dir) * n.v);
    for (const o of S.cars.values()) if (o !== c) { const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > R + 6 || Math.abs(dz) > R + 6) continue; if (Math.abs(o.v) > 1 && Math.cos(o.dir - c.dir) < -.6 && Math.abs(dx * k - dz * s) > 1.5) continue; for (const e of [0, 1.2, -1.2]) see(o.x + Math.sin(o.dir) * e, o.z + Math.cos(o.dir) * e, .95); }
    if (S.wild) for (const a of S.wild.near(c.x, c.z, R + 3)) see(a.x, a.z, .6); return b;
  }
  // ---- contact: cars push each other, people are pushed aside
  meet() {
    const S = this.sim, l = [...S.cars.values()], O = [1.25, 0, -1.25];
    for (let i = 0; i < l.length; i++) { const a = l[i]; if (Math.abs(a.v) > 1.5) this.people(a); for (let j = i + 1; j < l.length; j++) {
      const b = l[j]; if (Math.abs(a.x - b.x) > 4.6 || Math.abs(a.z - b.z) > 4.6 || Math.abs(a.y - b.y) > 1.6 || !(a.v || b.v || a.s || b.s)) continue; let w = 0, nx = 0, nz = 0; for (const p of O) for (const q of O) { const dx = b.x + Math.sin(b.dir) * q - a.x - Math.sin(a.dir) * p, dz = b.z + Math.cos(b.dir) * q - a.z - Math.cos(a.dir) * p, d = Math.hypot(dx, dz) || .01, o = CAR.wid * .97 - d; if (o > w) { w = o; nx = dx / d; nz = dz / d; } } if (w <= 0) continue;
      const da = Math.sin(a.dir) * nx + Math.cos(a.dir) * nz, db = Math.sin(b.dir) * nx + Math.cos(b.dir) * nz, f = da * a.v - db * b.v; for (const [c, k] of [[a, -1], [b, 1]]) { const x = c.x + nx * k * w * .5, z = c.z + nz * k * w * .5; if (room(S, c, x, z, c.dir) >= 0 && S.carDry(x, z, c)) { c.x = x; c.z = z; } } if (f <= .2) continue;
      a.v -= da * f * .6; b.v += db * f * .6; a.s = clamp(a.s - (Math.cos(a.dir) * nx - Math.sin(a.dir) * nz) * f * .35, -5, 5); b.s = clamp(b.s + (Math.cos(b.dir) * nx - Math.sin(b.dir) * nz) * f * .35, -5, 5);
      if (f > 2.5 && !(a.crashT > S.time)) { a.crashT = b.crashT = S.time + .4; S.emit({ type: 'crash', c: a.id, id: a.driver || b.driver || 0, x: r1(a.x + nx), z: r1(a.z + nz), f: Math.min(1, f / 14) }); const A = S.get(a.driver), B = S.get(b.driver); this.ram(a, B, f); this.ram(b, A, f); }
    } }
  }
  ram(c, by, f) { if (c.npc) { c.scared = this.sim.time + 8; c.hp -= f * 3.2; } if (by && !by.bot && c.npc === POLICE) this.c.law.crime(by, 'ram', c); if (c.npc === RUNNER && by) this.c.jobs.rammed(c, by); }
  people(c) { const S = this.sim, v = Math.hypot(c.v, c.s), r = S.get(c.driver); for (const n of this.c.folk.up) { if (n.st === 3 || Math.abs(n.x - c.x) > 3 || Math.abs(n.z - c.z) > 3 || Math.abs(n.y - c.y) > 1.6 || S.carGap(n.x, n.z, n) > .1) continue; const s = Math.sin(c.dir), k = Math.cos(c.dir), u = (n.x - c.x) * k - (n.z - c.z) * s, d = u >= 0 ? 1 : -1, q = CAR.wid / 2 + .5 - Math.abs(u); for (const e of [q, q + .8]) { const x = n.x + k * d * e, z = n.z - s * d * e; if (this.c.folk.can(n, x, z)) { n.x = x; n.z = z; break; } } if (v > 5 && r) this.c.fight.hurt(n, v * 5.5, r, { a: Math.atan2(k * d, -s * d), w: 'car', push: Math.min(5, v * .4) }); else if (n.role === 'walker' && n.st < 2) this.c.folk.run(n, c.x, c.z); } }
  /** Someone on foot was hit by a car the rules already moved aside. */
  struck(p, c, v) { if (v < 7 || p.bumpT > this.sim.time || c.npc && c.npc !== POLICE) return; p.bumpT = this.sim.time + 1; const r = this.sim.get(c.driver); if (r || c.npc) this.c.fight.hurt(p, (v - 5) * 3.4, r || null, { a: c.dir, w: 'car' }); }
  hit(c, dmg, by) { const r = c.driver && this.sim.get(c.driver); if (c.npc) { c.hp -= dmg * .8; c.scared = this.sim.time + 10; if (c.npc === POLICE && by && !by.role && !by.bot) this.c.law.crime(by, 'police', c); if (c.npc === RUNNER && by && !by.role) this.c.jobs.rammed(c, by); } else if (r && r !== by) this.c.fight.hurt(r, dmg * .3, by, { w: 'car' }); }
  /** Taking the wheel of a car somebody else drives. The driver gets out and runs. Returns why not, or null. */
  steal(c, r) {
    if (c.npc === RUNNER) return 'The door is locked'; if (c.npc === POLICE && this.c.law.of(r)?.close) return 'The police are too close';
    if (c.npc === TRAFFIC) { const n = this.c.folk.free('walker') || this.c.folk.up.find(q => q.role === 'walker' && this.c.folk.close(q.x, q.z) > 40); if (n) { if (n.on) this.c.folk.sleep(n); for (const e of [1.6, -1.6]) { const x = c.x + Math.cos(c.dir) * e, z = c.z - Math.sin(c.dir) * e; if (Math.hypot(x - r.x, z - r.z) > .8 && this.c.folk.can({ y: c.y }, x, z)) { this.c.folk.wake(n, x, z, c.dir, { way: c.way, go: c.go || 1, side: 1 }); this.c.folk.run(n, r.x, r.z); break; } } } this.c.law.crime(r, 'steal'); } else this.c.law.crime(r, 'police');
    c.npc = 0; c.siren = false; c.ai = null; c.left = this.sim.time; return null;
  }
}
const r1 = v => Math.round(v * 10) / 10;
