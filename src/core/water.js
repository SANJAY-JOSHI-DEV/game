// Water as the rules know it: where its surface is, wading, swimming, breath, and what happens to cars in it. No renderer.
// Phones run the same code for their own character and car; harm, rescue and towing are the server's business.
import { FALLS, LAKE, SPRING, SPRING_Y, TERRACE, pondY, riverX, riverW, inWorld } from './world.js';
/** Metres and metres per second. `deep`: from here on one swims, `stand`: the bed carries again, `float`: how far the soles hang below the surface. */
export const SWIM = { deep: 1.35, stand: 1.22, float: 1.3, head: 1.72, go: 1.5, fast: 2.5, dive: 1.35, rise: 1.6, breath: 20, harm: 4 };
export const FORD = { easy: .3, max: .65, stall: .72, float: .95, sink: 9 };
const STEP = 1 / 30, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), r2 = v => Math.round(v * 100) / 100;
/** Height of the water surface over ground of height `h`, or null where there is none. */
export function level(x, z, h) {
  if (h < 0) return 0;
  if (Math.abs(x - TERRACE.x) < 90 && Math.abs(z - TERRACE.z) < 90) for (const f of TERRACE.falls) if (Math.hypot(x - f.px, z - f.pz) < 8.4) { const y = pondY(f); if (h < y) return y; }
  if (Math.abs(x - SPRING.x) < 5.6 && Math.hypot(x - SPRING.x, z - SPRING.z) < 5.6 && h < SPRING_Y()) return SPRING_Y();
  if (x < FALLS.x && x > FALLS.spring[0] - 16 && Math.abs(z - (FALLS.z + FALLS.spring[1]) / 2) < 46 && h < FALLS.y - .02 && h > FALLS.y - 1.3) return FALLS.y - .02;
  return null;
}
/** Speed of the current: [x, z]. The river runs along its bed, faster in the middle; the lake is still. */
export function flow(x, z) {
  const u = Math.abs(x - riverX(z)) / (riverW(z) + 5); if (u >= 1 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 40) return [0, 0];
  const d = riverX(z + .5) - riverX(z - .5), k = .5 * (1 - u * u) / Math.hypot(d, 1); return [d * k, k];
}
/** How fast one walks with the water `d` metres up the body, as a part of the dry speed. */
export const wadeK = d => 1 - .70 * clamp((d - .06) / 1.05, 0, 1) ** .8;
/** Orders that need firm ground. */
export const LAND_ONLY = new Set(['act', 'pick', 'build', 'block', 'mine', 'contest', 'emote', 'attack', 'reload', 'weapon', 'aim', 'roll', 'enter', 'forage', 'pack', 'c_place', 'c_part', 'c_break', 'c_dig', 'c_use']);

export class Wet {
  constructor(sim) { this.sim = sim; }
  get remote() { return this.sim.sys.combat.remote; }
  splash(o, f, depth, more) { this.sim.emit({ type: 'splash', id: more?.car ? o.driver : o.id, ...(more?.car && { c: o.id }), x: r2(o.x), y: r2(o.y + depth), z: r2(o.z), f: r2(clamp(f, .03, 1)), depth: r2(depth), ...more }); }
  /** Called for everyone at the start of each step on foot. Sets how deep they stand (`sub`); returns true while swimming, which it takes care of itself. */
  body(r) {
    const S = this.sim, h = S.g.raw(r.x, r.z), L = level(r.x, r.z, h), dry = !r.sub || r.sub < .06; if (L === null || r.y > L) { r.swim = false; r.sub = 0; this.breathe(r, false); return false; }
    const f = S.floorAt(r.x, r.z, r.y + .55); r.sub = L - r.y;
    if (dry && r.sub >= .06) { this.splash(r, r.air ? -r.vy / 9 : r.speed * .05, r.sub); r.wade = 0; }
    if (!r.swim && L - f > SWIM.deep && r.y < L - SWIM.stand) { Object.assign(r, { swim: true, air: false, roll: null, busy: 0, act: null, emote: null, low: false, go: undefined, up: 0, stroke: 0 }); r.vy = clamp(r.vy * .6, -6, 0); r.speed = Math.min(r.speed, SWIM.fast + 1); }
    if (r.swim) { this.swim(r, L, f); return true; }
    this.breathe(r, r.sub > SWIM.head); if (!r.air && r.sub > .12 && (r.wade = (r.wade || 0) + r.speed * STEP) > .85) { r.wade = 0; this.splash(r, .06 + r.speed * .06 * Math.min(1, r.sub * 2), r.sub, { step: 1 }); }
    return false;
  }
  swim(r, L, f) {
    const S = this.sim, w = r.want, out = !!r.ko, m = out ? 0 : w.m, rest = L - (out ? .3 : SWIM.float), under = r.y < rest - .35, a = STEP; if (r.contest) r.contest = null; r.air = false; r.low = !out && !!w.c;
    let top = m < .08 ? 0 : w.s && !r.weak ? SWIM.fast : SWIM.go * clamp(m / .8, .5, 1); if (under) top *= .88; const off = top ? wrap(w.a - r.dir) : 0; if (Math.abs(off) > 1) top *= .45;
    r.speed += clamp(top - r.speed, -2.2 * a, 3 * a); if (!top && r.speed < .03) r.speed = 0; r.yaw += (clamp(off * 5, -3, 3) - r.yaw) * .25; if (!top && Math.abs(r.yaw) < .03) r.yaw = 0; r.dir = wrap(r.dir + r.yaw * a); r.go = undefined;
    if (r.speed > 0) S.slide(r); const [cx, cz] = flow(r.x, r.z); if ((cx || cz) && S.open(r, r.x + cx * a, r.z + cz * a)) { r.x += cx * a; r.z += cz * a; }
    // up and down: sink or rise when asked to, else drift slowly back to the surface
    const go = r.low ? -SWIM.dive : r.up > S.time || out ? SWIM.rise : .6; r.vy += (go - r.vy) * Math.min(1, 2.8 * a); r.y += r.vy * a; if (r.y >= rest && r.vy > 0) { r.y = Math.max(rest, r.y - 1.8 * a); r.vy = 0; } if (r.y < f) { r.y = f; r.vy = Math.max(0, r.vy); }
    r.sub = L - r.y; this.breathe(r, !out && r.sub > SWIM.head); if (!out && !under && r.speed > .4 && (r.stroke = (r.stroke || 0) + r.speed * a) > 1.15) { r.stroke = 0; this.splash(r, .1 + r.speed * .06, r.sub, { step: 1 }); }
    if (L - f < SWIM.stand && r.y < f + .15) { r.swim = false; r.y = f; r.vy = 0; r.speed = Math.min(r.speed, 1.4); return; }
    if (m > .3 && !r.low) this.climbOut(r, L, 1.95);
  }
  /** Pulls up onto an edge ahead that reaches out of the water. `hi`: how far above the soles it may be. */
  climbOut(r, L, hi) { const S = this.sim, l = S.ledge(r, .45, hi); if (!l || l.d > .85 || l.y < L - .5) return false; r.swim = false; r.sub = 0; S.climb(r, l); return true; }
  /** The Jump button in the water: up onto the bank, or up to the surface. */
  jump(r) { const S = this.sim, L = level(r.x, r.z, S.g.raw(r.x, r.z)); if (r.up > S.time) return { ok: false, why: 'Busy' }; if (L !== null && r.sub < SWIM.float + .3 && this.climbOut(r, L, 2.7)) return { ok: true }; r.up = S.time + .3; return { ok: true }; }
  breathe(r, under) {
    if (!under) { if (r.breath < SWIM.breath) r.breath = Math.min(SWIM.breath, r.breath + 5 * STEP); r.gasp = 0; return; } const S = this.sim; r.breath = Math.max(0, (r.breath ?? SWIM.breath) - STEP); if (r.breath > 0 || r.ko || this.remote || S.sys.survive.creative(r)) return;
    const p = S.sys.combat.of(r); p.hp -= SWIM.harm * STEP; p.hurt = S.time; if ((r.gasp = (r.gasp || 0) - STEP) <= 0) { r.gasp = 1.5; S.emit({ type: 'gasp', id: r.id, x: r2(r.x), z: r2(r.z) }); } if (p.hp <= 0) S.sys.combat.fight.knock(r, null, 'water');
  }
  /** Computer players do not like it here: whoever of them got into the water makes for the closest bank. */
  ashore(r) {
    const S = this.sim; if (!r.shore || S.time > r.shore[2]) { r.shore = null; for (let R = 1.5; R < 130 && !r.shore; R += R < 12 ? 1.5 : 4) for (let k = 0; k < 24; k++) { const a = k * .2618, x = r.x + Math.sin(a) * R, z = r.z + Math.cos(a) * R; if (inWorld(x, z) && S.g.raw(x, z) > .15 && S.g.raw(x, z) < 2.4 && S.clearance(x, z, r) > .1) { r.shore = [x, z, S.time + 4]; break; } } if (!r.shore) return; }
    r.want.a = Math.atan2(r.shore[0] - r.x, r.shore[1] - r.z); r.want.m = 1; r.want.s = true; r.want.c = false; if (r.speed < .2 && S.tick % 20 === 0 && !r.air && !r.climb) S.cmdJump(r);
  }
  // ---- cars
  /** Before a car's step: the water brakes it and takes its power; too deep for a second and the engine is out. Returns what is left of the driver's wishes. */
  ford(c, want) {
    const S = this.sim, L = level(c.x, c.z, S.g.raw(c.x, c.z)), was = c.wade || 0, d = c.wade = L === null ? 0 : Math.max(0, L - c.y), v = Math.hypot(c.v, c.s);
    if (!d) { c.soak = Math.max(0, (c.soak || 0) - STEP * .5); if (c.flood && !c.soak) c.flood = false; return want; }
    if (!was && v > 1) { this.splash(c, .2 + v * .06, d, { car: 1 }); c.spray = 0; } else if (d > .06 && v > 1.5 && (c.spray = (c.spray || 0) + STEP) > .3) { c.spray = 0; this.splash(c, v * (.02 + d * .06), d, { car: 1, step: 1 }); }
    const k = Math.exp(-STEP * d * (.9 + .16 * v)); c.v *= k; c.s *= k; c.soak = clamp((c.soak || 0) + (d > FORD.stall ? STEP : d < .45 ? -STEP * .4 : 0), 0, 1); if (c.soak >= 1 && !c.flood) { c.flood = true; if (c.driver) S.emit({ type: 'stall', c: c.id, id: c.driver, x: r2(c.x), z: r2(c.z) }); } if (c.flood && !c.soak) c.flood = false;
    if (c.flood) return { ...want, th: 0, s: false }; return { ...want, th: (want.th || 0) * (1 - .6 * clamp((d - FORD.easy) / (FORD.max - FORD.easy), 0, 1)) };
  }
  /** After its step: a car in deep water floats, drifts with the current and goes down within seconds; one nobody comes back for is found on the bank again. */
  drift(c) {
    const S = this.sim, h = S.g.raw(c.x, c.z), L = level(c.x, c.z, h); if (L === null || c.y > L && !c.air) { c.sink = c.adrift = 0; return; }
    const bed = S.floorAt(c.x, c.z, c.y + .7), deep = L - bed;
    if (deep > FORD.float && c.y <= L - FORD.float + .25) {
      c.sink = Math.min(1, (c.sink || 0) + STEP / FORD.sink); const to = Math.max(bed, L - FORD.float - 3.6 * c.sink ** 2); c.y = Math.max(bed, c.y < to ? Math.min(to, c.py + 1.2 * STEP) : Math.max(to, c.py - 1.4 * STEP)); c.air = false; c.vy = 0;
      const k = Math.exp(-STEP * 1.1); c.v *= k; c.s *= k; const [fx, fz] = flow(c.x, c.z); if (c.y > bed + .05 && (fx || fz)) { const x = c.x + fx * .8 * STEP, z = c.z + fz * .8 * STEP; if (S.carDry(x, z, c) && S.clearance(x, z, undefined, c.y + .45, c.y + 1.9) > .7) { c.x = x; c.z = z; } }
    } else if (deep < FORD.max) c.sink = 0;
    if (this.remote) return; const r = c.driver && S.get(c.driver); if (r && L - c.y > 1.7) { S.cmdExit(r); if (c.driver) { S.leaveCar(r); Object.assign(r, { x: c.x, z: c.z, y: L - SWIM.float, py: L - SWIM.float }); } }
    if (c.driver || !c.flood) { c.adrift = 0; return; } c.adrift = (c.adrift || 0) + STEP; if (S.tick % 30 || c.adrift < 25) return; let n = 1e9; for (const p of S.players.values()) if (p.online && !p.bot) n = Math.min(n, Math.hypot(p.x - c.x, p.z - c.z)); if (n > 45 || c.adrift > 75 && n > 14) this.tow(c);
  }
  tow(c) {
    const S = this.sim; for (let R = 4; R < 170; R += 4) for (let k = 0; k < 32; k++) { const a = k * .19635, x = c.x + Math.sin(a) * R, z = c.z + Math.cos(a) * R; if (S.g.raw(x, z) > 8 || !S.carSpot(x, z)) continue; const y = S.floorAt(x, z); Object.assign(c, { x, z, y, px: x, pz: z, py: y, v: 0, s: 0, vy: 0, air: false, steer: 0, wade: 0, soak: 0, flood: false, sink: 0, adrift: 0 }); S.emit({ type: 'towed', c: c.id, x: r2(x), z: r2(z) }); return true; } return false;
  }
}
