// The ready-made places: a bot takes a free one by holding its flag, goes back for what it brings in, and a raider
// may try for somebody else's. The same orders as people send, and never more than a couple, so places stay for others.
import { HOLDS } from '../holds.js';
import { walk, pause, face, stop, dist } from './move.js';
import { bag } from './gather.js';
import { isNew, audience } from './social.js';
import { gunFor } from './fight.js';
const room = b => b.k.raid > .2 || b.k.build > 1 ? 2 : 1;
const mine = b => b.sim.sys.holds.mine(b.r.id);
/** The place to go for next: the nearest free one, or for a raider a rival's who has been about long enough. */
export function prize(b) {
  const { r, sim } = b, T = sim.sys.holds; if (mine(b).length >= room(b)) return null; let best = null, bd = 450;
  for (const h of HOLDS) {
    if ((b.bad.get(h.id) ?? 0) > sim.time) continue; const o = T.owner(h.id); let d = Math.hypot(h.x - r.x, h.z - r.z);
    if (o) { const p = sim.get(o); if (b.k.raid <= .2 || !p || sim.friend(o, r.id) || isNew(b, p) || b.about(o).peace || sim.shielded(o)) continue; d += 150; }
    // one that another bot is already walking to is left to it
    if (sim.list.some(p => p !== r && p.bot?.goal?.hold === h.id)) continue; if (d < bd) { bd = d; best = h; }
  }
  return best;
}
export function* takeOver(b, g) {
  const { r, sim } = b, h = prize(b); if (!h) return; g.hold = h.id; b.bad.set(h.id, sim.time + 400); b.say = 'Taking a place';
  const [x, z] = h.flag; if (!(yield* walk(b, x, z, 2.2, 'jog', 200))) return; stop(r); face(r, h.x, h.z, 1);
  const o = sim.sys.holds.owner(h.id), p = o && sim.get(o); if (p && (!p.bot || audience(sim, r, 60))) { b.speak('warnRaid', p, {}, !p.bot && !!b.about(p.id).hi, .1); yield* pause(b, p.bot ? 4 : 15); }
  if (o) { if (p?.online && b.about(o).peace) return; b.cmd('weapon', { w: gunFor(b) || 'bat' }); }
  const t = sim.time; while (sim.time - t < 40) { const q = b.cmd('hold_take', { id: h.id }); if (!q.ok || q.done) break; stop(r); yield; yield; }
  b.cmd('weapon', { w: null }); yield* pause(b, 1.5, [h.x, h.z]);
}
/** An own place with something waiting. */
export const due = b => mine(b).find(h => b.sim.sys.holds.stock(h.id) >= 4 && bag(b).some(s => !s));
export function* visit(b) {
  const h = due(b); if (!h) return; b.say = 'Looking after my place'; const [x, z] = h.flag; if (!(yield* walk(b, x, z, 3, 'jog', 200))) return; yield* pause(b, 3, [h.x, h.z]);
}
export { dist };
