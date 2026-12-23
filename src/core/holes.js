// Cubes taken out of the ground. A column of the 1 m grid that has been dug keeps `t`, the level its ground was
// cut at, and `m`, one bit for each of the 12 cubes below it that is gone. Everything else under the smooth
// surface is solid. The same code answers physics, aiming and drawing, on the server and on a phone.
import { chunkKey } from './blocks.js';

export const DEPTH = 12;
const fl = Math.floor, ck = (x, z) => (x + 4096) * 8192 + z + 4096;
export class Holes {
  constructor(raw) { this.raw = raw; this.map = new Map(); this.chunks = new Map(); this.count = new Map(); }
  get size() { return this.map.size; }
  get(x, z) { return this.map.get(ck(x, z)); }
  /** The level the ground of this column is cut at (or would be, if dug now). */
  level(x, z) { return this.get(x, z)?.t ?? Math.round(this.raw(x + .5, z + .5)); }
  /** Is the cube (x,y,z) still earth? */
  solid(x, y, z) { const c = this.get(x, z), t = c ? c.t : this.level(x, z); return y < t && !(c && t - 1 - y < DEPTH && c.m & 1 << t - 1 - y); }
  /** The top cube of this column is gone, so the smooth ground over it is cut away. */
  open(x, z) { return !!((this.map.size && this.get(fl(x), fl(z))?.m & 1)); }
  /** Is this point inside the earth? */
  earth(x, y, z) { const c = this.map.size ? this.get(fl(x), fl(z)) : null; return c ? this.solid(fl(x), fl(y), fl(z)) && (c.m & 1 || y < this.raw(x, z)) : y < this.raw(x, z); }
  /** Highest ground to stand on in a dug column that is not above `max`; null where the column was never dug. */
  floor(x, z, max = Infinity) {
    if (!this.map.size) return null; const i = fl(x), j = fl(z), c = this.get(i, j); if (!c || !c.m) return null;
    if (!(c.m & 1)) { const h = this.raw(x, z); if (h <= max + 1e-6) return h; }
    let y = c.t - 1; if (max < Infinity) y = Math.min(y, fl(max + 1e-6) - 1); while (!this.solid(i, y, j)) y--; return y + 1;
  }
  /** Is any dug column within a couple of metres? Everything else keeps the plain ground rules. */
  near(x, z, R = 1) { if (!this.map.size) return false; for (let i = fl(x - R); i <= fl(x + R); i++) for (let j = fl(z - R); j <= fl(z + R); j++) if (this.map.has(ck(i, j))) return true; return false; }
  /** Free distance to the walls of holes and tunnels between heights y0 and y1 (negative = inside the earth). */
  gap(x, z, y0, y1, r) {
    let d = 9; if (!this.near(x, z, r + 1.6)) return d; const R = r + .6;
    for (let i = fl(x - R); i <= fl(x + R); i++) for (let j = fl(z - R); j <= fl(z + R); j++) {
      const c = this.get(i, j); let hit = false;
      if (!c) hit = this.raw(Math.max(i, Math.min(i + 1, x)), Math.max(j, Math.min(j + 1, z))) > y0 + 1e-6;
      else for (let y = fl(y0 + 1e-6); y < y1 - 1e-6 && !hit; y++) hit = this.solid(i, y, j);
      if (!hit) continue; const dx = Math.max(i - x, 0, x - i - 1), dz = Math.max(j - z, 0, z - j - 1);
      d = Math.min(d, dx || dz ? Math.hypot(dx, dz) - r : -r - Math.min(x - i, i + 1 - x, z - j, j + 1 - z));
    } return d;
  }
  /** Lowest ceiling above `min`, for heads inside a tunnel. */
  roof(x, z, min) { if (!this.map.size) return Infinity; const i = fl(x), j = fl(z), c = this.get(i, j); if (!c) return Infinity; for (let y = fl(min); y < c.t; y++) if (y >= min - 1e-6 && this.solid(i, y, j)) return y; return Infinity; }
  /** Writes a column as it now is (also how a phone hears of a change). */
  set(x, z, t, m, o) {
    const k = ck(x, z), old = this.map.get(k); if (old) this.bump(old.o, -bits(old.m));
    const ch = chunkKey(x, z); let s = this.chunks.get(ch);
    if (!m) { this.map.delete(k); s?.delete(k); if (s && !s.size) this.chunks.delete(ch); return; }
    if (!s) this.chunks.set(ch, s = new Set()); s.add(k); this.map.set(k, { x, z, t, m: m & (1 << DEPTH) - 1, o }); this.bump(o, bits(m));
  }
  bump(o, n) { this.count.set(o, (this.count.get(o) || 0) + n); }
  /** The dug columns of a 16 m chunk. */
  *list(ch) { for (const k of this.chunks.get(ch) || []) yield this.map.get(k); }
  save() { const o = []; for (const c of this.map.values()) o.push(c.x, c.z, c.t, c.m, c.o); return o; }
  restore(l) { for (let i = 0; Array.isArray(l) && i + 4 < l.length; i += 5) if ([0, 1, 2, 3].every(q => Number.isInteger(l[i + q])) && Math.abs(l[i]) < 1100 && Math.abs(l[i + 1]) < 1100 && Math.abs(l[i + 2]) < 500) this.set(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4]); }
}
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
