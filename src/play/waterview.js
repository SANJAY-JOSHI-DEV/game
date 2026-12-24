// Water on screen: rings, splashes and drops of whoever is in it, the breath bar, bubbles and the eye below the surface. The simulation decides.
import { h } from '../app/dom.js';
import { SWIM, level } from '../core/water.js';
import { U } from '../render/shared.js';
const rnd = () => Math.random() - .5;
export class WaterView {
  constructor(ctx) { this.c = ctx; this.on = false; this.t = 0; this.last = new Map(); this.col = new ctx.THREE.Vector3(); }
  start() { if (this.on) return; this.on = true; this.fill = h('u'); this.bar = h('div', { id: 'breath', role: 'meter', 'aria-label': 'Breath', hidden: true }, h('span', {}, 'Breath'), h('i', {}, this.fill)); this.c.ui.hud.append(this.bar); }
  /** Drops thrown up at a place on the surface. */
  drops(x, y, z, n, up, wide, size = .07) { const { view, set } = this.c, c = this.col.copy(U.uAmbSky.value).multiplyScalar(.75).addScaledVector(U.uSunCol.value, .07); n *= Math.min(1.3, set.get('parts')); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = wide * (.3 + Math.random() * .7); view.fx.emit(x + Math.sin(a) * w * .12, y + .03, z + Math.cos(a) * w * .12, Math.sin(a) * w, up * (.45 + Math.random() * .7), Math.cos(a) * w, 9, c, 1, .5, .35 + up * .16 + Math.random() * .3, size * (.5 + Math.random())); } }
  event(e) {
    const { view, me, cam, ui } = this.c, near = o => Math.hypot(o.x - view.camera.position.x, o.z - view.camera.position.z);
    if (e.type === 'splash' && near(e) < 75) { const f = e.f, W = view.water, y = e.y; W.ring(e.x, e.z, .25 + f * .8, e.c ? .9 : .15); if (f > .3 && !e.step) { W.ring(e.x, e.z, f * .8, .02); this.drops(e.x, y, e.z, 10 + 34 * f, 1.4 + 3.6 * f, 1 + 2.2 * f, .09); } else if (e.c) this.drops(e.x, y, e.z, 6 + 22 * f, 1.2 + 2.6 * f, 2.4, .08); else this.drops(e.x, y, e.z, 2 + 12 * f, .8 + f, .9, .045); if (me && e.id === me.id && !e.c && f > .45 && !e.step) cam.vdip += f * 3; }
    if (e.type === 'gasp' && e.id === me?.id) ui.say('Out of air. Get to the surface', 1500, true); if (e.type === 'stall' && e.id === me?.id) ui.say('The engine is flooded. Get out and swim', 3200, true);
  }
  /** Rings of moving things, laps round standing ones: people, cars, animals and rocks near the eye. */
  frame(dt) {
    if (!this.on) return; const { view, sim, me } = this.c, cam = view.camera.position, W = view.water, R = 45; if ((this.t -= dt) <= 0) {
      this.t = .09; const still = [], now = new Set(), go = (id, x, z, y, r, gap, s) => { const L = level(x, z, sim.g.raw(x, z)); if (L === null || y > L - .03) return; const deep = Math.min(1, (L - y) * 1.6); still.push([x, z, r, .55 * deep * s]); now.add(id); const o = this.last.get(id); if (!o) { this.last.set(id, [x, z]); return; } const d = Math.hypot(x - o[0], z - o[1]); if (d > 6) { o[0] = x; o[1] = z; } else if (d > gap) { o[0] = x; o[1] = z; W.ring(x, z, s * deep * .6, r); } };
      for (const r of sim.players.values()) if (r.online && !r.car && Math.abs(r.x - cam.x) < R && Math.abs(r.z - cam.z) < R && !(r.swim && (level(r.x, r.z, sim.g.raw(r.x, r.z)) ?? 0) - r.y > SWIM.head + .2)) go(r.id, r.x, r.z, r.y, r.swim ? .32 : .22, .75, .8);
      for (const c of sim.cars.values()) if (Math.abs(c.x - cam.x) < R && Math.abs(c.z - cam.z) < R && !(c.sink > .7)) for (const u of [1.1, -1.1]) go(c.id + u, c.x + Math.sin(c.dir) * u, c.z + Math.cos(c.dir) * u, c.y, 1, 1.3, 1);
      if (sim.wild) for (const a of sim.wild.near(cam.x, cam.z, 40)) go('w' + a.id, a.x, a.z, sim.g.raw(a.x, a.z), .3, .8, .6);
      if (W.near(cam) < 25) for (const o of sim.near(cam.x, cam.z, 26)) { const y = sim.g.raw(o.x, o.z); if (y < 0 && (o.kind[0] !== 'r' || y + (o.scale || 1) * .8 > 0)) still.push([o.x, o.z, o.r, .55]); }
      W.still = still; for (const id of this.last.keys()) if (!now.has(id)) this.last.delete(id);
    }
    const b = me.breath ?? SWIM.breath, show = !!me.swim && b < SWIM.breath - .3; if (this.bar.hidden !== !show) this.bar.hidden = !show; if (show) { this.fill.style.transform = `scaleX(${(b / SWIM.breath).toFixed(3)})`; this.bar.classList.toggle('bad', b < 6); }
    if (me.swim && me.sub > SWIM.head + .1 && (this.air = (this.air || 0) - dt) < 0) { this.air = .5 + Math.random() * 1.1; for (let i = 0; i < 4; i++) view.fx.emit(me.x + Math.sin(me.dir) * .6 + rnd() * .15, me.y + 1.35, me.z + Math.cos(me.dir) * .6 + rnd() * .15, rnd() * .2, .7 + Math.random() * .4, rnd() * .2, -.4, this.col.set(.5, .8, .8).multiplyScalar(.4 + U.uAmbSky.value.y), 1, .5, 1.1, .035 + Math.random() * .03); }
  }
  key() { return false; }
}
