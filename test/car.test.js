import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { CAR, TYPES, DHOOL, drive, newCar, meet, typeOf } from '../src/core/car.js';
import { TERRACE } from '../src/core/world.js';
const G = 13.2435;
/** An empty world with the ground given as a function, and stones if wanted. */
const world = (H = () => 5, stones = []) => ({ floorAt: H, clearance: () => 9, smoothRoad: () => false, carDry: () => true, segs: () => [], stat: new Map(), sk: () => 0, blocks: { size: 0 }, g: { holes: { size: 0 }, raw: H }, near: function* () { yield* stones; } });
const car = (o = {}) => Object.assign(newCar('t', 0, 0, 0, o.tint || 0), { y: 5, driver: 1 }, o), go = (w, c, t, i = {}, f) => { for (let n = 0; n < t / STEP; n++) { drive(w, c, STEP, i); f?.(c); } return c; };
/** How deep two cars are inside each other (m, 0 = apart), corners against the other box. */
const inside = (a, b) => { let d = 0; for (const [p, q] of [[a, b], [b, a]]) { const s = Math.sin(p.dir), k = Math.cos(p.dir), S = Math.sin(q.dir), C = Math.cos(q.dir); for (let u = -1; u <= 1; u += .25) for (let f = -1; f <= 1; f += .125) { const x = p.x + u * CAR.wid / 2 * k + f * CAR.len / 2 * s - q.x, z = p.z - u * CAR.wid / 2 * s + f * CAR.len / 2 * k - q.z; d = Math.max(d, Math.min(CAR.wid / 2 - Math.abs(x * C - z * S), CAR.len / 2 - Math.abs(x * S + z * C))); } } return d; };

test('a vertical wall of rock stops a car at any speed, in both cars and also at an angle', () => {
  const wall = world((x, z) => 5 + Math.max(0, Math.min(1, z - 20)) * 18); for (const tint of [0, DHOOL]) for (const v of [5, 20, 32]) for (const dir of [0, .5, -.9]) { let top = 0, hit = 0; const c = go(wall, car({ v, dir, tint }), 5, { th: 1 }, c => { top = Math.max(top, c.y); hit = Math.max(hit, c.hit); }); assert.ok(top < 5.6, `climbed to ${top - 5} m at ${v} m/s, ${dir} rad`); assert.ok(c.z < 21, `went in to ${c.z}`); if (!dir) assert.ok(hit > 3 && Math.abs(c.v) < 1, `a hard stop: ${hit}, then ${c.v}, ${tint} ${v}`); }
});
test('the cliff of the terrace cannot be driven up at 72 km/h from any side', () => {
  const s = new Sim(null, { wild: false }); let tried = 0; for (let a = 0; a < 6.28; a += .35) { const dx = Math.sin(a), dz = Math.cos(a), R = 74, c = s.addCar(TERRACE.x + dx * R, TERRACE.z + dz * R, a + Math.PI, 0); if (s.g.raw(TERRACE.x + dx * 58, TERRACE.z + dz * 58) > 12 || s.g.raw(c.x, c.z) < 1) { s.cars.delete(c.id); continue; } tried++; c.v = 20; c.driver = 1; let top = 0; for (let i = 0; i < 180; i++) { drive(s, c, STEP, { th: 1 }); top = Math.max(top, c.y); } assert.ok(top < 17, `up to ${top.toFixed(1)} m at angle ${a.toFixed(2)}`); s.cars.delete(c.id); } assert.ok(tried > 8, `${tried} sides`);
});
test('hills: 30 degrees can be climbed from a stop, 45 degrees cannot and the car slides back', () => {
  const hill = d => { const k = Math.tan(d / 57.2958); return world((x, z) => 5 + Math.max(0, z) * k); }, start = (d, o) => { const k = Math.tan(d / 57.2958); return go(hill(d), car({ z: 40, y: 5 + 40 * k, ...o }), 3, { th: 1 }); };
  for (const tint of [0, DHOOL]) { assert.ok(start(30, { tint }).z > 44); assert.ok(start(45, { tint }).z < 32); assert.ok(start(45, { tint, v: 9 }).z < 44, 'also after a run'); } const c = go(hill(30), car({ z: 40, y: 5 + 40 * Math.tan(30 / 57.2958) }), 5, {}); assert.ok(Math.abs(c.z - 40) < .6, 'the brakes hold it on a slope');
});
test('a small stone is ridden over at 20 km/h: the body tilts and little speed is lost; a boulder stops the car', () => {
  const rock = (x, scale, kind = 'rock0') => ({ x, z: 7, kind, scale, r: scale * .95 }), run = l => { let tilt = 0, bump = 0; const c = go(world(() => 5, l), car({ v: 5.56 }), 2, { th: .12 }, c => { tilt = Math.max(tilt, Math.abs(c.pitch), Math.abs(c.roll)); bump = Math.max(bump, c.bump); }); return { v: c.v, z: c.z, tilt, bump }; }, free = run([]);
  for (const x of [-.8, 0, .4, .75]) { const r = run([rock(x, .55)]); assert.ok(r.z > 9.5 && r.v > free.v * .75, `${r.v} of ${free.v} at ${x}`); if (Math.abs(x) > .7) assert.ok(r.tilt > .05 && r.bump > .1); } const b = run([rock(0, 1.6)]); assert.ok(b.z < 5 && Math.abs(b.v) < 1, `boulder: ${b.z}`); assert.ok(run([{ x: 0, z: 7, kind: 'young', scale: 1, r: .14 }]).z > 9, 'a sapling is no wall');
});
test('two cars never end up inside each other: head-on, from the side, parked, and overlapping in an old save', () => {
  const flat = () => { const s = new Sim(null, { wild: false }); s.cars.clear(); s.near = function* () {}; s.stat.clear(); s.seg.clear(); s.g.floor = s.g.raw = () => 5; s.blocks.size || (s.floorAt = () => 5); s.smoothRoad = () => true; s.carDry = () => true; return s; };
  const two = (o, p, th = 1) => { const s = flat(), a = Object.assign(s.addCar(500, 500, 0, 0), o), b = Object.assign(s.addCar(500, 512, 0, 7), p); let deep = 0; for (let i = 0; i < 150; i++) { a.ai = { th }; for (const c of [a, b]) drive(s, c, 0, {}); s.tick++; const get = s.get; s.get = id => id === 99 ? { online: true, car: a.id, want: { th, st: 0 }, id } : get.call(s, id); a.driver = 99; s.seat = () => {}; s.stepCars(); s.get = get; deep = Math.max(deep, inside(a, b)); } return { a, b, deep }; };
  const head = two({ v: 20 }, { dir: Math.PI, v: 20 }); assert.ok(head.deep < .02, `head-on ${head.deep}`); assert.ok(Math.abs(head.a.v) < 14);
  const side = two({ v: 18 }, { dir: Math.PI / 2 }); assert.ok(side.deep < .02, `side ${side.deep}`); assert.ok(Math.hypot(side.b.x - 500, side.b.z - 512) > .5, 'the parked car is pushed');
  const off = two({ v: 18, x: 501.1 }, {}); assert.ok(off.deep < .02, `parked ${off.deep}`); assert.ok(Math.abs(off.b.dir) > .02, 'hit off its middle it turns');
  const s = new Sim(null, { wild: false }), save = JSON.parse(JSON.stringify(s.save())); save.cars[1] = { ...save.cars[0], id: save.cars[1].id, x: save.cars[0].x + .7, z: save.cars[0].z + .4, dir: save.cars[0].dir + .3 }; const k = new Sim(save, { wild: false }); for (let i = 0; i < 60; i++) k.step(); const [a, b] = [...k.cars.values()]; assert.ok(inside(a, b) < .02, 'old save');
});
test('a blow between cars keeps the momentum and never adds energy; the heavier one moves less', () => {
  for (let i = 0; i < 60; i++) { const q = n => Math.abs(Math.sin(n * 12.9898 + i * 78.233)) * 2 - 1, a = car({ v: q(1) * 20, s: q(2) * 4, dir: q(3) * 3, wy: q(4) }), b = car({ tint: DHOOL, x: q(5) * 1.5, z: q(6) * 3, v: q(7) * 20, s: q(8) * 4, dir: q(9) * 3, wy: q(10) }), E = c => typeOf(c).mass * (c.v ** 2 + c.s ** 2 + 1.9 * c.wy ** 2), P = c => { const m = typeOf(c).mass, s = Math.sin(c.dir), k = Math.cos(c.dir); return [m * (s * c.v + k * c.s), m * (k * c.v - s * c.s)]; }, e = E(a) + E(b), p = [P(a), P(b)]; meet(a, b); assert.ok(E(a) + E(b) <= e + 1e-6, `${E(a) + E(b)} from ${e}`); const r = [P(a), P(b)]; for (const j of [0, 1]) assert.ok(Math.abs(r[0][j] + r[1][j] - p[0][j] - p[1][j]) < 1e-6); }
});
test('without the engine the energy never grows, over hills, stones, a cliff and a crash', () => {
  const lands = [(x, z) => 5 + 2 * Math.sin(z / 9) + 1.5 * Math.sin(x / 7 + 1), (x, z) => 5 - Math.max(0, Math.min(1, z - 20)) * 9, (x, z) => 5 + .35 * z, (x, z) => 5 + Math.max(0, Math.min(1, z - 15)) * 9]; for (const [n, H] of lands.entries()) for (const st of [0, 1]) for (const v of [6, 14, 25]) { const c = car({ v, y: H(0, 0), tint: st * 6 }), w = world(H, n ? [] : [{ x: .7, z: 12, kind: 'rock0', scale: .6, r: .57 }]); go(w, c, .2, {}); const E = () => .5 * (c.v ** 2 + c.s ** 2 + c.vy ** 2 + 1.69 * c.wy ** 2 + 1.6 * c.wp ** 2 + .5 * c.wr ** 2) + G * (c.y + .62 * Math.cos(c.roll) * Math.cos(c.pitch)) + c.comp.reduce((a, d) => a + G / 4 * (d + .13) ** 2 / .26 + 55 * Math.max(0, d - .15) ** 2, 0); let low = E(), e0 = low; go(w, c, 6, { st }, () => { const e = E(); assert.ok(e < low + .6, `land ${n}, ${v} m/s: ${e.toFixed(1)} after ${low.toFixed(1)}`); low = Math.min(low, e); }); assert.ok(E() <= e0 + .5); }
});
test('off a cliff it falls free, the springs take the landing, and nothing sinks into the ground', () => {
  const H = (x, z) => 5 - Math.max(0, Math.min(1, z - 20)) * 6; let air = 0, squeeze = 0, low = 9; const c = go(world(H), car({ v: 16 }), 4, {}, c => { if (c.air) air++; squeeze = Math.max(squeeze, ...c.comp); low = Math.min(low, c.y); }); assert.ok(air > 12, `${air} steps in the air`); assert.ok(squeeze > .1 && low > -1.6, `${squeeze} ${low}`); assert.ok(Math.abs(c.y + 1) < .1 && Math.abs(c.roll) < .1);
});
test('a car on its roof or side is back on its wheels in about three seconds, driver or not', () => {
  for (const driver of [0, 1]) for (const roll of [Math.PI, 1.6, -1.6, 2.6]) { const c = car({ driver, pitch: 0, roll, y: 5 + (Math.abs(roll) > 2 ? 1.8 : 1) }); go(world(), c, 1, {}); assert.ok(Math.cos(c.roll) < .5, 'not at once'); go(world(), c, 4, {}); assert.ok(Math.cos(c.roll) > .99 && Math.abs(c.y - 5) < .05 && !c.right, `roll ${c.roll}, y ${c.y}`); go(world(), c, 1, { th: 1 }); if (driver) assert.ok(c.v > 2, 'and drives on'); }
});
test('level ground: no corner tips a car over, the gearbox goes through its gears, and parked cars rest', () => {
  for (const tint of [0, DHOOL]) for (const road of [true, false]) for (const v of [6, 14, 28]) for (const s of [false, true]) { let roll = 0, spin = 0; const w = world(); w.smoothRoad = () => road; let i = 0; const c = car({ v, tint }); for (; i < 150; i++) { drive(w, c, STEP, { th: 1, st: i % 60 < 30 ? 1 : -1, s: s && i % 40 < 20 }); roll = Math.max(roll, Math.abs(c.roll)); spin = Math.max(spin, Math.abs(c.wy)); } assert.ok(roll < .35 && spin < 4, `roll ${roll}, turning ${spin}`); }
  const w = world(), g = new Set(); w.smoothRoad = () => true; const c = go(w, car(), 14, { th: 1 }, c => { g.add(c.gear); assert.ok(c.rpm >= 0 && c.rpm <= 1 && c.load >= 0 && c.load <= 1); }); assert.deepEqual([...g], [1, 2, 3, 4, 5]); go(w, c, 4, { th: -1 }); assert.equal(c.gear, -1); assert.ok(c.v < -2); c.driver = 0; go(w, c, 6); assert.ok(c.still >= 1 && c.v === 0 && c.gear === 0 && c.rpm === 0); assert.equal(TYPES.length, 2);
});
test('the same input gives the same drive, and a save keeps every car readable', () => {
  const run = () => { const c = car({ v: 9 }); go(world((x, z) => 5 + Math.sin(x / 5) + Math.cos(z / 6)), c, 6, { th: .8, st: .3 }); return [c.x, c.y, c.z, c.dir, c.v, c.pitch, c.roll]; }; assert.deepEqual(run(), run()); const s = new Sim(null, { wild: false }); for (let i = 0; i < 40; i++) s.step(); assert.deepEqual(Object.keys(s.save().cars[0]).sort(), ['dir', 'id', 'owner', 'tint', 'x', 'y', 'z']);
});
