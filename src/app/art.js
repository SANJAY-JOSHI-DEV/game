// Small pictures of things one can build, drawn once from boxes seen from above one corner. No files to load.
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), tone = (c, k) => `rgb(${hex(c).map(v => Math.min(255, Math.round(v * k))).join()})`;
const WOOD = '#a8743f', LOG = '#7d5230', STONE = '#9a978e', TILE = '#8e4a35', GLASS = '#8fc3cf', EARTH = '#6f8a3f', GLOW = '#ffcf6b', IRON = '#5c646a';
/** Boxes are [x, y, z, width, height, depth, colour, lines]: lines 'h' boards, 'v' posts, 'b' blocks. y is up. */
function iso(boxes, W = 92, H = 64) {
  const c = document.createElement('canvas'), q = 2; c.width = W * q; c.height = H * q; const x = c.getContext('2d'), a = .5, P = (X, Y, Z) => [(X - Z) * .866, (X + Z) * a - Y];
  let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const [X, Y, Z, w, h, d] of boxes) for (const u of [0, 1]) for (const v of [0, 1]) for (const s of [0, 1]) { const p = P(X + u * w, Y + v * h, Z + s * d); l = Math.min(l, p[0]); r = Math.max(r, p[0]); t = Math.min(t, p[1]); b = Math.max(b, p[1]); }
  const k = Math.min((W - 6) / (r - l), (H - 6) / (b - t)) * q, ox = c.width / 2 - (l + r) / 2 * k, oy = c.height / 2 - (t + b) / 2 * k, T = (X, Y, Z) => { const p = P(X, Y, Z); return [ox + p[0] * k, oy + p[1] * k]; };
  const face = (pts, col, clear) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); x.globalAlpha = clear ? .72 : 1; x.fillStyle = col; x.fill(); x.lineWidth = .7; x.strokeStyle = col; x.stroke(); x.globalAlpha = 1; };
  const lerp = (p, s, u) => [p[0] + (s[0] - p[0]) * u, p[1] + (s[1] - p[1]) * u], seam = (A, B, C, D, n, m, bond) => { x.strokeStyle = 'rgba(20,12,6,.42)'; x.lineWidth = 1.1; x.beginPath(); for (let i = 1; i < n; i++) { x.moveTo(...lerp(A, D, i / n)); x.lineTo(...lerp(B, C, i / n)); } for (let j = 0; j < (bond ? n : 1); j++) for (let i = 1; i < m + (bond && j % 2 ? 1 : 0); i++) { const u = (i - (bond && j % 2 ? .5 : 0)) / m, y0 = bond ? j / n : 0, y1 = bond ? (j + 1) / n : 1; x.moveTo(...lerp(lerp(A, D, y0), lerp(B, C, y0), u)); x.lineTo(...lerp(lerp(A, D, y1), lerp(B, C, y1), u)); } x.stroke(); };
  for (const [X, Y, Z, w, h, d, col, L] of [...boxes].sort((p, s) => (p[0] + p[2] + p[1] * 1.01 + (p[3] + p[5]) * .01) - (s[0] + s[2] + s[1] * 1.01 + (s[3] + s[5]) * .01))) {
    const glass = col === GLASS, A = T(X, Y + h, Z + d), B = T(X + w, Y + h, Z + d), C = T(X + w, Y, Z + d), D = T(X, Y, Z + d), E = T(X + w, Y + h, Z), F = T(X + w, Y, Z), G = T(X, Y + h, Z); if (col === GLOW) { x.shadowColor = GLOW; x.shadowBlur = 16 * q; }
    face([A, B, C, D], tone(col, .92), glass); face([B, E, F, C], tone(col, .58), glass); face([G, E, B, A], tone(col, 1.32), glass); x.shadowBlur = 0; const rows = Math.max(1, Math.round(h * (L === 'b' ? 2 : 3))), n = s => Math.max(1, Math.round(s * (L === 'b' ? 1.2 : 3)));
    if (L === 'h' || L === 'b') { seam(A, B, C, D, rows, L === 'b' ? n(w) : 1, L === 'b'); seam(B, E, F, C, rows, L === 'b' ? n(d) : 1, L === 'b'); } if (L === 'v') { seam(A, B, C, D, 1, n(w)); seam(B, E, F, C, 1, n(d)); }
  }
  return c;
}
const ITEM = { planks: [WOOD, 'h'], cobble: [STONE, 'b'], glass: [GLASS], slab: [WOOD, '', 1, .5, 1], stairs: [WOOD, '', 1, .6, 1], door: [LOG, 'v', 1, 1, .2], fence: [LOG, '', .3, 1, .3], ladder: [LOG, 'h', .8, 1, .16], lantern: [GLOW, '', .5, .6, .5] };
const kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); const c = kept.get(k), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); o.setAttribute('aria-hidden', 'true'); return o; };
/** A ready part, from its cells [x, y, z, item]. */
export const partArt = (id, cells) => once(`p.${id}`, () => { const full = new Set(cells.map(c => c.slice(0, 3).join())), out = []; for (const [x, y, z, item] of cells) { const [col, lines, w = 1, h = 1, d = 1] = ITEM[item] || ITEM.planks; /* hidden inside: not drawn */ if (w === 1 && d === 1 && h === 1 && full.has([x, y + 1, z].join()) && full.has([-x - 1, y, 0].join()) && full.has([x, y, z - 1].join()) && full.has([x + 1, y, z].join())) continue; out.push([x + (1 - w) / 2, y, -z + (1 - d) / 2, w, h, d, col, lines]); } return iso(out); });
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** The free-form pieces of the wall builder. */
const KIND = {
  fence: () => [...range(4, i => [i * 1.5, 0, 0, .26, 1.4, .26, LOG]), [0, .45, .08, 4.7, .16, .12, WOOD], [0, .95, .08, 4.7, .16, .12, WOOD]],
  palisade: () => range(8, i => [i * .6, 0, 0, .54, 2.5 + (i % 2) * .22, .54, i % 2 ? '#8a5c37' : LOG]),
  wall: () => [[0, 0, 0, 4.4, 2.3, .9, STONE, 'b'], ...range(3, i => [i * 1.75, 2.3, 0, .9, .5, .9, STONE])],
  gate: () => [[0, 0, 0, .7, 2.9, .7, STONE, 'b'], [.7, 0, .24, 1.4, 2.2, .2, LOG, 'v'], [2.12, 0, .24, 1.4, 2.2, .2, LOG, 'v'], [3.5, 0, 0, .7, 2.9, .7, STONE, 'b'], [.4, 2.3, .12, 3.4, .5, .45, WOOD]],
  tower: () => [[0, 0, 0, 2, 3.7, 2, STONE, 'b'], [-.22, 3.7, -.22, 2.44, .4, 2.44, STONE], ...[[-.22, -.22], [1.66, -.22], [-.22, 1.66], [1.66, 1.66], [.72, 1.66], [1.66, .72]].map(([x, z]) => [x, 4.1, z, .56, .5, .56, STONE])],
  house: () => [[0, 0, 0, 3, 1.9, 2.4, WOOD, 'h'], [1.1, 0, 2.4, .8, 1.3, .06, LOG, 'v'], [3, .7, .8, .05, .7, .8, GLASS], [-.25, 1.9, -.25, 3.5, .35, 2.9, TILE], [.1, 2.25, .2, 2.8, .35, 2, TILE], [.6, 2.6, .65, 1.8, .3, 1.1, TILE]],
  floor: () => range(5, i => [0, 0, i * .8, 4, .24, .76, i % 2 ? WOOD : '#b9834b']),
  lamp: () => [[.35, 0, .35, .3, 2.6, .3, IRON], [0, 0, 0, 1, .25, 1, STONE], [.12, 2.6, .12, .76, .8, .76, GLOW], [0, 3.4, 0, 1, .18, 1, IRON]],
};
export const kindArt = k => once(`k.${k}`, () => iso((KIND[k] || KIND.wall)()));
