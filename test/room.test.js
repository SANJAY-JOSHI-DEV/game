// Online rooms without a network: the server's Room and the phone's Remote joined by in-memory sockets with a delay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../src/core/room.js';
import { STEP } from '../src/core/sim.js';
import { Remote } from '../src/app/remote.js';
/** `lag` is the one-way delay in steps. */
function world({ bots = 0, lag = 3, save } = {}) {
  let n = 0; const W = { tick: 0, line: [], socks: new Map(), bytes: 0, drop: false, save }; const later = f => W.line.push([W.tick + lag, f]);
  W.boot = () => { W.room = new Room({ save: W.save, bots, token: () => 'tok' + ++n, send: (s, t) => { W.bytes += t.length; const k = W.socks.get(s); later(() => k?.readyState === 1 && k.onmessage({ data: t })); }, close: (s, why) => { const k = W.socks.get(s); W.socks.delete(s); later(() => { if (k && k.readyState !== 3) { k.readyState = 3; k.onclose?.({ reason: why }); } }); } }); }; W.boot();
  globalThis.location = { origin: 'http://test' }; let id = 0;
  globalThis.WebSocket = class { constructor(url) { this.url = url; this.readyState = 0; this.id = 's' + ++id; W.socks.set(this.id, this); later(() => { this.readyState = 1; this.onopen(); }); } send(t) { later(() => { if (W.socks.get(this.id) !== this) return; const m = JSON.parse(t); if (m.t === 'open') W.room.open(this.id, m); else W.room.message(this.id, m); }); } close() { this.readyState = 3; W.cut(this.id); } };
  W.cut = s => { W.socks.delete(s); W.room.leave(s); }; W.phones = [];
  W.run = (sec, f) => { for (let i = 0; i < Math.round(sec / STEP); i++) { f?.(i); for (const p of W.phones) if (p.sim) p.step(); W.tick++; const now = W.line.filter(l => l[0] <= W.tick); W.line = W.line.filter(l => l[0] > W.tick); for (const l of now) l[1](); W.room.step(); for (const p of W.phones) (p.ev ||= []).push(...(p.sim?.drain() || [])); } };
  W.phone = async (name, store = new Map(), spot) => { const p = new Remote('123456', { get: k => store.get(k) ?? null, set: (k, v) => store.set(k, v) }), s = p.start(); p.keep = store; W.phones.push(p); W.run(.5); await s; const j = p.join('local', { name, color: 2, look: { person: 1 }, spot }); W.run(.5); p.joinedAs = await j; return p; }; return W;
}
const steer = (p, a, m = 1) => p.message('local', { t: 'input', a, m, s: false }), S = (W, p) => W.room.sim.get(p.id);
const same = (W, p) => { assert.deepEqual(new Map(p.sim.land.save()), new Map(W.room.sim.land.save()), 'land'); assert.deepEqual([...p.sim.blocks.map.keys()].sort(), [...W.room.sim.blocks.map.keys()].sort(), 'blocks'); assert.deepEqual([...p.sim.builds.keys()].sort(), [...W.room.sim.builds.keys()].sort(), 'buildings'); assert.deepEqual([...p.sim.gone.keys()].sort(), [...W.room.sim.gone.keys()].sort(), 'felled trees'); };
const timers = t => t.after(() => { for (const p of t.phones || []) p.leave(); });

test('two phones see each other, their own walking is immediate and stays with the server', async t => {
  const W = world(), a = await W.phone('Asha'), b = await W.phone('Ben'); t.phones = [a, b]; timers(t); assert.ok(a.joinedAs.ok && b.joinedAs.ok); assert.notEqual(a.id, b.id); const me = a.sim.get(a.id), x0 = me.x, z0 = me.z;
  steer(a, 1); a.step(); a.step(); a.step(); assert.ok(me.speed > 0, 'moves before any answer from the server'); let far = 0; W.run(6, i => { steer(a, 1 + Math.sin(i / 25)); far = Math.max(far, Math.hypot(me.x - S(W, a).x, me.z - S(W, a).z)); }); W.run(1.5, () => steer(a, 1, 0));
  assert.ok(Math.hypot(me.x - x0, me.z - z0) > 8); assert.ok(far < 1.8, `walked ${far.toFixed(2)} m ahead`); assert.ok(Math.hypot(me.x - S(W, a).x, me.z - S(W, a).z) < .06, 'ends in the same place'); const seen = b.sim.get(a.id); assert.ok(Math.hypot(seen.x - S(W, a).x, seen.z - S(W, a).z) < .1, 'the friend sees me there'); assert.equal(seen.name, 'Asha'); same(W, a); same(W, b);
});
test('land, blocks, buildings, digging and talk reach everyone; bags and tokens stay private', async t => {
  const W = world(), a = await W.phone('Asha'), h = W.room.sim.get(a.id).home, b = await W.phone('Ben'); t.phones = [a, b]; timers(t); S(W, a).inv = { wood: 300, stone: 300 }; W.run(.4); assert.equal(a.sim.get(a.id).inv.wood, 300); assert.equal(b.sim.get(a.id).inv.wood, 0, 'others do not see my bag');
  Object.assign(S(W, b), { x: h.x + 2, z: h.z, y: W.room.sim.g.at(h.x + 2, h.z) }); W.run(.6, () => steer(b, 0, 0)); assert.ok(Math.hypot(b.sim.get(b.id).x - h.x - 2, b.sim.get(b.id).z - h.z) < .5, 'a large difference jumps to the server');
  const X = Math.floor(h.x) - 3, Z = Math.floor(h.z), Y = Math.round(W.room.sim.g.raw(X + .5, Z + .5)); assert.ok(a.message('local', { t: 'block', x: X, y: Y, z: Z, b: 'planks' }).ok); W.run(.5); assert.ok(b.sim.blocks.get(X, Y, Z)); a.message('local', { t: 'build', kind: 'fence', pts: [[h.x + 3, h.z - 4], [h.x + 6, h.z - 4]] }); W.run(.5); assert.equal(b.sim.builds.size, 1);
  a.message('local', { t: 'tool', tool: 'spade' }); a.message('local', { t: 'act', mode: 'raise' }); W.run(1.6); const e = [...W.room.sim.g.edits.values()].flatMap(v => [...v]).reduce((p, q) => p + q, 0), f = [...b.sim.g.edits.values()].flatMap(v => [...v]).reduce((p, q) => p + q, 0); assert.ok(e > .3 && Math.abs(e - f) < .05, `dug ${e} / ${f}`);
  b.ev = []; assert.ok(a.message('local', { t: 'say', text: 'Namaste Ben' }).ok); W.run(.5); assert.ok(b.ev.some(q => q.type === 'chat' && q.text === 'Namaste Ben')); same(W, a); same(W, b); const c = new Remote('123456', { get: () => null, set() {} }); let raw = ''; const recv = c.receive.bind(c); c.receive = m => { raw += JSON.stringify(m); recv(m); }; t.phones.push(c); const st = c.start(); W.run(.5); await st; assert.ok(raw.length > 500 && !raw.includes('tok1') && !raw.includes('tok2'), 'no tokens in the world message'); assert.ok(!raw.includes('"wood":3') && !raw.includes('"wood":29'), 'no bags either');
});
test('after a lost connection the phone gets what it missed and the same character', async t => {
  const W = world(), a = await W.phone('Asha'), b = await W.phone('Ben'); t.phones = [a, b]; timers(t); const id = a.id, s = a.ws; W.cut(s.id); s.readyState = 3; s.onclose({ reason: '' }); assert.equal(a.state, 'connecting'); assert.equal(a.message('local', { t: 'jump' }).ok, false); W.run(3, () => steer(b, 2)); assert.equal(b.sim.get(id).online, false, 'the friend sees that I am away');
  clearTimeout(a.timer); a.connect(); W.run(1, () => steer(b, 2, 0)); assert.equal(a.state, 'open'); assert.equal(a.id, id); assert.ok(S(W, a).online); W.run(.6); assert.ok(b.sim.get(id).online); same(W, a);
});
test('a saved room opens again with the same people and land; a restarted one asks phones to load it fresh', async t => {
  const W = world(), a = await W.phone('Asha'); t.phones = [a]; timers(t); W.run(4, () => steer(a, .5)); const area = W.room.sim.land.areaOf(a.id), old = a.epoch; a.leave(); W.run(.3); W.save = JSON.parse(JSON.stringify(W.room.save())); W.phones = []; W.boot(); const b = await W.phone('Asha', a.keep); t.phones.push(b); assert.equal(b.joinedAs.id, a.joinedAs.id); assert.equal(W.room.sim.land.areaOf(b.id), area); assert.notEqual(b.epoch, old);
  let st = null; b.onState = v => { st = v; }; W.save = JSON.parse(JSON.stringify(W.room.save())); W.boot(); const s = b.ws; s.readyState = 3; s.onclose({ reason: '' }); clearTimeout(b.timer); b.connect(); W.run(.5); assert.equal(st, 'reload');
});
test('the room holds eight people, refuses old versions, floods and idle phones', async t => {
  const closed = [], got = [], r = new Room({ bots: 0, send: (s, m) => got.push([s, JSON.parse(m)]), close: (s, why) => closed.push([s, why]) }); r.open('old', { v: 0 }); assert.deepEqual(closed.pop(), ['old', 'old']); for (let i = 0; i < 9; i++) { r.open('p' + i, { v: 1 }); r.message('p' + i, { t: 'join', name: 'P' + i }); } const j = got.filter(g => g[1].t === 'joined'); assert.equal(j.filter(g => g[1].ok).length, 8); assert.equal(j[8][1].why, 'This world is full');
  for (let i = 0; i < 700; i++) r.message('p0', { t: 'say', text: 'x' }); assert.deepEqual(closed.pop(), ['p0', 'flood']); for (const bad of [null, 5, {}, { t: 'join' }, { t: 'input', a: 'x', m: NaN }, { t: 'block', x: {}, y: 1, z: 2 }, { t: '__proto__' }, { t: 'build', kind: 'fence', pts: [[NaN, null]] }]) r.message('p1', bad); for (let i = 0; i < 30 * 620; i++) r.step(); assert.equal(r.people, 0); assert.ok(closed.length >= 8 && closed.every(c => c[1] === 'idle'));
});
test('a room with bots stays small enough for mobile data and the copy stays right', async t => {
  const W = world({ bots: 5 }), a = await W.phone('Asha'); t.phones = [a]; timers(t); W.bytes = 0; W.run(60, i => steer(a, Math.floor(i / 90))); const kb = W.bytes / 1024 / 60; for (const r of W.room.sim.list) if (r.bot) { r.bot.step = () => {}; r.want.m = 0; } W.run(3, () => steer(a, 0, 0)); assert.ok(kb < 12, `${kb.toFixed(1)} KB a second`); same(W, a); console.log(`# ${kb.toFixed(1)} KB a second for one phone`);
});
test('crouching and picking up are seen by the other phone, and the server decides what was picked up', async t => {
  const W = world(), a = await W.phone('Asha'), b = await W.phone('Ben'); t.phones = [a, b]; timers(t); W.run(.5, () => a.message('local', { t: 'input', a: 0, m: 0, s: false, c: true })); W.run(.5); assert.equal(b.sim.get(a.id).low, true); a.message('local', { t: 'input', a: 0, m: 0, s: false, c: false }); W.run(.5); assert.equal(b.sim.get(a.id).low, false);
  const w = W.room.sim; let o = null; const h = S(W, a); for (let i = -4; i < 5 && !o; i++) for (let j = -4; j < 5 && !o; j++) o = w.g.loose(Math.floor(h.x / 64) + i, Math.floor(h.z / 64) + j).find(q => !w.land.get(q.x, q.z) && w.clearance(q.x, q.z) > .5); assert.ok(o);
  for (const p of [a, b]) Object.assign(S(W, p), { x: o.x + (p === a ? .9 : -3), z: o.z, y: w.g.at(o.x + (p === a ? .9 : -3), o.z), speed: 0 }); W.run(.6, () => { for (const p of [a, b]) steer(p, 0, 0); }); const k = o.kind === 'stick' ? 'wood' : 'stone', had = S(W, a).inv[k]; assert.ok(a.message('local', { t: 'pick' }).ok); W.run(2);
  assert.equal(S(W, a).inv[k], had + 2); assert.equal(a.sim.get(a.id).inv[k], had + 2); assert.ok(a.sim.gone.has(o.id) && b.sim.gone.has(o.id));
});
