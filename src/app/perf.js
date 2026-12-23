// Frame pacing, honest measurements and adaptive resolution.
const RATES = [60, 72, 75, 90, 96, 100, 120, 144, 165, 180, 240], MIN = .5, SOFT = .7;
/** Screens report 119.8 or 59.6; anything close to a usual rate is that rate. */
const snap = hz => RATES.find(r => Math.abs(hz - r) < r * .035) || Math.round(hz);
export class Pace {
  constructor(set, view) { this.s = set; this.v = view; this.dts = []; this.hz = 60; this.last = 0; this.next = 0; this.ft = 16.7; this.raf = []; this.cpu = 0; this.lastRaf = 0; this.probe = 0; this.odd = 0; this.start(); }
  /** Adaptive state: d = draw every d-th step of the target, wait/waitD = quiet time before trying more pixels / more frames again. */
  start() { this.d = 1; this.n = this.late = this.bad = this.good = this.slow = 0; this.wait = 12; this.waitD = 16; this.since = 99; this.up = ''; }
  /** Target in frames per second, or 0 for "as fast as the screen refreshes". */
  get target() { if (this.s.get('saver')) return 30; const f = this.s.get('fps'); return f === 'auto' ? 0 : f; }
  /** What is really aimed for now: the target, or an even share of it (120, 60, 40, 30) so that every frame stays equally long. */
  get goal() { return Math.min(this.target || this.hz, this.hz) / this.d; }
  screen(t) {
    if (this.lastRaf) { this.raf.push(t - this.lastRaf); if (this.raf.length > 90) this.raf.shift(); } this.lastRaf = t;
    if (this.probe && !--this.probe) { const s = this.raf.slice(-5).sort((a, b) => a - b), h = snap(1000 / Math.max(2, s[1])); if (h < this.hz * .9 || h > this.hz * 1.04) { this.hz = Math.max(30, h); this.start(); } this.raf = []; return; }
    if (this.raf.length > 40 && !(this.k = (this.k || 0) + 1 & 31)) { const s = [...this.raf].sort((a, b) => a - b), h = snap(1000 / Math.max(2, s[s.length >> 2])); if (!this.known) { this.known = true; this.probe = 7; } else if (h > this.hz * 1.04) { this.hz = h; this.odd = 0; }
      // (the very first time it always rests once: a fast screen looks slow when every frame is late)
      // every refresh looks slower than the screen should be: either each frame is late or the phone lowered its refresh rate. Resting for a few refreshes tells which.
      else if (h < this.hz * .9 && s[s.length * .9 | 0] < s[s.length >> 3] * 1.2) { if (++this.odd > 2) { this.odd = -20; this.probe = 6; } } else if (this.odd > 0) this.odd = 0; }
  }
  /** Called on every screen refresh; true when a frame should be drawn now. */
  due(t) { this.screen(t); if (this.probe) return false; const T = this.goal; if (T >= this.hz * .97) return true; const step = 1000 / T; if (t < this.next - Math.min(1.5, 250 / this.hz)) return false; this.next = Math.max(this.next + step, t - step); return true; }
  frame(t, work) { if (this.last) { const d = Math.min(400, t - this.last); this.ft += (d - this.ft) * .08; this.dts.push(d); if (this.dts.length > 120) this.dts.shift(); this.n++; if (d > (Math.ceil(this.hz / this.goal - .03) + .5) * 1000 / this.hz) this.late++; } this.last = t; this.cpu += (work - this.cpu) * .1; }
  reset() { this.last = this.lastRaf = 0; this.next = 0; this.raf = []; this.start(); }
  get fps() { const d = this.dts.slice(-60); return d.length ? 1000 * d.length / d.reduce((a, b) => a + b, 0) : 0; }
  get low() { const d = [...this.dts].sort((a, b) => b - a); return d.length > 20 ? 1000 / d[Math.floor(d.length * .02)] : 0; }
  size(k) { this.v.scale = Math.round(Math.min(1, Math.max(MIN, k)) * 50) / 50; this.v.resize(); }
  /** Below this the game never settles by itself: rather fewer pixels, then lighter details. */
  get floor() { return Math.min(60, this.target || 60, this.hz); }
  /**
   * Keeps the goal with the most pixels that allow it. Fewer pixels first, then an even share of a fast screen (120 -> 60),
   * then lighter details, and only at the very end a really coarse picture. It never locks to 40 or 30: a phone that can do 50 shows 50. Whatever failed once is tried again later and later.
   */
  adapt() {
    const v = this.v; if (!this.s.get('adapt')) { if (v.scale !== 1 || this.d !== 1) { this.start(); this.size(1); } return; }
    const goal = this.goal, step = 1000 / goal; if (this.n < Math.max(12, Math.min(goal, this.fps || goal) * .5)) return;
    const miss = this.late / this.n, g = v.gpuMs || 0, fps = this.fps, fine = fps > this.floor * .95, far = fps < this.floor * .75, min = !fine && !this.s.canLighten ? MIN : SOFT; this.n = this.late = 0; this.since++;
    if (miss > .08 && !(fine && goal > this.floor * 1.03 && v.scale <= SOFT && (fps > 72 || this.hz / (this.d + 1) < this.floor * .97))) {
      this.good = 0; if (++this.bad < 2 && !far) return; this.bad = 0; if (this.since < 6) { if (this.up === 'd') this.waitD = Math.min(120, this.waitD * 2); else if (this.up) this.wait = Math.min(120, this.wait * 2); } this.up = '';
      const brake = this.cpu > step * .8 || (g && g < step * .6);
      if (!brake && v.scale > min) this.size(Math.max(min, v.scale * (g ? Math.min(.94, Math.max(.75, Math.sqrt(step * .85 / g))) : .9)));
      else if (this.hz / (this.d + 1) >= this.floor * .97 && fps < 72) { this.d++; this.next = 0; this.size(v.scale * 1.15); }
      else if (!fine && (++this.slow > 1 || far)) { this.slow = 0; if (this.s.lighten()) { this.dts = []; this.n = this.late = 0; } }
    } else if (miss < .04) {
      this.bad = this.slow = 0; this.good++;
      if (v.scale < 1) { if (this.good >= this.wait && (!g || g * 1.14 < step * .78)) { this.good = 0; this.since = 0; this.up = 's'; this.size(v.scale * 1.07); } }
      else if (this.d > 1 && this.good >= this.waitD && Math.max(this.cpu, g) < step * (this.d - 1) / this.d * (g ? .8 : .6)) { this.good = 0; this.since = 0; this.up = 'd'; this.d--; }
    } else { this.bad = 0; this.good = Math.max(0, this.good - 1); }
  }
  text(full) { const i = this.v.renderer.info, f = this.fps.toFixed(0), T = this.target, g = this.v.gpuMs; if (!full) return `${f} FPS`; const m = performance.memory; return `${f} FPS  (target ${T || 'Auto'}${this.d > 1 ? `, now aiming for ${Math.round(this.goal)}` : ''}, screen ${this.hz} Hz)\n${this.ft.toFixed(1)} ms per frame, slowest 2%: ${this.low.toFixed(0)} FPS\n${this.cpu.toFixed(1)} ms processor${g ? `, ${g.toFixed(1)} ms graphics chip` : ''} per frame\n${this.v.W}×${this.v.H}${this.v.scale < 1 ? ` (reduced to ${Math.round(this.v.scale * 100)}%)` : ''}${this.s.ease ? `, details eased ${this.s.ease} of ${this.s.steps}` : ''}\n${i.render.calls} draw calls, ${(i.render.triangles / 1000).toFixed(0)}k triangles\n${i.memory.textures} textures, ${i.memory.geometries} meshes${m ? `\n${(m.usedJSHeapSize / 1048576).toFixed(0)} MB JS memory` : ''}`; }
}
