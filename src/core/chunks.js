// Chunk + field generation. Runs inside a worker, or on the main thread where workers are blocked.
import { height, cover, buildField, scatter, HALF } from './world.js';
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
export function field() { const f = buildField(); return { H: f.H, C: f.C, playable: f.playable }; }
export function props() { const o = [], S = 10; for (let i = -66; i < 66; i++) for (let j = -66; j < 66; j++) { const far = Math.hypot(i, j) * S; if (far > 640) continue; const l = scatter(i, j, S); for (const p of far > 300 ? l.slice(0, far > 450 ? 1 : 2) : l) o.push(p); } return o; }
export const jobs = { chunk: a => chunk(...a), field, props };
export { HALF };
