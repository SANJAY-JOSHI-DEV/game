// Two kinds of path. Far: A* over 6 m cells (cells are judged once and cached; walls are checked live, paths and bridges are cheaper).
// Near: A* over 1 m cells that sees trees, boulders, blocks and cars. Both run a little per step, so a search never stalls a frame.
import { inWorld, BRIDGES, pathDist } from './world.js';
import { INFO } from './blocks.js';
const S = 6, N = 400, key = (i, j) => (i + N / 2) * N + j + N / 2; export const cell = v => Math.floor(v / S);
/** A small binary heap of [priority, value]. */
function heap() {
  const H = [], f = [];
  return {
    get size() { return H.length; },
    push(k, v) { let c = H.length; H.push(k); f.push(v); while (c) { const p = (c - 1) >> 1; if (f[p] <= f[c]) break; [f[p], f[c]] = [f[c], f[p]]; [H[p], H[c]] = [H[c], H[p]]; c = p; } },
    pop() { const k = H[0], a = H.pop(), b = f.pop(); if (H.length) { H[0] = a; f[0] = b; let c = 0; for (;;) { let m = c, l = 2 * c + 1; if (l < H.length && f[l] < f[m]) m = l; if (++l < H.length && f[l] < f[m]) m = l; if (m === c) break; [f[m], f[c]] = [f[c], f[m]]; [H[m], H[c]] = [H[c], H[m]]; c = m; } } return k; },
  };
}
export class Nav {
  constructor(sim) { this.sim = sim; this.cost = new Float32Array(N * N); }
  base(i, j) {
    const k = key(i, j); if (this.cost[k]) return this.cost[k]; const x = (i + .5) * S, z = (j + .5) * S, g = this.sim.g; let c = 1; if (!inWorld(x, z)) c = 99; else if (!g.onDeck(x, z)) { const h = g.raw(x, z), a = g.raw(x + 2.4, z), b = g.raw(x, z + 2.4), s = Math.hypot(a - h, b - h) / 2.4; if (h < -.1) c = 99; else if (s > .95) c = 99; else c = 1 + s * 1.6 + (h < .35 ? .5 : 0) - (pathDist(x, z) < 2.5 ? .4 : 0); }
    return this.cost[k] = c;
  }
  blocked(r, i, j, a, b) { const x0 = (i + .5) * S, z0 = (j + .5) * S, x1 = (a + .5) * S, z1 = (b + .5) * S, sim = this.sim; for (let t = 1; t <= 4; t++) { const x = x0 + (x1 - x0) * t / 4, z = z0 + (z1 - z0) * t / 4; for (const [l, s] of sim.segs(x, z)) { if (s.hold && s.y0 > sim.g.raw(x, z) + 1.4) continue; if (l[5] && (s.owner === r.id || sim.friend(s.owner, r.id))) continue; if (cross(x0, z0, x1, z1, l)) return true; } } return false; }
  /** A search for way points to (tx, tz). `step(n)` looks at n more cells and returns undefined while unfinished, else the path or null. */
  search(r, tx, tz, max = 4200) {
    const i0 = cell(r.x), j0 = cell(r.z), i1 = cell(tx), j1 = cell(tz), H = heap(), g = new Map(), from = new Map(), done = new Set(), h = (i, j) => Math.hypot(i - i1, j - j1) * .8;
    const s = key(i0, j0); g.set(s, 0); from.set(s, -1); H.push(s, h(i0, j0)); let n = 0, best = s, bh = h(i0, j0), hit = false;
    const end = () => { if (!hit && bh > 3) return null; const o = []; for (let k = best; k !== -1; k = from.get(k)) o.push([(Math.floor(k / N) - N / 2 + .5) * S, (k % N - N / 2 + .5) * S]); o.reverse(); o.shift(); if (!o.length) return hit ? [[tx, tz]] : null; if (hit) o[o.length - 1] = [tx, tz]; return o; };
    return {
      step: (budget = 50) => {
        if (i0 === i1 && j0 === j1) return [[tx, tz]];
        while (H.size && n < max && budget-- > 0) {
          n++; const k = H.pop(); if (done.has(k)) continue; done.add(k); const i = Math.floor(k / N) - N / 2, j = k % N - N / 2, e = h(i, j); if (e < bh) { bh = e; best = k; } if (i === i1 && j === j1) { hit = true; best = k; return end(); }
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = i + a, v = j + b; if (Math.abs(u) > N / 2 - 2 || Math.abs(v) > N / 2 - 2) continue; const q = key(u, v); if (done.has(q)) continue; const c = this.base(u, v); if (c > 50 && !(u === i1 && v === j1)) continue; if (a && b && (this.base(i + a, j) > 50 || this.base(i, j + b) > 50)) continue; const w = g.get(k) + Math.min(c, 3) * (a && b ? 1.414 : 1); if (g.has(q) && g.get(q) <= w) continue; if (this.blocked(r, i, j, u, v)) continue; g.set(q, w); from.set(q, k); H.push(q, w + h(u, v)); }
        }
        return H.size && n < max ? undefined : end();
      },
    };
  }
  /** The whole search at once. */
  find(r, tx, tz, max) { const q = this.search(r, tx, tz, max); let p; while ((p = q.step(1e9)) === undefined); return p; }
}
const cross = (ax, az, bx, bz, l) => { const f = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return f(ax, az, bx, bz, l[0], l[1]) * f(ax, az, bx, bz, l[2], l[3]) < 0 && f(l[0], l[1], l[2], l[3], ax, az) * f(l[0], l[1], l[2], l[3], bx, bz) < 0; };

/** The height someone stands at after stepping from height `y` to (x, z), or null when the way is shut. A friend's door counts as open. */
export function footing(sim, r, x, z, y, up = 1.6) {
  if (!inWorld(x, z) || !sim.dry(x, z)) return null; const Y = sim.floorAt(x, z, y + up); if (Y - y > up || y - Y > 2.6) return null;
  if (sim.carGap(x, z, { y: Y }) < 0) return null;
  // nobody steps down into a deep hole; whoever stands in one may still walk about in it
  if (y - Y > 1.1 && sim.g.holes.floor(x, z) !== null) return null;
  if (sim.clearance(x, z, r, Y + .56, Y + 1.72) >= -.02) return Y;
  const d = sim.blocks.get(Math.floor(x), Math.floor(Y + .6), Math.floor(z)); return d && INFO[d.t].base === 'door' && sim.friend(d.o, r.id) ? Y : null;
}
/** Round trees, rocks, blocks and water to a spot up to about 30 m away. Same `step` form as the far search. Returns the closest way it found. */
export function nearSearch(sim, r, tx, tz, max = 1300) {
  const ox = Math.floor(r.x), oz = Math.floor(r.z), H = heap(), seen = new Map(), id = (i, j) => (i + 64) * 128 + j + 64, gi = Math.floor(tx) - ox, gj = Math.floor(tz) - oz, h = (i, j) => Math.hypot(i - gi, j - gj);
  const start = { i: 0, j: 0, y: r.y, g: 0, from: null, done: false }; seen.set(id(0, 0), start); H.push(start, h(0, 0)); let best = start, bh = h(0, 0), n = 0;
  const end = () => { if (best === start) return null; const o = []; for (let k = best; k !== start; k = k.from) o.push([ox + k.i + .5, oz + k.j + .5]); o.reverse(); if (bh < .5) o[o.length - 1] = [tx, tz];
    // from the edge of a cell the first leg may clip a corner: go by the middle of the own cell then
    const [a, b] = o[0]; let y = r.y; for (let t = .25; t <= 1 && y !== null; t += .25) y = footing(sim, r, r.x + (a - r.x) * t, r.z + (b - r.z) * t, y, .6); if (y === null) o.unshift([ox + .5, oz + .5]); return o; };
  return {
    step: (budget = 22) => {
      while (H.size && n < max && budget-- > 0) {
        const k = H.pop(); if (k.done) continue; k.done = true; n++; const e = h(k.i, k.j); if (e < bh) { bh = e; best = k; } if (e < 1) { best = k; bh = 0; return end(); }
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          if (!a && !b) continue; const i = k.i + a, j = k.j + b; if (Math.abs(i) > 34 || Math.abs(j) > 34) continue; const q = id(i, j); let c = seen.get(q); if (c?.done) continue; const step = a && b ? 1.414 : 1; if (c && c.g <= k.g + step) continue;
          const y = footing(sim, r, ox + i + .5, oz + j + .5, k.y); if (y === null) continue; if (a && b && (footing(sim, r, ox + k.i + a + .5, oz + k.j + .5, k.y) === null || footing(sim, r, ox + k.i + .5, oz + k.j + b + .5, k.y) === null)) continue;
          const g = k.g + step + (y - k.y > .55 ? 2.5 : 0); if (!c) seen.set(q, c = {}); Object.assign(c, { i, j, y, g, from: k, done: false }); H.push(c, g + h(i, j) * 1.15);
        }
      }
      return H.size && n < max ? undefined : end();
    },
  };
}
export { BRIDGES };
