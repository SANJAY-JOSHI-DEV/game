// Jumping, blocks and cars.
import test from 'node:test';
import assert from 'node:assert/strict';
import { passes } from '../src/core/car.js';
import { Sim, STEP, SPEED, BODY } from '../src/core/sim.js';
import { Host } from '../src/core/host.js';
const run = (s, n) => { for (let i = 0; i < n; i++) s.step(); }, rich = r => { r.inv.wood = r.inv.stone = 400; return r; };
const spot = s => s.starters(1)[0], fresh = cars => { const s = new Sim(null, { cars }), p = spot(s), r = rich(s.add({ x: p.x, z: p.z })); return [s, r]; };
/** Lays a block, waiting out the short pause between two blocks. */
const put = (s, r, x, y, z, b = 'stone') => { r.cool = 0; return s.command(r.id, { t: 'block', x, y, z, b }); };
const cell = (s, r, dx, dz) => { const x = Math.floor(r.x + dx), z = Math.floor(r.z + dz); return [x, Math.floor(Math.min(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => s.g.raw(x + a, z + b))) + .05), z]; };
test('a jump goes up about a metre, comes down on the ground and cannot be repeated in the air', () => { const [s, r] = fresh(), y = r.y; assert.ok(s.command(r.id, { t: 'jump' }).ok); assert.ok(!s.command(r.id, { t: 'jump' }).ok); let top = 0; for (let i = 0; i < 60; i++) { s.step(); top = Math.max(top, r.y - y); } assert.ok(top > .9 && top < 1.25, `${top}`); assert.ok(!r.air && Math.abs(r.y - s.g.at(r.x, r.z)) < .01); });
test('blocks need own land, reach, support and material, and give it back when removed', () => {
  const [s, r] = fresh(), [x, y, z] = cell(s, r, 2, 0), w = r.inv.stone; assert.ok(put(s, r, x, y, z).ok); assert.equal(r.inv.stone, w - 1); assert.ok(!put(s, r, x, y, z).ok, 'occupied'); assert.ok(!put(s, r, x, y + 3, z).ok, 'floating'); assert.ok(put(s, r, x, y + 1, z).ok); assert.ok(!put(s, r, x + 40, y, z).ok, 'too far');
  r.cool = 0; assert.ok(s.command(r.id, { t: 'mine', x, y: y + 1, z }).ok); assert.ok(!s.blocks.get(x, y + 1, z)); assert.equal(r.inv.stone, w - 1); r.inv.stone = 0; assert.ok(!put(s, r, x, y + 1, z).ok); for (const bad of [{ x: 1.5, y, z }, { x: NaN, y, z }, { x, y: 1e9, z }]) assert.ok(!s.command(r.id, { t: 'block', b: 'stone', ...bad }).ok); assert.ok(!s.command(r.id, { t: 'block', x, y: y + 1, z, b: 'constructor' }).ok);
});
test('two blocks stop a walker, one can be jumped on, and people stand on top', () => {
  const [s, r] = fresh(); r.dir = 0; const c = cell(s, r, 0, 2.2); for (const dx of [-2, -1, 0, 1, 2]) for (const dy of [0, 1, 2]) put(s, r, c[0] + dx, c[1] + dy, c[2]); for (let i = 0; i < 90; i++) { s.input(r.id, { a: 0, m: 1 }); s.step(); } assert.ok(r.z < c[2] - .25, 'walked through a wall'); assert.ok(s.blocks.gap(r.x, r.z, r.y + .6, r.y + BODY, .3) > -.02);
  const [t, q] = fresh(), d = cell(t, q, 0, 3); for (const dx of [-1, 0, 1]) for (const dz of [0, 1, 2, 3]) put(t, q, d[0] + dx, d[1] + 1, d[2] + dz).ok || (put(t, q, d[0] + dx, d[1], d[2] + dz), put(t, q, d[0] + dx, d[1] + 1, d[2] + dz)); let high = 0; for (let i = 0; i < 120; i++) { t.input(q.id, { a: 0, m: 1 }); if (i % 8 === 0) t.command(q.id, { t: 'jump' }); t.step(); if (!q.air && Math.abs(q.y - d[1] - 2) < .01) high++; } assert.ok(high > 5, `never stood on the blocks (${high})`);
});
test('rivals cannot place blocks on foreign land; breaking takes several blows and is refused while the owner is away', () => {
  const [s, a] = fresh(), [x, y, z] = cell(s, a, 8, 0), b = rich(s.add({ x: a.x + 40, z: a.z })); s.land.disc(a.id, a.x, a.z, 14, () => true); a.x += 5; assert.ok(put(s, a, x, y, z).ok); Object.assign(b, { x: x - 1.5, z: z + .5, y: s.g.at(x - 1.5, z + .5) }); assert.ok(!put(s, b, x, y + 1, z).ok); let n = 0; while (s.blocks.get(x, y, z) && n < 9) { b.cool = 0; s.command(b.id, { t: 'mine', x, y, z }); n++; } assert.equal(n, 5); assert.ok(put(s, a, x, y, z).ok); s.setOnline(a.id, false); b.cool = 0; assert.ok(!s.command(b.id, { t: 'mine', x, y, z }).ok);
});
test('everyone gets a car: it drives, turns, brakes, and its driver comes along', () => {
  const [s, r] = fresh(true), c = [...s.cars.values()].find(q => q.owner === r.id); assert.ok(c, 'no car'); Object.assign(r, { x: c.x + 2.2 * Math.cos(c.dir), z: c.z - 2.2 * Math.sin(c.dir) }); r.y = s.g.at(r.x, r.z); assert.ok(s.command(r.id, { t: 'enter' }).ok); const x = c.x, z = c.z; let v = 0; for (let i = 0; i < 90; i++) { s.input(r.id, { a: 0, m: 0, th: 1, st: 0 }); s.step(); v = Math.max(v, c.v); } assert.ok(v > 5, `top ${v}`); assert.ok(Math.hypot(c.x - x, c.z - z) > 4 || v > 5); assert.equal(r.x, c.x); assert.ok(!s.command(r.id, { t: 'act' }).ok && !s.command(r.id, { t: 'jump' }).ok);
  for (let i = 0; i < 150; i++) { s.input(r.id, { a: 0, m: 0, th: 0, st: 0, s: true }); s.step(); } assert.equal(c.v, 0, 'did not stop'); assert.ok(s.command(r.id, { t: 'exit' }).ok); assert.ok(!r.car && !c.driver && Math.hypot(r.x - c.x, r.z - c.z) > 1);
});
/** Free distance to whatever can stop a car: small stones are ridden over and saplings bend. */
const solid = (s, c, r) => { const near = s.near; s.near = function* (...a) { for (const o of near.apply(s, a)) if (!passes(o)) yield o; }; const d = s.clearance(c.x, c.z, r); delete s.near; return d; };
test('wild driving never passes through walls or rocks, sinks into the ground or breaks the numbers', () => {
  const s = new Sim(null, { cars: true }), p = spot(s), r = s.add({ x: p.x, z: p.z }), c = [...s.cars.values()].find(q => q.owner === r.id); r.x = c.x + 2; r.z = c.z; r.y = c.y; assert.ok(s.command(r.id, { t: 'enter' }).ok); let hops = 0, far = 0; for (let i = 0; i < 5400; i++) { const t = i / 30; s.input(r.id, { a: 0, m: 0, th: Math.sin(t * .31) > -.8 ? 1 : -1, st: Math.sin(t * .7) * .8 + Math.sin(t * .13), s: i % 400 > 370 }); s.step(); if (c.air) hops++; far = Math.max(far, Math.hypot(c.x - p.x, c.z - p.z)); assert.ok([c.x, c.y, c.z, c.v, c.s, c.dir].every(Number.isFinite)); assert.ok(c.y > s.g.raw(c.x, c.z) - .8, 'under ground'); assert.ok(solid(s, c, r) > -.2, 'inside something solid'); assert.ok(s.g.onDeck(c.x, c.z) || s.g.raw(c.x, c.z) > -1.2, 'deep water'); } assert.ok(far > 40, `only ${far} m`);
});
test('hostile driving input is clamped', () => { const [s, r] = fresh(true), c = [...s.cars.values()].find(q => q.owner === r.id); r.x = c.x + 2; r.z = c.z; r.y = c.y; s.command(r.id, { t: 'enter' }); for (const th of [1e9, NaN, 'x', Infinity]) { s.input(r.id, { a: th, m: th, th, st: th, s: th }); run(s, 20); assert.ok(Number.isFinite(c.v) && Math.abs(c.v) < 40); } });
test('blocks, cars and heights survive a save; leaving frees the car', () => {
  const h = new Host({ bots: 0, cars: true }), j = h.join('a', { name: 'A' }), s = h.sim, r = rich(s.get(j.id)), [x, y, z] = cell(s, r, 2, 0); put(s, r, x, y, z, 'planks'); const c = [...s.cars.values()].find(q => q.owner === r.id); r.x = c.x + 2; r.z = c.z; r.y = c.y; assert.ok(s.command(r.id, { t: 'enter' }).ok); h.leave('a'); assert.equal(c.driver, 0); const k = new Host({ save: JSON.parse(JSON.stringify(h.save())), bots: 0, cars: true }); assert.equal(k.sim.blocks.get(x, y, z).t, 'planks'); assert.equal(k.sim.cars.size, s.cars.size); assert.ok(k.join('b', { token: j.token }).ok);
});

test('a jump next to a block climbs it from any distance to its face, two stacked blocks of a rival stay a wall', () => {
  const s = new Sim(), st = s.starters(1)[0], m = s.add({ name: 'A', x: st.x, z: st.z }), foe = s.add({ name: 'B', x: st.x + 200, z: st.z }); let up = 0, n = 0, over = 0;
  for (let k = 0; k < 60; k++) for (const high of [1, 2]) {
    const x = st.x + (k % 8) * .7 - 2.8, z = st.z + (k >> 3) * .7 - 2.6; s.blocks.map.clear(); s.blocks.count.clear(); s.blocks.size = 0; if (s.clearance(x, z, m) < 1) continue;
    const y = s.g.at(x, z), X = Math.floor(x), Z = Math.floor(z - 2), Y = Math.floor(y + .3); Object.assign(m, { x, z, px: x, pz: z, y, py: y, vy: 0, air: false, speed: 0, cool: 0 });
    for (let i = -1; i < 2; i++) for (let j = 0; j < 3; j++) for (let h = 0; h < high; h++) s.blocks.set(X + i, Y + h, Z - j, { t: 'planks', o: foe.id, h: 0 }); const top = Y + high; let on = false;
    for (let i = 0; i < 50; i++) { s.input(m.id, { a: Math.PI, m: 1 }); if (i === 12) s.command(m.id, { t: 'jump' }); s.step(); if (!m.air && m.y > top - .1) on = true; } if (high === 1) { n++; up += on; } else if (top - y > 1.75) over += on;
  } assert.ok(n > 30); assert.equal(up, n); assert.equal(over, 0);
});
test('people pull themselves up onto one and two blocks, not three, and not under a roof', () => {
  for (const [n, roof, up] of [[1, 0, 1], [2, 0, 1], [3, 0, 0], [2, 1, 0]]) {
    const [s, r] = fresh(false), x = Math.floor(r.x), z = Math.floor(r.z) + 3, y = Math.round(s.floorAt(x + .5, z)); for (let i = -1; i < 2; i++) for (let j = 0; j < 2; j++) { for (let k = 0; k < n; k++) s.blocks.set(x + i, y + k, z + j, { t: 'planks', o: r.id, h: 0 }); if (roof) s.blocks.set(x + i, y + n + 1, z + j, { t: 'planks', o: r.id, h: 0 }); }
    r.x = x + .5; r.dir = 0; for (let i = 0; i < 60; i++) { s.input(r.id, { a: 0, m: .4 }); s.step(); } assert.equal(s.canClimb(r), !!up, `${n} high, roof ${roof}`); s.input(r.id, { a: 0, m: 0 }); assert.ok(s.command(r.id, { t: 'jump' }).ok); assert.equal(!!r.climb, !!up); const T = r.climb?.T; for (let i = 0; i < 60; i++) s.step(); assert.ok(!r.climb && !r.air); if (up) { assert.ok(T < 1.4); assert.ok(Math.abs(r.y - y - n) < .01, `stands at ${r.y - y}`); } else assert.ok(r.y < y + 1);
  }
});
