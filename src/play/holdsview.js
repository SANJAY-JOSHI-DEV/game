// The ready-made places on screen: the flag's colour, the "Take over" button that is held, the chest and the bed.
// The simulation decides; this file shows and asks.
import { HOLDS, holdOf } from '../core/holds.js';
import { FLAG_REACH, USE, YIELD, LIMIT } from '../core/take.js';
import { ITEMS } from '../core/craft/items.js';
import { h } from '../app/dom.js';

export class HoldsView {
  constructor(ctx, craft) { this.c = ctx; this.craft = craft; this.on = false; this.press = false; this.t = 0; this.paint = 0; this.flags = new Map(); }
  get sys() { return this.c.sim.sys.holds; }
  start() {
    if (this.on) return; this.on = true;
    this.name = h('small'); this.fill = h('i'); this.takeText = h('b');
    this.take = h('button.hgo', { type: 'button' }, this.fill, this.takeText); this.chest = h('button.hbtn', { type: 'button' }, 'Chest'); this.bed = h('button.hbtn', { type: 'button' }, 'Rest');
    this.box = h('div', { id: 'holdBar', hidden: true }, this.name, h('div', {}, this.take, this.chest, this.bed)); this.c.ui.hud.append(this.box);
    const hold = v => e => { e.preventDefault(); this.press = v; if (v) { this.c.sound.start(); this.t = 0; try { this.take.setPointerCapture(e.pointerId); } catch { /* synthetic */ } } };
    this.take.addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.take.addEventListener(n, hold(false));
    this.chest.addEventListener('click', () => { const q = this.send({ t: 'hold_chest', id: this.at.id }); if (q.ok) { this.craft.panel.asked = performance.now(); this.craft.openPanel('chest'); } });
    this.bed.addEventListener('click', () => this.send({ t: 'hold_bed', id: this.at.id }));
  }
  send(o) { const q = this.c.send(o); if (!q.ok && q.why && !(this.warned > performance.now())) { this.warned = performance.now() + 1400; this.c.ui.say(q.why, 1800, true); } return q; }
  event(e) {
    const { sim, me, sound, ui } = this.c; if (!me) return;
    if (e.type === 'hold') { const n = holdOf(e.hold)?.name; if (e.id === me.id) { sound.play('takeover'); ui.say(`${n} is yours now`, 3000); } else if (e.from === me.id) { sound.play('alarm'); ui.say(`${sim.get(e.id)?.name} took your ${n}`, 3800, true); } }
  }
  frame(dt) {
    if (!this.on) return; const { me, sim, view, S } = this.c, H = this.sys;
    if ((this.paint -= dt) <= 0) { this.paint = .5; for (const q of HOLDS) { const o = H.owner(q.id), col = o ? sim.get(o)?.color || 0 : 0, k = `${o}:${col}`; if (this.flags.get(q.id) !== k && view.structures?.setHold) { this.flags.set(q.id, k); view.structures.setHold(q.id, o ? this.c.colorOf?.(o) : null); } } }
    let at = null, d = 1e9; if (me && !me.car && !me.ko && !S.menu) for (const q of HOLDS) { const n = Math.hypot(me.x - q.x, me.z - q.z); if (n < q.r && n < d) { d = n; at = q; } }
    this.at = at; if (this.box.hidden !== !at) this.box.hidden = !at; if (!at) { this.press = false; return; }
    const o = H.owner(at.id), s = H.of(at.id), mine = o === me.id, ours = o && sim.friend(o, me.id), by = (p, r) => Math.hypot(me.x - p[0], me.z - p[1]) <= r, flag = by(at.flag, FLAG_REACH);
    if (this.press && flag && !ours && (this.t -= dt) <= 0) { this.t = .1; const q = this.send({ t: 'hold_take', id: at.id }); if (q.ok) { this.blocked = q.blocked; if (this.c.online) { const now = performance.now(); this.est = now - (this.last || 0) < 450 ? Math.min(1, (this.est || 0) + (now - this.last) / 8000) : 0; this.last = now; } else this.est = q.done ? 1 : q.p; if (q.done) this.press = false; } else this.press = false; }
    const taking = s.by && sim.time - s.last < .45, p = this.press && flag ? this.est || 0 : taking ? s.t / 8 : 0;
    const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    const [item] = YIELD[at.kind], stock = mine ? H.stock(at.id) : 0, who = mine ? 'yours' : o ? `${sim.get(o)?.name}'s` : 'free';
    set(this.name, `${at.name} · ${who}${mine ? ` · ${stock ? `${stock} ${ITEMS[item].name.toLowerCase()} at the flag` : `gives ${ITEMS[item].name.toLowerCase()}`}` : ''}`);
    this.take.hidden = !!ours; set(this.takeText, !flag ? 'Go to the flag' : this.blocked && this.press ? 'A rival is in the way' : p > 0 ? `Taking over ${Math.round(p * 100)}%` : 'Hold: Take over'); this.take.classList.toggle('off', !flag); this.fill.style.width = `${Math.round(p * 100)}%`;
    this.chest.hidden = !(ours && by(at.chest, USE)); this.bed.hidden = !(ours && by(at.bed, USE)); set(this.bed, sim.sys.survive.night() ? 'Sleep' : 'Rest');
  }
  key() { return false; }
}
export { LIMIT };
