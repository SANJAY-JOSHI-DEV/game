// Owns one world instance: who is in it, which session may control which character, bots, saving. The page uses it in-process;
// the online server (stage 3) puts a socket in front of the same join/message/leave calls.
import { Sim } from './sim.js';
import { Bot, BOT_NAMES } from './bots.js';
const BOT_LOOKS = [12, 2, 14, 9, 17, 1, 13, 7, 11, 4, 18, 10];
export class Host {
  constructor({ save, bots = 7, capacity = 32, cars = false, token = () => globalThis.crypto.randomUUID() } = {}) {
    this.sim = new Sim(save?.world, { cars }); this.capacity = capacity; this.makeToken = token; this.tokens = new Map(save?.tokens || []); this.sessions = new Map(); for (const r of this.sim.list) if (r.botState) this.wake(r); this.setBots(bots);
  }
  wake(r) { r.bot = new Bot(this.sim, r.id, r.botState); r.botState = null; r.online = true; }
  get humans() { return this.sim.list.filter(r => !r.bot && !r.botState); }
  setBots(n) { // extra bots go to sleep with their land intact, missing ones are created on free starter land
    const all = this.sim.list.filter(r => r.bot || r.botState); all.forEach((r, i) => { if (i < n && !r.bot) this.wake(r); if (i >= n && r.bot) { r.botState = r.bot.save(); r.bot = null; } this.sim.setOnline(r.id, i < n); });
    for (let i = all.length; i < n; i++) { const s = this.sim.starters(1, { x: Math.cos(i * 2.2) * (90 + i * 42), z: Math.sin(i * 2.2) * (90 + i * 42) })[0]; if (!s) break; const r = this.sim.add({ name: BOT_NAMES[i % BOT_NAMES.length], color: (i + 1) % 8 + 1, look: { person: BOT_LOOKS[i % BOT_LOOKS.length] }, x: s.x, z: s.z, dir: i, id: this.sim.nextId }); r.bot = new Bot(this.sim, r.id); }
  }
  /** A valid token returns the same character with its land; anyone else gets a new one on free land. */
  join(session, { token, name, color, look, spot } = {}) {
    if (this.sessions.has(session)) return { ok: false, why: 'Already joined' }; let id = typeof token === 'string' ? this.tokens.get(token) : undefined, r = id && this.sim.get(id);
    if (r && [...this.sessions.values()].includes(id)) return { ok: false, why: 'This player is already connected' };
    if (!r) { if (this.humans.filter(p => p.online).length >= this.capacity) return { ok: false, why: 'This world is full' }; const near = spot && Number.isFinite(spot.x) && Number.isFinite(spot.z) ? spot : { x: 0, z: 0 }, s = this.sim.spot(near.x, near.z) ? near : this.sim.starters(1, near)[0]; if (!s) return { ok: false, why: 'No free land left' }; r = this.sim.add({ name, color, look, x: s.x, z: s.z, dir: 0 }); token = this.makeToken(); this.tokens.set(token, r.id); }
    else { this.sim.setOnline(r.id, true); if (look || name || color) this.sim.cmdLook(r, { look: look || r.look, name, color }); } this.sessions.set(session, r.id); return { ok: true, id: r.id, token };
  }
  /** Messages only ever reach the character that belongs to the session. */
  message(session, m) { const id = this.sessions.get(session); if (!id || !m) return { ok: false, why: 'Join first' }; if (m.t === 'input') { this.sim.input(id, m); return { ok: true }; } return this.sim.command(id, m); }
  leave(session) { const id = this.sessions.get(session); if (id) { this.sim.setOnline(id, false); this.sessions.delete(session); } }
  /** Bots never share a human's colour: any that do move to the least used free one. */
  recolour(id, color) {
    const used = c => this.sim.list.filter(r => r.color === c).length, taken = new Set(this.humans.filter(r => r.id !== id).map(r => r.color)); taken.add(color);
    for (const r of this.sim.list) if (r.id !== id && (r.bot || r.botState) && taken.has(r.color)) { const free = [1, 2, 3, 4, 5, 6, 7, 8].filter(c => !taken.has(c)).sort((a, b) => used(a) - used(b))[0]; if (free) this.sim.cmdLook(r, { look: r.look, color: free }); }
  }
  step() { this.sim.step(); }
  /** State a remote client needs about characters within `radius` (interest management). */
  snapshot(session, radius = 260) { const me = this.sim.get(this.sessions.get(session)); if (!me) return null; return { time: this.sim.time, you: me.id, inv: me.inv, players: this.sim.list.filter(r => r.online && Math.hypot(r.x - me.x, r.z - me.z) < radius).map(r => ({ id: r.id, name: r.name, bot: !!r.bot, color: r.color, look: r.look, x: r.x, z: r.z, dir: r.dir, speed: r.speed, tool: r.tool, busy: r.busy })) }; }
  save() { return { world: this.sim.save(), tokens: [...this.tokens] }; }
}
