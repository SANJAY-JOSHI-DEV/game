// Frame pacing, honest measurements and adaptive resolution.
export class Pace {
  constructor(set, view) { this.s = set; this.v = view; this.dts = []; this.hz = 60; this.last = 0; this.next = 0; this.ft = 16.7; this.slow = 0; this.raf = []; this.cpu = 0; this.lastRaf = 0; }
  /** Target in frames per second, or 0 for "as fast as the screen refreshes". */
  get target() { if (this.s.get('saver')) return 30; const f = this.s.get('fps'); return f === 'auto' ? 0 : f; }
  /** Called on every screen refresh; true when a frame should be drawn now. */
  due(t) { if (this.lastRaf) { this.raf.push(t - this.lastRaf); if (this.raf.length > 90) this.raf.shift(); if (this.raf.length > 40 && !(this.n = (this.n || 0) + 1 & 31)) { const s = [...this.raf].sort((a, b) => a - b); this.hz = Math.round(1000 / Math.max(2, s[s.length >> 2])); } } this.lastRaf = t; const T = this.target; if (!T || T >= this.hz * .97) return true; const step = 1000 / T; if (t < this.next - 1.5) return false; this.next = Math.max(this.next + step, t - step); return true; }
  frame(t, work) { if (this.last) { const d = Math.min(400, t - this.last); this.ft += (d - this.ft) * .08; this.dts.push(d); if (this.dts.length > 120) this.dts.shift(); } this.last = t; this.cpu += (work - this.cpu) * .1; }
  reset() { this.last = this.lastRaf = 0; this.next = 0; this.slow = 0; }
  get fps() { const d = this.dts.slice(-60); return d.length ? 1000 * d.length / d.reduce((a, b) => a + b, 0) : 0; }
  get low() { const d = [...this.dts].sort((a, b) => b - a); return d.length > 20 ? 1000 / d[Math.floor(d.length * .02)] : 0; }
  /** Lowers the resolution when too slow and raises it again when there is room. */
  adapt() {
    if (!this.s.get('adapt')) { if (this.v.scale !== 1) { this.v.scale = 1; this.v.resize(); } return; } if ((this.k = (this.k || 0) + 1) % 30) return; const goal = 1000 / Math.min(this.target || Math.min(this.hz, 60), this.hz), f = this.ft; if (f > goal * 1.22 && this.v.scale > .55) { if (++this.slow > 1) { this.v.scale = Math.max(.55, this.v.scale - .07); this.v.resize(); this.slow = 0; } } else if (f > goal * 1.22) { if (++this.slow > 5) { this.slow = 0; if (this.s.lighter()) this.v.scale = 1; } } else if (f < goal * 1.06 && this.v.scale < 1) { if (--this.slow < -5) { this.v.scale = Math.min(1, this.v.scale + .05); this.v.resize(); this.slow = 0; } } else this.slow = 0;
  }
  text(full) { const i = this.v.renderer.info, f = this.fps.toFixed(0), T = this.target; if (!full) return `${f} FPS`; const m = performance.memory; return `${f} FPS  (target ${T || 'Auto'}, screen ${this.hz} Hz)\n${this.ft.toFixed(1)} ms per frame, slowest 2%: ${this.low.toFixed(0)} FPS\n${this.v.W}×${this.v.H}${this.v.scale < 1 ? ` (reduced to ${Math.round(this.v.scale * 100)}%)` : ''}\n${i.render.calls} draw calls, ${(i.render.triangles / 1000).toFixed(0)}k triangles\n${i.memory.textures} textures, ${i.memory.geometries} meshes${m ? `\n${(m.usedJSHeapSize / 1048576).toFixed(0)} MB JS memory` : ''}`; }
}
