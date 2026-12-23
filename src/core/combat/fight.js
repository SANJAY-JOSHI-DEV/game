// Fighting: who holds what, blows, shots, damage, knock-outs and coming back at home. Every rule is checked here, never on the phone.
import { WEAPONS, KEYS, KICK, HP, HEAL, KO, SAFE, SAFE_R, ROLL, START, DROP, clamp, wrap, num } from './data.js';
import { free, hitCar } from './space.js';
import { SPECIES, alive, bodyDist } from '../wild.js';
import { BLOW_COST } from '../survive.js';
const STEP = 1 / 30, no = why => ({ ok: false, why }), yes = o => ({ ok: true, ...o }), CHEST = 1.3;
export const fresh = () => ({ hp: HP, guns: structuredClone(START.guns), w: null, last: 'fists', cool: 0, load: 0, hurt: -99, safe: 0, combo: 0, comboT: 0, rollAt: 0, aim: false, held: 0 });
export class Fight {
  constructor(combat) { this.c = combat; this.sim = combat.sim; this.swings = []; this.arrows = []; this.nArrow = 0; this.quiet = false; }
  /** Attack with whatever is in the hand. c.a = direction on the ground, c.p = up or down, c.id = who the phone was pointing at. */
  attack(r, c) {
    const S = this.sim, p = this.c.of(r), t = S.time; if (r.car) return no('Get out of the car first'); if (r.ko || r.climb || r.roll) return no('Not now'); if (r.busy > 0) return no('Busy'); if (p.load) return no('Reloading'); if (p.cool > t) return no('Busy');
    S.sys.survive.toil(r, BLOW_COST); if (!p.w) p.w = 'fists'; const W = WEAPONS[p.w], a = Number.isFinite(c.a) ? wrap(c.a) : r.dir; r.tool = 'hands'; r.emote = null; r.contest = null; if (p.safe > t) { p.safe = 0; }
    if (W.melee) {
      p.combo = t < p.comboT ? (p.combo + 1) % 3 : 0; const kick = p.w === 'fists' && p.combo === 2, K = kick ? KICK : W; p.cool = t + K.gap; p.comboT = t + K.gap + .5; r.face2 = a; r.turnT = t + K.hit + .12;
      this.swings.push({ t: t + K.hit, r, a, K, w: p.w, id: c.id }); this.c.emit({ type: 'swing', id: r.id, k: p.w === 'bat' ? 3 : p.combo, x: r.x, z: r.z }); return yes({ gap: K.gap });
    }
    const G = p.guns[p.w]; if (!G) return no('You do not have this'); if (G[0] <= 0) { if (!G[1]) return no('No ammo left'); this.reload(r); return no('Reloading'); }
    G[0]--; p.cool = t + W.gap - .004; r.face2 = a; r.turnT = t + .5; this.shoot(r, p.w, a, num(c.p, -1.2, 1.2), c.id, p.aim ? .45 : 1, num(c.d, 0, 1, 1)); if (!G[0] && G[1]) this.reload(r); return yes({ gap: W.gap });
  }
  reload(r) { const p = this.c.of(r), W = WEAPONS[p.w], G = p.w && p.guns[p.w]; if (!W?.mag) return no('Nothing to reload'); if (p.load) return no('Busy'); if (G[0] >= W.mag) return no('Already full'); if (!G[1]) return no('No ammo left'); if (r.car || r.ko) return no('Not now'); p.load = this.sim.time + W.load; this.c.emit({ type: 'reload', id: r.id, t: W.load, x: r.x, z: r.z }); return yes(); }
  draw(r, c) { const p = this.c.of(r), w = c.w || null; if (w !== null && !(typeof w === 'string' && Object.hasOwn(WEAPONS, w) && p.guns[w])) return no('You do not have this'); if (r.ko) return no('Not now'); if (r.busy > 0) return no('Busy'); p.w = w; if (w) { p.last = w; r.tool = 'hands'; r.emote = null; } else p.aim = false; p.load = 0; p.cool = Math.max(p.cool, this.sim.time + .25); return yes(); }
  roll(r, c) { const p = this.c.of(r), t = this.sim.time; if (r.car || r.air || r.climb || r.ko || r.busy > 0) return no('Not now'); if (p.rollAt > t) return no('Busy'); p.rollAt = t + ROLL.gap; p.load = 0; r.emote = null; r.contest = null; r.roll = { t: 0, a: Number.isFinite(c.a) ? wrap(c.a) : r.dir }; this.c.emit({ type: 'roll', id: r.id, a: r.roll.a, x: r.x, z: r.z }); return yes(); }
  /** Everyone who could be hit. `by` is never in the list. */
  *bodies(by, x, z, R) {
    for (const r of this.sim.players.values()) if (r !== by && r.online && !r.ko && !r.car && Math.abs(r.x - x) < R && Math.abs(r.z - z) < R) yield r;
  }
  /** Why this one cannot be hurt by that one right now, or null. */
  spared(v, by) { if (!v.online || v.ko) return 'gone'; const p = this.c.of(v); if (p.safe > this.sim.time) return 'safe'; if (by && this.sim.friend(v.id, by.id)) return 'friend'; return v.roll && v.roll.t < ROLL.dodge ? 'dodge' : null; }
  blow(s) {
    const { r, a, K } = s; if (r.ko || r.car) return; let best = null, bq = 9; for (const v of this.bodies(r, r.x, r.z, K.range + 1)) { const dx = v.x - r.x, dz = v.z - r.z, d = Math.hypot(dx, dz), off = d < .5 ? 0 : Math.abs(wrap(Math.atan2(dx, dz) - a)); if (d > K.range || off > K.arc || Math.abs(v.y - r.y) > 1.4) continue; const q = d + off * .7 - (v.id === s.id ? .8 : 0); if (q < bq) { bq = q; best = v; } }
    if (best && this.wall(r, best)) best = null; if (!best) { this.strikeAnimal(r, a, K); return; } this.hurt(best, K.dmg, r, { a, w: s.w, push: K === KICK ? 2.6 : s.w === 'bat' ? 2.4 : 1.1 });
  }
  wall(a, b) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); return d > .3 && free(this.sim, a.x, a.y + 1.2, a.z, dx / d, 0, dz / d, d) < d - .3; }
  strikeAnimal(r, a, K) {
    const W = this.sim.wild; if (!W) return; let best = null, bq = 9; for (const c of W.near(r.x, r.z, K.range + 2)) { if (!alive(c)) continue; const S = SPECIES[c.k], d = Math.max(0, bodyDist(c, S, r.x, r.z)), off = Math.abs(wrap(Math.atan2(c.x - r.x, c.z - r.z) - a)); if (d > K.range || off > K.arc + (d < .6 ? .8 : 0) || Math.abs(c.y - r.y) > 1.4) continue; if (d < bq) { bq = d; best = c; } }
    if (best && !this.wall(r, best)) W.hurt(best, K.dmg, r);
  }
  /** The animal a shot down this line would be helped towards. */
  quarry(x, z, a, R) {
    let best = null, bq = 1e9; for (const c of this.sim.wild?.near(x, z, R) || []) { if (!alive(c)) continue; const d = Math.hypot(c.x - x, c.z - z), off = Math.abs(wrap(Math.atan2(c.x - x, c.z - z) - a)), side = off * d; if (d < .01 || off > .4 || side > .6 + d * .025) continue; const q = side + d * .02; if (q < bq) { bq = q; best = c; } }
    return best && { v: best, q: bq };
  }
  /** Where a straight piece of a shot first meets a body or an animal: { f, hit, beast }. */
  meet(by, x, y, z, dx, dy, dz, len) {
    const c = Math.hypot(dx, dz) || 1e-6; let end = len, hit = null, beast = null;
    for (const v of this.bodies(by, x, z, len + 2)) { const bx = v.x - x, bz = v.z - z, f = (bx * dx + bz * dz) / (c * c); if (f < 0 || f > end) continue; const s = Math.hypot(bx - dx * f, bz - dz * f), h = y + dy * f - v.y; if (s < .36 && h > 0 && h < (v.low ? 1.2 : 1.8)) { end = f; hit = v; } }
    for (const q of this.sim.wild?.near(x, z, len + 3) || []) { if (!alive(q)) continue; const S = SPECIES[q.k], sn = Math.sin(q.dir), cs = Math.cos(q.dir); for (const u of [-1, -.5, 0, .5, 1]) { const bx = q.x + sn * S.len * u - x, bz = q.z + cs * S.len * u - z, f = (bx * dx + bz * dz) / (c * c); if (f < 0 || f > end) continue; const s = Math.hypot(bx - dx * f, bz - dz * f), h = y + dy * f - q.y; if (s < S.r + .08 && h > 0 && h < S.h) { end = f; beast = q; hit = null; } } }
    return { f: end, hit, beast };
  }
  /** An arrow leaves the string. It flies on its own from here (`fly`). */
  loose(by, a, pitch, draw) {
    const S = this.sim, W = WEAPONS.bow, v = W.arrow * (.45 + .55 * draw), y = by.y + 1.42, c = Math.cos(pitch), o = { by: by.id, x: by.x, y, z: by.z, vx: Math.sin(a) * c * v, vy: Math.sin(pitch) * v, vz: Math.cos(a) * c * v, t: 0, far: 0, dmg: W.dmg * (.35 + .65 * draw), id: ++this.nArrow };
    this.arrows.push(o); if (this.arrows.length > 60) this.arrows.shift(); this.c.emit({ type: 'arrow', id: by.id, n: o.id, x: r2(o.x), y: r2(y), z: r2(o.z), vx: r2(o.vx), vy: r2(o.vy), vz: r2(o.vz) }); S.wild?.scare(by.x, by.z, 4);
  }
  fly(o) {
    const S = this.sim, by = S.get(o.by), x = o.x, y = o.y, z = o.z; o.vy -= DROP * STEP; const sx = o.vx * STEP, sy = o.vy * STEP, sz = o.vz * STEP, len = Math.hypot(sx, sy, sz), dx = sx / len, dy = sy / len, dz = sz / len;
    let { f: end, hit, beast } = this.meet(by, x, y, z, dx, dy, dz, len), car = null; for (const q of S.cars.values()) { if (by && q.id === by.car) continue; const t = hitCar(q, x, y, z, dx, dy, dz, end); if (t !== null && t < end) { end = t; hit = beast = null; car = q; } }
    const wall = free(S, x, y, z, dx, dy, dz, end); if (wall < end - 1e-3) { end = wall; hit = beast = car = null; }
    o.x += dx * end; o.y += dy * end; o.z += dz * end; o.far += end; o.t += STEP; const stop = end < len - 1e-3 || o.t > 3 || o.far > WEAPONS.bow.range * 1.5; if (!stop) return true;
    if (hit) this.hurt(hit, o.dmg, by, { a: Math.atan2(dx, dz), w: 'bow', push: .4 }); if (beast) S.wild.hurt(beast, o.dmg, by);
    this.c.emit({ type: 'arrowhit', n: o.n ?? o.id, x: r2(o.x), y: r2(o.y), z: r2(o.z), h: hit || beast ? 2 : car ? 3 : 1 }); return false;
  }
  /** One shot. The aim is helped a little towards whoever is close to the line, which also makes up for the delay of the network. */
  shoot(by, w, a, pitch, want, steady = 1, draw = 1) {
    const S = this.sim, W = WEAPONS[w], y = by.y + 1.42, x = by.x, z = by.z; let help = null, bq = 1e9;
    for (const v of this.bodies(by, x, z, W.range)) { const dx = v.x - x, dz = v.z - z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dx, dz) - a)); if (d > W.range || d < .01) continue; const side = off * d; if (off > .5 || side > .75 + d * .035 || this.spared(v, by) === 'friend') continue; const q = side + d * .02 - (v.id === want ? 1.5 : 0); if (q < bq) { bq = q; help = v; } }
    const miss = W.spread * steady * (1 + Math.min(1.2, by.speed * .22)) + (by.miss || 0), prey = this.quarry(x, z, a, W.range); let aimed = false; if (prey && (!help || prey.q + .4 < bq)) { const q = prey.v, d = Math.hypot(q.x - x, q.z - z); a = Math.atan2(q.x - x, q.z - z); pitch = Math.atan2(q.y + SPECIES[q.k].h * .55 - y, d); help = null; aimed = d; } if (help) { const dx = help.x - x, dz = help.z - z, d = Math.hypot(dx, dz); a = Math.atan2(dx, dz); pitch = Math.atan2(help.y + (help.low ? .75 : CHEST) - y, d); aimed = d; }
    a += (this.c.rnd() + this.c.rnd() - 1) * miss * 2; pitch += (this.c.rnd() + this.c.rnd() - 1) * miss * 1.4;
    if (W.arrow) { if (aimed) { const v = W.arrow * (.45 + .55 * draw), t = aimed / v; pitch = Math.atan2(Math.tan(pitch) * aimed + DROP * t * t / 2, aimed); } if (!this.c.remote) this.loose(by, a, pitch, draw); return; }
    const c = Math.cos(pitch), dx = Math.sin(a) * c, dy = Math.sin(pitch), dz = Math.cos(a) * c; let end, hit, car = null;
    const m = this.meet(by, x, y, z, dx, dy, dz, W.range); let beast = m.beast; end = m.f; hit = m.hit;
    for (const q of S.cars.values()) { if (q.id === by.car) continue; const t = hitCar(q, x, y, z, dx, dy, dz, end); if (t !== null && t < end) { end = t; hit = beast = null; car = q; } }
    const wall = free(S, x, y, z, dx, dy, dz, end); let what = hit || beast ? 2 : car ? 3 : 0; if (wall < end) { end = wall; hit = car = beast = null; what = 1; } else if (!hit && !car && !beast) what = 0;
    this.c.emit({ type: 'shot', id: by.id, w: KEYS.indexOf(w), x: r2(x), y: r2(y), z: r2(z), X: r2(x + dx * end), Y: r2(y + dy * end), Z: r2(z + dz * end), h: what }); if (this.c.remote) return; S.wild?.scare(x, z, 60);
    const power = W.dmg * clamp(1.15 - Math.max(0, end - W.near) / W.range, .45, 1); if (hit) this.hurt(hit, power, by, { a, w, push: .5 }); if (beast) S.wild.hurt(beast, power, by);
  }
  hurt(v, dmg, by, { a = 0, w = null, push = 0 } = {}) {
    if (this.c.remote) return false;    const S = this.sim, t = S.time, why = this.spared(v, by); if (why) { if (why === 'safe') this.c.emit({ type: 'spared', id: v.id, by: by?.id, x: r2(v.x), z: r2(v.z) }); return false; }
    const p = this.c.of(v); if (v.sleep) S.sys.survive.wake(v); p.hp -= dmg; p.hurt = t; if (v.contest) { v.contest = null; this.c.emit({ type: 'contestEnd', id: v.id, won: false }); } if (p.load) p.load = 0;
    const out = p.hp <= 0; this.c.emit({ type: 'hurt', id: v.id, by: by?.id, n: Math.round(dmg), hp: Math.max(0, Math.round(p.hp)), max: HP, a: r2(a), x: r2(v.x), y: r2(v.y), z: r2(v.z), w, out }); if (push) { v.kx = Math.sin(a) * push; v.kz = Math.cos(a) * push; }
    v.emote = null; if (v.bot) { v.bot.hit?.(v, S, by); } if (out) this.knock(v, by); return true;
  }
  /** Down for a few seconds, then back on the feet at home. Land and buildings are never touched. */
  knock(r, by, why = 'ko') {
    const S = this.sim, p = this.c.of(r); if (r.ko) return; if (r.car) { const c = S.cars.get(r.car); if (c) { const k = Math.cos(c.dir), s = Math.sin(c.dir); S.leaveCar(r); let at = null; for (const e of [1.7, -1.7, 2.6, -2.6]) { const x = c.x + k * e, z = c.z - s * e; if (S.clearance(x, z, r) >= 0 && S.dry(x, z)) { at = [x, z]; break; } } const [x, z] = at || [c.x, c.z]; Object.assign(r, { x, z, y: S.floorAt(x, z, c.y + 1), px: x, pz: z, speed: 0 }); r.py = r.y; S.emit({ type: 'exit', id: r.id, c: c.id, x, y: r.y, z, dir: r.dir }); } else S.leaveCar(r); }
    if (r.contest) { r.contest = null; this.c.emit({ type: 'contestEnd', id: r.id, won: false }); } r.ko = S.time + KO; r.roll = null; r.climb = null; r.busy = 0; r.act = null; r.contest = null; r.emote = null; r.want.m = 0; p.hp = 0; p.load = 0; p.aim = false; p.w = null; p.why = why; if (r.bot) { r.bot.goal = null; r.bot.path = null; r.bot.foe = null; }
    this.c.emit({ type: 'down', id: r.id, by: by?.id, why, x: r2(r.x), z: r2(r.z) });
  }
  /** Hit by a driven car at speed v. */
  struck(p, c, v) { if (v < 7 || p.bumpT > this.sim.time) return; p.bumpT = this.sim.time + 1; const r = this.sim.get(c.driver); if (r) this.hurt(p, (v - 5) * 3.4, r, { a: c.dir, w: 'car' }); }
  back(r) {
    const S = this.sim, p = this.c.of(r); r.ko = 0; r.kx = r.kz = 0; p.hp = HP; p.safe = S.time + SAFE; const bed = r.bed && S.sys.survive.beside(r, r.bed); r.food = Math.max(r.food ?? 0, 10); r.weak = false; let at = bed ? [bed[0], bed[2]] : [r.home.x, r.home.z]; if (S.clearance(...at, r) < 0 || S.carGap(at[0], at[1], { ...r, y: S.g.at(...at) }) < 0) out: for (let R = 1.5; R < 14; R += 1.5) for (let a = 0; a < 6.2; a += .6) { const x = r.home.x + Math.cos(a) * R, z = r.home.z + Math.sin(a) * R; if (S.clearance(x, z, r) > .1 && S.dry(x, z) && S.carGap(x, z, { ...r, y: S.g.at(x, z) }) > 0) { at = [x, z]; break out; } }
    const y = bed ? bed[1] : S.floorAt(at[0], at[1]); Object.assign(r, { x: at[0], z: at[1], y, px: at[0], pz: at[1], py: y, speed: 0, vy: 0, air: false, yaw: 0, lcx: at[0], lcz: at[1] }); if (r.bot) { r.bot.wait = 2; r.alarm = null; p.guns = structuredClone(START.guns); } this.c.emit({ type: 'back', id: r.id, x: r2(r.x), y: r2(y), z: r2(r.z) });
  }
  step() {
    const S = this.sim, t = S.time; if (this.swings.length) { const l = this.swings; this.swings = l.filter(s => s.t > t); for (const s of l) if (s.t <= t) this.blow(s); }
    if (this.arrows.length) this.arrows = this.arrows.filter(o => this.fly(o));
    for (const r of S.players.values()) {
      if (!r.online) { if (r.ko) { r.ko = 0; this.back(r); } continue; } if (r.ko && t >= r.ko) this.back(r); const p = this.c.men.get(r.id); if (!p) continue;
      if (p.load && t >= p.load) { p.load = 0; const G = p.guns[p.w], W = WEAPONS[p.w]; if (G && W?.mag) { const n = Math.min(W.mag - G[0], G[1]); G[0] += n; G[1] -= n; } } if (p.w && (r.tool !== 'hands' || r.car)) { p.w = null; p.aim = false; p.load = 0; }
      if (p.hp < HP && !r.ko && t - p.hurt > HEAL.wait) p.hp = Math.min(HP, p.hp + HEAL.rate * STEP * S.sys.survive.heal(r)); if (p.safe > t && Math.hypot(r.x - r.home.x, r.z - r.home.z) > SAFE_R) p.safe = 0;
      if (r.kx || r.kz) this.shoved(r);
    }
  }
  /** A blow moves the body a little, never through anything. */
  shoved(v) { const x = v.x + v.kx * STEP, z = v.z + v.kz * STEP; if (!v.car && !v.climb && this.sim.open(v, x, z)) { v.x = x; v.z = z; } v.kx *= .82; v.kz *= .82; if (Math.hypot(v.kx, v.kz) < .1) v.kx = v.kz = 0; }
}
const r2 = v => Math.round(v * 100) / 100;
export { r2 };
