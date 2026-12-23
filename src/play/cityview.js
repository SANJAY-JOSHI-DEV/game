// Draws city life and owns its buttons: weapons, traffic, walkers, police, missions. The simulation decides; this file shows and asks.
import * as THREE from 'three';
import { WEAPONS, KEYS, KICK, HP, ROLL, KO } from '../core/city/data.js';
import { free } from '../core/city/space.js';
import { starsOf } from '../core/city/law.js';
import { JOBS, START_R } from '../core/city/jobs.js';
import { Crowd } from './city/crowd.js';
import { Effects } from './city/effects.js';
import { Marks } from './city/marks.js';
import { CityHud } from './city/hud.js';
const V = new THREE.Vector3(), D = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ORDER = Object.keys(WEAPONS), LOUD = { pistol: 'pistol', rifle: 'rifle' };
export class CityView {
  constructor(ctx) { this.c = ctx; this.fire = false; this.aim = false; this.zoom = 0; this.sent = 0; this.sentF = null; this.lock = null; this.hits = new Map(); this.on = false; this.bat = 0; }
  /** Called once, when the player enters the world. */
  start(me) {
    if (this.on) return; this.on = true; const c = this.c, { api, view, sound } = c, say = q => { if (!q.ok && q.why && q.why !== 'Busy') c.ui.say(q.why, 1500, true); return q; };
    this.hud = new CityHud(c, { fire: v => { sound.start(); this.fire = v; this.dry = false; if (v) this.attack(true); }, aim: () => { this.aim = !this.aim; sound.play('click'); }, roll: () => this.roll(), swap: () => this.swap(), reload: () => say(c.send({ t: 'reload' })), away: () => { if (this.p.w) this.draw(null); }, look: (x, y) => c.cam.look(x, y), start: k => { say(c.send({ t: 'job', k })); }, stall: () => this.hud.stall(this.p, (w, pack) => say(c.send({ t: 'buy', w, pack }))), stop: () => c.send({ t: 'quit' }), job: () => { const j = this.p.job; return j && { j, J: JOBS[j.k] }; } });
    this.crowd = new Crowd(c); this.fx = new Effects(c); this.marks = new Marks(c); this.marks.start(); const map = api.drawMap; api.drawMap = (cv, o) => { map(cv, o); if (c.me && !o?.spots) this.marks.big(cv, o); }; const kick = view.kick; view.kick = () => kick() - this.zoom;
    addEventListener('keyup', e => { if (e.code === 'KeyJ' || e.code === 'KeyE') this.fire = false; }); addEventListener('blur', () => { this.fire = false; }); view.renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !this.armed) return; if (e.button === 0) { this.fire = true; this.dry = false; this.attack(true); } if (e.button === 2) this.aim = !this.aim; }); addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest?.('#cFire')) this.fire = false; });
  }
  get p() { return this.c.sim.sys.city.of(this.c.me); }
  /** May the player fight now? Not in a car, in a menu, while building or laying blocks. */
  get can() { const { me, K, S, ui } = this.c; return !!me && !me.car && !me.ko && !K.on && !S.menu && !S.edit && !ui.hud.classList.contains('off') && !ui.hud.hidden; }
  get armed() { return this.can && !!this.p.w; }
  // ---- what the player does
  draw(w) { const q = this.c.send({ t: 'weapon', w }); if (!q.ok) this.c.ui.say(q.why, 1300, true); else { this.aim = false; this.fire = false; this.noise('draw', .5); } return q; }
  swap() { const p = this.p; if (!p.w) { this.draw(p.guns[p.last] ? p.last : 'fists'); return; } for (let i = ORDER.indexOf(p.w) + 1; i < ORDER.length; i++) if (p.guns[ORDER[i]]) { this.draw(ORDER[i]); return; } this.draw(null); }
  roll() { const { ctl, cam, me, send } = this.c, a = ctl.size > .1 ? cam.yaw + Math.atan2(-ctl.x, -ctl.y) : me.dir; send({ t: 'roll', a: wrap(a) }); }
  /** Whoever stands nearest to the line of sight, or, with bare hands, nearest in reach. */
  target(W) {
    const { sim, me, cam } = this.c; let b = null, bq = 1e9; const near = W.melee, max = near ? 4 : W.range, look = v => { const dx = v.x - me.x, dz = v.z - me.z, d = Math.hypot(dx, dz); if (d > max || d < .05) return; const off = Math.abs(wrap(Math.atan2(dx, dz) - cam.yaw)); if (near ? off > 1.9 : off > (this.aim ? .13 : .42) + 1.1 / Math.max(2, d)) return; const foe = v.role ? (v.st === 4 ? -2 : v.role === 'walker' ? 3 : 0) : 0, q = near ? d + off * .8 + foe * .4 : off * 26 + d * .06 + foe; if (q < bq && (near || this.clear(v))) { bq = q; b = v; } };
    for (const n of sim.sys.city.folk.up) if (n.st !== 3) look(n); for (const r of sim.players.values()) if (r !== me && r.online && !r.ko && !r.car && !sim.friend(r.id, me.id) && !(sim.sys.city.men.get(r.id)?.safe > sim.time)) look(r); return b;
  }
  clear(v) { const { sim, me } = this.c, dx = v.x - me.x, dy = v.y + 1.3 - me.y - 1.42, dz = v.z - me.z, d = Math.hypot(dx, dy, dz); return d < 1 || free(sim, me.x, me.y + 1.42, me.z, dx / d, dy / d, dz / d, d) > d - .4; }
  /** Direction from the shoulder to what lies under the cross. */
  sight() {
    const { sim, me, view, cam } = this.c, c = view.camera; c.getWorldDirection(D); const s = Math.max(.5, cam.near * .9), x = c.position.x + D.x * s, y = c.position.y + D.y * s, z = c.position.z + D.z * s, d = Math.max(6, free(sim, x, y, z, D.x, D.y, D.z, 90)); V.set(x + D.x * d, y + D.y * d, z + D.z * d).sub(D.set(me.x, me.y + 1.42, me.z)); return [Math.atan2(V.x, V.z), Math.atan2(V.y, Math.hypot(V.x, V.z))];
  }
  attack(first) {
    if (!this.armed) { this.fire = false; return; } const { sim, me, send, cam, ui, ctl } = this.c, p = this.p, W = WEAPONS[p.w], t = sim.time; if (p.cool > t || p.load || me.roll || me.climb) return; let a, q = 0, v = this.lock; if (W.melee) { v = this.target(W); a = v ? Math.atan2(v.x - me.x, v.z - me.z) : ctl.size > .2 ? cam.yaw + Math.atan2(-ctl.x, -ctl.y) : cam.yaw; } else { if (v) { a = Math.atan2(v.x - me.x, v.z - me.z); q = Math.atan2(v.y + 1.3 - me.y - 1.42, Math.hypot(v.x - me.x, v.z - me.z)); } else [a, q] = this.sight(); if (!p.guns[p.w]?.[0] && !p.guns[p.w]?.[1] && !first) return; }
    const r = send({ t: 'attack', a: wrap(a), p: Math.round(q * 1000) / 1000, id: v?.id }); if (!r.ok && r.why === 'No ammo left' && !this.dry) { this.dry = true; ui.say('No ammo left. Buy more at a weapon stall', 1800, true); this.noise('empty', .6); } if (r.ok && !W.melee) this.face = [a, q];
  }
  // ---- what happened
  /** One call per sound: name, loudness, place (none = at the player). */
  noise(n, v = 1, at = null) { this.c.sound.event(n, v, at); }
  event(e) {
    if (!this.on) return; const { sim, me, ui, view, cam } = this.c, own = e.id === me?.id, b = this.crowd.body(e.id), who = sim.get(e.id) || sim.sys.city.folk.get(e.id), at = own ? null : e; if (!me) return;
    if (e.type === 'swing') { const w = e.k === 3 ? 'bat' : 'fists'; b?.play(e.k === 3 ? (this.bat ^= 1) ? 'batA' : 'batB' : ['jab', 'cross', 'kick'][e.k], { hit: e.k === 2 ? KICK.hit : WEAPONS[w].hit }); this.noise('swing', e.k === 3 ? .8 : .5, at); }
    if (e.type === 'shot') { const w = KEYS[e.w]; if (b) { b.kick = 1; b.hot = Math.max(b.hot, 2.5); } const g = b?.muzzle?.(V); this.fx.shot(g && b.root.visible ? g : V.set(e.x, e.y - .1, e.z), e, w === 'rifle'); this.noise(LOUD[w] || 'pistol', 1, at && { x: e.x, z: e.z }); if (own) cam.shake = Math.max(cam.shake, w === 'rifle' ? .10 : .16); if (e.h === 1 || e.h === 3) this.noise(e.h === 3 ? 'metal' : 'dirt', .5, { x: e.X, z: e.Z }); }
    if (e.type === 'reload') { b?.play(KEYS.includes('rifle') && b.tool === 'rifle' ? 'rifleLoad' : 'gunLoad', { time: e.t }); this.noise('reload', .7, at); } if (e.type === 'roll') { b?.play('roll', { time: ROLL.time + .12 }); this.noise('roll', .6, at); }
    if (e.type === 'hurt') { this.hits.set(e.id, { t: sim.time, k: e.hp / e.max }); b?.play(e.w === 'pistol' || e.w === 'rifle' || Math.random() < .5 ? 'hitChest' : 'hitHead'); if (b && e.out) b.hard = e.w === 'bat' || e.w === null; this.fx.thump(e.x, e.y, e.z, e.a, e.w === 'bat' ? 1.6 : 1); this.noise(e.w === 'pistol' || e.w === 'rifle' ? 'body' : e.w === 'bat' ? 'thud' : 'punch', .9, at); if (e.by === me.id) this.hud.hit(e.out); if (own) { this.hud.hurt(e.n, e.by ? e.a + Math.PI : null); cam.shake = Math.max(cam.shake, .3); this.noise('ouch', .5); this.lastBy = sim.get(e.by)?.name || (sim.sys.city.folk.get(e.by)?.role === 'officer' ? 'The police' : sim.sys.city.folk.get(e.by) ? 'A raider' : ''); } }
    if (e.type === 'down') { this.noise('fall', .8, at); if (own) { this.fire = this.aim = false; this.why = e.why; this.by = e.why === 'busted' ? '' : this.lastBy; if (ui.sheetName) ui.close(); this.noise('out', .8); } else if (e.by === me.id && sim.get(e.id)) ui.say(`${sim.get(e.id).name} is knocked out`, 1800); }
    if (e.type === 'back' && b) { b.down && b.fall(false); b.play('rise', { time: 1.25 }); if (own) { cam.first = true; cam.yaw = me.dir; ui.say('You are home and protected for a while', 2600); } } if (e.type === 'spared' && e.by === me.id && !(sim.time - (this.sp || -9) < 2)) { this.sp = sim.time; ui.say(`${sim.get(e.id)?.name || 'This player'} is protected for a moment`, 1500); }
    if (e.type === 'horn' && !e.id) this.noise('horn', .6, e); if (e.type === 'crash' && !own && !e.id) this.noise('crash', .6 * e.f, e);
    if (!own) return; if (e.type === 'wanted') { if (e.n > (this.st || 0)) { ui.say(e.why === 'job' ? 'The police are after you. Lose them!' : e.n === 1 ? 'The police are looking for you' : `Wanted level ${e.n}`, 1900, true); this.noise('wanted', .8); } else if (!e.n && this.st) { ui.say('You lost the police', 1900); this.noise('lost', .7); } this.st = e.n; } if (e.type === 'busted') { this.st = 0; ui.say(`Arrested. Fine: $${e.n}`, 2600, true); this.noise('cuffs', .8); }
    if (e.type === 'cash') this.gain(e.n); if (e.type === 'bought') { const W = WEAPONS[e.w]; ui.say(e.pack ? `${W.pack} rounds bought` : `${W.name} bought`, 1600); this.noise('buy', .8); } if (e.type === 'job') { this.noise('job', .8); ui.say(JOBS[e.k].steps[e.s], 2600); } if (e.type === 'jobdone') { ui.say(`${JOBS[e.k].name} done. $${e.n} earned`, 3200); this.noise('jobdone', 1); } if (e.type === 'jobfail') { ui.say(`${JOBS[e.k].name} failed. ${e.why}`, 2800, true); this.noise('jobfail', .8); } if (e.type === 'crate') { this.noise('crate', .9); this.fx.puff(e.x, sim.floorAt(e.x, e.z) + .4, e.z, 8, [.6, .5, .34]); }
  }
  gain(n) { const g = this.c.ui.el.gain; g.textContent = `+$${n}`; g.classList.add('on'); clearTimeout(this.gt); this.gt = setTimeout(() => g.classList.remove('on'), 900); this.noise('cash', .6); }
  /** Every frame while playing; k blends the last two simulation steps. */
  frame(dt, k) {
    if (!this.on) return; const c = this.c, { sim, me, cam, view, ui, K, S, sound } = c, C = sim.sys.city, p = this.p, t = sim.time, H = this.hud, can = this.can, w = can ? p.w : null, W = WEAPONS[w], gun = !!W?.mag, b = c.bodies.get(me.id); if (!can) this.fire = false; if (!gun) this.aim = false; if (w && S.hold) S.hold = false;
    // Who the cross rests on, a gentle pull towards them, and the body turned the same way.
    if (gun) { if ((this.lt = (this.lt || 0) - dt) < 0) { this.lt = .08; this.lock = this.target(W); } } else this.lock = null; const v = this.lock; if (v && (this.aim || this.fire)) { const dx = v.x - cam.pos.x, dz = v.z - cam.pos.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - cam.yaw), q = -Math.atan2(v.y + 1.25 - cam.pos.y, d) - cam.pitch, r = 1 - Math.exp(-dt * (cam.idle < .12 ? 1.4 : this.aim ? 5 : 3)); if (Math.abs(a) < .5) { cam.yaw = wrap(cam.yaw + a * r); cam.pitch = clamp(cam.pitch + q * r, -.42, 1.25); } }
    const hot = gun && (this.aim || this.fire); let f = null; if (gun && this.aim) { f = v ? Math.atan2(v.x - me.x, v.z - me.z) : cam.yaw; } if (this.sent > 0) this.sent -= dt; if ((f === null) !== (this.sentF === null) || f !== null && this.sent <= 0 && Math.abs(wrap(f - this.sentF)) > .015) { c.send({ t: 'aim', f: f === null ? null : Math.round(f * 1000) / 1000 }); this.sent = .1; this.sentF = f; } if (f !== null && me.dir !== undefined) p.face = f;
    if (b) { b.aiming = hot || gun && b.hot > 1.2; const q = v ? Math.atan2(v.y + 1.3 - me.y - 1.42, Math.hypot(v.x - me.x, v.z - me.z)) : -cam.pitch * .96 + .06; b.aimPitch = b.aiming ? clamp(q, -.9, .9) : 0; b.aimYaw = this.aim ? f : null; }
    if (this.fire && w) this.attack(false); const z = this.aim ? 11 : 0; if (Math.abs(z - this.zoom) > .05) { this.zoom += (z - this.zoom) * (1 - Math.exp(-dt * 12)); view.aspect(); } cam.aim = K.on || gun; ui.el.cross.hidden = !(K.on || gun);
    sound.ear?.(cam.pos.x, cam.pos.z, cam.yaw); this.crowd.frame(dt, k); this.fx.frame(dt); this.marks.frame(dt); H.weapon(w, p.guns[w], !!p.load, can); H.aim.classList.toggle('on', this.aim); H.frame(dt, cam.yaw); H.down(me, t, this.why, this.by);
    // Numbers, mission line, cards: a few times a second is enough.
    if ((this.ut = (this.ut || 0) - dt) < 0) { this.ut = .12; H.vitals(p, t, p.stars ?? starsOf(p), p.eyes); H.line(p.job, p.job && JOBS[p.job.k], t); let q = null; if (can && !p.job || can && me) for (const m of this.marks.list) if ((m.kind === 'start' && !p.job || m.kind === 'shop') && Math.hypot(m.x - me.x, m.z - me.z) < START_R + (m.kind === 'shop' ? 1 : .6)) q = m; H.offer(q, q && JOBS[q.k]); if (ui.sheetName === 'stall') H.redraw(); this.marks.mini(H.map); this.hum(); }
    this.signs(); for (const [id, h] of this.hits) if (t - h.t > 3.5) this.hits.delete(id);
  }
  /** Sirens and passing cars: loops whose loudness follows the nearest one. */
  hum() { const { sim, sound, view } = this.c, c = view.camera.position; let s = 1e9, m = 1e9, v = 0; for (const q of sim.cars.values()) if (q.npc) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (q.siren && d < s) s = d; if (d < m) { m = d; v = Math.abs(q.v); } } sound.loops?.('siren', Math.max(0, 1 - s / 130) ** 1.6 * .8); sound.loops?.('traffic', Math.max(0, 1 - m / 45) ** 1.5 * .7, v); }
  /** Things pinned to places on the screen: mission goal, health bars, the ring around who is aimed at. */
  signs() {
    const { sim, view, me, S } = this.c, H = this.hud, c = view.camera, g = this.p.job && this.marks.list.find(q => q.kind === 'goal'), on = (x, y, z) => { V.set(x, y, z).project(c); return V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1 ? [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight] : null; };
    H.job.hidden = !g || S.menu; if (g && !S.menu) { V.set(g.x, (g.y ?? sim.floorAt(g.x, g.z)) + 2.2, g.z).applyMatrix4(c.matrixWorldInverse); const back = V.z > -.2; V.applyMatrix4(c.projectionMatrix); let u = V.x, w = V.y; if (back) { u = -u; w = -1; } const m = Math.max(Math.abs(u) / .84, Math.abs(w) / .55, back ? 1e-3 : 1); if (back || m > 1) { u /= m; w /= m; } H.job.style.transform = `translate(${((u + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - w) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; const d = Math.round(Math.hypot(g.x - me.x, g.z - me.z)); if (d !== this.jd) { this.jd = d; H.jobD.textContent = `${d} m`; } }
    const l = []; for (const [id, h] of this.hits) { if (id === me.id) continue; const v = sim.get(id) || sim.sys.city.folk.get(id); if (!v || v.ko || v.st === 3 || h.k <= 0) continue; const q = on(v.x, v.y + 1.95, v.z); if (q) l.push([id, ...q, h.k]); } H.health(l); const v = this.lock, q = v && (this.aim || this.fire) && on(v.x, v.y + 1.2, v.z); H.lock.hidden = !q; if (q) H.lock.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
  }
  /** A key press; return true when it was used. */
  key(code) {
    if (!this.on || !this.can) return false; const arm = !!this.p.w; if (code === 'KeyX') { this.swap(); return true; } if (code === 'KeyY') { if (!this.hud.card.hidden) this.hud.go?.(); return !this.hud.card.hidden; } if (code === 'KeyJ' || code === 'KeyE' && arm) { if (!arm) this.swap(); this.fire = true; this.dry = false; this.attack(true); return true; } if (!arm) return false;
    if (code === 'KeyZ') { this.aim = !this.aim; return true; } if (code === 'KeyR') { this.c.send({ t: 'reload' }); return true; } if (code === 'KeyN') { this.roll(); return true; } return false;
  }
}
export { HP, KO };
