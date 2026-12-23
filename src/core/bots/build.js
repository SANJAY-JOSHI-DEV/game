// A bot's own house: finding ground for it on its land, putting it up block by block from gathered material, furnishing and mending it.
import { holdAt } from '../holds.js';
import { BLOCKS, FACE } from '../blocks.js';
import { segDist } from '../build.js';
import { DESIGNS, toWorld } from './designs.js';
import { walk, pause, face, stop, spotBy } from './move.js';
import { gather, chop, obtain, place, resource, have } from './gather.js';
import { footing } from '../path.js';
export const designFor = h => DESIGNS[h.d]();
/** Every block of the house in the world: [x, y, z, kind]. Foundations fill the gap under walls where the ground dips. */
export function cells(sim, h) {
  if (h.list) return h.list; const D = designFor(h), o = [];
  for (const [u, v, up, k] of D.cells) { const [x, z] = toWorld(h, D, u, v); if (up === 0 && Math.max(...corners(sim, x, z)) < h.y - .5) o.push([x, h.y - 1, z, D.posts ? 'log' : 'stone']); o.push([x, h.y + up, z, k]); }
  // the lowest ground of each cell, looked up once: the height function is dear
  for (const c of o) c.push(Math.min(...corners(sim, c[0], c[2])));
  o.sort((a, b) => a[1] - b[1]); return h.list = o;
}
const corners = (sim, x, z) => [sim.g.raw(x, z), sim.g.raw(x + 1, z), sim.g.raw(x, z + 1), sim.g.raw(x + 1, z + 1)];
/** Cells still empty. Those the ground already fills count as built. */
export function missing(b) { const h = b.house, o = []; if (!h) return o; for (const c of cells(b.sim, h)) if (!b.sim.blocks.get(c[0], c[1], c[2]) && c[4] <= c[1] + .98 && !h.skip.includes(c.slice(0, 4).join())) o.push(c); return o; }
export function bill(list) { let wood = 0, stone = 0; for (const c of list) { wood += BLOCKS[c[3]].wood || 0; stone += BLOCKS[c[3]].stone || 0; } return { wood, stone }; }
/** Judges one place for a house. Returns { y, score, trees, claim } or null. */
function judge(b, d, x, z, rot) {
  const { r, sim } = b, D = DESIGNS[d](), h = { x, z, rot }, pts = []; let lo = 1e9, hi = -1e9, claim = null;
  for (let u = -1; u <= D.w; u++) for (let v = -1; v <= D.d; v++) {
    const [i, j] = toWorld(h, D, u, v), own = sim.canEdit(r.id, i + .5, j + .5), edge = u < 0 || v < 0 || u === D.w || v === D.d; if (!own) { if (sim.land.get(i + .5, j + .5) || !sim.claimable(i + .5, j + .5)) return null; claim = [i + .5, j + .5]; }
    const c = corners(sim, i, j); if (edge) { if (sim.g.raw(i + .5, j + .5) < .3) return null; continue; } lo = Math.min(lo, ...c); hi = Math.max(hi, ...c); if (lo < .45 || hi - lo > 1.05) return null; pts.push([i, j]);
  }
  const y = Math.ceil(hi - .27), [cx, cz] = [x + .5, z + .5], R = Math.hypot(D.w, D.d) / 2 + 1;
  if (Math.abs(r.home.x - cx) < D.w / 2 + 1 && Math.abs(r.home.z - cz) < D.d / 2 + 1) return null;
  for (const [i, j] of pts) { if (sim.g.onDeck(i + .5, j + .5) || holdAt(i + .5, j + .5, 3) || sim.g.holes.near(i + .5, j + .5, 1)) return null; for (const [l] of sim.segs(i + .5, j + .5)) if (segDist(i + .5, j + .5, l[0], l[1], l[2], l[3]) < l[4] + .9) return null; for (let q = -1; q < 5; q++) if (sim.blocks.get(i, y + q, j)) return null; }
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of sim.stat.get(sim.sk(cx + i * 4, cz + j * 4)) || []) if (Math.hypot(o.x - cx, o.z - cz) < R + o.r) return null;
  const trees = []; const X = pts.map(p => p[0]), Z = pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X) + 1, z0 = Math.min(...Z), z1 = Math.max(...Z) + 1;
  for (const o of sim.near(cx, cz, R + 1)) if (o.x > x0 - o.r - .7 && o.x < x1 + o.r + .7 && o.z > z0 - o.r - .7 && o.z < z1 + o.r + .7) { const w = sim.land.get(o.x, o.z); if (w && w !== r.id) return null; trees.push(o); }
  if (trees.length > 4) return null; return { y, trees, claim, score: Math.hypot(cx - r.home.x, cz - r.home.z) + (hi - lo) * 8 + trees.length * 4 + (claim ? 3 : 0) };
}
/** Looks round home for the best ground, a little each step. */
export function* findSite(b, d) {
  const { r } = b; let best = null, found = 0; const a0 = b.rnd() * 6.283;
  for (let R = 7; R < 75 && found < 6; R += 2.5) for (let k = 0; k < 14; k++) {
    const a = a0 + k / 14 * 6.283 + R, x = Math.floor(r.home.x + Math.sin(a) * R), z = Math.floor(r.home.z + Math.cos(a) * R), hx = r.home.x - x, hz = r.home.z - z, rot = Math.abs(hz) > Math.abs(hx) ? (hz > 0 ? 0 : 2) : hx > 0 ? 1 : 3;
    if (b.badSites.has(x + ',' + z)) continue; const q = judge(b, d, x, z, rot); if (q) { found++; if (!best || q.score < best.q.score) best = { x, z, rot, q }; }
    yield;
  }
  return best && { d, x: best.x, z: best.z, y: best.q.y, rot: best.rot, done: false, skip: [] };
}
const reaches = (r, c) => Math.hypot(c[0] + .5 - r.x, c[1] + .5 - r.y - 1.4, c[2] + .5 - r.z) <= 6.1;
const inCell = (r, c) => Math.max(c[0] - r.x, 0, r.x - c[0] - 1) ** 2 + Math.max(c[2] - r.z, 0, r.z - c[2] - 1) ** 2 < .09 && r.y < c[1] + .95 && r.y + 1.72 > c[1];
/** A spot outside (or just inside) the house from which this block can be set. */
function stance(b, c, tried) {
  const { r, sim } = b, h = b.house, D = designFor(h), o = [];
  for (const [u, v] of [[-1.8, -1.8], [D.w / 2 - .5, -1.8], [D.w + .8, -1.8], [D.w + .8, D.d / 2 - .5], [D.w + .8, D.d + .8], [D.w / 2 - .5, D.d + .8], [-1.8, D.d + .8], [-1.8, D.d / 2 - .5], [D.w / 2 - .5, D.d / 2 - .5]]) {
    const a = u - (D.w >> 1), q = v - (D.d >> 1), [p, s] = [[a, q], [q, -a], [-a, -q], [-q, a]][h.rot], x = h.x + p + .5, z = h.z + s + .5, key = Math.round(x) + ',' + Math.round(z); if (tried.has(key)) continue;
    const y = footing(sim, r, x, z, sim.g.at(x, z), 1); if (y === null) continue; const at = { x, y, z }; if (!reaches(at, c) || inCell(at, c)) continue; o.push({ x, z, key, d: Math.hypot(x - r.x, z - r.z) });
  }
  return o.sort((a, b) => a.d - b.d)[0];
}
/** Puts up what is missing. Returns 'done', 'wood' or 'stone' (what ran out) or 'no'. */
export function* raise(b) {
  const { r, sim } = b, h = b.house; let tried = new Set(), fails = 0;
  for (;;) {
    const list = missing(b); if (!list.length) return 'done'; b.say = h.done ? 'Repairing' : 'Building my house';
    const c = list[0], B = BLOCKS[c[3]]; if (r.inv.wood < (B.wood || 0)) return 'wood'; if (r.inv.stone < (B.stone || 0)) return 'stone';
    if (!reaches(r, c) || inCell(r, c)) { const s = stance(b, c, tried); if (!s) { h.skip.push(c.slice(0, 4).join()); tried = new Set(); if (h.skip.length > 12) return 'no'; yield; continue; } if (!(yield* walk(b, s.x, s.z, .35, 'walk', 30)) || !reaches(r, c) || inCell(r, c)) tried.add(s.key); yield; continue; }
    stop(r); face(r, c[0] + .5, c[2] + .5, .35); yield* pause(b, .45 + b.rnd() * .5, [c[0] + .5, c[2] + .5]);
    if (r.tool !== 'hammer') b.cmd('tool', { tool: 'hammer' }); const q = b.cmd('block', { x: c[0], y: c[1], z: c[2], b: c[3] });
    if (q.ok) { fails = 0; tried = new Set(); continue; }
    if (q.why === 'Busy' || /There is already/.test(q.why)) { yield; continue; }
    if (/tree|boulder/.test(q.why)) { let o = null; for (const t of sim.near(c[0] + .5, c[2] + .5, 1.5)) o = t; const w = o && sim.land.get(o.x, o.z); if (o && (!w || w === r.id) && (yield* chop(b, o))) continue; }
    if (/Claim this/.test(q.why)) { yield* walk(b, c[0] + .5, c[2] + .5, 1.5, 'walk', 30); if (++fails < 6) continue; }
    if (/standing|Too far|car/.test(q.why) && ++fails < 8) { const s = stance(b, c, tried); if (s) { tried.add(s.key); yield* walk(b, s.x, s.z, .35, 'walk', 20); } else yield* pause(b, 1.5); continue; }
    h.skip.push(c.slice(0, 4).join()); if (h.skip.length > 12) return 'no'; yield;
  }
}
/** Gathers and builds until the house stands. */
export function* house(b) {
  const { r, sim } = b;
  if (!b.house) { b.say = 'Looking around'; const h = yield* findSite(b, b.design); if (!h) { b.noSite = (b.noSite || 0) + 1; if (b.noSite > 1) b.design = 'cabin'; const a = b.rnd() * 6.283; yield* walk(b, r.home.x + Math.sin(a) * 25, r.home.z + Math.cos(a) * 25, 2, 'brisk', 30); return; } b.house = h; }
  const h = b.house, D = designFor(h);
  // walk the corners first, so the ground is one's own; clear what grows there
  const q = judge(b, h.d, h.x, h.z, h.rot); if (!q && !missingAny(b)) { b.badSites.add(h.x + ',' + h.z); b.house = null; return; }
  for (const [u, v] of [[-1, -1], [D.w, -1], [D.w, D.d], [-1, D.d], [D.w >> 1, D.d >> 1]]) { const [i, j] = toWorld(h, D, u, v); if (!sim.canEdit(r.id, i + .5, j + .5)) yield* walk(b, i + .5, j + .5, 1.6, 'brisk', 30); }
  for (const o of q?.trees || []) if (!sim.gone.has(o.id)) yield* chop(b, o);
  for (let guard = 0; guard < 30; guard++) {
    const rest = missing(b); if (!rest.length) break; const need = bill(rest), wood = Math.min(need.wood, 160), stone = Math.min(need.stone, 160);
    if (r.inv.wood < wood || r.inv.stone < stone) { if (!(yield* gather(b, wood, stone))) return; }
    const [x, z] = toWorld(h, D, D.w >> 1, D.d + 1); if (Math.hypot(x - r.x, z - r.z) > 8) yield* walk(b, x + .5, z + .5, 2.5, 'jog', 90);
    const res = yield* raise(b); if (res === 'done') break; if (res === 'no') { if (!h.done) { b.badSites.add(h.x + ',' + h.z); if ((b.sim.blocks.count.get(r.id) || 0) < 10) b.house = null; } return; } yield;
  }
  if (!missing(b).length && !h.done) { h.done = true; r.emote = 'cheer'; b.mention('houseDone', 60, { house: D.name, houseHi: D.hi }); yield* pause(b, 2.5); }
}
const missingAny = b => cells(b.sim, b.house).some(c => b.sim.blocks.get(c[0], c[1], c[2]));
/** Where a piece of furniture goes: world cell of a local [u, v, up]. */
export function spot(b, [u, v, up]) { const h = b.house, [x, z] = toWorld(h, designFor(h), u, v); return [x, h.y + up, z]; }
/** What is still to be put inside: [item, cell, facing]. */
export function furniture(b) {
  const h = b.house; if (!h?.done) return []; const D = designFor(h), o = [], add = (item, c, f) => { const [x, y, z] = spot(b, c); if (!b.sim.blocks.get(x, y, z) && !h.skip.includes(item + [x, y, z])) o.push([item, [x, y, z], f]); };
  add('furnace', D.furnace, h.rot); add('chest', D.chest, h.rot); add('lamp', D.lamps[0], 0); if (!D.open) add('door', D.door, h.rot);
  if (D.ladder) for (let q = 0; q < D.ladder.h; q++) add('ladder', [D.ladder.u, D.ladder.v, q], (h.rot + 2) % 4);
  if (D.lamps[1]) add('lamp', D.lamps[1], 0); return o;
}
export function* furnish(b) {
  const { r } = b; b.say = 'Furnishing my house';
  for (const [item, [x, y, z], f] of furniture(b)) {
    let ok = false;
    if (item === 'lamp') { if (r.inv.wood < 1 || r.inv.stone < 1) { if (!(yield* gather(b, 4, 4))) return; } const p = spotBy(b.sim, r, x + .5, z + .5, 3); if (Math.hypot(x + .5 - r.x, z + .5 - r.z) > 4 && p) yield* walk(b, p[0], p[1], 1, 'walk', 30); yield* pause(b, .6, [x + .5, z + .5]); ok = b.cmd('block', { x, y, z, b: 'lamp' }).ok; }
    else { if (!(yield* obtain(b, item, 1))) return; const D = designFor(b.house), inside = toWorld(b.house, D, D.w >> 1, D.d >> 1); if (Math.hypot(x + .5 - r.x, z + .5 - r.z) > 3.6) yield* walk(b, inside[0] + .5, inside[1] + .5, .9, 'walk', 30); ok = yield* place(b, item, x, y, z, f); }
    if (!ok) b.house.skip.push(item + [x, y, z]); yield;
  }
}
export { FACE, resource, have };
