// Missions: six small stories with a start marker, steps, a reward and a way to fail. Also where the shops are.
import { PLACES, hash } from '../world.js';
import { FOLK, WEAPONS, PURSE } from './data.js';
import { roads, spots } from './space.js';
const no = why => ({ ok: false, why }), yes = o => ({ ok: true, ...o });
export const JOBS = {
  parcel: { name: 'Parcel Run', about: 'Take a parcel across the valley by car', pay: 120, time: 150, dist: 90, steps: ['Get into a car', 'Drive the parcel to the marker'] },
  camp: { name: 'Take the Camp', about: 'Hold the camp against raiders and win its land', pay: 220, time: 240, dist: 150, steps: ['Go to the camp', 'Hold the camp: stay inside the ring', 'Knock out the last raiders'] },
  runaway: { name: 'Runaway', about: 'Chase the thief\'s car and stop it', pay: 200, time: 170, dist: 230, steps: ['Stop the green car: ram it or shoot at it', 'Take back the bag'] },
  heat: { name: 'Lose the Heat', about: 'Shake off the police, then deliver the case', pay: 180, time: 300, dist: 310, steps: ['Get out of sight until the stars are gone', 'Bring the case to the marker'] },
  lesson: { name: 'Street Lesson', about: 'Three bullies want a fight. Give them one', pay: 90, time: 120, dist: 120, steps: ['Knock out the three bullies'] },
  supply: { name: 'Supply Grab', about: 'Collect six crates before the time is up', pay: 110, time: 110, dist: 190, steps: ['Collect the crates'] },
};
export const JOBKEYS = Object.keys(JOBS), CRATES = 6, HOLD = 40, RING = 11, START_R = 3.2, REST = 45;
/** A spot on the verge of the road beside a road point, or the point itself where the verge is not free. */
export function verge(sim, p, off = 3.6) { for (const s of [1, -1]) { const x = p.x + p.dz * off * s, z = p.z - p.dx * off * s; if (sim.g.raw(x, z) > .3 && sim.clearance(x, z) > .5 && Math.abs(sim.g.raw(x, z) - sim.g.raw(p.x, p.z)) < 1.2) return { x, z }; } return { x: p.x, z: p.z }; }
/** Where a player finds their missions: on the roads around their first land. The same answer on the server and on the phone. */
export function starts(sim, home) {
  const net = roads(sim), all = spots(net, home.x, home.z, 45, 460), out = []; JOBKEYS.forEach((k, q) => { let b = null, s = 1e9; for (const p of all) { if (p.i < 5 || p.i > p.w.p.length - 6) continue; const e = Math.abs(Math.hypot(p.x - home.x, p.z - home.z) - JOBS[k].dist) + hash(p.i, p.w.k, 41 + q) * 30 + (out.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 42) ? 400 : 0); if (e < s) { s = e; b = p; } } if (b) out.push({ k, ...verge(sim, b, 4.2) }); }); return out;
}
let stalls = null;
/** One weapon stall in every village and one near each end of the valley. */
export function shops(sim) { return stalls ||= PLACES.filter(p => !p.top).map(p => { let b = null, d = 1e9; for (const q of spots(roads(sim), p.x, p.z, 0, 90)) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; b = q; } } return b && { id: p.id, name: p.name, ...verge(sim, b, 4.4) }; }).filter(Boolean); }
export class Jobs {
  constructor(city) { this.c = city; this.sim = city.sim; }
  list(r) { const p = this.c.of(r); if (p.at?.x !== r.home.x || p.at?.z !== r.home.z) p.at = { x: r.home.x, z: r.home.z, l: starts(this.sim, r.home) }; return p.at.l; }
  buy(r, c) {
    if (r.car) return no('Get out of the car first'); if (r.ko) return no('Not now'); if (!shops(this.sim).some(s => Math.hypot(s.x - r.x, s.z - r.z) < 4.5)) return no('Go to a weapon stall'); const W = typeof c.w === 'string' && Object.hasOwn(WEAPONS, c.w) && WEAPONS[c.w], p = this.c.of(r), G = W && p.guns[c.w]; if (!W?.price) return no('Not for sale'); if (p.heat) return no('Lose the police first');
    if (c.pack) { if (!W.pack) return no('Not for sale'); if (!G) return no(`Buy the ${W.name.toLowerCase()} first`); if (G[1] >= W.max) return no('You cannot carry more ammo'); if (p.money < W.packPrice) return no(`Needs $${W.packPrice}`); p.money -= W.packPrice; G[1] = Math.min(W.max, G[1] + W.pack); } else { if (G) return no('You already have this'); if (p.money < W.price) return no(`Needs $${W.price}`); p.money -= W.price; p.guns[c.w] = W.mag ? [W.mag, W.mag] : 1; p.last = c.w; }
    this.c.emit({ type: 'bought', id: r.id, w: c.w, pack: !!c.pack }); return yes();
  }
  begin(r, c) {
    const p = this.c.of(r), J = typeof c.k === 'string' && Object.hasOwn(JOBS, c.k) && JOBS[c.k], S = this.sim; if (!J) return no('Unknown mission'); if (p.job) return no('Finish your mission first'); if (r.ko) return no('Not now'); const s = this.list(r).find(q => q.k === c.k); if (!s || Math.hypot(s.x - r.x, s.z - r.z) > START_R + 2.5) return no('Go to the mission marker'); if ((p.next[c.k] || 0) > S.time) return no('Come back a little later'); if (p.heat && c.k !== 'heat') return no('Lose the police first');
    const j = { k: c.k, s: 0, t: J.time, n: 0, need: 0, x: s.x, z: s.z, x0: s.x, z0: s.z, r: 4 }; if (c.k === 'parcel') { const l = this.far(s, 230, 420); if (!l) return no('Not now'); j.to = l; j.x = null; if (r.car) this.drop(j); }
    if (c.k === 'camp') { const at = this.camp(r, s); if (!at) return no('No camp near here'); Object.assign(j, { x: at.x, z: at.z, cx: at.x, cz: at.z, r: RING, need: HOLD, wave: 0, next: 0 }); }
    if (c.k === 'runaway') { const slot = this.c.cars.pool.find(q => q.kind === 3 && !q.car), l = spots(roads(S), s.x, s.z, 26, 75).filter(q => q.i > 5 && q.i < q.w.p.length - 6); let car = null; if (slot && S.withCars) for (let i = 0; i < 14 && !car && l.length; i++) { const q = l[Math.floor(this.c.rnd() * l.length)]; if (this.c.cars.clear(q.x, q.z, 8)) car = this.c.cars.onRoad(slot, q, (q.x - s.x) * q.dx + (q.z - s.z) * q.dz > 0 ? 1 : -1, { top: 12.5, hp: 100, tint: 2 }); } if (!car) return no('The thief is not here. Try again in a moment'); j.car = car.id; car.v = 8; j.need = 100; }
    if (c.k === 'heat') { const l = this.far(s, 160, 330); if (!l) return no('Not now'); j.to = l; j.x = null; this.c.law.heat(r, 3); }
    if (c.k === 'lesson') { j.need = 3; j.r = 9; for (let i = 0; i < 3; i++) this.foe(r, s.x, s.z, 5, 11, i ? null : 'bat', j); if (!j.foes?.length) return no('Not now'); j.need = j.foes.length; }
    if (c.k === 'supply') { const l = spots(roads(S), s.x, s.z, 14, 150), o = []; let from = s; for (let i = 0; i < CRATES; i++) { let b = null, e = 1e9; for (const q of l) { if (q.i % 2 || o.some(v => Math.hypot(v[0] - q.x, v[1] - q.z) < 24)) continue; const d = Math.abs(Math.hypot(q.x - from.x, q.z - from.z) - 30) + hash(q.i, i, 9) * 8; if (d < e) { e = d; b = q; } } if (!b) break; const v = verge(S, b, 2.6); o.push([r1(v.x), r1(v.z)]); from = v; } if (o.length < 3) return no('Not now'); j.crates = o; j.need = o.length; j.x = o[0][0]; j.z = o[0][1]; j.r = 2.4; }
    p.job = j; this.c.emit({ type: 'job', id: r.id, k: c.k, s: 0 }); return yes();
  }
  quit(r) { const p = this.c.of(r); if (!p.job) return no('No mission is running'); this.fail(r, 'Mission stopped'); return yes(); }
  far(s, a, b) { const l = spots(roads(this.sim), s.x, s.z, a, b).filter(q => q.i > 5 && q.i < q.w.p.length - 6); if (!l.length) return null; return verge(this.sim, l[Math.floor(this.c.rnd() * l.length)]); }
  drop(j) { j.s = 1; j.x = j.to.x; j.z = j.to.z; j.r = 6.5; }
  /** Open, level ground that is not home land of anyone, for the raiders' camp. */
  camp(r, s) { const S = this.sim; let b = null, e = 1e9; for (let R = 30; R < 95; R += 9) for (let a = 0; a < 6.28; a += .42) { const x = s.x + Math.cos(a) * R, z = s.z + Math.sin(a) * R; if (!S.claimable(x, z) || S.clearance(x, z) < 1 || S.list.some(p => Math.hypot(p.home.x - x, p.home.z - z) < 34)) continue; const h = S.g.raw(x, z); let q = 0; for (let i = 0; i < 6.2; i += 1.05) { const u = x + Math.cos(i) * RING * .8, v = z + Math.sin(i) * RING * .8; q += Math.abs(S.g.raw(u, v) - h) + (S.clearance(u, v) < .3 ? 1.5 : 0) + (S.land.get(u, v) === r.id ? 3 : 0) + (S.claimable(u, v) ? 0 : 4); } q += R * .02; if (q < e) { e = q; b = { x, z }; } } return b; }
  foe(r, x, z, a, b, w, j) { const F = this.c.folk, n = F.free('raider'); if (!n) return null; for (let i = 0; i < 18; i++) { const q = this.c.rnd() * 6.283, d = a + this.c.rnd() * (b - a), u = x + Math.cos(q) * d, v = z + Math.sin(q) * d; if (F.can(n, u, v) && this.sim.floorAt(u, v) > .2) { F.wake(n, u, v, Math.atan2(x - u, z - v), { job: r.id, w: w || 'fists', arm: w || 'fists', tgt: r.id, st: 4 }); (j.foes ||= []).push(n.id); return n; } } return null; }
  raider(n) { const S = this.sim, r = S.get(n.job), p = r && this.c.men.get(r.id); if (!r?.online || !p?.job?.foes?.includes(n.id) || r.ko) { n.job = 0; n.st = 0; n.arm = null; n.face = null; this.c.folk.stroll(n); return; } const g = n.w === 'pistol'; this.c.folk.hunt(n, r, { gun: g ? 'pistol' : null, reach: 17, w: g ? 'fists' : n.w, every: g ? 1.9 : 1.2 }); }
  felled(r, n) { const j = this.c.of(r).job; if (!j?.foes) { return; } if (j.k === 'lesson') { j.n = j.foes.filter(i => this.c.folk.get(i).hp <= 0).length; } }
  rammed(c, r) { const p = this.c.of(r); if (p.job?.car === c.id) p.job.last = this.sim.time; }
  escaped(r) { const j = this.c.of(r).job; if (j?.k === 'heat' && j.s === 0) { this.drop(j); this.c.emit({ type: 'job', id: r.id, k: j.k, s: 1 }); } }
  fell(r) { if (this.c.men.get(r.id)?.job) this.fail(r, 'You did not make it'); }
  tidy(r, j) { for (const i of j.foes || []) { const n = this.c.folk.get(i); if (n?.on) n.job = 0; } if (j.car) { const s = this.c.cars.pool.find(q => q.car?.id === j.car); if (s) { s.car.npc = 0; s.car.left = this.sim.time; s.car.ai = null; } } }
  fail(r, why) { const p = this.c.of(r), j = p.job; if (!j) return; p.job = null; p.next[j.k] = this.sim.time + 8; this.tidy(r, j); this.c.emit({ type: 'jobfail', id: r.id, k: j.k, why }); }
  win(r) { const p = this.c.of(r), j = p.job, J = JOBS[j.k]; p.job = null; p.next[j.k] = this.sim.time + REST; p.done[j.k] = (p.done[j.k] || 0) + 1; p.money = Math.min(PURSE, p.money + J.pay); this.tidy(r, j); this.c.emit({ type: 'jobdone', id: r.id, k: j.k, n: J.pay }); }
  /** Ten times a second for everyone with a mission. */
  watch(r, dt) {
    const p = this.c.of(r), j = p.job, S = this.sim; if (!j || r.ko) return; if ((j.t -= dt) <= 0) { this.fail(r, 'Out of time'); return; } const s0 = j.s, near = j.x !== null && Math.hypot(r.x - j.x, r.z - j.z) < j.r, c = r.car && S.cars.get(r.car);
    if (j.k === 'parcel') { if (j.s === 0 && c) this.drop(j); else if (j.s === 1 && near && c && Math.abs(c.v) < 7) { this.win(r); return; } }
    else if (j.k === 'heat') { if (j.s === 1 && near) { this.win(r); return; } }
    else if (j.k === 'lesson') { const n = j.foes.filter(i => { const q = this.c.folk.get(i); return !q.on || q.hp <= 0 || q.job !== r.id; }).length; j.n = n; if (Math.hypot(r.x - j.x0, r.z - j.z0) > 70) { this.fail(r, 'You ran away from the fight'); return; } if (n >= j.need) { this.win(r); return; } const q = j.foes.map(i => this.c.folk.get(i)).find(q => q.on && q.hp > 0); if (q) { j.x = q.x; j.z = q.z; } }
    else if (j.k === 'supply') { if (near && !(c && Math.abs(c.v) > 12)) { j.n++; this.c.emit({ type: 'crate', id: r.id, n: j.n, x: j.x, z: j.z }); if (j.n >= j.need) { this.win(r); return; } j.x = j.crates[j.n][0]; j.z = j.crates[j.n][1]; } }
    else if (j.k === 'runaway') { const s = this.c.cars.pool.find(q => q.car?.id === j.car), q = s?.car; if (!q) { this.fail(r, 'The thief got away'); return; } j.x = r1(q.x); j.z = r1(q.z); const d = Math.hypot(q.x - r.x, q.z - r.z); if (j.s === 0) { j.n = Math.max(0, Math.round(100 - q.hp)); if (d > 230 && (j.off = (j.off || 0) + dt) > 8) { this.fail(r, 'The thief got away'); return; } if (d < 200) j.off = 0; if (q.hp <= 0) { j.s = 1; j.r = 5; q.ai = { th: 0, st: 0, s: true }; q.npc = 0; q.left = S.time + 30; } } else if (d < 5 && (!c || Math.abs(c.v) < 4)) { this.win(r); return; } }
    else if (j.k === 'camp') {
      if (j.s === 0) { if (near) { j.s = 1; j.next = S.time + .5; } } else { const up = (j.foes || []).filter(i => { const q = this.c.folk.get(i); return q.on && q.hp > 0 && q.job === r.id; }); if (up.length) for (const i of up) { const q = this.c.folk.get(i); if (Math.hypot(q.x - j.x, q.z - j.z) > 90) q.job = 0; }
        if (j.s === 1) { if (near && !r.car) j.n = Math.min(j.need, j.n + dt); else j.n = Math.max(0, j.n - dt * .5); if (S.time > j.next && up.length < 4 && j.n < j.need - 6) { j.next = S.time + 9; j.wave++; const n = j.wave < 3 ? 2 : 3; for (let i = 0; i < n; i++) this.foe(r, j.x, j.z, 20, 34, (j.wave + i) % 4 === 3 ? 'pistol' : (j.wave + i) % 2 ? 'bat' : null, j); } if (j.n >= j.need) { j.s = 2; j.r = 3; } }
        if (j.s === 2 && up.length) { const q = this.c.folk.get(up[0]); j.x = r1(q.x); j.z = r1(q.z); }
        if (j.s === 2 && !up.length) { const cells = S.land.disc(r.id, j.cx, j.cz, RING + 1, (x, z, o) => S.claimable(x, z) && (!o || !S.shielded(o) && !S.guard(x, z))); S.emit({ type: 'claim', id: r.id, cells, x: j.cx, z: j.cz }); r.score.takeover++; this.win(r); return; } } }
    if (j.s !== s0) this.c.emit({ type: 'job', id: r.id, k: j.k, s: j.s });
  }
  step(dt) { for (const r of this.c.here) this.watch(r, dt); }
}
const r1 = v => Math.round(v * 10) / 10;
