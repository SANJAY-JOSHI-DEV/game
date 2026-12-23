// The computer players. `BOT_REPORT=1 node --test test/bots.test.js` prints what each of them did in twenty simulated minutes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Host } from '../src/core/host.js';
import { STEP } from '../src/core/sim.js';
import { isNew } from '../src/core/bots/social.js';
import { DESIGNS } from '../src/core/bots/designs.js';
import { sees } from '../src/core/combat/space.js';
import { hunt } from '../src/core/bots/hunt.js';
import { alive } from '../src/core/wild.js';

const run = (h, sec, f) => { const ev = []; for (let i = 0; i < Math.round(sec / STEP); i++) { f?.(i); h.step(); ev.push(...h.sim.drain()); } return ev; };
const put = (s, r, x, z) => Object.assign(r, { x, z, y: s.floorAt(x, z), px: x, pz: z, py: s.floorAt(x, z), speed: 0, air: false, vy: 0 });
/** Flat open ground with a clear line `d` metres long. */
function open(s, d) { for (let i = 0; i < 4000; i++) { const x = -60 + (i % 60) * 3, z = 20 + Math.floor(i / 60) * 3; let ok = s.g.raw(x, z) > 1; for (let k = -3; k <= d + 3 && ok; k += .5) ok = s.clearance(x, z + k) > 1.2 && Math.abs(s.g.raw(x, z + k) - s.g.raw(x, z)) < .35; if (ok && sees(s, { x, z, y: s.g.at(x, z) }, { x, z: z + d, y: s.g.at(x, z + d) })) return [x, z]; } throw new Error('no open ground'); }
/** Twenty minutes of a world of bots, measured from outside. */
function report({ minutes = 20, bots = 7 } = {}) {
  const h = new Host({ bots }), s = h.sim, list = s.list.filter(r => r.bot), T = new Map(list.map(r => [r.id, { stuck: 0, idle: 0, sec: 0, eaten: 0, fights: 0, last: -99, x: r.x, z: r.z, want: 0, did: -99 }]));
  const command = s.command.bind(s); s.command = (id, c) => { const q = command(id, c), t = T.get(id); if (t && q.ok && c.t !== 'say' && c.t !== 'aim') t.did = s.time; return q; };
  let cpu = 0, worst = 0, over = 0, now = 0; for (const r of list) { const step = r.bot.step.bind(r.bot); r.bot.step = (a, b) => { const c = process.cpuUsage(); step(a, b); const d = process.cpuUsage(c); now += (d.user + d.system) / 1000; }; }
  const N = Math.round(minutes * 60 / STEP);
  for (let i = 0; i < N; i++) {
    now = 0; h.step(); cpu += now; worst = Math.max(worst, now); if (now > 8) over++;
    for (const e of s.drain()) { const t = T.get(e.id); if (!t) continue; if (e.type === 'ate') t.eaten++; if (e.type === 'shot' || e.type === 'swing') { if (s.time - t.last > 20) t.fights++; t.last = s.time; } }
    for (const r of list) if (r.want.m > .3) T.get(r.id).want++;
    if (i % 30 === 29) for (const r of list) { const t = T.get(r.id), moved = Math.hypot(r.x - t.x, r.z - t.z); t.sec++; if (moved < .25 && t.want > 20 && !r.ko) t.stuck++; if (moved < .3 && s.time - t.did > 4 && !(r.busy > 0) && !r.ko && !r.car && !r.sleep && !r.bot.asleep && s.time - t.last > 5) t.idle++; t.x = r.x; t.z = r.z; t.want = 0; }
  }
  const rows = list.map(r => { const t = T.get(r.id); return { name: r.name, kind: r.bot.persona.id, land: s.land.areaOf(r.id), blocks: s.blocks.count.get(r.id) || 0, walls: r.score.built, house: r.bot.house?.done ? r.bot.house.d : '-', eaten: t.eaten, dug: r.score.dug || 0, places: s.sys.holds.mine(r.id).length, food: Math.round(r.food), fights: t.fights, 'stuck s': t.stuck, 'stuck %': +(t.stuck / t.sec * 100).toFixed(1), 'idle %': +(t.idle / t.sec * 100).toFixed(1) }; });
  const mean = k => rows.reduce((a, r) => a + r[k], 0) / rows.length;
  return { h, rows, cpu: { mean: cpu / N, worst, over }, stuck: mean('stuck %'), idle: mean('idle %') };
}

test('twenty minutes: every bot owns a finished house, eats, stays unstuck and costs little', () => {
  const o = report(), s = o.h.sim;
  if (process.env.BOT_REPORT) { console.table(o.rows); console.log(`${o.cpu.mean.toFixed(3)} ms a step, worst ${o.cpu.worst.toFixed(1)} ms, ${o.cpu.over} steps over 8 ms, stuck ${o.stuck.toFixed(1)} %, idle ${o.idle.toFixed(1)} %`); }
  for (const r of o.rows) assert.notEqual(r.house, '-', `${r.name} has no house`);
  assert.ok(new Set(o.rows.map(r => r.house)).size >= 5, 'the houses differ');
  for (const r of s.list) { const h = r.bot.house, D = DESIGNS[h.d](); assert.ok((s.blocks.count.get(r.id) || 0) >= D.cells.length * .8, `${r.name}'s ${D.name} is mostly there`); assert.ok(r.inv.wood >= 0 && r.inv.stone >= 0); assert.ok(r.food > 0, `${r.name} starves`); }
  assert.ok(o.rows.reduce((a, r) => a + r.places, 0) >= 3, 'bots take over ready-made places');
  assert.ok(o.stuck < 3, `stuck ${o.stuck} %`); assert.ok(o.idle < 15, `idle ${o.idle} %`); assert.ok(o.cpu.mean < 1, `${o.cpu.mean} ms a step`);
  // a save keeps the house; after loading nothing is built a second time
  const save = JSON.parse(JSON.stringify(o.h.save())), g = new Host({ save, bots: 7 }); assert.deepEqual(g.sim.list.map(r => r.bot.house?.d), s.list.map(r => r.bot.house.d)); run(g, 30); for (const r of g.sim.list) assert.ok(r.bot.house.done);
});
test('every design of a house stands on something: each block has a neighbour below or beside it when it is set', () => {
  for (const [id, make] of Object.entries(DESIGNS)) {
    const D = make(), set = new Set(); for (const [u, v, up] of [...D.cells].sort((a, b) => a[2] - b[2])) { const near = up === 0 || [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]].some(([a, b, c]) => set.has(`${u + a},${v + b},${up + c}`)); assert.ok(near, `${id}: ${u},${v},${up} hangs in the air`); assert.ok(!set.has(`${u},${v},${up}`), `${id}: twice`); set.add(`${u},${v},${up}`); }
  }
});
test('a bot state from an older version loads', () => {
  const h = new Host({ bots: 3, cars: false }), w = JSON.parse(JSON.stringify(h.save())); for (const p of w.world.players) p.bot = { n: 12, stage: 3, mem: [[99, { trust: 1, peace: true, given: -999 }]] };
  const g = new Host({ save: w, bots: 3, cars: false }); run(g, 20); for (const r of g.sim.list) { assert.ok(r.bot.about(99).peace); assert.ok(r.bot.goal || r.bot.wait > 0); }
});
test('a shot bot fights back, not every bullet finds its mark, and badly hurt it breaks off', () => {
  const h = new Host({ bots: 1, cars: false }), j = h.join('a', { name: 'Asha' }), s = h.sim, a = s.get(j.id), b = s.list.find(r => r.bot), c = s.sys.combat; run(h, 2);
  const [x, z] = open(s, 14); put(s, a, x, z); put(s, b, x, z + 14); b.bot.drop(); s.command(a.id, { t: 'weapon', w: 'pistol' }); run(h, .5); s.command(a.id, { t: 'attack', a: 0, p: 0, id: b.id });
  let shots = 0, hits = 0; const ev = run(h, 14, () => { c.of(a).hp = 100; c.of(b).hp = 90; c.of(a).safe = 0; }); for (const e of ev) { if (e.type === 'shot' && e.id === b.id) shots++; if (e.type === 'hurt' && e.by === b.id) hits++; }
  assert.ok(shots >= 3, `${shots} shots ${b.bot.goal?.type} ${b.bot.say} ${JSON.stringify(c.of(b))} d ${Math.hypot(a.x-b.x,a.z-b.z)} ${ev.filter(e=>e.id===b.id).map(e=>e.type).join()}`); assert.ok(hits >= 1 && hits < shots, `${hits} of ${shots}`); assert.equal(b.bot.goal.type, 'fight');
  c.of(b).hp = 15; run(h, 1); assert.equal(b.bot.goal.type, 'retreat'); const d = Math.hypot(a.x - b.x, a.z - b.z); run(h, 8, () => { c.of(a).hp = 100; }); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > d + 5 || !sees(s, a, b), 'got away');
});
test('a bot with a house hunts, takes meat and hide, cooks, lays a bed and sleeps in it', () => {
  const o = report({ minutes: 20, bots: 7 }), s = o.h.sim; const hunted = s.list.filter(r => r.score.hunted), beds = s.list.filter(r => r.bot.r && r.bed);
  if (process.env.BOT_REPORT) console.log('hunted', s.list.map(r => r.score.hunted || 0).join(), 'beds', beds.map(r => r.name).join(), 'bows', s.list.filter(r => s.sys.combat.of(r).guns.bow).length);
  assert.ok(hunted.length >= 3, `${hunted.length} hunted`); assert.ok(beds.length >= 3, `${beds.length} beds`);
  s.sys.survive.shift += ((23 - s.hour() + 24) % 24) * 120; run(o.h, 240); assert.ok(s.list.some(r => r.sleep), 'somebody sleeps in a bed');
});
test('with a bow in hand a bot stalks an animal, brings it down with arrows and takes what it gives', () => {
  const h = new Host({ bots: 1, cars: false }), s = h.sim, b = s.list[0]; run(h, 2); const p = s.sys.combat.of(b); p.guns = { fists: 1, bat: 1, bow: [1, 30] };
  const c = [...s.wild.all].filter(c => c.k === 'stag' && alive(c)).sort((x, y) => Math.hypot(x.x - b.x, x.z - b.z) - Math.hypot(y.x - b.x, y.z - b.z))[0]; put(s, b, c.x, c.z - 14); b.bot.set('hunt', hunt, 150);
  const ev = run(h, 80, () => { b.food = 20; }); assert.ok(ev.some(e => e.type === 'arrow'), 'arrows fly'); assert.ok((b.score.hunted || 0) >= 1, `${b.bot.say} ${b.bot.goal?.type}`); assert.ok(s.sys.craft.bagOf(b).s.some(q => q && q[0] === 'hide'), 'hide in the bag');
});
test('a newcomer is left alone for ten minutes', () => {
  const h = new Host({ bots: 2, cars: false }), j = h.join('a', { name: 'Asha' }), s = h.sim, a = s.get(j.id), b = s.list.find(r => r.bot); run(h, 2); assert.ok(isNew(b.bot, a)); b.bot.about(a.id).first = s.time - 601; assert.ok(!isNew(b.bot, a));
});
test('at night bots lie down or sit and in the morning they get up', () => {
  const h = new Host({ bots: 4, cars: false }), s = h.sim; run(h, 30); for (const r of s.list) assert.ok(r.bot); s.sys.survive.shift += ((22 - s.hour() + 24) % 24) * 120; run(h, 200); assert.ok(s.list.filter(r => r.bot.asleep).length >= 3, s.list.map(r => r.bot.say + ' ' + r.bot.goal?.type + ' ' + Math.round(Math.hypot(r.x - r.home.x, r.z - r.home.z))).join());
  s.sys.survive.shift += ((7 - s.hour() + 24) % 24) * 120; run(h, 5); assert.equal(s.list.filter(r => r.bot.asleep).length, 0);
});
test('the same world twice gives the same bots', () => { const go = () => { const h = new Host({ bots: 4, token: () => 't' }); run(h, 120); return h.sim.list.map(r => [r.x, r.z, r.bot.n, h.sim.land.areaOf(r.id)]); }; assert.deepEqual(go(), go()); });
