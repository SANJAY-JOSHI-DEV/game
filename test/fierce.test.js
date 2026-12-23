import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { SPECIES } from '../src/core/wild.js';
import { PLACES } from '../src/core/world.js';
const run = (s, t, f) => { for (let i = 0; i < Math.round(t / STEP); i++) { if (f?.(i)) return true; s.step(); } return false; };
const put = (s, r, x, z) => { Object.assign(r, { x, z, px: x, pz: z, speed: 0, air: false, vy: 0 }); r.y = r.py = s.floorAt(x, z); s.input(r.id, { a: 0, m: 0 }); };
/** A flat open field with one animal of the kind and a person `d` metres north of it. */
let field = null;
const scene = (k, d) => {
  const s = new Sim(null, { cars: false }), r = s.add({ name: 'A' }); field ||= (() => { for (let x = -500; x < 500; x += 17) for (let z = -500; z < 500; z += 17) { const y = s.g.at(x, z); let ok = y > 1.5; for (let a = 0; ok && a < 6.2; a += .5) for (const R of [6, 14, 24, 34, 44]) if (Math.abs(s.g.at(x + Math.cos(a) * R, z + Math.sin(a) * R) - y) > 2 || s.clearance(x + Math.cos(a) * R, z + Math.sin(a) * R) < .6) ok = false; if (ok) return [x, z]; } throw new Error('no field'); })();
  const h = s.wild.herds.find(h => h.k === k), c = h.l[0], [x, z] = field; h.l.length = 1; for (const o of s.wild.herds) if (o !== h) o.l = []; Object.assign(h, { x, z, tx: x, tz: z, t: 1e9 }); Object.assign(c, { x, z, px: x, pz: z, hx: 0, hz: 0, dir: 0, mode: 'graze', t: 60, y: 0 }); s.wild.ground(c); put(s, r, x, z + d); const p = s.sys.combat.of(r); p.safe = 0; s.drain(); return { s, r, c, p, h };
};
test('boars are common in the woods, bears are few, alone and far from the villages', () => {
  const s = new Sim(null, { cars: false }), of = k => s.wild.herds.filter(h => h.k === k), bears = of('bear'); assert.ok(of('boar').length >= 8, `${of('boar').length} groups of boars`); assert.ok(bears.length >= 2 && bears.length <= 8, `${bears.length} bears`);
  for (const h of bears) { assert.equal(h.l.length, 1); for (const p of PLACES) assert.ok(Math.hypot(p.x - h.x, p.z - h.z) - p.r > 120); } for (const b of bears) for (const q of bears) if (b !== q) assert.ok(Math.hypot(b.x - q.x, b.z - q.z) > 250);
});
test('a boar runs from a person, but charges the one who hurt it, hits, and gives up in the end', () => {
  const a = scene('boar', 6); run(a.s, 1.5); assert.equal(a.c.mode, 'flee'); assert.equal(a.p.hp, 100);
  const { s, r, c, p } = scene('boar', 14); assert.equal(s.wild.hurt(c, 20, r), false); assert.equal(c.mode, 'charge'); assert.ok(run(s, 6, () => p.hp < 100), 'it gets there'); assert.equal(Math.round(p.hp), 100 - SPECIES.boar.bite); const e = s.drain().filter(e => e.type === 'hurt'); assert.equal(e.length, 1); assert.equal(e[0].w, 'boar');
  const n = p.hp; run(s, SPECIES.boar.rest * .7); assert.equal(p.hp, n, 'not twice in a moment'); run(s, 14, () => { p.hp = 100; }); assert.notEqual(c.mode, 'charge');
  const w = scene('boar', 14); w.s.wild.hurt(w.c, 65, w.r); assert.equal(w.c.mode, 'flee', 'nearly done for, it runs'); assert.ok(w.s.wild.hurt(w.c, 20, w.r)); assert.deepEqual(w.c.loot, [SPECIES.boar.meat, SPECIES.boar.hide]);
});
test('a bear warns before it comes; whoever backs away in time is left alone', () => {
  const { s, r, c, p } = scene('bear', 30); run(s, 5); assert.ok(!['warn', 'charge'].includes(c.mode), 'at 30 m it does not care'); put(s, r, c.x, c.z + 18); run(s, 2); assert.equal(c.mode, 'warn'); assert.ok(s.drain().some(e => e.type === 'warned' && e.id === r.id)); assert.ok(Math.abs(Math.sin(c.dir - Math.atan2(r.x - c.x, r.z - c.z))) < .3, 'it faces the person'); put(s, r, c.x, c.z + 30); run(s, 8); assert.notEqual(c.mode, 'charge'); assert.notEqual(c.mode, 'warn'); assert.equal(p.hp, 100);
});
test('staying close to a bear is dangerous, and leaving its place ends the chase', () => {
  const { s, r, c, p, h } = scene('bear', 12); run(s, 3); assert.equal(c.mode, 'warn'); assert.equal(p.hp, 100); assert.ok(run(s, 9, () => p.hp < 100)); assert.equal(Math.round(p.hp), 100 - SPECIES.bear.bite); assert.equal(c.mode, 'charge');
  put(s, r, h.x, h.z + SPECIES.bear.den * 1.6); run(s, 1); assert.equal(c.mode, 'walk'); p.hp = 100; run(s, 3); assert.equal(p.hp, 100);
});
test('nobody is attacked in a car, knocked out or just back on their feet, and the horn does not move a bear', () => {
  const { s, r, c, p } = scene('bear', 10); p.safe = s.time + 20; run(s, 8); assert.equal(c.mode === 'charge', false); p.safe = 0; r.car = 'x'; assert.equal(s.wild.prey(c, r), false); r.car = null; r.ko = 5; assert.equal(s.wild.prey(c, r), false); r.ko = 0; s.wild.scare(r.x, r.z, 45); assert.notEqual(c.mode, 'flee');
});
