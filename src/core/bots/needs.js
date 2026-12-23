// What to do next. Every need gets a score from how things stand; the highest wins, with a little chance so no two days are alike.
import { hunt, wantsHunt, quarry as prey, wantsBow, makeBow } from './hunt.js';
import { prize, takeOver, due, visit } from './holding.js';
import { PIECES } from '../build.js';
import { grow, raid, walls, mendPiece, frontier } from './land.js';
import { house, furnish, furniture, missing } from './build.js';
import { sleep, rest, explore, drive, night } from './life.js';
import { gather, obtain, mineOre, smelt, have, bag, hold, craft, quarry } from './gather.js';
import { ammo } from './fight.js';
import { larder, forage, cook, wantsBed, makeBed } from './survive.js';
import { pause, walk } from './move.js';
const carries = (b, k) => bag(b).some(s => s && s[0].startsWith(k));
/** Tools and rounds, one step at a time: stone tools, a furnace and iron, iron tools, ammunition, a rifle. */
function* toolUp(b) {
  const { r } = b; b.say = 'Crafting tools';
  if (!have(b, 'pick_stone') && !have(b, 'pick_iron')) { yield* obtain(b, 'pick_stone', 1); return; }
  if (!carries(b, 'axe_')) { yield* obtain(b, 'axe_stone', 1); return; }
  const iron = have(b, 'iron'), G = b.sim.sys.combat.of(r).guns, wantsGun = b.k.arms > .6 && !G.rifle;
  const need = wantsGun ? 6 : !have(b, 'pick_iron') ? 3 : 2;
  if (iron >= (wantsGun ? 5 : 1)) {
    if (wantsGun && iron >= 5) { if ((yield* obtain(b, '#planks', 2)) && (yield* obtain(b, 'stick', 1))) craft(b, 'rifle'); return; }
    if (!have(b, 'pick_iron') && iron >= 3) { yield* obtain(b, 'stick', 2); craft(b, 'pick_iron'); return; }
    const gun = G.rifle ? 'rifle' : 'pistol'; if (ammo(b, gun) < (b.k.arms > .6 ? 90 : 36)) { if (have(b, 'coal') < (gun === 'rifle' ? 2 : 1)) yield* mineOre(b, () => have(b, 'coal') >= 3); craft(b, 'ammo_' + gun); return; }
  }
  if (have(b, 'raw_iron') < need - iron) yield* mineOre(b, () => have(b, 'raw_iron') >= need - iron && have(b, 'coal') >= 2);
  if (!have(b, 'raw_iron')) return;
  let at = b.furnaceAt(); if (!at) return; yield* smelt(b, at);
}
export const toolsWanted = b => !have(b, 'pick_stone') && !have(b, 'pick_iron') || !carries(b, 'axe_') || !have(b, 'pick_iron') || ammo(b, b.sim.sys.combat.of(b.r).guns.rifle ? 'rifle' : 'pistol') < (b.k.arms > .6 ? 60 : 24) || b.k.arms > .6 && !b.sim.sys.combat.of(b.r).guns.rifle;
/** Returns the next thing to do: { type, run, limit }. */
export function choose(b) {
  const { r, sim } = b, k = b.k, A = sim.land.areaOf(r.id), done = b.house?.done, o = [], add = (score, type, run, limit = 240) => o.push({ score: score * (.85 + b.rnd() * .3), type, run, limit });
  const ready = t => (b.cool.get(t) ?? 0) <= sim.time;
  const food = larder(b) + r.food;
  if (food < 30 && ready('forage')) add(food < 14 ? 100 : 62, 'forage', forage, 200);
  if (have(b, 'meat_raw') > 0 && b.furnaceAt() && ready('cook')) add(58, 'cook', cook, 90);
  if (wantsBed(b) && ready('bed')) add(66, 'bed', makeBed, 90);
  if (done && ready('hunt') && wantsHunt(b) && prey(b)) add(b.persona.id === 'hunter' ? 66 : 48, 'hunt', hunt, 150);
  if (done && ready('bow') && wantsBow(b)) add(40, 'bow', makeBow, 90);
  if (night(sim)) add(done ? 95 : 88, 'sleep', sleep, 1500);
  if (A < 850 && ready('grow')) add(80, 'grow', grow, 90);
  if (!done && ready('house')) add(70, 'house', house, 420);
  if (done) {
    if (ready('repair') && missing(b).length) add(68, 'repair', house, 240);
    if (ready('furnish') && furniture(b).length) add(50, 'furnish', furnish, 180);
    if (ready('tools') && toolsWanted(b)) add(30 + k.arms * 14, 'tools', toolUp, 200);
  }
  const hurt = [...sim.builds.values()].find(s => s.owner === r.id && s.hp < s.max * .7); if (hurt && r.inv.wood + r.inv.stone > 4) add(62, 'mend', b2 => mendPiece(b2, hurt), 90);
  if (done && k.walls && !b.walled && ready('walls')) add(26 + 14 * k.build, 'walls', walls, 120);
  if (A < k.land && ready('grow') && frontier(b)) add(18 + 30 * k.grow * (1 - A / k.land), 'grow', grow, 90);
  if (done && A > 700 && k.raid > 0 && ready('raid')) add(10 + 45 * k.raid, 'raid', raid, 150);
  if (done && r.inv.wood + r.inv.stone < 150 && ready('gather')) add(24, 'gather', function* (b2) { yield* gather(b2, 120, 90); }, 180);
  if (done && have(b, 'dirt') < 6 && ready('quarry')) add(40 + 12 * k.build, 'quarry', quarry, 90);
  if (done && ready('take') && prize(b)) add(46 + 24 * k.raid, 'take', takeOver, 300);
  if (done && ready('visit') && due(b)) add(36, 'visit', visit, 240);
  if (ready('explore')) add(14 + 18 * k.social, 'explore', explore, 300);
  if (done && ready('drive') && sim.cars.size) add(16, 'drive', drive, 150);
  add(12, 'rest', rest, 40);
  o.sort((p, q) => q.score - p.score); const t = o[0];
  // the same thing does not come straight back
  b.cool.set(t.type, sim.time + ({ rest: 90, explore: 420, drive: 500, raid: 200, hunt: 150, bow: 300, quarry: 600, take: 240, visit: 300, forage: 45, grow: 20, tools: 25, walls: 15 }[t.type] || 8));
  return t;
}
export { PIECES, pause, walk, hold };
