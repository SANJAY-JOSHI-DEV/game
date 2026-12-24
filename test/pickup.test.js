import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { Host } from '../src/core/host.js';
import { TYPES, DHOOL, typeOf, stance, drive, newCar } from '../src/core/car.js';
import { pathDist } from '../src/core/world.js';
const open = s => [...s.cars.values()].filter(c => c.tint >= DHOOL);

test('a few open pickups wait beside the tracks, free for everyone, and survive a save', () => {
  const s = new Sim(), l = open(s); assert.equal(l.length, 4); for (const c of l) { assert.equal(typeOf(c), TYPES[1]); assert.equal(c.owner, 0); assert.ok(pathDist(c.x, c.z) > 3 && s.g.at(c.x, c.z) > .5 && s.clearance(c.x, c.z) > -.1); }
  const k = new Sim(JSON.parse(JSON.stringify(s.save()))); assert.deepEqual(open(k).map(c => [c.id, c.tint]), l.map(c => [c.id, c.tint]));
  const h = new Host({ bots: 0 }), old = JSON.parse(JSON.stringify(h.save())); old.world.cars = old.world.cars.filter(c => c.tint < DHOOL); const n = new Host({ bots: 0, save: old }); assert.equal(open(n.sim).length, 4, 'a world from before gets them'); assert.equal(new Set([...n.sim.cars.keys()]).size, n.sim.cars.size);
});
test('anyone can drive the pickup; it stands on its own wheels and handles its own way', () => {
  const s = new Sim(null, { wild: false }), r = s.add({ name: 'A' }), c = open(s)[0]; Object.assign(r, { x: c.x + 2 * Math.cos(c.dir), z: c.z - 2 * Math.sin(c.dir), air: false }); r.y = s.floorAt(r.x, r.z); assert.ok(s.command(r.id, { t: 'enter' }).ok); assert.equal(c.driver, r.id);
  assert.ok(Math.abs(c.y - stance(s, c.x, c.z, c.dir, c.y, TYPES[1]).y) < .05);
  // the same open plane for both: quicker away, more speed on grass, less on the road
  const run = (tint, road, t) => { const w = { floorAt: () => 5, clearance: () => 9, smoothRoad: () => road, carDry: () => true }, q = newCar('t', 0, 0, 0, tint); q.y = 5; q.driver = 1; for (let i = 0; i < t / STEP; i++) drive(w, q, STEP, { th: 1, st: 0 }); return q.v; };
  assert.ok(run(DHOOL, true, 1.5) > run(0, true, 1.5) + 1); assert.ok(run(DHOOL, false, 40) > run(0, false, 40) + 2); assert.ok(run(DHOOL, true, 60) < run(0, true, 60) - 1);
});
test('own paint: only on a car one drives or owns, only its own model, and it survives a save', () => {
  const s = new Sim(null, { wild: false }), r = s.add({ name: 'A' }), q = s.add({ name: 'B' }), c = open(s)[0], paint = (p, tint) => s.command(p.id, { t: 'paint', c: c.id, tint }).ok;
  assert.equal(paint(r, DHOOL + 2), false, 'nobody else\'s car'); c.driver = r.id; r.car = c.id; assert.ok(paint(r, DHOOL + 2)); assert.equal(c.tint, DHOOL + 2); assert.ok(s.drain().some(e => e.type === 'car' && e.c.tint === DHOOL + 2));
  for (const t of [2, DHOOL * TYPES.length, -1, 6.5, '7']) assert.equal(paint(r, t), false); assert.equal(paint(q, DHOOL), false); assert.equal(new Sim(JSON.parse(JSON.stringify(s.save()))).cars.get(c.id).tint, DHOOL + 2);
});
