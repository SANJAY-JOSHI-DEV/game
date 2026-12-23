import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { PARTS, layout, cost } from '../src/core/craft/parts.js';
import { holdAt } from '../src/core/holds.js';

const run = (s, sec) => { for (let i = 0; i < Math.round(sec / STEP); i++) s.step(); };
function world() {
  const s = new Sim(undefined, { cars: false, wild: false });
  let at; for (let k = 0; k < 4000 && !at; k++) { const x = 60 + (k % 63) * 7 + .5, z = -200 - Math.floor(k / 63) * 7 + .5, h = s.g.raw(x, z); if (h < 2 || h > 40 || holdAt(x, z, 20)) continue; let ok = true; for (let i = -6; i <= 6 && ok; i += 2) for (let j = -6; j <= 10; j += 2) if (Math.abs(s.g.raw(x + i, z + j) - h) > .2 || s.clearance(x + i, z + j) < 1 || !s.claimable(x + i, z + j)) { ok = false; break; } if (ok) at = [x, z]; }
  const r = s.add({ name: 'A', x: at[0], z: at[1] }); r.goal = 99; s.land.disc(r.id, r.x, r.z, 14, () => true); s.step();
  const x = Math.floor(r.x), z = Math.floor(r.z) + 4, y = Math.round(s.g.raw(x + .5, z + .5)), bag = s.sys.craft.bagOf(r);
  const give = o => { bag.s.fill(null); Object.entries(o).forEach(([k, n], i) => { bag.s[i] = [k, n]; }); };
  const put = (p, f = 0, q = {}) => { run(s, .7); return s.command(r.id, { t: 'c_part', p, x, y, z, f, ...q }); };
  return { s, r, bag, x, y, z, give, put };
}
const total = (bag, k) => bag.s.reduce((n, v) => n + (v?.[0] === k ? v[1] : 0), 0);
const RICH = { planks: 120, cobble: 80, door: 8, glass: 16, slab: 80, stairs: 9, ladder: 12, fence: 30, lantern: 3 };

test('every ready part goes up whole on flat own land, costs exactly its cells, and undo gives it all back', () => {
  assert.ok(Object.keys(PARTS).length >= 10);
  for (const id of Object.keys(PARTS)) for (const f of [0, 1]) {
    const { s, bag, x, y, z, give, put } = world(); give(RICH); const before = Object.fromEntries(Object.keys(RICH).map(k => [k, total(bag, k)])), q = put(id, f);
    assert.ok(q.ok, `${id} ${f}: ${q.why}`); const cells = layout(id, x, y, z, f); assert.equal(q.n, cells.length, id); for (const [a, b, c] of cells) assert.ok(s.blocks.get(a, b, c), `${id} ${a},${b},${c}`);
    for (const [k, n] of Object.entries(cost(cells))) assert.equal(before[k.replace('#', '')] - total(bag, k.replace('#', '')), n, `${id} ${k}`);
    run(s, .7); assert.ok(s.command(1, { t: 'c_undo' }).ok, id); for (const [a, b, c] of cells) assert.equal(s.blocks.get(a, b, c), undefined, id); for (const k in RICH) assert.equal(total(bag, k), before[k], `${id} ${k} back`);
  }
});
test('missing material is named and nothing is built; bad orders, other land and a second undo do nothing', () => {
  const { s, r, bag, give, put, x, y, z } = world(); give({ planks: 3 }); const q = put('wall'); assert.equal(q.why, 'You need 12 more planks'); assert.equal(total(bag, 'planks'), 3); assert.equal(s.blocks.get(x, y, z), undefined);
  give(RICH); for (const bad of [{ p: 'nope' }, { p: '__proto__' }, { p: 5 }, { x: x + .5 }, { x: x + 200 }, { y: y + 30 }, { f: 'x' }, { z: null }]) assert.equal(put('wall', 0, bad).ok, false, JSON.stringify(bad));
  assert.equal(s.command(r.id, { t: 'c_undo' }).why, 'Nothing to undo');
  const other = s.add({ name: 'B', x: r.x + 3, z: r.z }); s.sys.craft.bagOf(other).s[0] = ['planks', 90]; run(s, .7); assert.equal(s.command(other.id, { t: 'c_part', p: 'wall', x, y, z, f: 0 }).ok, false, 'not their land');
  assert.ok(put('wall').ok); assert.equal(s.command(r.id, { t: 'c_part', p: 'wall', x, y, z: z + 2, f: 0 }).why, 'Busy'); run(s, .7); assert.equal(s.command(other.id, { t: 'c_undo' }).ok, false);
  s.blocks.del(x, y, z); give(RICH); const had = total(bag, 'planks'); assert.ok(s.command(r.id, { t: 'c_undo' }).ok); assert.equal(total(bag, 'planks') - had, 14, 'only what still stands comes back'); run(s, .7); assert.equal(s.command(r.id, { t: 'c_undo' }).ok, false);
});
