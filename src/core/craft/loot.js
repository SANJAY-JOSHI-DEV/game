// Chests that come with the world, one beside each village and landmark. Spot and contents follow from the place alone.
import { PLACES, hash } from '../world.js';
export function lootSpots(sim) {
  const o = [];
  PLACES.forEach((p, n) => {
    for (let k = 0; k < 160; k++) {
      const a = hash(n, k, 4100) * 6.283, R = 3 + k * .12, x = Math.floor(p.x + Math.cos(a) * R), z = Math.floor(p.z + Math.sin(a) * R);
      const h = [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]].map(([u, v]) => sim.g.raw(x + u, z + v)); if (h[4] < .8 || Math.max(...h) - Math.min(...h) > .25 || sim.clearance(x + .5, z + .5) < 1.3) continue;
      o.push({ x, y: Math.round(h[4]), z, n }); break;
    }
  });
  return o;
}
const POOL = [['planks', 8, 24], ['stick', 4, 12], ['cobble', 8, 20], ['coal', 3, 10], ['iron', 1, 5], ['gold', 1, 2], ['glass', 4, 10], ['lantern', 1, 2], ['bricks', 6, 16], ['red', 4, 12], ['blue', 4, 12], ['ladder', 3, 8], ['door', 1, 2], ['pick_stone', 1, 1], ['axe_stone', 1, 1], ['shovel_iron', 1, 1]];
/** [slot, item, count] for one filling of chest `n`. */
export function lootFor(n, round) { return Array.from({ length: 4 + (hash(n, round, 4200) * 4 | 0) }, (_, i) => { const [k, a, b] = POOL[hash(n * 31 + i, round, 4300) * POOL.length | 0]; return [(i * 7 + n * 3) % 27, k, a + (hash(n * 17 + i, round, 4400) * (b - a + 1) | 0)]; }); }
