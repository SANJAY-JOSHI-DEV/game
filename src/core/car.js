// A car as the rules see it: engine, brakes, tyre grip, slides, jumps over crests and collisions. Fixed step, no renderer.
export const CAR = { len: 4.2, wid: 1.9, base: 2.6, track: 1.53, top: 34, r: .95, h: 1.9, tyre: .41 };
const G = 9.81 * 1.35, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Wheels as [left, forward]: front left, front right, rear left, rear right. */
export const HUBS = [[.765, 1.33], [-.765, 1.33], [.765, -1.27], [-.765, -1.27]];
/** Heights under the four wheels and the plane through them. */
export function stance(sim, x, z, dir, y = Infinity) {
  const s = Math.sin(dir), c = Math.cos(dir), h = HUBS.map(([a, b]) => sim.floorAt(x + a * c + b * s, z - a * s + b * c, y + .7)), low = [...h].sort((p, q) => q - p)[1] - .62; for (let i = 0; i < 4; i++) h[i] = Math.max(h[i], low); /* a wheel over an edge hangs, it does not pull the car over */ const f = (h[0] + h[1]) / 2, r = (h[2] + h[3]) / 2, L = (h[0] + h[2]) / 2, R = (h[1] + h[3]) / 2; return { y: (f + r) / 2, pitch: Math.atan2(f - r, 2.6), roll: Math.atan2(L - R, 1.53), h };
}
export const newCar = (id, x, z, dir, tint, owner = 0) => ({ id, x, z, y: 0, px: x, pz: z, py: 0, dir, pdir: dir, v: 0, s: 0, vy: 0, steer: 0, th: 0, brake: false, air: false, driver: 0, owner, tint });
/** Free distance for the car body: three circles along its length. */
export function room(sim, c, x, z, dir) { let d = 9; const s = Math.sin(dir), k = Math.cos(dir); for (const o of [1.15, 0, -1.15]) d = Math.min(d, sim.clearance(x + s * o, z + k * o, c.rider, c.y + .45, c.y + CAR.h) - CAR.r + .3); return d; }
export function drive(sim, c, dt, w) {
  c.px = c.x; c.pz = c.z; c.py = c.y; c.pdir = c.dir; const on = c.driver || c.npc; if (!on && !c.air && Math.abs(c.v) < .02 && Math.abs(c.s) < .02) { c.v = c.s = 0; c.th = 0; c.steer *= .9; return; }
  const th = on ? clamp(w.th || 0, -1, 1) : 0, st = on ? clamp(w.st || 0, -1, 1) : 0, hand = on ? w.s : false; c.th = th;
  const lock = .58 / (1 + (c.v / 13) ** 2) + .035; c.steer += clamp(st * lock - c.steer, -2.6 * dt, 2.6 * dt); const g = stance(sim, c.x, c.z, c.dir, c.y), road = sim.smoothRoad(c.x, c.z), grip = (road ? 9.5 : 6.2) * (hand ? .42 : 1), top = road ? CAR.top : 19;
  if (!c.air) {
    const fwd = c.v > -.3, braking = th < 0 && c.v > .6 || th > 0 && c.v < -.6; c.brake = braking || hand; c.hand = !!hand; let a = 0; if (braking) a = Math.sign(th) * (road ? 13 : 9); else if (th > 0) a = th * 8.6 * Math.max(0, 1 - (c.v / top) ** 2 * .98) * (road ? 1 : .8); else if (th < 0) a = th * 5 * Math.max(0, 1 + c.v / 7); if (hand) a -= Math.sign(c.v) * 7.5;
    a -= Math.sin(g.pitch) * G * .8; a -= c.v * (road ? .035 : .11) + Math.sign(c.v) * (Math.abs(c.v) < .3 ? 0 : th ? .15 : .9); if (!fwd && !th) a += 1; const v0 = c.v; c.v += a * dt; if (!th && Math.abs(c.v) < .35 && Math.abs(g.pitch) < .28 || !th && v0 * c.v < 0) c.v = 0; if (hand && v0 * c.v < 0) c.v = 0;
    // The tyres can only turn the car so fast; whatever is left becomes a slide.
    let yaw = c.v * Math.tan(c.steer) / CAR.base; const lat = Math.abs(yaw * c.v), over = Math.max(0, lat - grip); if (over > 0) { yaw *= 1 - .45 * over / lat; c.s += Math.sign(c.steer) * over * dt * (hand ? .9 : .42) * Math.sign(c.v); c.v -= Math.sign(c.v) * over * dt * .26; } if (hand && Math.abs(c.v) > 4) yaw *= 1.5; c.s -= clamp(c.s, -grip * .8 * dt, grip * .8 * dt); c.s = clamp(c.s, -9, 9); c.dir = Math.atan2(Math.sin(c.dir + yaw * dt), Math.cos(c.dir + yaw * dt));
  }
  const s = Math.sin(c.dir), k = Math.cos(c.dir), vx = s * c.v + k * c.s, vz = k * c.v - s * c.s, nx = c.x + vx * dt, nz = c.z + vz * dt; let hit = 0;
  const can = (x, z, d) => { const a = room(sim, c, x, z, d); return (a >= 0 || a > room(sim, c, c.x, c.z, c.pdir) + 1e-6) && sim.carDry(x, z, c) && stance(sim, x, z, d, c.y).y - c.y < .9; };
  if (can(nx, nz, c.dir)) { c.x = nx; c.z = nz; } else if (can(c.x, c.z, c.dir) && (can(nx, c.z, c.dir) || can(c.x, nz, c.dir))) { hit = Math.abs(c.v) * .35; if (can(nx, c.z, c.dir)) c.x = nx; else c.z = nz; c.v *= .90; c.s *= .7; } else { hit = Math.hypot(c.v, c.s); c.dir = c.pdir; c.v *= -.28; c.s *= -.2; if (Math.abs(c.v) < .4) c.v = 0; }
  const q = stance(sim, c.x, c.z, c.dir, c.y); if (c.air) { c.vy -= G * dt; c.y += c.vy * dt; if (c.y <= q.y) { hit = Math.max(hit, -c.vy > 5 ? -c.vy * .5 : 0); c.land = Math.min(1, Math.max(0, -c.vy / 9)); c.y = q.y; c.vy = 0; c.air = false; } }
  else { const up = (q.y - c.py) / dt, fall = c.vy - G * dt; if (up < fall - .6) { c.air = true; c.vy = Math.min(c.vy, 9); c.y += c.vy * dt; } else { c.vy = clamp(up, -9, 9); c.y = q.y; } } return hit;
}
