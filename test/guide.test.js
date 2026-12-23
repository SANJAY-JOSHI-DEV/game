import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/core/sim.js';
import { GOALS, GUIDE, oldStep } from '../src/core/goals.js';

const run = s => { for (let i = 0; i < 40; i++) s.step(); };

test('the six-step start guide moves on only when each thing has really happened', () => {
  const s = new Sim(), r = s.add({ x: 0, z: 0 }); assert.equal(GUIDE, 6); GOALS.slice(0, 6).forEach((g, i) => assert.ok(g.text.startsWith(`${i + 1}/6 `))); run(s); assert.equal(r.goal, 0);
  r.x = r.home.x + 11; run(s); assert.equal(r.goal, 1);
  s.land.disc(r.id, 0, 0, 16, () => true); run(s); assert.equal(r.goal, 2);
  s.count(r, 'trees'); run(s); assert.equal(r.goal, 3);
  s.count(r, 'laid', 6); run(s); assert.equal(r.goal, 4);
  s.count(r, 'meals'); run(s); assert.equal(r.goal, 5);
  run(s); assert.equal(r.goal, 5); s.sys.holds.of('mill').o = r.id; run(s); assert.equal(r.goal, 6);
});
test('the guide can be skipped, pays nothing for that and stays gone in a saved world', () => {
  const s = new Sim(), r = s.add({ x: 0, z: 0 }), had = { ...r.inv };
  assert.ok(s.command(r.id, { t: 'skip' }).ok); assert.equal(r.goal, GUIDE); assert.deepEqual(r.inv, had); assert.equal(s.command(r.id, { t: 'skip' }).ok, false); assert.equal(r.goal, GUIDE);
  const t = new Sim(); t.restore(JSON.parse(JSON.stringify(s.save()))); assert.equal(t.get(r.id).goal, GUIDE);
});
test('a save from the eleven-step list does not start the guide again', () => {
  const s = new Sim(), r = s.add({ x: 0, z: 0 }); r.goal = 4; delete r.guide; const w = JSON.parse(JSON.stringify(s.save())), t = new Sim(); t.restore(w); assert.equal(t.get(r.id).goal, oldStep(4)); const u = new Sim(); u.restore(JSON.parse(JSON.stringify(t.save()))); assert.equal(u.get(r.id).goal, oldStep(4), 'moved once only');
});
