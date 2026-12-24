// Authoritative world simulation at a fixed 30 Hz. No DOM, no renderer: the page runs it locally, a server can run it unchanged.
// Clients never change state directly. They send input() and command(); every rule is checked here.
import { TERRACE, TILE, inWorld, common, hash, PLACES, BRIDGES, pathDist } from './world.js';
import { Ground, tkey, inside } from './ground.js';
import { Land } from './land.js';
import { landmarks } from './landmarks.js';
import { holdAt } from './holds.js';
import { PEOPLE, personOf } from './people.js';
import { Blocks, BLOCKS, INFO, KINDS, YMAX } from './blocks.js';
import { JUMP_COST } from './survive.js';
import { tidy, HEAR } from './chat.js';
import { GOALS, GUIDE, oldStep } from './goals.js';
import { newBall, roll } from './ball.js';
import { newCar, drive, stance, meetAll, CAR, DHOOL, TYPES, typeOf } from './car.js';
import { Wild } from './wild.js';
import { Wet, SWIM, LAND_ONLY, level, wadeK } from './water.js';
import { Systems } from './systems.js';
import { ROLL } from './combat/data.js';
import { PIECES, badShape, cost, lines, maxHp, segDist, centre, perimeter, surface, freehand } from './build.js';
const AROUND = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const STEP = 1 / 30, SPEED = { low: 1.35, walk: 1.6, jog: 3.7, sprint: 6.4, aim: 2.6 }, JUMP = 5.6, GRAV = 14.5, BODY = 1.72, CLIMB = 2.5, STEPUP = .55, LEDGE = .62, ARM = 6.5, MAX_BLOCKS = 2500, CLAIM_R = 2.5, HOME_R = 16, REACH = 2.7, BUILD_RANGE = 34, CONTEST = { time: 6, r: 5, guard: 14 }, REGROW = 900, LOOSE = { time: 1.25, back: 420, reach: 1.7 }, MAX_PIECES = 160;
export const TOOLS = { hands: 'Hands', spade: 'Shovel', axe: 'Axe', pick: 'Pickaxe', hammer: 'Hammer' };
export const COLORS = 8;
const TURN = 8, PAD = .3, BUSY = { spade: 1.0, axe: .95, pick: 1.05, hammer: .85 }, HIT = .45, BAG = 400;
const ORDERS = { tool: 'cmdTool', act: 'cmdAct', build: 'cmdBuild', remove: 'cmdRemove', contest: 'cmdContest', allow: 'cmdAllow', look: 'cmdLook', jump: 'cmdJump', pick: 'cmdPick', enter: 'cmdEnter', exit: 'cmdExit', horn: 'cmdHorn', paint: 'cmdPaint', block: 'cmdBlock', mine: 'cmdMine', emote: 'cmdEmote', say: 'cmdSay', skip: 'cmdSkip' };
/** What someone who was knocked out may still do. */
const CALM = new Set(['say', 'look', 'allow', 'aim', 'skip']), DOZE = new Set(['skip', 'say', 'look', 'allow', 'aim', 'wake', 'input', 'weapon', 'c_close']);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const num = (v, a, b, d = 0) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), no = why => ({ ok: false, why }), yes = o => ({ ok: true, ...o });

export class Sim {
  /** `cars`, `wild`: false keeps vehicles or animals out of the world. */
  constructor(save, { cars = true, wild = true } = {}) {
    this.withCars = cars; this.wild = null; this.balls = new Map();
    this.g = new Ground(); this.land = new Land(); this.players = new Map(); this.builds = new Map(); this.gone = new Map(); this.time = 0; this.nextId = 1; this.nextBuild = 1; this.events = []; this.seg = new Map(); this.stat = new Map(); this.tick = 0; this.blocks = new Blocks(); this.blocks.ground = (x, z) => this.g.holes.get(x, z) ? -99 : this.g.raw(x + .5, z + .5); this.cars = new Map(); this.nextCar = 1;
    const L = landmarks(); this.fixed = L.pieces; for (const s of L.pieces) this.index(s);
    for (const p of L.props) { if (p.seg) this.line(p.seg, p); const c = Math.cos(p.yaw), n = Math.sin(p.yaw); for (const [x, z, r] of p.c) { const o = { x: p.x + x * c + z * n, z: p.z - x * n + z * c, r: r * (p.s || 1), kind: p.kind }; const k = this.sk(o.x, o.z); (this.stat.get(k) || this.stat.set(k, []).get(k)).push(o); } }
    this.wet = new Wet(this); this.sys = new Systems(this); if (save) this.restore(save); if (this.withCars && !this.cars.size) this.park(); this.kickOff(); if (wild) this.wild = new Wild(this);
  }
  // ---- collision
  sk(x, z) { return (Math.floor(x / 4) + 1024) * 4096 + Math.floor(z / 4) + 1024; }
  line(l, s) { const [ax, az, bx, bz, t] = l, m = t + 1.2; for (let i = Math.floor((Math.min(ax, bx) - m) / 8); i <= Math.floor((Math.max(ax, bx) + m) / 8); i++) for (let j = Math.floor((Math.min(az, bz) - m) / 8); j <= Math.floor((Math.max(az, bz) + m) / 8); j++) { const k = i * 8192 + j; (this.seg.get(k) || this.seg.set(k, []).get(k)).push([l, s]); } }
  index(s) { for (const l of lines(s)) this.line(l, s); if (s.kind === 'floor') { const X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]); s.y = Math.max(...s.pts.map(p => this.g.raw(...p))) + PIECES.floor.h; Object.assign(s, { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }); this.g.floors.push(s); } }
  unindex(s) { for (const [k, l] of this.seg) { const n = l.filter(e => e[1] !== s); if (n.length !== l.length) this.seg.set(k, n); } this.g.floors = this.g.floors.filter(f => f !== s); }
  segs(x, z) { return this.seg.get(Math.floor(x / 8) * 8192 + Math.floor(z / 8)) || []; }
  /** Free distance to the nearest wall, trunk or rock (negative = inside it). Gates open for the owner's friends. */
  clearance(x, z, r, y0, y1) {
    let d = 9; for (const [l, s] of this.segs(x, z)) { if (l[5] && r && (s.owner === r.id || this.friend(s.owner, r.id))) continue; if (s.hold && y0 !== undefined && (y0 >= s.y1 || y1 <= s.y0)) continue; if (s.kind === 'rail' && y1 < .9) continue; /* far below the deck: swimming */ if (y0 !== undefined && PIECES[s.kind] && s.kind !== 'house' && s.kind !== 'tower' && y0 > this.g.raw(l[0], l[1]) + PIECES[s.kind].h * (s.top || 1) - .2) continue; d = Math.min(d, segDist(x, z, l[0], l[1], l[2], l[3]) - l[4] - PAD); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.stat.get(this.sk(x + i * 4, z + j * 4)); if (l) for (const o of l) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r - PAD); }
    for (const o of this.near(x, z, 3)) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r - PAD);
    if (this.blocks.size) { if (y0 === undefined) { y0 = this.g.at(x, z) + STEPUP; y1 = y0 + BODY - STEPUP; } d = Math.min(d, this.blocks.gap(x, z, y0, y1, PAD)); }
    if (this.g.holes.size) { if (y0 === undefined) { y0 = this.g.at(x, z) + STEPUP; y1 = y0 + BODY - STEPUP; } d = Math.min(d, this.g.holes.gap(x, z, y0, y1, PAD)); } return d;
  }
  /** Highest thing to stand on that is not above `max`: ground, bridge, floor or block. */
  floorAt(x, z, max = Infinity) { const h = this.g.floor(x, z, max); return this.blocks.size ? Math.max(h, this.blocks.top(x, z, max)) : h; }
  /** What a head bumps into: a block overhead or the earth roof of a tunnel. */
  roof(x, z, min) { return Math.min(this.blocks.size ? this.blocks.roof(x, z, min) : Infinity, this.g.holes.roof(x, z, min)); }
  smoothRoad(x, z) { return this.g.onDeck(x, z) || pathDist(x, z) < 2.6; }
  *near(x, z, R) { for (let i = Math.floor((x - R) / TILE); i <= Math.floor((x + R) / TILE); i++) for (let j = Math.floor((z - R) / TILE); j <= Math.floor((z + R) / TILE); j++) for (const o of this.g.trees(i, j)) if (Math.abs(o.x - x) < R + o.r && Math.abs(o.z - z) < R + o.r && !this.gone.has(o.id)) yield o; }
  dry(x, z) { return this.g.onDeck(x, z) || this.g.raw(x, z) > -.3; }
  /** Height of the water surface here, or null; and how deep the water is, 0 on dry land and on bridges. */
  level(x, z) { return level(x, z, this.g.raw(x, z)); }
  depth(x, z) { const h = this.g.raw(x, z), l = level(x, z, h); return l === null || this.g.onDeck(x, z) ? 0 : l - h; }
  open(r, x, z) {
    if (!inWorld(x, z) && Math.hypot(x, z) > Math.hypot(r.x, r.z)) return false; const y0 = r.y;
    if (r.bot && !r.swim && !this.dry(x, z) && (this.dry(r.x, r.z) || this.g.raw(x, z) < this.g.raw(r.x, r.z))) return false; const L = Math.hypot(x - r.x, z - r.z) || 1, k = .7 / L, y = this.g.floor(r.x + (x - r.x) * k, r.z + (z - r.z) * k, r.y + 1); if (y - y0 > (r.swim ? 1.95 : r.sub > .02 ? 1.2 : .85)) return false; /* a steep bank must let people out */
    const a = r.y + (r.air ? LEDGE : STEPUP), b = r.y + BODY, c = Math.min(this.clearance(x, z, r, a, b), this.carGap(x, z, r), this.beast(x, z, r)); return c >= 0 || c > Math.min(this.clearance(r.x, r.z, r, a, b), this.carGap(r.x, r.z, r), this.beast(r.x, r.z, r)) + 1e-6;
  }
  /** Distance to the nearest big animal; people walk around those as well. */
  beast(x, z, r) { return this.wild ? this.wild.gap(x, z, r.y) - PAD * .6 : 9; }
  /** Distance to the nearest parked or moving car; people walk around cars. */
  carGap(x, z, r) { let d = 9; for (const c of this.cars.values()) { if (Math.abs(c.x - x) > 4 || Math.abs(c.z - z) > 4 || r.y > c.y + CAR.h) continue; const s = Math.sin(c.dir), k = Math.cos(c.dir), dx = x - c.x, dz = z - c.z, u = Math.abs(dx * k - dz * s) - CAR.wid / 2, v = Math.abs(dx * s + dz * k + .05) - CAR.len / 2; d = Math.min(d, (u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v)) - PAD * .7); } return d; }
  carDry(x, z, c) { if (this.g.holes.size && [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([a, b]) => this.g.holes.open(x + a, z + b))) return false; return inWorld(x, z) && (!c.rider?.bot && !c.ai || this.g.onDeck(x, z) || this.g.raw(x, z) > -.25 || this.g.raw(x, z) > this.g.raw(c.x, c.z)); }
  // ---- cars
  /** Public cars wait beside the roads, one near every village. */
  park() { for (const [i, p] of PLACES.entries()) { let b = null; for (let a = 0; a < 6.28; a += .2) for (const R of [16, 22, 28, 36, 46]) { const x = p.x + Math.cos(a) * R, z = p.z + Math.sin(a) * R, d = Math.abs(pathDist(x, z) - 4.4); if ((!b || d < b[0]) && this.carSpot(x, z)) b = [d, x, z]; } if (b && b[0] < 12) this.addCar(b[1], b[2], this.along(b[1], b[2]), i % 6); } this.pickups(); }
  /** Four open pickups wait on dry flat ground beside the tracks, away from the villages. Older worlds get theirs when a host opens them. */
  pickups() { if (!this.withCars || [...this.cars.values()].some(c => c.tint >= DHOOL)) return; let n = 0; for (let R = 90; R < 640 && n < 4; R += 22) for (let k = 0; k < 40 && n < 4; k++) { const a = k * .157 + R, x = Math.cos(a) * R, z = Math.sin(a) * R, d = pathDist(x, z); if (d < 3.4 || d > 8 || PLACES.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 30) || [...this.cars.values()].some(c => Math.hypot(c.x - x, c.z - z) < (c.tint >= DHOOL ? 170 : 60)) || !this.carSpot(x, z)) continue; this.addCar(x, z, this.along(x, z), DHOOL + [1, 3, 4, 2][n++]); } }
  along(x, z) { const g = (a, b) => pathDist(a, b), dx = g(x + 1, z) - g(x - 1, z), dz = g(x, z + 1) - g(x, z - 1); return Math.atan2(-dz, dx) || 0; }
  carSpot(x, z) { if (!inWorld(x, z) || this.g.raw(x, z) < .6 || this.land.get(x, z)) return false; const y = this.g.raw(x, z); for (let a = 0; a < 6.2; a += .785) if (Math.abs(this.g.raw(x + Math.cos(a) * 2.4, z + Math.sin(a) * 2.4) - y) > .5) return false; return this.clearance(x, z) > 2.6 && ![...this.cars.values()].some(c => Math.hypot(c.x - x, c.z - z) < 8); }
  addCar(x, z, dir, tint, owner = 0) { const c = newCar('c' + this.nextCar++, x, z, dir, tint, owner); c.y = c.py = stance(this, x, z, dir, Infinity, typeOf(c)).y; this.cars.set(c.id, c); return c; }
  /** Everyone gets their own car next to their first land. */
  gift(r) { for (let R = 11; R < 40; R += 2) for (let a = 2.4; a < 8.68; a += .5) { const x = r.home.x + Math.cos(a) * R, z = r.home.z + Math.sin(a) * R; if (this.g.raw(x, z) > .6 && this.clearance(x, z) > 2.4 && Math.abs(stance(this, x, z, a).pitch) < .16 && ![...this.cars.values()].some(c => Math.hypot(c.x - x, c.z - z) < 8)) { const c = this.addCar(x, z, a, (r.color - 1) % 6, r.id); this.emit({ type: 'car', id: r.id, c: { ...c } }); return c; } } return null; }
  nearCar(r, R = 3.4) { let b = null; for (const c of this.cars.values()) { const d = Math.hypot(c.x - r.x, c.z - r.z); if (d < R && Math.abs(c.y - r.y) < 2) { R = d; b = c; } } return b; }
  cmdEnter(r) { if (r.car) return no('Already driving'); if (r.air || r.busy > 0) return no('Busy'); const c = this.nearCar(r); if (!c) return no('Stand next to a car'); if (c.driver) return no('Someone is driving this car'); if (c.flood) return no('The engine is full of water'); if (Math.abs(c.v) > 2) return no('Wait for the car to stop'); c.driver = r.id; r.car = c.id; r.contest = null; r.want.th = r.want.st = 0; this.seat(r, c); r.px = r.x; r.pz = r.z; r.py = r.y; this.emit({ type: 'enter', id: r.id, c: c.id }); return yes(); }
  cmdExit(r) {
    const c = this.cars.get(r.car); if (!c) return no('Not in a car'); if (Math.abs(c.v) > 6) return no('Slow down first'); for (const [a, b] of [[-1.55, .1], [1.55, .1], [-1.55, -1.4], [1.55, -1.4], [0, -2.9], [0, 3.2], [2.3, 0], [-2.3, 0], ...(c.wade > .5 ? [[3.4, 0], [-3.4, 0], [0, 4.6], [0, -4.6]] : [])]) { const x = c.x + a * Math.cos(c.dir) + b * Math.sin(c.dir), z = c.z - a * Math.sin(c.dir) + b * Math.cos(c.dir), L = this.level(x, z); let y = this.floorAt(x, z, c.y + 1); if (L !== null && L - y > SWIM.deep) y = L - SWIM.float; if (Math.abs(y - c.y) > (L === null ? 1.6 : 6) || !inWorld(x, z) || this.clearance(x, z, r, y + STEPUP, y + BODY) < 0) continue; this.leaveCar(r); Object.assign(r, { x, z, y, px: x, pz: z, py: y, speed: 0, dir: c.dir, pdir: c.dir }); this.emit({ type: 'exit', id: r.id, c: c.id, x, y, z, dir: c.dir }); return yes(); } return no('No room to get out here');
  }
  /** New paint for the car you drive, or for your own while nobody drives it. The model stays what it is. */
  cmdPaint(r, { c: id, tint }) { const c = this.cars.get(id ?? r.car); if (!c || c.driver !== r.id && (c.driver || c.owner !== r.id)) return no('Not your car'); if (!Number.isInteger(tint) || tint < 0 || tint >= DHOOL * TYPES.length || typeOf({ tint }) !== typeOf(c)) return no('No such paint'); if (c.tint !== tint) { c.tint = tint; this.emit({ type: 'car', id: r.id, c: { ...c } }); } return yes(); }
  cmdHorn(r) { const c = this.cars.get(r.car); if (!c) return no('Not in a car'); if (r.said > this.time) return no('Busy'); r.said = this.time + .5; this.emit({ type: 'horn', id: r.id, x: c.x, z: c.z }); this.wild?.scare(c.x, c.z, 45); return yes(); }
  leaveCar(r) { const c = this.cars.get(r.car); if (c) { c.driver = 0; c.th = 0; } r.car = null; r.vy = 0; r.air = false; }
  seat(r, c) { r.x = c.x; r.z = c.z; r.y = c.y; r.dir = c.dir; r.speed = 0; r.yaw = 0; r.air = false; r.vy = 0; }
  stepCars() {
    for (const c of this.cars.values()) {
      const r = c.driver ? this.get(c.driver) : null; if (c.driver && (!r || !r.online || r.car !== c.id)) c.driver = 0; c.rider = r; /* WATER */ const want = this.wet.ford(c, r?.want || c.ai || {}); const hit = Math.max(drive(this, c, STEP, want), this.wild?.dodge(c) || 0); this.wet.drift(c); /* WATER end */ if (r && !r.car) continue; if (hit > 2.2) this.emit({ type: 'crash', c: c.id, id: c.driver, x: c.x, z: c.z, f: Math.min(1, hit / 16) }); if (r) { this.seat(r, c); r.px = c.px; r.pz = c.pz; r.py = c.py; r.pdir = c.pdir; }
      const v = Math.hypot(c.v, c.s); if (v > .5) for (const p of this.players.values()) if (p.online && !p.car && !p.ko && Math.abs(p.y - c.y) < 1.4 && Math.hypot(p.x - c.x, p.z - c.z) < 4) { const g = this.carGap(p.x, p.z, p); if (g > .05) continue; const s = Math.sin(c.dir), k = Math.cos(c.dir), u = (p.x - c.x) * k - (p.z - c.z) * s, d = u >= 0 ? 1 : -1, q = CAR.wid / 2 + PAD + .12 - Math.abs(u), x = p.x + k * d * q, z = p.z - s * d * q; if (this.clearance(x, z, p, p.y + STEPUP, p.y + BODY) >= 0 && this.dry(x, z)) { p.x = x; p.z = z; } else c.v *= .4; if (v > 4 && !p.air) { p.vy = Math.min(4.2, v * .28); p.air = true; p.speed = Math.min(5, v * .4); p.dir = Math.atan2(k * d, -s * d); this.emit({ type: 'bump', id: p.id, x: p.x, z: p.z }); this.sys.combat.fight.struck(p, c, v); } }
    }
    meetAll(this.cars, this.tick % 30 === 1, (a, b, v) => { if (v > 2.2) this.emit({ type: 'crash', c: a.id, id: a.driver || b.driver, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, f: Math.min(1, v / 16) }); });
  }
  // ---- blocks
  /** Where a block may go: own land, next to something solid, in reach, free of people and cars. */
  /** `part`: one cell of a ready part, whose first cell was already checked: no reach, and it need not touch anything yet. */
  planBlock(r, c, part = false) {
    const { x, y, z } = c, B = Object.hasOwn(BLOCKS, c.b || '') && BLOCKS[c.b]; if (!B || ![x, y, z].every(Number.isInteger) || y > YMAX - 2) return 'Bad block'; const m = [x + .5, y + .5, z + .5]; if (r.car) return 'Get out of the car first'; if (!part && Math.hypot(m[0] - r.x, m[1] - r.y - 1.4, m[2] - r.z) > ARM) return 'Too far away'; if (!this.canEdit(r.id, m[0], m[2])) return this.land.get(m[0], m[2]) ? 'This land belongs to someone else' : 'Claim this land first';
    const at = this.blocks.get(x, y, z); if (at && !INFO[at.t].plant) return 'There is already a block'; const dug = this.g.holes.get(x, z), h = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => this.g.raw(x + a, z + b)); if (dug ? this.g.holes.solid(x, y, z) : Math.min(...h) > y + .98) return 'That is inside the ground'; if (!part && (dug || Math.max(...h) < y - .55) && !(AROUND.some(([a, b, d]) => this.blocks.get(x + a, y + b, z + d)) || this.g.holes.near(x + .5, z + .5) && AROUND.some(([a, b, d]) => this.g.holes.solid(x + a, y + b, z + d)))) return 'Place it against another block'; if ((this.blocks.count.get(r.id) || 0) >= MAX_BLOCKS) return 'You have reached the block limit';
    for (const p of this.players.values()) if (p.online && Math.max(x - p.x, 0, p.x - x - 1) ** 2 + Math.max(z - p.z, 0, p.z - z - 1) ** 2 < (PAD * .9) ** 2 && p.y < y + .95 && p.y + BODY > y) return 'Someone is standing there'; for (const q of this.cars.values()) if (Math.hypot(q.x - m[0], q.z - m[2]) < 2.6 && Math.abs(q.y - y) < 1.6) return 'A car is in the way'; for (const o of this.near(m[0], m[2], 1)) if (Math.hypot(o.x - m[0], o.z - m[2]) < o.r + .5) return o.kind.startsWith('rock') ? 'A boulder is in the way' : 'A tree is in the way';
    if (this.segs(m[0], m[2]).some(([l, s]) => segDist(m[0], m[2], l[0], l[1], l[2], l[3]) < l[4] + .45 && y < this.g.raw(l[0], l[1]) + (PIECES[s.kind]?.h || 3) * (s.levels || 1))) return 'Another building is in the way'; if (r.inv.wood < (B.wood || 0)) return `Needs ${B.wood} wood`; if (r.inv.stone < (B.stone || 0)) return `Needs ${B.stone} stone`; return null;
  }
  cmdBlock(r, c) { if (r.cool > this.time) return no('Busy'); const w = this.planBlock(r, c); if (w) return no(w); const B = BLOCKS[c.b]; r.cool = this.time + .14; r.inv.wood -= B.wood || 0; r.inv.stone -= B.stone || 0; this.sys.survive.toil(r); this.blocks.set(c.x, c.y, c.z, { t: c.b, o: r.id, h: 0 }); this.count(r, 'blocks'); this.count(r, 'laid'); this.emit({ type: 'block', id: r.id, x: c.x, y: c.y, z: c.z, b: c.b }); return yes(); }
  /** Own blocks come off at once and give their material back; a rival's block takes several blows and follows the same protection as walls. */
  cmdMine(r, c) {
    const { x, y, z } = c, b = [x, y, z].every(Number.isInteger) && this.blocks.get(x, y, z); if (!b) return no('Nothing to break'); if (r.car) return no('Get out of the car first'); if (r.cool > this.time) return no('Busy'); if (Math.hypot(x + .5 - r.x, y - .9 - r.y, z + .5 - r.z) > ARM) return no('Too far away'); const own = this.friend(b.o, r.id), p = this.get(b.o); if (!own) { if (this.shielded(b.o)) return no(`${p.name} is away, so this is protected`); if (p && Math.hypot(x - p.home.x, z - p.home.z) < 5) return no('Home land can never be taken'); this.alarm(b.o, r, 'attack', x, z); }
    r.cool = this.time + (own ? .16 : .42); b.h++; const done = own || b.h >= 5; this.emit({ type: 'mine', id: r.id, x, y, z, b: b.t, done }); if (!done) return yes(); this.blocks.del(x, y, z); if (own) for (const k of ['wood', 'stone']) r.inv[k] = Math.min(BAG, r.inv[k] + (BLOCKS[b.t][k] || 0)); return yes({ done });
  }
  // ---- players
  get list() { return [...this.players.values()]; }
  get(id) { return this.players.get(id); }
  add({ name = 'Player', bot = null, color = 1, look = {}, x, z, dir = 0, id = this.nextId }) {
    const r = { id, name: clean(name), bot, color: ((color - 1) % COLORS + COLORS) % COLORS + 1, look: cleanLook(look), x, z, y: this.g.at(x, z), py: this.g.at(x, z), vy: 0, air: false, car: null, cool: 0, said: 0, goal: 0, guide: 1, emote: null, px: x, pz: z, dir, pdir: dir, yaw: 0, speed: 0, want: { a: 0, m: 0, s: false }, home: { x, z }, tool: 'hands', busy: 0, act: null, inv: { wood: 40, stone: 24 }, allow: [], online: true, left: 0, contest: null, lcx: 1e9, lcz: 0, score: { built: 0, takeover: 0 } };
    this.nextId = Math.max(this.nextId, id) + 1; this.players.set(id, r); this.sys.survive.ready(r); const cells = this.land.disc(id, x, z, 9, (a, b, o) => !o && this.claimable(a, b) && !holdAt(a, b)); this.emit({ type: 'claim', id, cells, x, z, start: true }); this.sys.survive.around(r); if (!bot && cells.length) { if (this.withCars) this.gift(r); this.ballFor(r); } return r;
  }
  setOnline(id, on) { const r = this.get(id); if (!r || r.online === on) return; if (!on && r.car) this.leaveCar(r); if (!on) { r.roll = null; r.kx = r.kz = 0; } if (!on && r.climb) { r.climb = null; r.air = false; } r.online = on; if (!on && r.sleep) r.sleep = 0; if (on) this.sys.survive.around(r); r.left = this.time; r.emote = null; r.want.m = 0; r.contest = null; this.emit({ type: on ? 'join' : 'leave', id }); }
  friend(owner, id) { return owner === id || !!this.get(owner)?.allow.includes(id); }
  /** While someone is away their land cannot be contested and their buildings cannot be damaged. */
  shielded(owner) { const r = this.get(owner); return !!r && !r.online; }
  emit(e) { this.events.push(e); } drain() { const e = this.events; this.events = []; return e; }
  // ---- land rules
  claimable(x, z) { return inWorld(x, z) && this.g.raw(x, z) > .1 && !common(x, z); }
  canEdit(id, x, z) { const o = this.land.get(x, z); return !!o && this.friend(o, id); }
  /** Why a rival spot cannot be taken over, or null when it can. */
  guard(x, z) {
    const o = this.land.get(x, z), p = this.get(o); if (!p) return 'Nobody owns this land'; if (this.shielded(o)) return `${p.name} is away, so this land is protected`; if (Math.hypot(x - p.home.x, z - p.home.z) < HOME_R + CONTEST.r) return 'Home land can never be taken';
    for (const s of this.builds.values()) if (s.owner === o && PIECES[s.kind].guard) { const R = PIECES[s.kind].guard; for (const l of lines(s)) if (segDist(x, z, l[0], l[1], l[2], l[3]) < R) return `Protected by a ${PIECES[s.kind].name.toLowerCase()}. Break it first`; } return null;
  }
  // ---- client entry points
  input(id, i) { const r = this.get(id); if (!r || !i) return; r.want.a = wrap(num(i.a, -1e3, 1e3)); r.want.m = num(i.m, 0, 1); r.want.s = !!i.s; r.want.c = !!i.c; r.want.th = num(i.th, -1, 1); r.want.st = num(i.st, -1, 1); }
  command(id, c) {
    const r = this.get(id); if (!r || !r.online || !c || typeof c !== 'object') return no('Not in this world');
    if (r.ko && !CALM.has(c.t)) return no('Not now'); if (r.swim && LAND_ONLY.has(c.t)) return no('Not while swimming'); if (r.sleep && !DOZE.has(c.t)) this.sys.survive.wake(r); const f = typeof c.t === 'string' && Object.hasOwn(ORDERS, c.t) && ORDERS[c.t]; return f ? this[f](r, c) : typeof c.t === 'string' && this.sys.order(r, c) || no('Unknown command');
  }
  /** Spoken words: anyone in earshot hears them; bots think about an answer. */
  cmdSay(r, c) { const text = tidy(c.text); if (!text) return no('Write something first'); if (r.said > this.time) return no('One message at a time'); r.said = this.time + .9; this.emit({ type: 'chat', id: r.id, text, x: r.x, z: r.z }); if (!r.bot) for (const p of this.players.values()) if (p.bot && p.online) { const d = Math.hypot(p.x - r.x, p.z - r.z), called = text.toLowerCase().includes(p.name.toLowerCase()); if (c.to === p.id ? d < HEAR * 2 : called ? d < 60 : d < HEAR && !c.to) p.bot.hear(this, p, r, text, d - (called ? 100 : 0)); } return yes(); }
  // ---- footballs: one in every village and one near each person's first land
  kickOff() { for (const p of PLACES) if (p.common) { for (let a = p.x; a < p.x + 6.28; a += .4) { const x = p.x + Math.cos(a) * 9, z = p.z + Math.sin(a) * 9; if (this.g.raw(x, z) > .5 && this.clearance(x, z) > .6) { this.addBall(x, z); break; } } } for (const r of this.players.values()) if (!r.bot && !r.botState) this.ballFor(r); }
  addBall(x, z) { const b = newBall('f' + (this.balls.size + 1), x, this.floorAt(x, z), z); this.balls.set(b.id, b); return b; }
  ballFor(r) { for (let R = 5; R < 14; R += 2) for (let a = 1; a < 7; a += .6) { const x = r.home.x + Math.cos(a) * R, z = r.home.z + Math.sin(a) * R; if (this.g.raw(x, z) > .5 && this.clearance(x, z) > .6 && Math.abs(this.g.raw(x + .5, z) - this.g.raw(x - .5, z)) + Math.abs(this.g.raw(x, z + .5) - this.g.raw(x, z - .5)) < .12) return this.addBall(x, z); } return null; }
  stepBalls() { for (const b of this.balls.values()) { const k = roll(this, b, STEP); if (k > 1.2) this.emit({ type: 'ball', b: b.id, f: Math.min(1, k / 9), x: b.x, z: b.z }); } }
  // ---- goals: a short list of things to try, each with a small reward
  checkGoal(r) { const g = GOALS[r.goal]; if (!g || g.at(this, r) < g.n) return; r.goal++; for (const k of ['wood', 'stone']) if (g.give[k]) r.inv[k] = Math.min(BAG, r.inv[k] + g.give[k]); this.emit({ type: 'goal', id: r.id, text: g.text, give: g.give }); }
  count(r, k, n = 1) { r.score[k] = (r.score[k] || 0) + n; }
  cmdJump(r) { if (r.swim && !r.ko && !r.climb) return this.wet.jump(r); if (r.car || r.air || r.climb || r.roll || r.busy > 0) return no('Not now'); const l = this.ledge(r, .62, CLIMB); if (l) return this.climb(r, l); r.vy = JUMP * (r.sub > .5 ? Math.max(.5, 1.25 - r.sub * .5) : 1); r.air = true; r.jy = r.y; r.emote = null; this.count(r, 'jumps'); this.sys.survive.toil(r, JUMP_COST); this.emit({ type: 'jump', id: r.id }); return yes(); }
  /** The nearest loose stick or stone within arm's reach. */
  loose(r) { let b = null, d = LOOSE.reach; for (let i = Math.floor((r.x - d) / TILE); i <= Math.floor((r.x + LOOSE.reach) / TILE); i++) for (let j = Math.floor((r.z - LOOSE.reach) / TILE); j <= Math.floor((r.z + LOOSE.reach) / TILE); j++) for (const o of this.g.loose(i, j)) { const e = Math.hypot(o.x - r.x, o.z - r.z); if (e < d && !this.gone.has(o.id)) { d = e; b = o; } } return b; }
  whyLoose(r, o) { if (!o) return 'Nothing to pick up here'; const w = this.land.get(o.x, o.z); if (w && !this.friend(w, r.id)) return `This belongs to ${this.get(w).name}`; return r.inv[o.kind === 'stick' ? 'wood' : 'stone'] >= BAG ? 'Your backpack is full' : null; }
  cmdPick(r) { if (r.busy > 0 || r.car || r.air) return no('Busy'); if (r.speed > 5) return no('Slow down first'); const o = this.loose(r), w = this.whyLoose(r, o); if (w) return no(w); r.busy = LOOSE.time; r.act = { tool: 'grab', id: o.id, item: o, t: r.busy * .5 }; r.face = Math.atan2(o.x - r.x, o.z - r.z); this.emit({ type: 'act', id: r.id, tool: 'grab', x: o.x, z: o.z }); return yes(); }
  cmdEmote(r, c) { if (r.car || r.air) return no('Not now'); r.emote = ['wave', 'clap', 'cheer', 'dance', 'sit'].includes(c.e) ? c.e : null; return yes(); }
  cmdTool(r, c) { if (!Object.hasOwn(TOOLS, c.tool)) return no('Unknown tool'); if (r.busy > 0) return no('Busy'); r.tool = c.tool; return yes(); }
  /** The start guide can be put away; nothing is paid for a step that was skipped. */
  cmdSkip(r) { if (r.goal >= GUIDE) return no('Nothing to skip'); r.goal = GUIDE; return yes(); }
  cmdLook(r, c) { r.look = (r.bot || r.botState ? cleanLook : heroLook)(c.look); if (Number.isInteger(c.color)) r.color = ((c.color - 1) % COLORS + COLORS) % COLORS + 1; if (typeof c.name === 'string') r.name = clean(c.name); this.emit({ type: 'look', id: r.id }); return yes(); }
  cmdAllow(r, c) { if (!this.get(c.id) || c.id === r.id) return no('Unknown player'); r.allow = r.allow.filter(i => i !== c.id); if (c.on) r.allow.push(c.id); return yes(); }
  /** What the current tool would act on right now. */
  target(r, tool = r.tool) {
    const fx = r.x + Math.sin(r.dir) * .8, fz = r.z + Math.cos(r.dir) * .8;
    if (tool === 'axe' || tool === 'pick') { let b = null, d = REACH; for (const o of this.near(r.x, r.z, REACH + 1.5)) if (o.kind.startsWith('rock') === (tool === 'pick')) { const e = Math.hypot(o.x - fx, o.z - fz) - o.r; if (e < d - .8) { d = e + .8; b = o; } } return b && { item: b, x: b.x, z: b.z }; }
    if (tool === 'hammer') { let b = null, d = REACH; for (const [l, s] of this.segs(r.x, r.z)) if (s.owner) { const e = segDist(fx, fz, l[0], l[1], l[2], l[3]); if (e < d) { d = e; b = s; } } return b && { build: b, x: fx, z: fz }; }
    if (tool === 'spade') return { ground: true, x: r.x + Math.sin(r.dir) * 1.5, z: r.z + Math.cos(r.dir) * 1.5 }; return null;
  }
  blockAct(r, t, c) {
    if (!t) return { axe: 'Stand next to a tree', pick: 'Stand next to a boulder', hammer: 'Stand next to a building' }[r.tool] || 'Choose a tool first';
    if (t.item) { const o = this.land.get(t.x, t.z); if (o && !this.friend(o, r.id)) return `This belongs to ${this.get(o).name}`; if (r.inv.wood >= BAG && r.tool === 'axe' || r.inv.stone >= BAG && r.tool === 'pick') return 'Your backpack is full'; }
    if (t.ground) { if (!this.canEdit(r.id, t.x, t.z)) return 'You can only shape land you own'; if (this.g.onDeck(t.x, t.z)) return 'Not here'; }
    if (t.build && !this.friend(t.build.owner, r.id)) { if (this.shielded(t.build.owner)) return `${this.get(t.build.owner).name} is away, so this is protected`; const p = this.get(t.build.owner); if (r.home && Math.hypot(t.x - p.home.x, t.z - p.home.z) < 5) return 'Home land can never be taken'; }
    else if (t.build && t.build.hp >= t.build.max) return 'Already in good shape'; else if (t.build && r.inv.wood + r.inv.stone < 1) return 'You need wood or stone'; return null;
  }
  cmdAct(r, c) { if (r.busy > 0 || r.car || r.air) return no('Busy'); if (r.speed > 5) return no('Slow down first'); const t = this.target(r), w = this.blockAct(r, t); if (w) return no(w); r.busy = BUSY[r.tool]; r.act = { tool: r.tool, mode: ['dig', 'raise', 'smooth', 'level'].includes(c.mode) ? c.mode : 'dig', t: r.busy * HIT }; if (t.item || t.build) r.face = Math.atan2(t.x - r.x, t.z - r.z); this.emit({ type: 'act', id: r.id, tool: r.tool, x: t.x, z: t.z }); return yes(); }
  strike(r) {
    const a = r.act; if (a.tool === 'grab') { r.act = null; const o = a.item; if (this.gone.has(o.id) || this.whyLoose(r, o)) return; this.gone.set(o.id, this.time); const k = o.kind === 'stick' ? 'wood' : 'stone', n = 2; r.inv[k] = Math.min(BAG, r.inv[k] + n); this.count(r, 'picked'); this.emit({ type: 'got', id: r.id, lie: o.id, x: o.x, z: o.z, gain: { [k]: n } }); return; } const t = this.target(r, a.tool); r.act = null; if (this.blockAct(r, t)) return; const e = { type: 'hit', id: r.id, tool: a.tool, x: t.x, z: t.z };
    if (t.item) { const o = t.item; o.cut = (o.cut || 0) + 1; e.item = o; if (o.cut >= 4) { o.cut = 0; this.gone.set(o.id, this.time); const k = a.tool === 'axe' ? 'wood' : 'stone', n = Math.round(k === 'wood' ? 9 + 7 * o.scale : 6 + 9 * o.scale); r.inv[k] = Math.min(BAG, r.inv[k] + n); Object.assign(e, { done: true, gain: { [k]: n } }); this.count(r, k === 'wood' ? 'trees' : 'rocks'); } }
    else if (t.ground) { const R = 2.3, near = (x, z) => this.canEdit(r.id, x, z) && !this.touching(x, z); e.box = this.g.edit(t.x, t.z, R, a.mode, .32, near); if (!e.box) e.why = 'Too close to a building'; }
    else { const s = t.build, own = this.friend(s.owner, r.id); if (own) { if (r.inv.wood >= r.inv.stone) r.inv.wood--; else r.inv.stone--; s.hp = Math.min(s.max, s.hp + 45); e.repair = s; } else { s.hp -= 34; e.damage = s; this.alarm(s.owner, r, 'attack', t.x, t.z); this.get(s.owner)?.bot?.wronged(r, 1); if (s.hp <= 0) { this.drop(s); e.broken = true; } } }
    this.emit(e);
  }
  alarm(owner, by, why, x, z) { const p = this.get(owner); if (p) { p.alarm = { by: by.id, x, z, t: this.time, why }; if (!(p.warned > this.time)) { p.warned = this.time + 12; this.emit({ type: 'alarm', id: owner, by: by.id, why, x, z }); } } }
  touching(x, z) { for (const [l] of this.segs(x, z)) if (segDist(x, z, l[0], l[1], l[2], l[3]) < l[4] + 1) return true; return this.g.floors.some(f => x > f.x0 - 1 && x < f.x1 + 1 && z > f.z0 - 1 && z < f.z1 + 1); }
  drop(s) { this.builds.delete(s.id); this.unindex(s); }
  // ---- building
  /** Normalises a request and says why it cannot be built. Used for the preview too, so what you see is what the server accepts. */
  plan(r, c) {
    if (!Object.hasOwn(PIECES, c.kind)) return { why: 'Unknown piece' }; const P = PIECES[c.kind], f = c.free ? freehand(Array.isArray(c.pts) ? c.pts.filter(p => Array.isArray(p)) : [], !!P.closed) : { pts: Array.isArray(c.pts) ? c.pts.map(p => [+p?.[0], +p?.[1]]) : null, closed: !!c.closed };
    const s = { kind: c.kind, pts: f.pts, closed: f.closed, levels: P.levels ? num(Math.round(c.levels), 1, P.levels, 1) : 1, tone: num(c.tone, 0, 1, .5) }; let why = badShape(s); if (why) return { s, why };
    const L = lines(s.kind === 'floor' ? { ...s, kind: 'fence' } : s), fee = cost(s); s.max = s.hp = maxHp(s); const out = { s, fee };
    for (const [x, z] of s.pts) if (Math.hypot(x - r.x, z - r.z) > BUILD_RANGE) return { ...out, why: 'Move closer' };
    const mine = [...this.builds.values()].filter(b => b.owner === r.id); if (mine.length >= MAX_PIECES) return { ...out, why: 'You have reached the building limit' };
    for (const [ax, az, bx, bz, t] of L) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .8)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (!this.canEdit(r.id, x, z)) return { ...out, spot: [x, z], why: this.land.get(x, z) ? 'This land belongs to someone else' : 'Claim this land first' }; if (this.g.raw(x, z) < .05) return { ...out, why: 'Too wet to build here' };
      for (const o of this.near(x, z, 1)) if (Math.hypot(o.x - x, o.z - z) < o.r + t + .1) return { ...out, item: o, why: o.kind.startsWith('rock') ? 'A boulder is in the way' : 'A tree is in the way' };
      for (const p of this.players.values()) if (p.online && !p.car && s.kind !== 'floor' && Math.hypot(p.x - x, p.z - z) < t + .55) return { ...out, why: 'Someone is standing there' };
      if (s.kind !== 'floor') for (const [q, b] of this.segs(x, z)) { const solid = b.kind === 'tower' || b.kind === 'house' || s.kind === 'house' || s.kind === 'tower'; if (i % n && segDist(x, z, q[0], q[1], q[2], q[3]) < (solid ? t + q[4] : .12)) return { ...out, why: 'Another building is in the way' }; } } }
    if (s.closed) { if (surface(s.pts) > 14 || PIECES[s.kind].solid) for (const p of this.players.values()) if (PIECES[s.kind].solid && p.online && inside(s.pts, p.x, p.z)) return { ...out, why: 'Someone is standing there' }; if (s.kind === 'house' || s.kind === 'tower') { const [cx, cz] = centre(s); for (const o of this.near(cx, cz, 14)) if (inside(s.pts, o.x, o.z)) return { ...out, item: o, why: o.kind.startsWith('rock') ? 'A boulder is in the way' : 'A tree is in the way' }; const y = s.pts.map(p => this.g.raw(...p)); if (Math.max(...y) - Math.min(...y) > 2.4) return { ...out, why: 'Too steep. Level the ground first' }; } }
    if (r.inv.wood < fee.wood) return { ...out, why: `Needs ${fee.wood} wood` }; if (r.inv.stone < fee.stone) return { ...out, why: `Needs ${fee.stone} stone` }; return out;
  }
  cmdBuild(r, c) { const p = this.plan(r, c); if (p.why) return no(p.why); const s = p.s; s.id = 'b' + this.nextBuild++; s.owner = r.id; r.inv.wood -= p.fee.wood; r.inv.stone -= p.fee.stone; this.builds.set(s.id, s); const box = s.kind === 'house' ? this.pad(r, s) : null; this.index(s); r.score.built++; const [x, z] = centre(s); this.emit({ type: 'build', id: r.id, s, x, z, box }); return yes({ id: s.id }); }
  /** Houses come with a level floor: the ground inside is flattened and blends out over 2.5 m of the builder's own land. */
  pad(r, s) {
    const h = s.pts.map(p => this.g.raw(...p)), y = (Math.max(...h) + Math.min(...h)) / 2, X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]), b = { x0: Math.floor(Math.min(...X) - 3), x1: Math.ceil(Math.max(...X) + 3), z0: Math.floor(Math.min(...Z) - 3), z1: Math.ceil(Math.max(...Z) + 3) }, set = [];
    for (let j = b.z0; j <= b.z1; j++) for (let i = b.x0; i <= b.x1; i++) { let d = 0; if (!inside(s.pts, i, j)) { d = 9; s.pts.forEach((p, k) => { const q = s.pts[(k + 1) % s.pts.length]; d = Math.min(d, segDist(i, j, p[0], p[1], q[0], q[1])); }); } if (d > 3 || (d > .9 && (!this.canEdit(r.id, i, j) || this.touching(i, j)))) continue; const k = d < .9 ? 1 : 1 - (d - .9) / 2.1, v = (y - this.g.raw(i, j)) * k * k * (3 - 2 * k); if (Math.abs(v) > .01) set.push(i, j, v); }
    for (let q = 0; q < set.length; q += 3) this.g.shift(set[q], set[q + 1], set[q + 2]); return b;
  }
  cmdRemove(r, c) { const s = this.builds.get(c.id); if (!s) return no('Nothing to remove'); if (s.owner !== r.id) return no('You can only remove your own buildings'); const [x, z] = centre(s); if (Math.hypot(x - r.x, z - r.z) > BUILD_RANGE) return no('Move closer'); const f = cost(s); r.inv.wood = Math.min(BAG, r.inv.wood + (f.wood >> 1)); r.inv.stone = Math.min(BAG, r.inv.stone + (f.stone >> 1)); this.drop(s); this.emit({ type: 'remove', id: r.id, s, x, z }); return yes(); }
  // ---- takeover: stand still on unguarded rival land; the owner standing close stops it
  cmdContest(r) { if (r.car) return no('Get out of the car first'); const o = this.land.get(r.x, r.z); if (!o || o === r.id) return no('Stand on land owned by someone else'); if (this.friend(o, r.id)) return no('You are friends with the owner'); const w = this.guard(r.x, r.z); if (w) return no(w); r.contest = { x: r.x, z: r.z, o, t: 0 }; this.alarm(o, r, 'contest', r.x, r.z); return yes(); }
  contest(r) {
    const c = r.contest; if (Math.hypot(r.x - c.x, r.z - c.z) > 1.6 || this.land.get(c.x, c.z) !== c.o || this.guard(c.x, c.z)) { r.contest = null; this.emit({ type: 'contestEnd', id: r.id, won: false }); return; }
    c.held = this.list.some(p => p.online && !p.ko && this.friend(c.o, p.id) && Math.hypot(p.x - c.x, p.z - c.z) < 12); if (c.held) return; c.t += STEP; if (c.t < CONTEST.time) return;
    const cells = this.land.disc(r.id, c.x, c.z, CONTEST.r, (x, z, o) => (!o || o === c.o) && this.claimable(x, z) && !this.guard1(x, z, o) && !holdAt(x, z)); r.contest = null; r.score.takeover++; this.get(c.o)?.bot?.wronged(r, 3); this.emit({ type: 'claim', id: r.id, cells, x: c.x, z: c.z, from: c.o }); this.emit({ type: 'contestEnd', id: r.id, won: true, from: c.o, x: c.x, z: c.z });
  }
  guard1(x, z, o) { const p = this.get(o); return !!p && Math.hypot(x - p.home.x, z - p.home.z) < HOME_R; }
  // ---- step
  step() {
    this.time += STEP; this.tick++; this.stepCars(); this.wild?.step(); this.sys.step(); this.stepBalls(); if (this.tick % 15 === 0) for (const r of this.players.values()) if (r.online && !r.bot) this.checkGoal(r); this.shove(); for (const r of this.players.values()) {
      if (!r.online) continue; if (r.car) { if (r.bot && !r.ko) r.bot.step(r, this); continue; } r.px = r.x; r.pz = r.z; r.py = r.y; r.pdir = r.dir; if (r.bot && !r.ko) r.bot.step(r, this); if (r.bot && r.sub > .35 && !r.ko) this.wet.ashore(r); if (r.busy > 0) { r.busy -= STEP; if (r.act && (r.act.t -= STEP) <= 0) this.strike(r); }
      this.walk(r); if (Math.hypot(r.x - r.lcx, r.z - r.lcz) > .5) { r.lcx = r.x; r.lcz = r.z; const cells = this.land.disc(r.id, r.x, r.z, CLAIM_R, (x, z, o) => !o && this.claimable(x, z) && !holdAt(x, z)); if (cells.length) this.emit({ type: 'claim', id: r.id, cells, x: r.x, z: r.z }); } if (r.contest) this.contest(r);
    }
    if (this.tick % 150 === 0) for (const [id, t] of this.gone) if (id[0] === '~') { if (this.time - t > LOOSE.back) { this.gone.delete(id); this.emit({ type: 'back', lie: id }); } } else if (this.time - t > REGROW) { const [tx, tz] = id.split(',').map(Number), o = this.g.trees(tx, tz).find(q => q.id === id); if (!o || this.list.some(p => p.online && Math.hypot(p.x - o.x, p.z - o.z) < 14) || this.touching(o.x, o.z) || this.land.get(o.x, o.z)) continue; this.gone.delete(id); this.emit({ type: 'regrow', item: o }); }
  }
  /** Two stacked blocks of a rival stay a wall; your own, a friend's and nature's can be climbed. An edge straight ahead between `lo` and `hi` metres above the feet that a person can pull up onto: blocks, floors, steps in the ground. */
  ledge(r, lo, hi) {
    const s = Math.sin(r.dir), k = Math.cos(r.dir); for (let d = .3; d < 1.01; d += .1) {
      const x = r.x + s * d, z = r.z + k * d, y = this.floorAt(x, z, r.y + hi), h = y - r.y; if (h > hi) return null; if (h < lo) { if (this.clearance(x, z, r, r.y + .7, r.y + BODY) < -.05) return null; continue; }
      if (h + (r.air ? r.y - (r.jy ?? r.y) : 0) > 1.55 && this.blocks.size) { let own = true; for (const e of [0, .22, .4]) for (const q of [0, .22, -.22]) { const b = this.blocks.get(Math.floor(x + s * e + k * q), Math.round(y) - 1, Math.floor(z + k * e - s * q)); if (b?.o && !this.friend(b.o, r.id)) own = false; } if (!own) return null; }
      const X = x + s * .3, Z = z + k * .3, Y = this.floorAt(X, Z, y + .3); if (Math.abs(Y - y) > .3 || !inWorld(X, Z) || !this.dry(X, Z) || this.clearance(X, Z, r, Y + .06, Y + BODY) < -.02 || this.carGap(X, Z, r) < 0 || (this.blocks.size || this.g.holes.size) && Math.min(this.roof(r.x, r.z, r.y + BODY - .1), this.roof(X, Z, Y + .1)) < Y + BODY) return null; return { h, d, x: X, y: Y, z: Z };
    } return null;
  }
  canClimb(r) { return !r.car && !r.air && !r.climb && r.busy <= 0 && !!this.ledge(r, .62, CLIMB); }
  climb(r, l) { r.climb = { t: 0, T: (.62 + .3 * l.h) * (r.speed > 4.5 ? .82 : 1), x0: r.x, y0: r.y, z0: r.z, x1: l.x, y1: l.y, z1: l.z, h: l.h }; r.air = true; r.vy = 0; r.speed = 0; r.yaw = 0; r.emote = null; this.count(r, 'climbs'); const s = Math.sin(r.dir), k = Math.cos(r.dir); this.emit({ type: 'climb', id: r.id, T: r.climb.T, x: r.x + s * (l.d - .04), y: l.y, z: r.z + k * (l.d - .04), dir: r.dir }); return yes(); }
  climbing(r) {
    const c = r.climb; c.t += STEP / c.T; const u = Math.min(1, c.t), sm = (a, b) => { const v = Math.min(1, Math.max(0, (u - a) / (b - a))); return v * v * (3 - 2 * v); }, f = sm(.46, .94), y = sm(.14, .76); r.x = c.x0 + (c.x1 - c.x0) * f; r.z = c.z0 + (c.z1 - c.z0) * f; r.y = c.y0 + (c.y1 - c.y0) * y;
    if (u >= 1) { r.climb = null; r.air = false; r.vy = 0; r.speed = r.want.m > .1 ? 1.5 : 0; }
  }
  /** One step of one body: speed, turning, sliding along obstacles, gravity. Phones run the same code to predict their own character. */
  walk(r) {
    if (r.sleep) { r.speed = 0; return; } if (r.climb) return this.climbing(r); if (this.wet.body(r)) return; if (r.ko) { r.speed = Math.max(0, r.speed - 12 * STEP); r.yaw = 0; r.low = false; this.fall(r); return; } if (r.roll) return this.tumble(r); const face = this.sys.combat.facing(r), w = r.want, act = r.busy > 0, m = act ? 0 : w.m; if (m > .08 || act) r.emote = null; r.low = !!w.c && !r.air && !act; let top = m < .08 ? 0 : w.s && !r.weak ? SPEED.sprint : w.s ? SPEED.jog : m < .55 ? SPEED.walk * Math.max(.6, m / .55) : SPEED.walk + (SPEED.jog - SPEED.walk) * Math.min(1, (m - .55) / .3);
    if (r.low) top = Math.min(top, SPEED.low); if (face !== null) top = Math.min(top, SPEED.aim); if (top && !r.air) { const q = this.g.floor(r.x + Math.sin(r.dir) * .8, r.z + Math.cos(r.dir) * .8, r.y + 1) - this.g.floor(r.x, r.z, r.y + 1); top *= Math.max(.6, Math.min(1.08, 1 - q * (q > 0 ? .5 : .1))); if (r.sub > .06) top *= wadeK(r.sub); const off = face === null ? Math.abs(wrap(w.a - r.dir)) : 0; if (off > 1.2) top *= .4; else if (off > .5) top *= 1 - (off - .5) * .5; }
    r.speed += r.air ? Math.max(-1.6 * STEP, Math.min(2.4 * STEP, top - r.speed)) : Math.max(-(act ? 16 : r.speed > 4.6 ? 9 : 11) * STEP, Math.min((r.speed < 1.6 ? 7.5 : r.speed < 4 ? 6 : 3.6) * STEP, top - r.speed)); if (r.speed < .02 && !top) r.speed = 0;
    const aim = act && r.face !== undefined ? r.face : face !== null ? face : top ? w.a : r.dir, d = wrap(aim - r.dir), k = face !== null ? 11 : r.air ? 1.8 : r.speed > 4.6 ? 4.6 : r.speed > 2 ? 6 : TURN; r.yaw += (Math.max(-k, Math.min(k, d * 9)) - r.yaw) * .34; if (Math.abs(d) < .004 && Math.abs(r.yaw) < .05) r.yaw = 0; const t = r.yaw * STEP; r.dir = wrap(r.dir + t); if (!act) r.face = undefined;
    if (face !== null && !act) { if (top) r.go = wrap(r.go === undefined ? w.a : r.go + wrap(w.a - r.go) * .3); r.go ??= r.dir; } else r.go = undefined; if (r.speed > 0) this.slide(r, r.go ?? r.dir); this.fall(r); if (r.air && !r.climb && w.m > .3 && r.vy < 3) { const l = this.ledge(r, .5, 1.1); /* stepping into a hole is falling into it, not catching the far side */ if (l && l.d < .75 && !(this.g.holes.near(r.x, r.z) && l.y < (r.jy ?? r.y) + .3)) this.climb(r, l); }
  }
  /** People do not stand inside each other: overlapping bodies push apart, the slower one gives way. */
  shove() { const l = this.list.filter(r => r.online && !r.car && !r.climb); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > .62 || Math.abs(a.y - b.y) > 1.5) continue; const nx = d ? dx / d : 1, nz = d ? dz / d : 0, q = Math.min(.05, (.62 - d) / 2); for (const [r, s] of [[a, -1], [b, 1]]) { const x = r.x + nx * q * s, z = r.z + nz * q * s; if (this.open(r, x, z)) { r.x = x; r.z = z; } } } }
  /** Gravity, landing, stepping up kerbs and blocks, and being pushed out of anything that grew into the body. */
  fall(r) {
    // in the air, an edge just above the feet pulls the jumper up onto it
    const f = this.floorAt(r.x, r.z, r.y + (r.air ? LEDGE : STEPUP)); if (r.air && f > r.y + .17) { r.y += .17; r.vy = Math.max(0, r.vy - GRAV * STEP); } else if (r.air) { r.vy -= GRAV * STEP; let y = r.y + r.vy * STEP; if (r.vy > 0 && (this.blocks.size || this.g.holes.size)) { const c = this.roof(r.x, r.z, r.y + BODY - .1); if (y + BODY > c) { y = Math.max(r.y, c - BODY); r.vy = 0; } } if (y <= f && r.vy <= 0) { const v = -r.vy; r.y = f; r.vy = 0; r.air = false; if (v > 9) r.speed *= .25; this.emit({ type: 'land', id: r.id, v }); } else r.y = Math.max(y, f); }
    else if (f < r.y - .42) { r.air = true; r.jy = r.y; r.vy = Math.min(0, -r.speed * .1); } else r.y = f;
    const inside = (x, z) => Math.min(this.blocks.gap(x, z, r.y + STEPUP, r.y + BODY, PAD), this.g.holes.gap(x, z, r.y + STEPUP, r.y + BODY, PAD)); if (this.tick % 5 === 0 && (this.blocks.size || this.g.holes.size) && inside(r.x, r.z) < -.05) for (let a = 0, b = -9; a < 6.28; a += .785) { const x = r.x + Math.sin(a) * .2, z = r.z + Math.cos(a) * .2, c = inside(x, z); if (c > b) { b = c; r.ux = x; r.uz = z; } if (a > 5.4) { r.x = r.ux; r.z = r.uz; } }
  }
  /** Diving out of the way: fast, straight, on the ground. */
  tumble(r) { const R = r.roll; R.t += STEP; r.emote = null; r.low = false; r.yaw = 0; r.go = undefined; r.dir = wrap(r.dir + wrap(R.a - r.dir) * .4); const u = R.t / ROLL.time; r.speed = ROLL.speed * (u < .75 ? 1 : 1 - (u - .75) * 2.2); this.slide(r, R.a); this.fall(r); if (u >= 1) { r.roll = null; r.dir = R.a; } }
  slide(r, way = r.dir) { const s = r.speed * STEP; for (const a of [0, .3, -.3, .65, -.65, 1.05, -1.05, 1.45, -1.45]) { const k = s * Math.max(.25, Math.cos(a)), x = r.x + Math.sin(way + a) * k, z = r.z + Math.cos(way + a) * k; if (this.open(r, x, z)) { r.x = x; r.z = z; if (a) r.speed *= .985; return; } } r.speed = Math.min(r.speed, .4); }
  // ---- starter land: dry, level, unclaimed, away from others
  starters(n = 6, near = { x: 0, z: 0 }, bot = false) {   // bots leave the terrace to people
    const c = []; for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) { const x = (i + hash(i, j, 900) * .7) * 38, z = (j + hash(i, j, 901) * .7) * 38; if (Math.hypot(x, z) > 900 || (bot && Math.hypot(x - TERRACE.x, z - TERRACE.z) < 110)) continue; c.push([Math.hypot(x - near.x, z - near.z), x, z]); } if (!bot) { const x = TERRACE.x + 16, z = TERRACE.z - 21; c.push([Math.hypot(x - near.x, z - near.z) - 12, x, z]); } c.sort((a, b) => a[0] - b[0]); const o = [];
    for (const [, x, z] of c) { if (o.length >= n) break; if (o.some(q => Math.hypot(q.x - x, q.z - z) < 85) || !this.spot(x, z)) continue; const p = PLACES.reduce((b, q) => { const d = Math.hypot(q.x - x, q.z - z); return d < b[0] ? [d, q] : b; }, [1e9])[1]; o.push({ x, z, near: p.name }); } return o;
  }
  spot(x, z) {
    if (holdAt(x, z, 18)) return false; if (this.list.some(p => Math.hypot(p.home.x - x, p.home.z - z) < 60)) return false; const h = this.g.raw(x, z); if (h < 1.2) return false; for (let a = 0; a < 6.2; a += .79) for (const R of [5, 10, 17]) { const u = x + Math.cos(a) * R, v = z + Math.sin(a) * R; if (this.land.get(u, v) || !this.claimable(u, v) || Math.abs(this.g.raw(u, v) - h) > .9 + R * .16) return false; }
    if (this.clearance(x, z) < .6) return false; let t = 0; for (const o of this.near(x, z, 10)) if (o) t++; return t < 7;
  }
  /** The hour of the day, 0..24. Sleeping moves it on. */
  hour() { return this.sys.survive.hour(); }
  // ---- persistence
  save() { return { v: 2, sys: this.sys.save(), time: this.time, nextId: this.nextId, nextBuild: this.nextBuild, land: this.land.save(), edits: this.g.save(), holes: this.g.holes.save(), blocks: this.blocks.save(), nextCar: this.nextCar, cars: [...this.cars.values()].map(c => ({ id: c.id, x: c.x, z: c.z, y: c.y, dir: c.dir, tint: c.tint, owner: c.owner })), gone: [...this.gone], builds: [...this.builds.values()].map(({ id, owner, kind, pts, closed, levels, tone, hp }) => ({ id, owner, kind, pts: pts.map(p => p.map(v => Math.round(v * 100) / 100)), closed, levels, tone, hp: Math.round(hp) })), players: this.list.map(r => ({ id: r.id, name: r.name, bot: r.bot ? r.bot.save() : null, color: r.color, look: r.look, x: r.x, z: r.z, y: r.y, dir: r.dir, home: r.home, inv: r.inv, allow: r.allow, tool: r.tool, score: r.score, goal: r.goal, guide: r.guide })) }; }
  restore(s) {
    if (!s || s.v !== 2) throw new Error('Unknown save version'); this.time = num(s.time, 0, 1e12); this.nextId = s.nextId; this.nextBuild = s.nextBuild; this.land.restore(s.land); this.g.restore(s.edits); this.g.holes.restore(s.holes); this.blocks.restore(s.blocks); this.nextCar = s.nextCar || 1; if (this.withCars) for (const c of s.cars || []) this.cars.set(c.id, Object.assign(newCar(c.id, c.x, c.z, c.dir, c.tint, c.owner), { y: c.y, py: c.y })); this.gone = new Map(s.gone);
    for (const p of s.players) { const r = { px: p.x, pz: p.z, pdir: p.dir, yaw: 0, speed: 0, vy: 0, air: false, car: null, cool: 0, said: 0, goal: 0, emote: null, want: { a: 0, m: 0, s: false }, busy: 0, act: null, online: false, left: this.time, contest: null, lcx: p.x, lcz: p.z, ...p, look: (p.bot ? cleanLook : heroLook)(p.look), ko: 0, bot: null, botState: p.bot }; if (!r.guide) { r.goal = oldStep(r.goal); r.guide = 1; } r.y ??= this.g.at(r.x, r.z); const low = this.g.raw(r.x, r.z); if (r.y < low - .3) r.y = low; r.py = r.y; this.players.set(p.id, r); }
    for (const b of s.builds) { if (badShape(b)) continue; b.max = maxHp(b); this.builds.set(b.id, b); this.index(b); } if (this.withCars && !s.cars?.length) { this.park(); for (const r of this.players.values()) if (!r.botState) this.gift(r); }
    this.sys.restore(s.sys); for (const r of this.players.values()) this.sys.survive.ready(r);
  }
}
const clean = n => String(n).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Player';
/** A look is one person from the cast. Characters saved by older versions (body, outfit, hair) become the closest person. */
export const cleanLook = l => ({ person: personOf(Number.isFinite(l?.person) ? l.person : l?.who ? (l.who === 'female' ? 10 : 0) + num(Math.round(l.outfit), 0, 8) : 3) });
/** Players are one of two people, a man or a woman. Anyone saved as somebody else becomes the closer one. */
export const heroLook = l => ({ person: PEOPLE[cleanLook(l).person].sex === 'f' ? 20 : 19 });
export { tkey, BRIDGES, pathDist, perimeter };
