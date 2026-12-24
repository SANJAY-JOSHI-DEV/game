import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { SWIM, level, flow, wadeK } from '../src/core/water.js';
import { LAKE, BRIDGES, TERRACE, SPRING, FALLS, riverX, riverW, pondY } from '../src/core/world.js';
const run = (s, sec, f) => { const ev = []; for (let i = 0; i < sec / STEP; i++) { f?.(i); s.step(); ev.push(...s.drain()); } return ev; };
const bare = () => new Sim(null, { wild: false }), at = (r, x, z, y) => Object.assign(r, { x, z, y, px: x, pz: z, py: y, vy: 0, air: false, speed: 0 });
/** Someone swimming in the middle of the lake. */
const lake = s => { const r = s.add({ x: 0, z: 0 }); at(r, LAKE.x, LAKE.z, -SWIM.float); run(s, .2); return r; };
/** A slope into the lake: where the ground passes height h on the way out from the middle. */
const shore = (s, h, a = 1) => { for (let R = 20; R < 180; R += .2) if (s.g.raw(LAKE.x + Math.sin(a) * R, LAKE.z + Math.cos(a) * R) > h) return [LAKE.x + Math.sin(a) * R, LAKE.z + Math.cos(a) * R]; };

test('water lies at sea level, in the ponds and on the plateau, and nowhere else', () => { const s = bare(); assert.equal(level(0, 0, 5), null); assert.ok(s.depth(LAKE.x, LAKE.z) > 2.5); assert.ok(s.depth(riverX(-200), -200) > 1.5); for (const f of TERRACE.falls) assert.equal(s.level(f.px, f.pz), pondY(f)); assert.ok(s.depth(SPRING.x, SPRING.z) > .5); assert.ok(s.depth(FALLS.x - 60, FALLS.z + 10) >= 0); const b = BRIDGES[0]; assert.equal(s.depth(b.x, b.z), 0); });
test('wading slows people down the deeper it gets, with a splash on the way in and rings after it', () => {
  assert.ok(wadeK(.1) > .9 && wadeK(.6) < .7 && wadeK(1.2) < .35); const s = bare(), r = s.add({ x: 0, z: 0 }), [x, z] = shore(s, .3); at(r, x, z, s.g.at(x, z)); const a = 1 + Math.PI, v = {}; const ev = run(s, 25, () => { s.input(r.id, { a, m: 1 }); if (!r.swim && r.speed) v[Math.round(r.sub * 5) / 5] = r.speed; });
  assert.ok(v[0] > 2.8, JSON.stringify(v)); assert.ok(v[.6] < v[0] * .75 && v[1.2] < v[.6], JSON.stringify(v)); const e = ev.filter(e => e.type === 'splash'); assert.ok(e.length > 6 && !e[0].step && e.every(q => q.f > 0 && q.f <= 1 && q.depth > 0)); assert.ok(r.swim, 'deep water makes a swimmer');
});
test('swimmers stay at the surface, slower than walking, faster with sprint, and stop when let go', () => {
  const s = bare(), r = lake(s); assert.ok(r.swim); const v = {}; for (const f of [false, true]) { run(s, 4, () => { s.input(r.id, { a: 2, m: 1, s: f }); assert.ok(Math.abs(r.y + SWIM.float) < .05); }); v[f] = r.speed; } assert.ok(v.false > 1.3 && v.false < 1.6 && v.true > 2.3, JSON.stringify(v)); s.input(r.id, { a: 2, m: 0 }); run(s, 2); assert.equal(r.speed, 0); assert.ok(r.swim && !r.air);
});
test('crouch dives to the bed, jump comes up, and letting go floats up', () => {
  const s = bare(), r = lake(s), bed = s.g.raw(r.x, r.z); run(s, 4, () => s.input(r.id, { a: 0, m: 0, c: true })); assert.ok(r.y < bed + .1 && r.y > bed - .01); const t0 = s.time; s.input(r.id, { a: 0, m: 0 }); while (r.sub > SWIM.float + .05 && s.time < t0 + 9) { s.command(r.id, { t: 'jump' }); run(s, STEP); } const up = s.time - t0; assert.ok(up < 2.2, 'rise ' + up); run(s, 4, () => s.input(r.id, { a: 0, m: 0, c: true })); s.input(r.id, { a: 0, m: 0 }); run(s, 5); assert.ok(Math.abs(r.sub - SWIM.float) < .05);
});
test('breath lasts about twenty seconds, then health falls slowly, and comes back above water', () => {
  const s = bare(), r = lake(s), hp = () => s.sys.combat.of(r).hp, dive = () => s.input(r.id, { a: 0, m: 0, c: true }), full = hp(); run(s, 19.5, dive); assert.equal(hp(), full); const ev = run(s, 6, dive); assert.ok(hp() < full - 10 && hp() > full - 30, hp()); assert.ok(ev.some(e => e.type === 'gasp')); s.input(r.id, { a: 0, m: 0 }); run(s, 9); assert.equal(r.breath, SWIM.breath);
  const e2 = run(s, 70, dive); assert.ok(e2.some(e => e.type === 'down' && e.why === 'water')); assert.ok(e2.some(e => e.type === 'back')); assert.ok(!r.swim && s.dry(r.x, r.z));
});
test('a fall into deep water is a plunge, not a landing', () => { const s = bare(), r = lake(s); at(r, LAKE.x, LAKE.z, 12); r.air = true; r.swim = false; const ev = run(s, 1.6); assert.ok(ev.some(e => e.type === 'splash' && e.f > .8)); assert.ok(!ev.some(e => e.type === 'land')); assert.ok(r.swim && r.sub > SWIM.float + .3); run(s, 6); assert.ok(Math.abs(r.sub - SWIM.float) < .05); });
test('one can get out at thirty banks of lake and river, whichever way they lie', () => {
  let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, s = bare(), r = s.add({ x: 0, z: 0 }), stuck = []; for (let i = 0; i < 30; i++) {
    const river = i % 2, z = river ? (rnd() - .5) * 1500 : LAKE.z, x = river ? riverX(z) : LAKE.x + 50 * (rnd() - .5), a = river ? (rnd() < .5 ? 1 : -1) * 1.57 + (rnd() - .5) : rnd() * 6.28; at(r, x, z, -SWIM.float); r.swim = false; let out = 0; run(s, 100, () => { if (out) return; s.input(r.id, { a, m: 1, s: true }); if (!r.swim && !r.climb && r.sub === 0 && s.dry(r.x, r.z)) out = 1; }); if (!out) stuck.push([Math.round(r.x), Math.round(r.z), +a.toFixed(2), +r.y.toFixed(1)]);
  } assert.deepEqual(stuck, []);
});
test('a pond dug into one\'s own land lets go of whoever falls into it', () => {
  const s = bare(), r = s.add({ x: 0, z: 0 }); let c = null; for (let i = -20; i < 20 && !c; i++) for (let j = -20; j < 20 && !c; j++) { const x = i * 17, z = j * 17, h = s.g.raw(x, z); if (h > 1 && h < 2.2 && s.clearance(x, z) > 5) c = [x, z]; } assert.ok(c); s.land.disc(r.id, ...c, 9, () => true); for (let k = 0; k < 20; k++) for (const [a, b] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) s.g.edit(c[0] + a, c[1] + b, 2.3, 'dig', .32, () => true);
  assert.ok(s.depth(...c) > 1.4, s.depth(...c)); for (let k = 0; k < 8; k++) { at(r, ...c, -SWIM.float); let out = false; run(s, 14, i => { s.input(r.id, { a: k * .785, m: 1 }); if (i % 20 === 0) s.command(r.id, { t: 'jump' }); out ||= !r.swim && r.sub === 0 && r.y > .3; }); assert.ok(out, 'way ' + k); }
});
test('the river carries swimmers gently along, the lake does not', () => { const s = bare(), r = lake(s), x = r.x; run(s, 4); assert.equal(r.x, x); const z = -200; at(r, riverX(z), z, -SWIM.float); run(s, 6); const d = Math.hypot(r.x - riverX(z), r.z - z); assert.ok(d > 1.5 && d < 4, d); assert.ok(Math.abs(r.x - riverX(r.z)) < 1.5); assert.deepEqual(flow(LAKE.x, LAKE.z), [0, 0]); });
test('one swims under a bridge, not onto it', () => { const b = BRIDGES.find(b => b.kind === 'stone') || BRIDGES[0], s = bare(), r = s.add({ x: 0, z: 0 }), dx = -b.uz, dz = b.ux; at(r, b.x + dx * 9, b.z + dz * 9, -SWIM.float); let top = -9; run(s, 14, () => { s.input(r.id, { a: Math.atan2(-dx, -dz), m: 1 }); top = Math.max(top, r.y); }); assert.ok(top < 0, top); assert.ok((r.x - b.x) * dx + (r.z - b.z) * dz < -4); });
test('tools, weapons and building wait until there is ground to stand on', () => { const s = bare(), r = lake(s), n = s.land.areaOf(r.id); for (const t of ['act', 'block', 'attack', 'build', 'contest', 'emote', 'c_place']) assert.equal(s.command(r.id, { t }).ok, false, t); run(s, 20, () => s.input(r.id, { a: 1, m: .6 })); assert.equal(s.land.areaOf(r.id), n); });
test('computer players who fall in make for the bank', () => { const s = bare(), r = s.add({ x: 0, z: 0 }); r.bot = { step() {}, hit() {}, save: () => null }; at(r, LAKE.x + 40, LAKE.z + 30, -SWIM.float); let t = 0; run(s, 80, () => { if (r.swim || r.sub > .4) t = s.time; }); assert.ok(t < 60, t); assert.ok(s.dry(r.x, r.z)); });
test('saves and rooms carry swimmers', () => { const s = bare(), r = lake(s), q = new Sim(JSON.parse(JSON.stringify(s.save())), { wild: false }), p = q.get(r.id); q.setOnline(p.id, true); run(q, .2); assert.ok(p.swim && Math.abs(p.y - r.y) < .05); });

const drive = (s, c, r, sec, th = 1) => run(s, sec, () => s.input(r.id, { a: 0, m: 0, th, st: 0 }));
const ride = (h, a = 1, tint = 0) => { const s = bare(), r = s.add({ x: 0, z: 0 }), [x, z] = shore(s, h, a), c = s.addCar(x, z, a + Math.PI, tint); at(r, x + 2.2, z, s.g.at(x + 2.2, z)); r.car = c.id; c.driver = r.id; return { s, r, c }; };
test('a car wades through shallow water with spray and drag', () => { const { s, r, c } = ride(.5), dry = bare(); let wet = 0; const ev = run(s, 2.6, () => { s.input(r.id, { a: 0, m: 0, th: !(c.wade > .35) ? .5 : 0, st: 0 }); wet = Math.max(wet, c.wade || 0); }); assert.ok(wet > .15, wet); assert.ok(!c.flood); assert.ok(ev.some(e => e.type === 'splash' && e.c === c.id && e.f > .1)); void dry; });
test('deep water stalls the engine, the car floats, drifts out of reach of its wheels and settles; its driver gets out and swims', () => {
  for (const tint of [0, 7]) { const { s, r, c } = ride(1, 1, tint), ev = drive(s, c, r, 9); assert.ok(ev.some(e => e.type === 'stall') && c.flood, 'stall'); const p = [c.x, c.z]; assert.ok(c.wade > .7); if (r.car) assert.equal(s.command(r.id, { t: 'exit' }).ok, true); run(s, 2); assert.ok(!r.car && (r.swim || r.sub > .1)); assert.equal(s.command(r.id, { t: 'enter' }).ok, false); run(s, 12); assert.ok(Math.hypot(c.x - p[0], c.z - p[1]) < 12);
    // nobody comes back for it: it stands on the bank again and drives
    at(r, 0, 0, s.g.at(0, 0)); s.input(r.id, { a: 0, m: 0 }); const e2 = run(s, 40); assert.ok(e2.some(e => e.type === 'towed' && e.c === c.id)); assert.ok(!c.flood && s.g.raw(c.x, c.z) > .5); at(r, c.x + 1.8, c.z, s.g.at(c.x + 1.8, c.z)); assert.equal(s.command(r.id, { t: 'enter' }).ok, true); }
});
test('a car in the middle of the lake sinks to the bed and lets its driver go', () => { const { s, r, c } = ride(1); Object.assign(c, { x: LAKE.x, z: LAKE.z, y: -.9 }); const y = []; run(s, 14, () => y.push(c.y)); assert.ok(y[30] > -1.3, y[30]); assert.ok(Math.abs(c.y - s.g.raw(c.x, c.z)) < .3, c.y); assert.ok(!r.car && r.swim && r.sub < SWIM.head); for (let i = 1; i < y.length; i++) assert.ok(Math.abs(y[i] - y[i - 1]) < .1); });
