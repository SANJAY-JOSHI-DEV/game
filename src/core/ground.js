// Ground everyone stands on: streamed tiles + player terrain edits + bridge and floor decks.
import { TILE, height, groundTile, scatterTile, looseTile, deck, lerp } from './world.js';
import { Holes } from './holes.js';
export const tkey = (tx, tz) => (tx + 4096) * 8192 + tz + 4096;
export const LIMIT = 6;                                               // metres a player may dig or raise
export class Ground {
  constructor() { this.tiles = new Map(); this.verts = new Map(); this.items = new Map(); this.lying = new Map(); this.edits = new Map(); this.floors = []; this.version = 0; this.holes = new Holes((x, z) => this.raw(x, z)); }
  put(t) {
    const e = this.edits, w = TILE + 1; if (e.size) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const d = this.delta(t.tx * TILE + i, t.tz * TILE + j); if (d) { t.H[j * w + i] += d; if (i < TILE && j < TILE) this.bare(t, i, j, d); } }
    this.tiles.set(tkey(t.tx, t.tz), t); return t;
  }
  bare(t, i, j, d) { const k = Math.min(1, Math.abs(d) * 3), q = (j * TILE + i) * 4; t.C[q] = Math.max(t.C[q], 235 * k); t.C[q + 1] *= 1 - k; t.C[q + 3] *= 1 - k; }
  load(tx, tz) { return this.tiles.get(tkey(tx, tz)) || this.put(groundTile(tx, tz)); }
  trees(tx, tz) { const k = tkey(tx, tz); let l = this.items.get(k); if (!l) this.items.set(k, l = scatterTile(tx, tz)); return l; }
  loose(tx, tz) { const k = tkey(tx, tz); let l = this.lying.get(k); if (!l) this.lying.set(k, l = looseTile(tx, tz, this.trees(tx, tz))); return l; }
  delta(ix, iz) { const e = this.edits.get(tkey(Math.floor(ix / TILE), Math.floor(iz / TILE))); return e ? e[(iz & 63) * 64 + (ix & 63)] : 0; }
  /** The height at a whole-metre corner, worked out once: what a tile holds, without building the tile. */
  vert(i, j) {
    const k = tkey(i >> 6, j >> 6); let a = k === this.vk ? this.va : this.verts.get(k); if (!a) this.verts.set(k, a = new Float32Array(4096).fill(NaN)); this.vk = k; this.va = a;
    const q = (j & 63) << 6 | i & 63; let h = a[q]; if (h !== h) { a[q] = height(i, j); h = a[q]; } return h;
  }
  /** Terrain only. Uses loaded tiles; where nothing is loaded, the same corners, so a server stands where a phone does. */
  raw(x, z) {
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), t = this.tiles.get(tkey(tx, tz)), i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j;
    if (t) { const w = TILE + 1, q = (j - tz * TILE) * w + i - tx * TILE, H = t.H; return lerp(lerp(H[q], H[q + 1], f), lerp(H[q + w], H[q + w + 1], f), g); }
    let h = lerp(lerp(this.vert(i, j), this.vert(i + 1, j), f), lerp(this.vert(i, j + 1), this.vert(i + 1, j + 1), f), g); if (this.edits.size) h += lerp(lerp(this.delta(i, j), this.delta(i + 1, j), f), lerp(this.delta(i, j + 1), this.delta(i + 1, j + 1), f), g); return h;
  }
  /** Walking surface: bridge deck, built floor or terrain. With `max`, upper floors of ready-made places count as far as they are not above it. */
  at(x, z, max) {
    const d = deck(x, z, max); if (d !== null && !(d > max + .6 && this.raw(x, z) < 0)) /* below a bridge is the river */ return d; if (this.holes.size) { const q = this.holes.floor(x, z, max); if (q !== null) return q; } const h = this.raw(x, z);
    for (const f of this.floors) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && f.y > h - .05 && inside(f.pts, x, z)) return f.y; return h;
  }
  /** Like `at`, but someone in a tunnel or a cellar stays down there: nothing above `max` counts inside a dug column. */
  floor(x, z, max) { return this.at(x, z, max); }
  onDeck(x, z) { return deck(x, z) !== null; }
  /** Digs, raises, smooths or levels a round patch. `ok(x,z)` is the permission check per vertex. Returns the touched box. */
  edit(x, z, r, mode, amt, ok) {
    const x0 = Math.ceil(x - r), x1 = Math.floor(x + r), z0 = Math.ceil(z - r), z1 = Math.floor(z + r), set = []; const mid = this.raw(x, z); let n = 0;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const q = 1 - ((i - x) ** 2 + (j - z) ** 2) / (r * r); if (q <= 0 || this.holes.size && this.holes.near(i, j, 1.5) || !ok(i, j)) continue; const k = q * q * (3 - 2 * q), h = this.raw(i, j); let d = 0;
      if (mode === 'dig') d = -amt * k; else if (mode === 'raise') d = amt * k; else if (mode === 'level') d = (mid - h) * k * .6; else d = ((this.raw(i + 1, j) + this.raw(i - 1, j) + this.raw(i, j + 1) + this.raw(i, j - 1)) / 4 - h) * k;
      const o = this.delta(i, j), v = Math.max(-LIMIT, Math.min(LIMIT, o + d)); if (Math.abs(v - o) > 1e-4) set.push(i, j, v - o);
    }
    for (let q = 0; q < set.length; q += 3) { this.shift(set[q], set[q + 1], set[q + 2]); n++; }
    if (n) this.version++; return n ? { x0, z0, x1, z1 } : null;
  }
  shift(i, j, d) {
    const tx = Math.floor(i / TILE), tz = Math.floor(j / TILE), k = tkey(tx, tz); let e = this.edits.get(k); if (!e) this.edits.set(k, e = new Float32Array(4096)); const q = (j & 63) * 64 + (i & 63); e[q] += d;
    for (const a of (i & 63) ? [tx] : [tx, tx - 1]) for (const b of (j & 63) ? [tz] : [tz, tz - 1]) { const t = this.tiles.get(tkey(a, b)); if (!t) continue; const u = i - a * TILE, v = j - b * TILE; t.H[v * 65 + u] += d; if (u < TILE && v < TILE) this.bare(t, u, v, e[q]); }
  }
  save() { return [...this.edits].map(([k, e]) => { const o = []; for (let i = 0; i < 4096; i++) if (Math.abs(e[i]) > .004) o.push(i, Math.round(e[i] * 100)); return [k, o]; }).filter(e => e[1].length); }
  restore(l) { for (const [k, o] of l || []) { const e = new Float32Array(4096); for (let i = 0; i < o.length; i += 2) e[o[i] & 4095] = Math.max(-LIMIT, Math.min(LIMIT, o[i + 1] / 100)); this.edits.set(+k, e); } }
}
export function inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
