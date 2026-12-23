// Land: claiming more next to one's own, taking over what nobody guards (with fair warning), and walls round home.
import { gunFor } from './fight.js';
import { PIECES, outline } from '../build.js';
import { walk, pause, face, stop } from './move.js';
import { gather, chop } from './gather.js';
import { audience, isNew } from './social.js';
/** Unclaimed ground next to own land, close to home first, so territory stays in one compact piece. */
export function frontier(b) {
  const { r, sim } = b; let best = null, s = 1e9; const R = 12 + Math.sqrt(sim.land.areaOf(r.id) / 3.1) * 1.25;
  for (let i = 0; i < 36; i++) { const a = b.rnd() * 6.283, d = 6 + b.rnd() * R, x = r.home.x + Math.cos(a) * d, z = r.home.z + Math.sin(a) * d; if (sim.land.get(x, z) || !sim.claimable(x, z) || !sim.dry(x, z)) continue; let e = 0; for (let q = 0; q < 6.2; q += 1.57) { const o = sim.land.get(x + Math.cos(q) * 4.5, z + Math.sin(q) * 4.5); if (o === r.id) e++; else if (o) e -= .4; } const c = Math.hypot(x - r.x, z - r.z) * .7 + d * .9 - e * 12; if (c < s) { s = c; best = { x, z }; } }
  return best;
}
export function* grow(b) {
  b.say = 'Claiming land'; for (let n = 0; n < 7; n++) { const p = frontier(b); if (!p || !(yield* walk(b, p.x, p.z, 1.6, 'brisk', 25))) return; if (b.rnd() < .2) yield* pause(b, .5 + b.rnd() * 1.5, [b.r.x + b.rnd() - .5, b.r.z + b.rnd() - .5]); yield; }
}
/** The closest cell of a rival that no building protects, of someone who may fairly be raided. */
export function* weak(b) {
  const { r, sim } = b; let best = null, s = 170; const raids = sim.raids || (sim.raids = new Map());
  for (let i = 0; i < 90; i++) {
    const a = b.rnd() * 6.283, d = 20 + b.rnd() * 150, x = r.home.x + Math.cos(a) * d, z = r.home.z + Math.sin(a) * d, o = sim.land.get(x, z); if (i % 20 === 19) yield;
    if (!o || o === r.id || sim.friend(o, r.id) || b.mem.get(o)?.peace || d > s || sim.guard(x, z) || !sim.dry(x, z)) continue; const p = sim.get(o), q = raids.get(o); if (q && q.by !== r.id && q.until > sim.time || isNew(b, p)) continue; s = d; best = { x, z, o };
  }
  return best;
}
export function* raid(b) {
  const { r, sim } = b; const t = yield* weak(b); if (!t) return; b.say = 'Contesting land'; const p = sim.get(t.o); sim.raids.set(t.o, { by: r.id, until: sim.time + 240 });
  if (!(yield* walk(b, t.x, t.z, 1.2, 'jog', 90))) return; if (sim.land.get(r.x, r.z) !== t.o) return;
  if (audience(sim, r, 60) && !p.bot || !p.bot && p.online) { b.speak('warnRaid', p, {}, !!b.about(p.id).hi, .1); yield* pause(b, 18); if (sim.land.get(r.x, r.z) !== t.o || b.about(t.o).peace) return; }
  else if (p.bot && audience(sim, r, 30)) b.speak('warnRaid', p, {}, false, .1);
  // the weapon comes out, so anyone can see what is going on
  stop(r); while (r.speed > .1) yield; b.cmd('weapon', { w: gunFor(b) || 'bat' }); if (!b.cmd('contest').ok) { b.cmd('weapon', { w: null }); return; } while (r.contest) { stop(r); face(r, r.x + Math.sin(sim.time * .7), r.z + Math.cos(sim.time * .7), .05); yield; }
  b.cmd('weapon', { w: null }); if (sim.land.get(t.x, t.z) === r.id) b.mention('won', 60); yield* pause(b, 1);
}
/** The ring of walls round home, with a gate. */
export function ring(b) {
  const { r, sim } = b, h = r.home, shape = b.k.shape, R = { triangle: 26, square: 23, circle: 19 }[shape] || 21, n = shape === 'triangle' ? 3 : shape === 'square' ? 4 : shape === 'circle' ? 12 : 6, o = [], a0 = b.rnd0 * 6.283, V = Array.from({ length: n }, (_, i) => [h.x + Math.cos(a0 + i / n * 6.283) * R, h.z + Math.sin(a0 + i / n * 6.283) * R]), kind = b.k.build >= 1 ? 'wall' : 'palisade';
  const mine = [...sim.builds.values()].filter(k => k.owner === r.id);
  V.forEach((a, i) => { const c = V[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]), at = t => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], add = (kd, s, e) => { const p = at(s), q = at(e), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; o.push({ c: { kind: kd, pts: [p, q], closed: false }, mx, mz, built: mine.some(k => k.pts.length === 2 && Math.hypot((k.pts[0][0] + k.pts[1][0]) / 2 - mx, (k.pts[0][1] + k.pts[1][1]) / 2 - mz) < .6) }); };
    const G = PIECES.gate.len / L; if (i === 0 && G < .9) { add('gate', .5 - G / 2, .5 + G / 2); if (.5 - G / 2 > .12) { add(kind, 0, .5 - G / 2); add(kind, .5 + G / 2, 1); } } else { const m = Math.max(1, Math.round(L / 9)); for (let q = 0; q < m; q++) add(kind, q / m, (q + 1) / m); } });
  return o;
}
export function* walls(b) {
  const { r, sim } = b;
  for (const e of ring(b)) {
    if (e.built || b.badWalls.has(e.mx + ',' + e.mz)) continue; const rich = () => sim.plan({ ...r, x: e.mx, z: e.mz, inv: { wood: 1e9, stone: 1e9 } }, e.c); let p = rich();
    if (p.why) { if (p.spot && sim.claimable(...p.spot) && !sim.land.get(...p.spot)) { b.say = 'Claiming land'; yield* walk(b, p.spot[0], p.spot[1], 1.5, 'brisk', 30); return; } if (p.item && !p.guarded) { const w = sim.land.get(p.item.x, p.item.z); if (!w || w === r.id) { yield* chop(b, p.item); return; } } b.badWalls.add(e.mx + ',' + e.mz); continue; }
    if (r.inv.wood < p.fee.wood || r.inv.stone < p.fee.stone) { if (!(yield* gather(b, Math.max(p.fee.wood, r.inv.wood), Math.max(p.fee.stone, r.inv.stone)))) return; }
    b.say = 'Building'; const a = Math.atan2(r.home.x - e.mx, r.home.z - e.mz); if (!(yield* walk(b, e.mx + Math.sin(a) * 3, e.mz + Math.cos(a) * 3, 2, 'brisk', 45))) { b.badWalls.add(e.mx + ',' + e.mz); continue; }
    stop(r); face(r, e.mx, e.mz, 1); b.cmd('tool', { tool: 'hammer' }); yield* pause(b, 1.4, [e.mx, e.mz]); if (!b.cmd('build', e.c).ok) b.badWalls.add(e.mx + ',' + e.mz); return;
  }
  b.walled = true;
}
export function* mendPiece(b, s) {
  const { r, sim } = b; b.say = 'Repairing'; const a = s.pts[0], c = s.pts[1] || a, x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2, e = Math.atan2(r.home.x - x, r.home.z - z); if (!(yield* walk(b, x + Math.sin(e) * 1.3, z + Math.cos(e) * 1.3, 1.6, 'jog', 60))) return; let miss = 0;
  while (sim.builds.has(s.id) && s.hp < s.max && r.inv.wood + r.inv.stone >= 1) { stop(r); if (r.tool !== 'hammer') b.cmd('tool', { tool: 'hammer' }); face(r, x, z, .2); if (r.busy <= 0 && !b.cmd('act').ok && ++miss > 30) return; yield; }
}
export { outline };
