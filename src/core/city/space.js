// Lines of sight and roads: what a bullet or a look can pass, and where cars can drive.
import { PIECES, segDist } from '../build.js';
import { ROADS, BRIDGES, inWorld, deck } from '../world.js';
import { CAR } from '../car.js';
import { wrap } from './data.js';
const TALL = { container: 2.6, hut: 3, windmill: 8, lookout: 6, castledoor: 3, car: 1.4, crateA: 1, crateB: 1, barrel: .95, well: 1, hay: 1.3, barrier: .9, streetlamp: 4 }, LOW = .6;
/** Free way along a direction (unit vector) up to `max` metres: ground, walls, blocks, trunks, rocks and props stop it. Cars are checked apart. */
export function free(sim, x, y, z, dx, dy, dz, max) {
  let end = max; const g = sim.g, flat = Math.hypot(dx, dz);
  for (let t = .6, s = .6; t < end; t += s, s = Math.min(1.6, s * 1.1)) { const X = x + dx * t, Z = z + dz * t; if (y + dy * t < g.raw(X, Z)) { end = Math.max(.1, t - s * .5); break; } }
  if (flat < 1e-3) return end; const seen = new Set();
  for (let t = 0; t <= end * flat + 4; t += 4) {
    const X = x + dx / flat * Math.min(t, end * flat), Z = z + dz / flat * Math.min(t, end * flat);
    for (const e of sim.segs(X, Z)) { const [l, s] = e; if (seen.has(e)) continue; seen.add(e); const ex = l[2] - l[0], ez = l[3] - l[1], q = dx * ez - dz * ex; if (Math.abs(q) < 1e-6) continue; const u = ((l[0] - x) * ez - (l[1] - z) * ex) / q, v = ((l[0] - x) * dz - (l[1] - z) * dx) / q; if (u < 0 || u > end || v < -.02 || v > 1.02) continue; const P = PIECES[s.kind], h = P ? P.h * (s.kind === 'house' ? s.levels || 1 : 1) * (s.top || 1) : s.kind === 'parapet' ? 1 : 1; if (y + dy * u < g.raw(x + dx * u, z + dz * u) + h) end = u; }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = sim.stat.get(sim.sk(X + i * 4, Z + j * 4)); if (l) for (const o of l) end = Math.min(end, disc(x, y, z, dx, dy, dz, o, o.r, end, g.raw(o.x, o.z) + (TALL[o.kind] ?? LOW))); }
  }
  for (let t = 0; t <= end * flat + 12; t += 24) { const X = x + dx / flat * t, Z = z + dz / flat * t; for (const o of sim.near(X, Z, 13)) end = Math.min(end, disc(x, y, z, dx, dy, dz, o, o.r, end, o.kind.startsWith('rock') ? o.y + o.scale * .9 : o.y + 9)); }
  if (sim.blocks.size) { const h = sim.blocks.ray([x, y, z], [dx, dy, dz], end); if (h) end = Math.min(end, h.d); } return end;
}
function disc(x, y, z, dx, dy, dz, o, r, end, top) { const a = dx * dx + dz * dz, bx = o.x - x, bz = o.z - z, t = (bx * dx + bz * dz) / a; if (t < 0 || t > end + r) return end; const d2 = (bx - dx * t) ** 2 + (bz - dz * t) ** 2; if (d2 > r * r) return end; const u = t - Math.sqrt((r * r - d2) / a); return u >= 0 && u < end && y + dy * u < top ? u : end; }
/** Can someone standing at a (eye height ya above the feet) see b? */
export function sees(sim, a, b, up = 1.55, to = 1.3) { const x = b.x - a.x, y = b.y + to - a.y - up, z = b.z - a.z, d = Math.hypot(x, y, z); return d < .8 || free(sim, a.x, a.y + up, a.z, x / d, y / d, z / d, d) >= d - .45; }
/** Where a line meets the box of a car, or null. */
export function hitCar(c, x, y, z, dx, dy, dz, max) {
  if (Math.abs(c.x - x) > max + 3 || Math.abs(c.z - z) > max + 3) return null; const s = Math.sin(c.dir), k = Math.cos(c.dir), X = x - c.x, Z = z - c.z, o = [X * k - Z * s, y - c.y - .85, X * s + Z * k], d = [dx * k - dz * s, dy, dx * s + dz * k], h = [CAR.wid / 2, .8, CAR.len / 2]; let a = 0, b = max;
  for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-7) { if (Math.abs(o[i]) > h[i]) return null; continue; } let p = (-h[i] - o[i]) / d[i], q = (h[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); if (a > b) return null; } return a;
}

const GRID = 48, gk = (x, z) => (Math.floor(x / GRID) + 64) * 256 + Math.floor(z / GRID) + 64; let net = null;
/** The drivable stretches of the world's roads. Same for every copy of the world, so it is worked out once. */
export function roads(sim) {
  if (net) return net; const ways = [], grid = new Map(), lane = 1.02;
  for (const r of ROADS) {
    const P = []; let left = 0; for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1e-6) continue; for (; left < L; left += 3) P.push([ax + (bx - ax) * left / L, az + (bz - az) * left / L]); left -= L; }
    let run = []; const done = () => { if (run.length > 24) ways.push({ p: run, k: ways.length }); run = []; };
    P.forEach(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, B = BRIDGES.find(q => Math.hypot(q.x - x, q.z - z) < q.len / 2 + 8); const ok = !(B && B.kind !== 'stone') && inWorld(x * 1.05, z * 1.05) && [lane, -lane].every(s => { const X = x + dz * s, Z = z - dx * s; return fixedGap(sim, X, Z) > .82 && (deck(X, Z) !== null || sim.g.raw(X, Z) > .15); }); if (!ok) { done(); return; } run.push({ x, z, dx, dz }); }); done();
  }
  for (const w of ways) { w.join = []; w.p.forEach((p, i) => { p.w = w; p.i = i; const k = gk(p.x, p.z); (grid.get(k) || grid.set(k, []).get(k)).push(p); }); }
  for (const a of ways) for (const b of ways) { if (b.k <= a.k) continue; let q = null; for (let i = 0; i < a.p.length; i += 2) for (let j = 0; j < b.p.length; j += 2) { const d = Math.hypot(a.p[i].x - b.p[j].x, a.p[i].z - b.p[j].z); if (d < 13 && (!q || d < q[0])) q = [d, i, j]; } if (q) { a.join.push({ i: q[1], w: b, j: q[2] }); b.join.push({ i: q[2], w: a, j: q[1] }); } }
  return net = { ways, grid };
}
/** Only what never changes: landmarks, props, trees. */
function fixedGap(sim, x, z) { let d = 9; for (const [l, s] of sim.segs(x, z)) if (!s.owner) d = Math.min(d, segDist(x, z, l[0], l[1], l[2], l[3]) - l[4]); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = sim.stat.get(sim.sk(x + i * 4, z + j * 4)); if (l) for (const o of l) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r); } return d; }
/** Road points between r0 and r1 metres from (x, z). */
export function spots(net, x, z, r0, r1) { const o = [], n = Math.ceil(r1 / GRID); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const l = net.grid.get(gk(x + i * GRID, z + j * GRID)); if (l) for (const p of l) { const d = Math.hypot(p.x - x, p.z - z); if (d >= r0 && d <= r1) o.push(p); } } return o; }
export { wrap };
