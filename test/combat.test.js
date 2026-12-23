// Fighting, weapons and knock-outs. Every rule once, on the simulation and online.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP, cleanLook, heroLook } from '../src/core/sim.js';
import { Host } from '../src/core/host.js';
import { Room } from '../src/core/room.js';
import { Remote } from '../src/app/remote.js';
import { PEOPLE } from '../src/core/people.js';
import { WEAPONS, KO, SAFE, KICK } from '../src/core/combat/data.js';
import { free, sees } from '../src/core/combat/space.js';
const run = (s, sec, f) => { const ev = []; for (let i = 0; i < Math.round(sec / STEP); i++) { f?.(i); s.step(); ev.push(...s.drain()); } return ev; };
const put = (s, r, x, z, dir = 0) => Object.assign(r, { x, z, y: s.floorAt(x, z), px: x, pz: z, py: s.floorAt(x, z), dir, pdir: dir, speed: 0, air: false, vy: 0, want: { a: dir, m: 0, s: false } });
/** Two people on open ground, `d` metres apart along +z. */
function pair(d = 1.2) { const s = new Sim(null, { cars: false, wild: false }), a = s.add({ x: 10, z: 24 }), b = s.add({ x: 60, z: -30 });  const o = open(s, d); put(s, a, o.x, o.z); put(s, b, o.x, o.z + d); s.step(); s.drain(); return { s, a, b, c: s.sys.combat, A: s.sys.combat.of(a), B: s.sys.combat.of(b), o }; }
function open(s, d) { for (let i = 0; i < 4000; i++) { const x = -60 + (i % 60) * 3, z = 20 + Math.floor(i / 60) * 3; if (Math.hypot(x - 10, z - 24) < 25 || Math.hypot(x - 60, z + 30) < 25) continue; let ok = s.g.raw(x, z) > 1; for (let k = -2; k <= d + 4 && ok; k += .5) ok = s.clearance(x, z + k) > 1.2 && Math.abs(s.g.raw(x, z + k) - s.g.raw(x, z)) < .35; if (ok && sees(s, { x, z, y: s.g.at(x, z) }, { x, z: z + d, y: s.g.at(x, z + d) })) return { x, z }; } throw new Error('no open ground'); }
const cmd = (s, r, t, o = {}) => s.command(r.id, { t, ...o });

test('fists: a blow needs reach, direction and time; the third of a series is a kick', () => {
  const { s, a, b, B } = pair(); assert.ok(cmd(s, a, 'attack', { a: 0 }).ok); assert.equal(cmd(s, a, 'attack', { a: 0 }).why, 'Busy'); assert.equal(B.hp, 100, 'the blow lands later'); const e = run(s, .3); assert.equal(B.hp, 100 - WEAPONS.fists.dmg); const h = e.find(q => q.type === 'hurt'); assert.equal(h.id, b.id); assert.equal(h.by, a.id);
  run(s, .25); put(s, b, a.x, a.z + 1.2); cmd(s, a, 'attack', { a: 0 }); run(s, .5); put(s, b, a.x, a.z + 1.2); const was = B.hp; cmd(s, a, 'attack', { a: 0 }); run(s, .5); assert.equal(Math.round(was - B.hp), KICK.dmg);
  put(s, b, a.x, a.z + 3); const x = B.hp; run(s, .6); cmd(s, a, 'attack', { a: 0 }); run(s, .5); assert.ok(B.hp >= x, 'too far'); put(s, b, a.x, a.z + 1.2); const y = B.hp; run(s, .6); cmd(s, a, 'attack', { a: Math.PI }); run(s, .5); assert.ok(B.hp >= y, 'wrong way');
});
test('nobody hits or shoots through a wall', () => {
  const { s, a, b, B, o } = pair(1.3); s.builds.set('w', { id: 'w', kind: 'wall', owner: b.id, pts: [[o.x - 3, o.z + .65], [o.x + 3, o.z + .65]], closed: false, levels: 1, tone: .5, hp: 400, max: 400 }); s.index(s.builds.get('w')); assert.ok(free(s, a.x, a.y + 1.4, a.z, 0, 0, 1, 5) < 1); assert.equal(sees(s, a, b), false);
  cmd(s, a, 'attack', { a: 0 }); run(s, .6); assert.equal(B.hp, 100); cmd(s, a, 'weapon', { w: 'pistol' }); run(s, .4); cmd(s, a, 'attack', { a: 0, p: 0, id: b.id }); run(s, .2); assert.equal(B.hp, 100);
});
test('the pistol: ammo, rate, reload, range and help with aiming', () => {
  const { s, a, b, A, B } = pair(12); assert.ok(cmd(s, a, 'weapon', { w: 'pistol' }).ok); run(s, .4); const m = A.guns.pistol[0]; assert.ok(cmd(s, a, 'aim', { f: 0 }).ok); assert.ok(cmd(s, a, 'attack', { a: .03, p: 0 }).ok); assert.equal(cmd(s, a, 'attack', { a: 0 }).why, 'Busy'); const e = run(s, .1); assert.equal(A.guns.pistol[0], m - 1); assert.ok(e.some(q => q.type === 'shot' && q.h === 2)); assert.ok(B.hp < 100);
  let shots = 0; run(s, 1, () => { B.hp = 100; if (cmd(s, a, 'attack', { a: 0 }).ok) shots++; }); assert.ok(shots <= 4 && shots >= 3, `${shots} shots in a second`); B.hp = 100; put(s, b, a.x, a.z + 12);
  assert.ok(cmd(s, a, 'reload').ok); assert.equal(cmd(s, a, 'attack', { a: 0 }).why, 'Reloading'); const all = A.guns.pistol[0] + A.guns.pistol[1]; run(s, WEAPONS.pistol.load + .1); assert.equal(A.guns.pistol[0], 12); assert.equal(A.guns.pistol[0] + A.guns.pistol[1], all, 'no ammo appears or disappears');
  A.guns.pistol = [0, 0]; assert.equal(cmd(s, a, 'attack', { a: 0 }).why, 'No ammo left'); A.guns.pistol = [1, 5]; cmd(s, a, 'attack', { a: 2.5, id: b.id }); run(s, .1); assert.equal(B.hp, 100, 'naming a target does not turn the shot round'); assert.ok(A.load, 'an empty gun reloads by itself');
});
test('hostile fighting orders change nothing', () => {
  const { s, a, A, B } = pair(); for (const q of [{ t: 'weapon', w: 'rifle' }, { t: 'weapon', w: '__proto__' }, { t: 'weapon', w: {} }, { t: 'c_craft', r: 'rifle' }]) assert.equal(s.command(a.id, q).ok, false, JSON.stringify(q)); s.command(a.id, { t: 'aim', f: 'x' }); s.command(a.id, { t: 'roll', a: NaN }); run(s, 1); cmd(s, a, 'attack', { a: Infinity, p: 1e9, id: {} }); run(s, 1); for (const v of [a.x, a.z, a.dir, A.hp, B.hp]) assert.ok(Number.isFinite(v));
});
test('knocked out: a few seconds down, then home with full health and protection, and the land stays', () => {
  const { s, a, b, B } = pair(); const area = s.land.areaOf(b.id); B.hp = 5; cmd(s, a, 'attack', { a: 0 }); const e = run(s, .5); assert.ok(e.some(q => q.type === 'down' && q.id === b.id)); assert.ok(b.ko); const x = b.x; s.input(b.id, { a: 0, m: 1, s: true }); run(s, 1); assert.ok(Math.abs(b.x - x) < .2, 'cannot walk'); assert.equal(cmd(s, b, 'jump').ok, false); assert.ok(cmd(s, b, 'say', { text: 'ouch' }).ok);
  s.input(b.id, { a: 0, m: 0 }); const q = run(s, KO); assert.ok(q.some(v => v.type === 'back' && v.id === b.id)); assert.equal(b.ko, 0); assert.equal(B.hp, 100); assert.ok(Math.hypot(b.x - b.home.x, b.z - b.home.z) < 15); assert.equal(s.land.areaOf(b.id), area);
  put(s, a, b.x, b.z - 1.2); for (let i = 0; i < 4; i++) { cmd(s, a, 'attack', { a: 0 }); run(s, .8); } assert.equal(B.hp, 100, 'protected at home'); run(s, SAFE); put(s, a, b.x, b.z - 1.2); cmd(s, a, 'attack', { a: 0 }); run(s, .5); assert.ok(B.hp < 100, 'protection ends');
});
test('attacking or leaving home ends the protection; friends and people who are away cannot be hurt', () => {
  const { s, a, b, A, B, c } = pair(); put(s, b, b.home.x, b.home.z); B.safe = s.time + 20; cmd(s, b, 'attack', { a: 0 }); assert.equal(B.safe, 0); B.safe = s.time + 20; put(s, b, a.x, a.z + 1.2); run(s, .1); assert.equal(B.safe, 0, 'left home'); run(s, 1); put(s, b, a.x, a.z + 1.2); B.hp = 100;
  b.allow = [a.id]; cmd(s, a, 'attack', { a: 0 }); run(s, .5); assert.equal(B.hp, 100, 'friend'); b.allow = []; s.setOnline(b.id, false); run(s, .3); cmd(s, a, 'attack', { a: 0 }); run(s, .5); assert.equal(B.hp, 100, 'offline'); assert.equal(c.fight.hurt(b, 500, a), false); assert.ok(A.hp === 100);
});
test('health comes back after a quiet while', () => { const { s, B } = pair(8); B.hp = 40; B.hurt = s.time; run(s, 5); assert.equal(B.hp, 40); run(s, 12); assert.equal(B.hp, 100); });
test('a dive moves fast, dodges a blow and cannot be repeated at once', () => { const { s, a, b, B } = pair(); const x = b.x; cmd(s, a, 'attack', { a: 0 }); assert.ok(cmd(s, b, 'roll', { a: 1.57 }).ok); assert.equal(cmd(s, b, 'roll', { a: 0 }).ok, false); run(s, .7); assert.equal(B.hp, 100); assert.ok(b.x - x > 2.2 && b.x - x < 4.5, `${b.x - x} m`); assert.equal(b.roll, null); });
test('while aiming the body faces the target and the feet go anywhere', () => { const { s, a } = pair(20); cmd(s, a, 'weapon', { w: 'pistol' }); run(s, .3); const x = a.x; run(s, 1.5, () => { cmd(s, a, 'aim', { f: 0 }); s.input(a.id, { a: 1.57, m: 1 }); }); assert.ok(Math.abs(a.dir) < .1, `faces ${a.dir}`); assert.ok(a.x - x > 1.5, `moved ${a.x - x}`); cmd(s, a, 'aim', { f: null }); run(s, 1, () => s.input(a.id, { a: 1.57, m: 1 })); assert.ok(Math.abs(a.dir - 1.57) < .1); });
test('picking a tool puts the weapon away', () => { const { s, a, A } = pair(9); cmd(s, a, 'weapon', { w: 'bat' }); run(s, .3); assert.equal(A.w, 'bat'); assert.ok(cmd(s, a, 'tool', { tool: 'axe' }).ok); run(s, .1); assert.equal(A.w, null); });

test('bots fight back when they are hit, and leave people alone who do nothing', () => {
  const h = new Host({ bots: 1, cars: false }), j = h.join('a', { name: 'A' }), s = h.sim, a = s.get(j.id), b = s.list.find(r => r.bot), c = s.sys.combat; const o = open(s, 3); put(s, a, o.x, o.z); put(s, b, o.x, o.z + 1.2); run(s, 6); assert.equal(c.of(a).hp, 100);
  put(s, a, o.x, o.z); put(s, b, o.x, o.z + 1.2); cmd(s, a, 'attack', { a: 0 }); const e = run(s, 7, () => { c.of(b).hp = 90; }); assert.ok(e.some(q => q.type === 'hurt' && q.id === a.id && q.by === b.id), 'hits back'); s.setOnline(a.id, false); run(s, 2); assert.notEqual(b.bot.goal?.type, 'fight', 'stops when nobody is there');
});

test('rounds and the rifle are made from the bag, not bought', () => {
  const { s, a, A } = pair(9), b = s.sys.craft.bagOf(a); assert.equal(cmd(s, a, 'c_craft', { r: 'ammo_rifle', n: 1 }).why, 'Make a rifle first'); assert.equal(cmd(s, a, 'c_craft', { r: 'rifle', n: 1 }).why, 'You are missing materials'); b.s[9] = ['iron', 9]; b.s[10] = ['planks', 4]; b.s[11] = ['stick', 4]; b.s[12] = ['coal', 9];
  assert.ok(cmd(s, a, 'c_craft', { r: 'rifle', n: 1 }).ok); assert.deepEqual(A.guns.rifle, [30, 0]); assert.equal(b.s[9][1], 4); assert.equal(cmd(s, a, 'c_craft', { r: 'rifle', n: 1 }).why, 'You already have this'); assert.ok(cmd(s, a, 'c_craft', { r: 'ammo_rifle', n: 2 }).ok); assert.deepEqual(A.guns.rifle, [30, 60]); const n = A.guns.pistol[1]; assert.ok(cmd(s, a, 'c_craft', { r: 'ammo_pistol', n: 1 }).ok); assert.equal(A.guns.pistol[1], n + 24);
});
test('nobody lives in the world but players: no walkers, police, traffic, money or missions', () => { const s = new Sim(), r = s.add({ x: 10, z: 24 }); run(s, 20); assert.equal(s.players.size, 1); assert.ok([...s.cars.values()].every(c => !c.driver)); for (const t of ['buy', 'job', 'quit']) assert.equal(s.command(r.id, { t }).ok, false); assert.deepEqual(Object.keys(s.save().sys), ['combat', 'craft', 'survive', 'holds']); });

test('weapons are saved, broken saves are cleaned, old saves load', () => {
  const s = new Sim(null, { cars: false, wild: false }), r = s.add({ x: 10, z: 24 }), p = s.sys.combat.of(r); p.guns.rifle = [7, 80]; const w = JSON.parse(JSON.stringify(s.save())), q = new Sim(w, { cars: false, wild: false }), o = q.sys.combat.of(q.get(r.id)); assert.deepEqual(o.guns.rifle, [7, 80]);
  delete w.sys.combat; /* the name in saves of 0.7 */ w.sys.city = { men: [[r.id, { money: 1e99, guns: { rifle: [999, 'x'], tank: 1, pistol: 'x' }, last: 'tank' }], null, [77, {}]] }; const b = new Sim(w, { cars: false, wild: false }).sys.combat.men.get(r.id); assert.deepEqual(b.guns.rifle, [30, 0]); assert.equal(b.guns.tank, undefined); assert.equal(b.last, 'fists'); delete w.sys; const n = new Sim(w, { cars: false, wild: false }); run(n, .2); assert.deepEqual(n.sys.combat.of(n.get(r.id)).guns.pistol, [12, 24]);
});
test('players are one of two people; anyone else becomes the closer one, bots keep their looks', () => { for (let i = 0; i < PEOPLE.length; i++) { const k = heroLook({ person: i }).person; assert.ok(k === 19 || k === 20); assert.equal(PEOPLE[k].sex, PEOPLE[cleanLook({ person: i }).person].sex); } const h = new Host({ bots: 3, cars: false }), j = h.join('a', { name: 'A', look: { person: 22 } }); assert.equal(h.sim.get(j.id).look.person, 20); assert.ok(h.sim.list.filter(r => r.bot).every(r => r.look.person > 20)); const w = h.save(); w.world.players.find(p => p.id === j.id).look = { person: 27 }; assert.equal(new Host({ save: w, bots: 3, cars: false }).sim.get(j.id).look.person, 19); });

// ---- online: the server's Room and phones joined by delayed in-memory sockets
function world({ bots = 0, lag = 3 } = {}) {
  let n = 0, id = 0; const W = { tick: 0, line: [], socks: new Map(), bytes: 0, phones: [] }, later = f => W.line.push([W.tick + lag, f]); W.room = new Room({ bots, token: () => 'tok' + ++n, send: (s, t) => { W.bytes += t.length; const k = W.socks.get(s); later(() => k?.readyState === 1 && k.onmessage({ data: t })); }, close: (s, why) => { const k = W.socks.get(s); W.socks.delete(s); later(() => k?.onclose?.({ reason: why })); } });
  globalThis.location = { origin: 'http://test' }; globalThis.WebSocket = class { constructor() { this.readyState = 0; this.id = 's' + ++id; W.socks.set(this.id, this); later(() => { this.readyState = 1; this.onopen(); }); } send(t) { later(() => { if (W.socks.get(this.id) !== this) return; const m = JSON.parse(t); if (m.t === 'open') W.room.open(this.id, m); else W.room.message(this.id, m); }); } close() { this.readyState = 3; W.socks.delete(this.id); W.room.leave(this.id); } };
  W.run = (sec, f) => { for (let i = 0; i < Math.round(sec / STEP); i++) { f?.(i); for (const p of W.phones) if (p.sim) p.step(); W.tick++; const now = W.line.filter(l => l[0] <= W.tick); W.line = W.line.filter(l => l[0] > W.tick); for (const l of now) l[1](); W.room.step(); for (const p of W.phones) (p.ev ||= []).push(...(p.sim?.drain() || [])); } };
  W.phone = async name => { const m = new Map(), p = new Remote('123456', { get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v) }), s = p.start(); W.phones.push(p); W.run(.5); await s; const j = p.join('local', { name, color: 2, look: { person: 19 } }); W.run(.5); await j; return p; }; return W;
}
const S = (W, p) => W.room.sim.get(p.id);
test('online: shots answer at once, the server decides the hit, everyone sees the knock-out', async t => {
  const W = world(), a = await W.phone('Asha'), b = await W.phone('Ben'); t.after(() => { a.leave(); b.leave(); }); const s = W.room.sim, c = s.sys.combat, o = open(s, 9); put(s, S(W, a), o.x, o.z); put(s, S(W, b), o.x, o.z + 9); W.run(1);
  assert.ok(a.message('local', { t: 'weapon', w: 'pistol' }).ok); assert.equal(a.sim.sys.combat.of(a.sim.get(a.id)).w, 'pistol'); W.run(.6); assert.equal(c.of(S(W, a)).w, 'pistol'); a.ev = []; assert.ok(a.message('local', { t: 'attack', a: 0, p: 0, id: b.id }).ok); assert.ok(a.sim.events.some(e => e.type === 'shot'), 'the flash does not wait for the network'); assert.equal(a.sim.sys.combat.of(a.sim.get(b.id)).hp, 100); W.run(.5); assert.equal(a.ev.filter(e => e.type === 'shot').length, 1, 'own shot is not played twice'); assert.ok(a.ev.some(e => e.type === 'hurt' && e.id === b.id)); assert.ok(b.sim.sys.combat.of(b.sim.get(b.id)).hp < 100); assert.equal(a.sim.sys.combat.of(a.sim.get(a.id)).guns.pistol[0], c.of(S(W, a)).guns.pistol[0]);
  c.of(S(W, b)).hp = 4; W.run(.4); a.message('local', { t: 'attack', a: 0, p: 0, id: b.id }); W.run(.7); assert.ok(S(W, b).ko); assert.ok(b.sim.get(b.id).ko && a.sim.get(b.id).ko); assert.equal(b.message('local', { t: 'jump' }).ok, false); W.run(KO + 1); assert.ok(!b.sim.get(b.id).ko); const h = S(W, b); assert.ok(Math.hypot(b.sim.get(b.id).x - h.x, b.sim.get(b.id).z - h.z) < .5, 'both agree where home is');
});
test('online: with everything going on a phone still gets less than 12 KB a second', async t => { const W = world({ bots: 5 }), a = await W.phone('Asha'); t.after(() => a.leave()); W.run(5); W.bytes = 0; W.run(40, i => a.message('local', { t: 'input', a: Math.floor(i / 90), m: 1, s: false })); const kb = W.bytes / 1024 / 40; console.log(`# ${kb.toFixed(1)} KB a second`); assert.ok(kb < 12, `${kb.toFixed(1)} KB`); });
