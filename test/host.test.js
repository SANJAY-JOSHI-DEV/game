import test from 'node:test';
import assert from 'node:assert/strict';
import { Host } from '../src/core/host.js';
import { STEP } from '../src/core/sim.js';
const run = (h, sec, f) => { const ev = []; for (let i = 0; i < sec / STEP; i++) { f?.(); h.step(); ev.push(...h.sim.drain()); } return ev; };
let n = 0; const token = () => 'tok' + ++n;
test('two people get separate characters on separate land, and messages only move their own', () => {
  const h = new Host({ bots: 0, token }), a = h.join('s1', { name: 'Asha' }), b = h.join('s2', { name: 'Ben' }); assert.ok(a.ok && b.ok); assert.notEqual(a.id, b.id); const A = h.sim.get(a.id), B = h.sim.get(b.id); assert.ok(Math.hypot(A.x - B.x, A.z - B.z) > 50); const z = B.z; run(h, 3, () => h.message('s1', { t: 'input', a: 1.57, m: 1, id: b.id })); assert.ok(A.x > 3); assert.equal(B.z, z); assert.equal(h.message('nobody', { t: 'input', a: 0, m: 1 }).ok, false); assert.equal(h.join('s1').ok, false);
  const s = h.snapshot('s1', 1e4); assert.equal(s.players.length, 2); assert.ok(s.players.every(p => p.bot === false)); assert.equal(JSON.stringify(s).includes('tok'), false);
});
test('leaving keeps land and buildings; the same token gets the same character back, even after a restart', () => {
  let h = new Host({ bots: 0, token }); const a = h.join('s1', { name: 'Asha' }); run(h, 5, () => h.message('s1', { t: 'input', a: 1, m: 1 })); h.message('s1', { t: 'input', a: 1, m: 0 }); const area = h.sim.land.areaOf(a.id); const r = h.sim.get(a.id); h.message('s1', { t: 'build', kind: 'fence', pts: [[r.home.x + 3, r.home.z - 4], [r.home.x + 6, r.home.z - 4]] }); assert.equal(h.sim.builds.size, 1); h.leave('s1'); run(h, 5); assert.equal(h.sim.land.areaOf(a.id), area); assert.equal(h.snapshot('s1'), null);
  h = new Host({ save: JSON.parse(JSON.stringify(h.save())), bots: 0, token }); const b = h.join('s9', { token: a.token }); assert.equal(b.id, a.id); assert.equal(h.sim.land.areaOf(a.id), area); assert.equal(h.sim.builds.size, 1); assert.notEqual(h.join('s10', { token: 'guess' }).id, a.id); assert.equal(h.join('s11', { token: a.token }).ok, false);
});
test('a full world refuses new people until someone leaves', () => { const h = new Host({ bots: 0, capacity: 2, token }); h.join('a'); h.join('b'); assert.equal(h.join('c').why, 'This world is full'); h.leave('a'); assert.ok(h.join('c').ok); });
test('thirty people can join and nobody starts on top of anyone else', () => { const h = new Host({ bots: 4, capacity: 32, token }); for (let i = 0; i < 30; i++) assert.ok(h.join('s' + i).ok, String(i)); const l = h.sim.list; for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(l[i].home.x - l[j].home.x, l[i].home.z - l[j].home.z) >= 60); });
test('bots claim, gather, build and never leave the rules; numbers stay consistent', () => {
  const h = new Host({ bots: 6, token }), s = h.sim, ev = run(h, 420); for (const r of s.list) { assert.ok(r.bot); assert.ok(s.land.areaOf(r.id) > 700, `${r.name} ${s.land.areaOf(r.id)}`); assert.ok(r.inv.wood >= 0 && r.inv.stone >= 0); } assert.ok(s.list.filter(r => r.score.built > 2).length >= 5); assert.ok(ev.some(e => e.type === 'hit' && e.gain)); const c = new Map(); for (const t of s.land.tiles.values()) for (const v of t) if (v) c.set(v, (c.get(v) || 0) + 1); for (const r of s.list) assert.equal(c.get(r.id), s.land.areaOf(r.id));
  const k = JSON.parse(JSON.stringify(h.save())), g = new Host({ save: k, bots: 6, token }); assert.equal(g.sim.list.length, 6); assert.deepEqual(g.sim.land.save(), s.land.save()); run(g, 5); g.setBots(2); assert.equal(g.sim.list.filter(r => r.online).length, 2); assert.equal(g.sim.list.length, 6);
});
