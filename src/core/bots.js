// Computer players. They use the same input and commands as people, so every rule applies to them too.
// This file is the body of a bot: it holds its memory, runs one task at a time and lets urgent things break in.
// The parts live in ./bots: needs (what next), build and designs, gather, land, fight, life, social, move.
import { STEP, HOME_R, CONTEST } from './sim.js';
import { hash, common, place } from './world.js';
import { perimeter } from './build.js';
import { personaOf, designOf } from './bots/persona.js';
import { Social } from './bots/social.js';
import { Walker, stop, face } from './bots/move.js';
import { choose } from './bots/needs.js';
import { fight, defend, disarm } from './bots/fight.js';
import { follow, night } from './bots/life.js';
import { nibble } from './bots/survive.js';
import { DESIGNS } from './bots/designs.js';
export const BOT_NAMES = ['Rowan', 'Isla', 'Kestrel', 'Bram', 'Juniper', 'Orin', 'Sable', 'Wren', 'Tamsin', 'Flint', 'Maren', 'Aldo'];
/** How urgent a kind of task is; only something more urgent breaks into it. */
const URGENT = { fight: 9, retreat: 9, defend: 7, follow: 6 };
export class Bot {
  constructor(sim, id, st) {
    this.sim = sim; this.id = id; this.persona = personaOf(id); this.k = { ...this.persona }; this.seed = id * 131; this.n = st?.n || 0; this.skill = .35 + hash(id, 3, 41) * .55; this.rnd0 = hash(id * 131, 2, 2);
    this.design = st?.house?.d || designOf(id); this.house = st?.house && DESIGNS[st.house.d] ? { ...st.house, skip: [...(st.house.skip || [])] } : null; this.walled = !!st?.walled;
    this.goal = null; this.path = null; this.foe = null; this.wait = 1 + hash(id, 1, 7) * 3; this.say = 'Looking around'; this.talk = []; this.mem = new Map(st?.mem || []); this.met = new Map(); this.told = new Map();
    this.cool = new Map(); this.bad = new Map(); this.badSites = new Set(); this.badWalls = new Set(); this.walker = new Walker(this); this.asleep = false; this.stuckFor = 0;
  }
  save() { const h = this.house; return { n: this.n, stage: 0, mem: [...this.mem].map(([k, { hi, ...m }]) => [k, m]), walled: this.walled, ...(h ? { house: { d: h.d, x: h.x, z: h.z, y: h.y, rot: h.rot, done: h.done, skip: h.skip } } : {}) }; }
  rnd() { return hash(this.seed, ++this.n, 77); }
  cmd(t, args) { return this.sim.command(this.r.id, { t, ...args }); }
  set(type, gen, limit, extra = {}) { if (this.goal) this.drop(); const g = this.goal = { type, until: this.sim.time + limit, ...extra }; g.gen = gen(this, g); this.walker.reset(); this.wait = 0; return g; }
  /** Leaves off the current task and puts hands, weapon and feet back to rest. */
  drop() {
    const g = this.goal; this.goal = null; this.walker.reset(); this.asleep = false; const r = this.r; if (!r) return; stop(r); r.want.th = r.want.st = 0; r.miss = 0;
    if (g?.type === 'fight' || g?.type === 'retreat') disarm(this); else if (['raid', 'take', 'hunt'].includes(g?.type)) { if (this.sim.sys.combat.of(r).aim) this.cmd('aim', { f: null }); this.cmd('weapon', { w: null }); } if (r.box) this.cmd('c_close'); if (r.emote === 'sit') this.cmd('emote', { e: null });
  }
  follow(who) { this.set('follow', follow, 150, { who }); }
  // ---- fighting: only against someone who hit them or keeps taking their land, and only for a while
  /** Hurt by somebody. Bots never pick on people who left them alone. */
  hit(r, sim, by) { if (!by || by.bot && this.k.raid < .1 && !this.foe && this.sim.sys.combat.of(r).hp > 60) { if (by) this.wronged(by, 1); return; } this.wronged(by, 1); this.start(r, sim, by, 26); }
  start(r, sim, by, sec) {
    this.r = r; this.sim = sim; this.foe = by.id; const g = this.goal; if (g?.type === 'fight' && g.who === by.id) g.until = sim.time + sec; else if (g?.type !== 'retreat') this.set('fight', fight, sec, { who: by.id }); this.wait = 0;
  }
  /** A friend asks for help. */
  assist(r, sim, foe, friend) { if (this.foe || r.ko || this.about(foe.id).peace || this.sim.sys.combat.of(r).hp < 60) return; this.about(friend.id).trust++; this.mention('coming', 30, { friend: friend.name }); this.start(r, sim, foe, 25); }
  /** Where the own furnace stands, if there is one. */
  furnaceAt() {
    const h = this.house; if (!h?.done) return null; const D = DESIGNS[h.d](), [u, v, up] = D.furnace; const a = u - (D.w >> 1), b = v - (D.d >> 1), [p, q] = [[a, b], [b, -a], [-a, -b], [-b, a]][h.rot], at = [h.x + p, h.y + up, h.z + q], k = this.sim.blocks.get(...at); return k && k.t.startsWith('furnace') ? at : null;
  }
  interrupt(r, sim) {
    const al = r.alarm, g = this.goal, pri = URGENT[g?.type] || 0;
    if (al && sim.time - al.t < 14 && pri < 7 && Math.hypot(al.x - r.x, al.z - r.z) < 260) { this.set('defend', defend, 45); }
    else if (g?.type === 'sleep' && al && sim.time - al.t < 3) this.drop();
    // nightfall: whatever can wait is left for the morning
    else if (g && !pri && !['sleep', 'forage', 'rest'].includes(g.type) && sim.time > (this.dusk || 0) && night(sim)) { this.dusk = sim.time + 500; this.drop(); }
    else if (r.car && g?.type !== 'drive') { r.want.th = 0; this.cmd('exit'); }
  }
  step(r, sim) {
    this.r = r; this.sim = sim; this.now = sim.time; if (!this.asleep) this.chatter(r, sim); this.interrupt(r, sim); if (this.goal?.type !== 'fight') nibble(this);
    if (!this.goal) this.walker.door = null;
    if (this.wait > 0) { this.wait -= STEP; stop(r); return; } const urgent = this.goal && URGENT[this.goal.type] >= 7;
    if (r.busy > 0 && !urgent) return;
    if (!this.goal) { if (sim.botThink === sim.tick) { stop(r); return; } sim.botThink = sim.tick; const t = choose(this); this.set(t.type, t.run, t.limit); }
    if (this.look && this.look.until > sim.time && !urgent && !r.car && !this.asleep) { const p = sim.get(this.look.id); if (p && (this.goal.type !== 'follow' || Math.hypot(p.x - r.x, p.z - r.z) < 4.5) && Math.hypot(p.x - r.x, p.z - r.z) < 12) { stop(r); face(r, p.x, p.z); return; } }
    const g = this.goal; if (sim.time > g.until) { this.drop(); return; }
    const q = g.gen.next(); if (q.done && this.goal === g) { this.goal = null; this.walker.reset(); stop(r); if (g.type === 'house' && !this.house?.done) this.cool.set('house', sim.time + 25); if (this.rnd() < .3) this.wait = .5 + this.rnd() * 1.5; }
  }
}
Object.assign(Bot.prototype, Social);
export { HOME_R, CONTEST, common, place, perimeter };
