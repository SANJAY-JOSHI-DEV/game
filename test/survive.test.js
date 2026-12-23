import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { FULL, WEAK, FLOOR } from '../src/core/survive.js';

const run = (s, sec, f) => { for (let i = 0; i < Math.round(sec / STEP); i++) { f?.(i); s.step(); } };
const world = () => { const s = new Sim(null, { cars: false, wild: false }), r = s.add({ x: 10, z: 24 }); s.step(); return { s, r, bag: s.sys.craft.bagOf(r) }; };
const eatAll = (s, r, i, sec = 2) => { let q; run(s, sec, n => { if (n % 3 === 0 && !q?.done) q = s.command(r.id, { t: 'c_eat', i }); }); return q; };

test('a full bar of hunger lasts a quarter of an hour and more, and effort empties it faster', () => {
  const { s, r } = world(); assert.ok(r.food > FULL - .01); run(s, 300); const still = FULL - r.food; assert.ok(still > 4 && still < 6, `standing five minutes costs ${still.toFixed(2)}`);
  const before = r.food; for (let i = 0; i < 10; i++) { assert.ok(s.command(r.id, { t: 'jump' }).ok); run(s, 1.5); } assert.ok(before - r.food > 10 * .04, 'jumping costs more');
  r.food = WEAK - 1; let top = 0; run(s, 4, () => { s.input(r.id, { a: 0, m: 1, s: true }); top = Math.max(top, r.speed); }); assert.ok(r.weak && top < 5, `no sprint when starving, was ${top}`);
});
test('well fed heals, hungry does not, starving falls to a floor and no further', () => {
  const { s, r } = world(), p = s.sys.combat.of(r); p.hp = 50; run(s, 2); assert.ok(p.hp > 60); r.food = 3; p.hp = 50; run(s, 5); assert.equal(p.hp, 50);
  r.food = 0; run(s, 60); assert.equal(p.hp, FLOOR); assert.ok(!r.ko);
});
test('eating takes a good second, uses one piece and only real food; hostile orders do nothing', () => {
  const { s, r, bag } = world(); r.food = 5; bag.s[0] = ['meat_cooked', 2]; bag.s[1] = ['stick', 3];
  let q = s.command(r.id, { t: 'c_eat', i: 0 }); assert.ok(q.ok && !q.done); for (let i = 0; i < 200; i++) q = s.command(r.id, { t: 'c_eat', i: 0 }); assert.equal(bag.s[0][1], 2, 'many orders in one instant do not eat faster');
  run(s, 1); assert.ok(eatAll(s, r, 0).done); assert.equal(bag.s[0][1], 1); assert.ok(r.food > 12.9 && r.food <= 13);
  for (const i of [1, 2, -5, 99, 'x', null, 1.5]) assert.equal(s.command(r.id, { t: 'c_eat', i }).ok, false, `slot ${i}`);
  r.food = FULL; assert.equal(s.command(r.id, { t: 'c_eat', i: 0 }).ok, false, 'not hungry'); r.food = 1; assert.ok(eatAll(s, r, -1).done, 'the button without a slot eats what there is'); assert.equal(bag.s[0], null);
});
test('berries and mushrooms grow where people are, are picked once and grow back', () => {
  const { s, r, bag } = world(), F = s.sys.survive; const spots = []; for (const k of s.blocks.map.keys()) for (const [x, y, z, b] of s.blocks.list(k)) if (b.t === 'bush_berry') spots.push([x, y, z]); assert.ok(spots.length, 'bushes near the start');
  const [x, y, z] = spots[0]; assert.equal(s.command(r.id, { t: 'forage' }).ok, false, 'none in reach'); assert.equal(s.command(r.id, { t: 'c_use', x, y, z }).ok, false, 'too far');
  Object.assign(r, { x: x + 1.4, z: z + .5, y: s.g.at(x + 1.4, z + .5) }); r.px = r.x; r.pz = r.z; assert.ok(s.command(r.id, { t: 'forage' }).ok); const n = bag.s.find(q => q?.[0] === 'berries')[1]; assert.ok(n >= 2); assert.equal(s.blocks.get(x, y, z).t, 'bush'); run(s, 1); assert.equal(s.command(r.id, { t: 'c_use', x, y, z }).ok, false, 'nothing ripe'); run(s, 500); assert.equal(s.blocks.get(x, y, z).t, 'bush_berry');
});
test('hunger, the clock and bushes are kept in a save; a save without them starts fed', () => {
  const { s, r } = world(); r.food = 7.5; s.sys.survive.shift = 600; const w = JSON.parse(JSON.stringify(s.save())), q = new Sim(w, { cars: false, wild: false }); assert.ok(Math.abs(q.get(r.id).food - 7.5) < .01); assert.equal(q.sys.survive.shift, 600); assert.equal(q.sys.survive.cells.size, s.sys.survive.cells.size);
  delete w.sys.survive; const o = new Sim(w, { cars: false, wild: false }).get(r.id); assert.equal(o.food, FULL); assert.equal(o.pack, true);
});
test('low things stand on the ground of a slope instead of vanishing in it', async () => {
  const { Sim } = await import('../src/core/sim.js'); const s = new Sim(undefined, { cars: false, wild: false }), B = s.blocks; let spot = null;
  for (let x = -300; x < 300 && !spot; x += 3) for (let z = -300; z < 300; z += 3) { const h = s.g.raw(x + .5, z + .5), y = Math.round(h); if (h > 1 && h - y > .35 && h - y < .5) { spot = [x, y, z, h - y]; break; } }
  const [x, y, z, up] = spot; B.set(x, y, z, { t: 'campfire', o: 0, h: 0 }); const top = Math.max(...B.hitBoxes(B.get(x, y, z), x, y, z).map(q => q[4])); assert.ok(top > up + .2, `${top} over ${up}`); assert.equal(B.lift('planks', x, y, z), 0); assert.equal(B.lift('campfire', x, y + 1, z), 0);
  const hit = B.ray([x + .5, y + up + 1.5, z - 1], [0, -Math.SQRT1_2 * 1, Math.SQRT1_2 * 1], 6); assert.ok(hit && hit.b.t === 'campfire');
});
