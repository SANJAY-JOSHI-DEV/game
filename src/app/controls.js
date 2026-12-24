// Movement input (joystick, tilt, keyboard) and look input (drag, pinch, mouse). Knows nothing about the game.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Controls {
  /** el: { pad, base, knob, look, cam, camKnob }. Calls onLook(dx,dy), onZoom(factor), onTap(). */
  constructor(el, set, on) {
    this.el = el; this.s = set; this.on = on; this.x = this.y = 0; this.blocked = true; this.keys = new Set(); this.sprintBtn = false; this.stick = { id: null, x: 0, y: 0 }; this.tilt = { live: false, b: 0, g: 0, x: 0, y: 0, zero: null, state: 'off' }; this.looks = new Map(); this.pinch = 0; this.cs = { id: null, x: 0, y: 0 }; this.pedals();
    const { pad, look } = el; pad.addEventListener('pointerdown', e => this.down(e)); pad.addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { if (e.pointerId === this.stick.id) this.release(); });
    const C = el.cam, k2 = this.cs, cm = e => { if (e.pointerId !== k2.id) return; k2.far = Math.max(k2.far, Math.hypot(e.clientX - (k2.sx ??= e.clientX), e.clientY - (k2.sy ??= e.clientY))); const w = C.getBoundingClientRect().width, R = w * .426, Z = C.offsetWidth / w || 1, dx = e.clientX - k2.cx, dy = e.clientY - k2.cy, d = Math.hypot(dx, dy) || 1, q = Math.min(1, d / R), m = Math.max(0, q - .1) / .9; el.camKnob.style.transform = `translate(${dx / d * q * R * Z}px,${dy / d * q * R * Z}px)`; k2.x = dx / d * m * (.35 + .65 * m); k2.y = dy / d * m * (.35 + .65 * m); }, cu = e => { if (e && e.pointerId !== k2.id) return; if (e && k2.far < 8 && performance.now() - k2.t < 220) this.ct = performance.now(); k2.id = null; k2.x = k2.y = 0; k2.sx = k2.sy = undefined; el.camKnob.style.transform = ''; C.classList.remove('on'); }; this.camUp = cu;
    C.addEventListener('pointerdown', e => { if (this.blocked || k2.id !== null) return; e.preventDefault(); try { C.setPointerCapture(e.pointerId); } catch { /* synthetic */ } const b = C.getBoundingClientRect(); Object.assign(k2, { id: e.pointerId, cx: b.left + b.width / 2, cy: b.top + b.height / 2 }); C.classList.add('on'); k2.t = performance.now(); k2.far = 0; if (k2.t - (this.ct || 0) < 280) { this.ct = 0; this.on.recentre?.(); } cm(e); }); C.addEventListener('pointermove', cm); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) C.addEventListener(n, cu);
    look.addEventListener('pointerdown', e => { if (this.blocked) return; e.preventDefault(); try { look.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t: performance.now() }); this.pinch = 0; this.on.start?.(e); });
    look.addEventListener('pointermove', e => { const p = this.looks.get(e.pointerId); if (!p || this.blocked) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (this.looks.size >= 2) { const [a, b] = [...this.looks.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.on.zoom(this.pinch / Math.max(d, 1)); this.pinch = d; } else if (!this.on.drag?.(e)) this.on.look(dx, dy); });
    const up = e => { const p = this.looks.get(e.pointerId); if (!p) return; this.looks.delete(e.pointerId); this.pinch = 0; this.on.end?.(e); if (e.type === 'pointerup' && Math.hypot(p.x - p.ox, p.y - p.oy) < 8 && performance.now() - p.t < 260) this.on.tap?.(e); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) look.addEventListener(n, up);
    look.addEventListener('wheel', e => { if (this.blocked) return; e.preventDefault(); this.on.zoom(Math.exp(clamp(e.deltaY, -200, 200) * .0012)); }, { passive: false });
    addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; if (!e.repeat) { this.keys.add(e.code); this.on.key?.(e.code); } if (/^(Arrow|Space)/.test(e.code) && !this.blocked) e.preventDefault(); }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.clear()); document.addEventListener('contextmenu', e => e.preventDefault());
    this.onTilt = e => { if (e.beta === null || e.gamma === null) return; const t = this.tilt; t.b = e.beta; t.g = e.gamma; t.live = true; t.last = performance.now(); if (!t.zero) this.calibrate(); };
  }
  // ---- joystick
  down(e) {
    if (this.blocked || this.stick.id !== null || this.s.get('move') === 'tilt') return; e.preventDefault(); const E = this.el.base, b = E.getBoundingClientRect(), k = this.stick; k.R = b.width * .46; k.Z = E.offsetWidth / b.width || 1; let cx = b.left + b.width / 2, cy = b.top + b.height / 2; if (this.s.get('stickMode') === 'float') { const [x, y] = E.at || [0, 0]; E.style.translate = `${x + e.clientX - cx}px ${y + e.clientY - cy}px`; cx = e.clientX; cy = e.clientY; } else if (Math.hypot(e.clientX - cx, e.clientY - cy) > k.R * 1.9) return;
    try { this.el.pad.setPointerCapture(e.pointerId); } catch { /* synthetic */ } k.id = e.pointerId; k.cx = cx; k.cy = cy; this.el.base.classList.add('on'); this.move(e);
  }
  move(e) { const k = this.stick; if (e.pointerId !== k.id) return; let dx = (e.clientX - k.cx) / k.R, dy = (e.clientY - k.cy) / k.R; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } this.el.knob.style.transform = `translate(${dx * k.R * k.Z}px,${dy * k.R * k.Z}px)`; const m = Math.min(1, Math.max(0, Math.min(1, d) - .12) / .88 * this.s.get('moveSens')), l = Math.hypot(dx, dy) || 1; k.x = dx / l * m; k.y = dy / l * m; }
  release() { const k = this.stick, [x, y] = this.el.base.at || [0, 0]; k.id = null; k.x = k.y = 0; this.el.knob.style.transform = ''; this.el.base.style.translate = x || y ? `${x}px ${y}px` : ''; this.el.base.classList.remove('on'); }
  // ---- tilt
  /** Must be called from a tap: iPhones only show the permission question then. Resolves to 'ok', 'denied' or 'missing'. */
  async startTilt() {
    const t = this.tilt, D = window.DeviceOrientationEvent; if (!D) return t.state = 'missing'; if (typeof D.requestPermission === 'function') { try { if (await D.requestPermission() !== 'granted') return t.state = 'denied'; } catch { return t.state = 'denied'; } }
    t.live = false; t.zero = null; removeEventListener('deviceorientation', this.onTilt); addEventListener('deviceorientation', this.onTilt); for (let i = 0; i < 15 && !t.live; i++) await new Promise(r => setTimeout(r, 100)); if (!t.live) { this.stopTilt(); return t.state = 'missing'; } return t.state = 'ok';
  }
  stopTilt() { removeEventListener('deviceorientation', this.onTilt); Object.assign(this.tilt, { live: false, x: 0, y: 0, state: 'off', zero: null }); }
  /** Sensor axes turned to the way the screen is held: x = right, y = towards the player. */
  axes() { const a = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, b = this.tilt.b, g = this.tilt.g; return [g * Math.cos(a) + b * Math.sin(a), b * Math.cos(a) - g * Math.sin(a)]; }
  calibrate() { if (!this.tilt.live) return false; this.tilt.zero = this.axes(); this.tilt.x = this.tilt.y = 0; return true; }
  tiltStep(dt) {
    const t = this.tilt; if (!t.live || !t.zero) return; if (performance.now() - t.last > 3000) { t.live = false; t.state = 'missing'; this.on.tiltLost?.(); return; } const [x, y] = this.axes(), S = this.s, dead = S.get('tiltDead'), max = Math.max(dead + 3, S.get('tiltMax')) / S.get('tiltSens'); let dx = x - t.zero[0], dy = y - t.zero[1]; dy = (dy + 540) % 360 - 180; const d = Math.hypot(dx, dy), m = clamp((d - dead) / Math.max(1, max - dead), 0, 1), k = 1 - Math.exp(-dt * (4 + 26 * (1 - S.get('tiltSmooth')))); t.x += ((d ? dx / d * m : 0) - t.x) * k; t.y += ((d ? dy / d * m : 0) - t.y) * k; if (Math.hypot(t.x, t.y) < .02 && !m) t.x = t.y = 0;
  }
  /** Feet off everything. */
  pedals() { this.pedal = { gas: false, brake: false, hand: false }; this.wheel = 0; }
  /** Driving: [throttle -1..1, steering -1 left..1 right as the world counts it, handbrake]. The stick only steers; thumbs on pedals decide the speed. */
  drive() {
    if (this.blocked) return [0, 0, false]; const K = this.keys, P = this.pedal, k = (a, b) => (K.has(a) || K.has(b) ? 1 : 0), up = k('KeyW', 'ArrowUp'), dn = k('KeyS', 'ArrowDown'), side = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), x = side || clamp(this.x * 1.15, -1, 1);
    // the player's own steering: how much of the lock a push gives, and how fast the wheel runs back when let go
    const c = this.s.get('carCentre'), to = clamp(-Math.sign(x) * Math.abs(x) ** (side ? 1 : 1.45) * this.s.get('carSteer'), -1, 1), back = Math.abs(to) < Math.abs(this.wheel) && to * this.wheel >= 0; this.wheel = back && c < 1 ? to + (this.wheel - to) * Math.exp(-(this.dt || .016) * (1.2 + 12 * c * c)) : to; if (Math.abs(this.wheel) < .004) this.wheel = 0;
    return [(P.gas || up ? 1 : 0) - (P.brake || dn ? 1 : 0), this.wheel, P.hand || K.has('Space')];
  }
  // ---- combined
  clear() { this.pedals(); this.keys.clear(); this.release(); this.camUp?.(); this.looks.clear(); this.sprintBtn = false; this.x = this.y = 0; this.on.cleared?.(); }
  block(v) { if (v && !this.blocked) this.clear(); this.blocked = v; }
  /** Final movement vector: x right, y down the screen (towards the camera), length 0..1. */
  update(dt) {
    this.dt = dt; let x = 0, y = 0; if (this.blocked) { this.x = this.y = 0; this.sprint = false; if (this.tilt.live) this.tiltStep(dt); return; } const K = this.keys, d = (a, b) => (K.has(a) || K.has(b) ? 1 : 0); x = d('KeyD', 'ArrowRight') - d('KeyA', 'ArrowLeft'); y = d('KeyS', 'ArrowDown') - d('KeyW', 'ArrowUp'); if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; if (K.has('AltLeft')) { x *= .4; y *= .4; } }
    else if (this.stick.id !== null) { x = this.stick.x; y = this.stick.y; } else if (this.s.get('move') === 'tilt') { this.tiltStep(dt); x = this.tilt.x; y = this.tilt.y; } this.x = x; this.y = y; this.sprint = this.sprintBtn || K.has('ShiftLeft') || K.has('ShiftRight');
  }
  get size() { return Math.hypot(this.x, this.y); }
}
