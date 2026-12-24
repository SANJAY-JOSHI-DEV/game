// Where every on-screen control sits, how big and how clear it is, and the screen on which players arrange them.
// Upright and sideways are saved separately. Offsets are kept for the right-handed layout and mirrored for the left-handed one.
import { h, icon, slider } from './dom.js';
/** id, name, may be hidden, mirrored by the left-handed layout, reacts to touch */
const PARTS = [['stick', 'Walk stick', 0, 1, 1], ['run', 'Sprint', 1, 1, 1], ['low', 'Crouch', 1, 1, 1], ['cam', 'Camera stick', 1, 1, 1], ['act', 'Action', 0, 1, 1], ['jump', 'Jump', 1, 1, 1], ['place', 'Place block', 0, 1, 1], ['dig', 'Break block', 0, 1, 1], ['down', 'Fly down', 0, 1, 1], ['hot', 'Block bar', 0, 0, 1], ['blockmenu', 'Block menu', 0, 1, 1], ['build', 'Build and Break', 1, 1, 1], ['car', 'Get in', 0, 1, 1], ['gas', 'Gas', 0, 1, 1], ['brake', 'Brake', 0, 1, 1], ['hand', 'Handbrake', 1, 1, 1], ['exit', 'Get out', 0, 1, 1], ['horn', 'Horn', 1, 1, 1], ['speed', 'Speed', 1, 0, 0], ['take', 'Take over', 0, 1, 1], ['talk', 'Talk', 1, 0, 1], ['bar', 'Tool bar', 0, 0, 1], ['map', 'Map and name', 0, 0, 1], ['menu', 'Menu buttons', 0, 0, 1], ['zoom', 'Zoom and full screen', 1, 0, 1], ['mats', 'Wood and stone', 1, 0, 0], ['goal', 'Goal', 1, 0, 0], ['feed', 'Messages', 1, 0, 0]].map(([id, name, hide, flip, tap]) => ({ id, name, hide, flip, tap }));
const each = (ids, v) => Object.fromEntries(ids.map(i => [i, v]));
export const LOOKS = {
  standard: ['Standard', () => ({})],
  large: ['Large', way => way === 'tall' && innerWidth < 350 ? { act: { s: 1.06, y: -4 }, gas: { s: 1.05 } } : ({ stick: { s: 1.1 }, run: { s: 1.14, x: 8, y: -12 }, horn: { s: 1.1, x: 8, y: -14 }, low: { s: 1.12, x: -2, y: -16 }, act: { s: 1.12, x: 2, y: -10 }, build: { s: 1.1, x: -8, y: -10 }, jump: { s: 1.1, x: -6 }, gas: { s: 1.12 }, brake: { s: 1.12, x: -12 }, hand: { s: 1.1, x: -8, y: -10 }, ...way === 'wide' ? { car: { x: -14, y: -4 } } : { car: { x: -8, y: -14 }, take: { y: -14 } } })],
  small: ['Small', () => ({ ...each(['run', 'low', 'jump', 'build', 'act', 'cam', 'place', 'dig', 'down', 'car', 'gas', 'brake', 'hand', 'exit', 'horn'], { s: .84 }), stick: { s: .86 }, bar: { s: .88 }, map: { s: .84 }, menu: { s: .92 } })],
  clear: ['Clear', () => ({ ...each(['stick', 'run', 'low', 'cam', 'jump', 'build', 'act', 'place', 'dig', 'gas', 'brake', 'hand', 'horn'], { a: .5 }), ...each(['bar', 'map', 'menu', 'mats'], { a: .7 }), ...each(['zoom', 'goal'], { h: 1 }) })],
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), round = v => Math.round(v * 100) / 100;

export class Layout {
  /** els: id → list of elements; hud: their parent; on(editing) tells the game to stop reading input. */
  constructor(set, els, hud, on) { this.s = set; this.els = els; this.hud = hud; this.on = on; this.open = false; }
  get way() { return innerWidth > innerHeight ? 'wide' : 'tall'; }
  get now() { return this.s.layout[this.way] ||= {}; }
  /** Puts every control in its place. Anything that would end up off the screen is pulled back in. */
  apply() {
    const L = this.now, left = this.s.get('left'); this.hud.classList.toggle('editing', this.open);
    for (const { id, flip } of PARTS) for (const e of this.els[id]) {
      const p = L[id] || {}, k = left && flip ? -1 : 1; let x = (p.x || 0) * k, y = p.y || 0; e.style.scale = p.s && p.s !== 1 ? p.s : ''; if (p.a !== undefined && p.a < 1) e.style.setProperty('--o', p.a); else e.style.removeProperty('--o'); e.classList.toggle('gone', !!p.h); const put = () => { e.at = [x, y]; e.style.translate = x || y ? `${x}px ${y}px` : ''; }; put(); if (!p.x && !p.y && !(p.s > 1)) continue;
      const b = e.getBoundingClientRect(); if (!b.width) continue; const m = 2, dx = b.left < m ? m - b.left : b.right > innerWidth - m ? innerWidth - m - b.right : 0, dy = b.top < m ? m - b.top : b.bottom > innerHeight - m ? innerHeight - m - b.bottom : 0; if (dx || dy) { x += dx; y += dy; put(); }
    }
    if (this.open) this.frames();
  }
  // ---- editor
  edit() {
    if (this.open) return; this.open = true; this.back = []; this.was = this.hud.classList.contains('driving'); const root = document.documentElement; this.wasBuild = root.classList.contains('crafting'); this.pick = this.was ? 'gas' : this.wasBuild ? 'place' : 'act'; this.on(true); this.first = JSON.stringify(this.s.layout); this.boxes = {};
    this.root = h('div', { id: 'edit' }, this.gx = h('i.guide.gx'), this.gy = h('i.guide.gy')); for (const p of PARTS) { const b = this.boxes[p.id] = h('button.part', { type: 'button', 'aria-label': p.name }, h('span', {}, p.name)); this.drag(b, p); this.root.append(b); }
    this.root.append(this.panel = h('div.epanel', { role: 'dialog', 'aria-label': 'Edit buttons' })); document.body.append(this.root); this.apply(); this.draw();
  }
  close(keep = true) { if (!this.open) return; this.open = false; if (!keep) this.s.layout = JSON.parse(this.first); this.s.save(); this.root.remove(); this.root = null; this.hud.classList.toggle('driving', this.was); document.documentElement.classList.toggle('crafting', this.wasBuild); this.apply(); this.on(false); }
  mark() { this.back.push(JSON.stringify(this.now)); if (this.back.length > 40) this.back.shift(); }
  change(id, v) { const L = this.now, p = L[id] = { ...L[id], ...v }; for (const k of ['x', 'y', 'h']) if (!p[k]) delete p[k]; if (p.s === 1) delete p.s; if (p.a === 1) delete p.a; if (!Object.keys(p).length) delete L[id]; this.apply(); }
  shown(id) { return this.els[id].filter(e => getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect()).find(b => b.width) || null; }
  /** Shows the walking or the driving buttons while arranging them. */
  mode(v) { const car = v === true || v === 'drive', build = v === 'build'; this.hud.classList.toggle('driving', car); document.documentElement.classList.toggle('crafting', build); this.pick = car ? 'gas' : build ? 'place' : 'act'; this.apply(); this.draw(); }
  /** Outlines follow the real controls; red ones cover each other. */
  frames() {
    if (!this.root) return; const R = {}; for (const { id, tap } of PARTS) { const b = this.shown(id), o = this.boxes[id]; o.hidden = !b; if (!b) continue; const w = Math.max(44, b.width), t = Math.max(tap ? 44 : 30, b.height); Object.assign(o.style, { left: `${b.left + b.width / 2 - w / 2}px`, top: `${b.top + b.height / 2 - t / 2}px`, width: `${w}px`, height: `${t}px` }); o.classList.toggle('sel', this.pick === id); o.classList.toggle('out', !!this.now[id]?.h); if (tap && !this.now[id]?.h) R[id] = b; }
    const bad = new Set(), I = Object.keys(R); for (let i = 0; i < I.length; i++) for (let j = i + 1; j < I.length; j++) { const a = R[I[i]], b = R[I[j]], x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 0 && y > 0 && x * y > .16 * Math.min(a.width * a.height, b.width * b.height)) bad.add(I[i]).add(I[j]); }
    for (const { id } of PARTS) this.boxes[id].classList.toggle('clash', bad.has(id)); this.bad = bad.size; if (this.note) { this.note.textContent = bad.size ? 'Red buttons cover each other.' : 'Drag any button.'; this.note.classList.toggle('bad', !!bad.size); }
  }
  drag(box, part) {
    let d = null; box.addEventListener('pointerdown', q => { q.preventDefault(); try { box.setPointerCapture(q.pointerId); } catch { /* synthetic */ } this.mark(); const e = this.els[part.id].find(e => e.getBoundingClientRect().width), at = e.at || [0, 0]; d = { x: q.clientX - at[0], y: q.clientY - at[1], ox: q.clientX, oy: q.clientY, moved: false }; if (this.pick !== part.id) { this.pick = part.id; this.draw(); } this.frames(); });
    box.addEventListener('pointermove', q => {
      if (!d) return; if (!d.moved && Math.hypot(q.clientX - d.ox, q.clientY - d.oy) < 4) return; d.moved = true; this.root.classList.add('moving'); const k = this.s.get('left') && part.flip ? -1 : 1, b = this.shown(part.id), e = this.els[part.id].find(e => e.getBoundingClientRect().width), at = e.at || [0, 0]; let x = clamp(q.clientX - d.x, at[0] - b.left + 2, at[0] + innerWidth - b.right - 2), y = clamp(q.clientY - d.y, at[1] - b.top + 2, at[1] + innerHeight - b.bottom - 2);
      // Lines up with the middle of another control when close to it.
      const cx = b.left + b.width / 2 + x - at[0], cy = b.top + b.height / 2 + y - at[1]; let gx = null, gy = null; for (const o of PARTS) { if (o.id === part.id || !o.tap) continue; const c = this.shown(o.id); if (!c) continue; const mx = c.left + c.width / 2, my = c.top + c.height / 2; if (gx === null && Math.abs(mx - cx) < 5) { x += mx - cx; gx = mx; } if (gy === null && Math.abs(my - cy) < 5) { y += my - cy; gy = my; } } this.gx.style.left = gx === null ? '-9px' : gx + 'px'; this.gy.style.top = gy === null ? '-9px' : gy + 'px'; this.change(part.id, { x: Math.round(x * k), y: Math.round(y) });
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(n, () => { if (!d) return; if (!d.moved) this.back.pop(); d = null; this.gx.style.left = this.gy.style.top = '-9px'; this.root.classList.remove('moving'); this.s.save(); this.draw(); }); box.addEventListener('keydown', e => { const m = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; if (!m) return; e.preventDefault(); e.stopPropagation(); this.mark(); this.pick = part.id; const p = this.now[part.id] || {}; this.change(part.id, { x: (p.x || 0) + m[0], y: (p.y || 0) + m[1] }); });
  }
  draw() {
    const part = PARTS.find(p => p.id === this.pick), p = this.now[part.id] || {};
    const slide = (label, key, min, max) => { const o = h('output', {}, Math.round((p[key] ?? 1) * 100) + '%'), i = slider({ min, max, step: .05, value: p[key] ?? 1, 'aria-label': `${label} of ${part.name}` }, v => { this.change(part.id, { [key]: round(v) }); o.textContent = Math.round(v * 100) + '%'; }); i.addEventListener('pointerdown', () => this.mark()); i.addEventListener('change', () => { this.s.save(); this.place(); }); return h('label.pull', {}, h('span', {}, label, o), i); };
    const b = (n, l, f, off, tag = 'button.chip') => { const e = h(tag, { type: 'button', disabled: off, onclick: () => { if (performance.now() - (this.hit || -1e3) > 600) f(); } }, n && icon(n), h('span', {}, l)); e.addEventListener('pointerup', () => { if (e.disabled) return; this.hit = performance.now(); f(); }); return e; }; // acts on release: browsers may swallow the click right after a quick drag
    const car = this.hud.classList.contains('driving'), now = car ? 'drive' : document.documentElement.classList.contains('crafting') ? 'build' : 'walk'; this.note = h('p.tell', { role: 'status' });
    const more = h('div.more', { hidden: !this.wide }, h('div.seg', { role: 'group', 'aria-label': 'Which buttons' }, [['Walking', 'walk'], ['Driving', 'drive'], ['Building', 'build']].map(([l, v]) => { const e = b(null, l, () => { if (now !== v) this.mode(v); }, false, 'button'); e.setAttribute('aria-pressed', v === now); return e; })), h('div.strip', { role: 'group', 'aria-label': 'Ready-made layouts' }, Object.values(LOOKS).map(([l, f]) => b(null, l, () => { this.mark(); this.s.layout[this.way] = f(this.way); this.s.save(); this.apply(); this.draw(); }))));
    this.panel.replaceChildren(h('div.ebar', {}, h('div.what', {}, h('b', {}, part.name), this.note), slide('Size', 's', .6, 1.6), slide('Clarity', 'a', .2, 1), h('div.keys', {}, b(p.h ? 'eye' : 'hide', p.h ? 'Show' : 'Hide', () => { this.mark(); this.change(part.id, { h: p.h ? 0 : 1 }); this.s.save(); this.draw(); }, !part.hide), b('undo', 'Undo', () => { const o = this.back.pop(); if (!o) return; this.s.layout[this.way] = JSON.parse(o); this.s.save(); this.apply(); this.draw(); }, !this.back.length), b('turn', 'Reset', () => { this.mark(); delete this.now[part.id]; this.s.save(); this.apply(); this.draw(); }, !this.now[part.id]), this.moreB = b('layers', 'Sets', () => { this.wide = !this.wide; this.draw(); }), b('arrowsV', 'Move', () => { this.panel.dataset.at = this.panel.dataset.at === 'bottom' ? 'top' : 'bottom'; })), h('button.btn.go', { type: 'button', onclick: () => this.close() }, 'Done')), more); this.moreB.setAttribute('aria-expanded', !!this.wide); this.frames(); this.place();
  }
  /** The bar goes where the chosen button is not: it stays at its edge as long as it can, then changes to the other one. */
  place() {
    const P = this.panel, b = this.shown(this.pick); if (!P) return; const tall = P.offsetHeight + 20, at = v => v === 'top' ? [0, tall] : [innerHeight - tall, innerHeight], over = v => { if (!b) return 0; const [y0, y1] = at(v), w = P.offsetWidth / 2 + 8, m = innerWidth / 2; return b.right < m - w || b.left > m + w ? 0 : Math.max(0, Math.min(y1, b.bottom) - Math.max(y0, b.top)); }, was = P.dataset.at || 'top', other = was === 'top' ? 'bottom' : 'top'; P.dataset.at = over(was) > over(other) ? other : was;
  }
}
