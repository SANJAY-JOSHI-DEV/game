import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP } from '../src/core/sim.js';
import { BACK, LIE, SPECIES } from '../src/core/wild.js';

const run = (s, sec) => { for (let i = 0; i < Math.round(sec / STEP); i++) s.step(); };
// a flat open field, so that hills never decide a shot
let field = null;
const flat = s => { for (let x = -400; x <= 400; x += 13) for (let z = -400; z <= 400; z += 13) { const y = s.g.at(x, z); let ok = y > 1.5; for (let d = 0; ok && d <= 34; d += 1) ok = Math.abs(s.g.at(x, z + d) - y) < .25 && s.clearance(x, z + d) > 1; if (ok) return [x, z]; } throw new Error('no flat field'); };
const world = () => { const s = new Sim(null, { cars: false }), r = s.add({ x: 10, z: 24 }); field ||= flat(s); [r.x, r.z] = field; r.px = r.x; r.pz = r.z; r.y = r.py = s.g.at(r.x, r.z); s.step(); const p = s.sys.combat.of(r); p.safe = 0; return { s, r, p, bag: s.sys.craft.bagOf(r) }; };
/** Stands one animal still, `d` metres north of the player on the same ground. */
const stage = (s, r, d, kind = 'stag') => { const c = [...s.wild.all].find(a => a.k === kind); c.x = c.px = r.x; c.z = c.pz = r.z + d; c.y = c.py = s.g.at(c.x, c.z); c.dir = Math.PI / 2; c.mode = 'graze'; c.hp = SPECIES[kind].hp; c.h.x = c.x; c.h.z = c.z; c.h.tx = c.x; c.h.tz = c.z; c.h.awake = false; return c; };
const count = (bag, k) => bag.s.reduce((n, v) => n + (v?.[0] === k ? v[1] : 0), 0);

test('a shot animal falls, is taken once for meat and hide, and comes back later out of sight', () => {
  const { s, r, p, bag } = world(), c = stage(s, r, 8); p.guns.pistol = [12, 0]; p.w = 'pistol';
  for (let i = 0; i < 8 && c.mode !== 'dead'; i++) { stage.keep = [c.x, c.z]; assert.ok(s.command(r.id, { t: 'attack', a: Math.atan2(c.x - r.x, c.z - r.z), p: -.05 }).ok); run(s, .3); }
  assert.equal(c.mode, 'dead'); assert.equal(s.command(r.id, { t: 'forage' }).ok, false, 'too far to take');
  r.x = r.px = c.x; r.z = r.pz = c.z - 1.2; r.y = r.py = c.y; assert.ok(s.command(r.id, { t: 'forage' }).ok); assert.equal(count(bag, 'meat_raw'), 3); assert.equal(count(bag, 'hide'), 2); assert.equal(c.mode, 'gone');
  run(s, 1); assert.equal(s.command(r.id, { t: 'forage' }).ok, false, 'only once'); assert.ok(!s.wild.near(c.x, c.z, 5).includes(c));
  c.until = s.time; run(s, 2); assert.equal(c.mode, 'gone', 'not while somebody is near its ground'); r.x = c.h.x + 500; run(s, 2); assert.equal(c.mode, 'graze'); assert.equal(c.hp, SPECIES.stag.hp); assert.ok(BACK > 60 && LIE > 60);
});
test('a blow hurts an animal in reach, and a hurt one runs', () => {
  const { s, r, p } = world(), c = stage(s, r, 1.3, 'cow'); c.dir = 0; c.z = c.pz = r.z + 1.9; p.w = 'bat';
  assert.ok(s.command(r.id, { t: 'attack', a: 0 }).ok); run(s, .5); assert.ok(c.hp < SPECIES.cow.hp); assert.equal(c.mode, 'flee');
});
test('the bow: made from sticks and string, the arrow takes time and drops, the server counts the arrows', () => {
  const { s, r, p, bag } = world(); assert.equal(s.command(r.id, { t: 'weapon', w: 'bow' }).ok, false);
  bag.s[0] = ['stick', 6]; bag.s[1] = ['string', 3]; bag.s[2] = ['cobble', 2]; assert.ok(s.command(r.id, { t: 'c_craft', r: 'bow' }).ok, 'bow'); assert.deepEqual(p.guns.bow, [1, 5]); assert.ok(s.command(r.id, { t: 'c_craft', r: 'arrows' }).ok); assert.deepEqual(p.guns.bow, [1, 11]);
  assert.ok(s.command(r.id, { t: 'weapon', w: 'bow' }).ok); run(s, .5); const c = stage(s, r, 30), old = { ...p.guns };
  assert.ok(s.command(r.id, { t: 'attack', a: 0, p: 0, d: 99 }).ok); assert.equal(c.hp, SPECIES.stag.hp, 'not at once'); const o = s.sys.combat.fight.arrows[0]; assert.ok(Math.hypot(o.vx, o.vy, o.vz) <= 46.001, 'a hostile draw value is clamped');
  assert.equal(s.command(r.id, { t: 'attack', a: 0, p: 0 }).ok, false, 'next arrow not on the string yet'); run(s, 1.5); assert.ok(c.hp < SPECIES.stag.hp, 'aim help lifts the arrow onto the animal'); assert.equal(s.sys.combat.fight.arrows.length, 0);
  for (const bad of [null, 'x', -3, NaN]) { run(s, 1.2); assert.ok(s.command(r.id, { t: 'attack', a: 1, p: 0, d: bad }).ok); }
  const k = new Sim(JSON.parse(JSON.stringify(s.save())), { cars: false }); assert.deepEqual(k.sys.combat.of(k.get(r.id)).guns.bow, p.guns.bow, 'the bow and its arrows are saved'); assert.ok(old.bow);
});
