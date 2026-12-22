import test from 'node:test';
import assert from 'node:assert/strict';
import { Territory } from '../src/core/territory.js';
const walk = (t, id, pts) => pts.flatMap(([x, y]) => t.move(id, x, y));
const types = ev => ev.map(e => e.type);

test('closing a loop captures the trail and everything inside', () => {
  const t = new Territory(64); t.spawn(1, 20, 20, 4); const a = t.players.get(1).area;
  const ev = walk(t, 1, [[20, 20], [40, 20], [40, 40], [20, 40], [20, 22]]);
  assert.deepEqual(types(ev), ['start', 'capture']);
  assert.equal(t.owner[30 * 64 + 30], 1);
  assert.ok(t.players.get(1).area > a + 350);
  assert.equal(t.trail.some(Boolean), false);
  assert.equal(t.players.get(1).area, t.owner.filter(o => o === 1).length);
});
test('crossing a trail cancels only that trail; captured land stays', () => {
  const t = new Territory(64); t.spawn(1, 20, 20, 4); t.spawn(2, 50, 50, 4);
  const before = t.players.get(1).area;
  walk(t, 1, [[20, 20], [40, 20]]);
  const ev = walk(t, 2, [[50, 50], [32, 30], [32, 10]]);
  assert.ok(ev.some(e => e.type === 'cut' && e.id === 1 && e.by === 2));
  assert.equal(t.players.get(1).area, before);
  assert.equal(t.trail.some(c => c === 1), false);
  assert.ok(t.players.get(2).cells.length > 0, 'the attacker keeps their own trail');
});
test('after a cut no new trail starts until the runner is home again', () => {
  const t = new Territory(64); t.spawn(1, 20, 20, 4);
  walk(t, 1, [[20, 20], [40, 20]]); t.cancelTrail(1);
  assert.deepEqual(walk(t, 1, [[42, 30], [30, 30]]), []);
  assert.deepEqual(types(walk(t, 1, [[20, 20], [35, 20]])), ['start']);
});
test('crossing your own trail does no harm', () => {
  const t = new Territory(64); t.spawn(1, 20, 20, 4);
  const ev = walk(t, 1, [[20, 20], [40, 20], [40, 30], [30, 30], [30, 10], [20, 10], [20, 18]]);
  assert.equal(ev.some(e => e.type === 'cut'), false); assert.equal(ev.at(-1).type, 'capture');
});
test('capturing takes land from rivals and keeps area counts exact', () => {
  const t = new Territory(64); t.spawn(1, 20, 20, 4); t.spawn(2, 32, 30, 3);
  walk(t, 1, [[20, 20], [45, 20], [45, 42], [20, 42], [20, 20]]);
  assert.equal(t.players.get(2).area, 0);
  assert.deepEqual(types(t.move(2, 32, 30)), ['homeless']);
  for (const [id, p] of t.players) assert.equal(p.area, t.owner.filter(o => o === id).length);
});
test('loops along the grid edge do not leak or over-capture', () => {
  const t = new Territory(32); t.spawn(1, 4, 4, 4);
  walk(t, 1, [[4, 4], [0, 12], [0, 20], [12, 20], [12, 4], [4, 4]]);
  assert.equal(t.owner[14 * 32 + 6], 1); assert.equal(t.owner[25 * 32 + 6], 0); assert.equal(t.owner[14 * 32 + 20], 0);
});
test('water and cliffs are never owned and do not count', () => {
  const m = new Uint8Array(64 * 64).fill(1); m[30 * 64 + 30] = 0;
  const t = new Territory(64, m); t.spawn(1, 20, 20, 4);
  walk(t, 1, [[20, 20], [40, 20], [40, 40], [20, 40], [20, 20]]);
  assert.equal(t.owner[30 * 64 + 30], 0); assert.equal(t.total, 64 * 64 - 1);
});
test('random runs: counts never drift, trails never leak onto a finished player', () => {
  let s = 12345; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const t = new Territory(96); const P = [[20, 20], [75, 20], [20, 75], [75, 75]].map(([x, y], i) => ({ id: i + 1, x, y, a: r() * 6.28 }));
  P.forEach(p => t.spawn(p.id, p.x, p.y, 5));
  for (let k = 0; k < 6000; k++) for (const p of P) {
    p.a += (r() - .5) * .9; p.x = Math.min(94, Math.max(1, p.x + Math.cos(p.a) * .7)); p.y = Math.min(94, Math.max(1, p.y + Math.sin(p.a) * .7));
    for (const e of t.move(p.id, p.x, p.y)) if (e.type === 'homeless') { t.claimDisc(p.id, p.x, p.y, 4); }
  }
  for (const [id, p] of t.players) { assert.equal(p.area, t.owner.filter(o => o === id).length); assert.equal(p.cells.length, t.trail.filter(o => o === id).length); }
});
