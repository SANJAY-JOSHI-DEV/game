// Shows fighting and owns its buttons. The simulation decides; this file shows and asks.
import * as THREE from 'three';
import { WEAPONS, KEYS, KICK, ROLL } from '../core/combat/data.js';
import { SPECIES } from '../core/wild.js';
import { free } from '../core/combat/space.js';
import { PEOPLE } from '../core/people.js';
import { Bodies } from './combat/bodies.js';
import { Effects } from './combat/effects.js';
import { CombatHud } from './combat/hud.js';
const V = new THREE.Vector3(), D = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ORDER = Object.keys(WEAPONS), LOUD = { pistol: 'pistol', rifle: 'rifle' };
export class CombatView {
  constructor(ctx) { this.c = ctx; this.fire = false; this.aim = false; this.zoom = 0; this.sent = 0; this.sentF = null; this.lock = null; this.hits = new Map(); this.on = false; this.bat = 0; }
  /** Called once, when the player enters the world. */
  start(me) {
    if (this.on) return; this.on = true; const c = this.c, { view, sound } = c, say = q => { if (!q.ok && q.why && q.why !== 'Busy') c.ui.say(q.why, 1500, true); return q; };
    this.hud = new CombatHud(c, { fire: v => { sound.start(); this.fire = v; this.dry = false; if (v) this.attack(true); }, aim: () => { this.aim = !this.aim; sound.play('click'); }, roll: () => this.roll(), swap: () => this.swap(), reload: () => say(c.send({ t: 'reload' })), away: () => { if (this.p.w) this.draw(null); }, look: (x, y) => c.cam.look(x, y) });
    this.bodies = new Bodies(c); this.fx = new Effects(c); const kick = view.kick; view.kick = () => kick() - this.zoom;
    addEventListener('keyup', e => { if (e.code === 'KeyJ' || e.code === 'KeyE') this.fire = false; }); addEventListener('blur', () => { this.fire = false; }); view.renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !this.armed) return; if (e.button === 0) { this.fire = true; this.dry = false; this.attack(true); } if (e.button === 2) this.aim = !this.aim; }); addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest?.('#cFire')) this.fire = false; });
  }
  get p() { return this.c.sim.sys.combat.of(this.c.me); }
  /** May the player fight now? Not in a car, in a menu, while building or laying blocks. */
  get can() { const { me, K, S, ui } = this.c; return !!me && !me.car && !me.ko && !K.on && !S.menu && !S.edit && !ui.hud.classList.contains('off') && !ui.hud.hidden; }
  get armed() { return this.can && !!this.p.w; }
  // ---- what the player does
  draw(w) { const q = this.c.send({ t: 'weapon', w }); if (!q.ok) this.c.ui.say(q.why, 1300, true); else { this.aim = false; this.fire = false; this.noise('draw', .5); } return q; }
  swap() { const p = this.p; if (!p.w) { this.draw(p.guns[p.last] ? p.last : 'fists'); return; } for (let i = ORDER.indexOf(p.w) + 1; i < ORDER.length; i++) if (p.guns[ORDER[i]]) { this.draw(ORDER[i]); return; } this.draw(null); }
  roll() { const { ctl, cam, me, send } = this.c, a = ctl.size > .1 ? cam.yaw + Math.atan2(-ctl.x, -ctl.y) : me.dir; send({ t: 'roll', a: wrap(a) }); }
  /** Whoever stands nearest to the line of sight, or, with bare hands, nearest in reach. */
  target(W) {
    const { sim, me, cam } = this.c; let b = null, bq = 1e9; const near = W.melee, max = near ? 4 : W.range, look = v => { const dx = v.x - me.x, dz = v.z - me.z, d = Math.hypot(dx, dz); if (d > max || d < .05) return; const off = Math.abs(wrap(Math.atan2(dx, dz) - cam.yaw)); if (near ? off > 1.9 : off > (this.aim ? .13 : .42) + 1.1 / Math.max(2, d)) return; const q = near ? d + off * .8 : off * 26 + d * .06; if (q < bq && (near || this.clear(v))) { bq = q; b = v; } };
    for (const r of sim.players.values()) if (r !== me && r.online && !r.ko && !r.car && !sim.friend(r.id, me.id) && !(sim.sys.combat.men.get(r.id)?.safe > sim.time)) look(r);
    // no person on the line: an animal (a stand-in whose chest is where the other code expects one)
    if (!b && !near) for (const a of sim.wild?.near(me.x, me.z, max) || []) if (a.mode !== 'dead') look({ x: a.x, y: a.y + SPECIES[a.k].h * .55 - 1.3, z: a.z, animal: a.id }); return b;
  }
  clear(v) { const { sim, me } = this.c, dx = v.x - me.x, dy = v.y + 1.3 - me.y - 1.42, dz = v.z - me.z, d = Math.hypot(dx, dy, dz); return d < 1 || free(sim, me.x, me.y + 1.42, me.z, dx / d, dy / d, dz / d, d) > d - .4; }
  /** Direction from the shoulder to what lies under the cross. */
  sight() {
    const { sim, me, view, cam } = this.c, c = view.camera; c.getWorldDirection(D); const s = Math.max(.5, cam.near * .9), x = c.position.x + D.x * s, y = c.position.y + D.y * s, z = c.position.z + D.z * s, d = Math.max(6, free(sim, x, y, z, D.x, D.y, D.z, 90)); V.set(x + D.x * d, y + D.y * d, z + D.z * d).sub(D.set(me.x, me.y + 1.42, me.z)); return [Math.atan2(V.x, V.z), Math.atan2(V.y, Math.hypot(V.x, V.z))];
  }
  attack(first) {
    if (!this.armed) { this.fire = false; return; } const { sim, me, send, cam, ui, ctl } = this.c, p = this.p, W = WEAPONS[p.w], t = sim.time; if (p.cool > t || p.load || me.roll || me.climb) return; let a, q = 0, v = this.lock; if (W.melee) { v = this.target(W); a = v ? Math.atan2(v.x - me.x, v.z - me.z) : ctl.size > .2 ? cam.yaw + Math.atan2(-ctl.x, -ctl.y) : cam.yaw; } else { if (v) { a = Math.atan2(v.x - me.x, v.z - me.z); q = Math.atan2(v.y + 1.3 - me.y - 1.42, Math.hypot(v.x - me.x, v.z - me.z)); } else [a, q] = this.sight(); if (!p.guns[p.w]?.[0] && !p.guns[p.w]?.[1] && !first) return; }
    // the bow is drawn while Fire is held and lets go when it is lifted (`frame`)
    if (p.w === 'bow' && this.draws === undefined) { if (first && p.guns.bow?.[0]) { this.pull = 0; this.c.bodies.get(me.id)?.play?.('bowDraw'); this.noise('bowDraw', .7); return; } if (!first || p.guns.bow?.[1]) return; }
    const r = send({ t: 'attack', a: wrap(a), p: Math.round(q * 1000) / 1000, id: v?.animal ? undefined : v?.id, d: this.draws }); if (!r.ok && r.why === 'No ammo left' && !this.dry) { this.dry = true; ui.say('No ammo left. Craft more from your bag', 1800, true); this.noise('empty', .6); } if (r.ok && !W.melee) this.face = [a, q];
  }
  // ---- what happened
  /** One call per sound: name, loudness, place (none = at the player). */
  noise(n, v = 1, at = null) { this.c.sound.event(n, v, at); }
  event(e) {
    if (!this.on) return; const { sim, me, ui, view, cam } = this.c, own = e.id === me?.id, b = this.bodies.body(e.id), at = own ? null : e; if (!me) return;
    if (e.type === 'swing') { const w = e.k === 3 ? 'bat' : 'fists'; b?.play(e.k === 3 ? (this.bat ^= 1) ? 'batA' : 'batB' : ['jab', 'cross', 'kick'][e.k], { hit: e.k === 2 ? KICK.hit : WEAPONS[w].hit }); this.noise('swing', e.k === 3 ? .8 : .5, at); }
    if (e.type === 'shot') { const w = KEYS[e.w]; if (b) { b.kick = 1; b.hot = Math.max(b.hot, 2.5); } const g = b?.muzzle?.(V); this.fx.shot(g && b.root.visible ? g : V.set(e.x, e.y - .1, e.z), e, w === 'rifle'); this.noise(LOUD[w] || 'pistol', 1, at && { x: e.x, z: e.z }); if (own) cam.shake = Math.max(cam.shake, w === 'rifle' ? .10 : .16); if (e.h === 1 || e.h === 3) this.noise(e.h === 3 ? 'metal' : 'dirt', .5, { x: e.X, z: e.Z }); }
    if (e.type === 'arrow') { this.fx.arrow(e); this.noise('bowShoot', .9, at && { x: e.x, z: e.z }); }
    if (e.type === 'arrowhit') { this.fx.arrowStop(e); this.noise('arrowHit', .7, { x: e.x, z: e.z }); }
    if (e.type === 'animalhit') { this.fx.thump(e.x, e.y, e.z, 0, .8); this.noise('body', .7, { x: e.x, z: e.z }); if (e.by === me.id) this.hud.hit(e.out); }
    if (e.type === 'reload') { if (b?.gear !== 'bow') b?.play(b?.tool === 'rifle' ? 'rifleLoad' : 'gunLoad', { time: e.t }); this.noise('reload', b?.gear === 'bow' ? 0 : .7, at); } if (e.type === 'roll') { b?.play('roll', { time: ROLL.time + .12 }); this.noise('roll', .6, at); }
    if (e.type === 'hurt') { this.hits.set(e.id, { t: sim.time, k: e.hp / e.max }); b?.play(e.w === 'pistol' || e.w === 'rifle' || Math.random() < .5 ? 'hitChest' : 'hitHead'); if (b && e.out) b.hard = e.w === 'bat' || e.w === null; this.fx.thump(e.x, e.y, e.z, e.a, e.w === 'bat' ? 1.6 : 1); this.noise(e.w === 'pistol' || e.w === 'rifle' ? 'body' : e.w === 'bat' ? 'thud' : 'punch', .9, at); if (e.by === me.id) this.hud.hit(e.out); if (own) { this.hud.hurt(e.n, e.by ? e.a + Math.PI : null); cam.shake = Math.max(cam.shake, .3); this.noise('ouch', .5, { female: PEOPLE[me.look.person]?.sex === 'f' }); this.lastBy = sim.get(e.by)?.name || ''; } }
    if (e.type === 'down') { this.noise('fall', .8, at); if (own) { this.fire = this.aim = false; this.by = this.lastBy; if (ui.sheetName) ui.close(); this.noise('out', .8); } else if (e.by === me.id && sim.get(e.id)) ui.say(`${sim.get(e.id).name} is knocked out`, 1800); }
    if (e.type === 'back' && b) { b.down && b.fall(false); b.play('rise', { time: 1.25 }); if (own) { cam.first = true; cam.yaw = me.dir; ui.say('You are home and protected for a while', 2600); } } if (e.type === 'spared' && e.by === me.id && !(sim.time - (this.sp || -9) < 2)) { this.sp = sim.time; ui.say(`${sim.get(e.id)?.name || 'This player'} is protected for a moment`, 1500); }
  }
  /** Every frame while playing; k blends the last two simulation steps. */
  frame(dt, k) {
    if (!this.on) return; const c = this.c, { sim, me, cam, view, ui, K, S, sound } = c, p = this.p, t = sim.time, H = this.hud, can = this.can, w = can ? p.w : null, W = WEAPONS[w], gun = !!W?.mag, b = c.bodies.get(me.id); if (!can) this.fire = false; if (!gun) this.aim = false; if (w && S.hold) S.hold = false;
    // Who the cross rests on, a gentle pull towards them, and the body turned the same way.
    if (gun) { if ((this.lt = (this.lt || 0) - dt) < 0) { this.lt = .08; this.lock = this.target(W); } } else this.lock = null; const v = this.lock; if (v && (this.aim || this.fire)) { const dx = v.x - cam.pos.x, dz = v.z - cam.pos.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - cam.yaw), q = -Math.atan2(v.y + 1.25 - cam.pos.y, d) - cam.pitch, r = 1 - Math.exp(-dt * (cam.idle < .12 ? 1.4 : this.aim ? 5 : 3)); if (Math.abs(a) < .5) { cam.yaw = wrap(cam.yaw + a * r); cam.pitch = clamp(cam.pitch + q * r, -.42, 1.25); } }
    const hot = gun && (this.aim || this.fire); let f = null; if (gun && this.aim) { f = v ? Math.atan2(v.x - me.x, v.z - me.z) : cam.yaw; } if (this.sent > 0) this.sent -= dt; if ((f === null) !== (this.sentF === null) || f !== null && this.sent <= 0 && Math.abs(wrap(f - this.sentF)) > .015) { c.send({ t: 'aim', f: f === null ? null : Math.round(f * 1000) / 1000 }); this.sent = .1; this.sentF = f; } if (f !== null && me.dir !== undefined) p.face = f;
    if (b) { b.aiming = hot || gun && b.hot > 1.2; const q = v ? Math.atan2(v.y + 1.3 - me.y - 1.42, Math.hypot(v.x - me.x, v.z - me.z)) : -cam.pitch * .96 + .06; b.aimPitch = b.aiming ? clamp(q, -.9, .9) : 0; b.aimYaw = this.aim ? f : null; }
    if (w !== 'bow') this.pull = undefined; else if (this.pull !== undefined) { this.pull += dt; if (!this.fire) { this.draws = Math.max(.15, Math.min(1, this.pull / .7)); this.pull = undefined; this.attack(false); this.draws = undefined; if (b) { b.play?.('bowShoot'); b.kick = .5; } this.noise('draw', .8); } } else if (this.fire && p.guns.bow?.[0] && !p.load && p.cool <= t) this.attack(true);
    if (this.fire && w && w !== 'bow') this.attack(false); const z = this.aim ? 11 : 0; if (Math.abs(z - this.zoom) > .05) { this.zoom += (z - this.zoom) * (1 - Math.exp(-dt * 12)); view.aspect(); } cam.aim = K.on || gun; ui.el.cross.hidden = !(K.on || gun);
    sound.ear?.(cam.pos.x, cam.pos.z, cam.yaw); this.bodies.frame(dt, k); this.fx.frame(dt); H.weapon(w, p.guns[w], !!p.load, can); H.aim.classList.toggle('on', this.aim); H.frame(dt, cam.yaw); H.down(me, t, this.by);
    // Numbers, mission line, cards: a few times a second is enough.
    if ((this.ut = (this.ut || 0) - dt) < 0) { this.ut = .12; H.vitals(p, t); }
    this.signs(); for (const [id, h] of this.hits) if (t - h.t > 3.5) this.hits.delete(id);
  }
  /** Things pinned to places on the screen: health bars, the ring around who is aimed at. */
  signs() {
    const { sim, view, me, S } = this.c, H = this.hud, c = view.camera, on = (x, y, z) => { V.set(x, y, z).project(c); return V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1 ? [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight] : null; };
    const l = []; for (const [id, h] of this.hits) { if (id === me.id) continue; const v = sim.get(id); if (!v || v.ko || h.k <= 0) continue; const q = on(v.x, v.y + 1.95, v.z); if (q) l.push([id, ...q, h.k]); } H.health(l); const v = this.lock, q = v && (this.aim || this.fire || this.pull !== undefined) && on(v.x, v.y + 1.2, v.z); H.lock.hidden = !q; if (q) H.lock.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
  }
  /** A key press; return true when it was used. */
  key(code) {
    if (!this.on || !this.can) return false; const arm = !!this.p.w; if (code === 'KeyX') { this.swap(); return true; } if (code === 'KeyJ' || code === 'KeyE' && arm) { if (!arm) this.swap(); this.fire = true; this.dry = false; this.attack(true); return true; } if (!arm) return false;
    if (code === 'KeyZ') { this.aim = !this.aim; return true; } if (code === 'KeyR') { this.c.send({ t: 'reload' }); return true; } if (code === 'KeyN') { this.roll(); return true; } return false;
  }
}
