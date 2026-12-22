// Deterministic world: height, ground cover and placement come from pure functions of (x, z).
// Metres; y = 0 is the water level. Client and server get the same map from the same seed.
export const FIELD = 512;            // territory grid is FIELD x FIELD one-metre cells centred on the origin
export const HALF = FIELD / 2;
const SEED = 7331;

const fract = v => v - Math.floor(v);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
export { smooth, lerp };

export function hash(ix, iz, s = 0) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(s + SEED, 2147483647 - 1640531527);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
const GX = new Float32Array(256), GZ = new Float32Array(256);
for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i / 256 * 6.2831853); GZ[i] = Math.sin(i / 256 * 6.2831853); }
/** Gradient noise, roughly -1..1 */
export function noise(x, z, s = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const g = (i, j) => { const a = (hash(ix + i, iz + j, s) * 256) | 0; return GX[a] * (fx - i) + GZ[a] * (fz - j); };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  return 1.5 * lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v);
}
export function fbm(x, z, oct, s = 0) { let a = 1, t = 0, r = 0; for (let i = 0; i < oct; i++) { r += a * noise(x, z, s + i); t += a; a *= .5; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; } return r / t; }
function ridged(x, z, oct, s) { let a = 1, t = 0, r = 0, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise(x, z, s + i)); n *= n * w; w = Math.min(1, n * 1.8); r += a * n; t += a; a *= .5; x = x * 2.07 + 31.7; z = z * 2.07 + 11.3; } return r / t; }

/** River centre line and half width */
export const riverX = z => 142 + 46 * Math.sin(z / 150 + .6) + 19 * Math.sin(z / 57);
const riverW = z => 13 + 5 * Math.sin(z / 83 + 1);
/** Walking paths: signed-free distance to two meandering tracks */
export function pathDist(x, z) {
  const a = Math.abs(z - (34 * Math.sin(x / 71) + 12 * Math.sin(x / 23 + 2))) ;
  const b = Math.abs(x + 62 - 40 * Math.sin(z / 88 + 1.4) - 9 * Math.sin(z / 27));
  return Math.min(a, b);
}
export const HUT = { x: -96, z: -52, r: 11 }, YARD = { x: 58, z: 70, r: 12 };

export function height(x, z) {
  const d = Math.hypot(x, z), rx = Math.abs(x - riverX(z));
  let h = 5.4 + 4.6 * fbm(x / 150, z / 150, 3, 1) + 1.0 * fbm(x / 34, z / 34, 2, 9);
  h += 9 * smooth(.18, .62, noise(x / 95 + 3.1, z / 95 - 1.7, 21)) * (1 - smooth(230, 420, d)); // knolls
  // valley sides, foothills, then real mountains; the river valley stays open through them
  const valley = smooth(30, 420, rx + Math.max(0, 300 - d) * .3);
  h += smooth(225, 640, d) * (24 + 46 * (fbm(x / 420, z / 420, 4, 31) + .45)) * lerp(.12, 1, valley);
  const m = smooth(750, 3400, d);
  if (m > 0) h += m * lerp(.05, 1, smooth(120, 1500, rx)) * (60 + 760 * ridged(x / 1750, z / 1750, 7, 41) ** 1.35);
  const w = riverW(z), bank = smooth(w * .55, w + 26, rx);            // carve the river bed
  h = lerp(-2.4 + .5 * noise(x / 9, z / 9, 77), h, bank);
  if (d < 420) {
    h -= .16 * (1 - smooth(.9, 2.2, pathDist(x, z)));                 // worn track
    for (const p of [HUT, YARD]) { const k = 1 - smooth(p.r * .7, p.r * 1.7, Math.hypot(x - p.x, z - p.z)); if (k > 0) h = lerp(h, padHeight(p), k); }
  }
  return h;
}
const pads = new Map();
export function padHeight(p) { if (!pads.has(p)) { pads.set(p, 0); let s = 0; const q = { ...p }; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) s += rawBase(q.x + a * p.r, q.z + b * p.r); pads.set(p, s / 5); } return pads.get(p); }
function rawBase(x, z) { return 5.4 + 4.6 * fbm(x / 150, z / 150, 3, 1) + 1.0 * fbm(x / 34, z / 34, 2, 9) + 9 * smooth(.18, .62, noise(x / 95 + 3.1, z / 95 - 1.7, 21)); }

export const forestDensity = (x, z) => smooth(-.05, .42, fbm(x / 130 + 9, z / 130 - 4, 3, 51) + .30 * smooth(190, 420, Math.hypot(x, z)));

/** Ground cover weights: [dirt, forest litter, rock, grass length] each 0..1 */
export function cover(x, z, h, slope) {
  const pd = Math.hypot(x, z) < 420 ? pathDist(x, z) : 99, n = noise(x / 5.3, z / 5.3, 61) * .5 + noise(x / 1.9, z / 1.9, 62) * .25;
  let dirt = 1 - smooth(.7, 2.1, pd + n * 1.3);
  dirt = Math.max(dirt, .85 * smooth(.42, .62, fbm(x / 21, z / 21, 2, 63) + .1 * n));
  for (const p of [HUT, YARD]) dirt = Math.max(dirt, 1 - smooth(p.r * .55, p.r * 1.15, Math.hypot(x - p.x, z - p.z) + n * 4));
  dirt = Math.max(dirt, 1 - smooth(.25, 1.1, h + n * .5));             // damp shore
  const forest = smooth(.35, .8, forestDensity(x, z) + n * .25) * (1 - dirt);
  const alt = smooth(190, 420, h + n * 60);
  const rock = Math.max(smooth(.52, .86, slope + n * .10), alt * smooth(.22, .5, slope) );
  const grass = Math.max(0, 1 - dirt * 1.15) * (1 - rock) * (1 - forest * .6) * smooth(.35, 1.2, h) * (.72 + .28 * smooth(-.4, .5, noise(x / 17, z / 17, 64)));
  return [dirt, forest, rock, grass];
}

/** Runners stay inside a natural basin: river on one side, rising forest on the others. */
export const edgeRadius = a => 212 + 14 * Math.sin(a * 3 + 1) + 9 * Math.sin(a * 5);
export function walkable(x, z, h) {
  if (h < .12) return false;
  if (x > riverX(z)) return false;                                      // far bank opens with the bridge in stage 2
  return Math.hypot(x, z) < edgeRadius(Math.atan2(z, x));
}

/** Samples the playable field once; everything near the runner reads these arrays. */
export function buildField() {
  const n = FIELD, H = new Float32Array((n + 1) * (n + 1)), C = new Uint8Array((n + 1) * (n + 1) * 4), playable = new Uint8Array(n * n);
  for (let j = 0, i = 0; j <= n; j++) for (let k = 0; k <= n; k++, i++) H[i] = height(k - HALF, j - HALF);
  for (let j = 0, i = 0; j <= n; j++) for (let k = 0; k <= n; k++, i++) {
    const a = H[j * (n + 1) + Math.max(0, k - 1)], b = H[j * (n + 1) + Math.min(n, k + 1)], c = H[Math.max(0, j - 1) * (n + 1) + k], d = H[Math.min(n, j + 1) * (n + 1) + k];
    const w = cover(k - HALF, j - HALF, H[i], Math.hypot(b - a, d - c) / 2);
    for (let q = 0; q < 4; q++) C[i * 4 + q] = Math.round(w[q] * 255);
    if (k < n && j < n) playable[j * n + k] = walkable(k - HALF + .5, j - HALF + .5, H[i]) ? 1 : 0;
  }
  const at = (x, z) => {
    const u = Math.min(n - 1e-3, Math.max(0, x + HALF)), v = Math.min(n - 1e-3, Math.max(0, z + HALF)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * (n + 1) + i;
    return lerp(lerp(H[q], H[q + 1], f), lerp(H[q + n + 1], H[q + n + 2], f), g);
  };
  return { H, C, playable, at };
}

/** Hand-placed structures. `c` = collision circles in local space [x, z, r]. */
const line = (x0, z0, x1, z1, r = .32, s = .55) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / s); return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, r]); };
export function structures() {
  const o = [], add = (kind, x, z, yaw, c) => o.push({ kind, x, z, yaw, c });
  add('hut', HUT.x, HUT.z, .5, [...line(-2.6, -2.1, 2.6, -2.1), ...line(-2.6, -2.1, -2.6, 2.1), ...line(2.6, -2.1, 2.6, 2.1), ...line(-2.6, 2.1, -.7, 2.1), ...line(.7, 2.1, 2.6, 2.1)]);
  add('container', YARD.x, YARD.z, -.35, line(-2.5, 0, 2.5, 0, 1.3, 1));
  for (const [x, z, y] of [[YARD.x + 4.6, YARD.z + 1.6, .3], [YARD.x + 5.0, YARD.z + 3.1, 1.1], [YARD.x - 4.4, YARD.z + 2.6, .7], [HUT.x + 4.6, HUT.z - .6, .2], [HUT.x + 4.9, HUT.z + .9, .9]]) add('crate', x, z, y, [[0, 0, .72]]);
  // fences: along the track, and around the hut clearing, with gaps
  const run = (x, z, dx, dz, n, skip = []) => { const L = Math.hypot(dx, dz), a = Math.atan2(-dz, dx); for (let i = 0; i < n; i++) if (!skip.includes(i)) add('fence', x + dx / L * 2.3 * (i + .5), z + dz / L * 2.3 * (i + .5), a, line(-1.1, 0, 1.1, 0, .22, .45)); };
  run(HUT.x - 9, HUT.z - 9, 1, .1, 8, [3]); run(HUT.x + 9.4, HUT.z - 8, .1, 1, 6, [2]); run(18, 27, 1, .35, 9, [4, 5]); run(-34, -16, .5, -1, 7, [3]); run(YARD.x - 9, YARD.z - 8, 1, 0, 7, [2]);
  return o;
}

/** Deterministic scatter inside one cell: yields {x,z,kind,scale,yaw,r} (r = collision radius, 0 = none) */
export function scatter(ci, cj, size, out = []) {
  const N = 5;
  for (let k = 0; k < N; k++) {
    const x = (ci + hash(ci, cj, 100 + k)) * size, z = (cj + hash(ci, cj, 200 + k)) * size, u = hash(ci, cj, 300 + k), d = Math.hypot(x, z);
    if (d < 13 || (d < 420 && pathDist(x, z) < 2.6)) continue;
    if ([HUT, YARD].some(p => Math.hypot(x - p.x, z - p.z) < p.r + 1)) continue;
    const f = forestDensity(x, z), h = height(x, z); if (h < .9 || h > 430) continue;
    const inside = d < 215, yaw = hash(ci, cj, 400 + k) * 6.283, s = hash(ci, cj, 500 + k);
    const p = inside ? .030 + .30 * f * f : .10 + .80 * f;             // chance of a tree
    if (u < p) {
      const slope = Math.hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) / 1.5; if (slope > .75) continue;
      const pine = hash(ci, cj, 600 + k) < smooth(40, 220, h + d * .10) * .85 + (inside ? 0 : .12);
      out.push({ x, y: h, z, kind: pine ? 'pine' : s > .45 ? 'oakA' : 'oakB', scale: pine ? .75 + s * .7 : .82 + s * .42, yaw, r: pine ? .3 : .42 });
    } else if (d < 330 && u > .972 - .02 * f) {
      const sc = .45 + 1.5 * s ** 2.2; out.push({ x, y: h, z, kind: 'rock' + ((hash(ci, cj, 700 + k) * 3) | 0), scale: sc, yaw, r: sc * .95 });
    }
  }
  return out;
}
