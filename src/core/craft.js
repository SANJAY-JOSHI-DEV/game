// Block-world side of the game: bag, crafting, chests, furnaces, digging, felled trees, drops. Runs inside the simulation:
// every order is checked here, and a phone in a room only sends orders and shows what comes back.
import { BLOCKS, LEGACY, INFO, FACE, baseKind } from './blocks.js';
import { hash, height, pathDist, common } from './world.js';
import { DEPTH } from './holes.js';
import { holdAt } from './holds.js';
import { segDist } from './build.js';
import { WEAPONS } from './combat/data.js';
import { ITEMS, RECIPES, FOOD, SMELT, SMELT_TIME, FUEL, has, stackOf, placed, rule, breakTime, dropOf, matches } from './craft/items.js';
import { PARTS, layout, cost } from './craft/parts.js';
import { BAG, HOTBAR, BOX, empty, tidy, add, count, take, useOne, wear, move } from './craft/bag.js';
import { lootSpots, lootFor } from './craft/loot.js';

export const REACH_BLOCK = 6.5, DIG_REACH = 5.5, TREE_REACH = 3.2, PURSE = 400, MAX_DROPS = 250, DROP_LIFE = 300, PICK = 1.3, FLY = 5.5, LADDER = 2.4, REFILL = 900, MAX_HOLE = 1500;
const FACE6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const cooks = k => Object.hasOwn(FOOD, k) && !!SMELT[k], fl = Math.floor, r2 = v => Math.round(v * 100) / 100, yes = x => ({ ok: true, ...x }), no = why => ({ ok: false, why });
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, key = (x, y, z) => `${x},${y},${z}`;
/** The first-nine kind whose chips and sound stand in for a newer one (the screen code knows only those). */
const chip = t => { const b = baseKind(t); return LEGACY.has(b) ? b : /ore|cobble|cslab|cstairs|mossy|gravel|furnace|iron|brick/.test(b) ? 'stone' : /white/.test(b) ? 'plaster' : /red|bricks/.test(b) ? 'roof' : /sand|gold|yellow|thatch/.test(b) ? 'thatch' : /leaves|green|dirt|grass|log_pine|black/.test(b) ? 'log' : /lantern/.test(b) ? 'lamp' : /blue/.test(b) ? 'glass' : 'planks'; };
export const container = t => { const b = INFO[t]?.base; return b === 'chest' ? 'chest' : b === 'furnace' ? 'furnace' : b === 'campfire' ? 'campfire' : null; };

export class Craft {
  constructor(sim) {
    this.sim = sim; this.remote = false; this.solo = false; this.boxes = new Map(); this.lastPart = new Map(); this.drops = new Map(); this.nextDrop = 1; this.seeded = false; this.spots = lootSpots(sim); this.wrap();
  }
  /** Ladders and flying change how a body moves; the old block orders must know about bag blocks. */
  wrap() {
    const S = this.sim, walk = S.walk.bind(S), jump = S.cmdJump.bind(S), mine = S.cmdMine.bind(S); this.plan = S.planBlock.bind(S);
    S.planBlock = (r, c) => typeof c.b === 'string' && LEGACY.has(c.b) ? this.plan(r, c) : 'Bad block';
    S.cmdMine = (r, c) => { const b = [c.x, c.y, c.z].every(Number.isInteger) && S.blocks.get(c.x, c.y, c.z); if (!b || LEGACY.has(b.t) && !b.i) { const q = mine(r, c); if (q.ok && b && !S.blocks.get(c.x, c.y, c.z)) this.popped(r, c.x, c.y, c.z); return q; } if (r.cool > S.time) return no('Busy'); const w = this.breakWhy(r, b, c.x, c.y, c.z); if (w) return no(w); r.cool = S.time + .3; if (!this.friend(b.o, r.id) && ++b.h < 5) { this.sim.emit({ type: 'mine', id: r.id, x: c.x, y: c.y, z: c.z, b: chip(b.t), k: b.t, done: false }); return yes(); } this.breakBlock(r, c.x, c.y, c.z, null); return yes({ done: true }); };
    S.cmdJump = r => r.bag?.fly ? yes() : jump(r);
    S.walk = r => { const b = r.bag; if (b?.fly && b.creative && !r.car) return this.flying(r, walk); const y0 = r.y, air = r.air; walk(r); this.ladder(r, y0, air); };
  }
  flying(r, walk) {
    const S = this.sim, y0 = r.y; r.air = false; r.climb = null; walk(r); let y = y0 + (r.rise || 0) * FLY / 30;
    y = Math.max(S.floorAt(r.x, r.z, Math.max(y, y0) + .5), Math.min(y, S.g.at(r.x, r.z) + 60)); if (y > y0 && S.blocks.size) y = Math.max(y0, Math.min(y, S.blocks.roof(r.x, r.z, y0 + 1.6) - 1.72));
    r.y = y; r.vy = 0; r.air = false; r.climb = null;
  }
  ladder(r, y0, wasAir) {
    const S = this.sim; if (!S.blocks.size || r.car || r.climb) return;
    const at = y => { const b = S.blocks.get(fl(r.x), fl(y), fl(r.z)); return b && INFO[b.t].base === 'ladder' ? b : null; }, l = at(y0 + .05) || at(y0 + 1) || (wasAir && at(y0 - .45)); if (!l) return;
    const [fx, fz] = FACE[INFO[l.t].f], into = r.want.m > .3 && -(Math.sin(r.want.a) * fx + Math.cos(r.want.a) * fz) > .25; const floor = S.floorAt(r.x, r.z, y0 + .5);
    if (into) r.y = Math.min(y0 + LADDER / 30, S.blocks.roof(r.x, r.z, y0 + 1.6) - 1.72); else if (y0 > floor + .02) r.y = Math.max(floor, y0 - 1.6 / 30); else return;
    r.vy = 0; r.air = false;
  }
  // ---- people
  bagOf(r) { return r.bag ||= { s: empty(BAG), c: empty(HOTBAR), creative: false, fly: false, v: 1 }; }
  /** The hotbar in use: creative play has its own, so its free things never reach the survival bag. */
  hand(b) { return b.creative ? b.c : b.s; }
  held(r, i) { const b = this.bagOf(r); return int(i, 0, HOTBAR - 1) ? this.hand(b)[i]?.[0] : undefined; }
  friend(o, id) { return this.sim.friend(o, id); }
  touched(r) { this.bagOf(r).v++; }
  // ---- orders
  orders = {
    c_place: (r, c) => this.place(r, c), c_part: (r, c) => this.part(r, c), c_undo: r => this.undoPart(r), c_dig: (r, c) => this.dig(r, c), c_hole: (r, c) => this.hole(r, c), c_chop: (r, c) => this.chop(r, c), c_use: (r, c) => this.use(r, c),
    c_close: r => { r.box = null; this.touched(r); return yes(); }, c_move: (r, c) => this.moveItems(r, c.a, c.b, c.n), c_quick: (r, c) => this.quick(r, c.a), c_drop: (r, c) => this.throwItem(r, c.i, c.n),
    c_craft: (r, c) => this.make(r, c.r, c.n), c_mode: (r, c) => this.mode(r, !!c.on), c_give: (r, c) => this.give(r, c.k, c.i), c_fly: (r, c) => this.fly(r, !!c.on), c_rise: (r, c) => { r.rise = c.v > 0 ? 1 : c.v < 0 ? -1 : 0; return yes(); },
  };
  // ---- placing
  /** Why the held item cannot go into this cell, and the cells it would fill. */
  placeWhy(r, c) {
    const S = this.sim, { x, y, z } = c, f = c.f & 3, item = this.held(r, c.i), t = item && placed(item, f); if (!t) return { why: 'Pick a block in the bar first' }; if (![x, y, z].every(Number.isInteger)) return { why: 'Bad block' };
    const cells = [[x, y, z, t]]; let why = this.plan(r, { x, y, z, b: 'dirt' });
    const solid = (a, b, d) => { const q = S.blocks.get(a, b, d); return q ? !INFO[q.t].shape : S.g.holes.near(a + .5, d + .5) && S.g.holes.solid(a, b, d); }, floored = () => !!S.blocks.get(x, y - 1, z) && !INFO[S.blocks.get(x, y - 1, z).t].open || Math.max(S.g.floor(x + .5, z + .5, y + .05), S.g.floor(x, z, y + .05)) >= y - .55;
    const kind = INFO[t].base;
    if (!why && kind === 'ladder') { const [fx, fz] = FACE[f]; if (!solid(x - fx, y, z - fz)) why = 'A ladder needs a wall behind it'; }
    if (!why && kind === 'door') {
      if (!floored()) why = 'A door needs a floor'; else if (S.blocks.get(x, y + 1, z)) why = 'A door needs two free blocks';
      else { S.blocks.set(x, y, z, { t, o: r.id, h: 0 }); why = this.plan(r, { x, y: y + 1, z, b: 'dirt' }); S.blocks.del(x, y, z); cells.push([x, y + 1, z, t]); }
    }
    if (!why && kind === 'bed') {
      const [fx, fz] = FACE[f], X = x + fx, Z = z + fz; if (!floored() || !(S.blocks.get(X, y - 1, Z) || Math.max(S.g.floor(X + .5, Z + .5, y + .05), S.g.floor(X, Z, y + .05)) >= y - .55)) why = 'A bed needs a flat floor two blocks long';
      else { S.blocks.set(x, y, z, { t, o: r.id, h: 0 }); why = this.plan(r, { x: X, y, z: Z, b: 'dirt' }); S.blocks.del(x, y, z); cells.push([X, y, Z, 'bedh' + f]); }
    }
    return { why, cells, item };
  }
  place(r, c) {
    if (r.cool > this.sim.time) return no('Busy'); const p = this.placeWhy(r, c); if (p.why) return no(p.why); const b = this.bagOf(r); r.cool = this.sim.time + .14;
    if (!b.creative) useOne(b.s, c.i); for (const [x, y, z, t] of p.cells) { this.sim.blocks.set(x, y, z, { t, o: r.id, h: 0, ...(b.creative ? {} : { i: 1 }) }); this.sim.emit({ type: 'block', id: r.id, x, y, z, b: t }); }
    this.sim.count(r, 'blocks'); this.sim.count(r, 'laid'); if (/^door/.test(p.cells[0][3])) this.sim.count(r, 'doors'); this.touched(r); return yes();
  }
  // ---- ready parts
  /** Why this part cannot go up here, or { cells, need }. `c` = the aimed cell and the facing. */
  partWhy(r, c) {
    const S = this.sim, { x, y, z, p } = c; if (typeof p !== 'string' || !Object.hasOwn(PARTS, p)) return { why: 'Pick a part first' }; if (![x, y, z].every(Number.isInteger) || !Number.isInteger(c.f)) return { why: 'Bad block' };
    // the aimed cell follows every rule of a single block: reach, own land, resting on something
    const first = this.plan(r, { x, y, z, b: 'dirt' }); if (first && first !== 'There is already a block') return { why: first };
    const cells = []; let skipped = null; for (const q of layout(p, x, y, z, c.f)) { const why = this.plan(r, { x: q[0], y: q[1], z: q[2], b: 'dirt' }, true); if (!why) cells.push(q); else if (why === 'There is already a block' || why === 'That is inside the ground') skipped = why; else return { why }; }
    // a door needs both its cells
    const full = cells.filter(q => q[3] !== 'door' || cells.some(o => o !== q && o[3] === 'door' && o[0] === q[0] && o[2] === q[2] && Math.abs(o[1] - q[1]) === 1));
    if (!full.some(q => !q[5])) return { why: skipped || 'No room here' }; return { cells: full, need: cost(full) };
  }
  /** What is still missing from the bag for this: { item: count }. */
  lacking(r, need) { const b = this.bagOf(r), out = {}; if (b.creative) return out; for (const [k, n] of Object.entries(need)) { const short = n - count(b.s, k); if (short > 0) out[k] = short; } return out; }
  part(r, c) {
    const S = this.sim; if (r.cool > S.time) return no('Busy'); const p = this.partWhy(r, c); if (p.why) return no(p.why); const b = this.bagOf(r), short = Object.entries(this.lacking(r, p.need));
    if (short.length) return no(`You need ${short.map(([k, n]) => `${n} more ${(ITEMS[k]?.name || k.slice(1)).toLowerCase()}`).join(' and ')}`);
    const spent = {}; if (!b.creative) for (const [k, n] of Object.entries(p.need)) { let left = n; for (let i = b.s.length - 1; i >= 0 && left; i--) { const s = b.s[i]; if (!s || !matches(k, s[0])) continue; const q = Math.min(left, s[1]); spent[s[0]] = (spent[s[0]] || 0) + q; s[1] -= q; left -= q; if (!s[1]) b.s[i] = null; } }
    const set = []; for (const [x, y, z, item, f] of p.cells) { const t = placed(item, f); S.blocks.set(x, y, z, { t, o: r.id, h: 0, ...(b.creative ? {} : { i: 1 }) }); S.emit({ type: 'block', id: r.id, x, y, z, b: t }); set.push([x, y, z, t]); }
    p.cells.forEach((q, i) => { set[i][4] = q[5] ? null : q[3] === 'planks' ? '#planks' : q[3]; });
    r.cool = S.time + .6; this.lastPart.set(r.id, { set, spent }); S.sys.survive.toil(r); S.count(r, 'blocks'); S.count(r, 'laid', set.length); if (set.some(q => /^door/.test(q[3]))) S.count(r, 'doors'); this.touched(r); return yes({ n: set.length });
  }
  /** Takes down the last part again: what still stands goes, and its share of the material comes back. */
  undoPart(r) {
    const S = this.sim, last = this.lastPart.get(r.id); if (!last) return no('Nothing to undo'); if (r.car || r.ko) return no('Not now'); if (r.cool > S.time) return no('Busy');
    const stands = last.set.filter(([x, y, z, t]) => { const q = S.blocks.get(x, y, z); return q && q.t === t && q.o === r.id; }); if (stands.some(([x, y, z]) => this.boxes.has(`${x},${y},${z}`))) return no('Empty it first');
    // only what was paid for the cells still standing: a block broken off already gave itself back
    const bag = this.bagOf(r), pool = { ...last.spent }, got = {}; for (const q of stands) { const k = q[4] && Object.keys(pool).find(n => pool[n] > 0 && matches(q[4], n)); if (k) { pool[k]--; got[k] = (got[k] || 0) + 1; } }
    const back = Object.entries(got), probe = bag.s.map(s => s && [...s]); for (const [k, n] of back) if (n && add(probe, k, n)) return no('Your bag is full');
    for (const [k, n] of back) if (n) add(bag.s, k, n); for (const [x, y, z, t] of stands) { S.blocks.del(x, y, z); S.emit({ type: 'mine', id: r.id, x, y, z, b: 'planks', k: t, done: true }); }
    this.lastPart.delete(r.id); r.cool = S.time + .6; this.touched(r); return yes({ n: stands.length });
  }
  // ---- breaking
  near(r, x, y, z) { return Math.hypot(x + .5 - r.x, y + .5 - r.y - 1.4, z + .5 - r.z) <= REACH_BLOCK; }
  breakWhy(r, b, x, y, z) {
    const S = this.sim; if (!b) return 'Nothing to break'; if (r.car) return 'Get out of the car first'; if (!this.near(r, x, y, z)) return 'Too far away';
    if (b.o === 0) return container(b.t) ? 'This chest belongs to the village' : null; if (this.friend(b.o, r.id)) return null; const p = S.get(b.o); if (S.shielded(b.o)) return `${p.name} is away, so this is protected`; if (p && Math.hypot(x - p.home.x, z - p.home.z) < 5) return 'Home land can never be taken'; return null;
  }
  /** Time gathered on one target: only as fast as the clock, however often the order comes. */
  work(r, id, need) {
    const now = this.sim.time, d = r.dig; if (d?.id === id && now - d.t < .45) { d.p = Math.min(1, d.p + Math.min(.3, now - d.t) / need); d.t = now; } else r.dig = { id, t: now, p: Math.min(.999, .08 / need), new: true };
    return r.dig.p >= .999;
  }
  swing(r, tool) { if (r.dig.new) { r.dig.new = false; this.sim.emit({ type: 'act', id: r.id, tool: tool === 'shovel' ? 'spade' : tool === 'pick' ? 'pick' : 'axe' }); } }
  dig(r, c) {
    const S = this.sim, { x, y, z } = c, q = [x, y, z].every(Number.isInteger) && S.blocks.get(x, y, z); if (q && INFO[q.t].plant) return S.sys.survive.pick(r, x, y, z); const w = this.breakWhy(r, q, x, y, z); if (w) return no(w);
    const bag = this.bagOf(r), item = this.held(r, c.i), R = rule(q.t), own = q.o === 0 || this.friend(q.o, r.id); if (!own) S.alarm(q.o, r, 'attack', x, z);
    const quick = own && LEGACY.has(q.t) && !q.i;   // your own wood-and-stone blocks come apart at once, as they always have
    if (!bag.creative && !quick) { const done = this.work(r, key(x, y, z), breakTime(R, item) * (own ? 1 : 3)); this.swing(r, R.tool); if (!done) { if (!(r.tick > S.time)) { r.tick = S.time + .28; S.emit({ type: 'mine', id: r.id, x, y, z, b: chip(q.t), k: q.t, done: false }); } return yes({ p: r.dig.p }); } }
    else if (r.cool > S.time) return no('Busy');
    r.dig = null; r.cool = S.time + (bag.creative ? .14 : quick ? .2 : .08); this.breakBlock(r, x, y, z, item); if (!bag.creative && !quick && ITEMS[item]?.tool) this.wearOut(r, c.i); return yes({ done: true });
  }
  wearOut(r, i) { const b = this.bagOf(r); if (wear(b.s, i)) this.sim.emit({ type: 'c_broke', id: r.id }); this.touched(r); }
  /** Removes a block (both halves of a door), leaves what it leaves, and takes down what hung on it. */
  breakBlock(r, x, y, z, item, popped) {
    const S = this.sim, b = S.blocks.del(x, y, z); if (!b) return; const base = INFO[b.t].base, creative = !!r && this.bagOf(r).creative && !popped;
    S.emit({ type: 'mine', id: r?.id || 0, x, y, z, b: chip(b.t), k: b.t, done: true });
    if (base === 'door' || base === 'doorx') for (const d of [1, -1]) { const o = S.blocks.get(x, y + d, z); if (o && /^door/.test(o.t)) { S.blocks.del(x, y + d, z); S.emit({ type: 'mine', id: r?.id || 0, x, y: y + d, z, b: 'planks', k: o.t, done: true }); break; } }
    if (base === 'bed' || base === 'bedh') { const [fx, fz] = FACE[INFO[b.t].f], d = base === 'bed' ? 1 : -1, o = S.blocks.get(x + fx * d, y, z + fz * d); if (o && INFO[o.t].base === (base === 'bed' ? 'bedh' : 'bed')) { S.blocks.del(x + fx * d, y, z + fz * d); S.emit({ type: 'mine', id: r?.id || 0, x: x + fx * d, y, z: z + fz * d, b: 'planks', k: o.t, done: true }); } for (const p of S.players.values()) if (p.sleep && p.bed && Math.abs(p.bed[0] - x) + Math.abs(p.bed[2] - z) < 2 && p.bed[1] === y) S.sys.survive.wake(p); }
    const k = key(x, y, z), box = this.boxes.get(k); if (box) { this.boxes.delete(k); for (const s of box.s) if (s) this.spawn(s[0], s[1], x + .5, y + .2, z + .5, s[2]); }
    if (!creative) {
      // A block bought from the wood and stone purse gives the purse back; a bag block drops as an item.
      if (LEGACY.has(b.t) && !b.i) { if (r && this.friend(b.o, r.id)) for (const n of ['wood', 'stone']) r.inv[n] = Math.min(PURSE, r.inv[n] + (BLOCKS[b.t][n] || 0)); }
      else { const d = popped ? dropOf(b.t, 'pick_iron') : dropOf(b.t, item); if (d) this.spawn(d, 1, x + .5, y + .3, z + .5); else if (base === 'leaves' && hash(x + y, z, 4500) < .3) this.spawn('stick', 1, x + .5, y + .3, z + .5); }
    }
    this.popped(r, x, y, z);
  }
  popped(r, x, y, z) {
    const S = this.sim;
    FACE.forEach(([fx, fz], f) => { const q = S.blocks.get(x + fx, y, z + fz); if (q && q.t === 'ladder' + f) this.breakBlock(r, x + fx, y, z + fz, null, true); });
    const up = S.blocks.get(x, y + 1, z); if (up && /^doorx?[0-3]/.test(up.t) && S.g.raw(x + .5, z + .5) < y + .4) this.breakBlock(r, x, y + 1, z, null, true);
  }
  // ---- the ground itself
  /** What lies `d` metres under the original surface here: the same in every copy of the world. */
  stratum(x, z, d) {
    const i = Math.round(x), j = Math.round(z), h = height(i, j), steep = Math.hypot(height(i + 1.5, j) - h, height(i, j + 1.5) - h) / 1.5, rocky = steep > .7 || h > 60, u = hash(i, j, 4600 + Math.floor(d * 2));
    if (rocky || d >= 1.4 && h >= 1.2) {
      const up = rocky ? .03 : 0; if (d >= 4 && u < .08 + up) return 'gold_ore'; if (d >= 2.5 && u >= .1 && u < .22 + up) return 'iron_ore'; if ((d >= 1.4 || rocky) && u >= .25 && u < (d >= 1.4 ? .44 : .31)) return 'coal_ore'; return 'stone';
    }
    if (h < 1.2) return d > 1 ? 'gravel' : 'sand'; return d < .35 ? 'grass' : u < .12 ? 'gravel' : 'dirt';
  }
  /** Why the cube of earth (x,y,z) cannot be taken out, or null. */
  holeWhy(r, x, y, z) {
    const S = this.sim, H = S.g.holes; if (![x, y, z].every(Number.isInteger)) return 'Nothing to dig'; if (r.car) return 'Get out of the car first'; if (!this.near(r, x, y, z)) return 'Too far away';
    const mx = x + .5, mz = z + .5; if (!S.canEdit(r.id, mx, mz)) return S.land.get(mx, mz) ? 'This land belongs to someone else' : 'Claim this land first';
    if (!H.solid(x, y, z) || S.blocks.get(x, y, z)) return 'Nothing to dig'; if (!FACE6.some(([a, b, d]) => !H.solid(x + a, y + b, z + d))) return 'Dig from the open side';
    const t = H.level(x, z); if (y < t - DEPTH) return 'Too deep: solid bedrock';
    if (S.g.onDeck(mx, mz) || pathDist(mx, mz) < 3) return 'Not under a road or a bridge'; if (S.touching(mx, mz)) return 'Not this close to a building';
    if (common(mx, mz)) return 'This is common ground'; if (holdAt(mx, mz, 1)) return 'Not inside a place you can take over';
    if (y <= 0 && [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([a, b]) => S.g.raw(mx + a, mz + b) < 0)) return 'Water would rush in';
    for (let h = t; h < t + 6; h++) { const b = S.blocks.get(x, h, z); if (b?.o && !this.friend(b.o, r.id)) return "Not under someone else's building"; }
    for (const o of S.near(mx, mz, 1)) if (Math.hypot(o.x - mx, o.z - mz) < o.r + .7) return o.kind.startsWith('rock') ? 'A boulder is in the way' : 'A tree is in the way';
    for (const c of S.cars.values()) if (Math.hypot(c.x - mx, c.z - mz) < 2.6 && Math.abs(c.y - t) < 2) return 'A car is parked here';
    if ((H.count.get(r.id) || 0) >= MAX_HOLE) return 'You have dug as much as one person may'; return null;
  }
  /** Takes one cube of earth out. It drops what it was: grass or dirt on top, stone and ores deeper down. */
  hole(r, c) {
    const S = this.sim, H = S.g.holes, { x, y, z } = c, w = this.holeWhy(r, x, y, z); if (w) return no(w);
    const bag = this.bagOf(r), item = this.held(r, c.i), t = H.level(x, z), mat = this.stratum(x + .5, z + .5, t - 1 - y), R = rule(mat);
    if (!bag.creative) { const done = this.work(r, `g${key(x, y, z)}`, breakTime(R, item)); this.swing(r, R.tool); if (!done) { if (!(r.tick > S.time)) { r.tick = S.time + .28; S.emit({ type: 'c_dig', id: r.id, x, y, z, k: mat, done: false }); } return yes({ p: r.dig.p }); } }
    else if (r.cool > S.time) return no('Busy');
    r.dig = null; r.cool = S.time + .14; const old = H.get(x, z), o = old?.o || r.id, m = (old?.m || 0) | 1 << t - 1 - y; H.set(x, z, t, m, o); S.g.version++; S.sys.survive.toil(r, .02);
    S.emit({ type: 'hole', id: r.id, x, z, t, m, o }); S.emit({ type: 'c_dig', id: r.id, x, y, z, k: mat, done: true }); S.count(r, 'dug');
    if (!bag.creative) { const drop = mat === 'grass' ? (hash(x, z, 4700) < .3 ? 'grass' : 'dirt') : mat === 'stone' ? (ITEMS[item]?.tool === 'pick' ? 'cobble' : null) : dropOf(mat, item); if (drop) this.spawn(drop, 1, x + .5, y + .3, z + .5); if (ITEMS[item]?.tool) this.wearOut(r, c.i); }
    this.popped(r, x, y, z); return yes({ done: true });
  }
  // ---- trees and boulders
  chop(r, c) {
    const S = this.sim; if (r.car) return no('Get out of the car first'); let o = null; for (const q of S.near(r.x, r.z, 7)) if (q.id === c.o) { o = q; break; } if (!o) return no('Nothing to chop');
    if (Math.hypot(o.x - r.x, o.z - r.z) - o.r > TREE_REACH || Math.abs(o.y - r.y) > 3) return no('Stand closer'); const w = S.land.get(o.x, o.z); if (w && !this.friend(w, r.id)) return no(`This belongs to ${S.get(w).name}`); if (r.cool > S.time) return no('Busy');
    const bag = this.bagOf(r), item = this.held(r, c.i), rock = o.kind.startsWith('rock'), t = ITEMS[item], good = t?.tool === (rock ? 'pick' : 'axe'), need = bag.creative ? 1 : good ? [0, 5, 4, 3][t.tier] : rock ? 16 : 8;
    r.cool = S.time + (bag.creative ? .14 : .38); o.hew = (o.hew || 0) + 1; const done = o.hew >= need; const e = { type: 'hit', id: r.id, tool: rock ? 'pick' : 'axe', x: o.x, z: o.z, item: o, done };
    S.emit({ type: 'act', id: r.id, tool: e.tool });
    if (done) {
      o.hew = 0; S.gone.set(o.id, S.time); S.count(r, rock ? 'rocks' : 'trees');
      if (!bag.creative) {
        const a = Math.atan2(r.x - o.x, r.z - o.z), drop = (k, n, i) => { const u = a + (i - 1) * .55, R = o.r + .55, X = o.x + Math.sin(u) * R, Z = o.z + Math.cos(u) * R; this.spawn(k, n, X, S.floorAt(X, Z, o.y + 2) + .2, Z); };
        if (!rock) { drop(o.kind === 'pine' ? 'log_pine' : 'log', Math.round(3 + 3 * o.scale), 1); if (hash(o.x | 0, o.z | 0, 4800) < .6) drop('stick', 2, 2); }
        else if (good) { drop('cobble', Math.round(3 + 3 * o.scale), 1); const u = hash(o.x | 0, o.z | 0, 4900), high = o.y > 30; if (u < .4) drop('coal', 1 + (u * 10 | 0) % 3, 0); else if (t.tier >= 2 && u < (high ? .75 : .58)) drop('raw_iron', 1 + (u * 100 | 0) % 2, 2); else if (t.tier >= 3 && u > (high ? .82 : .92)) drop('raw_gold', 1, 2); }
      }
    }
    if (!bag.creative && t?.tool) this.wearOut(r, c.i); S.emit(e); return yes({ done });
  }
  // ---- doors, chests, furnaces
  use(r, c) {
    const S = this.sim, { x, y, z } = c, b = [x, y, z].every(Number.isInteger) && S.blocks.get(x, y, z); if (!b) return no('Nothing to use'); if (r.car) return no('Get out of the car first'); if (!this.near(r, x, y, z)) return no('Too far away');
    const I = INFO[b.t], mine = b.o === 0 || this.friend(b.o, r.id);
    if (I.base === 'door' || I.base === 'doorx') {
      if (!mine) return no('This door is locked'); const t = (I.base === 'door' ? 'doorx' : 'door') + I.f, cells = [y - 1, y, y + 1].filter(Y => { const q = S.blocks.get(x, Y, z); return q && q.t === b.t; }).slice(0, 2);
      if (I.base === 'doorx') for (const p of S.players.values()) if (p.online && fl(p.x) === x && fl(p.z) === z && p.y < cells[0] + 2 && p.y + 1.7 > cells[0]) return no('Someone is standing in the door');
      for (const Y of cells) { const q = S.blocks.get(x, Y, z); q.t = t; S.emit({ type: 'block', id: q.o, x, y: Y, z, b: t }); } return yes();
    }
    if (I.base === 'bed' || I.base === 'bedh') return S.sys.survive.useBed(r, x, y, z); if (I.plant) return S.sys.survive.pick(r, x, y, z);
    const type = container(b.t); if (!type) return no('Nothing to use'); if (!mine) return no('This is locked'); this.box(key(x, y, z), type); r.box = key(x, y, z); this.touched(r); return yes();
  }
  box(k, type) { let b = this.boxes.get(k); if (!b) { b = type === 'furnace' || type === 'campfire' ? { type, s: empty(3), burn: 0, max: 0, p: 0 } : { type, s: empty(BOX) }; this.boxes.set(k, b); } return b; }
  /** The container this person has open, if it is still there and still in reach. */
  open(r) { if (!r.box) return null; if (r.box.startsWith('hold:')) { const c = this.boxes.get(r.box); if (c && this.sim.sys.holds.holds(r, r.box)) return c; r.box = null; this.touched(r); return null; } const [x, y, z] = r.box.split(',').map(Number), q = this.sim.blocks.get(x, y, z), b = this.boxes.get(r.box); if (!q || !b || !container(q.t) || !this.near(r, x, y, z) || q.o && !this.friend(q.o, r.id)) { r.box = null; this.touched(r); return null; } return b; }
  /** [where, index] of a move: 'b' the bag, 'c' the open container. */
  side(r, a) { if (!Array.isArray(a)) return null; const bag = this.bagOf(r), box = a[0] === 'c' ? this.open(r) : null, list = a[0] === 'b' ? this.hand(bag) : box?.s; return list && int(a[1], 0, list.length - 1) ? { list, i: a[1], box } : null; }
  /** Furnace slots take only what belongs there; nothing goes into the result slot. */
  fits(box, i, item) { if (box?.type === 'campfire') return i === 0 && cooks(item); return !box || box.type !== 'furnace' || (i === 0 ? !!SMELT[item] : i === 1 ? !!FUEL[item] : false); }
  moveItems(r, a, b, n) {
    if (this.bagOf(r).creative) { const A = this.side(r, a), B = this.side(r, b); if (!A || !B || A.box || B.box) return no('Not in creative play'); move(A.list, A.i, B.list, B.i, n); this.touched(r); return yes(); }
    const A = this.side(r, a), B = this.side(r, b); if (!A || !B) return no('Open it again'); const x = A.list[A.i], y = B.list[B.i]; if (!x) return no('Nothing there'); if (!this.fits(B.box, B.i, x[0]) || y && y[0] !== x[0] && !this.fits(A.box, A.i, y[0])) return no('That does not go there');
    if (!move(A.list, A.i, B.list, B.i, n)) return no('No room there'); this.touched(r); if (A.box || B.box) this.watchers(r.box); return yes();
  }
  quick(r, a) {
    const A = this.side(r, a), bag = this.bagOf(r), box = this.open(r); if (!A || !A.list[A.i]) return no('Nothing there'); if (bag.creative) return no('Not in creative play');
    const [k, n, d] = A.list[A.i]; let left = n;
    if (a[0] === 'c') left = add(bag.s, k, n, d);
    else if (box?.type === 'chest') left = add(box.s, k, n, d);
    else if (box) { const i = box.type === 'campfire' ? (cooks(k) ? 0 : -1) : SMELT[k] ? 0 : FUEL[k] ? 1 : -1; if (i < 0) return no('That does not go there'); const s = box.s[i]; if (s && s[0] !== k) return no('No room there'); const m = Math.min(n, stackOf(k) - (s?.[1] || 0)); if (m) box.s[i] = [k, (s?.[1] || 0) + m]; left = n - m; }
    else { const to = a[1] < HOTBAR ? [HOTBAR, BAG] : [0, HOTBAR], part = A.list.slice(...to); left = add(part, k, n, d); part.forEach((v, i) => A.list[to[0] + i] = v); }
    if (left === n) return no('No room there'); if (left) A.list[A.i][1] = left; else A.list[A.i] = null; this.touched(r); if (box) this.watchers(r.box); return yes();
  }
  watchers(k) { for (const p of this.sim.players.values()) if (p.box === k) this.touched(p); }
  throwItem(r, i, n) {
    const b = this.bagOf(r), list = this.hand(b); if (!int(i, 0, list.length - 1) || !list[i]) return no('Nothing to throw'); if (b.creative) { list[i] = null; this.touched(r); return yes(); }
    const [k, have, d] = list[i], m = int(n, 1, have) ? n : have, x = r.x + Math.sin(r.dir) * 1.8, z = r.z + Math.cos(r.dir) * 1.8; if (this.drops.size >= MAX_DROPS) return no('Too much is lying about');
    if (m === have) list[i] = null; else list[i][1] -= m; this.spawn(k, m, x, this.sim.floorAt(x, z, r.y + 1) + .2, z, d, 1.5); this.touched(r); return yes();
  }
  // ---- making things
  /** How often a recipe could be made now. */
  possible(r, q) { const b = this.bagOf(r); let n = 99; for (const [k, v] of Object.entries(q.need)) n = Math.min(n, fl(count(b.s, k) / v)); for (const [k, v] of Object.entries(q.purse || {})) n = Math.min(n, fl(r.inv[k] / v)); return n; }
  make(r, id, times = 1) {
    if (!Object.hasOwn(RECIPES, id)) return no('Unknown recipe'); if (!int(times, 1, 64)) return no('Bad amount'); const q = RECIPES[id], b = this.bagOf(r); if (b.creative) return no('Creative play has everything already');
    if (q.arm) return this.arm(r, q, times);
    let done = 0; for (; done < times && this.possible(r, q) > 0; done++) {
      const next = b.s.map(s => s && [...s]); for (const [k, v] of Object.entries(q.need)) take(next, k, v);
      if (q.out && add(next, q.out, q.n)) break; if (q.give && Object.entries(q.give).some(([k, v]) => r.inv[k] + v > PURSE)) break;
      b.s = next; for (const [k, v] of Object.entries(q.purse || {})) r.inv[k] -= v; for (const [k, v] of Object.entries(q.give || {})) r.inv[k] += v;
    }
    if (!done) return no(this.possible(r, q) > 0 ? 'Your bag is full' : 'You are missing materials'); this.touched(r); this.sim.emit({ type: 'c_made', id: r.id, k: q.out, n: q.n * done }); return yes({ made: done });
  }
  /** Weapons and rounds go to the belt, not into the bag. */
  arm(r, q, times) {
    const p = this.sim.sys.combat.of(r), b = this.bagOf(r), W = WEAPONS[q.arm]; let done = 0; if (q.whole ? p.guns[q.arm] : !p.guns[q.arm]) return no(q.whole ? 'You already have this' : `Make a ${W.name.toLowerCase()} first`);
    for (; done < (q.whole ? 1 : times) && this.possible(r, q) > 0; done++) { const G = p.guns[q.arm]; if (G && G[1] >= W.max) break; for (const [k, v] of Object.entries(q.need)) take(b.s, k, v); if (G) G[1] = Math.min(W.max, G[1] + q.n); else { const in1 = Math.min(q.n, W.mag || q.n); p.guns[q.arm] = [in1, q.n - in1]; } }
    if (!done) return no(this.possible(r, q) > 0 ? 'You cannot carry more rounds' : 'You are missing materials'); this.touched(r); this.sim.emit({ type: 'c_made', id: r.id, k: null, n: q.n * done, arm: q.arm }); return yes({ made: done });
  }
  // ---- creative play (solo only: a room server never sets `solo`)
  mode(r, on) { if (on && !this.solo) return no('Creative play is for solo worlds only'); const b = this.bagOf(r); b.creative = on; if (!on) { b.fly = false; r.rise = 0; } r.dig = null; r.box = null; this.touched(r); return yes(); }
  give(r, k, i) { const b = this.bagOf(r); if (!b.creative || !this.solo) return no('Only in creative play'); if (!has(k) || !int(i, 0, HOTBAR - 1)) return no('Unknown item'); b.c[i] = ITEMS[k].tool ? [k, 1, ITEMS[k].wear] : [k, stackOf(k)]; this.touched(r); return yes(); }
  fly(r, on) { const b = this.bagOf(r); if (on && !(b.creative && this.solo)) return no('Flying is for creative play'); b.fly = on; r.rise = 0; if (on) { r.climb = null; r.y += .3; r.air = false; r.vy = 0; } else { r.air = true; r.vy = 0; r.jy = r.y; } this.touched(r); return yes(); }
  // ---- drops
  spawn(k, n, x, y, z, wearLeft, delay = .5) {
    if (!has(k) || !(n > 0)) return;
    for (const d of this.drops.values()) if (d.k === k && k !== 'backpack' && !ITEMS[k].tool && d.n + n <= stackOf(k) && Math.hypot(d.x - x, d.z - z) < .7 && Math.abs(d.y - y) < 1) { d.n += n; this.sim.emit({ type: 'c_left', d: d.id, n: d.n }); return; }
    while (this.drops.size >= MAX_DROPS) this.gone([...this.drops.values()].find(d => d.k !== 'backpack').id);
    const d = { id: this.nextDrop++, k, n, x: r2(x), y: r2(this.sim.floorAt(x, z, y + .2)), z: r2(z), t: this.sim.time, wait: delay, ...(wearLeft ? { w: wearLeft } : {}) }; this.drops.set(d.id, d); this.sim.emit({ type: 'c_drop', d: [d.id, k, n, d.x, d.y, d.z] });
  }
  gone(id, by, k, n) { this.drops.delete(id); this.sim.emit({ type: 'c_gone', d: id, ...(by ? { id: by, k, n } : {}) }); }
  pickUp() {
    const S = this.sim, now = S.time;
    for (const d of this.drops.values()) {
      if (d.k === 'backpack') continue; if (now - d.t > DROP_LIFE) { this.gone(d.id); continue; } if (now - d.t < d.wait) continue;
      for (const r of S.players.values()) {
        if (!r.online || r.car || r.ko || r.sleep || Math.hypot(d.x - r.x, d.z - r.z) > PICK || d.y - r.y > 2 || r.y - d.y > 1.5) continue; const b = this.bagOf(r); if (b.creative) continue;
        const left = add(b.s, d.k, d.n, d.w), got = d.n - left; if (!got) continue; this.touched(r); if (left) { d.n = left; S.emit({ type: 'c_left', d: d.id, n: left }); S.emit({ type: 'c_got', id: r.id, k: d.k, n: got }); } else this.gone(d.id, r.id, d.k, got); break;
      }
    }
  }
  // ---- time
  smelt(dt) {
    for (const [k, f] of this.boxes) {
      if (f.type !== 'furnace' && f.type !== 'campfire') continue; const [a, fuel, out] = f.s, open = f.type === 'campfire', made = a && (!open || cooks(a[0])) && SMELT[a[0]], ready = made && (!out || out[0] === made && out[1] < stackOf(made)); if (open) { f.burn = f.max = 1; if (!ready) { f.p = 0; continue; } f.p += dt; if (f.p >= SMELT_TIME * 1.5) { f.p = 0; useOne(f.s, 0); if (f.s[2]) f.s[2][1]++; else f.s[2] = [made, 1]; this.watchers(k); } continue; } if (!f.burn && !(ready && fuel)) { f.p = Math.max(0, f.p - dt * 2); continue; }
      if (!f.burn && ready && fuel) { f.burn = f.max = FUEL[fuel[0]]; useOne(f.s, 1); this.watchers(k); }
      f.burn = Math.max(0, f.burn - dt); if (!ready) { f.p = Math.max(0, f.p - dt * 2); continue; } f.p += dt; if (f.p >= SMELT_TIME - 1e-6) { f.p = 0; useOne(f.s, 0); if (f.s[2]) f.s[2][1]++; else f.s[2] = [made, 1]; this.watchers(k); }
    }
  }
  seed() {
    const S = this.sim; this.seeded = true;
    for (const s of this.spots) { if (S.blocks.get(s.x, s.y, s.z)) continue; S.blocks.set(s.x, s.y, s.z, { t: 'chest0', o: 0, h: 0 }); this.fill(s, 0); S.emit({ type: 'block', id: 0, x: s.x, y: s.y, z: s.z, b: 'chest0' }); }
  }
  fill(s, round) { const b = this.box(key(s.x, s.y, s.z), 'chest'); b.round = round; b.since = null; for (const [i, k, n] of lootFor(s.n, round)) b.s[i] = ITEMS[k].tool ? [k, 1, ITEMS[k].wear] : [k, n]; }
  /** An emptied village chest is filled again after a while. */
  refill() { for (const s of this.spots) { const k = key(s.x, s.y, s.z), b = this.boxes.get(k); if (!b || b.s.some(Boolean)) continue; b.since ??= this.sim.time; if (this.sim.time - b.since > REFILL) { this.fill(s, (b.round || 0) + 1); this.watchers(k); } } }
  step() {
    if (this.remote) return; if (!this.seeded) this.seed(); if (this.sim.tick % 3 === 0) this.pickUp(); this.smelt(1 / 30); if (this.sim.tick % 300 === 0) this.refill();
  }
  // ---- what a phone gets
  view(r) { const b = this.bagOf(r), box = this.open(r); return { s: b.s, c: b.c, creative: b.creative, fly: b.fly, v: b.v, box: box ? { key: r.box, type: box.type, s: box.s, p: r2(box.p || 0), burn: r2(box.burn || 0), max: box.max || 0 } : null }; }
  net(r) { if (!r.bag && !r.box) return null; const b = this.bagOf(r); if (r.sent === b.v && this.sim.time - r.sentAt < (r.box ? .3 : 3)) return null; r.sent = b.v; r.sentAt = this.sim.time; return this.view(r); }
  take(d, me) { if (!me || !d) return; me.bag = { s: tidy(d.s, d.s?.length === HOTBAR ? HOTBAR : BAG), c: tidy(d.c, HOTBAR), creative: !!d.creative, fly: !!d.fly, v: d.v }; me.box = d.box ? d.box.key : null; if (d.box) this.boxes.set(d.box.key, { type: d.box.type, s: d.box.s, p: d.box.p, burn: d.box.burn, max: d.box.max }); }
  dropList() { return [...this.drops.values()].map(d => [d.id, d.k, d.n, d.x, d.y, d.z, d.w || 0]); }
  /** World state a phone gets when it joins a room (same form as save, without private things). */
  share() { return { drops: this.dropList() }; }
  save() { return { v: 1, next: this.nextDrop, drops: this.dropList(), boxes: [...this.boxes].map(([k, b]) => [k, b]), bags: this.sim.list.filter(r => r.bag).map(r => [r.id, { s: r.bag.s, c: r.bag.c, creative: r.bag.creative }]) }; }
  restore(s) {
    for (const [id, k, n, x, y, z, w] of s.drops || []) if (has(k)) this.drops.set(id, { id, k, n, x, y, z, t: this.sim.time, wait: .5, ...(w ? { w } : {}) }); this.nextDrop = s.next || Math.max(0, ...this.drops.keys()) + 1;
    for (const [k, b] of s.boxes || []) this.boxes.set(k, b.type === 'furnace' || b.type === 'campfire' ? { type: b.type, s: tidy(b.s, 3), burn: +b.burn || 0, max: +b.max || 0, p: +b.p || 0 } : { type: 'chest', s: tidy(b.s, BOX), round: b.round, since: b.since });
    for (const [id, b] of s.bags || []) { const r = this.sim.get(id); if (r) r.bag = { s: tidy(b.s, b.s?.length === HOTBAR ? HOTBAR : BAG), c: tidy(b.c, HOTBAR), creative: !!b.creative && this.solo, fly: false, v: 1 }; }
  }
}
