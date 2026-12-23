// Ground, cover and ownership near the camera live in 512 m wrap-around textures; the whole map in one coarse texture.
import * as THREE from 'three';
import { TILE, WORLD } from '../core/world.js';
import { tkey } from '../core/ground.js';
import { U, COLOR } from './shared.js';
const N = 512, T = 8, mod = (a, n) => ((a % n) + n) % n;
export const FAR = 1024;                                              // texels across the whole world (2 m each)
export class Window {
  /** job(name, args) runs in the worker; colour(id) gives the palette slot 0..7 of an owner. */
  constructor(renderer, sim, job, slot) {
    this.r = renderer; this.sim = sim; this.job = job; this.slot = slot; this.have = new Map(); this.busy = new Set(); this.queue = []; this.dirty = new Map(); this.c = [1e9, 1e9];
    const mk = (f, t, d, n = N, w = THREE.RepeatWrapping) => { const x = new THREE.DataTexture(d, n, n, f, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.wrapS = x.wrapT = w; x.needsUpdate = true; renderer.initTexture(x); return x; };
    this.H = mk(THREE.RedFormat, THREE.HalfFloatType, new Uint16Array(N * N)); this.C = mk(THREE.RGBAFormat, THREE.UnsignedByteType, new Uint8Array(N * N * 4)); this.L = mk(THREE.RGBAFormat, THREE.UnsignedByteType, new Uint8Array(N * N * 4)); this.F = mk(THREE.RGBAFormat, THREE.UnsignedByteType, new Uint8Array(FAR * FAR * 4), FAR, THREE.ClampToEdgeWrapping);
    const pt = (f, t, d) => { const x = new THREE.DataTexture(d, TILE, TILE, f, t); x.needsUpdate = true; return x; }; this.pH = pt(THREE.RedFormat, THREE.HalfFloatType, new Uint16Array(4096)); this.pC = pt(THREE.RGBAFormat, THREE.UnsignedByteType, new Uint8Array(16384)); this.pL = pt(THREE.RGBAFormat, THREE.UnsignedByteType, new Uint8Array(16384)); this.pF = new THREE.DataTexture(new Uint8Array(4096), 32, 32, THREE.RGBAFormat, THREE.UnsignedByteType);
    U.uFieldH.value = this.H; U.uFieldC.value = this.C; U.uTerr.value = this.L; U.uFar.value = this.F; this.at = new THREE.Vector2(); this.dead = false;
    this.cv = Object.assign(document.createElement('canvas'), { width: FAR, height: FAR }); this.cx = this.cv.getContext('2d');  // same picture for the map screen
    for (const k of sim.land.tiles.keys()) this.dirty.set(k, 2);
  }
  copy(src, dst, x, y) { src.needsUpdate = true; this.r.copyTextureToTexture(src, dst, null, this.at.set(x, y)); }
  /** Asks for the tiles around (x,z), uploads what arrived, and keeps old tiles from piling up. */
  update(x, z) {
    const cx = Math.round(x / TILE), cz = Math.round(z / TILE), g = this.sim.g;
    if (cx !== this.c[0] || cz !== this.c[1]) { this.c = [cx, cz]; this.want = []; for (let i = cx - T / 2; i < cx + T / 2; i++) for (let j = cz - T / 2; j < cz + T / 2; j++) this.want.push([Math.hypot((i + .5) * TILE - x, (j + .5) * TILE - z), i, j, tkey(i, j)]); this.want.sort((a, b) => a[0] - b[0]); const keep = new Set(this.want.map(w => w[3])); for (const k of this.have.keys()) if (!keep.has(k)) this.have.delete(k); if (g.tiles.size > 420) for (const [k, t] of g.tiles) if (Math.abs(t.tx - cx) > 9 || Math.abs(t.tz - cz) > 9) g.tiles.delete(k); }
    let up = 0; for (const [, i, j, k] of this.want) { if (this.have.has(k)) continue; const t = g.tiles.get(k); if (t) { this.upload(t, k); if (++up >= 3) break; } else if (!this.busy.has(k) && this.busy.size < 6) { this.busy.add(k); this.job('tile', [i, j]).then(t => { this.busy.delete(k); if (!this.dead && !g.tiles.has(k)) g.put(t); }); } }
    const t0 = performance.now(); for (const [k, f] of this.dirty) { this.land(k, f); this.dirty.delete(k); if (performance.now() - t0 > .7) break; } U.uWin.value.set(x, z, 1, 0);
  }
  get ready() { return this.want?.every(w => w[0] > 190 || this.have.has(w[3])); }
  upload(t, k) { const h = this.pH.image.data; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) h[j * TILE + i] = THREE.DataUtils.toHalfFloat(t.H[j * 65 + i]); this.pC.image.data.set(t.C); this.mask?.(t.tx * TILE, t.tz * TILE, this.pC.image.data); const x = mod(t.tx * TILE, N), y = mod(t.tz * TILE, N); this.copy(this.pH, this.H, x, y); this.copy(this.pC, this.C, x, y); this.have.set(k, 1); this.land(k, 1); }
  /** Terrain edits and new buildings: re-upload the tiles that changed. */
  touch(b) { for (let i = Math.floor((b.x0 - 1) / TILE); i <= Math.floor((b.x1 + 1) / TILE); i++) for (let j = Math.floor((b.z0 - 1) / TILE); j <= Math.floor((b.z1 + 1) / TILE); j++) { const k = tkey(i, j), t = this.sim.g.tiles.get(k); if (t && this.have.has(k)) this.upload(t, k); } }
  claim(cells) { for (let i = 0; i < cells.length; i += 2) for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const k = tkey(Math.floor((cells[i] + a) / TILE), Math.floor((cells[i + 1] + b) / TILE)); if (!this.dirty.has(k)) this.dirty.set(k, 2); } }
  recolour() { for (const k of this.sim.land.tiles.keys()) this.dirty.set(k, 2); }
  /** r = signed coverage (0.5 = border), g = contact with a rival, a = palette slot. */
  land(k, far) {
    const tx = Math.floor(k / 8192) - 4096, tz = k - (tx + 4096) * 8192 - 4096, S = this.sim.land, W = TILE + 4, o = this.buf ||= new Uint16Array(W * W), t0 = S.tiles.get(k);
    if (far > 1 && t0) { const f = this.pF.image.data; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const id = t0[(j * 2) * 64 + i * 2] || t0[(j * 2 + 1) * 64 + i * 2 + 1], q = (j * 32 + i) * 4; if (id) { const c = SRGB[this.slot(id)]; f[q] = c[0]; f[q + 1] = c[1]; f[q + 2] = c[2]; f[q + 3] = 255; } else f[q] = f[q + 1] = f[q + 2] = f[q + 3] = 0; } const px = (tx * TILE + WORLD / 2) / 2, py = (tz * TILE + WORLD / 2) / 2; if (px >= 0 && py >= 0 && px <= FAR - 32 && py <= FAR - 32) { this.copy(this.pF, this.F, px, py); this.im ||= this.cx.createImageData(32, 32); this.im.data.set(f); this.cx.putImageData(this.im, px, py); } }
    if (!this.have.has(k)) return; const nb = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) nb.push(S.tiles.get(tkey(tx + b, tz + a))); const d = this.pL.image.data;
    if (nb.every(n => !n)) d.fill(0); else {
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const u = i - 2, v = j - 2, a = u < 0 ? 0 : u > 63 ? 2 : 1, b = v < 0 ? 0 : v > 63 ? 2 : 1, t = nb[b * 3 + a]; o[j * W + i] = t ? t[(v & 63) * 64 + (u & 63)] : 0; }
      const K = [1, 4, 6, 4, 1]; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
        const c = (j + 2) * W + i + 2, me = o[c], q = (j * TILE + i) * 4; let same = true; for (let a = -2; a <= 2 && same; a++) for (let b = -2; b <= 2; b++) if (o[c + a * W + b] !== me) { same = false; break; }
        if (same) { d[q] = me ? 255 : 0; d[q + 1] = 0; d[q + 2] = 0; d[q + 3] = me ? this.slot(me) * 30 + 15 : 0; continue; }
        let A = 0, wa = 0, B = 0, wb = 0, w0 = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const id = o[c + a * W + b], w = K[a + 2] * K[b + 2]; if (!id) w0 += w; else if (!A || id === A) { A = id; wa += w; } else if (!B || id === B) { B = id; wb += w; } } if (wb > wa) { [A, B, wa, wb] = [B, A, wb, wa]; } if (me && me !== A && me === B) { A = me; [wa, wb] = [wb, wa]; }
        const s = (wa - w0) / 256; d[q] = Math.max(0, Math.min(255, 127.5 + s * 127.5)); d[q + 1] = Math.min(255, Math.min(wa, wb) * 2); d[q + 2] = 0; d[q + 3] = this.slot(A) * 30 + 15;
      } }
    this.copy(this.pL, this.L, mod(tx * TILE, N), mod(tz * TILE, N));
  }
  dispose() { this.dead = true; for (const t of [this.H, this.C, this.L, this.F, this.pH, this.pC, this.pL, this.pF]) t.dispose(); }
}
const SRGB = COLOR.map(c => c.rgb);
