// Block surfaces: photographs that ship with the game, plus surfaces drawn here. One layer each, with a normal map.
/** Pixels across a layer: 512 where the phone can carry it, 256 on the low preset and small phones. Drawing is laid out on a T-wide grid either way. */
export const S = typeof location !== 'undefined' && (/[?&]q=low/.test(location.search) || navigator.deviceMemory <= 4) ? 256 : 512;
const T = 256;
/** name: [metres per repeat, roughness, metalness, glow, relief] */
export const LAYERS = {
  planks: [1, .78, 0, 0, 1], planks_dark: [1, .72, 0, 0, 1], planks_pale: [1, .76, 0, 0, 1], bark: [1, .95, 0, 0, 1.4], bark_pine: [1, .95, 0, 0, 1.5], log_end: [1, .8, 0, 0, .8],
  stone: [2, .86, 0, 0, 1.2], brick: [2, .84, 0, 0, 1.2], plaster: [2, .9, 0, 0, .7], roof: [2.6, .68, 0, 0, 1.3], thatch: [1.5, .95, 0, 0, 1.2], glass: [1, .06, .1, 0, .2], lamp: [1, .35, 0, 1, .5],
  dirt: [2, .96, 0, 0, 1.2], grass_top: [2, .95, 0, 0, 1], grass_side: [1, .95, 0, 0, 1], sand: [2, .93, 0, 0, .8], gravel: [1, .92, 0, 0, 1.6], cobble: [2, .86, 0, 0, 1.4], mossy: [2, .9, 0, 0, 1.4], bricks: [2, .84, 0, 0, 1.1],
  white: [1, .9, 0, 0, .8], red: [1, .9, 0, 0, .8], blue: [1, .9, 0, 0, .8], green: [1, .9, 0, 0, .8], yellow: [1, .9, 0, 0, .8], black: [1, .85, 0, 0, .8],
  iron_block: [1, .34, .55, 0, .8], gold_block: [1, .26, .65, 0, .8], coal_ore: [1, .72, 0, 0, 1.3], iron_ore: [1, .66, .15, 0, 1.3], gold_ore: [1, .45, .35, .06, 1.3], lantern: [1, .4, .2, 1, .8], leaves: [1, .8, 0, 0, 1],
  door_low: [1, .74, 0, 0, 1], door_top: [1, .74, 0, 0, 1], chest_side: [1, .7, .05, 0, 1], chest_front: [1, .65, .1, 0, 1], chest_top: [1, .7, .05, 0, 1], furnace_side: [1, .86, 0, 0, 1.2], furnace_front: [1, .82, 0, 0, 1.2],
};
export const NAMES = Object.keys(LAYERS), L = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No picture ' + src)); i.src = src; });
const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(S / T, S / T); return [c, x]; };
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Tileable value noise, several octaves, 0..1. */
function noise(seed, base = 4, oct = 4) {
  const r = rng(seed * 7919 + 13), o = new Float32Array(S * S); let amp = 1, tot = 0;
  for (let k = 0; k < oct; k++) {
    const g = base << k, G = Float32Array.from({ length: g * g }, r);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * g, v = y / S * g, i = u | 0, j = v | 0; let a = u - i, b = v - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); const i1 = (i + 1) % g, j1 = (j + 1) % g; o[y * S + x] += amp * ((G[j * g + i] * (1 - a) + G[j * g + i1] * a) * (1 - b) + (G[j1 * g + i] * (1 - a) + G[j1 * g + i1] * a) * b); }
    tot += amp; amp *= .55;
  }
  for (let i = 0; i < o.length; i++) o[i] /= tot; return o;
}
/** Fills a canvas pixel by pixel: f(x, y, i) -> [r, g, b, a?]. */
function paint(x, f) { const im = x.createImageData(S, S), d = im.data; for (let j = 0, i = 0; j < S; j++) for (let k = 0; k < S; k++, i++) { const c = f(k, j, i); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = c[3] ?? 255; } x.putImageData(im, 0, 0); }
/** Normal map from how bright the picture is. */
function relief(x, k = 2.2) {
  k *= S / T;
  const d = x.getImageData(0, 0, S, S).data, h = new Float32Array(S * S); for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  const [c, y] = canvas(); paint(y, (i, j) => { const at = (a, b) => h[((b + S) % S) * S + (a + S) % S]; const nx = (at(i - 1, j) - at(i + 1, j)) * k, ny = (at(i, j + 1) - at(i, j - 1)) * k, l = Math.hypot(nx, ny, 1); return [128 + nx / l * 127, 128 + ny / l * 127, 128 + 127 / l]; }); return c;
}
/** Repeats a photograph across the layer, optionally recoloured. */
function photo(x, img, { tint, bright = 1, sat = 1 } = {}) {
  x.drawImage(img, 0, 0, T, T); if (!tint && bright === 1 && sat === 1) return; const im = x.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const g = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, (g + (d[i + k] - g) * sat) * bright * (tint ? tint[k] : 1)); } x.putImageData(im, 0, 0);
}
const rect = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
/** A bevelled frame: light from above, shade below. */
function frame(x, a, b, w, h, t, light = 'rgba(255,255,255,.28)', dark = 'rgba(0,0,0,.42)') { rect(x, light, a, b, w, t); rect(x, light, a, b, t, h); rect(x, dark, a, b + h - t, w, t); rect(x, dark, a + w - t, b, t, h); }
const rivet = (x, a, b, r, c) => { const g = x.createRadialGradient(a - r * .35, b - r * .35, r * .15, a, b, r); g.addColorStop(0, '#fff'); g.addColorStop(.35, c); g.addColorStop(1, '#222'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };

/** Builds every layer: { albedo: canvas[], normal: canvas[] }. */
export async function build(root = 'assets/') {
  const need = { p4: 'kit/4_a', p4n: 'kit/4_n', p3: 'kit/3_a', p3n: 'kit/3_n', bark: 'kit/9_a', barkn: 'kit/9_n', brick: 'kit/1_a', brickn: 'kit/1_n', plaster: 'kit/2_a', plastern: 'kit/2_n', roof: 'kit/5_a', roofn: 'kit/5_n', thatch: 'kit/7_a', thatchn: 'kit/7_n', cobble: 'kit/8_a', cobblen: 'kit/8_n', stone: 'env/rock_a', stonen: 'env/rock_n', dirt: 'env/dirt_a', dirtn: 'env/dirt_n', grass: 'env/grass_a', grassn: 'env/grass_n', sand: 'blocks/sand_a', sandn: 'blocks/sand_n', bricks: 'blocks/brick_a', bricksn: 'blocks/brick_n', dark: 'blocks/darkwood_a', darkn: 'blocks/darkwood_n', darkr: 'blocks/darkwood_r', plank: 'blocks/plank_a', plankn: 'blocks/plank_n', plankr: 'blocks/plank_r', pale: 'blocks/paleplank_a', palen: 'blocks/paleplank_n', paler: 'blocks/paleplank_r' };
  const I = Object.fromEntries(await Promise.all(Object.entries(need).map(async ([k, p]) => [k, await load(`${root}${p}.webp`)])));
  // third picture of each layer: how rough each spot is, 128 = the layer's own roughness. Measured where a photograph came with it, else dark gaps are rougher than worn faces.
  const roughness = (from, k) => { const d = from.getImageData(0, 0, S, S).data; let mean = 0; for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2]; mean /= d.length / 4 * 3; const [c, y] = canvas(); paint(y, (i, j, q) => { const v = 128 + ((d[q * 4] + d[q * 4 + 1] + d[q * 4 + 2]) / 3 - mean) * k; return [v, v, v]; }); return c; };
  const out = {}, A = (name, draw, normal, rough) => { const [c, x] = canvas(); draw(x, c); let n = normal, r; if (n?.getContext) n = normal; else if (n) { const [nc, nx] = canvas(); nx.drawImage(n, 0, 0, T, T); n = nc; } if (rough) { const [, rx] = canvas(); rx.drawImage(rough, 0, 0, T, T); r = roughness(rx, .7); } out[name] = [c, n || relief(x, 2), r || roughness(x, -.3)]; };
  const img = (i, o) => x => photo(x, i, o);
  A('planks', img(I.plank, { bright: 1.06, tint: [1.03, .97, .88], sat: 1.1 }), I.plankn, I.plankr); A('planks_dark', img(I.dark, { bright: 1.02, tint: [1.02, .92, .84], sat: 1.15 }), I.darkn, I.darkr); A('planks_pale', img(I.pale, { bright: 1.35, tint: [1.06, 1.01, .9], sat: .8 }), I.palen, I.paler);
  A('bark', img(I.bark, { bright: 1.35 }), I.barkn); A('bark_pine', img(I.bark, { bright: .95, tint: [1.15, .86, .7] }), I.barkn);
  A('log_end', x => { photo(x, I.p3, { bright: 1.7, tint: [1.1, .95, .72] }); const r = rng(5); for (let q = 6; q < T * .44; q += 7 + r() * 8) { x.strokeStyle = `rgba(92,54,22,${.35 + r() * .35})`; x.lineWidth = 1.5 + r() * 2.5; x.beginPath(); for (let a = 0; a <= 6.3; a += .2) { const R = q * (1 + .05 * Math.sin(a * 3 + q) + .02 * Math.sin(a * 7)); x[a ? 'lineTo' : 'moveTo'](T / 2 + Math.cos(a) * R, T / 2 + Math.sin(a) * R); } x.closePath(); x.stroke(); } x.strokeStyle = '#4a3322'; x.lineWidth = 22; x.strokeRect(11, 11, T - 22, T - 22); });
  A('stone', img(I.stone, { bright: 1.35, sat: .7 }), I.stonen); A('brick', img(I.brick, { bright: 1.18 }), I.brickn); A('plaster', img(I.plaster, { bright: 1, tint: [1.03, .98, .9] }), I.plastern); A('roof', img(I.roof, { bright: 1.28, tint: [1.3, .8, .66], sat: .85 }), I.roofn); A('thatch', img(I.thatch, { bright: 1.6, tint: [1.28, 1.04, .62] }), I.thatchn);
  A('glass', x => { x.clearRect(0, 0, T, T); rect(x, 'rgba(170,215,230,.16)', 0, 0, T, T); x.save(); x.strokeStyle = 'rgba(255,255,255,.34)'; for (const [a, w] of [[46, 14], [74, 5], [196, 8]]) { x.lineWidth = w; x.beginPath(); x.moveTo(a, 30); x.lineTo(30, a); x.stroke(); } x.restore(); frame(x, 0, 0, T, T, 9, '#e9e2d0', '#a99c7c'); frame(x, 9, 9, T - 18, T - 18, 3, 'rgba(0,0,0,.38)', 'rgba(255,255,255,.45)'); });
  const lampFace = (x, warm, metal) => { const g = x.createRadialGradient(T / 2, T / 2, 10, T / 2, T / 2, T * .62); g.addColorStop(0, warm[0]); g.addColorStop(.55, warm[1]); g.addColorStop(1, warm[2]); rect(x, g, 0, 0, T, T); const n = noise(9, 8, 3); const im = x.getImageData(0, 0, S, S); for (let i = 0; i < n.length; i++) for (let k = 0; k < 3; k++) im.data[i * 4 + k] *= .86 + n[i] * .28; x.putImageData(im, 0, 0); frame(x, 0, 0, T, T, 20, metal[0], metal[1]); rect(x, metal[2], T / 2 - 7, 18, 14, T - 36); rect(x, metal[2], 18, T / 2 - 7, T - 36, 14); for (const a of [10, T - 10]) for (const b of [10, T - 10]) rivet(x, a, b, 7, metal[2]); };
  A('lamp', x => lampFace(x, ['#fff6d2', '#ffc35a', '#b8621c'], ['#b98a4a', '#5a3b1c', '#7c5830']));
  A('lantern', x => lampFace(x, ['#fff8e0', '#ffcf6e', '#c46a1e'], ['#4a4e56', '#1d1f24', '#33363d']));
  A('dirt', img(I.dirt, { bright: 1.05, tint: [1.02, .9, .78] }), I.dirtn); A('grass_top', img(I.grass, { bright: 1.5, tint: [1, 1.04, .8] }), I.grassn);
  A('grass_side', (x) => { photo(x, I.dirt, { bright: 1.05, tint: [1.02, .9, .78] }); const [g, y] = canvas(); photo(y, I.grass, { bright: 1.55, tint: [1, 1.05, .8] }); const n = noise(21, 16, 3); x.save(); x.beginPath(); x.moveTo(0, 0); for (let i = 0; i <= T; i += 4) x.lineTo(i, 34 + n[((i % T) * S / T | 0) + S * (7 * S / T)] * 56); x.lineTo(T, 0); x.clip(); x.drawImage(g, 0, 0, T, T); x.restore(); const r = rng(3); x.strokeStyle = '#5f7a2a'; for (let i = 0; i < 90; i++) { const a = r() * T, b = 34 + n[(a * S / T | 0) + S * (7 * S / T)] * 56; x.lineWidth = 1.5 + r() * 2; x.beginPath(); x.moveTo(a, b - 12); x.lineTo(a + (r() - .5) * 8, b + 4 + r() * 18); x.stroke(); } });
  A('sand', img(I.sand, { bright: 1.18, tint: [1.04, 1, .9] }), I.sandn);
  A('gravel', x => { const r = rng(77); photo(x, I.dirt, { bright: .7, sat: .3 }); for (let i = 0; i < 620; i++) { const a = r() * T, b = r() * T, R = 4 + r() * r() * 17, v = 80 + r() * 120, t = r() * 22 - 11; for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) { if (a + dx < -R || a + dx > T + R || b + dy < -R || b + dy > T + R) continue; const g = x.createRadialGradient(a + dx - R * .3, b + dy - R * .3, R * .1, a + dx, b + dy, R); g.addColorStop(0, `rgb(${v + 45 + t},${v + 42},${v + 36 - t})`); g.addColorStop(.75, `rgb(${v + t},${v},${v - t})`); g.addColorStop(1, `rgba(40,36,30,.9)`); x.fillStyle = g; x.beginPath(); x.ellipse(a + dx, b + dy, R, R * (.6 + .4 * ((i * 37) % 10) / 10), i, 0, 7); x.fill(); } } });
  A('cobble', img(I.cobble, { bright: 1.1 }), I.cobblen);
  A('mossy', x => { photo(x, I.cobble, { bright: 1.05 }); const n = noise(31, 4, 5), im = x.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < n.length; i++) { const k = Math.max(0, Math.min(1, (n[i] - .47) * 6)); d[i * 4] += (62 - d[i * 4]) * k * .9; d[i * 4 + 1] += (104 - d[i * 4 + 1]) * k * .9; d[i * 4 + 2] += (34 - d[i * 4 + 2]) * k * .9; } x.putImageData(im, 0, 0); }, I.cobblen);
  A('bricks', img(I.bricks, { bright: 1.12 }), I.bricksn);
  // cloth-like coloured blocks: a fine weave over a soft cloud, with a stitched edge
  const fine = noise(41, 64, 2), soft = noise(42, 4, 4);
  [['white', [226, 224, 216]], ['red', [172, 46, 40]], ['blue', [44, 86, 168]], ['green', [72, 128, 52]], ['yellow', [232, 184, 46]], ['black', [44, 46, 52]]].forEach(([n, c]) => A(n, x => { paint(x, (i, j, q) => { const w = (((i * T / S >> 2) + (j * T / S >> 2)) & 1 ? 1.045 : .955) * (.86 + fine[q] * .28) * (.92 + soft[q] * .16); return [c[0] * w, c[1] * w, c[2] * w]; }); frame(x, 0, 0, T, T, 7, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.2)'); }));
  const brushed = noise(51, 2, 3), grain = noise(52, 32, 3);
  const metal = (x, c) => { paint(x, (i, j) => { const v = .82 + brushed[((j * 7) % S) * S + (i >> 3)] * .3 + grain[j * S + i] * .08; return [c[0] * v, c[1] * v, c[2] * v]; }); frame(x, 0, 0, T, T, 13); frame(x, 34, 34, T - 68, T - 68, 5, 'rgba(0,0,0,.3)', 'rgba(255,255,255,.3)'); for (const a of [23, T - 23]) for (const b of [23, T - 23]) rivet(x, a, b, 8, `rgb(${c})`); };
  A('iron_block', x => metal(x, [178, 184, 192])); A('gold_block', x => metal(x, [236, 184, 60]));
  const ore = (seed, core, edge, shine) => x => { photo(x, I.stone, { bright: 1.25, sat: .6 }); const r = rng(seed); for (let k = 0; k < 9; k++) { const a = 34 + r() * (T - 68), b = 34 + r() * (T - 68); for (let m = 0; m < 4; m++) { const u = a + (r() - .5) * 38, v = b + (r() - .5) * 38, R = 7 + r() * 13; x.beginPath(); for (let q = 0; q < 6; q++) { const g = q / 6 * 6.283 + r() * .6, e = R * (.6 + r() * .6); x[q ? 'lineTo' : 'moveTo'](u + Math.cos(g) * e, v + Math.sin(g) * e); } x.closePath(); x.fillStyle = core; x.fill(); x.lineWidth = 3; x.strokeStyle = edge; x.stroke(); x.fillStyle = shine; x.beginPath(); x.moveTo(u - R * .4, v - R * .2); x.lineTo(u, v - R * .55); x.lineTo(u + R * .15, v - R * .1); x.fill(); } } };
  A('coal_ore', ore(61, '#17181b', '#000', '#5b6068')); A('iron_ore', ore(62, '#c48e6a', '#6b4330', '#f2cfae')); A('gold_ore', ore(63, '#f2bd2e', '#8a5f0c', '#fff0ae'));
  // leaves in three depths, each throwing a shadow on those behind; the relief comes from a height picture drawn with them
  { const [c, x] = canvas(), [hc, h] = canvas(), r = rng(71); h.fillStyle = '#202020'; h.fillRect(0, 0, T, T); x.fillStyle = 'rgba(16,34,10,.62)'; x.fillRect(0, 0, T, T);
    const leaf = (y, a, b, R, t) => { const u = Math.cos(t), v = Math.sin(t); y.beginPath(); y.moveTo(a - u * R, b - v * R); y.quadraticCurveTo(a - v * R * .85, b + u * R * .85, a + u * R, b + v * R); y.quadraticCurveTo(a + v * R * .85, b - u * R * .85, a - u * R, b - v * R); y.fill(); };
    for (let d = 0; d < 3; d++) for (let i = 0; i < [230, 170, 110][d]; i++) { const a = r() * T, b = r() * T, R = 11 + r() * 10, g = r(), t = r() * 6.3, k = [.52, .76, 1][d];
      for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) { const u = a + dx, v = b + dy; if (u < -R || u > T + R || v < -R || v > T + R) continue;
        x.fillStyle = 'rgba(6,16,3,.45)'; leaf(x, u + 3, v + 5, R, t);
        const gr = x.createLinearGradient(u - Math.sin(t) * R * .5, v + Math.cos(t) * R * .5, u + Math.sin(t) * R * .5, v - Math.cos(t) * R * .5), col = m => `rgb(${(58 + g * 78) * k * m | 0},${(108 + g * 86) * k * m | 0},${(30 + g * 26) * k * m | 0})`;
        gr.addColorStop(0, col(.82)); gr.addColorStop(.49, col(1)); gr.addColorStop(.51, col(1.18)); gr.addColorStop(1, col(1)); x.fillStyle = gr; leaf(x, u, v, R, t);
        x.strokeStyle = `rgba(205,230,120,${.18 + .12 * d})`; x.lineWidth = 1.1; x.beginPath(); x.moveTo(u - Math.cos(t) * R, v - Math.sin(t) * R); x.lineTo(u + Math.cos(t) * R * .9, v + Math.sin(t) * R * .9); x.stroke();
        const hv = 60 + d * 70 + g * 30 | 0; h.fillStyle = `rgb(${hv},${hv},${hv})`; leaf(h, u, v, R, t); } }
    const q = rng(72); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc(q() * T, q() * T, 2 + q() * 7, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
    out.leaves = [c, relief(h, 3.2), roughness(x, -.25)]; }
  const wood = x => photo(x, I.p3, { bright: 1.7, tint: [1.12, .94, .7] });
  A('door_low', x => { wood(x); frame(x, 0, 0, T, T, 14); for (const b of [22, 134]) { rect(x, 'rgba(0,0,0,.18)', 34, b, T - 68, 98); frame(x, 34, b, T - 68, 98, 8, 'rgba(0,0,0,.45)', 'rgba(255,255,255,.3)'); } rivet(x, T - 30, 30, 13, '#c9a44c'); for (const b of [40, 200]) { rect(x, '#3b3d42', 0, b, 26, 18); rivet(x, 13, b + 9, 5, '#8a8f96'); } });
  A('door_top', x => { wood(x); frame(x, 0, 0, T, T, 14); rect(x, '#1c2a33', 46, 40, T - 92, 120); const g = x.createLinearGradient(46, 40, 210, 160); g.addColorStop(0, 'rgba(190,225,240,.85)'); g.addColorStop(.5, 'rgba(90,130,150,.8)'); g.addColorStop(1, 'rgba(160,200,215,.85)'); rect(x, g, 52, 46, T - 104, 108); rect(x, '#6b4a2b', T / 2 - 5, 40, 10, 120); rect(x, '#6b4a2b', 46, 95, T - 92, 10); frame(x, 40, 34, T - 80, 132, 8, 'rgba(0,0,0,.45)', 'rgba(255,255,255,.3)'); frame(x, 34, 184, T - 68, 56, 8, 'rgba(0,0,0,.45)', 'rgba(255,255,255,.3)'); });
  const chestWood = x => { photo(x, I.plank, { bright: .92, tint: [1.12, .9, .66] }); frame(x, 0, 0, T, T, 9); for (const a of [20, T - 44]) { rect(x, '#3a3c42', a, 0, 24, T); frame(x, a, 0, 24, T, 3); for (const b of [18, 100, 180, 238]) rivet(x, a + 12, b, 5, '#9aa0a8'); } };
  A('chest_side', x => { chestWood(x); rect(x, 'rgba(0,0,0,.5)', 0, 78, T, 7); });
  A('chest_front', x => { chestWood(x); rect(x, 'rgba(0,0,0,.5)', 0, 78, T, 7); rect(x, '#c9a44c', T / 2 - 24, 64, 48, 54); frame(x, T / 2 - 24, 64, 48, 54, 6); rect(x, '#241a08', T / 2 - 5, 88, 10, 20); rivet(x, T / 2, 88, 8, '#3a2c10'); });
  A('chest_top', x => chestWood(x));
  const furn = x => { photo(x, I.brick, { bright: .8, sat: .35 }); frame(x, 0, 0, T, T, 16); };
  A('furnace_side', furn);
  A('furnace_front', x => { furn(x); rect(x, '#3a3d42', 48, 128, 160, 96); frame(x, 48, 128, 160, 96, 10); rect(x, '#0c0a09', 66, 146, 124, 60); const g = x.createLinearGradient(0, 206, 0, 160); g.addColorStop(0, 'rgba(255,140,30,.9)'); g.addColorStop(1, 'rgba(255,80,0,0)'); rect(x, g, 66, 156, 124, 50); for (let a = 82; a < 190; a += 24) rect(x, '#4a4e55', a, 146, 6, 60); rect(x, '#2b2e33', 62, 44, 132, 50); for (let a = 76; a < 180; a += 22) rect(x, '#090909', a, 54, 11, 30); frame(x, 62, 44, 132, 50, 5); });
  return { albedo: NAMES.map(n => out[n][0]), normal: NAMES.map(n => out[n][1]), rough: NAMES.map(n => out[n][2]) };
}
let shared = null;
/** Built once and used by both the world and the icons. */
export const atlas = () => shared ||= build();
/** Eight growing stages of cracks, drawn once. */
export function cracks(stages = 8) {
  const r = rng(404), lines = Array.from({ length: stages * 3 }, (_, k) => { let x = 128 + (r() - .5) * 60, y = 128 + (r() - .5) * 60, a = k * 2.4 + r(); const p = [[x, y]]; for (let i = 0; i < 4 + k / 5; i++) { a += (r() - .5) * 1.3; x += Math.cos(a) * (14 + r() * 16); y += Math.sin(a) * (14 + r() * 16); p.push([x, y]); } return p; });
  return Array.from({ length: stages }, (_, s) => { const [c, x] = canvas(); x.lineCap = 'round'; x.lineJoin = 'round'; if (s > 3) { x.fillStyle = `rgba(0,0,0,${(s - 3) * .05})`; x.fillRect(0, 0, T, T); } for (const [w, col, off] of [[9, 'rgba(255,255,255,.35)', 2], [6 + s * .35, 'rgba(12,9,6,.92)', 0]]) { x.strokeStyle = col; x.lineWidth = w; for (const p of lines.slice(0, (s + 1) * 3)) { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a + off, b + off)); x.stroke(); } } return c; });
}
