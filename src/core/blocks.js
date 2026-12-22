// One-metre building blocks on a world grid: storage, support, collision and ray casting. No permissions here; the sim checks those.
export const BLOCKS = {
  planks: { name: 'Planks', wood: 1 }, log: { name: 'Log', wood: 2 }, stone: { name: 'Stone', stone: 1 }, brick: { name: 'Cut stone', stone: 2 }, plaster: { name: 'Plaster', wood: 1, stone: 1 },
  roof: { name: 'Roof tile', stone: 1 }, thatch: { name: 'Thatch', wood: 1 }, glass: { name: 'Window', stone: 2 }, lamp: { name: 'Lamp', wood: 1, stone: 1 },
};
export const KINDS = Object.keys(BLOCKS), CH = 16, YMIN = -40, YMAX = 400;
const fl = Math.floor;
export const chunkKey = (x, z) => (fl(x / CH) + 2048) * 4096 + fl(z / CH) + 2048, cellKey = (x, y, z) => ((x & 15) * 16 + (z & 15)) * 512 + y - YMIN;
export class Blocks {
  constructor() { this.map = new Map(); this.count = new Map(); this.size = 0; }
  chunk(x, z) { return this.map.get(chunkKey(x, z)); }
  get(x, y, z) { return y < YMIN || y > YMAX ? undefined : this.map.get(chunkKey(x, z))?.get(cellKey(x, y, z)); }
  /** b = { t: kind, o: owner id, h: hits taken } */
  set(x, y, z, b) { const k = chunkKey(x, z); let m = this.map.get(k); if (!m) this.map.set(k, m = new Map()); const c = cellKey(x, y, z), old = m.get(c); if (old) this.bump(old.o, -1); else this.size++; m.set(c, b); this.bump(b.o, 1); }
  del(x, y, z) { const k = chunkKey(x, z), m = this.map.get(k), c = cellKey(x, y, z), b = m?.get(c); if (!b) return null; m.delete(c); this.size--; this.bump(b.o, -1); if (!m.size) this.map.delete(k); return b; }
  bump(o, n) { this.count.set(o, (this.count.get(o) || 0) + n); }
  /** Every block of a chunk as [x, y, z, block]. */
  *list(k) { const m = this.map.get(k), cx = (fl(k / 4096) - 2048) * CH, cz = (k % 4096 - 2048) * CH; if (m) for (const [c, b] of m) { const y = c % 512 + YMIN, q = fl(c / 512); yield [cx + (q >> 4), y, cz + (q & 15), b]; } }
  /** Highest block top at or below `max` under a round footprint, or -Infinity. */
  top(x, z, max, r = .22) {
    let t = -Infinity; if (!this.size) return t; for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) { const m = this.chunk(i, j); if (!m) continue; const dx = Math.max(i - x, 0, x - i - 1), dz = Math.max(j - z, 0, z - j - 1); if (dx * dx + dz * dz > r * r) continue; for (let y = fl(max + 1e-6) - 1, n = 0; n < 48 && y >= YMIN; y--, n++) if (m.has(cellKey(i, y, j))) { if (y + 1 > t) t = y + 1; break; } } return t;
  }
  /** Lowest block underside above `min`, or Infinity: what a jumping head bumps into. */
  roof(x, z, min, r = .22) { let t = Infinity; if (!this.size) return t; for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) { const m = this.chunk(i, j); if (m) for (let y = Math.ceil(min - 1e-6), n = 0; n < 4; y++, n++) if (m.has(cellKey(i, y, j))) { if (y < t) t = y; break; } } return t; }
  /** Free distance around a standing cylinder between heights y0 and y1 (negative = inside a block). */
  gap(x, z, y0, y1, r) {
    let d = 9; if (!this.size) return d; const a = fl(y0 + 1e-6), b = Math.ceil(y1 - 1e-6) - 1, R = r + .6;
    for (let i = fl(x - R); i <= fl(x + R); i++) for (let j = fl(z - R); j <= fl(z + R); j++) { const m = this.chunk(i, j); if (!m) continue; let hit = false; for (let y = a; y <= b; y++) if (m.has(cellKey(i, y, j))) { hit = true; break; } if (!hit) continue; const dx = Math.max(i - x, 0, x - i - 1), dz = Math.max(j - z, 0, z - j - 1); d = Math.min(d, dx || dz ? Math.hypot(dx, dz) - r : -r - Math.min(x - i, i + 1 - x, z - j, j + 1 - z)); } return d;
  }
  /** First block along a ray: { x, y, z, n: face normal, d, b }. */
  ray(o, v, max) {
    if (!this.size) return null; const p = o.map(fl), s = v.map(Math.sign), inv = v.map(a => a ? Math.abs(1 / a) : Infinity), t = o.map((a, i) => v[i] > 0 ? (p[i] + 1 - a) * inv[i] : v[i] < 0 ? (a - p[i]) * inv[i] : Infinity); let n = [0, 0, 0], d = 0;
    while (d <= max) { const b = this.get(...p); if (b) return { x: p[0], y: p[1], z: p[2], n, d, b }; const i = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : t[1] < t[2] ? 1 : 2; d = t[i]; t[i] += inv[i]; p[i] += s[i]; n = [0, 0, 0]; n[i] = -s[i]; } return null;
  }
  save() { const o = []; for (const k of this.map.keys()) { const l = []; for (const [c, b] of this.map.get(k)) l.push(c, KINDS.indexOf(b.t), b.o); o.push([k, l]); } return o; }
  restore(s) { for (const [k, l] of s || []) for (let i = 0; i < l.length; i += 3) { const t = KINDS[l[i + 1]], c = l[i]; if (!t) continue; const q = fl(c / 512); this.set((fl(k / 4096) - 2048) * CH + (q >> 4), c % 512 + YMIN, (k % 4096 - 2048) * CH + (q & 15), { t, o: l[i + 2], h: 0 }); } }
}
