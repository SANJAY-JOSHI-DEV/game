// Everything between work: sleeping at night, a look round, visiting places and village chests, a drive, and following someone.
import { HOLDS, toWorld as holdWorld } from '../holds.js';
import { wrap } from '../sim.js';
import { PLACES } from '../world.js';
import { walk, pause, face, stop, spotBy, dist } from './move.js';
import { collect, have, bag } from './gather.js';
import { toWorld } from './designs.js';
import { designFor, spot } from './build.js';
import { hour, audience } from './social.js';
import { bedOf } from './survive.js';
export const night = sim => { const h = hour(sim); return h >= 21 || h < 5.5; };
/** To bed, or indoors and down, until morning or until woken. */
export function* sleep(b) {
  const { r, sim } = b; b.say = 'Going to bed'; b.mention('night', 200); const bed = bedOf(b); let lying = false;
  if (bed) { const q = spotBy(sim, r, bed[0] + .5, bed[2] + .5, 1.4); if (q) yield* walk(b, q[0], q[1], .8, 'brisk', 150); if (dist(r, bed[0] + .5, bed[2] + .5) < 5) lying = b.cmd('c_use', { x: bed[0], y: bed[1], z: bed[2] }).ok && !!r.sleep; }
  if (!lying) { if (b.house?.done) { const D = designFor(b.house), [x, z] = toWorld(b.house, D, D.w >> 1, D.d >> 1); if (dist(r, x + .5, z + .5) > 1.5) { if (!(yield* walk(b, x + .5, z + .5, 1, 'brisk', 150))) yield* walk(b, r.home.x, r.home.z, 3, 'brisk', 60); } } else yield* walk(b, r.home.x + 1, r.home.z + 1, 2.5, 'brisk', 120); stop(r); b.cmd('emote', { e: 'sit' }); }
  b.say = 'Sleeping'; b.asleep = true;
  while (night(sim) && !(r.alarm && sim.time - r.alarm.t < 5) && (!lying || r.sleep)) { stop(r); if (!lying && !r.emote) b.cmd('emote', { e: 'sit' }); yield; }
  b.asleep = false; if (r.sleep) b.cmd('wake'); b.cmd('emote', { e: null }); yield* pause(b, 1.5);
}
export function* rest(b) {
  const { r } = b; b.say = 'Resting'; if (b.house?.done) { const D = designFor(b.house), [x, z] = toWorld(b.house, D, (D.w >> 1) + (b.rnd() < .5 ? 2 : -2), D.d + 1); yield* walk(b, x + .5, z + .5, 1.5, 'walk', 60); } else yield* walk(b, r.home.x + 3, r.home.z + 2, 2.5, 'walk', 60);
  if (b.rnd() < .5) b.cmd('emote', { e: 'sit' }); for (let i = 0; i < 2 + b.rnd() * 3; i++) yield* pause(b, 1.5 + b.rnd() * 2, [r.x + b.rnd() * 10 - 5, r.z + b.rnd() * 10 - 5]); b.cmd('emote', { e: null });
}
/** A walk to a known place; a village chest there may be opened. */
export function* explore(b) {
  const { r, sim } = b; b.say = 'Exploring'; const near = [...PLACES, ...HOLDS].filter(p => { const d = dist(r, p.x, p.z); return d > 30 && d < 260 && !p.top; });
  if (!near.length) { const a = b.rnd() * 6.283; yield* walk(b, r.home.x + Math.sin(a) * 55, r.home.z + Math.cos(a) * 55, 4, 'jog', 60); yield* pause(b, 2, [r.x + Math.sin(a) * 9, r.z + Math.cos(a) * 9]); return; }
  const p = near[Math.floor(b.rnd() * near.length)], chest = sim.sys.craft.spots.find(s => Math.hypot(s.x - p.x, s.z - p.z) < 25);
  if (chest && sim.sys.craft.boxes.get(`${chest.x},${chest.y},${chest.z}`)?.s.some(Boolean)) {
    const q = spotBy(sim, r, chest.x + .5, chest.z + .5, 1.6); if (q && (yield* walk(b, q[0], q[1], .9, 'jog', 140)) && b.cmd('c_use', { x: chest.x, y: chest.y, z: chest.z }).ok) { yield* pause(b, 1.2, [chest.x + .5, chest.z + .5]); for (let n = 0; n < 4; n++) { const B = sim.sys.craft.open(r); const i = B?.s.findIndex(Boolean) ?? -1; if (i < 0 || !b.cmd('c_quick', { a: ['c', i] }).ok) break; yield* pause(b, .7); } b.cmd('c_close'); }
  } else if (p.door) { const [x, z] = holdWorld(p.id, 0, p.r + 3); yield* walk(b, x, z, 6, 'jog', 140); } // a look from outside: the rooms are tight
  else yield* walk(b, p.x + 4, p.z + 4, 6, 'jog', 140);
  yield* pause(b, 2.5, [p.x, p.z]); yield* walk(b, r.home.x, r.home.z, 12, 'jog', 140);
}
/** A public car near by: drive some way, get out again. */
export function* drive(b) {
  const { r, sim } = b; let car = null, cd = 120; for (const c of sim.cars.values()) { const d = dist(r, c.x, c.z); if (!c.driver && !c.owner && d < cd) { cd = d; car = c; } } if (!car) return;
  b.say = 'Going for a drive'; if (!(yield* walk(b, car.x, car.z, 3.2, 'jog', 60)) && dist(r, car.x, car.z) > 3.3) return; if (!b.cmd('enter').ok) return;
  const home = dist(r, r.home.x, r.home.z) > 90, a = car.dir, to = home ? [r.home.x, r.home.z] : [car.x + Math.sin(a) * 70, car.z + Math.cos(a) * 70]; const nav = sim.nav, q = nav?.search(r, to[0], to[1], 1500); let path; while (q && (path = q.step(40)) === undefined) { r.want.th = 0; yield; }
  const t = sim.time; let slow = 0, i = 0;
  while (path && r.car && sim.time - t < 30 && i < path.length) {
    const c = sim.cars.get(r.car), [x, z] = path[i], d = Math.hypot(x - c.x, z - c.z); if (d < 7) { i++; continue; } const off = wrap(Math.atan2(x - c.x, z - c.z) - c.dir); r.want.st = Math.max(-1, Math.min(1, off * 2)); r.want.th = c.v < (Math.abs(off) > .6 ? 3.5 : 8) ? .5 : 0; r.want.s = false; r.want.m = 0;
    if (Math.abs(c.v) < .6) slow++; else slow = 0; if (slow > 75) break; if (Math.abs(off) > 2.4 || dist(c, to[0], to[1]) < 14) break; yield;
  }
  for (let n = 0; n < 120 && r.car; n++) { const c = sim.cars.get(r.car); r.want.st = 0; r.want.th = Math.abs(c.v) > 1 ? -Math.sign(c.v) * .8 : 0; if (Math.abs(c.v) <= 1.2) { r.want.th = 0; if (b.cmd('exit').ok) break; r.want.th = .4; } yield; }
  r.want.th = r.want.st = 0;
}
export function* follow(b, g) {
  const { r, sim } = b; b.say = 'Following';
  while (true) { const p = sim.get(g.who); if (!p?.online || sim.time > g.until) return; const d = dist(r, p.x, p.z); if (d < 3 || d < 4.6 && r.speed < .4) { stop(r); b.walker.reset(); if (d < 3) face(r, p.x, p.z, .12); } else if (b.walker.go(p.x, p.z, 2.4, d > 11 ? 'run' : 'jog') === 'no') yield* pause(b, 1.5); yield; }
}
export { collect, have, bag, spot, audience };
