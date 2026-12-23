// Living off the land on screen: the food bar beside health, Eat and Pick, lying in bed and the new morning,
// and what the drawn body needs to know (backpack, what is carried on the back, asleep). The simulation decides.
import { FOOD, ITEMS } from '../core/craft/items.js';
import { FULL, WEAK, FED } from '../core/survive.js';
import { h } from '../app/dom.js';
import { ready, icon as art, BAR_ART } from './craft/icons.js';

export class SurvivalView {
  constructor(ctx, craft) { this.c = ctx; this.craft = craft; this.on = false; this.press = false; this.t = 0; }
  start() {
    if (this.on) return; this.on = true; const hud = this.c.ui.hud;
    ready().then(() => { for (const b of this.c.ui.el.bar.children) { const src = BAR_ART[b.dataset.t] && art(BAR_ART[b.dataset.t]); if (src) b.querySelector('svg')?.replaceWith(h('img', { src, alt: '', draggable: false })); } });
    this.bar = h('u'); this.num = h('b'); this.food = h('span.food', { role: 'meter', 'aria-label': 'Food' }, h('i', {}, this.bar), this.num); hud.querySelector('#vital')?.append(this.food);
    this.fill = h('i'); this.eatText = h('b', {}, 'Eat'); this.eat = h('button.hgo', { type: 'button', hidden: true }, this.fill, this.eatText); this.pick = h('button.hbtn', { type: 'button', hidden: true }, 'Pick');
    this.live = h('div', { id: 'liveBar' }, this.eat, this.pick); hud.append(this.live);
    this.up = h('button.hbtn', { type: 'button' }, 'Get up'); this.sleep = h('div', { id: 'asleep', hidden: true, role: 'status' }, h('b', {}, 'Sleeping'), h('small', {}, 'Morning comes when everyone here is asleep'), this.up); this.dawn = h('div', { id: 'dawn' }); document.body.append(this.sleep, this.dawn);
    const hold = v => e => { e.preventDefault(); this.press = v; if (v) { this.c.sound.start(); this.t = 0; try { this.eat.setPointerCapture(e.pointerId); } catch { /* synthetic */ } } };
    this.eat.addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.eat.addEventListener(n, hold(false));
    this.pick.addEventListener('click', () => this.send({ t: 'forage' })); this.up.addEventListener('click', () => this.send({ t: 'wake' }));
  }
  send(o) { const q = this.c.send(o); if (!q.ok && q.why && q.why !== 'Busy' && !(this.warned > performance.now())) { this.warned = performance.now() + 1400; this.c.ui.say(q.why, 1800, true); } return q; }
  body() { return this.c.bodies.get(this.c.me.id); }
  event(e) {
    const { me, ui, sound } = this.c; if (!me || !this.on) return;
    if (e.type === 'ate' && e.id === me.id) { sound.play('eat', .9); ui.got(`Ate ${ITEMS[e.k]?.name.toLowerCase() || 'food'}`); }
    if (e.type === 'foraged' && e.id === me.id) { this.body()?.play?.('pickup'); sound.play('pickup', .8); }
    if (e.type === 'bedset' && e.id === me.id) sound.play('bed', .8), ui.say('This is your bed now. You wake up here. Sleep in it at night', 3200);
    if (e.type === 'morning') { this.dawn.classList.remove('go'); void this.dawn.offsetWidth; this.dawn.classList.add('go'); ui.say('Good morning', 2400); }
  }
  frame(dt) {
    if (!this.on) return; const { me, sim, bodies, S } = this.c; if (!me) return;
    for (const [id, b] of bodies) { const r = sim.get(id); if (!r) continue; b.pack = r.pack !== false; b.back = r.back || null; b.lie = !!r.sleep; }
    if (this.sleep.hidden !== !me.sleep) this.sleep.hidden = !me.sleep;
    const food = me.food ?? FULL, k = `${Math.ceil(food)}`; if (k !== this.was) { this.was = k; this.num.textContent = k; this.bar.style.transform = `scaleX(${food / FULL})`; this.food.className = 'food' + (food <= WEAK ? ' bad' : food < FED ? ' mid' : ''); }
    const bag = this.craft.craft().bagOf(me), held = this.craft.on ? this.craft.held() : null, has = held && FOOD[held] ? held : bag.s.find(v => v && FOOD[v[0]])?.[0];
    const free = !me.car && !me.ko && !me.sleep && !S.menu, show = free && !bag.creative && !!has && food < FULL - .5 && !(this.craft.on && FOOD[held]), beast = free && !!sim.sys.survive.carcass(me), ripe = beast || free && !!sim.sys.survive.ripeNear(me); if (ripe) { const t = beast ? 'Take' : 'Pick'; if (this.pick.textContent !== t) this.pick.textContent = t; }
    if (this.eat.hidden !== !show) this.eat.hidden = !show; if (this.pick.hidden !== !ripe) this.pick.hidden = !ripe;
    let p = 0;
    if (this.press && show && (this.t -= dt) <= 0) { this.t = .1; const i = this.craft.on && held && FOOD[held] ? this.craft.sel : -1, q = this.send({ t: 'c_eat', i }); if (!q.ok) this.press = false; else { const now = performance.now(); if (now - (this.last || 0) > 450) { this.since = now; this.body()?.play?.('eat'); } this.last = now; if (q.done) { this.since = now; this.press = food + 2 < FULL && this.press; } } }
    if (this.press && this.since) p = Math.min(1, (performance.now() - this.since) / 1200); this.fill.style.width = `${Math.round(p * 100)}%`;
  }
  key(code) { if (code === 'KeyT' && this.c.me?.sleep) { this.send({ t: 'wake' }); return true; } return false; }
}
