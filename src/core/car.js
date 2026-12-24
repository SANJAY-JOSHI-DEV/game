// A car as the rules see it: a stiff body on four springs, tyres that hold only what the load on each wheel allows, engine and
// gearbox, crashes into walls, trees, steep ground and other cars. Fixed step, no renderer, the same on a phone and a server.
// State: x, y, z (the model's root: the ground under a level car at rest), dir, pitch (nose up), roll (left side up), v (forward),
// s (to the left), vy, and the turning speeds wy, wp, wr. For sound and picture: comp[4] (wheel above rest, m; full droop -.13),
// on (wheels on the ground), slipF, slipR, slip (m/s), rpm (0..1), gear (-1, 0 = engine off, 1..5), load (0..1), bump (0..1,
// last wheel hit, fading), hit (m/s, last crash, fading).
import { PIECES } from './build.js';
export const CAR = { len: 4.2, wid: 1.9, base: 2.6, track: 1.53, top: 34, r: .95, h: 1.9, tyre: .41 };
const G = 9.81 * 1.35, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Wheels as [left, forward]: front left, front right, rear left, rear right. */
export const HUBS = [[.765, 1.33], [-.765, 1.33], [.765, -1.27], [-.765, -1.27]];
/** The two vehicles share one outline (CAR) for collisions. `top`, `acc`, `grip`, `slow`: on a road and off it; `slide`: how much of lost grip turns into a drift; `lock`: steering angle; `mass`: tonnes.
 *  The closed car is planted on roads; the open pickup "Dhool" is light: quicker off the line and on open ground, looser in bends, slower flat out. */
export const TYPES = [
  { id: 'closed', hubs: HUBS, base: 2.6, track: 1.53, tyre: .41, top: [34, 19], acc: [8.6, 6.88], grip: [9.5, 6.2], stop: [13, 9], slow: [.035, .11], slide: .42, lock: .58, fade: 13, mass: 1.5 },
  { id: 'dhool', name: 'Dhool', hubs: [[.79, 1.42], [-.79, 1.42], [.79, -1.36], [-.79, -1.36]], base: 2.78, track: 1.58, tyre: .43, top: [30, 24], acc: [10.2, 9.2], grip: [8.4, 7.3], stop: [11.5, 10], slow: [.045, .07], slide: .60, lock: .64, fade: 11.5, mass: 1.25 },
];
/** Paint and model travel as one number, so saves and the network stay as they are: 0-5 the closed car, 6-11 the pickup. */
export const DHOOL = 6, typeOf = c => TYPES[c.tint >= DHOOL ? 1 : 0];
/** Heights under the four wheels and the plane through them. */
export function stance(sim, x, z, dir, y = Infinity, K = TYPES[0]) {
  const s = Math.sin(dir), c = Math.cos(dir), h = K.hubs.map(([a, b]) => sim.floorAt(x + a * c + b * s, z - a * s + b * c, y + .7)), low = [...h].sort((p, q) => q - p)[1] - 1.9; for (let i = 0; i < 4; i++) h[i] = Math.max(h[i], low); /* a wheel over an edge hangs, it does not pull the car over */ const f = (h[0] + h[1]) / 2, r = (h[2] + h[3]) / 2, L = (h[0] + h[2]) / 2, R = (h[1] + h[3]) / 2; return { y: (f + r) / 2, pitch: Math.atan2(f - r, K.base), roll: Math.atan2(L - R, K.track), h };
}
export const newCar = (id, x, z, dir, tint, owner = 0) => ({ id, x, z, y: 0, px: x, pz: z, py: 0, dir, pdir: dir, v: 0, s: 0, vy: 0, wy: 0, wp: 0, wr: 0, pitch: undefined, roll: 0, ppitch: 0, proll: 0, comp: [0, 0, 0, 0], pcomp: [0, 0, 0, 0], on: 4, steer: 0, th: 0, brake: false, air: false, driver: 0, owner, tint, rpm: 0, gear: 0, load: 0, slip: 0, slipF: 0, slipR: 0, bump: 0, hit: 0, still: 0, tip: 0, right: 0 });

// ---- numbers of the body
const DROOP = .13, STROKE = .15, CG = .62, IP = 1.6, IR = .5, BELLY = .3, STEEP = 1.43 /* tan 55 degrees */, LONG = [1, .88], SIDE = [1.2, 1.4], LEVER = .75 /* side forces act a little higher than the ground: it leans, but does not trip on level ground */;
const HW = CAR.wid / 2 - .02, HL = CAR.len / 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Points of the body that touch the ground: [left, up, forward]. The last six are bonnet and roof, asked only when it leans. */
const HULL = [[.85, .55, 2.05], [-.85, .55, 2.05], [.85, .55, -2.05], [-.85, .55, -2.05], [.85, .36, 0], [-.85, .36, 0], [.85, 1.15, 1.9], [-.85, 1.15, 1.9], [.66, 1.78, .4], [-.66, 1.78, .4], [.66, 1.78, -1.3], [-.66, 1.78, -1.3]];
/** Circles round the outline, for walls, blocks and dug earth. */
const RIM = [[.6, 1.75], [0, 1.75], [-.6, 1.75], [.6, .6], [-.6, .6], [.6, -.6], [-.6, -.6], [.6, -1.75], [0, -1.75], [-.6, -1.75]], RR = .35;
/** Height of the three rock models at scale 1, as far as they stand out of the ground; up to RIDE metres a wheel climbs over them. */
const ROCKS = [.56, 1.17, .48], RIDE = .52;
/** How fast each gear goes, as a share of the top speed on a road. */
const GEARS = [.21, .37, .56, .78, 1.04], SHIFT = .16;

const tall = q => q.kind.startsWith('rock') ? ROCKS[+q.kind[4]] * q.scale : 9;
/** Stones a wheel climbs over and saplings that bend: nothing that stops a car. */
export const passes = q => q.kind === 'young' || tall(q) <= RIDE;
/** What stands around a car: walls (segments), things to crash into (circles), stones to roll over, saplings that only give way. */
function around(sim, c) {
  const o = { segs: [], solid: [], stones: [], thin: [], field: false }; if (!sim.segs) return o; const r = c.rider, y0 = c.y + .45, y1 = c.y + CAR.h, seen = new Set();
  for (const [a, b] of [[0, 0], [2.6, 2.6], [2.6, -2.6], [-2.6, 2.6], [-2.6, -2.6]]) for (const e of sim.segs(c.x + a, c.z + b)) {
    const [l, s] = e; if (seen.has(e)) continue; seen.add(e); if (l[5] && r && (s.owner === r.id || sim.friend(s.owner, r.id))) continue; if (s.hold && (y0 >= s.y1 || y1 <= s.y0)) continue;
    const P = PIECES[s.kind]; if (P && s.kind !== 'house' && s.kind !== 'tower' && y0 > sim.g.raw(l[0], l[1]) + P.h * (s.top || 1) - .2) continue; o.segs.push(l);
  }
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of sim.stat.get(sim.sk(c.x + i * 4, c.z + j * 4)) || []) o.solid.push(q);
  for (const q of sim.near(c.x, c.z, 4)) if (q.kind === 'young') o.thin.push(q); else if (tall(q) > RIDE) o.solid.push(q); else o.stones.push({ x: q.x, z: q.z, H: tall(q), R: q.r + .35 });
  o.field = sim.blocks.size > 0 || sim.g.holes.size > 0 && sim.g.holes.near(c.x, c.z, 4); return o;
}
/** Ground under a wheel: height and rise per metre in x and z. Stones are domes, widened by the round tyre. */
const T = { h: 0, gx: 0, gz: 0 };
function under(sim, O, x, z, top, e = .25) {
  const h = sim.floorAt(x, z, top); T.h = h; T.gx = (sim.floorAt(x + e, z, top) - h) / e; T.gz = (sim.floorAt(x, z + e, top) - h) / e; let b = 0, bx = 0, bz = 0;
  for (const q of O.stones) { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d >= q.R) continue; const a = Math.PI * d / q.R, u = q.H * .5 * (1 + Math.cos(a)); if (u > b) { b = u; const k = d > 1e-4 ? -q.H * .5 * Math.PI / q.R * Math.sin(a) / d : 0; bx = dx * k; bz = dz * k; } }
  T.h += b; T.gx += bx; T.gz += bz; return T;
}

/** One body in motion. All of it per unit of mass, so forces are accelerations. */
class Body {
  /** Reads the car. */
  take(c, K) {
    this.x = c.x; this.y = c.y; this.z = c.z; this.dir = c.dir; this.p = c.pitch; this.r = c.roll; const s = Math.sin(c.dir), k = Math.cos(c.dir);
    this.vx = s * c.v + k * c.s; this.vz = k * c.v - s * c.s; this.vy = c.vy; this.wy = c.wy || 0; this.wp = c.wp || 0; this.wr = c.wr || 0; this.iy = 1 / Math.abs(K.hubs[0][1] * K.hubs[2][1]); this.axes();
  }
  /** And writes it back. */
  give(c) { const s = Math.sin(this.dir), k = Math.cos(this.dir); c.x = this.x; c.y = this.y; c.z = this.z; c.dir = wrap(this.dir); c.pitch = this.p; c.roll = wrap(this.r); c.v = this.vx * s + this.vz * k; c.s = this.vx * k - this.vz * s; c.vy = this.vy; c.wy = this.wy; c.wp = this.wp; c.wr = this.wr; }
  axes() {
    const s = this.sn = Math.sin(this.dir), k = this.cs = Math.cos(this.dir), sp = Math.sin(this.p), cp = Math.cos(this.p), sr = Math.sin(this.r), cr = Math.cos(this.r); let a = cr, b = -sr * sp;
    this.lx = a * k + b * s; this.ly = sr * cp; this.lz = b * k - a * s; a = -sr; b = -cr * sp; this.ux = a * k + b * s; this.uy = cr * cp; this.uz = b * k - a * s; this.fx = s * cp; this.fy = sp; this.fz = k * cp;
  }
  /** A point of the body in the world (X, Y, Z), and seen from the centre of mass (rx, ry, rz). */
  at(l, u, f) { const q = u - CG; this.rx = this.lx * l + this.ux * q + this.fx * f; this.ry = this.ly * l + this.uy * q + this.fy * f; this.rz = this.lz * l + this.uz * q + this.fz * f; this.X = this.x + this.rx + this.ux * CG; this.Y = this.y + this.ry + this.uy * CG; this.Z = this.z + this.rz + this.uz * CG; }
  /** Speed of that point along a direction. */
  speed(rx, ry, rz, nx, ny, nz) { const ax = -this.wp * this.cs + this.wr * this.fx, ay = this.wy + this.wr * this.fy, az = this.wp * this.sn + this.wr * this.fz; return (this.vx + ay * rz - az * ry) * nx + (this.vy + az * rx - ax * rz) * ny + (this.vz + ax * ry - ay * rx) * nz; }
  /** How easily the point gives way along a direction (1 = the whole mass has to move). */
  ease(rx, ry, rz, nx, ny, nz) { const tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx, p = tx * this.cs - tz * this.sn, r = tx * this.fx + ty * this.fy + tz * this.fz; return 1 + ty * ty * this.iy + p * p / IP + r * r / IR; }
  push(rx, ry, rz, jx, jy, jz) { this.vx += jx; this.vy += jy; this.vz += jz; const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx; this.wy += ty * this.iy; this.wp -= (tx * this.cs - tz * this.sn) / IP; this.wr += (tx * this.fx + ty * this.fy + tz * this.fz) / IR; }
  /** A blow against something solid with normal n: stops the way in, springs back a little, rubs along it. Returns how hard it was. */
  strike(rx, ry, rz, nx, ny, nz, mu, back = .12) {
    const v = this.speed(rx, ry, rz, nx, ny, nz); if (v >= 0) return 0; const j = -v * (1 + (v < -2 ? back : 0)) / this.ease(rx, ry, rz, nx, ny, nz); this.push(rx, ry, rz, nx * j, ny * j, nz * j);
    const s = this.speed(rx, ry, rz, 1, 0, 0), u = this.speed(rx, ry, rz, 0, 1, 0), w = this.speed(rx, ry, rz, 0, 0, 1), n = s * nx + u * ny + w * nz, tx = s - n * nx, ty = ny ? u - n * ny : 0, tz = w - n * nz, t = Math.hypot(tx, ty, tz);
    if (t > 1e-3) { const e = Math.min(mu * j, t / this.ease(rx, ry, rz, tx / t, ty / t, tz / t)) / t; this.push(rx, ry, rz, -tx * e, -ty * e, -tz * e); } return -v;
  }
  move(h) {
    const x = this.x + this.ux * CG + this.vx * h, y = this.y + this.uy * CG + this.vy * h, z = this.z + this.uz * CG + this.vz * h; this.dir += this.wy * h; this.r += this.wr * h; this.p += this.wp * h;
    if (Math.abs(this.p) > 1.3) { this.p = Math.sign(this.p) * 1.3; this.wp = 0; } this.axes(); this.x = x - this.ux * CG; this.y = y - this.uy * CG; this.z = z - this.uz * CG;
  }
}
const B = new Body(), W = [0, 1, 2, 3].map(() => ({ n: 0, rx: 0, ry: 0, rz: 0, nx: 0, ny: 1, nz: 0 }));

/** Full lock at this speed: what the tyres can use, so a phone's stick never asks for more; `beta`: room to steer against a slide. */
export const lockAt = (K, v, at = 1, beta = 0) => Math.min(K.lock, K.lock / (1 + (v / K.fade) ** 2) + .035, Math.atan(1.1 * K.grip[at] * SIDE[at] * K.base / Math.max(1, v * v)) + .05 + beta);
/** Engine and gearbox: turns by the road speed, clutch when starting, an automatic that shifts up late under load. Returns the pull (share of full). */
function engine(c, K, dt, th, on) {
  if (!on) { c.rpm = Math.max(0, c.rpm - dt * 1.5); c.gear = 0; c.load = 0; return 0; }
  const v = c.v, idle = .14, back = v < -.6 || v < .6 && th < 0, u = Math.abs(v) / K.top[0]; if (back) c.gear = -1; else if (c.gear < 1) c.gear = 1; c.shift = Math.max(0, (c.shift || 0) - dt);
  if (c.gear > 0 && !c.shift && !c.air) { const up = .62 + .3 * Math.max(0, th); if (c.gear < 5 && u / GEARS[c.gear - 1] > up) { c.gear++; c.shift = SHIFT; } else if (c.gear > 1 && u / GEARS[c.gear - 2] < up - .22) { c.gear--; c.shift = SHIFT * .6; } }
  const spin = c.air && th ? 1 : Math.min(1, (u + (c.spin || 0) / K.top[0]) / (c.gear < 0 ? GEARS[0] : GEARS[c.gear - 1])), pull = back ? Math.max(0, -th) : Math.max(0, th), want = Math.max(idle + pull * .24 * Math.max(0, 1 - u / .1), spin);
  c.rpm += clamp(want - c.rpm, -2.6 * dt, 3.4 * dt); const cut = c.rpm >= .995 && spin >= 1 ? .3 : 1 /* limiter */; c.load += ((c.shift ? .15 : c.air ? pull * .25 : pull * cut) - c.load) * Math.min(1, dt * 14); return c.shift ? .7 : 1;
}
/** Another person's car as told by the server: leans, wheels and engine are worked out here. `lean`: how far it lies over, if it does. */
export function follow(sim, c, dt, lean) {
  const K = typeOf(c), q = stance(sim, c.x, c.z, c.dir, c.y + .2, K); if (c.pitch === undefined) { c.pitch = q.pitch; c.roll = q.roll; } c.ppitch = c.pitch; c.proll = c.roll; const a = Math.min(1, dt * 9);
  if (!c.air || lean) { c.pitch += ((lean ? 0 : q.pitch) - c.pitch) * a; c.roll = wrap(c.roll + wrap((lean || q.roll) - c.roll) * a); }
  for (let i = 0; i < 4; i++) { const [l, f] = K.hubs[i], g = q.h[i] - (c.y + l * Math.sin(c.roll) + f * Math.sin(c.pitch)), to = c.air || lean ? -DROOP : clamp(g, -DROOP, STROKE); c.pcomp[i] = c.comp[i]; c.bump = Math.max(c.bump, Math.min(1, Math.abs(to - c.comp[i]) / dt / 5 - .25)); c.comp[i] += (to - c.comp[i]) * Math.min(1, dt * 20); }
  c.on = c.air ? 0 : 4; c.bump *= 1 - Math.min(1, dt * 7); const acc = (c.v - (c.was ?? c.v)) / dt; c.was = c.v; engine(c, K, dt, c.driver ? clamp(acc / 4 + c.v / 40, 0, 1) : 0, !!c.driver); c.slipF = c.air ? 0 : Math.abs(c.s) * .6; c.slip = c.slipR = c.air ? 0 : Math.abs(c.s) * .8 + (c.hand ? Math.min(6, Math.abs(c.v)) : 0);
}
/** How far a car lies over, in 16 steps for the network: 0 for one that stands on its wheels. */
export const leanBits = c => Math.abs(c.roll) > .9 ? (Math.round(c.roll / Math.PI * 8) & 15) << 4 : 0, leanOf = f => { const q = f >> 4 & 15; return (q > 8 ? q - 16 : q) * Math.PI / 8; };
/** Puts a car that lies on its side or roof back on its wheels, in one smooth turn. */
function rise(sim, c, dt, K) {
  c.right = Math.min(1, c.right + dt / .9); const k = c.right ** 2 * (3 - 2 * c.right), f = c.from, q = stance(sim, c.x, c.z, c.dir, c.floor + .3, K); c.pitch = f[1] + (q.pitch - f[1]) * k; c.roll = wrap(f[2] + wrap(q.roll - f[2]) * k); c.y = f[0] + (q.y + .06 - f[0]) * k + Math.sin(k * Math.PI) * .45;
  c.v = c.s = c.wy = c.wp = c.wr = c.vy = 0; c.air = false; c.on = 0; for (let i = 0; i < 4; i++) c.comp[i] += (-DROOP - c.comp[i]) * .2; if (c.right >= 1) { c.right = 0; c.tip = 0; }
}
const floors = (sim, c, K) => { const s = Math.sin(c.dir), k = Math.cos(c.dir); let a = 0; for (const [l, f] of K.hubs) a += sim.floorAt(c.x + l * k + f * s, c.z - l * s + f * k, c.y + .6); return a; };

/** One step of a car. `w`: { th, st, s } = throttle, steering, handbrake. Returns how hard it hit something (m/s). */
export function drive(sim, c, dt, w) {
  const K = typeOf(c), on = !!c.driver, th = on ? clamp(w.th || 0, -1, 1) : 0, st = on ? clamp(w.st || 0, -1, 1) : 0, hand = on ? !!w.s : false;
  if (c.pitch === undefined) { const q = stance(sim, c.x, c.z, c.dir, c.y || Infinity, K); c.pitch = q.pitch; c.roll = q.roll; }
  c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; c.ppitch = c.pitch; c.proll = c.roll; for (let i = 0; i < 4; i++) c.pcomp[i] = c.comp[i]; c.bump *= Math.max(0, 1 - 7 * dt); c.hit *= Math.max(0, 1 - 4 * dt);
  // a parked car sleeps until someone gets in, something hits it, or the ground under it changes
  if (!on && c.still >= 1 && !c.right && Math.abs(c.v) + Math.abs(c.s) < .02) {
    const same = c.sx === c.x && c.sy === c.y && c.sz === c.z, look = !same || (c.nap = (c.nap || 0) + 1) % 30 === 0, g = look ? floors(sim, c, K) : c.ground;
    if (same && Math.abs(g - c.ground) < .02) { c.v = c.s = c.th = c.slip = c.slipF = c.slipR = 0; c.brake = c.hand = false; c.steer *= .9; engine(c, K, dt, 0, false); return 0; } c.still = 0;
  }
  if (c.right) { rise(sim, c, dt, K); return 0; }
  const road = sim.smoothRoad(c.x, c.z), at = road ? 0 : 1, v = c.v, av = Math.abs(v), braking = th < 0 && v > .6 || th > 0 && v < -.6, hold = !th && av < .4; c.th = th; c.brake = braking || hand; c.hand = hand;
  const side = K.grip[at] * SIDE[at], beta = av > 2 ? Math.abs(c.s) / av : 0, lock = lockAt(K, v, at, beta); c.steer += clamp(st * lock - c.steer, -2.6 * dt, 2.6 * dt);
  const pull = engine(c, K, dt, th, on), low = 1 + Math.max(0, Math.sin(c.grade || 0) * Math.sign(th || 1)) * (av < 7 ? 1.1 : 7.7 / av) /* low gears on a climb */, O = around(sim, c);
  let go = 0, stop = 0; if (braking) stop = K.stop[at]; else if (th > 0) go = th * K.acc[at] * Math.max(0, 1 - (v / K.top[at]) ** 2 * .98) * pull * low; else if (th < 0) go = th * 5 * Math.max(0, 1 + v / 7) * low; if (hold) stop = K.stop[at]; if (!stop) stop = av * K.slow[at] + (th ? .15 : on ? .9 + 1.1 * c.rpm : 3);
  B.take(c, K); const n = Math.max(1, Math.ceil(dt / .0085)), h = dt / n, sf = Math.sin(c.steer), cf = Math.cos(c.steer); let hit = 0, slipF = 0, slipR = 0, wheels = 0, touch = 0;
  for (const q of O.thin) { const dx = q.x - c.x, dz = q.z - c.z, u = dx * B.cs - dz * B.sn, f = dx * B.sn + dz * B.cs; if (Math.abs(u) < HW + q.r && Math.abs(f) < HL + q.r) { const k = 1 - Math.min(.5, .35 * dt); B.vx *= k; B.vz *= k; if (av > 2) c.bump = Math.max(c.bump, .25); } }
  const block = (px, pz, nx, nz, d) => { hit = Math.max(hit, B.strike(px - B.x, 0, pz - B.z, nx, 0, nz, .3)); B.x += nx * Math.min(d, .4); B.z += nz * Math.min(d, .4); };
  // touches along one flat face count as one blow in their middle, so a car that meets a wall squarely is not turned
  const F = { n: 0, x: 0, z: 0, nx: 0, nz: 0, d: 0 }, flush = () => { if (F.n) { const l = Math.hypot(F.nx, F.nz) || 1; block(F.x / F.n, F.z / F.n, F.nx / l, F.nz / l, F.d); F.n = 0; } }, face = (px, pz, nx, nz, d) => { if (F.n && (F.nx * nx + F.nz * nz) / F.n < .93) flush(); if (!F.n) F.x = F.z = F.nx = F.nz = F.d = 0; F.n++; F.x += px; F.z += pz; F.nx += nx; F.nz += nz; F.d = Math.max(F.d, d); };
  const post = (ox, oz, r) => {
    const dx = ox - B.x, dz = oz - B.z, u = dx * B.cs - dz * B.sn, f = dx * B.sn + dz * B.cs, a = clamp(u, -HW, HW), b = clamp(f, -HL, HL), d = Math.hypot(u - a, f - b); if (d >= r) return; let nu = 0, nf = 0, dep;
    if (d > 1e-4) { nu = (a - u) / d; nf = (b - f) / d; dep = r - d; } else if (HW - Math.abs(u) < HL - Math.abs(f)) { nu = -Math.sign(u) || 1; dep = r + HW - Math.abs(u); } else { nf = -Math.sign(f) || 1; dep = r + HL - Math.abs(f); } block(B.x + a * B.cs + b * B.sn, B.z - a * B.sn + b * B.cs, nu * B.cs + nf * B.sn, nf * B.cs - nu * B.sn, dep);
  };
  const gap = (x, z) => Math.min(sim.blocks.gap(x, z, B.y + .45, B.y + CAR.h, RR), sim.g.holes.size ? sim.g.holes.gap(x, z, B.y + .45, B.y + CAR.h, RR) : 9);
  if (c.wade > .8) { const k = Math.min(1, dt * 2.5); B.p -= B.p * k * .5; B.r -= wrap(B.r) * k * .5; B.wp *= 1 - k; B.wr *= 1 - k; B.axes(); } // it floats level
  for (let a = 0; a < n; a++) {
    B.vy = Math.max(-45, B.vy - G * h); let load = 0; wheels = 0; touch = 0;
    for (let i = 0; i < 4; i++) { // springs
      const q = W[i], [l, f] = K.hubs[i]; q.n = 0; B.at(l, 0, f); if (B.uy < .35) { c.comp[i] += (-DROOP - c.comp[i]) * .2; continue; }
      const g = under(sim, O, B.X, B.Z, B.Y + .55), s2 = g.gx * g.gx + g.gz * g.gz; let d = (g.h - B.Y) / B.uy; if (d <= -DROOP || s2 > STEEP * STEEP) { c.comp[i] = Math.max(-DROOP, c.comp[i] - 3 * h); continue; }
      const rate = -B.speed(B.rx, B.ry, B.rz, -g.gx, 1, -g.gz), fast = Math.abs(rate) - 1.2, S = Math.min(28, Math.max(0, G / 4 * (1 + d / DROOP) + Math.max(0, d - STROKE) * 110 + 1.9 * Math.sign(rate) * (fast < 0 ? Math.abs(rate) : 1.2 + fast * .22))); if (rate > 1.1 && av > 1) c.bump = Math.max(c.bump, Math.min(1, (rate - .9) / 4)); if (d > .26) { B.y += (d - .26) * .25; d = .26; }
      c.comp[i] = d; wheels++; const len = Math.sqrt(1 + s2); q.n = S * len; load += q.n; q.nx = -g.gx / len; q.ny = 1 / len; q.nz = -g.gz / len; q.rx = B.rx; q.ry = B.ry; q.rz = B.rz;
    }
    for (const q of W) if (q.n) B.push(q.rx, q.ry, q.rz, q.nx * q.n * h, q.ny * q.n * h, q.nz * q.n * h);
    if (load > 0) for (let i = 0; i < 4; i++) { // tyres: along and across the wheel, together never more than the load allows
      const q = W[i]; if (!q.n) continue; const front = i < 2, X = front ? B.fx * cf + B.lx * sf : B.fx, Y = front ? B.fy * cf + B.ly * sf : B.fy, Z = front ? B.fz * cf + B.lz * sf : B.fz, dn = X * q.nx + Y * q.ny + Z * q.nz; let ax = X - q.nx * dn, ay = Y - q.ny * dn, az = Z - q.nz * dn; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al; const bx = q.ny * az - q.nz * ay, by = q.nz * ax - q.nx * az, bz = q.nx * ay - q.ny * ax;
      const vl = B.speed(q.rx, q.ry, q.rz, ax, ay, az), ry = q.ry * LEVER, vs = B.speed(q.rx, ry, q.rz, bx, by, bz), share = q.n / load, locked = hand && !front, cap = (locked ? Math.max(stop, 15) : stop) * h * share, drivet = go * h * Math.min(share, .3) /* no wheelies */; let jl = clamp(-vl / B.ease(q.rx, q.ry, q.rz, ax, ay, az), -cap, cap) + (locked ? 0 : drivet), js = -vs / B.ease(q.rx, ry, q.rz, bx, by, bz);
      const m1 = LONG[at] * q.n * h, m2 = side / G * q.n * h * (locked ? .5 : 1) * (Math.abs(vs) > .8 ? 1 - .22 * K.slide : 1) * (!front && th > 0 ? 1 - .12 * th * K.slide : 1), t = Math.hypot(jl / m1, js / m2), last = a === n - 1;
      if (t > 1) { jl /= t; js /= t; if (last) { const e = Math.min(8, Math.abs(vs) + (Math.abs(drivet) > m1 ? 2.5 * (Math.abs(drivet) / m1 - 1) + 1 : 0)); if (front) slipF = Math.max(slipF, e); else slipR = Math.max(slipR, e); } } if (locked && last) slipR = Math.max(slipR, Math.min(8, Math.abs(vl))); B.push(q.rx, q.ry, q.rz, ax * jl, ay * jl, az * jl); B.push(q.rx, ry, q.rz, bx * js, by * js, bz * js);
    }
    if (hand && wheels > 2 && av > 4) { const b = Math.atan2(B.vx * B.cs - B.vz * B.sn, Math.abs(B.vx * B.sn + B.vz * B.cs)); const far = Math.abs(b) - .75; B.wy += st * 3.3 * Math.max(0, 1 - Math.abs(b) / .8) * h; if (far > 0 && b * B.wy < 0) B.wy *= 1 - Math.min(.5, far * 14 * h); /* a drift, not a spin */ } if (wheels > 1) B.wy *= 1 - .5 * h; B.wr *= 1 - .3 * h; B.wp *= 1 - .3 * h;
    // the body itself on the ground: bumpers, belly, sides and roof. Ground steeper than about 55 degrees is a wall, whatever the speed.
    for (let i = 0; i < HULL.length; i++) {
      if (i === 6 && B.uy > .8) break; const [l, u, f] = HULL[i]; B.at(l, u, f); const X = B.X, Z = B.Z, top = B.Y + .3, d = sim.floorAt(X, Z, top) - B.Y; if (d <= 0) continue; const e = .3, gx = (sim.floorAt(X + e, Z, top) - sim.floorAt(X - e, Z, top)) / (2 * e), gz = (sim.floorAt(X, Z + e, top) - sim.floorAt(X, Z - e, top)) / (2 * e), g = Math.hypot(gx, gz); touch++;
      if (g > STEEP) face(X, Z, -gx / g, -gz / g, Math.min(.25, d / g));
      else { const q = Math.sqrt(1 + g * g), k = Math.min(.12, d / q) * .6; hit = Math.max(hit, .6 * B.strike(B.rx, B.ry, B.rz, -gx / q, 1 / q, -gz / q, .4, .1)); B.x -= gx / q * k; B.y += k / q; B.z -= gz / q * k; }
    }
    flush(); if (B.uy > .5) for (const q of O.stones) { const dx = q.x - B.x, dz = q.z - B.z, u = dx * B.cs - dz * B.sn, f = dx * B.sn + dz * B.cs; if (Math.abs(u) > .5 || Math.abs(f) > HL) continue; B.at(u, BELLY, f); const d = sim.floorAt(q.x, q.z, B.Y + .3) + q.H * .95 - B.Y; if (d <= 0) continue; touch++; hit = Math.max(hit, .5 * B.strike(B.rx, B.ry, B.rz, 0, 1, 0, .3, 0)); B.y += Math.min(d, .03); }
    // things that stand
    for (const q of O.solid) if (Math.abs(q.x - B.x) < 3 + q.r && Math.abs(q.z - B.z) < 3 + q.r) post(q.x, q.z, q.r);
    for (const l of O.segs) {
      post(l[0], l[1], l[4]); post(l[2], l[3], l[4]); const ex = l[2] - l[0], ez = l[3] - l[1], L2 = ex * ex + ez * ez || 1;
      for (const [u, f] of RIM) { const x = B.x + u * B.cs + f * B.sn, z = B.z - u * B.sn + f * B.cs, t = ((x - l[0]) * ex + (z - l[1]) * ez) / L2; if (t < 0 || t > 1) continue; const dx = x - l[0] - ex * t, dz = z - l[1] - ez * t, d = Math.hypot(dx, dz), k = l[4] + RR - d; if (k > 0 && d > 1e-4) face(x - dx / d * RR, z - dz / d * RR, dx / d, dz / d, k); }
    }
    if (O.field) for (const [u, f] of RIM) { const x = B.x + u * B.cs + f * B.sn, z = B.z - u * B.sn + f * B.cs, d = gap(x, z); if (d >= 0) continue; const e = .06, gx = gap(x + e, z) - gap(x - e, z), gz = gap(x, z + e) - gap(x, z - e), g = Math.hypot(gx, gz); if (g > 1e-4) face(x - gx / g * RR, z - gz / g * RR, gx / g, gz / g, -d); }
    flush(); B.move(h);
  }
  const fell = c.air, fall = -c.vy; B.give(c); c.on = wheels; if (wheels) { let x = 0, y = 0; for (const q of W) if (q.n) { x -= (q.nx * B.sn + q.nz * B.cs) * q.n; y += q.ny * q.n; } c.grade = Math.atan2(x, y); } c.air = wheels === 0 && !touch; if (fell && !c.air) { c.land = Math.min(1, Math.max(0, fall / 9)); c.bump = Math.max(c.bump, c.land); hit = Math.max(hit, fall > 5 ? fall * .5 : 0); }
  if (!sim.carDry(c.x, c.z, c)) { hit = Math.max(hit, Math.hypot(c.v, c.s)); if (sim.carDry(c.x, c.pz, c)) c.z = c.pz; else if (sim.carDry(c.px, c.z, c)) c.x = c.px; else { c.x = c.px; c.z = c.pz; } c.v *= -.12; c.s *= -.12; }
  if ((hold || hand && !go) && wheels > 2 && Math.hypot(c.v, c.s, c.vy) < .05 && Math.abs(c.wy) + Math.abs(c.wp) + Math.abs(c.wr) < .08) c.v = c.s = c.vy = c.wy = c.wp = c.wr = 0;
  c.slipF = slipF; c.slipR = slipR; c.slip = Math.max(slipF, slipR); c.spin = Math.max(0, slipR - Math.abs(c.s)); if (hit > c.hit) c.hit = hit;
  // lying on the side or the roof, or hung up with the wheels in the air: two seconds, then back on the wheels
  const slow = Math.hypot(c.v, c.s, c.vy) < 1.5, up = B.uy; c.tip = up < .5 && slow || on && th && wheels < 2 && slow ? c.tip + dt : Math.max(0, c.tip - dt * 2);
  if (c.tip > 2) { c.right = 1e-6; c.from = [c.y, c.pitch, c.roll]; c.floor = -Infinity; for (const [l, u, k] of HULL) { B.at(l, u, k); c.floor = Math.max(c.floor, sim.floorAt(B.X, B.Z, B.Y + .5)); } }
  c.still = !on && !c.air && up > .5 && Math.hypot(c.v, c.s, c.vy) < .06 && Math.abs(c.wr) + Math.abs(c.wp) + Math.abs(c.wy) < .05 ? c.still + dt * 2 : 0; if (c.still >= 1) { c.v = c.s = c.vy = c.wy = c.wp = c.wr = 0; c.sx = c.x; c.sy = c.y; c.sz = c.z; c.ground = floors(sim, c, K); }
  return hit;
}

/** Two cars that overlap: pushed apart the shortest way, and the blow shared by weight, with spin. `fixed`: b does not move. Returns the strength of the blow (m/s). */
export function meet(a, b, fixed) {
  const X = b.x - a.x, Z = b.z - a.z; if (X * X + Z * Z > 22 || Math.abs(a.y - b.y) > 1.7) return 0; const hw = CAR.wid / 2, hl = CAR.len / 2, reach = (c, x, z) => { const s = Math.sin(c.dir), k = Math.cos(c.dir); return hl * Math.abs(s * x + k * z) + hw * Math.abs(k * x - s * z); }; let best = 9, nx = 0, nz = 1;
  for (const t of [a.dir, a.dir + Math.PI / 2, b.dir, b.dir + Math.PI / 2]) { let x = Math.sin(t), z = Math.cos(t), d = X * x + Z * z; if (d < 0) { x = -x; z = -z; d = -d; } const o = reach(a, x, z) + reach(b, x, z) - d; if (o <= 0) return 0; if (o < best - 1e-6) { best = o; nx = x; nz = z; } }
  const ia = 1 / typeOf(a).mass, ib = fixed ? 0 : 1 / typeOf(b).mass, m = ia + ib, D = best + .004; a.x -= nx * D * ia / m; a.z -= nz * D * ia / m; b.x += nx * D * ib / m; b.z += nz * D * ib / m; a.still = 0; if (!fixed) b.still = 0;
  // where they touch: the middle of the corners that are inside the other one
  let px = 0, pz = 0, n = 0; for (const [p, q] of [[a, b], [b, a]]) { const s = Math.sin(p.dir), k = Math.cos(p.dir), S = Math.sin(q.dir), C = Math.cos(q.dir); for (const u of [-hw, hw]) for (const f of [-hl, hl]) { const x = p.x + u * k + f * s, z = p.z - u * s + f * k, dx = x - q.x, dz = z - q.z; if (Math.abs(dx * C - dz * S) < hw + .12 && Math.abs(dx * S + dz * C) < hl + .12) { px += x; pz += z; n++; } } } if (n) { px /= n; pz /= n; } else { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; }
  const speed = c => { const s = Math.sin(c.dir), k = Math.cos(c.dir); return [s * c.v + k * c.s, k * c.v - s * c.s]; }, va = speed(a), vb = speed(b), I = 1.9, ax = px - a.x, az = pz - a.z, bx = px - b.x, bz = pz - b.z, wa = a.wy || 0, wb = b.wy || 0;
  const rel = (x, z) => (va[0] + wa * az - vb[0] - wb * bz) * x + (va[1] - wa * ax - vb[1] + wb * bx) * z, inv = (x, z) => m + (az * x - ax * z) ** 2 * ia / I + (bz * x - bx * z) ** 2 * ib / I, v = rel(nx, nz); if (v <= 0) return 0;
  const j = v * (v > 1.5 ? 1.18 : 1) / inv(nx, nz), tx = nz, tz = -nx, f = clamp(rel(tx, tz) / inv(tx, tz), -.3 * j, .3 * j), jx = nx * j + tx * f, jz = nz * j + tz * f;
  const put = (c, w, [x, z], i, rx, rz, q) => { const s = Math.sin(c.dir), k = Math.cos(c.dir); x += q * jx * i; z += q * jz * i; c.v = x * s + z * k; c.s = x * k - z * s; c.wy = w + q * (rz * jx - rx * jz) * i / I; c.hit = Math.max(c.hit || 0, v); }; put(a, wa, va, ia, ax, az, -1); if (!fixed) put(b, wb, vb, ib, bx, bz, 1); return v;
}
/** All cars against each other. Two that both sleep are only looked at when `all` is set, so an old save with cars inside each other sorts itself out. */
export function meetAll(cars, all, blow) {
  const l = [...cars.values()]; for (let k = 0; k < 6; k++) { let any = false; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (!all && a.still >= 1 && b.still >= 1 || Math.abs(a.x - b.x) > 5 || Math.abs(a.z - b.z) > 5) continue; const x = a.x, z = a.z, v = meet(a, b); if (a.x !== x || a.z !== z) any = true; if (v > 0) blow?.(a, b, v); } if (!any) break; }
}
