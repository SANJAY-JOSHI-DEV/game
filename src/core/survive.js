// Living off the land: hunger, eating, food that grows, beds and sleep, the clock of the day, and the backpack.
// Runs inside the simulation, so the server decides everything; a phone in a room only asks and shows. Bots live by the same rules.
import { holdOf } from './holds.js';
import { hash, pathDist, inWorld } from './world.js';
import { INFO, FACE } from './blocks.js';
import { ITEMS, FOOD } from './craft/items.js';
import { add, useOne, HOTBAR, BAG } from './craft/bag.js';

const STEP = 1 / 30, yes = o => ({ ok: true, ...o }), no = why => ({ ok: false, why }), r2 = v => Math.round(v * 100) / 100, fl = Math.floor;
/** Hunger is 20 steps. A full bar lasts 20 minutes of walking, about 15 of hard play. */
export const FULL = 20, DRAIN = FULL / 1200, WEAK = 6, FED = 18, FLOOR = 20, EAT = 1.2, JUMP_COST = .04, BLOW_COST = .03;
/** One hour of the world lasts two minutes. Beds work from evening to dawn. */
export const HOUR = 120, DUSK = 19.5, DAWN = 5.5, WAKE_AT = 6.2, SLEEP_WAIT = 2.5;
export const FORAGE = 2.2, RIPEN = 480, CELL = 40, SEED_R = 90, PACK_REACH = 3;
const RIPE = { bush_berry: ['berries', 'bush'], shroom: ['mushroom', 'sprout'] }, BARE = { bush: 'bush_berry', sprout: 'shroom' };
export const isNight = h => h >= DUSK || h < DAWN;
const key = (x, y, z) => `${x},${y},${z}`;
/** How often each thing is eaten first when the button does not name one: the best food last used up. */
const BEST = ['meat_cooked', 'berries', 'mushroom', 'meat_raw'];

const REACH = 2.2;
export class Survive {
  constructor(sim) {
    this.sim = sim; this.remote = false; this.shift = 0; this.regrow = new Map(); this.cells = new Set(); this.packs = new Map(); this.sent = new Map();
  }
  orders = { c_eat: (r, c) => this.eat(r, c.i), forage: r => this.forage(r), pack: (r, c) => this.pack(r, !!c.on), wake: r => r.sleep ? this.wake(r) : no('You are awake') };
  /** A newcomer, or someone out of an old save: fed, wearing the backpack. */
  ready(r) { r.food ??= FULL; r.pack ??= true; r.sleep ??= 0; r.bed ??= null; r.weak = r.food <= WEAK; return r; }
  hour() { return ((this.sim.time + this.shift) / HOUR + 8.4) % 24; }
  night() { return isNight(this.hour()); }
  creative(r) { return !!r.bag?.creative; }
  /** How fast health comes back: well fed heals, hungry hardly, starving not at all. */
  heal(r) { const f = r.food ?? FULL; return f >= FED ? 1 : f > WEAK ? .25 : 0; }
  /** Effort that makes hungry: a jump, a blow, a shot, work. */
  toil(r, cost = 0, time = .6) { if (this.remote || this.creative(r)) return; r.food = Math.max(0, (r.food ?? FULL) - cost); r.toil = this.sim.time + time; }
  // ---- eating
  /** Which slot of the bag would be eaten: the one named if it holds food, else the best food carried. */
  slot(r, i) {
    const list = this.sim.sys.craft.bagOf(r).s; if (Number.isInteger(i) && i >= 0 && i < list.length && list[i] && Object.hasOwn(FOOD, list[i][0])) return i; if (i !== undefined && i !== -1) return -1;
    for (const k of BEST) { const j = list.findIndex(s => s && s[0] === k); if (j >= 0) return j; } return -1;
  }
  /** Hold to eat: progress is gathered only as fast as the clock. */
  eat(r, i) {
    const S = this.sim, C = S.sys.craft; if (r.ko || r.car) return no('Not now'); if (this.creative(r)) return no('You are not hungry'); this.ready(r);
    const j = this.slot(r, i); if (j < 0) return no('You have nothing to eat'); if (r.food > FULL - .5) return no('You are not hungry');
    const list = C.bagOf(r).s, k = list[j][0], now = S.time; let e = r.eat;
    if (e && e.i === j && e.k === k && now - e.t < .45) { e.p += Math.min(.3, now - e.t) / EAT; e.t = now; } else { e = r.eat = { i: j, k, t: now, p: .08 / EAT }; S.emit({ type: 'eating', id: r.id, k }); }
    if (e.p < .999) return yes({ p: e.p }); r.eat = null; useOne(list, j); r.food = Math.min(FULL, r.food + FOOD[k]); r.weak = r.food <= WEAK; C.touched(r); S.count(r, 'meals'); S.emit({ type: 'ate', id: r.id, k }); return yes({ done: true, p: 1 });
  }
  // ---- food that grows
  /** The nearest ripe bush or patch of mushrooms in arm's reach, or null. */
  ripeNear(r, R = FORAGE) {
    const B = this.sim.blocks; if (!B.size) return null; let best = null, d = R;
    for (let x = fl(r.x - R); x <= fl(r.x + R); x++) for (let z = fl(r.z - R); z <= fl(r.z + R); z++) { const e = Math.hypot(x + .5 - r.x, z + .5 - r.z); if (e >= d) continue; for (let y = fl(r.y) - 1; y <= fl(r.y) + 2; y++) { const b = B.get(x, y, z); if (b && Object.hasOwn(RIPE, b.t)) { d = e; best = { x, y, z, t: b.t }; break; } } }
    return best;
  }
  /** A fallen animal within reach. */
  carcass(r) { return this.sim.wild?.carcass(r.x, r.z, REACH) || null; }
  /** Meat and hide from a fallen animal; what the bag has no room for stays with it. */
  skin(r, c) {
    const S = this.sim, C = S.sys.craft, bag = C.bagOf(r); if (r.car || r.ko) return no('Not now'); if (r.cool > S.time) return no('Busy');
    const got = []; if (!bag.creative) { ['meat_raw', 'hide'].forEach((k, i) => { const n = c.loot[i]; if (!n) return; const left = add(bag.s, k, n); c.loot[i] = left; if (left < n) { got.push([k, n - left]); S.emit({ type: 'c_got', id: r.id, k, n: n - left }); } }); if (!got.length) return no('Your bag is full'); C.touched(r); } else c.loot = [0, 0];
    r.cool = S.time + .4; if (!c.loot[0] && !c.loot[1]) S.wild.taken(c); S.emit({ type: 'foraged', id: r.id, x: c.x, z: c.z }); S.count(r, 'hunted'); return yes({ got });
  }
  forage(r) { const c = this.carcass(r); if (c) return this.skin(r, c); const q = this.ripeNear(r); return q ? this.pick(r, q.x, q.y, q.z) : no('Nothing to pick here'); }
  pick(r, x, y, z) {
    const S = this.sim, C = S.sys.craft, b = [x, y, z].every(Number.isInteger) && S.blocks.get(x, y, z); if (!b || !INFO[b.t].plant) return no('Nothing to pick here'); if (r.car || r.ko) return no('Not now');
    if (!C.near(r, x, y, z)) return no('Too far away'); if (!Object.hasOwn(RIPE, b.t)) return no('Nothing is ripe yet'); const w = S.land.get(x + .5, z + .5); if (w && !S.friend(w, r.id)) return no(`This belongs to ${S.get(w).name}`); if (r.cool > S.time) return no('Busy');
    const [item, bare] = RIPE[b.t], n = item === 'berries' ? 2 + (hash(x, z, fl(S.time)) * 2 | 0) : 1 + (hash(x, z, fl(S.time)) * 2 | 0), bag = C.bagOf(r);
    if (!bag.creative) { const left = add(bag.s, item, n); if (left === n) return no('Your bag is full'); C.touched(r); S.emit({ type: 'c_got', id: r.id, k: item, n: n - left }); }
    r.cool = S.time + .4; b.t = bare; this.regrow.set(key(x, y, z), S.time + RIPEN); S.emit({ type: 'block', id: 0, x, y, z, b: bare }); S.emit({ type: 'foraged', id: r.id, x, z }); S.count(r, 'foraged'); return yes({ n });
  }
  /** Bushes and mushrooms appear where people go, the same ones in every world of this map. */
  seed(cx, cz) {
    const S = this.sim, id = `${cx},${cz}`; if (this.cells.has(id)) return false; this.cells.add(id);
    for (const [salt, share, n, kind] of [[5100, .5, 3, 'bush_berry'], [5200, .35, 3, 'shroom']]) {
      if (hash(cx, cz, salt) > share) continue; const x0 = (cx + .2 + .6 * hash(cx, cz, salt + 1)) * CELL, z0 = (cz + .2 + .6 * hash(cx, cz, salt + 2)) * CELL, m = 1 + (hash(cx, cz, salt + 3) * n | 0);
      for (let i = 0; i < m; i++) this.plant(fl(x0 + (hash(cx, cz, salt + 10 + i) - .5) * 9), fl(z0 + (hash(cx, cz, salt + 30 + i) - .5) * 9), kind);
    }
    return true;
  }
  plant(x, z, kind) {
    const S = this.sim, h = [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]].map(([a, b]) => S.g.raw(x + a, z + b)); if (!inWorld(x, z) || h[4] < .8 || Math.max(...h) - Math.min(...h) > .5 || pathDist(x + .5, z + .5) < 3.2) return false;
    const y = Math.round(h[4]); if (S.blocks.get(x, y, z) || S.g.onDeck(x, z) || S.touching(x + .5, z + .5) || S.clearance(x + .5, z + .5) < .7) return false;
    S.blocks.set(x, y, z, { t: kind, o: 0, h: 0 }); S.emit({ type: 'block', id: 0, x, y, z, b: kind }); return true;
  }
  /** Everything around someone who has just arrived, at once: it is part of the world a phone is given. */
  around(r) { if (this.remote) return; const R = Math.ceil(SEED_R / CELL), ci = fl(r.x / CELL), cj = fl(r.z / CELL); for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) this.seed(i, j); }
  grow() {
    const S = this.sim; for (const [k, t] of this.regrow) { if (S.time < t) continue; this.regrow.delete(k); const [x, y, z] = k.split(',').map(Number), b = S.blocks.get(x, y, z); if (!b || !Object.hasOwn(BARE, b.t)) continue; b.t = BARE[b.t]; S.emit({ type: 'block', id: 0, x, y, z, b: b.t }); }
  }
  // ---- beds, sleep and the clock
  /** A bed was tapped (from the block orders): it becomes home, and at night the sleeper lies down. */
  useBed(r, x, y, z) {
    const S = this.sim, b = S.blocks.get(x, y, z); if (!b) return no('Nothing to use'); if (b.o && !S.friend(b.o, r.id)) return no('This is not your bed'); const I = INFO[b.t], [fx, fz] = FACE[I.f];
    const foot = I.base === 'bed' ? [x, y, z] : [x - fx, y, z - fz]; if (S.blocks.get(...foot)?.t !== 'bed' + I.f) return no('This bed is broken'); this.ready(r); r.bed = foot; r.holdBed = null; this.sent.delete(r.id);
    if (!this.night()) { S.emit({ type: 'bedset', id: r.id }); return yes({ bed: true }); }
    for (const p of S.players.values()) if (p !== r && p.sleep && p.bed && p.bed.join() === foot.join()) return no('Someone is sleeping here');
    r.sleep = S.time || STEP; r.speed = 0; r.want.m = 0; r.emote = null; r.contest = null; r.air = false; r.climb = null; r.dir = r.pdir = Math.atan2(fx, fz); r.x = r.px = foot[0] + .5 + fx * .5; r.z = r.pz = foot[2] + .5 + fz * .5; r.y = r.py = foot[1] + .5 + S.blocks.lift('bed0', ...foot); S.emit({ type: 'sleep', id: r.id, x: r2(r.x), y: r2(r.y), z: r2(r.z), dir: r2(r.dir) }); return yes({ sleep: true });
  }
  /** The bed of a taken place: home to come back to, and sleep at night. */
  restAt(r, h) {
    const S = this.sim, [x, z] = h.bed, y = S.floorAt(x, z, h.y + 3); this.ready(r); r.bed = [fl(x), Math.round(y), fl(z)]; r.holdBed = h.id; this.sent.delete(r.id);
    if (!this.night()) { S.emit({ type: 'bedset', id: r.id }); return yes({ bed: true }); }
    r.sleep = S.time || STEP; r.speed = 0; r.want.m = 0; r.emote = null; r.contest = null; r.air = false; r.climb = null; r.dir = r.pdir = Math.atan2(-Math.sin(h.yaw), -Math.cos(h.yaw)); /* the pillow lies at the back wall */ r.x = r.px = x; r.z = r.pz = z; r.y = r.py = y + .5; S.emit({ type: 'sleep', id: r.id, x: r2(r.x), y: r2(r.y), z: r2(r.z), dir: r2(r.dir) }); return yes({ sleep: true });
  }
  /** A free place to stand beside a bed. */
  beside(r, bed) {
    const S = this.sim, b = S.blocks.get(...bed), h = r.holdBed && holdOf(r.holdBed);
    if (h) { const [hx, hz] = h.bed; for (const R of [1, 1.4, 1.9]) for (let a = 0; a < 6.2; a += .785) { const x = hx + Math.sin(a) * R, z = hz + Math.cos(a) * R, y = S.floorAt(x, z, bed[1] + .6); if (Math.abs(y - bed[1]) < 1 && S.clearance(x, z, r, y + .55, y + 1.7) > .02) return [x, y, z]; } return [hx, bed[1], hz]; }
    if (!b || INFO[b.t].base !== 'bed') return null; const [fx, fz] = FACE[INFO[b.t].f], cx = bed[0] + .5 + fx * .5, cz = bed[2] + .5 + fz * .5;
    for (const R of [1.1, 1.6, 2.2]) for (let a = 0; a < 6.2; a += .785) { const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R, y = S.floorAt(x, z, bed[1] + .6); if (Math.abs(y - bed[1]) < 1.2 && S.dry(x, z) && S.clearance(x, z, r, y + .55, y + 1.7) > .02) return [x, y, z]; }
    return null;
  }
  wake(r) {
    if (!r.sleep) return no('You are awake'); r.sleep = 0; const at = r.bed && this.beside(r, r.bed); if (at) Object.assign(r, { x: at[0], y: at[1], z: at[2], px: at[0], py: at[1], pz: at[2] }); this.sim.emit({ type: 'woke', id: r.id, x: r2(r.x), y: r2(r.y), z: r2(r.z) }); return yes();
  }
  /** Everyone who is really here lies asleep: on to morning. */
  skip() {
    const S = this.sim; if (!this.night()) return; let n = 0; for (const p of S.players.values()) { if (!p.online || p.bot) continue; if (!p.sleep || S.time - p.sleep < SLEEP_WAIT) return; n++; } if (!n) return;
    this.shift += ((WAKE_AT - this.hour() + 24) % 24) * HOUR; S.emit({ type: 'morning', h: Math.round(this.shift) }); for (const p of S.players.values()) if (p.sleep) this.wake(p);
  }
  // ---- the backpack
  dropOf(id) { for (const d of this.sim.sys.craft.drops.values()) if (d.k === 'backpack' && d.w === id) return d; return null; }
  /** Off: everything but the hotbar stays in the pack on the ground, which only its owner can open. On: take it back. */
  pack(r, on) {
    const S = this.sim, C = S.sys.craft, bag = C.bagOf(r); this.ready(r); if (r.ko || r.car || r.sleep) return no('Not now'); if (bag.creative) return no('Not in creative play'); if (on === r.pack) return no(on ? 'You are wearing it' : 'Your pack is already off');
    if (!on) {
      const x = r.x + Math.sin(r.dir) * .9, z = r.z + Math.cos(r.dir) * .9, y = S.floorAt(x, z, r.y + .6); this.packs.set(r.id, bag.s.slice(HOTBAR)); bag.s = bag.s.slice(0, HOTBAR); C.spawn('backpack', 1, x, y + .2, z, r.id, 0); r.pack = false;
    } else {
      const d = this.dropOf(r.id); if (d && Math.hypot(d.x - r.x, d.z - r.z) > PACK_REACH) return no('Your pack is not here'); const inside = this.packs.get(r.id) || [];
      bag.s = [...bag.s.slice(0, HOTBAR), ...Array.from({ length: BAG - HOTBAR }, (_, i) => inside[i] || null)]; this.packs.delete(r.id); if (d) C.gone(d.id); r.pack = true;
    }
    C.touched(r); S.emit({ type: 'pack', id: r.id, on: r.pack, x: r2(r.x), z: r2(r.z) }); return yes({ on: r.pack });
  }
  /** What is carried on the back where others can see it. */
  carried(r) {
    const p = this.sim.sys.combat.men.get(r.id), G = p?.guns; if (G?.rifle && p.w !== 'rifle') return 'rifle'; if (G?.bow && p.w !== 'bow') return 'bow'; const b = r.bag; if (!b) return null;
    const list = b.creative ? b.c : b.s; for (const k of ['axe', 'pick']) if (list.some(s => s && ITEMS[s[0]].tool === k) && r.tool !== k) return k; return null;
  }
  // ---- time
  step() {
    const S = this.sim; if (this.remote) return; const t = S.time;
    for (const r of S.players.values()) {
      if (!r.online) continue; if (r.food === undefined) this.ready(r); if (this.creative(r)) { r.food = FULL; r.weak = false; continue; }
      let k = 1; if (r.speed > 5 && !r.car) k += 1.6; if (r.busy > 0 || r.toil > t || r.dig && t - r.dig.t < .3) k += .8; if (r.sleep) k = .3;
      r.food = Math.max(0, r.food - DRAIN * STEP * k); r.weak = r.food <= WEAK;
      if (r.food <= 0 && !r.ko) { const p = S.sys.combat.of(r); if (p.hp > FLOOR) p.hp = Math.max(FLOOR, p.hp - STEP); }
      if (r.sleep && (r.want.m > .3 || r.ko)) this.wake(r); else if (r.sleep && !this.night()) this.wake(r);
    }
    if (S.tick % 10 === 0) this.skip(); if (S.tick % 15 === 0) for (const r of S.players.values()) if (r.online) r.back = this.carried(r); if (S.tick % 90 === 0) this.grow();
    if (S.tick % 30 === 3) { let n = 4; const R = Math.ceil(SEED_R / CELL); for (const r of S.players.values()) { if (!r.online) continue; const ci = fl(r.x / CELL), cj = fl(r.z / CELL); for (let i = ci - R; i <= ci + R && n > 0; i++) for (let j = cj - R; j <= cj + R && n > 0; j++) if (this.seed(i, j)) n--; if (n <= 0) break; } }
  }
  // ---- what a phone gets: own numbers, and how others look (asleep, pack off, what is on their back)
  net(r) {
    this.ready(r); const t = this.sim.time; let q = this.sent.get(r.id); if (!q || t < q.t) this.sent.set(r.id, q = { own: '', rest: '', t: -9 }); const all = t - q.t > 4; if (all) q.t = t; const o = {};
    const own = { f: Math.round(r.food * 10) / 10, s: r.sleep ? 1 : 0, b: r.bed, h: Math.round(this.shift), p: r.pack ? 1 : 0, k: r.back || 0 }, a = JSON.stringify(own); if (all || a !== q.own) { o.o = own; q.own = a; }
    const rest = []; for (const v of this.sim.players.values()) if (v !== r && v.online && (v.sleep || v.pack === false || v.back)) rest.push([v.id, (v.sleep ? 1 : 0) | (v.pack === false ? 2 : 0), v.back || 0]); const b = JSON.stringify(rest); if (all || b !== q.rest) { o.p = rest; q.rest = b; }
    return o.o || o.p ? o : null;
  }
  take(d, me) {
    if (d.o) { const q = d.o; this.shift = q.h; Object.assign(me, { food: q.f, weak: q.f <= WEAK, sleep: q.s ? me.sleep || this.sim.time || STEP : 0, bed: q.b, pack: !!q.p, back: q.k || null }); }
    if (d.p) { const l = new Map(d.p.map(e => [e[0], e])); for (const v of this.sim.players.values()) if (v !== me) { const e = l.get(v.id); v.sleep = e && e[1] & 1 ? v.sleep || this.sim.time || STEP : 0; v.pack = !(e && e[1] & 2); v.back = e?.[2] || null; } }
  }
  share() { return { shift: this.shift }; }
  save() { return { v: 1, shift: this.shift, cells: [...this.cells], regrow: [...this.regrow], men: this.sim.list.filter(r => r.food !== undefined).map(r => [r.id, r2(r.food), r.bed, r.pack ? 1 : 0, r.holdBed || 0]), packs: [...this.packs] }; }
  restore(s) {
    this.shift = Number.isFinite(s.shift) ? s.shift : 0; this.cells = new Set(s.cells || []); this.regrow = new Map(s.regrow || []);
    for (const [id, l] of s.packs || []) this.packs.set(id, l);
    for (const [id, food, bed, pack, hb] of s.men || []) { const r = this.sim.get(id); if (!r) continue; r.food = Math.max(0, Math.min(FULL, +food || 0)); r.bed = Array.isArray(bed) && bed.length === 3 && bed.every(Number.isInteger) ? bed : null; r.pack = !!pack; r.holdBed = holdOf(hb) ? hb : null; r.weak = r.food <= WEAK; }
  }
}
