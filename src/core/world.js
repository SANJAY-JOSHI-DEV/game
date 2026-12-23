// Deterministic world: height, ground cover and placement come from pure functions of (x, z).
// Metres; y = 0 is the water level. Client and server get the same map from the same seed.
import { pad, bare, keepClear, holdFloor } from './holds.js';
export const WORLD = 2048;           // metres across; land is stored in sparse tiles, so this can grow later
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
export const riverX = z => 142 + 46 * Math.sin(z / 150 + .6) + 19 * Math.sin(z / 57) + 120 * smooth(230, 720, Math.abs(z)) * Math.sin(z / 390 + (z > 0 ? 0 : 1.1));
export const riverW = z => 13 + 5 * Math.sin(z / 83 + 1);

/** Places people know by name. `r` = levelled ground, `common` = shared land nobody can claim. */
export const PLACES = [
  { id: 'hut', name: 'Forest Hut', x: -96, z: -52, r: 11, common: 0 },
  { id: 'yard', name: 'Old Yard', x: 58, z: 70, r: 12, common: 0 },
  { id: 'riverbend', name: 'Riverbend', x: 262, z: 8, r: 50, common: 54 },
  { id: 'pinehollow', name: 'Pine Hollow', x: -322, z: -372, r: 44, common: 48 },
  { id: 'lakeside', name: 'Lakeside', x: -268, z: 262, r: 40, common: 44 },
  { id: 'fort', name: 'Old Fort', x: 452, z: -402, r: 52, common: 56 },
  { id: 'depot', name: 'Supply Depot', x: 560, z: 352, r: 34, common: 38 },
  { id: 'farm', name: 'Meadow Farm', x: 24, z: 448, r: 46, common: 50 },
  { id: 'watch', name: 'Hill Watch', x: -668, z: -96, r: 18, common: 22 },
  { id: 'terrace', name: 'Sky Terrace', x: -180, z: 96, r: 46, common: 0, top: true },
];
export const place = id => PLACES.find(p => p.id === id);
export const HUT = PLACES[0], YARD = PLACES[1];
export const LAKE = { x: -430, z: 306, r: 96 };
/** Plateau stream that drops into the lake. y = water surface on the plateau. */
export const FALLS = { x: -546, z: 306, y: 25.2, w: 5, spring: [-742, 338] };

/** Finds of nature, away from the roads. `r` = kept free of trees, `yaw` = the way they face. */
export const FINDS = [
  { id: 'giant', name: 'Fallen Giant', x: -415, z: 100, r: 9, yaw: .6 },
  { id: 'circle', name: 'Stone Circle', x: 349, z: -576, r: 14, yaw: .3 },
  { id: 'cave', name: 'Bear Rock', x: -750, z: -347, r: 10, yaw: .9 },
  { id: 'spring', name: 'Hot Springs', x: -635, z: -676, r: 9, yaw: 0 },
  { id: 'dam', name: 'Beaver Dam', x: -658.5, z: 323.6, r: 8, yaw: -1.41 },
  { id: 'jeep', name: 'Lost Jeep', x: 517, z: -657, r: 6, yaw: .8 },
];
export const SPRING = FINDS[3];
/** Round meadow on a rock with a stone parapet; a ramp leads down to the road in the south. Everyone may own land here. */
export const TERRACE = { ...place('terrace'), y: 25, rim: 43.2, foot: -13, falls: [1.05, 2.1].map(a => ({ a })) };
for (const f of TERRACE.falls) { f.dx = Math.sin(Math.PI + (f.a - 1.57) * 1.5); f.dz = Math.cos(Math.PI + (f.a - 1.57) * 1.5); f.x = TERRACE.x + f.dx * 47.5; f.z = TERRACE.z + f.dz * 47.5; f.px = TERRACE.x + f.dx * 61; f.pz = TERRACE.z + f.dz * 61; }
/** Middle hill of the meadow: big oak, boulders and ferns. */
const MOUND = [[0, 0, 2.6, 0], [3.1, 1.2, 1.7, 1], [-2.9, 1.7, 1.9, 2], [1.4, -3.3, 1.6, 2], [-2.2, -2.9, 1.35, 0], [4.6, -1.7, 1.1, 1], [-4.9, -.6, 1.15, 0], [.4, 4.4, 1.45, 1], [-24, 17, 1.5, 2], [-26.4, 15.2, .9, 1], [23, 20, 1.7, 0], [25.6, 18.4, 1.0, 2], [21.6, 22.8, .8, 1], [-19, -22, 1.2, 1], [28, -14, 1.35, 2], [30.4, -12, .8, 0], [-33, -3, 1.4, 0], [-31.5, -5.6, .8, 2], [12, 33, 1.25, 1], [-9, 35, 1.0, 0],
  [51, -44, 1.5, 0], [44.5, -52.5, 1.2, 2], [52.6, -39.5, .9, 1], [36, -51, 1.0, 1], [-51.5, -44, 1.6, 1], [-45.5, -52, 1.1, 0], [-53, -40, .8, 2], [-36.5, -51, 1.1, 2]];

/** Roads: smoothed control points, sampled every few metres and hashed for quick distance queries. */
const track = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const RAW = [
  { w: 2.2, p: track(86, i => { const x = -1020 + i * 24; return [x, 34 * Math.sin(x / 71) + 12 * Math.sin(x / 23 + 2)]; }) },
  { w: 2.0, p: track(82, i => { const z = -980 + i * 24; return [-62 + 40 * Math.sin(z / 88 + 1.4) + 9 * Math.sin(z / 27), z]; }) },
  { w: 1.8, p: [[-94, -360], [-160, -392], [-240, -362], [-322, -372], [-420, -320], [-520, -240], [-600, -140], [-668, -96], [-700, -20], [-742, 28]] },
  { w: 1.8, p: [[-90, 236], [-160, 214], [-220, 240], [-268, 262], [-316, 236], [-380, 176], [-470, 160], [-560, 196], [-640, 262], [-700, 306]] },
  { w: 1.8, p: [[262, 8], [300, -70], [282, -160], [330, -250], [392, -330], [452, -402]] },
  { w: 1.8, p: [[262, 8], [330, 80], [420, 130], [470, 220], [530, 290], [560, 352], [540, 440], [420, 500], [330, 512], [236, 500], [150, 476], [24, 448], [-50, 424]] },
  { w: 1.8, p: [[452, -402], [360, -470], [250, -486], [140, -500], [40, -470], [-60, -500]] },
  { w: 1.9, p: [[-180, -14], [-180, 8], [-180, 30], [-180, 50], [-180, 64], [-178, 76]] },
];
const catmull = p => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 6)); for (let k = 0; k < n; k++) { const t = k / n, q = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([q(0), q(1)]); } } o.push(p[p.length - 1]); return o; };
export const ROADS = RAW.map(r => ({ w: r.w, p: r.p.length > 40 ? r.p.flatMap((a, i) => { const b = r.p[i + 1]; return b ? [a, ...catmull([r.p[Math.max(0, i - 1)], a, b, r.p[Math.min(r.p.length - 1, i + 2)]]).filter(q => (q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1]) > 1 && (q[0] - b[0]) * (a[0] - b[0]) + (q[1] - b[1]) * (a[1] - b[1]) > 1)] : [a]; }) : catmull(r.p) }));
const RC = 24, roadCells = new Map(), rk = (i, j) => (i + 512) * 1024 + j + 512;
for (const r of ROADS) for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], m = 9; for (let a = Math.floor((Math.min(ax, bx) - m) / RC); a <= Math.floor((Math.max(ax, bx) + m) / RC); a++) for (let b = Math.floor((Math.min(az, bz) - m) / RC); b <= Math.floor((Math.max(az, bz) + m) / RC); b++) { const k = rk(a, b); (roadCells.get(k) || roadCells.set(k, []).get(k)).push([ax, az, bx - ax, bz - az, 1 / ((bx - ax) ** 2 + (bz - az) ** 2 || 1), 2 / r.w]); } }
/** Distance to the nearest road centre (scaled so that 2 = edge); 9 or more means "no road here". */
export function pathDist(x, z) {
  const l = roadCells.get(rk(Math.floor(x / RC), Math.floor(z / RC))); if (!l) return 9; let d = 81;
  for (const [ax, az, dx, dz, q, w] of l) { const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) * q)), e = ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2) * w * w; if (e < d) d = e; }
  return Math.sqrt(d);
}

/** Bridges sit wherever a road meets the river. Deck height is a gentle arch between the banks. */
export const BRIDGES = [];
for (const [ri, kind] of [[0, 'stone'], [5, 'wood'], [6, 'rope']]) {
  const p = ROADS[ri].p; for (let i = 0; i < p.length - 1; i++) { const a = p[i][0] - riverX(p[i][1]), b = p[i + 1][0] - riverX(p[i + 1][1]); if (a * b > 0) continue;
    const t = a / (a - b), x = lerp(p[i][0], p[i + 1][0], t), z = lerp(p[i][1], p[i + 1][1], t), s = (riverX(z + 1) - riverX(z - 1)) / 2, len = 2 * (riverW(z) + 13);
    BRIDGES.push({ kind, x, z, yaw: Math.atan2(s, 1), len, w: kind === 'stone' ? 5 : kind === 'wood' ? 3.6 : 2.4, arch: kind === 'stone' ? 1.5 : kind === 'wood' ? .5 : -1.1 }); break; } }
// a second road crossing in front of the bridge would look broken, so roads bend onto the bridge axis
for (const b of BRIDGES) { b.ux = Math.cos(b.yaw); b.uz = -Math.sin(b.yaw); for (const r of ROADS) for (const p of r.p) { const u = (p[0] - b.x) * b.ux + (p[1] - b.z) * b.uz, v = -(p[0] - b.x) * b.uz + (p[1] - b.z) * b.ux; if (Math.abs(v) > 40) continue; const k = 1 - smooth(b.len * .55, b.len * 1.3, Math.abs(u)); p[0] += b.uz * v * k; p[1] -= b.ux * v * k; } }
roadCells.clear(); for (const r of ROADS) for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], m = 9; for (let a = Math.floor((Math.min(ax, bx) - m) / RC); a <= Math.floor((Math.max(ax, bx) + m) / RC); a++) for (let b = Math.floor((Math.min(az, bz) - m) / RC); b <= Math.floor((Math.max(az, bz) + m) / RC); b++) { const k = rk(a, b); (roadCells.get(k) || roadCells.set(k, []).get(k)).push([ax, az, bx - ax, bz - az, 1 / ((bx - ax) ** 2 + (bz - az) ** 2 || 1), 2 / r.w]); } }
export function deck(x, z, max) {
  for (const b of BRIDGES) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > b.len * b.len * .3) continue; const u = dx * b.ux + dz * b.uz, v = -dx * b.uz + dz * b.ux; if (Math.abs(u) <= b.len / 2 && Math.abs(v) <= b.w / 2) return deckY(b, u); }
  return holdFloor(x, z, max);
}
export function deckY(b, u) { if (b.ya === undefined) { b.ya = height(b.x - b.ux * b.len / 2, b.z - b.uz * b.len / 2) + .06; b.yb = height(b.x + b.ux * b.len / 2, b.z + b.uz * b.len / 2) + .06; } const t = u / b.len + .5; return lerp(b.ya, b.yb, t) + b.arch * 4 * t * (1 - t); }

const region = (x, z) => noise(x / 540 + 4.2, z / 540 - 8.8, 88);          // plains <-> highlands
function rolling(x, z, d) {
  const g = smooth(230, 640, d), hi = smooth(-.12, .55, region(x, z)) * g;
  let h = 5.4 + 4.6 * fbm(x / 150, z / 150, 3, 1) + 1.0 * fbm(x / 34, z / 34, 2, 9);
  h += 9 * smooth(.18, .62, noise(x / 95 + 3.1, z / 95 - 1.7, 21)) * (1 - .55 * g);   // knolls
  if (g > 0) h += 3 * g + hi * (20 + 30 * fbm(x / 260, z / 260, 4, 31));
  return h;
}
export function height(x, z) {
  const d = Math.hypot(x, z), rx = Math.abs(x - riverX(z)); let h = rolling(x, z, d);
  const valley = smooth(24, 230, rx); if (d > 230) h = lerp(Math.min(h, 7 + 2 * noise(x / 60, z / 60, 5)), h, valley);
  const m = smooth(960, 3300, d);
  if (m > 0) h += lerp(.12, 1, smooth(120, 1500, rx)) * (smooth(960, 1300, d) * 46 + m * (60 + 780 * ridged(x / 1750, z / 1750, 7, 41) ** 1.35));
  const lx = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (lx < 520) {
    const px = -(x - FALLS.x), pz = Math.abs(z - FALLS.z), cl = smooth(8, 60, pz) * (26 * noise(z / 52, 1.5, 19) - .0016 * pz * pz), k = smooth(cl - 3 + 4 * noise(z / 14, 3, 17), cl + 10 + 3 * noise(z / 9, 7, 18), px) * (1 - smooth(95, 185, pz + .25 * px)) * (1 - smooth(190, 330, px));
    if (k > 0) h = lerp(h, FALLS.y + 1.1 + 2.2 * smooth(6, 40, pz) + 1.6 * fbm(x / 28, z / 28, 2, 12), k);
    const sh = LAKE.r + 13 * noise(x / 46, z / 46, 66), t = 1 - smooth(sh, sh * 1.75, lx); if (t > 0) h = lerp(h, Math.min(h, 1.6 + 1.2 * noise(x / 40, z / 40, 67)), t * (1 - k));
    const b = 1 - smooth(sh * .72, sh * 1.08, lx); if (b > 0) h = lerp(h, -3.4 + .6 * noise(x / 12, z / 12, 68), b * (1 - k));
    if (k > .5) { const [sx, sz] = FALLS.spring, dx = FALLS.x - sx, dz = FALLS.z - sz, q = Math.min(1.1, Math.max(0, ((x - sx) * dx + (z - sz) * dz) / (dx * dx + dz * dz))), e = Math.hypot(x - sx - dx * q - 6 * Math.sin(q * 9) * (1 - q) * q * 4, z - sz - dz * q - 9 * Math.sin(q * 7) * (1 - q) * q * 4), w = FALLS.w / 2 + 9 * (1 - smooth(0, .1, q)); h = lerp(FALLS.y - .75, h, smooth(w * .6, w + 3.2, e)); }
    const fx = x - FALLS.x; if (fx > -4 && fx < 60) { const r = Math.abs(z - FALLS.z - 3 * noise(x / 13, 4.5, 69) * smooth(8, 20, fx)) / (7.5 + 2.2 * noise(x / 7, z / 7, 70) + .16 * Math.max(0, fx)), p = (1 - smooth(.62, 1.5, r)) * (1 - smooth(-2.2, 2.6, -fx)); if (p > 0) h = lerp(h, Math.min(h, -1.7 + .4 * noise(x / 5, z / 5, 73)), p); }   // plunge pool, open to the lake
  }
  const tx = x - TERRACE.x, tz = z - TERRACE.z, tr = Math.hypot(tx, tz); if (tr < 124) {
    const base = h, wob = 2.4 * noise(x / 11, z / 11, 81) + 1.1 * noise(x / 4.5, z / 4.5, 82), k = 1 - smooth(48.5 + wob, 55 + wob * 1.8 + 3 * noise(x / 19, z / 19, 83), tr), skirt = (1 - smooth(52, 92, tr)) * 4.6;
    h = lerp(base + skirt * (.6 + .6 * noise(x / 13, z / 13, 84)), TERRACE.y + .55 * noise(x / 17, z / 17, 85) * smooth(46, 34, tr) + 1.5 * (1 - smooth(3, 9.5, tr)), k);
    for (const f of TERRACE.falls) { const q = Math.hypot(x - f.px, z - f.pz); if (q < 13) h = lerp(h, Math.min(h, f.y ??= padFloor(f)) - 1.5 * (1 - smooth(2.5, 7.4, q)), (1 - smooth(7.2, 13, q)) * (1 - k)); }
    const t = (tz + 43) / (TERRACE.foot - TERRACE.z + 43); if (t > -.1 && Math.abs(tx) < 26 && tz < 0) { const e = Math.min(1, Math.max(0, t)), H = lerp(TERRACE.y, rampFoot(), e * (.75 + .25 * e)); h = lerp(h, H, (1 - smooth(4.4, 12.5 - 4 * e, Math.abs(tx) + 1.2 * noise(x / 6, z / 6, 86))) * (1 - smooth(1, 1.16, t))); }
  }
  const w = riverW(z), bank = smooth(w * .55, w + 26, rx);                  // carve the river bed
  h = lerp(-2.4 + .5 * noise(x / 9, z / 9, 77), h, bank);
  const pd = pathDist(x, z); if (pd < 2.2) h -= .16 * (1 - smooth(.9, 2.2, pd));   // worn track
  for (const p of PLACES) { if (p.top) continue; const q = p.r * 1.75, dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < q * q) h = lerp(h, padHeight(p), 1 - smooth(p.r * .8, q, Math.sqrt(dx * dx + dz * dz))); }
  const hx = x - SPRING.x, hz = z - SPRING.z, hq = hx * hx + hz * hz; if (hq < 64) h = lerp(h, springY() - 1.15, 1 - smooth(2.4, 4.6 + .7 * noise(x / 2.3, z / 2.3, 74), Math.sqrt(hq)));
  return pad(x, z, h);
}
let sy; const springY = () => sy ??= rolling(SPRING.x, SPRING.z, Math.hypot(SPRING.x, SPRING.z));
/** Water level of the hot spring. */
export const SPRING_Y = () => springY() - .30;
let foot; const rampFoot = () => foot ??= rolling(TERRACE.x, TERRACE.foot, Math.hypot(TERRACE.x, TERRACE.foot)), padFloor = f => rolling(f.px, f.pz, Math.hypot(f.px, f.pz)) + 1.6;
/** Water level of the two ponds under the terrace. */
export const pondY = f => (f.y ??= padFloor(f)) - .42;
const pads = new Map();
export function padHeight(p) { let v = pads.get(p); if (v === undefined) { v = 0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + a * p.r, z = p.z + b * p.r, d = Math.hypot(x, z); v += d > 230 ? lerp(Math.min(rolling(x, z, d), 7), rolling(x, z, d), smooth(24, 230, Math.abs(x - riverX(z)))) : rolling(x, z, d); } v = Math.max(3.2, v / 5) + (p.id === 'fort' ? 5 : 0); pads.set(p, v); } return v; }

export const forestDensity = (x, z) => { const d = Math.hypot(x, z); return smooth(-.05, .42, fbm(x / 130 + 9, z / 130 - 4, 3, 51) + .10 * smooth(190, 420, d) + .34 * smooth(200, 500, d) * noise(x / 430, z / 430, 91) + .3 * smooth(930, 1100, d)); };

/** Ground cover weights: [dirt, forest litter, rock, grass length] each 0..1 */
export function cover(x, z, h, slope) {
  const pd = pathDist(x, z), n = noise(x / 5.3, z / 5.3, 61) * .5 + noise(x / 1.9, z / 1.9, 62) * .25;
  let dirt = 1 - smooth(.7, 2.1, pd + n * 1.3);
  dirt = Math.max(dirt, .85 * smooth(.42, .62, fbm(x / 21, z / 21, 2, 63) + .1 * n));
  for (const p of PLACES) { if (p.top) continue; const e = Math.hypot(x - p.x, z - p.z); if (e < p.r * 1.3) dirt = Math.max(dirt, (p.r > 20 ? .62 * smooth(-.25, .25, noise(x / 11, z / 11, 71) + .3 * smooth(p.r * .8, p.r * .2, e)) : 1) * (1 - smooth(p.r * .55, p.r * 1.15, e + n * 4))); }
  dirt = Math.max(dirt, 1 - smooth(.25, 1.1, h + n * .5));             // damp shore
  dirt = Math.max(dirt, bare(x, z));
  const te = Math.hypot(x - TERRACE.x, z - TERRACE.z); if (te < 47) dirt = Math.min(dirt, pd < 2.6 && te > 20 ? dirt : .25 * smooth(.3, .6, noise(x / 9, z / 9, 87))); for (const f of TERRACE.falls) dirt = Math.max(dirt, 1 - smooth(6.4, 8.6, Math.hypot(x - f.px, z - f.pz) + n * 2));
  const forest = Math.max(smooth(.35, .8, forestDensity(x, z) + n * .25) * (te < 47 ? 0 : 1), 1 - smooth(3, 5.5, te + n * 3)) * (1 - dirt);
  const alt = smooth(190, 420, h + n * 60);
  const rock = Math.max(smooth(.52, .86, slope + n * .10), alt * smooth(.22, .5, slope) );
  const grass = Math.max(0, 1 - dirt * 1.15) * (1 - rock) * (1 - forest * .6) * smooth(.35, 1.2, h) * (.72 + .28 * smooth(-.4, .5, noise(x / 17, z / 17, 64)));
  return [dirt, forest, rock, grass];
}

/** The world is bounded by real mountains, not by a wall. */
export const EDGE = 1000;
export const inWorld = (x, z) => Math.hypot(x, z) < EDGE + 14 * Math.sin(Math.atan2(z, x) * 5);
/** Shared land: villages, the fort and bridge heads can be used by everyone and owned by no one. */
export function common(x, z) {
  for (const p of PLACES) if (p.common && (x - p.x) ** 2 + (z - p.z) ** 2 < p.common ** 2) return p;
  for (const b of BRIDGES) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ux + dz * b.uz) < b.len / 2 + 9 && Math.abs(-dx * b.uz + dz * b.ux) < b.w / 2 + 6) return b; }
  return null;
}

/** One 64 m tile of ground: 65x65 heights and 64x64 cover weights. */
export const TILE = 64;
export function groundTile(tx, tz) {
  const n = TILE, w = n + 1, x0 = tx * n, z0 = tz * n, W = w + 2, R = new Float32Array(W * W), H = new Float32Array(w * w), C = new Uint8Array(n * n * 4);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) R[j * W + i] = height(x0 + i - 1, z0 + j - 1);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) H[j * w + i] = R[(j + 1) * W + i + 1];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = (j + 1) * W + i + 1, c = cover(x0 + i, z0 + j, R[p], Math.hypot(R[p + 1] - R[p - 1], R[p + W] - R[p - W]) / 2); for (let q = 0; q < 4; q++) C[(j * n + i) * 4 + q] = Math.round(c[q] * 255); }
  return { tx, tz, H, C };
}

/** Deterministic trees and boulders of one 64 m tile. `id` is stable, so felled trees can be remembered. */
/** Loose sticks and stones that lie beside trees and boulders and can be picked up by hand. */
export function looseTile(tx, tz, near = scatterTile(tx, tz)) {
  const out = []; for (const [i, o] of near.entries()) { const rock = o.kind[0] === 'r', u = hash(tx * 64 + i, tz * 64 + 7, 811); if (u > (rock ? .55 : .42)) continue; const a = hash(tx * 64 + i, tz * 64 + 7, 812) * 6.283, d = o.r + .55 + hash(tx * 64 + i, tz * 64 + 7, 813) * 1.3, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (Math.floor(x / TILE) !== tx || Math.floor(z / TILE) !== tz || height(x, z) < .5) continue; out.push({ id: `~${tx},${tz},${i}`, x, z, kind: rock ? 'stone' : 'stick', yaw: u * 91, s: .8 + hash(tx * 64 + i, tz * 64 + 7, 814) * .5 }); } return out;
}
/** Which tree grows here: birch groves near water and on light soil, saplings at the edge of the wood, a dead one now and then. Rocks begin with r and conifers with p, everything else is a broadleaf tree. */
function treeKind(x, z, h, f, pine, s, v) {
  if (v > .962) return { kind: 'dead', scale: .75 + s * .6, r: .34 }; if (v < .10 + .22 * (1 - f)) return { kind: 'young', scale: .75 + s * .75, r: .14 }; if (pine) return { kind: 'pine', scale: .75 + s * .7, r: .3 };
  const b = noise(x / 88 - 5, z / 88 + 2, 94) + .35 * smooth(60, 20, Math.abs(x - riverX(z))) + .15 * (1 - f); if (v < .30 + 1.6 * smooth(.08, .42, b)) if (b > .08) return { kind: 'birch', scale: .72 + s * .42, r: .22 };
  return { kind: s > .45 ? 'oakA' : 'oakB', scale: .82 + s * .42, r: .42 };
}
export function scatterTile(tx, tz) {
  const out = [], S = 8, K = 3; let n = 0;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let k = 0; k < K; k++) {
    n++; const ci = tx * 8 + i, cj = tz * 8 + j, x = (ci + hash(ci, cj, 100 + k)) * S, z = (cj + hash(ci, cj, 200 + k)) * S, u = hash(ci, cj, 300 + k), d = Math.hypot(x, z);
    if (u > .46 && u < .955) continue; if (d < 13 || pathDist(x, z) < 2.7 || keepClear(x, z) || wildSpot(x, z)) continue; let bad = false;
    for (const p of PLACES) if (Math.hypot(x - p.x, z - p.z) < p.r + 1) { bad = true; break; } if (!bad && Math.abs(x - TERRACE.x) < 90 && Math.abs(z - TERRACE.z) < 124) for (const f of TERRACE.falls) { const u = (x - f.px) * f.dx + (z - f.pz) * f.dz, v = Math.abs((z - f.pz) * f.dx - (x - f.px) * f.dz); if (u > -16 && u < 44 && v < 13 + Math.max(0, u) * .3) bad = true; } if (bad || (common(x, z) && deckNear(x, z))) continue;
    const f = forestDensity(x, z), tree = u < .024 + .33 * f * f + .1 * smooth(960, 1080, d) * f, rock = !tree && u > .980 - .016 * f; if (!tree && !rock) continue;
    const h = height(x, z); if (h < .9 || h > 430) continue; const yaw = hash(ci, cj, 400 + k) * 6.283, s = hash(ci, cj, 500 + k), id = `${tx},${tz},${n}`;
    const slope = Math.hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) / 1.5;
    if (tree) { if (slope > .75) continue; const pine = hash(ci, cj, 600 + k) < smooth(16, 70, h) * .85 + smooth(.1, .5, noise(x / 210, z / 210, 93)) * .55; out.push({ id, x, y: h, z, ...treeKind(x, z, h, f, pine, s, hash(ci, cj, 650 + k)), yaw }); }
    else { const sc = .45 + 1.5 * s ** 2.2; out.push({ id, x, y: h, z, kind: 'rock' + ((hash(ci, cj, 700 + k) * 3) | 0), scale: sc, yaw, r: sc * .95 }); }
  }
  // fallen trunks: wood without felling
  for (let k = 0; k < 3; k++) { const x = (tx + hash(tx, tz, 920 + k)) * TILE, z = (tz + hash(tx, tz, 930 + k)) * TILE; if (hash(tx, tz, 940 + k) > .75 * forestDensity(x, z) || !wildOk(x, z) || Math.hypot(x, z) < 40 || Math.hypot(x, z) > EDGE || out.some(t => Math.hypot(t.x - x, t.z - z) < 2.6)) continue; const h = height(x, z), yaw = hash(tx, tz, 950 + k) * 6.283, a = height(x + Math.cos(yaw) * 2, z - Math.sin(yaw) * 2), b = height(x - Math.cos(yaw) * 2, z + Math.sin(yaw) * 2); if (h < 1.2 || h > 330 || Math.abs(a - b) > 1.6) continue; out.push({ id: `${tx},${tz},${800 + k}`, x, y: (a + b) / 2, z, kind: 'log', scale: .85 + hash(tx, tz, 960 + k) * .4, yaw, tilt: Math.atan2(a - b, 4), r: .5 }); }
  if (Math.abs(tx * TILE + 32 - TERRACE.x) < 80 && Math.abs(tz * TILE + 32 - TERRACE.z) < 80) MOUND.forEach(([u, v, sc, k], i) => { const x = TERRACE.x + u, z = TERRACE.z + v; if (Math.floor(x / TILE) !== tx || Math.floor(z / TILE) !== tz) return; const yaw = hash(i, 5, 701) * 6.283, id = `${tx},${tz},${900 + i}`; out.push(i ? { id, x, y: height(x, z) - .12 * sc, z, kind: 'rock' + k, scale: sc, yaw, r: sc * .95 } : { id, x, y: height(x, z) - .1, z, kind: 'oakA', scale: 1.42, yaw, r: .7 }); });
  return out;
}
const wildSpot = (x, z, m = 0) => FINDS.some(f => (f.x - x) ** 2 + (f.z - z) ** 2 < (f.r + m) ** 2);
const wildOk = (x, z) => pathDist(x, z) > 2.6 && !wildSpot(x, z) && !keepClear(x, z, .5) && bare(x, z) < .3 && !PLACES.some(p => Math.hypot(x - p.x, z - p.z) < p.r) && Math.abs(x - riverX(z)) > riverW(z) + 1 && !(common(x, z) && deckNear(x, z));
/** Food that grows wild in one 64 m tile: { id, kind: 'berry' | 'mushroom', x, z, yaw, scale }. Same list on every machine; ids are stable. Berry bushes stand at the edge of the wood, mushrooms in the shade under the trees. */
export function forage(tx, tz) {
  const out = []; for (let n = 0; n < 22; n++) {
    const x = (tx + hash(tx * 32 + n, tz, 901)) * TILE, z = (tz + hash(tx * 32 + n, tz, 902)) * TILE, u = hash(tx * 32 + n, tz, 903), berry = n < 7, f = forestDensity(x, z); if (Math.hypot(x, z) > EDGE - 20 || Math.hypot(x, z) < 12) continue;
    if (berry ? u > .16 + .75 * smooth(.04, .30, f) * smooth(1.02, .62, f) : u > .75 * smooth(.45, .85, f)) continue; if (!wildOk(x, z)) continue; const h = height(x, z); if (h < 1.1 || h > 200 || Math.hypot(height(x + 1, z) - h, height(x, z + 1) - h) > .7) continue;
    const s = hash(tx * 32 + n, tz, 904); out.push({ id: `f${tx},${tz},${n}`, kind: berry ? 'berry' : 'mushroom', x, z, yaw: s * 40, scale: berry ? .85 + s * .45 : .85 + s * .5 });
  } return out;
}
/** Only for the eye: stumps, sticks, mossy stones, bushes and red toadstools of one tile. */
export function decorTile(tx, tz, trees = scatterTile(tx, tz)) {
  const out = [], K = ['stump', 'twigs', 'stones', 'bush', 'logb', 'toadstool', 'twigs', 'stones']; for (let n = 0; n < 46; n++) {
    const x = (tx + hash(tx * 64 + n, tz, 911)) * TILE, z = (tz + hash(tx * 64 + n, tz, 912)) * TILE, u = hash(tx * 64 + n, tz, 913), f = forestDensity(x, z); if (u > .05 + .75 * f || Math.hypot(x, z) > EDGE + 30 || !wildOk(x, z)) continue; const h = height(x, z); if (h < 1 || h > 330) continue;
    const s = hash(tx * 64 + n, tz, 914), k = K[(hash(tx * 64 + n, tz, 915) * K.length) | 0]; if (k !== 'bush' && f < .25 && k !== 'stones' || k === 'bush' && f > .8) continue; if (trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 1.2)) continue; out.push({ kind: k, x, z, y: h, yaw: s * 50, scale: k === 'bush' ? .5 + s * .5 : .7 + s * .6 });
  }
  for (const t of trees) if (t.kind === 'oakA' && t.scale > 1.02) out.push({ kind: 'roots', x: t.x, z: t.z, y: t.y, yaw: t.yaw * 3, scale: t.scale * .9, of: t.id });
  return out;
}
const deckNear = (x, z) => BRIDGES.some(b => Math.hypot(x - b.x, z - b.z) < b.len / 2 + 6);
