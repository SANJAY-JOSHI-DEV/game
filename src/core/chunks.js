// Chunk + field generation. Runs inside a worker, or on the main thread where workers are blocked.
import { height, cover, groundTile, scatterTile, decorTile, forage, forestDensity, pathDist, common, inWorld, WORLD } from './world.js';
export function chunk(x, z, size) {
  const n = size <= 32 ? 32 : 24, w = n + 1, e = size / n, W = w + 2, H = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = height(x + (i - 1) * e, z + (j - 1) * e);
  const ring = 4 * n, V = w * w + ring, pos = new Float32Array(V * 3), nor = new Int8Array(V * 3), cov = new Uint8Array(V * 4); let min = 1e9, max = -1e9;
  const put = (q, i, j, drop) => {
    const p = (j + 1) * W + i + 1, h = H[p], gx = (H[p + 1] - H[p - 1]) / (2 * e), gz = (H[p + W] - H[p - W]) / (2 * e), l = 127 / Math.hypot(gx, 1, gz);
    pos[q * 3] = i * e; pos[q * 3 + 1] = h - drop; pos[q * 3 + 2] = j * e; nor[q * 3] = -gx * l; nor[q * 3 + 1] = l; nor[q * 3 + 2] = -gz * l;
    const c = cover(x + i * e, z + j * e, h, Math.hypot(gx, gz)); for (let k = 0; k < 4; k++) cov[q * 4 + k] = c[k] * 255; min = Math.min(min, h - drop); max = Math.max(max, h);
  };
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) put(j * w + i, i, j, 0);
  let q = w * w; const d = e * 1.2 + .3;                                         // skirts hide cracks between levels
  for (let i = 0; i < n; i++) put(q++, i, 0, d); for (let j = 0; j < n; j++) put(q++, n, j, d); for (let i = n; i > 0; i--) put(q++, i, n, d); for (let j = n; j > 0; j--) put(q++, 0, j, d);
  return { x, z, size, n, pos, nor, cov, min, max };
}
/** Shaded picture of the whole world for the map screen. */
export function mapPicture(N) {
  const px = new Uint8ClampedArray(N * N * 4), E = WORLD / 2, H = new Float32Array((N + 1) * (N + 1)), W = N + 1, e = WORLD / N; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * W + i] = height(i * e - E, j * e - E);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * e - E, z = j * e - E, h = H[j * W + i], sx = (H[j * W + i + 1] - h) / e, sz = (H[(j + 1) * W + i] - h) / e, s = Math.max(.4, Math.min(1.45, 1 - (sx + sz) * .85)); let c; if (h < 0) c = [58, 92, 108]; else { const f = forestDensity(x, z), up = Math.min(90, h) * .5; c = [104 + up - f * 44, 112 + up * .7 - f * 30, 66 + up - f * 26]; if (Math.hypot(sx, sz) > .85) c = [128, 122, 112]; if (common(x, z)) c = c.map((v, k) => v * .72 + [52, 48, 36][k]); if (pathDist(x, z) < 2.6) c = [196, 172, 126]; c = c.map(v => v * s); } if (!inWorld(x, z)) c = c.map(v => v * .5); const q = (j * N + i) * 4; px[q] = c[0]; px[q + 1] = c[1]; px[q + 2] = c[2]; px[q + 3] = 255; }
  return { px, N };
}
export const jobs = { map: ([n]) => mapPicture(n), chunk: a => chunk(...a), tile: ([x, z]) => groundTile(x, z), scatter: ([x, z]) => scatterTile(x, z), wild: ([x, z]) => { const trees = scatterTile(x, z); return { trees, decor: decorTile(x, z, trees), forage: forage(x, z).map(t => ({ ...t, y: height(t.x, t.z) })) }; } };
