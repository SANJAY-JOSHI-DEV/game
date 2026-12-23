// Ready parts that go up in one tap. A part is a list of cells in its own space: x to the right, y up,
// z away from the builder. `item` pays for the cell; `#planks` means planks of any kind.
import { FACE } from '../blocks.js';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const grid = (xs, ys, zs, item) => xs.flatMap(x => ys.flatMap(y => zs.map(z => [x, y, z, typeof item === 'function' ? item(x, y, z) : item]))).filter(c => c[3]);
/** A door is two cells and one item; `half` marks the upper one, which costs nothing. */
const door = (x, y, z) => [[x, y, z, 'door'], [x, y + 1, z, 'door', 0, true]];
const W = 'planks', S = 'cobble';
const wall = item => grid(range(-2, 2), [0, 1, 2], [0], item);
function cabin() {
  const edge = (x, z) => x === -2 || x === 2 || z === 0 || z === 4;
  const shell = grid(range(-2, 2), [0, 1, 2], range(0, 4), (x, y, z) => !edge(x, z) || x === 0 && z === 0 && y < 2 ? null : y === 1 && (Math.abs(x) === 2 && z === 2 || x === 0 && z === 4) ? 'glass' : W);
  return [...shell, ...door(0, 0, 0), ...grid(range(-2, 2), [3], range(0, 4), 'slab')];
}
export const PARTS = {
  wall: { name: 'Wall', cells: wall(W) },
  stonewall: { name: 'Stone wall', cells: wall(S) },
  window: { name: 'Window wall', cells: wall((x, y) => y === 1 && Math.abs(x) === 1 ? 'glass' : W) },
  doorway: { name: 'Door wall', cells: [...wall((x, y) => x === 0 && y < 2 ? null : W), ...door(0, 0, 0)] },
  floor: { name: 'Floor', cells: grid(range(-2, 2), [0], range(0, 4), 'slab') },
  roof: { name: 'Roof', cells: grid(range(-2, 2), [3], range(0, 4), 'slab') },
  stairs: { name: 'Stairs', cells: range(0, 2).flatMap(z => [...range(0, z - 1).map(y => [0, y, z, W]), [0, z, z, 'stairs', 2]]) },
  gate: { name: 'Gate', cells: [...grid([-2, 1], [0, 1], [0], S), ...door(-1, 0, 0), ...door(0, 0, 0), ...grid(range(-2, 1), [2], [0], S)] },
  tower: { name: 'Watch tower', cells: [...grid([-1, 1], range(0, 3), [1, 3], S), ...grid([0], range(0, 4), [1], S), ...range(0, 4).map(y => [0, y, 0, 'ladder', 2]), ...grid(range(-1, 1), [4], range(1, 3), (x, y, z) => x === 0 && z === 1 ? null : W), ...grid([-1, 1], [5], [1, 3], 'fence')] },
  cabin: { name: 'Small cabin', cells: cabin() },
  bridge: { name: 'Bridge', cells: [...grid([-1, 0, 1], [0], range(0, 7), 'slab'), ...grid([-1, 1], [1], range(0, 7), 'fence')] },
  lamppost: { name: 'Lamp post', cells: [[0, 0, 0, 'fence'], [0, 1, 0, 'fence'], [0, 2, 0, 'lantern']] },
};
/** The cells in the world for a part set down at (x, y, z) facing f: [x, y, z, item, facing, free], lowest first. */
export function layout(id, x, y, z, f = 0) {
  const [fx, fz] = FACE[f & 3];
  return PARTS[id].cells.map(([a, b, d, item, turn = 0, free = false]) => [x + a * fz + d * fx, y + b, z - a * fx + d * fz, item, (f + turn) & 3, free]).sort((p, q) => p[1] - q[1]);
}
/** What a list of cells costs: { item: count }. */
export function cost(cells) { const n = {}; for (const c of cells) if (!c[5]) { const k = c[3] === 'planks' ? '#planks' : c[3]; n[k] = (n[k] || 0) + 1; } return n; }
