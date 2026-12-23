// Loads the sprite files and hands out single takes. A file is fetched in the background and decoded once.
import { pick } from './mix.js';

export class Bank {
  constructor(ctx, manifest, base, get = url => fetch(url).then(r => { if (!r.ok) throw Error(`${r.status} ${url}`); return r.arrayBuffer(); })) {
    this.c = ctx; this.m = manifest; this.base = base; this.get = get; this.files = new Map(); this.last = {};
  }
  /** The decoded sprite and how far the decoder shifted it, or null while it is not there. */
  load(sprite) {
    let f = this.files.get(sprite);
    if (f) return f.done;
    this.files.set(sprite, f = { buffer: null, shift: 0 });
    f.done = this.get(`${this.base}${this.m.sprites[sprite]}`)
      .then(data => new Promise((ok, no) => { const p = this.c.decodeAudioData(data, ok, no); p?.catch?.(() => {}); }))
      .then(buffer => { f.shift = this.offset(buffer); f.buffer = buffer; return true; })
      .catch(() => { this.files.delete(sprite); this.failed = (this.failed || 0) + 1; return false; });
    return f.done;
  }
  /** Every sprite starts with one click at a known time; MP3 decoders differ in how much silence they add before it. */
  offset(buffer) {
    const d = buffer.getChannelData(0), n = Math.min(d.length, Math.round(buffer.sampleRate * .2));
    let at = 0, top = 0;
    for (let i = 0; i < n; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i; }
    return top > .2 ? at / buffer.sampleRate - this.m.mark : 0;
  }
  /** All of them, one after another, in the order of the manifest (what is needed first comes first). */
  async all() { for (const s of Object.keys(this.m.sprites)) if (!(this.failed > 2)) await this.load(s); }
  /** One take of `name`: { buffer, start, dur, loop, hz }, or null (the sprite is then fetched). */
  take(name, which) {
    const e = this.m.sounds[name];
    if (!e) return null;
    const f = this.files.get(e.f);
    if (!f?.buffer) { if (!(this.failed > 2)) this.load(e.f); return null; }
    const i = which ?? (this.last[name] = pick(e.v.length, this.last[name]));
    const [start, dur] = e.v[i];
    return { buffer: f.buffer, start: Math.max(0, start + f.shift), dur, loop: !!e.loop, hz: e.hz };
  }
}
