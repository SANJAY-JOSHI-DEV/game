// Fighting like a person: only against someone who started it or keeps taking; keeps distance with a gun, moves sideways,
// reloads behind something, breaks off when badly hurt, heals, and may come back with a friend. The aim is never perfect.
import { wrap, STEP } from '../sim.js';
import { WEAPONS } from '../combat/data.js';
import { sees } from '../combat/space.js';
import { footing } from '../path.js';
import { walk, face, stop, clearWay, pause } from './move.js';
import { isNew, audience } from './social.js';
const sure = b => b.sim.sys.combat.of(b.r);
export const ammo = (b, w) => { const g = sure(b).guns[w]; return Array.isArray(g) ? g[0] + g[1] : 0; };
export const gunFor = b => ammo(b, 'rifle') > 0 ? 'rifle' : ammo(b, 'pistol') > 0 ? 'pistol' : null;
function draw(b, w) { const p = sure(b); if (p.w !== w && !(b.swap > b.sim.time)) { b.swap = b.sim.time + .8; b.cmd('weapon', { w }); } }
/** A point near by that the other one cannot see, looked for a few at a time. */
export function* cover(b, foe) {
  const { r, sim } = b, a0 = Math.atan2(r.x - foe.x, r.z - foe.z); let n = 0;
  for (const d of [3, 6, 10]) for (const da of [0, .7, -.7, 1.4, -1.4, 2.2, -2.2]) {
    const x = r.x + Math.sin(a0 + da) * d, z = r.z + Math.cos(a0 + da) * d, y = footing(sim, r, x, z, r.y, 1); if (y === null) continue; if (!sees(sim, foe, { x, z, y }) && clearWay(sim, r, x, z)) return [x, z]; if (++n % 2 === 0) yield;
  }
  return null;
}
function sideStep(b, ang, m) { const { r, sim } = b, x = r.x + Math.sin(ang) * 1.2, z = r.z + Math.cos(ang) * 1.2; if (footing(sim, r, x, z, r.y, .6) === null) return false; r.want.a = wrap(ang); r.want.m = m; r.want.s = false; return true; }
export function disarm(b) { const p = sure(b); if (p.aim) b.cmd('aim', { f: null }); if (p.w) b.cmd('weapon', { w: null }); stop(b.r); b.foe = null; b.r.alarm = null; }
export function* fight(b, g) {
  const { r, sim } = b, C = sim.sys.combat; b.say = 'Fighting'; const skill = b.skill; let seen = false, seeAt = 0, next = 0, strafe = b.rnd() < .5 ? 1 : -1, turnAt = 0, last = sim.get(g.who) ? [sim.get(g.who).x, sim.get(g.who).z] : null, lostAt = sim.time, wasHp = sure(b).hp, duck = 0;
  while (true) {
    const p = sim.get(g.who), q = sure(b); if (!p?.online || p.ko || sim.time > g.until || C.of(p).safe > sim.time || sim.friend(p.id, r.id)) break; const d = Math.hypot(p.x - r.x, p.z - r.z), a = Math.atan2(p.x - r.x, p.z - r.z); if (d > 80) break;
    if (q.hp < 24 + (1 - skill) * 14) { g.type = 'retreat'; yield* retreat(b, p); return; }
    if (sim.tick % 6 === r.id % 6) { const now = d < 60 && sees(sim, r, p); if (now && !seen) seeAt = sim.time + .85 - .6 * skill + b.rnd() * .3; seen = now; if (seen) { last = [p.x, p.z]; lostAt = sim.time; } }
    // a dive now and then when shot at
    if (q.hp < wasHp && d > 6 && b.rnd() < skill * .35) { b.cmd('roll', { a: a + strafe * 1.57 }); } const stung = q.hp < wasHp; wasHp = q.hp;
    const gun = gunFor(b), melee = !gun || d < 3.2;
    // shot at with a gun in hand: get behind something for a moment, then come out again
    if (stung && !melee && d > 6 && sim.time > duck && b.rnd() < .35 + skill * .5) {
      duck = sim.time + 6; if (q.aim) b.cmd('aim', { f: null }); const c = yield* cover(b, p); if (c) { b.ducked = (b.ducked || 0) + 1; yield* walk(b, c[0], c[1], .7, 'run', 4); b.cmd('reload'); yield* pause(b, .7 + b.rnd() * (1.6 - skill), [p.x, p.z]); seen = false; lostAt = sim.time; } continue;
    }
    if (melee) {
      if (q.aim) b.cmd('aim', { f: null }); draw(b, b.k.raid > .2 || b.k.build > 1 ? 'bat' : 'fists'); const W = WEAPONS[q.w || 'fists'];
      if (d < (W.range || 1.5) - .1) { stop(r); face(r, p.x, p.z, .4); r.face2 = a; r.turnT = sim.time + .3; if (sim.time > next) { next = sim.time + .65 + b.rnd() * .7 + (1 - skill) * .3; b.cmd('attack', { a: a + (b.rnd() - .5) * (1 - skill), id: p.id }); } }
      else if (d < 7 && clearWay(sim, r, p.x, p.z)) { r.want.a = a; r.want.m = 1; r.want.s = d > 4; b.walker.reset(); }
      else if (b.walker.go(p.x, p.z, 1.2, d > 8 ? 'run' : 'jog') === 'no') break;
    } else {
      draw(b, gun); const W = WEAPONS[q.w];
      if (!W?.mag) { yield; continue; }
      const G = q.guns[q.w];
      if (q.load || G[0] === 0 && G[1] > 0 || !seen && G[0] < W.mag / 2 && G[1] > 0) {
        if (q.aim) b.cmd('aim', { f: null }); if (!q.load) { if (!G[0]) b.mention('reload', 30); const c = seen ? yield* cover(b, p) : null; b.cmd('reload'); if (c) yield* walk(b, c[0], c[1], .8, 'run', 4); } else stop(r); yield; continue;
      }
      if (!seen) { if (q.aim) b.cmd('aim', { f: null }); if (!last || sim.time - lostAt > 12) break; if (b.walker.go(last[0], last[1], 2, 'brisk') !== 'way') { if (sim.time - lostAt > 5) break; stop(r); } yield; continue; }
      b.walker.reset(); b.cmd('aim', { f: a });
      if (sim.time > turnAt) { turnAt = sim.time + .8 + b.rnd() * 1.8; strafe = -strafe; }
      const keep = q.w === 'rifle' ? 24 : 15, away = d < keep - 6 ? 1 : d > keep + 10 ? -1 : 0, ang = a + (away > 0 ? 3.14 - strafe * .7 : away < 0 ? strafe * .7 : strafe * 1.57);
      if (b.rnd() < .9) { if (!sideStep(b, ang, .62)) { strafe = -strafe; stop(r); } }
      r.miss = .02 + (1 - skill) * .075 + Math.min(.05, d * .0012) + p.speed * .007 + r.speed * .006;
      if (sim.time > seeAt && sim.time > next && d < W.near * 2) { next = sim.time + (q.w === 'rifle' ? W.gap * (b.rnd() < .7 ? 1 : 6) : .45 + b.rnd() * .8 + (1 - skill) * .5); b.cmd('attack', { a, p: 0, id: p.id }); }
    }
    yield;
  }
  disarm(b);
}
/** Break off: get out of sight, make for home, wait until well again; perhaps fetch a friend. */
export function* retreat(b, foe) {
  const { r, sim } = b; b.say = 'Retreating'; b.mention('retreat', 40); if (sure(b).aim) b.cmd('aim', { f: null }); r.miss = 0;
  const c = yield* cover(b, foe); if (c) yield* walk(b, c[0], c[1], .8, 'run', 6);
  if (Math.hypot(r.x - foe.x, r.z - foe.z) < 40) { const hx = r.home.x - r.x, hz = r.home.z - r.z, hd = Math.hypot(hx, hz), ax = r.x - foe.x, az = r.z - foe.z, ad = Math.hypot(ax, az) || 1; const to = hd > 25 && (hx * ax + hz * az) > 0 ? [r.home.x, r.home.z] : [r.x + ax / ad * 30, r.z + az / ad * 30]; yield* walk(b, to[0], to[1], 3, 'run', 15); }
  disarm(b); const t = sim.time; while (sure(b).hp < 75 && sim.time - t < 25) { stop(r); face(r, foe.x, foe.z, .08); yield; }
  // back with help, against someone who has been about for a while
  if (b.k.raid > .2 && foe.online && !isNew(b, foe) && b.rnd() < .4) {
    let ally = null, best = 140; for (const p of sim.players.values()) if (p.bot && p !== r && p.online && !p.ko && p.id !== foe.id && !p.bot.foe && (p.bot.k.social > .5 || p.bot.about(r.id).trust > 0) && !p.bot.about(foe.id).peace) { const d = Math.hypot(p.x - r.x, p.z - r.z); if (d < best) { best = d; ally = p; } }
    if (ally) { b.mention('helpMe', 30, { friend: ally.name }); ally.bot.assist(ally, sim, foe, r); yield* pause(b, 3); if (Math.hypot(foe.x - r.x, foe.z - r.z) < 70) b.start(r, sim, foe, 30); }
  }
}
/** Someone took damage to what is ours: go there, speak first, then use force. */
export function* defend(b, g) {
  const { r, sim } = b; b.say = 'Defending'; let warned = 0;
  while (true) {
    const a = r.alarm; if (!a) break; const p = sim.get(a.by); if (sim.time > g.until || !p?.online || p.ko || (sim.time - a.t > 14 && !p.contest)) break;
    const d = Math.hypot(p.x - r.x, p.z - r.z), there = Math.hypot(a.x - r.x, a.z - r.z);
    if (there > 5 && d > 9) { if (b.walker.go(a.x, a.z, 4, 'run') === 'no') break; yield; continue; }
    stop(r); face(r, p.x, p.z, .2); if (!warned && audience(sim, r, 40) === p) { b.speak('warnOff', p, {}, !!b.about(p.id).hi, .1); warned = sim.time; } warned ||= sim.time;
    // a newcomer only meets force for breaking things, and late; standing close is enough to hold the land
    const hostile = a.why === 'attack' && sim.time - a.t < 4, young = isNew(b, p), wait = young ? 12 : 3.5;
    if (d < 25 && sim.time - warned > wait && (hostile || !young && (p.contest || a.why === 'hold' && sim.time - a.t < 2))) { b.start(r, sim, p, 20); return; }
    yield;
  }
  r.alarm = null;
}
