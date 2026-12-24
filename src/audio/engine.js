// The engine of one car: recorded loops (closed_*, dhool_*, built by tools/sound/engine.py) by revs, each one under load and off load.
// All loops of a car start together at the same point of the stroke and are played in the same proportion, so cross-fades stay in step.
import { SOUNDS } from './manifest.js';
import { clamp, layers, balance } from './mix.js';

/** Firing frequency in Hz at idle and flat out, and what makes the two sound different. */
export const CARS = {
  closed: { n: 5, idle: 28, top: 205, loud: .92, pops: .35, whisper: [500, 2300, 1.6, .035], open: 5200 },
  dhool: { n: 4, idle: 29, top: 150, loud: 1.06, pops: 1, whisper: [1700, 4200, 7, .05], open: 3800 },
};
/** The loops of a car, idle first: { hz, on, off } (idle is the same for both). */
export const loopsOf = car => Array.from({ length: CARS[car].n + 1 }, (_, i) => { const on = i ? `${car}_on${i}` : `${car}_idle`; return { hz: SOUNDS[on]?.hz || 0, on, off: i ? `${car}_off${i}` : on }; });

export class Motor {
  /** `small`: another car, heard from a distance; it has the loops under load only. Null-safe: `ready` is false until the file is there. */
  constructor(c, out, bank, noise, car, small = false) {
    this.c = c; this.car = car; this.K = CARS[car]; this.small = small; this.L = loopsOf(car); this.nodes = []; this.load = 0; this.wob = 0; this.lag = 0;
    this.ready = !!this.L[0].hz && !!bank.take(this.L[0].on, 0); if (!this.ready) return;
    const t = this.t0 = c.currentTime + .02, add = n => { this.nodes.push(n); return n; };
    this.out = add(c.createGain()); this.out.gain.value = 0; this.tone = add(c.createBiquadFilter()); this.tone.type = 'lowpass'; this.tone.frequency.value = 3000; this.tone.connect(this.out);
    this.pan = c.createStereoPanner && small ? add(c.createStereoPanner()) : null; if (this.pan) this.out.connect(this.pan).connect(out); else this.out.connect(out);
    this.src = [];
    const voice = (name, hz, i, on) => { const k = bank.take(name, 0), s = add(c.createBufferSource()), g = add(c.createGain()); s.buffer = k.buffer; s.loop = true; s.loopStart = k.start; s.loopEnd = k.start + k.dur; g.gain.value = 0; s.playbackRate.value = this.K.idle / hz; s.connect(g).connect(this.tone); s.start(t, k.start); this.src.push({ s, g, i, on, hz }); };
    this.L.forEach((l, i) => { voice(l.on, l.hz, i, i ? 1 : 2); if (i && !small) voice(l.off, SOUNDS[l.off].hz, i, 0); });
    if (!small) { // air drawn in, or the blower of the diesel: a little noise around one pitch, never a tone
      const n = add(c.createBufferSource()), f = add(c.createBiquadFilter()), g = add(c.createGain()); n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.Q.value = this.K.whisper[2]; g.gain.value = 0; n.connect(f).connect(g).connect(this.out); n.start(t); this.air = { n, f, g };
    }
  }
  /** rpm 0..1 from idle to flat out, load 0..1, `shake` 0..1: how much the ground jolts it; gain, and for small ones doppler, pan, lowpass. */
  set({ rpm, load, dt, shake = 0, gain = 1, doppler = 1, pan = 0, lowpass = 20000, tau = .06 }) {
    if (!this.ready) return;
    const t = Math.max(this.c.currentTime, this.t0), K = this.K; this.load += (load - this.load) * Math.min(1, dt * (load > this.load ? 14 : 9)); this.lag += (rpm * this.load - this.lag) * Math.min(1, dt * 2.2);
    // no engine holds its revs: a slow wander, most of it at idle, and more when the wheels kick
    this.wob += (Math.random() - .5) * Math.sqrt(dt) * .09 - this.wob * Math.min(1, dt * 3);
    const hz = (K.idle + (K.top - K.idle) * clamp(rpm)) * (1 + this.wob * (.5 + .6 * (1 - rpm) + shake)) * doppler, own = hz / doppler, w = layers(own, this.L.map(l => l.hz)), m = balance(this.load), ride = .8 + .2 * rpm;
    for (const v of this.src) {
      v.s.playbackRate.setTargetAtTime(hz / v.hz, t, .03);
      const g = w[v.i] * (this.small ? .55 + .45 * this.load : v.on === 2 ? .8 + .3 * this.load : v.on ? m.on * 1.12 : m.off * .74);
      v.g.gain.setTargetAtTime(g * ride, t, tau);
    }
    this.out.gain.setTargetAtTime(gain * K.loud * (1 + shake * .25), t, .05);
    this.tone.frequency.setTargetAtTime(Math.min(lowpass, K.open * (.55 + this.load * 1.3 + rpm * .5)), t, .06);
    this.pan?.pan.setTargetAtTime(pan, t, .1);
    if (this.air) { const [a, b, , g] = K.whisper; this.air.f.frequency.setTargetAtTime(a + b * this.lag, t, .1); this.air.g.gain.setTargetAtTime(g * this.lag * (1.2 - m.off * .8), t, .1); }
  }
  /** Fades out over `s` seconds and lets go of everything. */
  end(s = .15) {
    if (!this.ready || this.over) return; this.over = true; const t = this.c.currentTime; this.out.gain.cancelScheduledValues?.(t); this.out.gain.setTargetAtTime(0, t, s / 3);
    for (const n of [...this.src.map(v => v.s), ...(this.air ? [this.air.n] : [])]) n.stop(t + s * 2 + .05);
    this.src[0].s.onended = () => { for (const n of this.nodes) n.disconnect(); };
  }
}
