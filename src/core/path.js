// A* over 6 m cells. Cells are judged once and cached; walls are checked live, so bots walk round new buildings and over bridges.
import { inWorld, BRIDGES, pathDist } from './world.js';
const S = 6, N = 400, key = (i, j) => (i + N / 2) * N + j + N / 2; export const cell = v => Math.floor(v / S);
export class Nav {
  constructor(sim) { this.sim = sim; this.cost = new Float32Array(N * N); this.g = new Float32Array(N * N); this.from = new Int32Array(N * N); this.mark = new Uint32Array(N * N); this.done = new Uint32Array(N * N); this.run = 0; this.v = -1; }
  base(i, j) {
    const k = key(i, j); if (this.cost[k]) return this.cost[k]; const x = (i + .5) * S, z = (j + .5) * S, g = this.sim.g; let c = 1; if (!inWorld(x, z)) c = 99; else if (!g.onDeck(x, z)) { const h = g.raw(x, z), a = g.raw(x + 2.4, z), b = g.raw(x, z + 2.4), s = Math.hypot(a - h, b - h) / 2.4; if (h < -.1) c = 99; else if (s > .95) c = 99; else c = 1 + s * 1.6 + (pathDist(x, z) < 2 ? -.35 : 0); }
    return this.cost[k] = c;
  }
  blocked(r, i, j, a, b) { const x0 = (i + .5) * S, z0 = (j + .5) * S, x1 = (a + .5) * S, z1 = (b + .5) * S, sim = this.sim; for (let t = 1; t <= 4; t++) { const x = x0 + (x1 - x0) * t / 4, z = z0 + (z1 - z0) * t / 4; for (const [l, s] of sim.segs(x, z)) { if (s.hold && s.y0 > sim.g.raw(x, z) + 1.4) continue; if (l[5] && (s.owner === r.id || sim.friend(s.owner, r.id))) continue; if (cross(x0, z0, x1, z1, l)) return true; } } return false; }
  /** Returns way points [[x,z],...] or null. `max` bounds the work so one search can never stall a frame. */
  find(r, tx, tz, max = 5200) {
    if (this.v !== this.sim.g.version) { this.v = this.sim.g.version; } let i0 = cell(r.x), j0 = cell(r.z); const i1 = cell(tx), j1 = cell(tz), R = ++this.run, H = [], f = []; if (i0 === i1 && j0 === j1) return [[tx, tz]];
    const push = (k, v) => { let c = H.length; H.push(k); f.push(v); while (c) { const p = (c - 1) >> 1; if (f[p] <= f[c]) break; [f[p], f[c]] = [f[c], f[p]]; [H[p], H[c]] = [H[c], H[p]]; c = p; } }, pop = () => { const k = H[0], a = H.pop(), b = f.pop(); if (H.length) { H[0] = a; f[0] = b; let c = 0; for (;;) { let m = c, l = 2 * c + 1; if (l < H.length && f[l] < f[m]) m = l; if (++l < H.length && f[l] < f[m]) m = l; if (m === c) break; [f[m], f[c]] = [f[c], f[m]]; [H[m], H[c]] = [H[c], H[m]]; c = m; } } return k; };
    const h = (i, j) => Math.hypot(i - i1, j - j1) * .9, s = key(i0, j0); this.g[s] = 0; this.mark[s] = R; this.from[s] = -1; push(s, h(i0, j0)); let n = 0, best = s, bh = h(i0, j0), hit = false;
    while (H.length && n++ < max) {
      const k = pop(); if (this.done[k] === R) continue; this.done[k] = R; const i = Math.floor(k / N) - N / 2, j = k % N - N / 2, e = h(i, j); if (e < bh) { bh = e; best = k; } if (i === i1 && j === j1) { hit = true; best = k; break; }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = i + a, v = j + b; if (Math.abs(u) > N / 2 - 2 || Math.abs(v) > N / 2 - 2) continue; const q = key(u, v); if (this.done[q] === R) continue; const c = this.base(u, v); if (c > 50 && !(u === i1 && v === j1)) continue; if (a && b && (this.base(i + a, j) > 50 || this.base(i, j + b) > 50)) continue; const w = this.g[k] + Math.min(c, 3) * (a && b ? 1.414 : 1); if (this.mark[q] === R && this.g[q] <= w) continue; if (this.blocked(r, i, j, u, v)) continue; this.mark[q] = R; this.g[q] = w; this.from[q] = k; push(q, w + h(u, v)); }
    }
    if (!hit && bh > 3) return null; const o = []; for (let k = best; k !== -1; k = this.from[k]) o.push([(Math.floor(k / N) - N / 2 + .5) * S, (k % N - N / 2 + .5) * S]); o.reverse(); o.shift(); if (!o.length) return null; if (hit) o[o.length - 1] = [tx, tz]; return o;
  }
}
const cross = (ax, az, bx, bz, l) => { const f = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return f(ax, az, bx, bz, l[0], l[1]) * f(ax, az, bx, bz, l[2], l[3]) < 0 && f(l[0], l[1], l[2], l[3], ax, az) * f(l[0], l[1], l[2], l[3], bx, bz) < 0; };
export { BRIDGES };
