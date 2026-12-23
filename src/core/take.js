// Taking over the ready-made places (holds.js): stand at the flag and keep holding "Take over". The place gives its
// owner the land around it, its bed, its chest and a little income; anyone can take it away again at the flag.
import { HOLDS, holdOf, holdAt } from './holds.js';
import { add } from './craft/bag.js';

export const TAKE = 8, FLAG_REACH = 3.2, GUARD = 12, LIMIT = 4, VISIT = 4.5, USE = 2.8;
/** kind of place -> [item, seconds for one, how many can wait]. */
export const YIELD = { cabin: ['mushroom', 90, 12], farm: ['meat_raw', 90, 12], lodge: ['log', 45, 32], tower: ['stick', 45, 24], mill: ['berries', 40, 24], mine: ['raw_iron', 120, 10], hut: ['hide', 150, 8], keep: ['cobble', 30, 48], cliff: ['coal', 90, 16], bridgehouse: ['planks', 45, 32], stilts: ['meat_raw', 90, 12], ranger: ['string', 90, 16], greenhouse: ['berries', 40, 24], shelter: ['coal', 90, 16] };
const yes = x => ({ ok: true, ...x }), no = why => ({ ok: false, why }), fl = Math.floor;
const known = id => typeof id === 'string' && holdOf(id);

export class Take {
  constructor(sim) { this.sim = sim; this.remote = false; this.map = new Map(); this.sent = new Map(); }
  orders = {
    hold_take: (r, c) => this.take_(r, c.id), hold_chest: (r, c) => this.chest(r, c.id), hold_bed: (r, c) => this.bed(r, c.id),
  };
  of(id) { let s = this.map.get(id); if (!s) this.map.set(id, s = { o: 0, since: 0, by: 0, t: 0, last: -9 }); return s; }
  owner(id) { return this.map.get(id)?.o || 0; }
  /** The places of one person. */
  mine(pid) { return HOLDS.filter(h => this.owner(h.id) === pid); }
  stock(id) { const s = this.map.get(id), h = holdOf(id); if (!s?.o) return 0; if (this.remote) return s.stock || 0; const [, per, cap] = YIELD[h.kind]; return Math.min(cap, fl((this.sim.time - s.since) / per)); }
  near(r, p, d) { return Math.hypot(r.x - p[0], r.z - p[1]) <= d && Math.abs(r.y - this.sim.g.at(p[0], p[1], r.y + 1)) < 3; }
  /** Someone who stops the take-over right now: a rival at the flag, or the owner's side anywhere round it. */
  contested(r, h, owner) {
    for (const p of this.sim.players.values()) {
      if (p === r || !p.online || p.ko || p.sleep || this.sim.friend(r.id, p.id)) continue; const d = Math.hypot(p.x - h.flag[0], p.z - h.flag[1]);
      if (d < FLAG_REACH + .5 || owner && this.sim.friend(owner, p.id) && d < GUARD) return p;
    } return null;
  }
  take_(r, id) {
    const S = this.sim, h = known(id); if (!h) return no('No such place'); if (r.car) return no('Get out of the car first'); if (!this.near(r, h.flag, FLAG_REACH)) return no('Stand at the flag');
    const s = this.of(h.id), owner = s.o; if (owner === r.id) return no('This place is yours'); if (owner && S.friend(owner, r.id)) return no('It belongs to a friend');
    if (this.mine(r.id).length >= LIMIT) return no(`You can hold ${LIMIT} places at most`); if (owner && S.shielded(owner)) return no(`${S.get(owner).name} is away, so this is protected`);
    const now = S.time, fresh = now - s.last < .45; if (s.by !== r.id && fresh && s.by) return no('Someone else is taking it');
    if (s.by !== r.id || !fresh) { s.by = r.id; s.t = 0; s.last = now; if (owner) S.alarm(owner, r, 'hold', h.flag[0], h.flag[1]); }
    const dt = Math.min(.3, now - s.last); s.last = now; if (this.contested(r, h, owner)) return yes({ p: s.t / TAKE, blocked: true });
    s.t += dt; if (owner && dt > 0) S.alarm(owner, r, 'hold', h.flag[0], h.flag[1]); if (s.t < TAKE - 1e-6) return yes({ p: s.t / TAKE });
    this.give(h, r); return yes({ done: true });
  }
  give(h, r) {
    const S = this.sim, s = this.of(h.id), prev = s.o; Object.assign(s, { o: r.id, since: S.time, by: 0, t: 0 });
    const cells = S.land.disc(r.id, h.x, h.z, h.r, (x, z, o) => (!o || o === prev) && S.claimable(x, z) && !(o && S.guard1(x, z, o)));
    if (prev) { const p = S.get(prev); if (p?.holdBed === h.id) { p.bed = null; p.holdBed = null; if (p.sleep) S.sys.survive.wake(p); } p?.bot?.wronged?.(r, 3); r.score.takeover++; }
    if (cells.length) S.emit({ type: 'claim', id: r.id, cells, x: h.x, z: h.z, from: prev || undefined }); S.emit({ type: 'hold', id: r.id, hold: h.id, from: prev, x: h.flag[0], z: h.flag[1] });
  }
  chest(r, id) {
    const h = known(id); if (!h) return no('No such place'); if (r.car) return no('Get out of the car first'); const o = this.owner(h.id); if (!o || !this.sim.friend(o, r.id)) return no('Take the place over first'); if (!this.near(r, h.chest, USE)) return no('Stand by the chest');
    const C = this.sim.sys.craft; C.box(`hold:${h.id}`, 'chest'); r.box = `hold:${h.id}`; C.touched(r); return yes();
  }
  /** Is this person still allowed to use the chest they have open? */
  holds(r, key) { const h = holdOf(key.slice(5)), o = h && this.owner(h.id); return !!o && this.sim.friend(o, r.id) && this.near(r, h.chest, USE + 1); }
  bed(r, id) {
    const h = known(id); if (!h) return no('No such place'); if (r.car) return no('Get out of the car first'); const o = this.owner(h.id); if (!o || !this.sim.friend(o, r.id)) return no('Take the place over first'); if (!this.near(r, h.bed, USE)) return no('Stand by the bed');
    return this.sim.sys.survive.restAt(r, h);
  }
  step() {
    const S = this.sim; if (this.remote || S.tick % 15) return;
    for (const h of HOLDS) {
      const s = this.map.get(h.id); if (!s?.o) continue; if (!S.get(s.o)) { s.o = 0; continue; }
      const p = S.get(s.o), n = this.stock(h.id); if (!n || !p.online || p.ko || p.car || !this.near(p, h.flag, VISIT)) continue;
      const [item, per] = YIELD[h.kind], C = S.sys.craft, b = C.bagOf(p), got = b.creative ? 0 : n - add(b.s, item, n); if (!got) continue; C.touched(p); s.since = got === n && n >= YIELD[h.kind][2] ? S.time : s.since + got * per; S.emit({ type: 'c_got', id: p.id, k: item, n: got });
    }
  }
  net(r) {
    const t = this.sim.time; let q = this.sent.get(r.id); if (!q || t < q.t) this.sent.set(r.id, q = { last: '', t: -9 });
    const l = []; for (const [id, s] of this.map) { const taking = s.by && t - s.last < .45; if (s.o || taking) l.push([id, s.o, this.stock(id), taking ? s.by : 0, taking ? Math.round(s.t / TAKE * 50) / 50 : 0]); }
    const a = JSON.stringify(l); if (t - q.t < 4 && a === q.last) return null; q.t = t; q.last = a; return l;
  }
  take(l) { this.map.clear(); for (const [id, o, stock, by, p] of l) Object.assign(this.of(id), { o, stock, by, t: p * TAKE, last: by ? this.sim.time : -9 }); }
  share() { return [...this.map].filter(([, s]) => s.o).map(([id, s]) => [id, s.o, this.stock(id), 0, 0]); }
  save() { return [...this.map].filter(([, s]) => s.o).map(([id, s]) => [id, s.o, Math.round(this.sim.time - s.since)]); }
  restore(l) { this.map.clear(); for (const e of Array.isArray(l) ? l : []) { const [id, o, age] = e || []; if (known(id) && this.sim.get(o)) Object.assign(this.of(id), { o, since: this.sim.time - Math.max(0, +age || 0) }); } }
}
export { HOLDS, holdOf, holdAt };
