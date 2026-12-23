// Talking: what a bot remembers about people, how it answers, and when it says something on its own.
import { STEP } from '../sim.js';
import { intent, isHindi, line, findPlace, taskWord, areaText, TALKS } from '../chat.js';
export const hour = sim => ((sim.time / 120) + 8.4) % 24;
/** A real player is close enough to hear. */
export const audience = (sim, r, R = 30) => { for (const p of sim.players.values()) if (!p.bot && p.online && Math.hypot(p.x - r.x, p.z - r.z) < R) return p; return null; };
/** A person in their first ten minutes: left in peace unless they start something. */
export const isNew = (b, p) => !p.bot && b.sim.time - (b.about(p.id).first ?? b.sim.time) < 600;
export const Social = {
  // ---- people: trust goes up with kind words and down with raids; peace is kept until the other side breaks it
  about(id) { let m = this.mem.get(id); if (!m) this.mem.set(id, m = { trust: 0, peace: false, given: -999 }); return m; },
  wronged(r, n) { const m = this.about(r.id); m.trust = Math.max(-9, m.trust - n); if (m.peace) m.peace = false; if (!(this.cross > this.now)) { this.cross = this.now + 20; this.speak(n > 1 ? 'taken' : 'hitWall', r); } },
  speak(key, to, v = {}, hi = false, wait = .7) { this.talk.push({ t: wait + this.rnd() * .9, key, v, hi, to: to?.id }); },
  /** Said only when a real player can hear it, in their language, and not over and over. */
  mention(key, gap = 45, v = {}, to = null, R = 30) { const p = to && !to.bot ? to : audience(this.sim, this.r, R); if (!p || this.talk.length > 1 || (this.told.get(key) ?? -999) > this.sim.time - gap) return false; this.told.set(key, this.sim.time); this.speak(key, p, v, !!this.about(p.id).hi, .2); return true; },
  /** Someone spoke within earshot. Only the bot closest to the speaker answers. */
  hear(sim, r, from, text, rank) { const q = from.asked?.t === sim.tick ? from.asked : from.asked = { t: sim.tick, d: 1e9 }; if (rank >= q.d) return; if (q.bot) q.bot.asks = null; q.d = rank; q.bot = this; this.asks = { from: from.id, text }; },
  answer(r, sim, { from, text }) {
    const p = sim.get(from), what = intent(text), hi = isHindi(text), m = this.about(from); if (!p) return; const near = Math.hypot(p.x - r.x, p.z - r.z) < 7, say = (k, v) => this.speak(k, p, v, hi, .5 + Math.min(1.4, text.length * .02)); this.look = { id: from, until: sim.time + 5 }; m.hi = hi;
    if (what === 'follow') { if (r.alarm && sim.time - r.alarm.t < 14 || m.trust < -2) { say(m.trust < -2 ? 'giveMad' : 'followNo'); return; } this.follow(from); say('followYes'); return; } if (what === 'stopFollow') { if (this.goal?.type === 'follow') this.goal = null; say('stopYes'); return; }
    if (what === 'peace') { if (m.peace) { say('peaceOld'); return; } const yes = m.trust >= 0 && this.k.raid < .5 || m.trust >= 2; if (yes) m.peace = true; say(yes ? 'peaceYes' : 'peaceNo'); if (yes) r.emote = 'wave'; return; } if (what === 'leave') { const yes = m.peace || m.trust >= 0 && this.k.raid < .5; if (yes) m.peace = true; if (this.goal?.type === 'raid') this.goal = null; say(yes ? 'leaveYes' : 'leaveNo'); return; }
    if (what === 'wood' || what === 'stone') { const v = { thing: what, thingHi: what === 'wood' ? 'लकड़ी' : 'पत्थर' }; if (m.trust < 0) say('giveMad'); else if (sim.time - m.given < 180) say('giveSoon'); else if (!near) say('giveFar'); else if (r.inv[what] < 12) say('giveNo', v); else { const n = Math.min(20, r.inv[what] >> 1, 400 - p.inv[what]); r.inv[what] -= n; p.inv[what] += n; m.given = sim.time; say('giveYes', { ...v, n }); sim.emit({ type: 'gift', id: from, by: r.id, what, n }); } return; }
    if (what === 'where') { const w = findPlace(text, r.x, r.z, [{ id: 'falls', name: 'Waterfall', x: -546, z: 306 }, { id: 'home', name: 'My home', x: r.home.x, z: r.home.z }]); if (w) say('where', w); else say('help'); return; } if (what === 'rude') m.trust = Math.max(-9, m.trust - 1); if (what === 'war') { m.trust--; m.peace = false; } if (['hello', 'thanks', 'how'].includes(what) && m.trust < 4 && !(this.nice > sim.time)) { m.trust++; this.nice = sim.time + 30; } if (what === 'hello' || what === 'bye') r.emote = 'wave'; say(what);
  },
  /** Fills in what a line may mention and says it. */
  utter(r, sim, s) { const p = sim.get(s.to), h = hour(sim), A = sim.land.areaOf(r.id), B = p ? sim.land.areaOf(p.id) : 0, t = taskWord(this.say, s.hi); const text = s.text || line(s.key, { you: p?.name || '', me: r.name, homeD: Math.round(Math.hypot(r.home.x - r.x, r.home.z - r.z)), task: t, task2: t, area: areaText(A), yours: areaText(B), cmp: s.hi ? (B > A ? 'तुम आगे हो।' : 'मैं आगे!') : B > A ? 'You are ahead of me.' : 'You are catching up.', hour: s.hi ? String(Math.floor(h) % 12 || 12) : `${Math.floor(h) % 12 || 12} ${h < 12 ? 'am' : 'pm'}`, ...s.v }, s.hi, this.rnd()); r.said = 0; sim.command(r.id, { t: 'say', text }); },
  chatter(r, sim) {
    if (this.asks) { const a = this.asks; this.asks = null; if (sim.get(a.from)) this.answer(r, sim, a); } if (this.talk.length && (this.talk[0].t -= STEP) <= 0) this.utter(r, sim, this.talk.shift()); if ((sim.tick + r.id * 7) % 30) return;
    for (const p of sim.players.values()) {
      if (p === r || !p.online) continue; if (!p.bot) this.about(p.id).first ??= sim.time; const d = Math.hypot(p.x - r.x, p.z - r.z); if (d > 7) continue; const last = this.met.get(p.id) ?? -999;
      if (!p.bot) { if (sim.time - last > 260) { this.met.set(p.id, sim.time); if (this.about(p.id).trust > -3 && this.rnd() < .5 + this.k.social / 2) { this.speak('meet', p, {}, !!this.about(p.id).hi); this.look = { id: p.id, until: sim.time + 3 }; r.emote = 'wave'; } } }
      else if (r.id < p.id && sim.time - last > 150 && !this.talk.length && !p.bot.talk.length && audience(sim, r, 45)) { this.met.set(p.id, sim.time); const T = TALKS[Math.floor(this.rnd() * TALKS.length)], F = { a: r.name, b: p.name, areaA: areaText(sim.land.areaOf(r.id)), areaB: areaText(sim.land.areaOf(p.id)) }; let at = [0, 0]; T.forEach((l, i) => { const w = i & 1 ? p : r, o = i & 1 ? r : p, t = .4 + i * 2.6; w.bot.talk.push({ t: t - at[i & 1], text: l.replace(/\{(\w+)\}/g, (_, k) => F[k]), to: o.id }); at[i & 1] = t; w.bot.look = { id: o.id, until: sim.time + T.length * 2.6 }; }); }
    }
  },
};
