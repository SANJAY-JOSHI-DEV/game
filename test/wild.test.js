import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { SPECIES, bodyDist } from '../src/core/wild.js';
const herd = (s, k) => s.wild.herds.filter(h => h.k === k && Math.hypot(h.x, h.z) < 700).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
const put = (s, r, x, z) => { Object.assign(r, { x, z, px: x, pz: z, speed: 0, air: false, vy: 0 }); r.y = r.py = s.floorAt(x, z); s.input(r.id, { a: 0, m: 0 }); };
const run = (s, t, f) => { for (let i = 0; i < t / STEP; i++) { f?.(i); s.step(); } };

test('every copy of the world has the same animals in the same places, and only herds near a person are awake', () => {
  const a = new Sim(), b = new Sim(a.save()), ids = s => [...s.wild.all].map(c => [c.id, c.k, c.x.toFixed(3), c.z.toFixed(3)].join()); assert.deepEqual(ids(a), ids(b)); assert.ok(a.wild.map.size > 200); assert.deepEqual([...new Set([...a.wild.all].map(c => c.k))].sort(), Object.keys(SPECIES).sort());
  const r = a.add({ name: 'A' }), h = herd(a, 'stag')[0]; put(a, r, h.x + 60, h.z); a.step(); a.step(); assert.ok(h.awake); assert.ok(a.wild.up.length < a.wild.herds.length / 4);
});
test('herds graze and wander for minutes without entering water, walls or trees', () => {
  const s = new Sim(), r = s.add({ name: 'A' }); for (const k of ['cow', 'stag', 'hare', 'horse']) { const h = herd(s, k)[0], m = {}; put(s, r, h.x + 70, h.z); run(s, 60, () => { for (const c of h.l) { m[c.mode] = (m[c.mode] || 0) + 1; assert.ok(s.g.at(c.x, c.z) > -.05 && s.clearance(c.x, c.z) > -.3 && Math.abs(c.y - s.floorAt(c.x, c.z, c.y + .7)) < .5, `${k} at ${c.x},${c.z}`); assert.ok(Math.hypot(c.x - c.px, c.z - c.pz) / STEP < SPECIES[c.k].run * 1.1 + 2); } }); assert.ok(m.graze > 200 && m.walk > 100, `${k} ${JSON.stringify(m)}`); }
});
test('deer run from a running person, a sneaking one gets much closer, and cows only step aside', () => {
  const near = (k, w) => { const s = new Sim(), r = s.add({ name: 'A' }), h = herd(s, k)[0], a = h.l[0]; let best = 1e9; put(s, r, a.x + 34, a.z); s.step(); run(s, 40, () => { if (a.mode === 'flee') return; best = Math.min(best, Math.hypot(a.x - r.x, a.z - r.z)); s.input(r.id, { a: Math.atan2(a.x - r.x, a.z - r.z), m: 1, ...w }); }); return best; };
  const loud = near('stag', { s: true }), low = near('stag', { c: true }); assert.ok(loud > 22, `runs at ${loud}`); assert.ok(low < 13 && low > 4, `sneaking reaches ${low}`); assert.ok(near('cow', {}) < 3);
});
test('nobody walks through a cow, and a car pushes animals aside instead of running them over', () => {
  const s = new Sim(), r = s.add({ name: 'A' }), h = herd(s, 'cow')[0], a = h.l[0]; put(s, r, a.x - 3, a.z); s.wild.think = () => {}; a.want = 0; a.v = 0; let m = 9; run(s, 3, () => { s.input(r.id, { a: Math.PI / 2, m: .6 }); m = Math.min(m, bodyDist(a, SPECIES.cow, r.x, r.z)); }); assert.ok(m > .1 && m < .5, `gap ${m}`);
  const t = new Sim(), q = t.add({ name: 'B' }), g = herd(t, 'cow').find(h => [-9, -5, -2, 2, 5].every(d => t.clearance(h.l[0].x, h.l[0].z + d) > 1.5)), b = g.l[0], c = t.addCar(b.x, b.z - 9, 0, 0); put(t, q, b.x + 2, b.z - 9); t.step(); assert.ok(t.command(q.id, { t: 'enter' }).ok); c.v = 9; let hit = 9; run(t, 1.6, () => { t.input(q.id, { a: 0, m: 0, th: 1, st: 0 }); hit = Math.min(hit, t.carGap(b.x, b.z, { y: b.y })); }); assert.ok(hit > -.05, `overlap ${hit}`);
});
