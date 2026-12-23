// What an older save or an older phone brings along must keep working.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
import { PEOPLE, CAST, personOf } from '../src/core/people.js'; import { layoutOf } from '../src/app/settings.js';
import { Sim } from '../src/core/sim.js'; import { TERRACE, height } from '../src/core/world.js';
test('every old character number leads to a person that exists, with both model files and a picture', () => {
  for (let i = -3; i < 60; i++) assert.ok(PEOPLE[personOf(i)].file, `number ${i}`); assert.ok(PEOPLE[personOf(undefined)].file); assert.ok(CAST.length >= 10);
  for (const i of CAST) for (const f of [`${PEOPLE[i].file}.glb`, `${PEOPLE[i].file}_s.glb`, `${PEOPLE[i].file}.webp`]) assert.ok(fs.existsSync(new URL(`../assets/people/${f}`, import.meta.url)), f);
});
test('button places from older versions are kept, broken ones are dropped', () => {
  const l = layoutOf({ jump: [.5, .25] }); assert.ok(l.tall && l.wide); for (const k of ['tall', 'wide']) if (l[k].jump) { assert.equal(l[k].jump.x, .5); assert.equal(l[k].jump.y, .25); } assert.ok(l.tall.jump || l.wide.jump);
  for (const bad of [null, undefined, 5, 'x', [], { tall: 3 }, { tall: { jump: { x: NaN, y: 'a' } } }]) { const o = layoutOf(bad); assert.ok(o.tall && o.wide); assert.ok(!JSON.stringify(o).includes('null')); }
});
test('the offline file list matches the files', () => execFileSync(process.execPath, ['tools/files.mjs', '--check'], { cwd: new URL('..', import.meta.url) }));
test('Sky Terrace: free to claim, the ramp can be walked up, the parapet holds', () => {
  const s = new Sim(), T = TERRACE; assert.ok(s.spot(T.x + 16, T.z - 21)); const r = s.add({ x: T.x, z: T.foot + 2 }); assert.ok(r.y < 9);
  const go = (yaw, sec) => { for (let i = 0; i < sec * 30; i++) { s.input(r.id, { a: yaw, m: 1, s: true }); s.step(); } };
  go(0, 30); assert.ok(r.y > 23.5, `reached ${r.y}`); go(1.57, 25); assert.ok(Math.hypot(r.x - T.x, r.z - T.z) < T.rim + .1 && r.y > 23.5, 'fell over the parapet');
});
test('a save from before the hill was there puts the player on top of the ground', () => { const a = new Sim(), r = a.add({ x: -160, z: 90 }), o = JSON.parse(JSON.stringify(a.save())); o.players[0].y = 5; const b = new Sim(o), q = b.get(r.id); for (let i = 0; i < 30; i++) b.step(); assert.ok(Math.abs(q.y - height(q.x, q.z)) < .3, `${q.y}`); });

test('the file list of the offline copy is whole and up to date', async () => {
  const { execFileSync } = await import('node:child_process'); assert.match(execFileSync('node', [new URL('../tools/files.mjs', import.meta.url).pathname, '--check'], { encoding: 'utf8' }), /up to date/);
});
