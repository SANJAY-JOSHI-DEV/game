// Headless match simulation at a fixed 30 Hz. The renderer only reads from it; a server can run it unchanged.
import { Territory } from './territory.js';
import { HALF, FIELD, walkable, hash, structures } from './world.js';
export const STEP = 1 / 30, SPEED = 6.1, TURN = 3.6, FALL_TIME = 2.35, SAFE_TIME = 2, MATCH = 270;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export { wrap };

export class Sim {
  constructor(field, items) {
    this.field = field; this.grid = new Map(); this.time = 0; this.left = MATCH; this.runners = []; this.events = []; this.t = new Territory(FIELD, field.playable); this.over = false;
    const solid = structures().flatMap(s => s.c.map(([x, z, r]) => ({ kind: s.kind, r, y: 0, x: s.x + x * Math.cos(s.yaw) + z * Math.sin(s.yaw), z: s.z - x * Math.sin(s.yaw) + z * Math.cos(s.yaw) })));
    for (const it of [...items, ...solid]) if (it.r && Math.hypot(it.x, it.z) < 290) { const k = this.key(it.x, it.z); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(it); }
  }
  key(x, z) { return ((x + 512) >> 2) * 1024 + ((z + 512) >> 2); }
  blocked(x, z, pad = .28) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.grid.get(this.key(x + i * 4, z + j * 4)); if (l) for (const o of l) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r + pad) return o; } }
    return null;
  }
  ok(x, z) { return walkable(x, z, this.field.at(x, z)) && walkable(x + .8, z, this.field.at(x + .8, z)); }
  add(id, x, z, dir, bot = null) {
    const r = { id, x, z, px: x, pz: z, dir, pdir: dir, want: dir, speed: 0, yaw: 0, state: 'run', timer: 0, safe: SAFE_TIME, bot, cuts: 0, moving: !!bot };
    this.t.spawn(id, x + HALF, z + HALF, 8); this.runners.push(r); return r;
  }
  steer(id, angle) { const r = this.get(id); r.want = angle; r.moving = true; }
  get(id) { return this.runners.find(r => r.id === id); }
  step() {
    if (this.over) return; this.time += STEP; if (this.runners.some(r => r.moving && !r.bot)) this.left -= STEP; if (this.left <= 0) { this.left = 0; this.over = true; this.events.push({ type: 'end' }); return; }
    for (const r of this.runners) {
      r.px = r.x; r.pz = r.z; r.pdir = r.dir; r.safe = Math.max(0, r.safe - STEP);
      if (r.state === 'fall') { r.timer -= STEP; r.speed = Math.max(0, r.speed - 9 * STEP); this.slide(r); if (r.timer <= 0) { r.state = 'run'; r.safe = SAFE_TIME; if (!this.t.players.get(r.id).area) { const c = this.t.claimDisc(r.id, r.x + HALF, r.z + HALF, 6); this.t.players.get(r.id).home = true; this.events.push({ type: 'capture', id: r.id, cells: c, fresh: true, x: r.x, z: r.z }); } } continue; }
      if (r.bot) r.bot(r, this);
      const g = this.field.at(r.x + Math.sin(r.dir), r.z + Math.cos(r.dir)) - this.field.at(r.x, r.z);
      const top = r.moving ? SPEED * Math.max(.72, 1 - Math.max(0, g) * .38 + Math.max(0, -g) * .10) : 0; r.speed += Math.max(-10 * STEP, Math.min(7.5 * STEP, top - r.speed));
      const d = wrap(r.want - r.dir), m = TURN * STEP; r.yaw = Math.max(-m, Math.min(m, d)) / STEP; r.dir = wrap(r.dir + r.yaw * STEP);
      if (r.speed < .01) continue; this.slide(r);
      for (const e of this.t.move(r.id, r.x + HALF, r.z + HALF)) this.on(e, r);
    }
  }
  /** Moves forward; bends along water, forest edge, trunks and boulders instead of stopping dead. */
  slide(r) {
    const s = r.speed * STEP; if (s <= 0) return;
    for (const a of [0, .25, -.25, .5, -.5, .8, -.8, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2, 3.1]) {
      const d = r.dir + a, x = r.x + Math.sin(d) * s, z = r.z + Math.cos(d) * s; if (!this.ok(x, z)) continue;
      const b = this.blocked(x, z); if (b && Math.hypot(x - b.x, z - b.z) < Math.hypot(r.x - b.x, r.z - b.z)) continue;
      r.x = x; r.z = z; if (a) r.dir = wrap(r.dir + Math.sign(a) * Math.min(Math.abs(a), .16)); return;
    }
  }
  on(e, r) {
    if (e.type === 'cut') { const v = this.get(e.id); v.state = 'fall'; v.timer = FALL_TIME; r.cuts++; this.events.push({ ...e, x: v.x, z: v.z, hx: r.x, hz: r.z }); }
    else if (e.type === 'capture') this.events.push({ ...e, x: r.x, z: r.z });
    else if (e.type === 'homeless' && r.state === 'run') { r.state = 'fall'; r.timer = FALL_TIME; this.events.push({ ...e, x: r.x, z: r.z }); }
    else if (e.type === 'start') this.events.push(e);
  }
  drain() { const e = this.events; this.events = []; return e; }
}

/** Stage 1 sparring partner: runs a loop out of its land and comes home. Smart bots arrive in stage 2. */
export function practiceBot(home) {
  let leg = 0, goal = null, k = 0;
  return (r, sim) => {
    if (!goal || Math.hypot(goal[0] - r.x, goal[1] - r.z) < 2.5 || r.stuck > 6) {
      r.stuck = 0; const a = hash(k, 3, r.id) * 6.283, R = 16 + 16 * hash(k, 4, r.id); if (leg === 0) k++;
      const pts = [[Math.sin(a) * R, Math.cos(a) * R], [Math.sin(a + 1) * R, Math.cos(a + 1) * R], [0, 0]]; goal = [home[0] + pts[leg][0], home[1] + pts[leg][1]]; leg = (leg + 1) % 3;
    }
    r.stuck = (r.stuck || 0) + STEP; r.want = Math.atan2(goal[0] - r.x, goal[1] - r.z);
  };
}
