// The sound engine: recorded sounds (assets/sound, sources in docs/SOUND.md), placed around the listener.
// Buses follow the volume sliders, at most MAX_VOICES play at once, and a limiter stands at the end.
// Until a recording is loaded, or if it is missing, the coded stand-in in audio/synth.js is heard.
import { SPRITES, SOUNDS, MARK } from './audio/manifest.js';
import { Bank } from './audio/bank.js';
import { PLAY, EVENT, LOOPS, ENGINE } from './audio/table.js';
import { synth, noiseBuffer } from './audio/synth.js';
import { clamp, distance, side, steal, blend, revs, MAX_VOICES } from './audio/mix.js';

/** Which slider each bus follows. */
const BUSES = { nature: 'volEnv', steps: 'volFx', fights: 'volFx', vehicles: 'volFx', ui: 'volUi' };

export class Sound {
  /** `opt.context` and `opt.fetch` are for tests and for rendering offline. */
  constructor(set, opt = {}) {
    this.s = set; this.opt = opt; this.voices = []; this.beds = new Map(); this.placed = new Map(); this.at = [0, 0, 0];
    set.on(() => this.levels());
    if (typeof window === 'undefined' || opt.context) return;
    // Phones allow sound only from a touch, and stop it again after a tab switch or a call.
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(e, () => this.start(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!this.c) return; if (document.hidden) this.c.suspend(); else this.c.resume(); });
  }

  start() {
    if (this.c) { if (this.c.state !== 'running' && !globalThis.document?.hidden && !this.opt.context) this.c.resume()?.catch?.(() => {}); return; }
    let c = this.opt.context;
    if (!c) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; c = new C(); c.resume?.()?.catch?.(() => {}); }
    this.c = c;
    this.graph(c);
    this.noise = noiseBuffer(c);
    this.bank = new Bank(c, { sprites: SPRITES, sounds: SOUNDS, mark: MARK }, new URL('../assets/sound/', import.meta.url).href, this.opt.fetch);
    this.levels();
    if (!this.opt.context) setTimeout(() => this.bank.all(), 0);
  }

  graph(c) {
    const gain = (to, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    // master -> gentle compressor -> limiter (a soft ceiling that nothing passes) -> out
    const comp = c.createDynamicsCompressor(), clip = c.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); }
    clip.curve = curve;
    comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .18;
    const out = gain(c.destination, .97);
    clip.connect(out); comp.connect(clip);
    this.master = gain(comp);
    this.duck = gain(this.master);                       // nature makes room under gunshots
    this.bus = {};
    for (const b of Object.keys(BUSES)) this.bus[b] = gain(b === 'nature' ? this.duck : this.master);
    this.fx = this.bus.fights; this.ui = this.bus.ui; this.env = this.bus.nature;
    // room: a short made-up echo of the surroundings, and a slap-back for far shots
    const conv = c.createConvolver(), n = Math.round(c.sampleRate * .9), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * .35; d[i] = i < c.sampleRate * .012 ? 0 : low * Math.pow(1 - i / n, 3.2) * .5; } }
    conv.buffer = ir; conv.connect(gain(this.master, .8));
    this.room = gain(conv); this.wet = .7;
    const delay = c.createDelay(1), back = c.createGain(), soft = c.createBiquadFilter();
    delay.delayTime.value = .29; back.gain.value = .28; soft.type = 'lowpass'; soft.frequency.value = 1500;
    delay.connect(soft).connect(back).connect(delay); soft.connect(gain(this.master, .7));
    this.echo = gain(delay);
  }

  levels() {
    if (!this.c) return;
    const s = this.s, t = this.c.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, .03);
    set(this.master, s.get('mute') ? 0 : (s.get('vol') ?? .8) * 1.05);
    for (const [b, key] of Object.entries(BUSES)) set(this.bus[b], s.get(key) ?? 1);
  }

  get live() { return !!this.c && (this.c.state === 'running' || !!this.opt.context) && !this.s.get('mute'); }

  /** Who listens: position and direction of the camera. Sounds that have a place follow it. */
  ear(x, z, yaw) {
    this.at = [x, z, yaw];
    if (this.placed.size && this.live && this.c.currentTime - (this.earT || 0) > .15) { this.earT = this.c.currentTime; for (const [n, p] of this.placed) this.near(n, p.v, p.place); }
  }

  /** Remembers a playing voice and makes room for it; false when everything busy is more important. */
  claim(pri, dur, stop) {
    const t = this.c.currentTime;
    this.voices = this.voices.filter(v => v.end > t);
    for (const [k, b] of this.beds) if (b.stopAt && t > b.stopAt) this.beds.delete(k);
    const i = steal(this.voices, pri, MAX_VOICES - this.beds.size);
    if (i === -1) return false;
    if (i !== null) this.voices.splice(i, 1)[0].stop();
    this.voices.push({ pri, t, end: t + dur, stop });
    return true;
  }

  /** One recorded take through its own gain, side, distance filter and room send. Returns false if it was not loaded. */
  one(take, { bus, g, rate, when, pan = 0, lowpass = 0, rev = 0, echo = 0, pri = 2 }) {
    const c = this.c, src = c.createBufferSource(), amp = c.createGain(), parts = [src, amp];
    src.buffer = take.buffer; src.playbackRate.value = rate; amp.gain.value = g;
    let tail = src.connect(amp);
    if (lowpass && lowpass < 16000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass; tail = tail.connect(f); parts.push(f); }
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; tail = tail.connect(p); parts.push(p); }
    const dur = take.dur / rate;
    if (!this.claim(pri, when - c.currentTime + dur, () => { try { src.stop(); } catch { /* already over */ } })) return true;
    tail.connect(this.bus[bus]);
    for (const [to, k] of [[this.room, rev * this.wet], [this.echo, echo]]) if (k > .005) { const s = c.createGain(); s.gain.value = k * (this.s.get(BUSES[bus]) ?? 1); tail.connect(s); s.connect(to); parts.push(s); }
    src.onended = () => { for (const p of parts) p.disconnect(); };
    src.start(when, take.start, take.dur);
    return true;
  }

  /** Plays a table entry `d` metres away at gain `v`; the coded stand-in if no layer is loaded. */
  sound(name, spec, v, o, place) {
    let pan = 0, lowpass = 0, d = 0, far = false, echo = 0, rev = spec.rev;
    if (place && Number.isFinite(place.x)) {
      d = Math.hypot(place.x - this.at[0], place.z - this.at[1]);
      const q = distance(d, spec.range); if (!q) return;
      far = !!spec.far && d > 55;
      v *= far ? Math.max(q.gain, .14 * (1 - clamp((d - 200) / 180))) : q.gain;
      lowpass = far ? Math.max(1800, q.lowpass) : q.lowpass; pan = side(this.at, place.x, place.z);
      rev = spec.rev * (1 + clamp(d / 40));
      if (spec.far) echo = clamp(d / 90) * .5;
    } else if (spec.far) echo = .06;
    if (v < .012) return;
    const c = this.c, t = c.currentTime + (spec.far ? Math.min(1, d / 343) : 0);
    if (spec.duck) this.hush(clamp(v * 1.4), t);
    let heard = false;
    const layers = spec.make(o, v);
    for (const l of layers) {
      const take = this.bank.take(far && l === layers[0] ? spec.far : l.s);
      if (!take) continue;
      const jitter = 1 + (Math.random() - .5) * .1, level = 1 + (Math.random() - .5) * .24;
      heard = this.one(take, { bus: spec.bus, g: v * l.g * level, rate: l.rate * (spec.bus === 'ui' ? 1 : jitter), when: t + l.d, pan, lowpass, rev, echo, pri: spec.pri }) || heard;
    }
    if (!heard && this.claim(spec.pri, .5, () => {})) synth(c, this.bus[spec.bus], this.noise, name, t, Math.min(1, v), o);
  }

  hush(k, t) { const g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1 - .55 * k, t, .015); g.setTargetAtTime(1, t + .22, .5); }

  /** One sound by name. v: loudness 0..1. o: { x, z } or { at } to place it; surface, gait, female, material, hard, wet. */
  play(n, v = 1, o = {}) {
    if (!this.live || v < .02) return;
    if (LOOPS[n]) { this.loops(n, v, o.at || (Number.isFinite(o.x) ? o : null)); return; }
    const spec = PLAY[n] || EVENT[n];
    if (spec) this.sound(n, spec, v, o, o.at || (Number.isFinite(o.x) ? o : null));
  }

  /** One call per event: name, loudness, place { x, z, female } (none = at the player). */
  event(n, v = 1, place = null) {
    if (!this.live) return;
    if (LOOPS[n]) { this.loops(n, v, place); return; }
    const spec = EVENT[n] || PLAY[n];
    if (spec) this.sound(n, spec, v, place || {}, place);
  }

  /** A kept-up loop: created when it first gets loud, faded and stopped when it falls silent. */
  bed(key, name, bus, g, { rate = 1, pan = 0, tau = .5 } = {}) {
    const c = this.c, t = c.currentTime;
    let b = this.beds.get(key);
    if (b && b.stopAt && t > b.stopAt) { this.beds.delete(key); b = null; }
    if (!b) {
      if (g < .004) return;
      const take = this.bank.take(name, 0); if (!take) return;
      const src = c.createBufferSource(), amp = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
      src.buffer = take.buffer; src.loop = true; src.loopStart = take.start; src.loopEnd = take.start + take.dur; src.playbackRate.value = rate; amp.gain.value = 0;
      src.connect(amp); if (p) { p.pan.value = pan; amp.connect(p).connect(this.bus[bus]); } else amp.connect(this.bus[bus]);
      src.onended = () => { src.disconnect(); amp.disconnect(); p?.disconnect(); };
      src.start(t, take.start + Math.random() * take.dur);
      this.beds.set(key, b = { src, amp, p, stopAt: 0 });
    }
    b.amp.gain.setTargetAtTime(g, t, tau); b.src.playbackRate.setTargetAtTime(rate, t, .05); b.p?.pan.setTargetAtTime(pan, t, .15);
    if (g < .004) { if (!b.stopAt) { b.stopAt = t + tau * 5 + .1; b.src.stop(b.stopAt); } } else if (b.stopAt) { b.stopAt = 0; try { b.src.stop(t + 1e6); } catch { this.beds.delete(key); } }
  }

  /** A looped sound with a place: its loudness and side follow the listener. */
  near(n, v, place) {
    const L = LOOPS[n];
    let g = v, pan = 0;
    if (place && Number.isFinite(place.x)) { const q = distance(Math.hypot(place.x - this.at[0], place.z - this.at[1]), L.range); g = q ? v * q.gain : 0; pan = side(this.at, place.x, place.z); }
    this.bed(n, L.s, L.bus, g, { rate: L.rate, pan, tau: .2 });
  }

  /** Sounds that last: loops('campfire', 1, { x, z }). Loudness 0 switches off. */
  loops(n, v, place = null) {
    if (!this.live || !LOOPS[n]) return;
    const at = place && typeof place === 'object' ? place : null;
    if (v > 0 && at) this.placed.set(n, { v, place: at }); else this.placed.delete(n);
    this.near(n, v, at);
  }

  /** Called a few times per second with what surrounds the player. */
  ambience({ river = 99, falls = 999, rain = 0, night = 0, wood = 0, wind = null }) {
    if (!this.live) return;
    const t = this.c.currentTime, dark = clamp((night - .25) * 2), dry = 1 - clamp(rain * 1.4);
    const gust = clamp(wind ?? .45 + .3 * Math.sin(t * .23) + .22 * Math.sin(t * .071 + 2) + .12 * Math.sin(t * .61));
    this.wet = .55 + .6 * wood;
    this.bed('windL', 'wind', 'nature', .12 + .3 * gust, { pan: -.5, tau: 1 });
    this.bed('leaves', 'leaves', 'nature', (.1 + .65 * gust * gust) * (.35 + .65 * wood), { pan: .35, tau: .9, rate: .94 + .12 * gust });
    this.bed('birds', 'birds', 'nature', (1 - dark) * dry * (.3 + .3 * wood), { tau: 2 });
    this.bed('crickets', 'crickets', 'nature', dark * dry * .42, { tau: 2 });
    this.bed('river', 'river', 'nature', .75 * clamp(1 - river / 38) ** 1.6);
    this.bed('falls', 'falls', 'nature', .9 * clamp(1 - falls / 130) ** 2);
    this.bed('rain', 'rain', 'nature', .7 * clamp(rain));
    // now and then a single voice: an owl at night
    if (dark > .7 && dry > .7 && t > (this.owlAt ??= t + 4)) {
      this.owlAt = t + 9 + Math.random() * 18;
      // no recording of an owl could be had: the coded hoot
      if (this.claim(1, 1.3, () => {})) synth(this.c, this.bus.nature, this.noise, 'owl', t, .4 + Math.random() * .3);
    }
  }

  /** The engine of the car you drive, as recordings cross-faded by revs; tyres, wind and skid on top. null = switched off. */
  engine(e) {
    if (!this.c || !this.bank) return;
    const t = this.c.currentTime, E = this.eng ||= { rpm: 0, gear: 0, on: false, off: -9 };
    if (!e || !this.live) {
      if (E.on) { E.on = false; E.off = t; for (const k of [...ENGINE, 'roll', 'skid', 'air']) this.bed(k, k, 'vehicles', 0, { tau: .15 }); }
      return;
    }
    if (!E.on) { E.on = true; if (t - E.off > 3 && Math.abs(e.v) < 1) this.play('carStart', .8); }
    revs(E, e);
    const layers = ENGINE.map(n => SOUNDS[n]?.hz || 0);
    const load = Math.abs(e.th) * (E.cut ? .2 : 1), hz = layers[0] * Math.pow(layers[layers.length - 1] * 1.15 / layers[0], E.rpm);
    // the two tyre recordings share one bed: drop it when the ground changes, before it is asked for again
    if (E.soft !== !e.road) { E.soft = !e.road; const b = this.beds.get('roll'); if (b) { b.src.stop(t + .05); this.beds.delete('roll'); } }
    if (layers[0]) blend(hz, layers).forEach((l, i) => this.bed(ENGINE[i], ENGINE[i], 'vehicles', Math.max(.0041, l.gain * (.34 + .26 * load + .1 * E.rpm) * (e.vol ?? 1)), { rate: l.rate, tau: .05 }));
    const v = Math.abs(e.v), soft = !e.road;
    this.bed('roll', soft ? 'tyreGrass' : 'tyreDirt', 'vehicles', e.air ? 0 : clamp(v / 24) * (soft ? .55 : .5), { rate: .75 + v / 50, tau: .12 });
    this.bed('air', 'wind', 'vehicles', clamp((v - 10) / 30) * .5, { rate: 1.3, tau: .3 });
    this.bed('skid', 'skid', 'vehicles', clamp((e.slip - 1.5) / 6) * (e.road ? .6 : .35), { rate: e.road ? 1 : .8, tau: .08 });
  }
}
