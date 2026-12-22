// All sound is synthesised, so there is nothing to download or license.
export class Sound {
  constructor() { this.on = true; }
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); this.out = c.createGain(); this.out.gain.value = this.on ? .5 : 0; const k = c.createDynamicsCompressor(); this.out.connect(k).connect(c.destination);
    const n = this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = w * .4 + b * 3; }
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .5; const g = c.createGain(); g.gain.value = .05; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .11; lg.gain.value = .025; l.connect(lg).connect(g.gain); l.start(); s.connect(f).connect(g).connect(this.out); s.start();
  }
  set(on) { this.on = on; if (this.out) this.out.gain.value = on ? .5 : 0; }
  noise(t, dur, freq, q, vol, type = 'bandpass', to) { const c = this.c, s = c.createBufferSource(); s.buffer = this.buf; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 1.5, dur + .05); }
  tone(t, dur, f0, f1, vol, type = 'sine') { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0008, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + .05); }
  play(n, v = 1) {
    if (!this.c || !this.on) return; const t = this.c.currentTime;
    if (n === 'step') { this.noise(t, .09, 260 + Math.random() * 90, .8, .20 * v, 'lowpass'); this.noise(t + .012, .10, 2600 + Math.random() * 900, .7, .035 * v); }
    if (n === 'capture') { this.noise(t, .9, 300, 1.2, .16 * v, 'bandpass', 3200); [392, 523, 659, 784].forEach((f, i) => this.tone(t + i * .075, .55, f, f * 1.003, .09 * v, 'triangle')); this.tone(t, .5, 70, 45, .35 * v); }
    if (n === 'cut') { this.noise(t, .5, 5200, .9, .34 * v, 'bandpass', 300); this.tone(t, .45, 900, 60, .22 * v, 'sawtooth'); this.tone(t, .6, 110, 34, .5 * v); }
    if (n === 'start') this.tone(t, .22, 330, 660, .05 * v, 'triangle');
  }
}
