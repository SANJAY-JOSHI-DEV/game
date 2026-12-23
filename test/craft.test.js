// Block mode: bag, placing, breaking, digging, trees, drops, crafting, chests, furnaces, doors, ladders, saving and rooms.
import { holdAt } from '../src/core/holds.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, STEP, BODY } from '../src/core/sim.js';
import { Host } from '../src/core/host.js';
import { BLOCKS, KINDS, LEGACY, INFO, Blocks } from '../src/core/blocks.js';
import { ITEMS, RECIPES, SMELT, FUEL, BLOCK_ITEMS, placed, rule, breakTime, dropOf } from '../src/core/craft/items.js';
import { add, count, move, empty, tidy } from '../src/core/craft/bag.js';
import { Room, PROTOCOL } from '../src/core/room.js';
import { Remote } from '../src/app/remote.js';

/** A person on a level spot of their own land, with a wide claim around them. */
function fresh(host) {
  const s = host ? host.sim : new Sim(undefined, { cars: false, wild: false });
  let at = null; for (let k = 0; k < 4000 && !at; k++) { const x = 60 + (k % 63) * 7 + .5, z = -200 - Math.floor(k / 63) * 7 + .5, h = s.g.raw(x, z); if (h < 2 || h > 40 || holdAt(x, z, 20)) continue; let ok = true; for (let i = -6; i <= 6 && ok; i += 2) for (let j = -6; j <= 6; j += 2) if (Math.abs(s.g.raw(x + i, z + j) - h) > .45 || s.clearance(x + i, z + j) < .3) { ok = false; break; } if (ok) at = [x, z]; }
  const r = s.add({ name: 'A', x: at[0], z: at[1] }); r.goal = 99; s.land.disc(r.id, r.x, r.z, 14, () => true); s.step(); return [s, r, s.sys.craft];
}
const floor = (s, x, z) => Math.round(s.g.raw(x + .5, z + .5));
/** Waits out the pause between two orders, then gives one. */
const order = (s, r, c) => { r.cool = 0; return s.command(r.id, c); };
const hold = (s, r, items) => { const b = s.sys.craft.bagOf(r); items.forEach((v, i) => { b.s[i] = v && [...v]; }); };
const spot = (s, r, dx = 2, dz = 0) => { const x = Math.floor(r.x) + dx, z = Math.floor(r.z) + dz; return [x, floor(s, x, z), z]; };
/** Holds the break order until the thing is gone; returns the seconds it took. */
function mine(s, r, c) { const t0 = s.time; for (let i = 0; i < 900; i++) { const q = order(s, r, c); if (!q.ok) return q; if (q.done) return { ok: true, secs: s.time - t0 }; for (let k = 0; k < 3; k++) s.step(); } return { ok: false, why: 'never' }; }
const bagCount = (s, r, k) => count(s.sys.craft.bagOf(r).s, k);
const collect = (s, r) => { for (const d of [...s.sys.craft.drops.values()]) Object.assign(r, { x: d.x, z: d.z, y: d.y, px: d.x, pz: d.z }), [...Array(30)].forEach(() => s.step()); };

test('at least 24 block types; every item, recipe, fuel and drop points at something real; the first nine stay the only purse blocks', () => {
  assert.ok(new Set(KINDS.map(k => INFO[k].base)).size >= 24);
  assert.deepEqual(Object.keys(BLOCKS), [...LEGACY]); for (const k of KINDS) { assert.ok(BLOCKS[k].name, k); const d = dropOf(k, 'pick_iron'); if (d) assert.ok(ITEMS[d], `${k} drops ${d}`); assert.ok(rule(k).hard > 0); }
  for (const k of BLOCK_ITEMS) for (const f of [0, 1, 2, 3]) assert.ok(KINDS.includes(placed(k, f)), k);
  for (const [id, q] of Object.entries(RECIPES)) { if (q.out) assert.ok(ITEMS[q.out], id); for (const n of Object.keys(q.need)) assert.ok(n[0] === '#' || ITEMS[n], `${id} needs ${n}`); }
  for (const [a, b] of Object.entries(SMELT)) assert.ok(ITEMS[a] && ITEMS[b]); for (const k in FUEL) assert.ok(ITEMS[k]);
});
test('stacks merge, split and swap without making or losing anything', () => {
  const a = empty(4); assert.equal(add(a, 'dirt', 100), 0); assert.deepEqual(a[0], ['dirt', 64]); assert.deepEqual(a[1], ['dirt', 36]); assert.equal(add(a, 'dirt', 200), 200 - 128 - 28); assert.equal(count(a, 'dirt'), 256);
  const b = empty(2); add(b, 'stone', 10); assert.ok(move(b, 0, b, 1, 4)); assert.deepEqual(b, [['stone', 6], ['stone', 4]]); assert.ok(move(b, 1, b, 0)); assert.deepEqual(b, [['stone', 10], null]); assert.ok(!move(b, 0, b, 0));
  b[1] = ['pick_wood', 1, 7]; assert.ok(!move(b, 0, b, 1, 3), 'half a stack cannot swap'); assert.ok(move(b, 0, b, 1)); assert.deepEqual(b, [['pick_wood', 1, 7], ['stone', 10]]);
  assert.deepEqual(tidy([['nope', 3], ['dirt', 999], ['axe_iron', 5, 1e9], ['dirt', -1]], 4), [null, ['dirt', 64], ['axe_iron', 1, 250], null]);
});
test('a bag block is placed only from the bag, on own land, in reach; breaking drops it and walking over picks it up', () => {
  const [s, r, C] = fresh(), [x, y, z] = spot(s, r); const put = o => order(s, r, { t: 'c_place', x, y, z, i: 0, f: 0, ...o });
  assert.ok(!put().ok, 'empty hand'); hold(s, r, [['dirt', 2]]); assert.ok(!put({ x: x + 40 }).ok, 'far'); assert.ok(!put({ x: x + .5 }).ok); assert.ok(!put({ i: 99 }).ok);
  assert.ok(put().ok); assert.equal(s.blocks.get(x, y, z).t, 'dirt'); assert.equal(C.bagOf(r).s[0][1], 1); assert.ok(!put().ok, 'cell taken'); assert.ok(put({ y: y + 1 }).ok); assert.equal(C.bagOf(r).s[0], null);
  const wood = r.inv.wood; hold(s, r, []); assert.ok(mine(s, r, { t: 'c_dig', x, y: y + 1, z, i: 0 }).ok); assert.equal(C.drops.size, 1); assert.equal(bagCount(s, r, 'dirt'), 0); collect(s, r); assert.equal(bagCount(s, r, 'dirt'), 1); assert.equal(C.drops.size, 0); assert.equal(r.inv.wood, wood);
  const other = s.add({ name: 'B', x: r.x + 60, z: r.z }); const q = s.sys.craft; q.bagOf(other).s[0] = ['dirt', 5]; Object.assign(other, { x: x - 1, z: z + 1, y: r.y }); assert.ok(!order(s, other, { t: 'c_place', x: x - 1, y, z: z - 1, i: 0 }).ok, 'foreign land');
});
test('the old purse order cannot be used to get bag blocks, and a bag block never turns back into purse wood', () => {
  const [s, r] = fresh(), [x, y, z] = spot(s, r); r.inv.wood = 10;
  for (const b of ['dirt', 'gold_block', 'chest0', 'constructor']) assert.ok(!order(s, r, { t: 'block', x, y, z, b }).ok, b);
  hold(s, r, [['planks', 1]]); assert.ok(order(s, r, { t: 'c_place', x, y, z, i: 0 }).ok); assert.ok(mine(s, r, { t: 'mine', x, y, z }).ok); assert.equal(r.inv.wood, 10); assert.equal(s.sys.craft.drops.size, 1);
  assert.ok(order(s, r, { t: 'block', x, y, z, b: 'planks' }).ok); assert.equal(r.inv.wood, 9); assert.ok(mine(s, r, { t: 'c_dig', x, y, z, i: 0 }).ok); assert.equal(r.inv.wood, 10, 'purse block gives purse back'); assert.equal(s.sys.craft.drops.size, 1);
});
test('breaking takes time by hardness, tools shorten it and wear out, spamming orders does not speed it up', () => {
  const [s, r, C] = fresh(), [x, y, z] = spot(s, r), put = t => s.blocks.set(x, y, z, { t, o: r.id, h: 0, i: 1 });
  put('stone'); hold(s, r, []); let n = 0; while (!order(s, r, { t: 'c_dig', x, y, z, i: 0 }).done && n < 500) n++; assert.equal(n, 500, 'no time passed, nothing breaks'); assert.ok(s.blocks.get(x, y, z));
  const bare = mine(s, r, { t: 'c_dig', x, y, z, i: 0 }).secs; put('stone'); hold(s, r, [['pick_iron', 1, 2]]); const iron = mine(s, r, { t: 'c_dig', x, y, z, i: 0 }).secs;
  assert.ok(bare > rule('stone').hard * .8 && bare < rule('stone').hard * 1.5, `bare ${bare}`); assert.ok(iron < bare / 4, `iron ${iron}`); assert.equal(C.bagOf(r).s[0][2], 1);
  put('dirt'); mine(s, r, { t: 'c_dig', x, y, z, i: 0 }); assert.equal(C.bagOf(r).s[0], null, 'worn out'); assert.equal(breakTime(rule('dirt'), 'shovel_wood') < breakTime(rule('dirt'), undefined), true);
  C.drops.clear(); put('iron_ore'); hold(s, r, [['pick_wood', 1, 60]]); mine(s, r, { t: 'c_dig', x, y, z, i: 0 }); assert.equal(C.drops.size, 0, 'wooden pick gets no iron'); put('iron_ore'); hold(s, r, [['pick_stone', 1, 60]]); mine(s, r, { t: 'c_dig', x, y, z, i: 0 }); assert.equal([...C.drops.values()][0].k, 'raw_iron');
});
test('rivals break blocks slowly, not while the owner is away, and never by home', () => {
  const [s, a, C] = fresh(), [x, y, z] = spot(s, a, 7, 0), b = s.add({ name: 'B', x: a.x + 80, z: a.z }); s.blocks.set(x, y, z, { t: 'dirt', o: a.id, h: 0, i: 1 }); Object.assign(b, { x: x - 1.5, z: z + .5, y: floor(s, x, z) });
  const own = breakTime(rule('dirt')); const q = mine(s, b, { t: 'c_dig', x, y, z, i: 0 }); assert.ok(q.ok && q.secs > own * 2.2, `${q.secs}`); assert.ok(a.alarm);
  s.blocks.set(x, y, z, { t: 'dirt', o: a.id, h: 0, i: 1 }); s.setOnline(a.id, false); assert.ok(!order(s, b, { t: 'c_dig', x, y, z, i: 0 }).ok); assert.ok(!order(s, b, { t: 'mine', x, y, z }).ok);
  s.setOnline(a.id, true); Object.assign(a, { home: { x: x + .5, z: z + .5 } }); assert.ok(!order(s, b, { t: 'c_dig', x, y, z, i: 0 }).ok); 
});
test('cubes come out of the ground: dirt first, stone and ores deeper, the same everywhere, only on your own land', () => {
  const [s, r, C] = fresh(), H = s.g.holes, x = Math.floor(r.x) + 3, z = Math.floor(r.z), t = H.level(x, z); const seen = new Set(); hold(s, r, [['pick_iron', 1, 250]]);
  const go = y => mine(s, r, { t: 'c_hole', x, y, z, i: 0 });
  assert.equal(go(t - 3).why, 'Dig from the open side'); { const q = go(t - 1); assert.ok(q.ok, q.why); } assert.equal(s.g.at(x + .5, z + .5), t - 1); assert.ok(H.open(x + .5, z + .5)); assert.equal(go(t - 1).why, 'Nothing to dig');
  for (let d = 1; d < 3; d++) assert.ok(go(t - 1 - d).ok); assert.equal(s.g.at(x + .5, z + .5), t - 3);
  for (const d of C.drops.values()) seen.add(d.k); assert.ok(seen.has('dirt') || seen.has('grass'), [...seen].join()); assert.ok(seen.has('cobble') || seen.has('coal'), [...seen].join()); assert.equal(H.count.get(r.id), 3);
  assert.ok(s.clearance(x + .5, z + .5) < .5 && s.clearance(x + .5, z + .5, r, t - 3 + .55, t - 3 + 1.7) > 0, 'walls around, room inside');
  const d = new Sim(undefined, { cars: false, wild: false }).sys.craft; for (let i = 0; i < 50; i++) assert.equal(C.stratum(i * 7, -i * 3, 3), d.stratum(i * 7, -i * 3, 3));
  const kinds = new Set(); for (let i = -900; i < 900; i += 3) for (let j = -900; j < 900; j += 9) kinds.add(C.stratum(i, j, 4.5)); for (const k of ['coal_ore', 'iron_ore', 'gold_ore', 'stone']) assert.ok(kinds.has(k), k);
  for (const bad of [{ x: x + .5 }, { y: 'x' }, { x: 1e9 }, { z: NaN }, { y: t + 40 }]) assert.ok(!order(s, r, { t: 'c_hole', x, y: t - 4, z, i: 0, ...bad }).ok, JSON.stringify(bad));
  const q = new Sim(JSON.parse(JSON.stringify(s.save())), { cars: false, wild: false }); assert.equal(q.g.at(x + .5, z + .5), t - 3); assert.equal(q.g.holes.count.get(r.id), 3);
  delete r.cool; Object.assign(r, { x: r.x + 60 }); assert.equal(order(s, r, { t: 'c_hole', x: Math.floor(r.x) + 2, y: H.level(Math.floor(r.x) + 2, z) - 1, z, i: 0 }).why, 'Claim this land first');
});
test('a person walks into a hole, stands on its floor, cannot walk through its walls and jumps out of a shallow one', () => {
  const [s, r] = fresh(), H = s.g.holes, x = Math.floor(r.x) + 2, z = Math.floor(r.z), t = H.level(x, z); hold(s, r, [['shovel_iron', 1, 250]]);
  H.set(x, z, t, 1, r.id); Object.assign(r, { x: x - .6, z: z + .5, y: s.g.at(x - .6, z + .5) }); const walk = (a, sec, f) => { for (let i = 0; i < sec * 30; i++) { s.input(r.id, { a, m: .5, s: false }); f?.(i); s.step(); } };
  walk(Math.PI / 2, 1.1); assert.ok(Math.abs(r.y - (t - 1)) < .05, `stands on the floor ${r.y - t}`); walk(Math.PI / 2, 1.5); assert.ok(r.x < x + 1, 'the far wall holds');
  walk(-Math.PI / 2, 3, i => i % 20 === 0 && s.command(r.id, { t: 'jump' })); assert.ok(r.x < x - .1 && r.y > t - .7, `climbed out, ${r.x - x} ${r.y - t}`);
});
test('a tree falls after a few blows, leaves logs to walk over, and the axe needs fewer', () => {
  const [s, r, C] = fresh(); let o = null; for (const q of s.near(r.x, r.z, 260)) if (q.kind[0] !== 'r' && !s.land.get(q.x, q.z)) { o = q; break; }
  Object.assign(r, { x: o.x - o.r - 1, z: o.z, y: o.y }); const chop = () => order(s, r, { t: 'c_chop', o: o.id, i: 0 }); let n = 0; while (n < 30) { const q = chop(); assert.ok(q.ok, q.why); n++; if (q.done) break; }
  assert.equal(n, 8); assert.ok(s.gone.has(o.id)); assert.ok([...C.drops.values()].some(d => d.k.startsWith('log'))); assert.ok(!chop().ok, 'already down'); collect(s, r); assert.ok(bagCount(s, r, '#log') >= 3);
  let p = null; for (const q of s.near(r.x, r.z, 200)) if (q.kind[0] !== 'r' && !s.land.get(q.x, q.z)) { p = q; break; } o = p; Object.assign(r, { x: o.x - o.r - 1, z: o.z, y: o.y }); hold(s, r, [['axe_iron', 1, 250]]); n = 0; while (!chop().done && n < 20) n++; assert.equal(n, 2); assert.equal(C.bagOf(r).s[0][2], 247);
  Object.assign(r, { x: r.x + 30 }); assert.ok(!chop().ok);
});
test('recipes take exactly their inputs, refuse when short or full, and the wood and stone purse stays usable', () => {
  const [s, r, C] = fresh(), make = (id, n = 1) => order(s, r, { t: 'c_craft', r: id, n }), b = C.bagOf(r);
  assert.ok(!make('stick').ok); assert.ok(!make('constructor').ok); r.inv.wood = 20; assert.ok(make('planks_timber', 6).ok); assert.equal(r.inv.wood, 8); assert.equal(count(b.s, 'planks'), 24);
  assert.ok(make('stick', 2).ok); assert.ok(make('pick_wood').ok); assert.equal(count(b.s, 'pick_wood'), 1); assert.equal(count(b.s, 'stick'), 6); assert.equal(count(b.s, 'planks'), 17);
  assert.ok(make('chest').ok); assert.ok(make('door').ok); assert.ok(!make('door', 99).ok); assert.equal(make('door', 9).made, undefined);
  r.inv.stone = 4; assert.ok(make('cobble', 9).ok); assert.equal(r.inv.stone, 0); assert.ok(make('rubble', 1).ok); assert.equal(r.inv.stone, 1);
  b.s.fill(['dirt', 64]); b.s[0] = ['log', 2]; assert.ok(!make('planks').ok, 'no room for the result'); assert.equal(count(b.s, 'log'), 2);
});
test('chests keep things, two people cannot both take the same stack, rivals find them locked', () => {
  const [s, a, C] = fresh(), [x, y, z] = spot(s, a); hold(s, a, [['chest', 1], ['gold', 9]]); assert.ok(order(s, a, { t: 'c_place', x, y, z, i: 0, f: 2 }).ok); assert.ok(order(s, a, { t: 'c_use', x, y, z }).ok);
  assert.ok(order(s, a, { t: 'c_move', a: ['b', 1], b: ['c', 0] }).ok); assert.equal(bagCount(s, a, 'gold'), 0);
  const f = s.add({ name: 'F', x: a.x + 60, z: a.z }); Object.assign(f, { x: a.x, z: a.z + 1, y: a.y }); assert.ok(!order(s, f, { t: 'c_use', x, y, z }).ok, 'locked'); a.allow = [f.id]; assert.ok(order(s, f, { t: 'c_use', x, y, z }).ok);
  assert.ok(order(s, f, { t: 'c_quick', a: ['c', 0] }).ok); assert.ok(!order(s, a, { t: 'c_quick', a: ['c', 0] }).ok); assert.ok(!order(s, a, { t: 'c_move', a: ['c', 0], b: ['b', 3] }).ok); assert.equal(bagCount(s, a, 'gold') + bagCount(s, f, 'gold'), 9);
  for (const bad of [['c', -1], ['c', 27], ['b', 36], ['x', 0], null, ['b', .5]]) assert.ok(!order(s, a, { t: 'c_move', a: bad, b: ['b', 0] }).ok);
  Object.assign(f, { x: f.x + 30 }); assert.ok(!order(s, f, { t: 'c_quick', a: ['b', 0] }).ok || f.box === null); assert.equal(f.box, null, 'walking away closes it');
  a.allow = []; order(s, a, { t: 'c_quick', a: ['c', 0] }); order(s, a, { t: 'c_move', a: ['b', 0], b: ['c', 3] });
  C.drops.clear(); hold(s, a, []); C.boxes.get(`${x},${y},${z}`).s[5] = ['coal', 4]; assert.ok(mine(s, a, { t: 'c_dig', x, y, z, i: 0 }).ok); assert.ok([...C.drops.values()].some(d => d.k === 'coal' && d.n === 4), 'contents spill'); assert.equal(C.boxes.has(`${x},${y},${z}`), false);
});
test('village chests exist, hold loot, cannot be broken and are filled again only after being emptied', () => {
  const [s, r, C] = fresh(); assert.ok(C.spots.length >= 6); const p = C.spots[0]; assert.equal(s.blocks.get(p.x, p.y, p.z).t, 'chest0'); const box = C.boxes.get(`${p.x},${p.y},${p.z}`); assert.ok(box.s.filter(Boolean).length >= 3);
  Object.assign(r, { x: p.x + 1.8, z: p.z + .5, y: s.g.raw(p.x + 1.8, p.z + .5) }); assert.ok(!order(s, r, { t: 'c_dig', x: p.x, y: p.y, z: p.z }).ok); assert.ok(!order(s, r, { t: 'mine', x: p.x, y: p.y, z: p.z }).ok); assert.ok(order(s, r, { t: 'c_use', x: p.x, y: p.y, z: p.z }).ok);
  for (let i = 0; i < 27; i++) order(s, r, { t: 'c_quick', a: ['c', i] }); assert.ok(!box.s.some(Boolean)); C.refill(); assert.ok(!box.s.some(Boolean)); s.time += 901; C.refill(); assert.ok(box.s.some(Boolean));
});
test('a furnace smelts with fuel, one unit at a time, and takes nothing that does not belong', () => {
  const [s, r, C] = fresh(), [x, y, z] = spot(s, r); hold(s, r, [['furnace', 1], ['raw_iron', 3], ['coal', 1], ['dirt', 2]]); assert.ok(order(s, r, { t: 'c_place', x, y, z, i: 0 }).ok); assert.ok(order(s, r, { t: 'c_use', x, y, z }).ok);
  assert.ok(!order(s, r, { t: 'c_move', a: ['b', 3], b: ['c', 0] }).ok); assert.ok(!order(s, r, { t: 'c_move', a: ['b', 1], b: ['c', 2] }).ok); assert.ok(order(s, r, { t: 'c_quick', a: ['b', 1] }).ok); assert.ok(order(s, r, { t: 'c_quick', a: ['b', 2] }).ok);
  for (let i = 0; i < 30 * 13; i++) s.step(); const f = C.boxes.get(`${x},${y},${z}`); assert.deepEqual(f.s[2], ['iron', 3]); assert.equal(f.s[0], null); assert.equal(f.s[1], null);
  assert.ok(order(s, r, { t: 'c_quick', a: ['c', 2] }).ok); assert.equal(bagCount(s, r, 'iron'), 3);
});
test('doors open and close as two blocks, stairs and slabs can be walked up, ladders climbed', () => {
  const [s, r, C] = fresh(), [x, y, z] = spot(s, r, 0, 3); hold(s, r, [['door', 1]]); assert.ok(order(s, r, { t: 'c_place', x, y, z, i: 0, f: 2 }).ok); assert.equal(s.blocks.get(x, y + 1, z).t, 'door2');
  assert.ok(s.blocks.gap(x + .5, z + .05, y + .6, y + 1.7, .3) < .1); assert.ok(order(s, r, { t: 'c_use', x, y: y + 1, z }).ok); assert.equal(s.blocks.get(x, y, z).t, 'doorx2'); assert.equal(s.blocks.gap(x + .5, z + .5, y + .6, y + 1.7, .3), 9); assert.ok(order(s, r, { t: 'c_use', x, y, z }).ok); assert.equal(s.blocks.get(x, y + 1, z).t, 'door2');
  hold(s, r, []); assert.ok(mine(s, r, { t: 'c_dig', x, y: y + 1, z, i: 0 }).ok); assert.ok(!s.blocks.get(x, y, z) && !s.blocks.get(x, y + 1, z)); assert.equal([...C.drops.values()].filter(d => d.k === 'door').length, 1);
  const b = new Blocks(); b.set(0, 0, 0, { t: 'slab', o: 1 }); b.set(2, 0, 0, { t: 'stairs0', o: 1 }); b.set(4, 0, 0, { t: 'fence', o: 1 }); b.set(5, 0, 0, { t: 'planks', o: 1 });
  assert.equal(b.top(.5, .5, 3), .5); assert.equal(b.top(2.5, .8, 3), .5); assert.equal(b.top(2.5, .2, 3), 1); assert.ok(b.top(4.9, .5, 3) > 1, 'fence arm reaches the block'); assert.equal(b.ray([.5, .8, -2], [0, 0, 1], 5), null, 'over the slab'); assert.equal(b.ray([.5, .25, -2], [0, 0, 1], 5).d, 2);
  // a climbable wall: walk into the ladder and end up on top
  for (const floors of [3]) { const [t, q] = fresh(), [X, Y, Z] = spot(t, q, 0, 3); for (let k = 0; k < floors; k++) for (const dx of [-1, 0, 1]) t.blocks.set(X + dx, Y + k, Z, { t: 'planks', o: q.id, h: 0 }); for (let k = 0; k < floors; k++) t.blocks.set(X, Y + k, Z - 1, { t: 'ladder2', o: q.id, h: 0 });
    Object.assign(q, { x: X + .5, z: Z - .6, dir: 0 }); let high = 0; for (let i = 0; i < 240; i++) { t.input(q.id, { a: 0, m: 1 }); t.step(); high = Math.max(high, q.y - Y); } assert.ok(high >= floors - .05, `climbed ${high}`); }
  const [t, q] = fresh(), [X, Y, Z] = spot(t, q, 0, 2); hold(t, q, [['ladder', 2]]); assert.ok(!order(t, q, { t: 'c_place', x: X, y: Y, z: Z, i: 0, f: 2 }).ok, 'no wall'); t.blocks.set(X, Y, Z + 1, { t: 'dirt', o: q.id, h: 0, i: 1 }); assert.ok(order(t, q, { t: 'c_place', x: X, y: Y, z: Z, i: 0, f: 2 }).ok);
  mine(t, q, { t: 'c_dig', x: X, y: Y, z: Z + 1, i: 1 }); assert.ok(!t.blocks.get(X, Y, Z), 'the ladder comes down with the wall');
});
test('pillar up: a block can go under your own feet at the top of a jump, not while standing there', () => {
  const [s, r] = fresh(), x = Math.floor(r.x), z = Math.floor(r.z); Object.assign(r, { x: x + .5, z: z + .5 }); const y = Math.ceil(s.g.raw(x + .5, z + .5) - .5); r.y = s.floorAt(r.x, r.z); hold(s, r, [['cobble', 9]]);
  const put = () => order(s, r, { t: 'c_place', x, y, z, i: 0 }); assert.ok(!put().ok); s.command(r.id, { t: 'jump' }); let ok = false; for (let i = 0; i < 30 && !ok; i++) { s.step(); if (r.y >= y + .95) ok = put().ok; } assert.ok(ok, `jumped to ${r.y}, cell ${y}`); for (let i = 0; i < 40; i++) s.step(); assert.ok(Math.abs(r.y - y - 1) < .01);
});
test('creative play and flying exist only where the world says solo', () => {
  const [s, r, C] = fresh(), go = c => order(s, r, c); assert.ok(!go({ t: 'c_mode', on: true }).ok); assert.ok(!go({ t: 'c_give', k: 'gold_block', i: 0 }).ok); assert.ok(!go({ t: 'c_fly', on: true }).ok);
  C.solo = true; assert.ok(go({ t: 'c_mode', on: true }).ok); assert.ok(go({ t: 'c_give', k: 'gold_block', i: 0 }).ok); const [x, y, z] = spot(s, r); for (let i = 0; i < 3; i++) assert.ok(go({ t: 'c_place', x, y: y + i, z, i: 0 }).ok); assert.equal(C.bagOf(r).c[0][1], 64); assert.equal(count(C.bagOf(r).s, 'gold_block'), 0);
  assert.ok(go({ t: 'c_dig', x, y, z, i: 0 }).done); assert.equal(C.drops.size, 0);
  assert.ok(go({ t: 'c_fly', on: true }).ok); go({ t: 'c_rise', v: 1 }); const h = r.y; for (let i = 0; i < 60; i++) s.step(); assert.ok(r.y > h + 8, `flew ${r.y - h}`); go({ t: 'c_rise', v: 0 }); const k = r.y; for (let i = 0; i < 30; i++) s.step(); assert.ok(Math.abs(r.y - k) < .01, 'hovers');
  assert.ok(go({ t: 'c_fly', on: false }).ok); for (let i = 0; i < 90; i++) s.step(); assert.ok(r.y < h + 4); assert.ok(go({ t: 'c_mode', on: false }).ok); assert.equal(C.bagOf(r).s[0], null);
});
test('bag, chests, drops, worn tools and bag-block marks survive a save; an old save still loads', () => {
  const h = new Host({ bots: 0, cars: false }), j = h.join('a', { name: 'A' }), s = h.sim, r = s.get(j.id), C = s.sys.craft; s.land.disc(r.id, r.x, r.z, 9, () => true); s.step();
  const x = Math.floor(r.x) + 2, z = Math.floor(r.z), y = floor(s, x, z); C.bagOf(r).s[0] = ['chest', 2]; C.bagOf(r).s[1] = ['pick_stone', 1, 17]; const q = order(s, r, { t: 'c_place', x, y, z, i: 0 }); assert.ok(q.ok, q.why); C.box(`${x},${y},${z}`, 'chest').s[0] = ['gold', 7]; C.spawn('coal', 3, x - 1, y + 1, z);
  const k = new Host({ save: JSON.parse(JSON.stringify(h.save())), bots: 0, cars: false }), S = k.sim, D = S.sys.craft, p = S.get(j.id);
  assert.deepEqual(D.bagOf(p).s[1], ['pick_stone', 1, 17]); assert.deepEqual(D.bagOf(p).s[0], ['chest', 1]); assert.equal(S.blocks.get(x, y, z).i, 1); assert.equal(D.boxes.get(`${x},${y},${z}`).s[0][1], 7); assert.equal(D.drops.size, 1); S.step(); assert.equal(D.boxes.size, C.boxes.size, 'village chests are not doubled');
  const old = JSON.parse(JSON.stringify(h.save())); delete old.world.sys; old.world.blocks = [[0, [0, 2, 0]]]; const o = new Host({ save: old, bots: 0, cars: false }); o.sim.step(); assert.ok(o.sim.blocks.size >= 1); assert.equal(o.sim.get(j.id).inv.wood, r.inv.wood);
  assert.ok(!JSON.stringify(C.share()).includes('pick_stone'), 'bags stay private');
});

// The same two-phone harness as test/room.test.js.
/** `lag` is the one-way delay in steps. */
function world({ bots = 0, lag = 3, save } = {}) {
  let n = 0; const W = { tick: 0, line: [], socks: new Map(), bytes: 0, drop: false, save }; const later = f => W.line.push([W.tick + lag, f]);
  W.boot = () => { W.room = new Room({ save: W.save, bots, token: () => 'tok' + ++n, send: (s, t) => { W.bytes += t.length; const k = W.socks.get(s); later(() => k?.readyState === 1 && k.onmessage({ data: t })); }, close: (s, why) => { const k = W.socks.get(s); W.socks.delete(s); later(() => { if (k && k.readyState !== 3) { k.readyState = 3; k.onclose?.({ reason: why }); } }); } }); }; W.boot();
  globalThis.location = { origin: 'http://test' }; let id = 0;
  globalThis.WebSocket = class { constructor(url) { this.url = url; this.readyState = 0; this.id = 's' + ++id; W.socks.set(this.id, this); later(() => { this.readyState = 1; this.onopen(); }); } send(t) { later(() => { if (W.socks.get(this.id) !== this) return; const m = JSON.parse(t); if (m.t === 'open') W.room.open(this.id, m); else W.room.message(this.id, m); }); } close() { this.readyState = 3; W.cut(this.id); } };
  W.cut = s => { W.socks.delete(s); W.room.leave(s); }; W.phones = [];
  W.run = (sec, f) => { for (let i = 0; i < Math.round(sec / STEP); i++) { f?.(i); for (const p of W.phones) if (p.sim) p.step(); W.tick++; const now = W.line.filter(l => l[0] <= W.tick); W.line = W.line.filter(l => l[0] > W.tick); for (const l of now) l[1](); W.room.step(); for (const p of W.phones) (p.ev ||= []).push(...(p.sim?.drain() || [])); } };
  W.phone = async (name, store = new Map(), spot) => { const p = new Remote('123456', { get: k => store.get(k) ?? null, set: (k, v) => store.set(k, v) }), s = p.start(); p.keep = store; W.phones.push(p); W.run(.5); await s; const j = p.join('local', { name, color: 2, look: { person: 1 }, spot }); W.run(.5); p.joinedAs = await j; return p; }; return W;
}

test('in a room the server decides: phones see placed and broken blocks, only their own bag, and survival only', async t => {
  const W = world(), a = await W.phone('Asha'), b = await W.phone('Ben'); t.after(() => { a.leave(); b.leave(); });
  const s = W.room.sim, C = s.sys.craft, r = s.get(a.id); s.land.disc(r.id, r.x, r.z, 8, () => true); const x = Math.floor(r.x) + 2, z = Math.floor(r.z), y = floor(s, x, z); C.bagOf(r).s[0] = ['planks', 3]; C.bagOf(r).v++; W.run(1);
  const mine = a.sim.sys.craft.bagOf(a.sim.get(a.id)); assert.deepEqual(mine.s[0], ['planks', 3]); assert.ok(!b.sim.sys.craft.bagOf(b.sim.get(a.id)).s.some(Boolean), 'not the friend\'s business');
  assert.ok(a.message('local', { t: 'c_place', x, y, z, i: 0, f: 0 }).ok); W.run(1); assert.equal(b.sim.blocks.get(x, y, z)?.t, 'planks'); assert.equal(a.sim.sys.craft.bagOf(a.sim.get(a.id)).s[0][1], 2);
  a.message('local', { t: 'c_mode', on: true }); W.run(.5); assert.equal(C.bagOf(r).creative, false, 'no creative in a room');
  for (let i = 0; i < 90 && s.blocks.get(x, y, z); i++) { a.message('local', { t: 'c_dig', x, y, z, i: 1 }); W.run(.12); } W.run(1); assert.ok(!b.sim.blocks.get(x, y, z) && !a.sim.blocks.get(x, y, z)); assert.ok(a.ev.some(e => e.type === 'c_drop'), 'phones hear about the drop');
});
