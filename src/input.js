// Floating thumb stick, pinch zoom, keyboard for desktop.
export class Input {
  constructor(area, stick, onZoom) {
    this.x = this.y = 0; this.active = false; const pts = new Map(), knob = stick.firstElementChild; let id = null, ox = 0, oy = 0, pinch = 0; const R = 46;
    const end = e => { pts.delete(e.pointerId); if (e.pointerId === id) { id = null; this.active = false; stick.hidden = true; } pinch = 0; };
    area.addEventListener('pointerdown', e => { area.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, e); if (id === null) { id = e.pointerId; ox = e.clientX; oy = e.clientY; stick.hidden = false; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; knob.style.transform = ''; } });
    area.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) onZoom((pinch - d) * .015); pinch = d; }
      if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy);
      if (d > R) { const k = (d - R) / d; if (d > R * 1.5) { ox += dx * k; oy += dy * k; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; } dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px,${dy}px)`; if (d > 9) { this.x = dx / R; this.y = dy / R; this.active = true; }
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(n, end);
    area.addEventListener('wheel', e => { e.preventDefault(); onZoom(e.deltaY * .004); }, { passive: false });
    const K = new Set(), keys = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    const upd = () => { let x = 0, y = 0; for (const k of K) { x += keys[k][0]; y += keys[k][1]; } if (id === null) { this.active = !!(x || y); if (this.active) { this.x = x; this.y = y; } } };
    addEventListener('keydown', e => { if (keys[e.code]) { K.add(e.code); upd(); } }); addEventListener('keyup', e => { K.delete(e.code); upd(); }); addEventListener('blur', () => { K.clear(); upd(); });
  }
}
