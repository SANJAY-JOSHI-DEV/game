// Ready-made places: where they stand, that people get in and up, and that walls, floors and roofs stop what they should.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { HOLDS, PLANS, THINGS, base, holdAt, holdRay, keepClear, bare, toWorld, holdFloor } from '../src/core/holds.js';
import { PLACES, BRIDGES, LAKE, height, pathDist, riverX, riverW, groundTile, inWorld, common } from '../src/core/world.js';
import { free } from '../src/core/combat/space.js';
import { Nav } from '../src/core/path.js';
const quiet = () => new Sim(null, { cars: false, wild: false }), h = id => HOLDS.find(q => q.id === id);
const put = (s, r, x, z, y) => Object.assign(r, { x, z, px: x, pz: z, y: y ?? s.floorAt(x, z), speed: 0, vy: 0, air: false, lcx: x, lcz: z });
/** Walks along points; returns the distance that is left at the end. */
function walk(s, r, pts, T = 14) { let left = 0; for (const [x, z] of pts) { left = 9; for (let t = 0; t < T; t += STEP) { left = Math.hypot(x - r.x, z - r.z); if (left < .3) break; s.input(r.id, { a: Math.atan2(x - r.x, z - r.z), m: Math.min(1, .3 + left * .3) }); s.step(); } if (left >= .3) return left; } return 0; }

test('fourteen places all over the map, clear of roads, bridges, villages, water and each other', () => {
  assert.equal(HOLDS.length, 14); assert.equal(new Set(HOLDS.map(q => q.id)).size, 14); const s = quiet();
  for (const q of HOLDS) {
    assert.ok(q.r >= 14 && q.r <= 30 && q.name && q.kind); assert.ok(inWorld(q.x, q.z)); for (const k of ['door', 'flag', 'bed', 'chest']) assert.ok(Math.hypot(q[k][0] - q.x, q[k][1] - q.z) < q.r, `${q.id} ${k}`);
    for (const p of PLACES) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > (p.common || p.r) + q.r * .8, `${q.id} ${p.id}`); for (const b of BRIDGES) assert.ok(Math.hypot(q.x - b.x, q.z - b.z) > b.len / 2 + 14, q.id); for (const p of HOLDS) if (p !== q) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 120);
    for (let a = 0; a < 6.3; a += .3) for (const R of [0, 5, 10]) assert.ok(pathDist(q.x + Math.cos(a) * R, q.z + Math.sin(a) * R) > 2.5, `${q.id} on a road`); assert.ok(!common(q.x, q.z)); assert.equal(holdAt(q.x + 3, q.z), q);
  }
  const quarters = new Set(HOLDS.map(q => `${q.x > 0}${q.z > 0}`)); assert.equal(quarters.size, 4); for (const st of s.starters(6)) assert.ok(!holdAt(st.x, st.z, 10)); assert.ok(HOLDS.filter(q => Math.hypot(q.x, q.z) < 275).length >= 3);
});
test('the ground is flat under a house and unchanged away from it; no trees in the yard', () => {
  for (const q of HOLDS) if (q.id !== 'stilts') for (const [u, v] of [[0, 0], [-2, -2], [2, 2], [0, 4]]) assert.ok(Math.abs(height(...toWorld(q.id, u, v)) - q.y) < .35, `${q.id} ${u},${v}: ${height(...toWorld(q.id, u, v))} ${q.y}`);
  assert.equal(bare(0, 0), 0); const s = quiet(); for (const q of HOLDS) for (const o of s.near(q.x, q.z, 24)) assert.ok(!keepClear(o.x, o.z), `${q.id} ${o.kind}`); const t = groundTile(1, 3); assert.ok(t.H.every(Number.isFinite));
});
test('every house can be entered on foot, bed and chest are in reach, and the way out is free', () => {
  for (const q of HOLDS) { const s = quiet(), P = PLANS[q.id], back = q.id === 'cliff' ? -1 : 1, at = (u, v) => toWorld(q.id, u, v), [a, b] = P.door, way = q.id === 'tower' ? [at(0, 9.5), at(0, 4), at(a, 3.4)] : q.id === 'stilts' ? [at(0, 12.5), at(0, 4.2), at(a, 2.6)] : [at(a * .6, b + back * (q.id === 'farm' ? 3 : 5)), at(a, b + back * 1.2)], r = s.add({ x: way[0][0], z: way[0][1] });
    const inn = at(a, b - back * 1.1); let l = walk(s, r, [...way.slice(1), inn]); assert.ok(l < .3, `${q.id}: ${l.toFixed(2)} m short, at ${[r.x, r.z]}`); assert.ok(Math.abs(r.y - holdFloor(r.x, r.z)) < .1, q.id); assert.ok(Math.hypot(q.bed[0] - q.x, q.bed[1] - q.z) < 14); l = walk(s, r, [...way.slice(1).reverse(), way[0]]); assert.ok(l < .3, `${q.id} out`); }
});
test('stairs lead to the platform of the lookout and to the roof of the keep, and nobody falls through', () => {
  for (const [id, pts, top] of [['tower', [[0, 9.4], [0, 3.9], [3.2, 3.6], [3.2, 0], [3.2, -3.1], [-1.4, -3.15], [-1.4, 0]], 5.5], ['keep', [[-5.5, 6.6], [-5.5, 2], [-5.5, -3.4], [-3, -3], [0, 0]], 5.5]]) { const s = quiet(), q = h(id), w = pts.map(p => toWorld(id, ...p)), r = s.add({ x: w[0][0], z: w[0][1] }); const l = walk(s, r, w.slice(1), 20); assert.ok(l < .3, `${id} ${l} ${r.y - q.y}`); assert.ok(Math.abs(r.y - q.y - top) < .1); const d = walk(s, r, w.slice(0, -1).reverse(), 20); assert.ok(d < .3, `${id} down ${d}`); assert.ok(r.y - q.y < .6); }
});
test('walls stop people, openings do not; a body never ends inside a wall', () => {
  let n = 9; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; for (const q of HOLDS) { const s = quiet(), P = PLANS[q.id], [a, b] = P.door, c = toWorld(q.id, a, b - (q.id === 'cliff' ? -1 : 1) * 1.1), r = s.add({ x: c[0], z: c[1] }); let bad = 0; for (let i = 0; i < 900; i++) { if (i % 20 === 0) s.input(r.id, { a: rnd() * 6.283, m: 1, s: rnd() > .5 }); s.step(); if (s.clearance(r.x, r.z, r, r.y + .55, r.y + 1.72) < -.06) bad++; assert.ok(Number.isFinite(r.y) && r.y > s.g.raw(r.x, r.z) - .2, q.id); } assert.ok(bad < 5, `${q.id} ${bad}`); }
});
test('bullets: stopped by walls, floors and roofs, free through doors and windows', () => {
  const s = quiet(), q = h('cabin'), y = q.y + 1.8, dir = (p, t) => { const d = Math.hypot(t[0] - p[0], t[1] - p[1]); return [(t[0] - p[0]) / d, 0, (t[1] - p[1]) / d]; }, shot = (u0, v0, u1, v1, H = y) => { const p = toWorld('cabin', u0, v0); return free(s, p[0], H, p[1], ...dir(p, toWorld('cabin', u1, v1)), 12); };
  assert.ok(shot(-1.2, 7, -1.2, 0) > 9, 'door'); assert.ok(shot(1.9, 7, 1.9, 0) > 8, 'window'); assert.ok(Math.abs(shot(3.3, 9, 3.3, 0) - 5.85) < .3, 'wall'); assert.ok(shot(1.9, 7, 1.9, 0, q.y + .9) < 4.3, 'below the sill');
  assert.ok(holdRay(q.x, q.y + 12, q.z, 0, -1, 0, 20) < 9, 'roof'); assert.ok(holdRay(0, 5, 0, 1, 0, 0, 50) === 50); const k = h('keep'); assert.ok(Math.abs(holdRay(k.x, k.y + 8, k.z, 0, -1, 0, 20) - 2.5) < .05, 'roof terrace');
});
test('bots find the flag, cars and animals stay out, saves keep working', () => {
  const s = new Sim(), r = s.add({ x: 3, z: 18 }); for (const q of HOLDS) { const f = q.flag; let ok = false; for (let a = 0; a < 6.3 && !ok; a += .8) { const R = q.r + 12, x = q.x + Math.cos(a) * R, z = q.z + Math.sin(a) * R; if (!s.dry(x, z)) continue; put(s, r, x, z); const p = s.sys && new Nav(s).find(r, ...f); if (p && Math.hypot(p.at(-1)[0] - f[0], p.at(-1)[1] - f[1]) < 4) ok = true; } assert.ok(ok, `${q.id} flag`); for (const c of s.cars.values()) assert.ok(!keepClear(c.x, c.z)); }
  const t = new Sim(JSON.parse(JSON.stringify(s.save()))); assert.equal(t.players.size, 1); assert.ok([...s.wild.all].every(c => !holdAt(c.x, c.z) || s.clearance(c.x, c.z) > -.1));
});
test('plans use known furniture that stands inside or on the ground', () => { for (const [id, P] of Object.entries(PLANS)) { assert.ok(P.things.some(t => t[0] === 'bed' || t[0] === 'bunk') && P.things.some(t => t[0] === 'chest'), id); for (const [k, u, v] of P.things) { assert.ok(THINGS[k], `${id} ${k}`); assert.ok(base(P, u, v) >= 0); } } });

// ---- taking places over
import { STEP as DT } from '../src/core/sim.js';
import { LIMIT, TAKE } from '../src/core/take.js';
import { HOLDS as ALL, holdAt as placeAt } from '../src/core/holds.js';
const world = () => { const s = new Sim(undefined, { cars: false, wild: false }), a = s.add({ name: 'Asha', x: 10, z: 24 }), b = s.add({ name: 'Ben', x: 40, z: 24 }); s.step(); return { s, a, b }; };
const stand = (s, r, p) => { const y = s.g.at(p[0], p[1]); Object.assign(r, { x: p[0], z: p[1], y, px: p[0], pz: p[1], py: y, vy: 0, air: false }); };
const holdOn = (s, r, id, sec) => { let q; for (let i = 0; i < sec / DT; i++) { if (i % 3 === 0 && !q?.done) q = s.command(r.id, { t: 'hold_take', id }); s.step(); if (q && !q.ok) return q; } return q; };

test('holding the flag for eight seconds takes a free place with its land; letting go starts again', () => {
  const { s, a } = world(), h = ALL.find(q => q.id === 'mill');
  assert.equal(s.command(a.id, { t: 'hold_take', id: h.id }).why, 'Stand at the flag'); stand(s, a, h.flag);
  for (const bad of ['nope', 5, null, '__proto__']) assert.equal(s.command(a.id, { t: 'hold_take', id: bad }).ok, false);
  assert.ok(!holdOn(s, a, h.id, TAKE - 1).done); for (let i = 0; i < 40; i++) s.step(); assert.ok(!holdOn(s, a, h.id, 2).done, 'started again');
  for (let i = 0; i < 40; i++) s.step(); assert.ok(holdOn(s, a, h.id, TAKE + .5).done); assert.equal(s.sys.holds.owner(h.id), a.id);
  assert.ok(s.land.areaOf(a.id) > 900, `${s.land.areaOf(a.id)}`); assert.equal(s.land.get(h.x - 8, h.z + 6), a.id);
});
test('the owner at home stops a rival; an away owner protects it; an open one is taken with a warning; four is the limit', () => {
  const { s, a, b } = world(), h = ALL.find(q => q.id === 'mine'); stand(s, a, h.flag); holdOn(s, a, h.id, TAKE + .5);
  stand(s, b, h.flag); stand(s, a, [h.flag[0] + 6, h.flag[1]]); let q = holdOn(s, b, h.id, TAKE + 1); assert.ok(q.blocked && !q.done); assert.ok(s.sys.holds.owner(h.id) === a.id);
  s.setOnline(a.id, false); for (let i = 0; i < 40; i++) s.step(); assert.match(holdOn(s, b, h.id, 1).why, /away/);
  s.setOnline(a.id, true); stand(s, a, [h.x + 300, h.z]); s.drain(); for (let i = 0; i < 40; i++) s.step(); assert.ok(holdOn(s, b, h.id, TAKE + .5).done); assert.ok(s.drain().some(e => e.type === 'alarm' && e.id === a.id && e.why === 'hold')); assert.equal(s.sys.holds.owner(h.id), b.id); assert.equal(s.land.get(h.x, h.z), b.id);
  for (const p of ALL.filter(x => x.id !== h.id).slice(0, LIMIT - 1)) s.sys.holds.give(p, b); const last = ALL.filter(x => x.id !== h.id)[LIMIT]; stand(s, b, last.flag); assert.match(s.command(b.id, { t: 'hold_take', id: last.id }).why, /at most/);
});
test('a place pays a little to its owner who visits, up to a limit; chest and bed are the owner\'s; all is saved', () => {
  const { s, a, b } = world(), h = ALL.find(q => q.id === 'mill'); s.sys.holds.give(h, a); const bag = s.sys.craft.bagOf(a); const berries = () => bag.s.reduce((n, v) => n + (v?.[0] === 'berries' ? v[1] : 0), 0);
  for (let i = 0; i < 30 * 130; i++) s.step(); const n = s.sys.holds.stock(h.id); assert.ok(n >= 2 && n <= 24, `${n}`); assert.equal(berries(), 0); stand(s, a, h.flag); for (let i = 0; i < 30; i++) s.step(); assert.equal(berries(), n); assert.equal(s.sys.holds.stock(h.id), 0);
  stand(s, a, h.chest); assert.ok(s.command(a.id, { t: 'hold_chest', id: h.id }).ok); assert.ok(s.command(a.id, { t: 'c_quick', a: ['b', 0] }).ok); assert.ok(s.sys.craft.boxes.get(`hold:${h.id}`).s.some(v => v?.[0] === 'berries'));
  stand(s, b, h.chest); assert.equal(s.command(b.id, { t: 'hold_chest', id: h.id }).ok, false); assert.equal(s.command(b.id, { t: 'hold_bed', id: h.id }).ok, false);
  stand(s, a, h.bed); assert.ok(s.command(a.id, { t: 'hold_bed', id: h.id }).ok); assert.equal(a.holdBed, h.id);
  const q = new Sim(JSON.parse(JSON.stringify(s.save())), { cars: false, wild: false }); assert.equal(q.sys.holds.owner(h.id), a.id); assert.equal(q.get(a.id).holdBed, h.id); assert.ok(q.sys.craft.boxes.get(`hold:${h.id}`).s.some(Boolean));
});
test('walking does not claim the land of a place that nobody has taken', () => {
  const { s, a } = world(), h = ALL.find(q => q.id === 'mill'); stand(s, a, [h.x + h.r - 2, h.z]); for (let i = 0; i < 90; i++) { s.input(a.id, { a: -Math.PI / 2, m: 1 }); s.step(); } assert.ok(placeAt(a.x, a.z)); assert.equal(s.land.get(a.x, a.z), 0);
});
test('every place has its model: unpacks, three detail levels within their budget, together below 7 MB', async () => {
  const { unpack } = await import('../src/render/unpack.js'), fs = await import('fs'), dir = new URL('../assets/holds/', import.meta.url), was = globalThis.fetch; globalThis.fetch = async u => new Response(fs.readFileSync(new URL(u)));
  try {
    let sum = 0; for (const f of fs.readdirSync(dir)) sum += fs.statSync(new URL(f, dir)).size; assert.ok(sum < 7 * 1048576, `${sum}`);
    for (const q of HOLDS) { const P = await unpack(new URL(`${q.id}.bin`, dir).href), tri = l => Object.values(P).reduce((s, m) => s + m.range[Math.min(l, m.range.length - 1)][1] / 3, 0); assert.ok(P.solid && P.glass && P.cloth, q.id); assert.ok(tri(0) <= 90000 && tri(1) <= 15000, `${q.id} ${tri(0)} ${tri(1)}`); if (['cabin', 'lodge', 'mill'].includes(q.id)) assert.ok(tri(0) <= 12000 && tri(1) <= 3000, `${q.id} ${tri(0)} ${tri(1)}`); assert.ok(P.solid.ball.every(Number.isFinite)); const n = P.solid.at.position.a.length / P.solid.at.position.w; assert.ok(P.solid.index.every(i => i < n)); }
  } finally { globalThis.fetch = was; }
});
test('whoever sleeps in a taken place lies along its bed, the head on the pillow at the back wall', () => {
  const { s, a } = world(), h = ALL.find(q => q.id === 'cabin') || ALL[0], F = s.sys.survive; s.sys.holds.give(h, a); stand(s, a, h.bed); F.night = () => true; assert.ok(s.command(a.id, { t: 'hold_bed', id: h.id }).sleep);
  assert.ok(Math.abs(Math.sin(a.dir) + Math.sin(h.yaw)) < 1e-9 && Math.abs(Math.cos(a.dir) + Math.cos(h.yaw)) < 1e-9);
});
