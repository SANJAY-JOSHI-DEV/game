// Game systems that plug into the simulation. Each has orders, step(), net(r)/take(d, me), save()/restore(s).
import { Combat } from './combat.js';
import { Craft } from './craft.js';
import { Survive } from './survive.js';
import { Take } from './take.js';
export class Systems {
  constructor(sim) { this.combat = new Combat(sim); this.craft = new Craft(sim); this.survive = new Survive(sim); this.holds = new Take(sim); this.all = Object.entries({ combat: this.combat, craft: this.craft, survive: this.survive, holds: this.holds }); }
  set remote(v) { for (const [, s] of this.all) s.remote = v; }
  order(r, c) { for (const [, s] of this.all) if (Object.hasOwn(s.orders, c.t)) return s.orders[c.t](r, c); return null; }
  step() { for (const [, s] of this.all) s.step(); }
  net(r) { const o = {}; for (const [k, s] of this.all) { const d = s.net(r); if (d !== null) o[k] = d; } return Object.keys(o).length ? o : undefined; }
  take(o, me) { for (const [k, s] of this.all) if (o && o[k] !== undefined) s.take(o[k], me); }
  save() { const o = {}; for (const [k, s] of this.all) o[k] = s.save(); return o; }
  share() { const o = {}; for (const [k, s] of this.all) o[k] = s.share(); return o; }
  restore(o) { if (o?.city && !o.combat) o = { ...o, combat: o.city }; /* saves of 0.7 */ for (const [k, s] of this.all) if (o?.[k]) s.restore(o[k]); }
}
