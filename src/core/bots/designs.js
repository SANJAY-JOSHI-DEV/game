// Six houses of one-metre blocks, our own shapes. Cells are [u, v, up, kind] in the house's own frame: u across, v from back (0) to front.
// `kind` is one of the nine blocks paid with wood and stone; doors, chests and furnaces are furniture added afterwards.
const ring = (w, d) => { const o = []; for (let u = 0; u < w; u++) o.push([u, 0]); for (let v = 1; v < d; v++) o.push([w - 1, v]); for (let u = w - 2; u >= 0; u--) o.push([u, d - 1]); for (let v = d - 2; v > 0; v--) o.push([0, v]); return o; };
/** Walls of height h from level y; `kind(u, v, up)` returns null for an opening. */
function walls(o, w, d, y, h, kind) { for (let up = 0; up < h; up++) for (const [u, v] of ring(w, d)) { const k = kind(u, v, up); if (k) o.push([u, v, y + up, k]); } }
/** A flat cover, from the edge (which rests on the walls) inwards. */
function cover(o, w, d, y, kind, u0 = 0, v0 = 0) { for (let n = 0; 2 * n < Math.min(w, d); n++) for (const [u, v] of ring(w - 2 * n, d - 2 * n)) if (!o.some(c => c[0] === u0 + u + n && c[1] === v0 + v + n && c[2] === y)) o.push([u0 + u + n, v0 + v + n, y, kind]); }
const corner = (u, v, w, d) => (u === 0 || u === w - 1) && (v === 0 || v === d - 1);
const simple = (w, d, door, wall, post, top, windows) => { const o = []; walls(o, w, d, 0, 3, (u, v, y) => u === door && v === d - 1 && y < 2 ? null : y === 1 && windows.some(q => q[0] === u && q[1] === v) ? 'glass' : corner(u, v, w, d) || post?.(u, v) ? (wall === 'stone' ? 'brick' : 'log') : wall); cover(o, w, d, 3, top); return o; };
export const DESIGNS = {
  cabin: () => ({ name: 'log cabin', hi: 'लकड़ी की झोपड़ी', w: 5, d: 5, door: [2, 4, 0], cells: simple(5, 5, 2, 'planks', null, 'thatch', [[0, 2], [4, 2], [2, 0]]), chest: [1, 1, 0], furnace: [3, 1, 0], lamps: [[1, 3, 2]] }),
  long: () => ({ name: 'long house', hi: 'लंबा घर', w: 9, d: 5, door: [3, 4, 0], cells: simple(9, 5, 3, 'plaster', u => u === 4, 'planks', [[2, 0], [6, 0], [6, 4], [0, 2], [8, 2]]), chest: [1, 1, 0], furnace: [7, 1, 0], lamps: [[1, 3, 2], [7, 3, 2]] }),
  stone: () => ({ name: 'stone house', hi: 'पत्थर का घर', w: 6, d: 5, door: [2, 4, 0], cells: simple(6, 5, 2, 'stone', null, 'roof', [[0, 2], [5, 2], [4, 4], [3, 0]]), chest: [1, 1, 0], furnace: [4, 1, 0], lamps: [[1, 3, 2]] }),
  tower: () => {
    const o = []; walls(o, 5, 5, 0, 3, (u, v, y) => u === 2 && v === 4 && y < 2 ? null : y === 1 && (u === 2 || v === 2) ? 'glass' : corner(u, v, 5, 5) ? 'brick' : 'stone'); cover(o, 5, 5, 3, 'planks');
    for (const [u, v] of ring(5, 5)) if ((u + v) % 2 === 0) o.push([u, v, 4, 'brick']); for (const u of [0, 4]) for (const v of [0, 4]) o.push([u, v, 5, 'lamp']);
    return { name: 'watch tower', hi: 'पहरे की मीनार', w: 5, d: 5, door: [2, 4, 0], cells: o, chest: [1, 1, 0], furnace: [3, 1, 0], lamps: [[1, 3, 2]], ladder: { u: 2, v: -1, h: 4 } };
  },
  yard: () => {
    const o = []; walls(o, 9, 9, 0, 2, (u, v) => v === 8 && (u === 3 || u === 4) ? null : v === 8 && (u === 2 || u === 5) ? 'log' : 'stone');
    o.push([2, 8, 2, 'log'], [5, 8, 2, 'log'], [3, 8, 2, 'planks'], [4, 8, 2, 'planks'], [2, 8, 3, 'lamp'], [5, 8, 3, 'lamp']);
    // a roofed corner inside, against the back wall
    for (let u = 0; u <= 4; u++) o.push([u, 0, 2, 'planks']); for (let v = 1; v <= 3; v++) o.push([0, v, 2, 'planks']); for (let up = 0; up < 3; up++) o.push([4, 3, up, 'log']); cover(o, 5, 4, 3, 'thatch');
    return { name: 'walled yard', hi: 'दीवार वाला आँगन', w: 9, d: 9, door: [3, 8, 0], open: true, cells: o, chest: [1, 1, 0], furnace: [3, 1, 0], lamps: [[1, 3, 2]] };
  },
  stilt: () => {
    const o = []; for (const u of [0, 4]) for (const v of [0, 3]) o.push([u, v, 0, 'log']); cover(o, 5, 4, 1, 'planks');
    walls(o, 5, 4, 2, 2, (u, v, y) => u === 2 && v === 3 ? null : y === 0 && (u === 0 || u === 4) && v === 1 ? 'glass' : corner(u, v, 5, 4) ? 'log' : 'planks'); cover(o, 5, 4, 4, 'thatch'); o.push([2, 4, 0, 'planks']);
    return { name: 'stilt hut', hi: 'खंभों वाली कुटिया', w: 5, d: 5, door: [2, 3, 2], posts: true, cells: o, chest: [1, 1, 2], furnace: [3, 1, 2], lamps: [[1, 2, 3]] };
  },
};
/** Local (u, v) to world x, z for a house centred on (x, z) and turned `rot` quarter turns (its front looks towards facing `rot`). */
export function toWorld(h, D, u, v) { const a = u - (D.w >> 1), b = v - (D.d >> 1), [p, q] = [[a, b], [b, -a], [-a, -b], [-b, a]][h.rot]; return [h.x + p, h.z + q]; }
