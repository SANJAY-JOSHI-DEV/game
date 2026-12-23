import test from 'node:test';
import assert from 'node:assert/strict';
import { forage, decorTile, scatterTile, height, pathDist, FINDS, TILE, common, riverX, riverW } from '../src/core/world.js';
import { keepClear } from '../src/core/holds.js';

test('berries and mushrooms are the same on every machine, on dry open ground', () => {
  const ids = new Set(); let berry = 0, mushroom = 0;
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
    const l = forage(i, j); assert.deepEqual(l, forage(i, j));
    for (const f of l) {
      assert.ok(!ids.has(f.id)); ids.add(f.id); assert.equal(Math.floor(f.x / TILE), i); assert.equal(Math.floor(f.z / TILE), j);
      assert.ok(height(f.x, f.z) > 1 && pathDist(f.x, f.z) > 2 && !keepClear(f.x, f.z) && Math.abs(f.x - riverX(f.z)) > riverW(f.z)); f.kind === 'berry' ? berry++ : mushroom++;
    }
  }
  assert.ok(berry > 60 && mushroom > 40, `${berry} ${mushroom}`);
});
test('many kinds of tree, stable ids, none inside a find', () => {
  const kinds = {}, ids = new Set(); for (let i = -7; i < 7; i++) for (let j = -7; j < 7; j++) { decorTile(i, j); for (const t of scatterTile(i, j)) { kinds[t.kind] = (kinds[t.kind] || 0) + 1; assert.ok(!ids.has(t.id)); ids.add(t.id); assert.ok(!FINDS.some(f => Math.hypot(f.x - t.x, f.z - t.z) < f.r)); } }
  for (const k of ['oakA', 'oakB', 'birch', 'young', 'pine', 'dead', 'log']) assert.ok(kinds[k] > 40, k + ' ' + kinds[k]);
});
test('finds of nature lie on land that can be claimed', () => { for (const f of FINDS) { assert.ok(!common(f.x, f.z), f.id); assert.ok(height(f.x, f.z) > 2, f.id); } });
