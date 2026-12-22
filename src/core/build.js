// Freeform construction: outlines, costs and collision lines. Shared by the server rules, bots, preview and renderer.
import { inside } from './ground.js';
/** cost is per metre of outline (per level for houses, per m2 for floors, per piece when `flat`) */
export const PIECES = {
  fence: { name: 'Fence', h: 1.2, th: .14, hp: 60, wood: .8 },
  palisade: { name: 'Log wall', h: 2.7, th: .26, hp: 180, wood: 2, guard: 12 },
  wall: { name: 'Stone wall', h: 3.2, th: .6, hp: 420, stone: 2.4, guard: 14 },
  gate: { name: 'Gate', h: 2.9, th: .24, hp: 260, wood: 14, flat: true, guard: 12, len: 3.4 },
  tower: { name: 'Tower', h: 8, th: .5, hp: 700, stone: 4, closed: true, guard: 20, solid: true },
  house: { name: 'House', h: 2.8, th: .26, hp: 360, wood: 2.2, closed: true, guard: 12, levels: 3, door: 1.3 },
  floor: { name: 'Floor', h: .22, th: 0, hp: 120, wood: .5, closed: true, areaCost: true },
  lamp: { name: 'Lamp', h: 2.6, th: .2, hp: 40, wood: 3, stone: 1, flat: true, point: true },
};
export const SHAPES = { line: 'Line', arc: 'Curve', circle: 'Circle', triangle: 'Triangle', square: 'Square', polygon: 'Polygon', free: 'Draw' };
const CLOSED = { circle: 1, triangle: 1, square: 1, polygon: 1 };
export const shapesFor = kind => PIECES[kind].point ? ['line'] : kind === 'gate' ? ['line'] : PIECES[kind].closed ? ['circle', 'triangle', 'square', 'polygon', 'free'] : Object.keys(SHAPES);
/** Outline in world space. size = length or diameter in metres, sides = polygon corners, yaw = rotation. */
export function outline(kind, shape, { x, z, yaw = 0, size = 6, sides = 6 }) {
  const P = PIECES[kind], c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v) => [x + u * c + v * s, z - u * s + v * c]; if (P.point) return { pts: [[x, z]], closed: false }; if (P.len) size = P.len;
  if (shape === 'line') { const n = Math.max(1, Math.round(size / 8)); return { pts: Array.from({ length: n + 1 }, (_, i) => at((i / n - .5) * size, 0)), closed: false }; }
  if (shape === 'arc') { const n = Math.max(5, Math.round(size / 1.6)), a = 2.1, R = size / a; return { pts: Array.from({ length: n + 1 }, (_, i) => { const t = (i / n - .5) * a; return at(Math.sin(t) * R, R - Math.cos(t) * R); }), closed: false }; }
  const n = shape === 'circle' ? P.door ? Math.max(6, Math.min(20, Math.floor(Math.PI * size / (P.door + .62)))) : Math.max(10, Math.min(28, Math.round(size * 1.6))) : shape === 'triangle' ? 3 : shape === 'square' ? 4 : Math.max(5, Math.min(12, sides | 0)), R = size / 2 / (shape === 'square' ? Math.SQRT1_2 * 1 : 1), o = shape === 'square' ? Math.PI / 4 : Math.PI / n;
  return { pts: Array.from({ length: n }, (_, i) => { const t = o + i / n * Math.PI * 2; return at(Math.cos(t) * R, Math.sin(t) * R); }), closed: true };
}
/** Cleans a hand-drawn path: drops jitter, keeps corners, closes it when the ends meet. */
export function freehand(raw, closed) {
  let p = []; for (const q of raw.slice(0, 600)) { const l = p[p.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > .35) p.push([+q[0], +q[1]]); }
  const rdp = (a, e) => { if (a.length < 3) return a; const [s, t] = [a[0], a[a.length - 1]], L = Math.hypot(t[0] - s[0], t[1] - s[1]) || 1e-6; let m = 0, k = 0; for (let i = 1; i < a.length - 1; i++) { const d = L < 1e-3 ? Math.hypot(a[i][0] - s[0], a[i][1] - s[1]) : Math.abs((t[0] - s[0]) * (s[1] - a[i][1]) - (s[0] - a[i][0]) * (t[1] - s[1])) / L; if (d > m) { m = d; k = i; } } return m > e ? [...rdp(a.slice(0, k + 1), e).slice(0, -1), ...rdp(a.slice(k), e)] : [s, t]; };
  if (p.length > 3) { const gap = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]); if (closed || gap < 1.6) { closed = true; if (gap < 1.6) p.pop(); const h = p.length >> 1; p = [...rdp(p.slice(0, h + 1), .22).slice(0, -1), ...rdp([...p.slice(h), p[0]], .22).slice(0, -1)]; } else p = rdp(p, .22); }
  return { pts: p.slice(0, 48), closed: !!closed && p.length > 2 };
}
export const edges = s => { const o = [], n = s.pts.length; for (let i = 0; i < n - (s.closed ? 0 : 1); i++) o.push([s.pts[i], s.pts[(i + 1) % n]]); return o; };
export const perimeter = s => edges(s).reduce((a, [p, q]) => a + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);
export const surface = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; };
export function cost(s) { const P = PIECES[s.kind], k = P.flat ? 1 : P.areaCost ? surface(s.pts) : perimeter(s) * (s.levels || 1); return { wood: Math.ceil((P.wood || 0) * k), stone: Math.ceil((P.stone || 0) * k) }; }
export const maxHp = s => PIECES[s.kind].hp * (P => P.flat ? 1 : Math.max(1, Math.sqrt(perimeter(s) / 8)))(PIECES[s.kind]);
/** Which outline edge carries the door of a house: the longest one unless given. */
export const doorEdge = s => s.door ?? edges(s).reduce((b, [p, q], i, a) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l > b[1] + .05 ? [i, l] : b; }, [0, 0])[0];
/** Collision lines [ax, az, bx, bz, halfThickness, isGate] */
export function lines(s) {
  const P = PIECES[s.kind], t = P.th / 2; if (s.kind === 'floor') return []; if (P.point) return [[s.pts[0][0], s.pts[0][1], s.pts[0][0], s.pts[0][1], t, 0]]; const o = [], de = P.door ? doorEdge(s) : -1;
  edges(s).forEach(([a, b], i) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (i === de && L > P.door + .5) { const k = (L - P.door) / 2 / L, m = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], [c, d] = [m(k), m(1 - k)]; o.push([a[0], a[1], c[0], c[1], t, 0], [d[0], d[1], b[0], b[1], t, 0]); } else o.push([a[0], a[1], b[0], b[1], t, s.kind === 'gate' ? 1 : 0]); }); return o;
}
export const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0; return Math.hypot(x - ax - dx * t, z - az - dz * t); };
export const centre = s => { let x = 0, z = 0; for (const p of s.pts) { x += p[0]; z += p[1]; } return [x / s.pts.length, z / s.pts.length]; };
/** Checks shape sanity only; permissions and resources belong to the sim. */
export function badShape(s) {
  const P = PIECES[s.kind]; if (!P) return 'Unknown piece'; if (!Array.isArray(s.pts) || s.pts.length > 48 || !s.pts.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return 'Bad outline';
  if (P.point) return s.pts.length === 1 ? null : 'Bad outline'; if (s.pts.length < 2) return 'Draw a longer line'; if (P.closed && (!s.closed || s.pts.length < 3)) return 'This piece needs a closed shape'; const L = perimeter(s);
  if (P.len && (s.closed || s.pts.length !== 2 || Math.abs(L - P.len) > .3)) return 'Gates have a fixed width'; if (L < 1.2) return 'Too small'; if (L > 90) return 'Too large for one piece'; if (P.closed) { const a = surface(s.pts); if (a < 1.8) return 'Too small'; if (a > (s.kind === 'tower' ? 80 : 420)) return 'Too large for one piece'; if (crosses(s)) return 'Lines cross each other'; } if (P.door && !edges(s).some(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > P.door + .5)) return `One side must be at least ${(P.door + .5).toFixed(1)} m long for the door`; return null;
}
const crosses = s => { const e = edges(s), f = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); for (let i = 0; i < e.length; i++) for (let j = i + 2; j < e.length; j++) { if (i === 0 && j === e.length - 1) continue; const [a, b] = e[i], [c, d] = e[j]; if (f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0) return true; } return false; };
export { inside, CLOSED };
