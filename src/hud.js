// Hindi HUD: standings, clock, round minimap, full map, messages.
import { PLAYER } from './render/shared.js';
import { riverX, pathDist, forestDensity, HUT, YARD, FIELD, HALF } from './core/world.js';
const $ = id => document.getElementById(id);
export const pct = v => (v < 10 ? v.toFixed(1) : Math.round(v)) + '%';
export class Hud {
  constructor(field) {
    const c = this.base = document.createElement('canvas'); c.width = c.height = FIELD; const x = c.getContext('2d'), d = x.createImageData(FIELD, FIELD), w = FIELD + 1;
    for (let j = 0, i = 0; j < FIELD; j++) for (let k = 0; k < FIELD; k++, i++) {
      const q = j * w + k, h = field.H[q], s = Math.max(.55, Math.min(1.35, 1 + (h - field.H[q + 1] + h - field.H[q + w]) * .55)), r = field.C[q * 4] / 255, f = field.C[q * 4 + 1] / 255, b = field.C[q * 4 + 2] / 255, on = field.playable[i] ? 1 : .55;
      let p = h < 0 ? [52, 92, 104] : [92 + r * 78 - f * 40 + b * 30, 112 + r * 26 - f * 38, 58 + r * 44 - f * 22 + b * 50]; if (h < 0) d.data.set([...p, 255], i * 4); else d.data.set([p[0] * s * on, p[1] * s * on, p[2] * s * on, 255], i * 4);
    }
    x.putImageData(d, 0, 0); this.over = document.createElement('canvas'); this.over.width = this.over.height = FIELD; this.ox = this.over.getContext('2d'); this.od = this.ox.createImageData(FIELD, FIELD); this.rgb = PLAYER.map(p => [1, 3, 5].map(i => parseInt(p.css.substr(i, 2), 16))); this.t = 0;
  }
  land(owner) { const d = this.od.data; for (let i = 0; i < owner.length; i++) { const o = owner[i], q = i * 4; if (o) { const c = this.rgb[o - 1]; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 165; } else d[q + 3] = 0; } this.ox.putImageData(this.od, 0, 0); }
  draw(cv, sim, me, trails, span, yaw) {
    const x = cv.getContext('2d'), S = cv.width, k = S / span; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#2a3324'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); if (yaw !== null) { x.rotate(yaw - Math.PI); x.scale(k, k); x.translate(-me.x, -me.z); } else x.scale(k, k);
    x.drawImage(this.base, -HALF, -HALF); x.drawImage(this.over, -HALF, -HALF); x.lineWidth = Math.max(1.4, 2.2 / k); x.lineCap = x.lineJoin = 'round';
    for (const [id, t] of trails) if (t.state === 1 && t.pts.length > 1) { x.strokeStyle = PLAYER[id - 1].css; x.beginPath(); t.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
    for (const r of sim.runners) { x.save(); x.translate(r.x, r.z); x.rotate(-r.dir); const s = (r === me ? 8.5 : 6.5) / k; x.fillStyle = PLAYER[r.id - 1].css; x.strokeStyle = '#fff'; x.lineWidth = 1.6 / k; x.beginPath(); x.moveTo(0, s); x.lineTo(s * .72, -s * .75); x.lineTo(0, -s * .35); x.lineTo(-s * .72, -s * .75); x.closePath(); x.fill(); x.stroke(); x.restore(); }
  }
  update(dt, sim, me, trails, yaw, force) {
    this.t += dt; if (this.t < .1 && !force) return; this.t = 0; this.draw($('mini'), sim, me, trails, 120, yaw); if (!$('mapv').hidden) this.draw($('big'), sim, me, trails, 470, null);
    const s = Math.ceil(sim.left), c = `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; if (c !== this.c) $('clock').textContent = this.c = c;
    const l = this.ranking(sim), key = l.map(r => r.id + pct(r.p)).join(); if (key !== this.k) { this.k = key; $('rank').replaceChildren(...l.map(r => this.li(r, r.id === me.id))); }
  }
  ranking(sim) { return sim.runners.map(r => ({ id: r.id, p: sim.t.percent(r.id) })).sort((a, b) => b.p - a.p); }
  li(r, me) { const e = document.createElement('li'), P = PLAYER[r.id - 1]; e.className = me ? 'me' : ''; e.style.setProperty('--c', P.css); e.style.setProperty('--w', Math.min(100, r.p) + '%'); const s = document.createElement('span'), b = document.createElement('b'); s.textContent = me ? 'आप' : P.name; b.textContent = pct(r.p); e.append(s, b); return e; }
  say(t, ms = 2200) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(this.h); this.h = setTimeout(() => m.classList.remove('on'), ms); }
}
export { $ };
