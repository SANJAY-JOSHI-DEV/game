// Getting things: chopping and breaking with the same orders people use, crafting, placing, smelting.
import { RECIPES, SMELT_TIME, matches, stackOf } from '../craft/items.js';
import { walk, pause, spotBy, face, stop } from './move.js';
const rock = o => o.kind.startsWith('rock');
export const bag = b => b.sim.sys.craft.bagOf(b.r).s;
export const have = (b, k) => bag(b).reduce((a, s) => a + (s && matches(k, s[0]) ? s[1] : 0), 0);
/** The nearest tree or boulder that is free to take and has not just failed. */
export function resource(b, stone, R = 45) {
  const { r, sim } = b; let best = null, bs = 1e9; for (const o of sim.near(r.x, r.z, R)) { if (rock(o) !== stone) continue; let s = Math.hypot(o.x - r.x, o.z - r.z) + Math.hypot(o.x - r.home.x, o.z - r.home.z) * .4; if (s - 6 >= bs || (b.bad.get(o.id) ?? 0) > sim.time) continue; const w = sim.land.get(o.x, o.z); if (w && !sim.friend(w, r.id) || sim.g.raw(o.x, o.z) < .2) continue; s += b.rnd() * 6 - (w === r.id ? 6 : 0); if (s < bs) { bs = s; best = o; } } return best;
}
/** Walks up to a tree or boulder. */
function* approach(b, o) { const p = spotBy(b.sim, b.r, o.x, o.z, o.r + .85); if (!p || !(yield* walk(b, p[0], p[1], .7))) { b.bad.set(o.id, b.sim.time + 300); return false; } stop(b.r); while (b.r.speed > .25) yield; return true; }
/** Chops a tree or breaks a boulder into the wood and stone purse. */
export function* chop(b, o) {
  const { r, sim } = b, tool = rock(o) ? 'pick' : 'axe'; b.say = rock(o) ? 'Mining stone' : 'Chopping wood'; if (!(yield* approach(b, o))) return false; let miss = 0;
  while (!sim.gone.has(o.id)) { face(r, o.x, o.z, .25); if (r.busy > 0) { yield; continue; } if (r.tool !== tool) b.cmd('tool', { tool }); const q = b.cmd('act'); if (!q.ok && ++miss > 25) { b.bad.set(o.id, sim.time + 300); return false; } yield; }
  return true;
}
/** Until the purse holds this much wood and stone. */
export function* gather(b, wood, stone) {
  const { r } = b; let tries = 0;
  while (r.inv.wood < wood || r.inv.stone < stone) {
    const needStone = r.inv.stone < stone && (r.inv.wood >= wood || (stone - r.inv.stone) > (wood - r.inv.wood)); const o = resource(b, needStone) || resource(b, needStone, 110);
    if (!o) { const a = b.rnd() * 6.283; yield* walk(b, r.x + Math.sin(a) * 60, r.z + Math.cos(a) * 60, 6, 'jog', 40); if (++tries > 4) return false; continue; }
    if (!(yield* chop(b, o)) && ++tries > 6) return false; yield;
  }
  return true;
}
/** Puts an item into the hand bar; returns its slot or -1. */
export function hold(b, k) {
  const s = bag(b); let i = s.findIndex(q => q && matches(k, q[0])); if (i < 0 || i < 9) return i; let to = s.findIndex((q, j) => j < 9 && !q); if (to < 0) to = s.findIndex((q, j) => j < 9 && !/^(pick|axe)_/.test(q[0])); if (to < 0) to = 8; return b.cmd('c_move', { a: ['b', i], b: ['b', to] }).ok ? to : -1;
}
export const craft = (b, id) => b.cmd('c_craft', { r: id, n: 1 }).ok;
/** Makes sure the bag holds `n` of an item, gathering and crafting whatever is missing. Returns false when it cannot. */
export function* obtain(b, k, n, depth = 0) {
  const { r } = b; let guard = 0;
  while (have(b, k) < n) {
    if (++guard > 40 || depth > 4) return false;
    if (k === '#planks' || k === 'planks') { if (r.inv.wood < 2 && !(yield* gather(b, 20, 0))) return false; if (!craft(b, 'planks_timber')) return false; }
    else if (k === 'cobble') { if (r.inv.stone < 1 && !(yield* gather(b, 0, 16))) return false; if (!craft(b, 'cobble')) return false; }
    else { const q = RECIPES[k]; if (!q) return false; for (const [w, v] of Object.entries(q.need)) if (!(yield* obtain(b, w, v, depth + 1))) return false; if (!craft(b, k)) return false; }
    yield* pause(b, .5 + b.rnd() * .6);
  }
  return true;
}
/** Picks up whatever lies near, walking over it. */
export function* collect(b, x, z, R = 6) {
  for (let n = 0; n < 8; n++) { let best = null, bd = R; for (const d of b.sim.sys.craft.drops.values()) { const e = Math.hypot(d.x - x, d.z - z); if (e < bd && (b.bad.get('d' + d.id) ?? 0) < b.sim.time) { bd = e; best = d; } } if (!best) return; b.bad.set('d' + best.id, b.sim.time + 20); yield* walk(b, best.x, best.z, .8, 'walk', 12); yield* pause(b, .6); }
}
/** Breaks boulders with a stone pickaxe for coal and raw iron, which only the block tools give. */
export function* mineOre(b, enough) {
  const { r, sim } = b; b.say = 'Mining stone';
  for (let n = 0; n < 14 && !enough(); n++) {
    if (!have(b, 'pick_stone') && !have(b, 'pick_iron')) return false; const o = resource(b, true, 70) || resource(b, true, 160); if (!o || !(yield* approach(b, o))) { if (!o) return false; continue; }
    let miss = 0; while (!sim.gone.has(o.id)) { face(r, o.x, o.z, .25); const i = hold(b, have(b, 'pick_iron') ? 'pick_iron' : 'pick_stone'); if (i < 0) return false; const q = b.cmd('c_chop', { o: o.id, i }); if (!q.ok && q.why !== 'Busy' && ++miss > 10) { b.bad.set(o.id, sim.time + 300); break; } for (let k = 0; k < 12; k++) yield; }
    yield* pause(b, .6); yield* collect(b, o.x, o.z);
  }
  return enough();
}
/** Puts a block item in the world, walking into reach first. */
export function* place(b, item, x, y, z, f = 0) {
  const { r, sim } = b; if (sim.blocks.get(x, y, z)) return false; const i = hold(b, item); if (i < 0) return false;
  if (Math.hypot(x + .5 - r.x, z + .5 - r.z) > 4 || Math.hypot(x + .5 - r.x, z + .5 - r.z) < 1) { const p = spotBy(sim, r, x + .5, z + .5, 2); if (!p || !(yield* walk(b, p[0], p[1], .8))) return false; }
  stop(r); face(r, x + .5, z + .5, 1); yield* pause(b, .4); return b.cmd('c_place', { x, y, z, i, f }).ok;
}
/** Raw iron to bars (or raw meat to a meal) at the bot's own furnace. */
export function* smelt(b, at, what = 'raw_iron', say = 'Smelting iron') {
  const { sim } = b; const [x, y, z] = at; b.say = say;
  if (Math.hypot(x + .5 - b.r.x, z + .5 - b.r.z) > 3.5) { const p = spotBy(sim, b.r, x + .5, z + .5, 2); if (!p || !(yield* walk(b, p[0], p[1], 1))) return false; }
  if (!b.cmd('c_use', { x, y, z }).ok) return false; const box = () => sim.sys.craft.open(b.r);
  const move = k => { const i = bag(b).findIndex(q => q && matches(k, q[0])); return i >= 0 && b.cmd('c_quick', { a: ['b', i] }).ok; };
  const B = box(); if (!B) return false; if (B.s[2]) b.cmd('c_quick', { a: ['c', 2] }); const raw = Math.min(8, have(b, what) + (B.s[0]?.[1] || 0)); if (!raw) { b.cmd('c_close'); return false; }
  if (B.s[0] && B.s[0][0] !== what) b.cmd('c_quick', { a: ['c', 0] }); move(what); if (!box()?.s[1] && !move('coal')) { if (!(yield* obtain(b, '#planks', 4))) return false; b.cmd('c_use', { x, y, z }); move('#planks'); }
  face(b.r, x + .5, z + .5, 1); yield* pause(b, raw * SMELT_TIME + 1); if (!b.cmd('c_use', { x, y, z }).ok) return false; if (box()?.s[2]) b.cmd('c_quick', { a: ['c', 2] }); b.cmd('c_close'); return true;
}
export { stackOf };
/** A shallow pit on the own land: one cube deep, so nobody falls in for good. It gives earth, gravel and cobble. */
export function* quarry(b) {
  const { r, sim } = b, h = b.house, a0 = b.rnd() * 6.283, n = 6; let got = 0, seen = 0; b.say = 'Digging';
  for (let R = 9; R < 26 && got < n; R += 1.5) for (let k = 0; k < 12 && got < n; k++) {
    const a = a0 + k / 12 * 6.283, x = Math.floor((h?.x ?? r.home.x) + Math.sin(a) * R), z = Math.floor((h?.z ?? r.home.z) + Math.cos(a) * R), y = sim.g.holes.level(x, z) - 1;
    if (++seen % 4 === 0) yield;
    if (!sim.canEdit(r.id, x + .5, z + .5) || !sim.g.holes.solid(x, y, z) || (b.bad.get(`g${x},${z}`) ?? 0) > sim.time) continue; b.bad.set(`g${x},${z}`, sim.time + 900);
    const p = spotBy(sim, r, x + .5, z + .5, 1.5); if (!p || !(yield* walk(b, p[0], p[1], .7, 'walk', 20))) continue; stop(r); face(r, x + .5, z + .5, 1);
    for (let t = 0; t < 120; t++) { const i = Math.max(0, hold(b, have(b, 'pick_iron') ? 'pick_iron' : 'pick_stone')); const q = b.cmd('c_hole', { x, y, z, i }); if (q.done) { got++; break; } if (!q.ok && q.why !== 'Busy') break; for (let w = 0; w < 6; w++) yield; }
    yield* pause(b, .5); yield* collect(b, x + .5, z + .5, 3);
  }
}
