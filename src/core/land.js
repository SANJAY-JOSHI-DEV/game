// Land ownership in sparse 64 m tiles of 1 m cells: 0 = unclaimed, otherwise the owner's player id.
import { TILE } from './world.js';
import { tkey } from './ground.js';
export class Land {
  constructor() { this.tiles = new Map(); this.area = new Map(); }
  get(x, z) { const i = Math.floor(x), j = Math.floor(z), t = this.tiles.get(tkey(Math.floor(i / TILE), Math.floor(j / TILE))); return t ? t[(j & 63) * 64 + (i & 63)] : 0; }
  set(i, j, id) {
    const k = tkey(Math.floor(i / TILE), Math.floor(j / TILE)); let t = this.tiles.get(k); if (!t) { if (!id) return false; this.tiles.set(k, t = new Uint16Array(4096)); }
    const q = (j & 63) * 64 + (i & 63), o = t[q]; if (o === id) return false; if (o) this.area.set(o, this.area.get(o) - 1); if (id) this.area.set(id, (this.area.get(id) || 0) + 1); t[q] = id; return true;
  }
  areaOf(id) { return this.area.get(id) || 0; }
  /** Gives every cell in the disc that passes `ok(x, z, owner)` to `id`; returns changed cells as [x0,z0,x1,z1,...]. */
  disc(id, x, z, r, ok) { const c = []; for (let j = Math.floor(z - r); j <= z + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i + .5 - x) ** 2 + (j + .5 - z) ** 2 <= r * r) { const o = this.get(i, j); if (o !== id && ok(i + .5, j + .5, o) && this.set(i, j, id)) c.push(i, j); } return c; }
  save() { return [...this.tiles].map(([k, t]) => { const o = []; for (let i = 0; i < 4096;) { let n = 1; while (i + n < 4096 && t[i + n] === t[i]) n++; o.push(t[i], n); i += n; } return [k, o]; }); }
  restore(l) { this.tiles.clear(); this.area.clear(); for (const [k, o] of l || []) { const t = new Uint16Array(4096); let i = 0; for (let q = 0; q < o.length; q += 2) for (let n = 0; n < o[q + 1] && i < 4096; n++) t[i++] = o[q]; for (const v of t) if (v) this.area.set(v, (this.area.get(v) || 0) + 1); this.tiles.set(+k, t); } }
}
