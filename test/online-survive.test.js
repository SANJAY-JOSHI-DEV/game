// What a second phone sees of the survival rules: holes, taken places, arrows and animals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/core/sim.js';
import { Room } from '../src/core/room.js';
import { Remote } from '../src/app/remote.js';
import { HOLDS, holdAt } from '../src/core/holds.js';
import { SPECIES } from '../src/core/wild.js';

// The same two-phone harness as test/room.test.js.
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

const both = async t => { const W = world(), a = await W.phone('Asha'), b = await W.phone('Ben'); t.after(() => { a.leave(); b.leave(); }); const s = W.room.sim; return { W, a, b, s, r: s.get(a.id), q: s.get(b.id) }; };
const stand = (s, r, x, z) => { const y = s.floorAt(x, z); Object.assign(r, { x, z, y, px: x, pz: z, py: y, speed: 0, vy: 0, air: false }); };

test('both phones see a dug hole and walk on its floor; a phone that joins later sees it too', async t => {
  const { W, a, b, s, r } = await both(t); let x, z;
  // flat free ground for a plot of one's own
  outer: for (x = 60; x < 700; x += 7) for (z = -200; z > -700; z -= 7) if (s.g.raw(x + .5, z + .5) > 3 && Math.abs(s.g.raw(x + 4, z) - s.g.raw(x, z)) < .5 && s.claimable(x, z) && !holdAt(x, z, 20) && s.clearance(x + .5, z + .5) > 3) break outer;
  stand(s, r, x - 1.5, z + .5); s.land.disc(r.id, r.x, r.z, 10, () => true); W.run(1);
  const y = Math.round(s.g.raw(x + .5, z + .5)) - 1; let done = false; for (let i = 0; i < 120 && !done; i++) { const q = a.message('local', { t: 'c_hole', x, y, z, i: 0 }); done = !!q?.done; W.run(.12); } W.run(1);
  assert.ok(s.g.holes.open(x + .5, z + .5), 'the server opened it'); for (const p of [a, b]) assert.ok(p.sim.g.holes.open(x + .5, z + .5));
  assert.equal(b.sim.g.floor(x + .5, z + .5, y + 2), s.g.floor(x + .5, z + .5, y + 2));
  const c = await W.phone('Chitra'); t.after(() => c.leave()); assert.ok(c.sim.g.holes.open(x + .5, z + .5), 'a later phone gets it with the world');
  b.message('local', { t: 'c_hole', x, y: y - 1, z, i: 0 }); W.run(.5); assert.equal(s.g.holes.get(x, z).m, 1, 'a stranger digs nothing here');
});

test('a taken place shows its new owner on every phone and survives for a late one', async t => {
  const { W, a, b, s, r } = await both(t), h = HOLDS.find(q => q.id === 'mill'); stand(s, r, h.flag[0], h.flag[1]); W.run(1);
  for (let i = 0; i < 110 && !s.sys.holds.owner(h.id); i++) { a.message('local', { t: 'hold_take', id: h.id }); W.run(.1); } W.run(1);
  assert.equal(s.sys.holds.owner(h.id), a.id); for (const p of [a, b]) assert.equal(p.sim.sys.holds.owner(h.id), a.id);
  const c = await W.phone('Chitra'); t.after(() => c.leave()); assert.equal(c.sim.sys.holds.owner(h.id), a.id);
});

test('arrows and animals travel: the other phone sees the arrow fly and stop, and the animal fall and go', async t => {
  const { W, a, b, s, r, q } = await both(t); const c = [...s.wild.all].find(v => v.k === 'cow'); stand(s, r, c.x, c.z - 7); stand(s, q, c.x + 3, c.z - 7); W.run(2);
  const p = s.sys.combat.of(r); p.safe = 0; p.guns.bow = [1, 8]; W.run(1); assert.ok(a.message('local', { t: 'weapon', w: 'bow' }).ok); W.run(1); c.hp = 5; a.ev = []; b.ev = [];
  a.message('local', { t: 'attack', a: Math.atan2(c.x - r.x, c.z - r.z), p: 0, d: 1 }); W.run(1.5);
  for (const v of [a, b]) { assert.ok(v.ev.some(e => e.type === 'arrow'), 'arrow'); assert.ok(v.ev.some(e => e.type === 'arrowhit'), 'stop'); }
  assert.equal(c.mode, 'dead'); assert.equal(b.sim.wild.map.get(c.id).mode, 'dead');
  stand(s, r, c.x, c.z - 1.2); W.run(1); a.message('local', { t: 'forage' }); W.run(1.5); assert.equal(c.mode, 'gone'); assert.equal(b.sim.wild.map.get(c.id).mode, 'gone'); assert.ok(a.sim.sys.craft.bagOf(a.sim.get(a.id)).s.some(v => v?.[0] === 'hide'));
});
