// Hunting: stalk an animal, shoot it with the bow or a gun, walk up and take meat and hide. The same orders as people send.
import { wrap } from '../sim.js';
import { SPECIES, alive, bodyDist } from '../wild.js';
import { sees } from '../combat/space.js';
import { walk, pause, face, stop, dist } from './move.js';
import { bag, have, craft, obtain } from './gather.js';
import { ammo, gunFor } from './fight.js';
import { bedOf } from './survive.js';
const hands = b => b.sim.sys.combat.of(b.r);
/** What this bot would hunt with now, or null. */
export const huntArm = b => ammo(b, 'bow') > 0 ? 'bow' : gunFor(b);
/** Meat for tonight, or hide for the bed (and, for a hunter, the bow). */
export const wantsHunt = b => !!huntArm(b) && bag(b).some(s => !s) && (!bedOf(b) && !have(b, 'bed') && have(b, 'hide') < 2 || have(b, 'meat_raw') + have(b, 'meat_cooked') < 3);
/** The nearest animal worth a shot: one with hide while hide is wanted. */
export function quarry(b, R = 260) {
  const { r, sim } = b, hide = !bedOf(b) && !have(b, 'bed') && have(b, 'hide') < 2; let best = null, bd = 1e9;
  for (const c of sim.wild?.near(r.x, r.z, R) || []) {
    const S = SPECIES[c.k]; if (S.den || !alive(c) && c.mode !== 'dead' || (b.bad.get('a' + c.id) ?? 0) > sim.time || hide && !S.hide || !S.hide && !S.meat) continue; const w = sim.land.get(c.x, c.z); if (w && !sim.friend(w, r.id) || sim.g.raw(c.x, c.z) < .2) continue; const d = dist(r, c.x, c.z) - (c.mode === 'dead' ? 30 : 0); if (d < bd) { bd = d; best = c; }
  }
  return best;
}
/** Nobody stands anywhere near the line of the shot. */
const lineFree = (b, c) => { const { r, sim } = b, a = Math.atan2(c.x - r.x, c.z - r.z), d = dist(r, c.x, c.z); for (const p of sim.players.values()) { if (p === r || !p.online) continue; const e = dist(r, p.x, p.z); if (e < d + 14 && Math.abs(wrap(Math.atan2(p.x - r.x, p.z - r.z) - a)) * e < 3) return false; } return true; };
export function* hunt(b) {
  const { r, sim } = b, c = quarry(b); if (!c) return; b.say = 'Hunting'; b.mention('hunting', 200); b.bad.set('a' + c.id, sim.time + 120);
  const t = sim.time; let next = 0, shots = 0;
  while (alive(c) && sim.time - t < 90 && shots < 12) {
    const w = huntArm(b); if (!w) break; const d = dist(r, c.x, c.z), a = Math.atan2(c.x - r.x, c.z - r.z), range = w === 'bow' ? 17 : 22;
    if (d > range || !sees(sim, r, c) || !lineFree(b, c)) { if (hands(b).aim) b.cmd('aim', { f: null }); if (b.walker.go(c.x, c.z, Math.min(range - 6, Math.max(3, d - 6)), d > 60 ? 'jog' : 'walk') === 'no') break; yield; continue; }
    // stop, raise the weapon, take a breath, then let fly
    b.walker.reset(); stop(r); if (hands(b).w !== w) { b.cmd('weapon', { w }); yield* pause(b, .7, [c.x, c.z]); next = 0; continue; }
    b.cmd('aim', { f: a }); if (!next) next = sim.time + .8 + (1 - b.skill) * .8;
    if (sim.time > next) { r.miss = (1 - b.skill) * .03; if (b.cmd('attack', { a, p: 0, d: .7 + .3 * b.skill }).ok) shots++; next = sim.time + (w === 'rifle' ? .9 : 1.2) + b.rnd() * .6; }
    yield;
  }
  if (hands(b).aim) b.cmd('aim', { f: null }); if (hands(b).w) b.cmd('weapon', { w: null }); r.miss = 0;
  if (c.mode !== 'dead') return; yield* pause(b, .8, [c.x, c.z]);
  for (let n = 0; n < 6 && c.mode === 'dead'; n++) {
    if (bodyDist(c, SPECIES[c.k], r.x, r.z) > 1.6 && !(yield* walk(b, c.x, c.z, SPECIES[c.k].r + 1.2, 'walk', 30))) break; stop(r); face(r, c.x, c.z, 1); yield* pause(b, .6); if (!b.cmd('forage').ok) break; yield* pause(b, .6);
  }
}
/** A hunter with hide to spare strings a bow: sinew, sticks, arrows. */
export const wantsBow = b => b.persona.id === 'hunter' && !hands(b).guns.bow && bedOf(b) && have(b, 'hide') + have(b, 'string') / 2 >= 2;
export function* makeBow(b) {
  b.say = 'Crafting tools'; while (have(b, 'string') < 3) { if (!craft(b, 'sinew')) return; yield* pause(b, .6); }
  if (!(yield* obtain(b, 'stick', 4)) || !craft(b, 'bow')) return; yield* pause(b, .8); if ((yield* obtain(b, 'stick', 1)) && (yield* obtain(b, 'cobble', 1))) craft(b, 'arrows');
}
