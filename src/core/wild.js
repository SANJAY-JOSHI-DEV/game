// Animals as the rules see them: herds that graze, look up, walk on and run from people and cars. Fixed step, no renderer.
// Only herds near a person are awake, so a big world costs nothing.
import { WORLD, PLACES, height, hash, forestDensity, pathDist, inWorld } from './world.js';
import { CAR } from './car.js';
import { holdAt } from './holds.js';
const STEP = 1 / 30, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Sizes in metres, speeds in m/s. `see`: starts to watch a walking person, `flee`: runs away; tame animals only step aside. */
export const SPECIES = {
  horse: { name: 'Horse', r: .42, len: .85, walk: 1.35, trot: 3.6, run: 11, acc: 5, turn: 2.0, see: 20, flee: 4.2, big: true, hp: 90, h: 1.7, meat: 4, hide: 2 },
  stag: { name: 'Stag', r: .32, len: .62, walk: 1.15, trot: 3.2, run: 11, acc: 7, turn: 2.6, see: 42, flee: 21, big: true, hp: 60, h: 1.6, meat: 3, hide: 2 },
  hind: { name: 'Doe', r: .28, len: .55, walk: 1.1, trot: 3.0, run: 11, acc: 7, turn: 2.8, see: 42, flee: 22, big: true, hp: 45, h: 1.35, meat: 2, hide: 1 },
  cow: { name: 'Cow', r: .46, len: .78, walk: .95, trot: 2.4, run: 5.2, acc: 3, turn: 1.3, see: 9, flee: 1.7, tame: true, big: true, hp: 90, h: 1.45, meat: 5, hide: 2 },
  fox: { name: 'Fox', r: .16, len: .22, walk: .85, trot: 2.3, run: 9, acc: 9, turn: 4.0, see: 30, flee: 15, hp: 22, h: .6, meat: 0, hide: 1 },
  hare: { name: 'Hare', r: .12, len: .12, walk: .7, trot: 2.6, run: 10.5, acc: 13, turn: 6.0, see: 20, flee: 9, hp: 10, h: .42, meat: 1, hide: 0 },
  // `bite`: health a blow costs, `rest`: seconds between blows, `rage`: seconds it keeps after somebody
  boar: { name: 'Boar', r: .22, len: .40, walk: .95, trot: 2.6, run: 7.6, acc: 7, turn: 2.8, see: 24, flee: 10, big: true, hp: 75, h: .9, meat: 3, hide: 1, bite: 16, rest: 1.5, rage: 9 },
  // `den`: how far from its place it cares, `warn`: closer than this it threatens, `hit`: closer than this it comes at once
  bear: { name: 'Bear', r: .40, len: .62, walk: .95, trot: 2.4, run: 7.0, acc: 5, turn: 2.2, see: 40, flee: 0, big: true, hp: 230, h: 1.25, meat: 6, hide: 3, bite: 30, rest: 1.8, rage: 14, den: 45, warn: 22, hit: 7 },
};
export const KINDS = Object.keys(SPECIES), MODES = ['graze', 'idle', 'walk', 'look', 'flee', 'dead', 'gone', 'warn', 'charge'], CELL = 128, AWAKE = 150;
/** A fallen animal waits this long to be taken; a taken one is back after `BACK` s when nobody is near its ground. */
export const LIE = 240, BACK = 420, AWAY = 130;
export const alive = c => c.mode !== 'dead' && c.mode !== 'gone';
export class Wild {
  constructor(sim) { this.sim = sim; this.herds = []; this.up = []; this.map = new Map(); this.down = new Set(); this.seed = 7; this.n = 0; this.settle(); }
  rnd() { return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647; }
  get all() { return this.map.values(); }
  /** The same herds in every copy of the world: what lives where follows from the land itself. */
  settle() {
    const n = Math.ceil(WORLD / 2 / CELL), g = { raw: height }; let id = 1;
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      for (let q = 0; q < 2; q++) {
        const x = (i + .15 + .7 * hash(i, j, 700 + q)) * CELL, z = (j + .15 + .7 * hash(i, j, 710 + q)) * CELL, r = hash(i, j, 720 + q); if (Math.hypot(x, z) > 930) continue; const y = g.raw(x, z); if (y < 1.4 || Math.max(Math.abs(g.raw(x + 7, z) - y), Math.abs(g.raw(x, z + 7) - y)) > 2.6 || pathDist(x, z) < 5) continue;
        const f = forestDensity(x, z), v = PLACES.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.z - z) - p.r), 1e9); let k = null; if (v < 4 || holdAt(x, z, 8)) continue;
        if (q === 0) k = v < 90 && f < .4 ? 'cow' : f < .30 ? (r < .55 ? 'horse' : 'stag') : f < .85 ? (r < .8 ? 'stag' : null) : r < .35 ? 'stag' : null; else k = f > .4 ? (r < .5 ? 'fox' : null) : r < .6 ? 'hare' : r > .86 ? 'fox' : null;
        if (!k) continue; const m = { cow: 3, horse: 3, stag: 4, fox: 1, hare: 2 }[k] + Math.floor(hash(i, j, 730 + q) * { cow: 3, horse: 3, stag: 3, fox: 1.3, hare: 2 }[k]), h = { x, z, k, l: [], awake: false, tx: x, tz: z, t: 0 };
        for (let e = 0; e < m; e++) { const a = hash(i, j, 740 + e) * 6.28, d = (k === 'fox' || k === 'hare' ? 2 : 3) + e * 2.1, c = { id: id++, k: k === 'stag' && e ? 'hind' : k, h, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0, dir: hash(i, j, 760 + e) * 6.28, v: 0, want: 0, mode: 'graze', t: 2 + hash(i, j, 750 + e) * 8, look: null, calm: 0, size: .93 + .14 * hash(i, j, 770 + e), tone: hash(i, j, 780 + e), rx: 0, rz: 0 }; c.hp = SPECIES[c.k].hp; c.hx = c.x - x; c.hz = c.z - z; c.aim = c.dir; this.ground(c); c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; h.l.push(c); this.map.set(c.id, c); }
        this.herds.push(h);
      }
    }
    // boars in the woods and, far from every village, a few bears on their own; settled last, so the others keep their numbers
    const bears = []; for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x = (i + .2 + .6 * hash(i, j, 800)) * CELL, z = (j + .2 + .6 * hash(i, j, 801)) * CELL, r = hash(i, j, 802), y = g.raw(x, z); if (Math.hypot(x, z) > 930 || y < 1.6 || pathDist(x, z) < 9 || Math.max(Math.abs(g.raw(x + 7, z) - y), Math.abs(g.raw(x, z + 7) - y)) > 2.6 || holdAt(x, z, 20)) continue;
      const f = forestDensity(x, z), v = PLACES.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.z - z) - p.r), 1e9), k = f > .35 && v > 130 && r < .36 && bears.every(b => Math.hypot(b.x - x, b.z - z) > 520) ? 'bear' : f > .32 && v > 45 && r > .45 ? 'boar' : null; if (!k) continue;
      const h = { x, z, k, l: [], awake: false, tx: x, tz: z, t: 0 }, m = k === 'bear' ? 1 : 2 + Math.floor(hash(i, j, 803) * 3); for (let e = 0; e < m; e++) { const a = hash(i, j, 810 + e) * 6.28, d = e * 2.3, c = { id: id++, k, h, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0, dir: hash(i, j, 820 + e) * 6.28, v: 0, want: 0, mode: 'graze', t: 2 + hash(i, j, 830 + e) * 8, look: null, calm: 0, size: .92 + .16 * hash(i, j, 840 + e), tone: hash(i, j, 850 + e), rx: 0, rz: 0, hp: SPECIES[k].hp }; c.hx = c.x - x; c.hz = c.z - z; c.aim = c.dir; this.ground(c); c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; h.l.push(c); this.map.set(c.id, c); }
      this.herds.push(h); if (k === 'bear') bears.push(h);
    }
  }
  ground(c) { c.y = this.sim.floorAt(c.x, c.z, c.y ? c.y + .7 : Infinity); }
  /** Free space around a big animal: distance from (x, z) to its body, a capsule along its back. */
  gap(x, z, y = 0, not = null) { let d = 9; for (const h of this.up) { if (Math.abs(h.x - x) > 180 || Math.abs(h.z - z) > 180) continue; for (const c of h.l) { const S = SPECIES[c.k]; if (!S.big || !alive(c) || c === not || Math.abs(c.x - x) > 3 || Math.abs(c.z - z) > 3 || y > c.y + 1.6 || y < c.y - 1.8) continue; d = Math.min(d, bodyDist(c, S, x, z)); } } return d; }
  near(x, z, R, all) { const o = []; for (const h of this.herds) if (Math.abs(h.x - x) < R + 110 && Math.abs(h.z - z) < R + 110) for (const c of h.l) if ((all || c.mode !== 'gone') && Math.hypot(c.x - x, c.z - z) < R) o.push(c); return o; }
  /** A blow, a bullet, an arrow or a car. It runs; with no health left it falls and can be taken. */
  hurt(c, dmg, by) {
    if (!alive(c) || this.remote) return false; const S = SPECIES[c.k]; c.hp -= dmg; c.h.awake ||= true; this.sim.emit({ type: 'animalhit', a: c.id, by: by?.id, x: c.x, y: c.y + S.h * .6, z: c.z, out: c.hp <= 0 });
    if (c.hp > 0 && by && S.bite && this.angry(c, by)) return false;
    if (c.hp > 0) { this.bolt(c, by?.x ?? c.x + 1, by?.z ?? c.z, 5 + this.rnd() * 3, !S.tame); return false; }
    c.mode = 'dead'; c.v = c.want = c.w = 0; c.bt = 0; c.look = null; c.until = this.sim.time + LIE; c.loot = [S.meat, S.hide]; this.down.add(c); this.scare(c.x, c.z, 22); return true;
  }
  /** May it go for this person now? Not for somebody in a car, knocked out, just back on their feet, or out of reach. */
  prey(c, r) { return !!r && r.online && !r.car && !r.ko && Math.hypot(r.x - c.x, r.z - c.z) < 45 && !(this.sim.sys.combat.of(r).safe > this.sim.time); }
  /** A hurt boar turns on whoever hurt it, a bear does so until it is nearly done for; false: it would rather run. */
  angry(c, by) { const S = SPECIES[c.k]; if (!this.prey(c, by) || c.hp < S.hp * .22) return false; for (const o of c.h.l) if (o !== c && alive(o) && o.mode !== 'charge') { o.bx = by.x; o.bz = by.z; o.bt = .1 + this.rnd() * .4; } this.charge(c, by); return true; }
  charge(c, r) { const S = SPECIES[c.k]; if (c.mode !== 'charge') this.sim.emit({ type: 'cry', k: c.k, x: c.x, z: c.z }); c.mode = 'charge'; c.foe = r.id; c.t = S.rage; c.bt = 0; c.look = null; c.bite ||= 0; this.chase(c, S); }
  /** Runs at its foe, strikes when it gets there, and gives up when the time is over, the foe is gone or its place is far behind. */
  chase(c, S) {
    const r = this.sim.get(c.foe); c.t -= .2; if (!this.prey(c, r) || c.t <= 0 || S.den && Math.hypot(r.x - c.h.x, r.z - c.h.z) > S.den * 1.5) { c.foe = null; if (S.den) { c.mode = 'walk'; c.aim = Math.atan2(c.h.x - c.x, c.h.z - c.z); c.want = S.walk; c.t = 8; c.calm = 6; } else this.bolt(c, r?.x ?? c.x + 1, r?.z ?? c.z, 4, false); return; }
    const t = this.sim.time, d = bodyDist(c, S, r.x, r.z), a = Math.atan2(r.x - c.x, r.z - c.z); c.aim = a; if (t < c.bite) { c.want = S.den ? S.walk : S.trot; if (!S.den) c.aim = a + 2.2 * (c.side || 1); /* a boar runs past and turns */ return; }
    c.want = d < 1.2 ? S.trot : S.run; if (d < .75 && Math.abs(wrap(a - c.dir)) < .9 && Math.abs(r.y - c.y) < 1.2) { c.bite = t + S.rest; this.sim.sys.combat.fight.hurt(r, S.bite, null, { a, w: c.k, push: S.den ? 5 : 4 }); if (S.den) this.sim.emit({ type: 'cry', k: c.k, x: c.x, z: c.z }); }
  }
  /** A bear near its place: it looks, then stands facing you and growls, and only then comes. True while it is busy with somebody. */
  guard(c, S) {
    let r = null, d = S.den; for (const p of this.sim.players.values()) if (this.prey(c, p)) { const q = Math.hypot(p.x - c.x, p.z - c.z) * (p.low ? 1.5 : 1); if (q < d && Math.hypot(p.x - c.h.x, p.z - c.h.z) < S.den) { d = q; r = p; } }
    if (!r || d > S.warn * 1.15 || d > S.warn && c.mode !== 'warn') { if (c.mode === 'warn') { c.mode = 'idle'; c.look = null; c.t = 2; } return false; }
    if (c.mode !== 'warn') { c.mode = 'warn'; c.since = this.sim.time; c.want = 0; this.sim.emit({ type: 'cry', k: c.k, x: c.x, z: c.z }); this.sim.emit({ type: 'warned', id: r.id, k: c.k }); }
    c.look = r.id; c.aim = Math.atan2(r.x - c.x, r.z - c.z); const on = this.sim.time - c.since; if (d < S.hit && on > 1.2 || d < S.warn * .7 && on > 5) this.charge(c, r); return true;
  }
  /** The nearest fallen animal within reach, or null. */
  carcass(x, z, R) { let best = null, bd = R; for (const c of this.near(x, z, R + 1)) if (c.mode === 'dead') { const d = Math.max(0, bodyDist(c, SPECIES[c.k], x, z)); if (d < bd) { bd = d; best = c; } } return best; }
  taken(c) { c.mode = 'gone'; c.until = this.sim.time + BACK; this.down.add(c); }
  /** Fallen ones go after a while; taken ones come back to their herd when nobody is looking. */
  renew() { const t = this.sim.time; for (const c of this.down) { if (t < c.until) continue; if (c.mode === 'dead') { this.taken(c); continue; } if (this.sim.list.some(r => r.online && !r.bot && Math.hypot(r.x - c.h.x, r.z - c.h.z) < AWAY)) continue; c.mode = 'graze'; c.t = 4; c.foe = null; c.hp = SPECIES[c.k].hp; c.x = c.h.x + c.hx; c.z = c.h.z + c.hz; c.y = 0; this.ground(c); c.px = c.x; c.pz = c.z; c.py = c.y; this.down.delete(c); } }
  /** A loud noise: a horn, a crash. */
  scare(x, z, R) { for (const c of this.near(x, z, R)) if (c.h.awake && alive(c) && !SPECIES[c.k].den && c.mode !== 'charge') this.bolt(c, x, z, SPECIES[c.k].tame ? 1.2 + this.rnd() : 2.5 + this.rnd() * 2, true); }
  bolt(c, x, z, t, spread) {
    const S = SPECIES[c.k], first = c.mode !== 'flee'; let a = Math.atan2(c.x - x, c.z - z); const hx = c.h.x - c.x, hz = c.h.z - c.z, far = Math.hypot(hx, hz); if (far > 55) a += clamp(wrap(Math.atan2(hx, hz) - a), -1, 1) * clamp((far - 55) / 40, 0, 1); if (first) c.bend = (this.rnd() - .5) * .7; c.aim = a + (c.bend || 0); c.mode = 'flee'; c.t = Math.max(first ? 0 : c.t, t); c.look = null; c.want = S.run * (.82 + .18 * c.tone);
    if (first && spread) for (const o of c.h.l) if (o !== c && alive(o) && o.mode !== 'flee' && Math.hypot(o.x - c.x, o.z - c.z) < 26 && !S.tame) { o.bx = x; o.bz = z; o.bt = .12 + this.rnd() * .55; }
    if (first && !S.tame && c.h.cry !== this.sim.tick) { c.h.cry = this.sim.tick; this.sim.emit({ type: 'cry', k: c.k, x: c.x, z: c.z }); }
  }
  free(c, S, x, z) { const m = this.sim, y = m.g.at(x, z); return inWorld(x, z) && !m.g.holes.open(x, z) && (m.g.onDeck(x, z) || y > .3) && Math.abs(m.floorAt(x, z, c.y + .7) - c.y) < .9 && m.clearance(x, z, undefined, c.y + .5, c.y + 1.5) > S.r && m.carGap(x, z, { y: c.y }) > S.r; }
  step() {
    const S = this.sim, tick = S.tick; if (tick % 15 === 1) { const l = S.list.filter(r => r.online && !r.bot); for (const h of this.herds) { const was = h.awake; h.awake = l.some(r => Math.hypot(r.x - h.x, r.z - h.z) < AWAKE + (was ? 25 : 0) || h.l.some(c => Math.hypot(r.x - c.x, r.z - c.z) < 90)); } this.up = this.herds.filter(h => h.awake); }
    if (tick % 30 === 2) this.renew();
    for (const h of this.up) { if ((h.t -= STEP) < 0) this.roam(h); for (const c of h.l) if (alive(c)) this.live(c); else { c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; } }
  }
  /** Every minute or so the herd drifts to another patch near home. */
  roam(h) { h.t = 25 + this.rnd() * 45; for (let i = 0; i < 6; i++) { const a = this.rnd() * 6.28, d = 8 + this.rnd() * 38, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (this.sim.g.raw(x, z) > 1 && this.sim.clearance(x, z) > 1) { h.tx = x; h.tz = z; return; } } }
  live(c) {
    const m = this.sim, S = SPECIES[c.k]; c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; if (c.bt && (c.bt -= STEP) <= 0) { c.bt = 0; if (c.mode !== 'flee' && c.mode !== 'charge') this.bolt(c, c.bx, c.bz, 2.2 + this.rnd() * 2, false); }
    if ((m.tick + c.id) % 6 === 0) this.think(c, S);
    // steering: the straight way first, then ever wider ways around
    let aim = c.aim; if (c.want > 0 || c.v > .2) { if ((m.tick + c.id) % 3 === 0) { const d = Math.max(S.r + S.len + .5, c.v * .55); c.turn = null; for (const a of [0, .35, -.35, .75, -.75, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6]) { const q = c.aim + a * (c.side || 1); if (this.free(c, S, c.x + Math.sin(q) * d, c.z + Math.cos(q) * d) && this.free(c, S, c.x + Math.sin(q) * d * .5, c.z + Math.cos(q) * d * .5)) { c.turn = q; if (a) c.side = Math.sign(a) * (c.side || 1); break; } } if (c.turn === null) c.turn = c.dir + 2.4; } aim = c.turn ?? aim; }
    const off = wrap(aim - c.dir), top = c.want * (Math.abs(off) > 1.3 ? .3 : Math.abs(off) > .6 ? .65 : 1), still = c.want === 0; c.v += clamp(top - c.v, -S.acc * 1.5 * STEP, S.acc * STEP); if (still && c.v < .05) c.v = 0;
    const lim = S.turn * (c.v < .3 ? (still ? (c.mode === 'warn' ? .5 : 0) : .55) : 1) / (1 + c.v / (S.run * 1.2)); c.w = clamp(clamp(off * 5, -lim, lim), (c.w || 0) - 9 * STEP, (c.w || 0) + 9 * STEP); c.dir = wrap(c.dir + c.w * STEP);
    if (c.v > 0) { const x = c.x + Math.sin(c.dir) * c.v * STEP, z = c.z + Math.cos(c.dir) * c.v * STEP; if (this.free(c, S, x, z) || !this.free(c, S, c.x, c.z) && inWorld(x, z)) { c.x = x; c.z = z; } else { let ok = false; for (const a of [.6, -.6, 1.2, -1.2]) { const u = c.x + Math.sin(c.dir + a) * c.v * STEP * .6, w = c.z + Math.cos(c.dir + a) * c.v * STEP * .6; if (this.free(c, S, u, w)) { c.x = u; c.z = w; ok = true; break; } } c.v *= ok ? .96 : .3; } }
    for (const o of c.h.l) if (o !== c && alive(o)) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || .01, q = (S.r + S.len * .6 + SPECIES[o.k].r + SPECIES[o.k].len * .6) - d; if (q > 0) { const k = Math.min(q, 1) * (c.mode === 'flee' ? 1.6 : .35) * STEP, x = c.x + dx / d * k, z = c.z + dz / d * k; if (c.v > .1 && this.free(c, S, x, z)) { c.x = x; c.z = z; } } }
    const y = m.floorAt(c.x, c.z, c.y + .7); c.y += clamp(y - c.y, -.16 - c.v * STEP, .12 + c.v * STEP);
  }
  /** Five times a second: who is close, and what to do next. */
  think(c, S) {
    if (c.mode === 'charge') { this.chase(c, S); return; } if (S.den && c.mode !== 'flee' && this.guard(c, S)) return;
    const m = this.sim, A = c.mode; let worst = null, scare = 1, seen = null, sd = 1e9; for (const r of m.players.values()) { if (!r.online) continue; const d = Math.hypot(r.x - c.x, r.z - c.z); if (d > 75) continue; const car = r.car && m.cars.get(r.car), v = car ? Math.abs(car.v) : r.speed, loud = car ? (v > 1 ? 1.5 + v / 16 : .8) : r.low ? .42 : v > 4.6 ? 1.5 : v > .4 ? 1 : .72, q = d / (S.flee * loud + (S.tame && car && v > 3 ? 5 : 0) || (car && v > 3 ? 7 : .1)); if (q < scare) { scare = q; worst = r; } if (d / loud < S.see && d < sd) { sd = d; seen = r; } }
    if (worst) { this.bolt(c, worst.x, worst.z, S.tame ? .7 + this.rnd() * .5 : 2 + this.rnd() * 2, !S.tame); if (S.tame || c.k === 'horse' && scare > .6 && !(worst.car && Math.abs(m.cars.get(worst.car)?.v) > 6)) c.want = worst.speed > 4 || worst.car ? S.trot * 1.2 : S.walk * 1.3; return; }
    c.t -= .2; if (c.calm > 0) c.calm -= .2; if (A === 'flee') { if (c.t > 0) return; c.mode = 'look'; c.want = 0; c.t = 2 + this.rnd() * 3; c.look = seen?.id || null; return; }
    if (seen && c.calm <= 0 && A !== 'look') { c.mode = 'look'; c.look = seen.id; c.want = 0; c.t = 2.5 + this.rnd() * 3; return; }
    if (A === 'look') { if (seen) c.look = seen.id; if (c.t > 0) return; c.look = null; c.calm = 6 + this.rnd() * 10; }
    const gx = c.h.tx + c.hx * .9 - c.x, gz = c.h.tz + c.hz * .9 - c.z, gd = Math.hypot(gx, gz); if (A === 'walk' && gd > 2 && c.t > 0) { if (gd > 5 || Math.abs(wrap(Math.atan2(gx, gz) - c.aim)) < 1) c.aim = Math.atan2(gx, gz) + Math.sin(m.time * .4 + c.id) * .25; return; } if (c.t > 0 && A !== 'walk') return;
    let r = this.rnd(); if (gd > 6 && A === 'walk' && r < .6) r = .3 + r * .8; /* tired of walking: eat here first */ else if (gd > 6) { c.mode = 'walk'; c.aim = Math.atan2(gx, gz); c.want = gd > 34 && !S.tame ? S.trot : S.walk; c.t = 6 + this.rnd() * 8; return; } if (r < .24) { c.mode = 'walk'; c.aim = c.dir + (this.rnd() - .5) * 2.2; c.want = S.walk * .8; c.t = 1.2 + this.rnd() * 2; c.hx = c.x + Math.sin(c.aim) * 2 - c.h.tx; c.hz = c.z + Math.cos(c.aim) * 2 - c.h.tz; const q = Math.hypot(c.hx, c.hz); if (q > 11) { c.hx *= 11 / q; c.hz *= 11 / q; } }
    else if (r < .84 && c.k !== 'fox') { c.mode = 'graze'; c.want = 0; c.t = 5 + this.rnd() * 12; } else { c.mode = r < .3 ? 'graze' : 'idle'; c.want = 0; c.t = 2 + this.rnd() * 5; }
  }
  /** A moving car never runs an animal over: it is pushed aside and runs, and a heavy one costs the car its speed. */
  dodge(c) {
    const v = Math.hypot(c.v, c.s); if (v < .5) return 0; let hit = 0; const s = Math.sin(c.dir), k = Math.cos(c.dir); for (const a of this.near(c.x, c.z, 4.5)) {
      if (!a.h.awake || !alive(a) || Math.abs(a.y - c.y) > 1.6) continue; const S = SPECIES[a.k], dx = a.x - c.x, dz = a.z - c.z, u = dx * k - dz * s, w = dx * s + dz * k; if (Math.abs(u) > CAR.wid / 2 + S.r + .1 || Math.abs(w) > CAR.len / 2 + S.r + S.len * .6) continue; const d = u >= 0 ? 1 : -1, q = CAR.wid / 2 + S.r + .16 - Math.abs(u); for (const e of [d, -d]) { const x = a.x + k * e * (e === d ? q : q + 2 * Math.abs(u)), z = a.z - s * e * (e === d ? q : q + 2 * Math.abs(u)); if (this.sim.clearance(x, z) > S.r * .6 && inWorld(x, z)) { a.x = x; a.z = z; break; } } this.bolt(a, c.x, c.z, 2, true); if (v > 7) this.hurt(a, (v - 5) * 5, this.sim.get(c.driver)); if (S.big && v > 4) { hit = Math.max(hit, v * .3); c.v *= .72; } }
    return hit;
  }
  /** What a phone needs to know about the animals around (x, z). */
  rows(x, z, R, all) { const o = [], r2 = v => Math.round(v * 100) / 100; for (const c of this.near(x, z, R, true)) { if (c.h.awake && (all || c.v || Math.abs(c.x - c.px) + Math.abs(c.dir - c.pdir) > .001 || c.sent !== c.mode)) o.push([c.id, r2(c.x), r2(c.z), r2(c.dir), r2(c.v), MODES.indexOf(c.mode), c.look || 0, r2(c.w || 0)]); } return o; }
  sent() { for (const h of this.up) for (const c of h.l) c.sent = c.mode; }
  /** The phone's side: take a report, then glide between reports. */
  take(l) { for (const [id, x, z, dir, v, m, look, w] of l) { const c = this.map.get(id); if (!c) continue; c.rx = x; c.rz = z; c.rd = dir; c.v = v; c.w = w; c.mode = MODES[m] || 'idle'; if (!alive(c)) c.v = 0; c.look = look || null; if (!c.seen || Math.hypot(c.x - x, c.z - z) > 6) { c.x = c.px = x; c.z = c.pz = z; c.dir = c.pdir = dir; c.y = 0; this.ground(c); c.py = c.y; } c.seen = this.sim.time; } }
  glide() { if (++this.n % 15 === 1) this.up = this.herds.filter(h => h.l.some(c => c.seen > this.sim.time - 5)); for (const c of this.map.values()) { if (!c.seen) continue; c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; if (this.sim.time - c.seen > 3) { c.v = 0; continue; } if (this.sim.time - c.seen < .4) { c.rx += Math.sin(c.rd) * c.v * STEP; c.rz += Math.cos(c.rd) * c.v * STEP; c.rd += (c.w || 0) * STEP; } c.x += (c.rx - c.x) * .22; c.z += (c.rz - c.z) * .22; c.dir = wrap(c.dir + wrap(c.rd - c.dir) * .25); const y = this.sim.floorAt(c.x, c.z, c.y + .7); c.y += clamp(y - c.y, -.5, .4); } }
}
export function bodyDist(c, S, x, z) { const s = Math.sin(c.dir), k = Math.cos(c.dir), dx = x - c.x, dz = z - c.z, w = clamp(dx * s + dz * k, -S.len, S.len); return Math.hypot(dx - s * w, dz - k * w) - S.r; }
