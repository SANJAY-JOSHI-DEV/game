// All sound is synthesised live, so there is nothing to download or license.
const clamp = v => Math.min(1, Math.max(0, v));
export class Sound {
  constructor(set) { this.s = set; set.on(() => this.levels()); }
  /** Browsers only allow audio after a tap. */
  start() {
    if (this.c) { if (!document.hidden) this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(), k = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.connect(k).connect(c.destination); for (const b of ['env', 'fx', 'ui']) { this[b] = c.createGain(); this[b].connect(this.master); }
    const n = this.buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = w * .4 + b * 3; } this.wind = this.loop('bandpass', 420, .5); this.water = this.loop('bandpass', 900, .35); this.fall = this.loop('lowpass', 1500, .2); this.rainL = this.loop('highpass', 2600, .3); this.levels();
  }
  loop(type, f, q) { const c = this.c, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g).connect(this.env); s.start(0, Math.random() * 2); return { g: g.gain, f: F.frequency }; }
  levels() { if (!this.c) return; const s = this.s, t = this.c.currentTime; this.master.gain.setTargetAtTime(s.get('mute') ? 0 : s.get('vol') * .7, t, .03); this.env.gain.setTargetAtTime(s.get('volEnv'), t, .03); this.fx.gain.setTargetAtTime(s.get('volFx'), t, .03); this.ui.gain.setTargetAtTime(s.get('volUi'), t, .03); }
  /** Called a few times per second with what surrounds the player. */
  ambience({ river, falls, rain, night, wood }) {
    if (!this.c) return; const t = this.c.currentTime, set = (l, v) => l.g.setTargetAtTime(v, t, .6); set(this.wind, .03 + .022 * Math.sin(t * .37) + .015 * Math.sin(t * .13)); set(this.water, .075 * clamp(1 - river / 38) ** 2); set(this.fall, .34 * clamp(1 - falls / 130) ** 2); set(this.rainL, rain * .06);
    if (!rain && Math.random() < (night > .5 ? .5 : .16 + .2 * wood)) { if (night > .5) for (let i = 0; i < 3; i++) this.tone(this.env, t + i * .07, .05, 4300, 4200, .012); else { const f = 2300 + Math.random() * 1900, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) this.tone(this.env, t + i * (.09 + Math.random() * .03), .07, f * (1 + Math.random() * .25), f * (.85 + Math.random() * .3), .016 + Math.random() * .014); } }
  }
  noise(o, t, dur, freq, q, vol, type = 'bandpass', to) { const c = this.c, s = c.createBufferSource(); s.buffer = this.buf; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + dur); s.connect(f).connect(g).connect(o); s.start(t, Math.random() * 2, dur + .05); }
  tone(o, t, dur, f0, f1, vol, type = 'sine') { const c = this.c, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0006, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.012, dur * .3)); g.gain.exponentialRampToValueAtTime(.0006, t + dur); s.connect(g).connect(o); s.start(t); s.stop(t + dur + .05); }
  play(n, v = 1, o = {}) {
    if (!this.c || this.c.state !== 'running' || this.s.get('mute') || v < .02) return; const t = this.c.currentTime, F = this.fx, N = (...a) => this.noise(F, ...a), T = (...a) => this.tone(F, ...a), r = Math.random();
    if (n === 'step') { const hard = o.hard || 0; N(t, .09, 240 + r * 90 + hard * 260, .8, .17 * v, 'lowpass'); N(t + .012, .10, 2400 + r * 900, .7, (.032 + hard * .02) * v); if (o.wet) N(t, .2, 900, .6, .12 * v, 'bandpass', 2200); }
    if (n === 'claim') { this.tone(F, t, .28, 520 + r * 60, 700, .016 * v, 'triangle'); }
    if (n === 'take') { N(t, .9, 300, 1.2, .14 * v, 'bandpass', 3200); [392, 523, 659, 784].forEach((f, i) => T(t + i * .075, .55, f, f * 1.003, .08 * v, 'triangle')); T(t, .5, 70, 45, .3 * v); }
    if (n === 'axe') { N(t, .10, 1500, 1.4, .5 * v, 'bandpass', 500); T(t, .13, 190 + r * 30, 90, .4 * v); } if (n === 'pick') { N(t, .06, 5200, 2, .28 * v); T(t, .22, 2300 + r * 500, 1900, .07 * v, 'triangle'); T(t, .08, 160, 80, .3 * v); } if (n === 'spade') { N(t, .26, 700, .6, .42 * v, 'lowpass', 260); N(t + .05, .2, 3200, .6, .07 * v); } if (n === 'hammer') { T(t, .09, 420 + r * 60, 200, .36 * v); N(t, .06, 2600, 1.2, .3 * v); }
    if (n === 'crack') { for (let i = 0; i < 5; i++) N(t + i * .11 + Math.random() * .05, .08, 1700 - i * 150, 1.5, .28 * v); } if (n === 'fall') { N(t, .9, 380, .5, .7 * v, 'lowpass', 90); N(t, .8, 3000, .5, .14 * v); T(t, .4, 75, 38, .5 * v); } if (n === 'break') { N(t, .7, 900, .5, .6 * v, 'lowpass', 150); for (let i = 0; i < 6; i++) N(t + i * .06, .1, 1200 + Math.random() * 1500, 1.4, .2 * v); }
    if (n === 'build') { [0, .13, .26].forEach((q, i) => { T(t + q, .09, 380 + i * 40, 190, .3 * v); N(t + q, .06, 2400, 1.2, .22 * v); }); } if (n === 'alarm') { [0, .16].forEach(q => T(t + q, .14, 660, 640, .12 * v, 'triangle')); } if (n === 'no') T(t, .16, 210, 170, .10 * v, 'triangle'); if (n === 'click') this.tone(this.ui, t, .05, 900, 700, .09, 'triangle');
  }
}
