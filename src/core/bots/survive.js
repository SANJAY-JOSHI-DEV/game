// Living: eating when hungry, gathering berries and mushrooms, cooking meat, and a bed. The same orders as people send.
import { FOOD } from '../craft/items.js';
import { CH, chunkKey } from '../blocks.js';
import { walk, pause, spotBy, face, stop } from './move.js';
import { bag, have, hold, obtain, smelt } from './gather.js';
import { spot } from './build.js';
import { audience } from './social.js';
const RIPE = new Set(['bush_berry', 'shroom']);
/** Food points carried. */
export const larder = b => bag(b).reduce((a, s) => a + (s && FOOD[s[0]] ? FOOD[s[0]] * s[1] : 0), 0);
/** Eats along the way, as a thumb held on the button would. Raw meat only when there is nothing else. */
export function nibble(b) {
  const { r, sim } = b; if (r.sleep || r.ko || r.car || (sim.tick + r.id) % 3) return false; if (r.food > (b.eating ? 18.5 : 13)) return b.eating = false;
  const l = larder(b); if (!l || r.food > 6 && l === have(b, 'meat_raw') * FOOD.meat_raw) return b.eating = false; b.eating = true; return b.cmd('c_eat', { i: -1 }).ok;
}
/** Ripe bushes and mushrooms around, nearest first. */
export function plants(b, R = 80) {
  const { r, sim } = b, o = [];
  for (let x = r.x - R; x <= r.x + R; x += CH) for (let z = r.z - R; z <= r.z + R; z += CH) for (const [X, Y, Z, q] of sim.blocks.list(chunkKey(x, z))) {
    if (!RIPE.has(q.t) || (b.bad.get(`${X},${Y},${Z}`) ?? 0) > sim.time) continue; const w = sim.land.get(X + .5, Z + .5); if (w && !sim.friend(w, r.id)) continue; o.push({ x: X, y: Y, z: Z, d: Math.hypot(X - r.x, Z - r.z) });
  }
  return o.sort((a, c) => a.d - c.d);
}
export function* forage(b) {
  const { r, sim } = b; b.say = 'Looking for food'; b.mention('hungry', 120);
  for (let n = 0; n < 10 && larder(b) < 24; n++) {
    const p = plants(b, 80)[0] || plants(b, 180)[0];
    if (!p) { const a = b.rnd() * 6.283; yield* walk(b, r.x + Math.sin(a) * 70, r.z + Math.cos(a) * 70, 6, 'jog', 40); yield; continue; }
    b.bad.set(`${p.x},${p.y},${p.z}`, sim.time + 200); const q = spotBy(sim, r, p.x + .5, p.z + .5, 1.2); if (!q || !(yield* walk(b, q[0], q[1], .7, 'jog', 60))) continue; stop(r); face(r, p.x + .5, p.z + .5, 1); yield* pause(b, .5); b.cmd('forage'); yield* pause(b, .5);
  }
}
/** Raw meat over the furnace. */
export function* cook(b) {
  const at = b.furnaceAt(); if (!at) return; b.say = 'Cooking'; yield* smelt(b, at, 'meat_raw', 'Cooking');
}
/** The bed is the only piece of furniture that needs hide, so it comes when there is some. */
export function bedSpot(b) {
  const h = b.house; if (!h?.done) return null; const stilt = h.d === 'stilt'; return { at: spot(b, stilt ? [1, 2, 2] : h.d === 'yard' ? [2, 1, 0] : [1, 2, 0]), f: stilt ? (h.rot + 1) % 4 : h.rot };
}
export const bedOf = b => { const q = b.r.bed, k = q && b.sim.blocks.get(...q); return k && k.t.startsWith('bed') ? q : null; };
export const wantsBed = b => !bedOf(b) && bedSpot(b) && have(b, 'hide') >= 2 && !b.house.skip.includes('bed');
export function* makeBed(b) {
  b.say = 'Furnishing my house'; if (!(yield* obtain(b, 'bed', 1))) return; const { at: [x, y, z], f } = bedSpot(b); const i = hold(b, 'bed'); if (i < 0) return;
  const q = spotBy(b.sim, b.r, x + .5, z + .5, 2); if (q) yield* walk(b, q[0], q[1], .9, 'walk', 40); yield* pause(b, .6, [x + .5, z + .5]);
  if (!b.cmd('c_place', { x, y, z, i, f }).ok) { b.house.skip.push('bed'); return; } yield* pause(b, .5); b.cmd('c_use', { x, y, z }); if (b.r.sleep) b.cmd('wake');
}
export { audience };
