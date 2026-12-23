// Item pictures for the hotbar and bag, drawn from the same surfaces the world uses.
import { INFO } from '../../core/blocks.js';
import { ITEMS, placed } from '../../core/craft/items.js';
import { layerOf, shapeOf } from '../../render/blocks.js';
import { atlas, L, S } from './textures.js';
const N = 96, cache = new Map();
/** Pictures for the tool bar under the thumbs; the empty hand stays a line drawing. */
export const BAR_ART = { axe: 'axe_iron', pick: 'pick_iron', spade: 'shovel_iron', hammer: 'hammer', blocks: 'grass' };
let albedo = null;
export const ready = () => atlas().then(a => { albedo = a.albedo; });
/** Draws the part of a surface onto a parallelogram: origin, edge along u, edge along v. */
function face(x, img, src, o, u, v, shade) {
  const [sx, sy, sw, sh] = src; if (sw < 1 || sh < 1) return; x.save(); x.setTransform(u[0] / sw, u[1] / sw, v[0] / sh, v[1] / sh, o[0], o[1]); x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh); if (shade) { x.fillStyle = `rgba(8,10,16,${shade})`; x.fillRect(0, 0, sw, sh); } x.restore();
}
/** A block seen from above one corner: left face +z, right face +x, lid. */
function iso(x, item) {
  const t = placed(item, 0), boxes = shapeOf(t, 0, 0, 0, item === 'fence' ? (a, b, c) => a !== 0 : null), k = N * .43, P = (X, Y, Z) => [N / 2 + (X - Z) * k, N * .5 + (X + Z - 1) * k * .5 - (Y - .5) * k * 1.05];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], list = item === 'door' ? [...boxes, ...boxes.map(q => [q[0], 1, q[2], q[3], 2, q[5]])] : boxes, tall = item === 'door';
  const Q = tall ? (X, Y, Z) => { const p = P(X, Y / 2, Z); return [N / 2 + (p[0] - N / 2) * .7, p[1]]; } : P;
  for (const q of [...list].sort((a, b) => (a[0] + a[2] + a[1] * 2) - (b[0] + b[2] + b[1] * 2))) {
    const [x0, y0, z0, x1, y1, z1] = q, up = tall && y0 >= 1, f0 = y => tall ? y - (up ? 1 : 0) : y;
    const src = (a, b, c, d) => [a * S, b * S, (c - a) * S, (d - b) * S];
    face(x, albedo[q[6] ? L[q[6]] : layerOf(t, 2, up)], src(x0, 1 - f0(y1), x1, 1 - f0(y0)), Q(x0, y1, z1), sub(Q(x1, y1, z1), Q(x0, y1, z1)), sub(Q(x0, y0, z1), Q(x0, y1, z1)), .2);
    face(x, albedo[q[6] ? L[q[6]] : layerOf(t, 0, up)], src(1 - z1, 1 - f0(y1), 1 - z0, 1 - f0(y0)), Q(x1, y1, z1), sub(Q(x1, y1, z0), Q(x1, y1, z1)), sub(Q(x1, y0, z1), Q(x1, y1, z1)), .42);
    face(x, albedo[q[6] ? L[q[6]] : layerOf(t, 4, up)], src(x0, z0, x1, z1), Q(x0, y1, z0), sub(Q(x1, y1, z0), Q(x0, y1, z0)), sub(Q(x0, y1, z1), Q(x0, y1, z0)), 0);
  }
}
const poly = (x, pts, fill, stroke = 'rgba(10,8,6,.85)', w = 3) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.closePath(); x.fillStyle = fill; x.fill(); x.strokeStyle = stroke; x.lineWidth = w; x.lineJoin = 'round'; x.stroke(); };
const stickShape = (x, a, b, c, d) => { x.lineCap = 'round'; x.strokeStyle = '#2b1c0e'; x.lineWidth = 11; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.strokeStyle = '#9a6d3a'; x.lineWidth = 6.5; x.stroke(); x.strokeStyle = 'rgba(255,230,180,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 1.5, b - 1.5); x.lineTo(c - 1.5, d - 1.5); x.stroke(); };
/** Tool heads: own shapes, on a diagonal handle. */
function tool(x, kind, tier) {
  const m = x.createLinearGradient(20, 10, 76, 60), c = [null, ['#d9a867', '#7a5128'], ['#c3c7c9', '#5f6568'], ['#f4f7fa', '#7d8a96']][tier]; m.addColorStop(0, c[0]); m.addColorStop(1, c[1]); stickShape(x, 20, 80, 64, 32);
  if (kind === 'pick') poly(x, [[30, 14], [54, 12], [74, 22], [84, 44], [86, 62], [76, 46], [66, 34], [52, 24]], m);
  else if (kind === 'hammer') poly(x, [[50, 22], [62, 8], [90, 32], [80, 46], [70, 40], [64, 44], [54, 34], [58, 30]], m);
  else if (kind === 'axe') poly(x, [[52, 20], [66, 8], [84, 18], [90, 40], [76, 52], [72, 40], [64, 33], [56, 34]], m);
  else poly(x, [[56, 30], [62, 16], [76, 8], [88, 20], [80, 34], [66, 40]], m);
  poly(x, [[58, 30], [66, 24], [72, 32], [64, 40]], '#4a3420', 'rgba(10,8,6,.8)', 2);
}
const LUMP = { coal: ['#4a4d55', '#141518'], raw_iron: ['#e0b594', '#8a5a40'], raw_gold: ['#ffe27a', '#a5700f'] }, BAR = { iron: ['#f2f5f8', '#8d98a2'], gold: ['#ffe588', '#b8860f'] };
function draw(item) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), t = ITEMS[item] || {};
  if (item === 'hammer') tool(x, 'hammer', 2); else if (t.tool) tool(x, t.tool, t.tier);
  else if (item === 'stick') { stickShape(x, 26, 74, 66, 20); stickShape(x, 40, 82, 74, 40); }
  else if (LUMP[item]) { const [a, b] = LUMP[item]; for (const [u, v, r] of [[36, 56, 24], [62, 50, 22], [50, 34, 18]]) { const g = x.createRadialGradient(u - r * .4, v - r * .4, 2, u, v, r); g.addColorStop(0, a); g.addColorStop(1, b); poly(x, Array.from({ length: 7 }, (_, i) => { const q = i / 7 * 6.283 + u, e = r * (.8 + ((i * 7 + v) % 5) / 12); return [u + Math.cos(q) * e, v + Math.sin(q) * e]; }), g, 'rgba(0,0,0,.7)', 2.5); } }
  else if (BAR[item]) { const [a, b] = BAR[item]; for (const [u, v] of [[8, 46], [30, 24]]) { poly(x, [[u + 12, v], [u + 56, v + 4], [u + 46, v + 18], [u + 2, v + 14]], a); poly(x, [[u + 2, v + 14], [u + 46, v + 18], [u + 46, v + 34], [u + 6, v + 30]], b); poly(x, [[u + 46, v + 18], [u + 56, v + 4], [u + 56, v + 18], [u + 46, v + 34]], b); } }
  else if (item === 'ladder') { x.lineCap = 'round'; for (const a of [26, 70]) stickShape(x, a, 86, a, 10); for (const b of [22, 40, 58, 76]) stickShape(x, 28, b, 68, b); }
  else if (FOODS[item]) FOODS[item](x);
  else if (placed(item, 0) && albedo) iso(x, item);
  return c.toDataURL();
}
const blob = (x, u, v, rx, ry, a, b, turn = 0) => { const g = x.createRadialGradient(u - rx * .35, v - ry * .45, 2, u, v, Math.max(rx, ry)); g.addColorStop(0, a); g.addColorStop(1, b); x.beginPath(); x.ellipse(u, v, rx, ry, turn, 0, 6.3); x.fillStyle = g; x.fill(); x.strokeStyle = 'rgba(10,8,6,.8)'; x.lineWidth = 2.5; x.stroke(); };
const meat = (x, a, b, fat) => { blob(x, 50, 50, 32, 22, a, b, -.5); blob(x, 40, 56, 9, 7, fat, b, -.5); stickShape(x, 70, 36, 82, 22); blob(x, 83, 21, 7, 7, '#fffdf4', '#b9b2a0'); };
const FOODS = {
  berries: x => { stickShape(x, 48, 14, 52, 36); for (const [u, v] of [[34, 52], [60, 46], [48, 68], [68, 66], [30, 72]]) blob(x, u, v, 13, 13, '#ff7a86', '#8c0f24'); },
  mushroom: x => { blob(x, 50, 66, 13, 22, '#fff8ea', '#c3ae8a'); blob(x, 50, 40, 34, 21, '#f08a5a', '#8e2f14'); for (const [u, v] of [[36, 36], [55, 30], [66, 44]]) blob(x, u, v, 5, 4, '#fff', '#e8d8c0'); },
  meat_raw: x => meat(x, '#ff9c9c', '#a8283a', '#ffe1d6'), meat_cooked: x => meat(x, '#d99a58', '#6b3414', '#f1c58a'),
  hide: x => poly(x, [[20, 24], [36, 30], [50, 18], [66, 30], [80, 22], [74, 46], [86, 68], [66, 66], [52, 82], [38, 68], [14, 72], [26, 48]], '#b1824f'),
  string: x => { x.strokeStyle = '#efe7d3'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 19, r = 8 + i / 60 * 24; x.lineTo(48 + Math.cos(a) * r, 50 + Math.sin(a) * r * .7); } x.stroke(); },
  backpack: x => { poly(x, [[24, 34], [34, 20], [62, 20], [72, 34], [74, 82], [22, 82]], '#3f6e4c'); poly(x, [[32, 54], [64, 54], [62, 76], [34, 76]], '#2f5239'); stickShape(x, 40, 20, 40, 44); stickShape(x, 56, 20, 56, 44); },
};
/** Data URL of an item's picture, or '' until the surfaces have loaded. */
export function icon(item) { let u = cache.get(item); if (u) return u; if (!albedo) return ''; cache.set(item, u = draw(item)); return u; }
