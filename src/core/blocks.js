// One-metre building blocks on a world grid: kinds, shapes, storage, collision and ray casting. No permissions here; the sim checks those.
/** The nine first blocks: paid from the wood and stone purse by the plain `block` order. */
export const BLOCKS = {
  planks: { name: 'Planks', wood: 1 }, log: { name: 'Log', wood: 2 }, stone: { name: 'Stone', stone: 1 }, brick: { name: 'Cut stone', stone: 2 }, plaster: { name: 'Plaster', wood: 1, stone: 1 },
  roof: { name: 'Roof tile', stone: 1 }, thatch: { name: 'Thatch', wood: 1 }, glass: { name: 'Window', stone: 2 }, lamp: { name: 'Lamp', wood: 1, stone: 1 },
};
export const LEGACY = new Set(Object.keys(BLOCKS));
/** Save order. Only ever append: a save stores the position in this list. */
export const KINDS = [...LEGACY, 'dirt', 'grass', 'sand', 'gravel', 'cobble', 'mossy', 'bricks', 'planks_dark', 'planks_pale', 'log_pine', 'leaves',
  'white', 'red', 'blue', 'green', 'yellow', 'black', 'iron_block', 'gold_block', 'coal_ore', 'iron_ore', 'gold_ore', 'lantern', 'slab', 'cslab', 'fence',
  ...['stairs', 'cstairs', 'ladder', 'door', 'doorx', 'chest', 'furnace'].flatMap(n => [0, 1, 2, 3].map(f => n + f)),
  // added for survival: food plants, the campfire and the two halves of a bed
  'bush_berry', 'bush', 'shroom', 'sprout', 'campfire', ...['bed', 'bedh'].flatMap(n => [0, 1, 2, 3].map(f => n + f))];
/** Which way facing 0..3 looks: [x, z]. */
export const FACE = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const FULL = [[0, 0, 0, 1, 1, 1]];
/** Turns a box given for facing 0 (front towards +z) to facing f. */
export const turn = (b, f) => { const [x0, y0, z0, x1, y1, z1] = b; return f === 1 ? [z0, y0, 1 - x1, z1, y1, 1 - x0] : f === 2 ? [1 - x1, y0, 1 - z1, 1 - x0, y1, 1 - z0] : f === 3 ? [1 - z1, y0, x0, 1 - z0, y1, x1] : b; };
const facing = list => [0, 1, 2, 3].map(f => list.map(b => turn(b, f)));
const SHAPE = {
  slab: facing([[0, 0, 0, 1, .5, 1]]), stairs: facing([[0, 0, 0, 1, .5, 1], [0, .5, 0, 1, 1, .5]]), chest: facing([[.06, 0, .06, .94, .86, .94]]),
  door: facing([[0, 0, .84, 1, 1, 1]]), doorx: facing([[0, 0, 0, .16, 1, 1]]), ladder: facing([[0, 0, 0, 1, 1, .12]]),
  lantern: facing([[.26, 0, .26, .74, .6, .74], [.4, .6, .4, .6, .74, .6]]),
  bush: facing([[.1, 0, .1, .9, .8, .9]]), shroom: facing([[.2, 0, .2, .8, .45, .8]]), campfire: facing([[.08, 0, .08, .92, .3, .92]]), bed: facing([[.04, 0, 0, .96, .5, 1]]), bedh: facing([[.04, 0, 0, .96, .5, 1]]),
};
/** Kind id without its facing. */
export const baseKind = t => /[0-3]$/.test(t) ? t.slice(0, -1) : t;
export const faceOf = t => /[0-3]$/.test(t) ? +t.slice(-1) : 0;
/** What a kind is: shape name (cube when absent), `open` = walked through, `see` = does not hide the faces behind it, light. */
export const INFO = Object.fromEntries(KINDS.map(t => {
  const b = baseKind(t), shape = { slab: 'slab', cslab: 'slab', stairs: 'stairs', cstairs: 'stairs', fence: 'fence', ladder: 'ladder', door: 'door', doorx: 'doorx', chest: 'chest', lantern: 'lantern', bush_berry: 'bush', bush: 'bush', shroom: 'shroom', sprout: 'shroom', campfire: 'campfire', bed: 'bed', bedh: 'bedh' }[b];
  return [t, { base: b, f: faceOf(t), shape, open: ['ladder', 'doorx', 'bush_berry', 'bush', 'shroom', 'sprout'].includes(b), see: !!shape || ['glass', 'lamp', 'leaves'].includes(b), light: b === 'lamp' || b === 'lantern' || b === 'campfire', plant: ['bush_berry', 'bush', 'shroom', 'sprout'].includes(b) }];
}));
// The newer kinds are known to BLOCKS (name, and `stone` for the sound) but not listed by it, so they are never bought from the purse.
const NAMES = { dirt: 'Dirt', grass: 'Grass', sand: 'Sand', gravel: 'Gravel', cobble: 'Cobblestone', mossy: 'Mossy cobblestone', bricks: 'Bricks', planks_dark: 'Dark planks', planks_pale: 'Pine planks', log_pine: 'Pine log', leaves: 'Leaves', white: 'White block', red: 'Red block', blue: 'Blue block', green: 'Green block', yellow: 'Yellow block', black: 'Black block', iron_block: 'Iron block', gold_block: 'Gold block', coal_ore: 'Coal ore', iron_ore: 'Iron ore', gold_ore: 'Gold ore', lantern: 'Lantern', slab: 'Plank slab', cslab: 'Stone slab', fence: 'Fence', stairs: 'Plank stairs', cstairs: 'Stone stairs', ladder: 'Ladder', door: 'Door', doorx: 'Door', chest: 'Chest', furnace: 'Furnace', bush_berry: 'Berry bush', bush: 'Picked bush', shroom: 'Mushrooms', sprout: 'Picked mushrooms', campfire: 'Campfire', bed: 'Bed', bedh: 'Bed' };
const HARDSOUND = new Set(['gravel', 'cobble', 'mossy', 'bricks', 'iron_block', 'gold_block', 'coal_ore', 'iron_ore', 'gold_ore', 'cslab', 'cstairs', 'furnace', 'lantern']);
for (const t of KINDS) if (!LEGACY.has(t)) Object.defineProperty(BLOCKS, t, { value: { name: NAMES[baseKind(t)], ...(HARDSOUND.has(baseKind(t)) ? { stone: 0.5 } : {}) }, enumerable: false });
export const CH = 16, YMIN = -40, YMAX = 400;
const fl = Math.floor;
export const chunkKey = (x, z) => (fl(x / CH) + 2048) * 4096 + fl(z / CH) + 2048, cellKey = (x, y, z) => ((x & 15) * 16 + (z & 15)) * 512 + y - YMIN;
/** Things so low that half a metre of earth hides them. */
const LOW = new Set(['campfire', 'shroom', 'sprout', 'bed', 'bedh']);
export class Blocks {
  constructor() { this.map = new Map(); this.count = new Map(); this.size = 0; }
  chunk(x, z) { return this.map.get(chunkKey(x, z)); }
  get(x, y, z) { return y < YMIN || y > YMAX ? undefined : this.map.get(chunkKey(x, z))?.get(cellKey(x, y, z)); }
  /** b = { t: kind, o: owner id, h: hits taken, i: paid with a bag item } */
  set(x, y, z, b) { const k = chunkKey(x, z); let m = this.map.get(k); if (!m) this.map.set(k, m = new Map()); const c = cellKey(x, y, z), old = m.get(c); if (old) this.bump(old.o, -1); else this.size++; m.set(c, b); this.bump(b.o, 1); }
  del(x, y, z) { const k = chunkKey(x, z), m = this.map.get(k), c = cellKey(x, y, z), b = m?.get(c); if (!b) return null; m.delete(c); this.size--; this.bump(b.o, -1); if (!m.size) this.map.delete(k); return b; }
  bump(o, n) { this.count.set(o, (this.count.get(o) || 0) + n); }
  /** Every block of a chunk as [x, y, z, block]. */
  *list(k) { const m = this.map.get(k), cx = (fl(k / 4096) - 2048) * CH, cz = (k % 4096 - 2048) * CH; if (m) for (const [c, b] of m) { const y = c % 512 + YMIN, q = fl(c / 512); yield [cx + (q >> 4), y, cz + (q & 15), b]; } }
  /** A fence reaches towards neighbouring fences and solid blocks. */
  joins(x, y, z) { const b = this.get(x, y, z); return !!b && (b.t === 'fence' || !INFO[b.t].shape); }
  /** Solid boxes of a cell, inside the cell (0..1). */
  boxes(b, x, y, z) {
    const I = INFO[b.t]; if (I.open) return []; if (!I.shape) return FULL; if (I.shape !== 'fence') return SHAPE[I.shape][I.f];
    const o = [[.38, 0, .38, .62, 1.1, .62]]; FACE.forEach(([a, c]) => { if (this.joins(x + a, y, z + c)) o.push(a > 0 ? [.5, 0, .44, 1, 1.1, .56] : a < 0 ? [0, 0, .44, .5, 1.1, .56] : c > 0 ? [.44, 0, .5, .56, 1.1, 1] : [.44, 0, 0, .56, 1.1, .5]); }); return o;
  }
  /** Boxes that can be aimed at: also the things you walk through. */
  hitBoxes(b, x, y, z) { const I = INFO[b.t], l = I.open ? SHAPE[I.shape][I.f] : this.boxes(b, x, y, z), up = this.lift(b.t, x, y, z); return up ? l.map(q => [q[0], q[1] + up, q[2], q[3], q[4] + up, q[5]]) : l; }
  /** Cells sit on whole metres, the ground does not: a low thing would vanish in it, so it stands on the ground instead. */
  lift(t, x, y, z) { if (!this.ground || !LOW.has(INFO[t].base)) return 0; const up = this.ground(x, z) - y; return up > .02 && up <= .52 ? up : 0; }
  /** Highest block top at or below `max` under a round footprint, or -Infinity. */
  top(x, z, max, r = .22) {
    let t = -Infinity; if (!this.size) return t;
    for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) {
      const m = this.chunk(i, j); if (!m) continue; const ex = Math.max(i - x, 0, x - i - 1), ez = Math.max(j - z, 0, z - j - 1); if (ex * ex + ez * ez > r * r) continue;
      for (let y = fl(max + 1e-6), n = 0; n < 48 && y >= YMIN; y--, n++) {
        const b = m.get(cellKey(i, y, j)); if (!b) continue; let found = false;
        for (const q of this.boxes(b, i, y, j)) { const top = y + q[4]; if (top > max + 1e-6) continue; const dx = Math.max(i + q[0] - x, 0, x - i - q[3]), dz = Math.max(j + q[2] - z, 0, z - j - q[5]); if (dx * dx + dz * dz > r * r) continue; found = true; if (top > t) t = top; }
        if (found) break;
      }
    } return t;
  }
  /** Lowest block underside above `min`, or Infinity: what a jumping head bumps into. */
  roof(x, z, min, r = .22) {
    let t = Infinity; if (!this.size) return t;
    for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) {
      const m = this.chunk(i, j); if (m) for (let y = fl(min - 1e-6), n = 0; n < 5; y++, n++) { const b = m.get(cellKey(i, y, j)); if (!b) continue; for (const q of this.boxes(b, i, y, j)) { const low = y + q[1]; if (low >= min - 1e-6 && low < t && x + r > i + q[0] && x - r < i + q[3] && z + r > j + q[2] && z - r < j + q[5]) t = low; } }
    } return t;
  }
  /** Free distance around a standing cylinder between heights y0 and y1 (negative = inside a block). */
  gap(x, z, y0, y1, r) {
    let d = 9; if (!this.size) return d; const a = fl(y0 + 1e-6) - 1, c = Math.ceil(y1 - 1e-6) - 1, R = r + .6;
    for (let i = fl(x - R); i <= fl(x + R); i++) for (let j = fl(z - R); j <= fl(z + R); j++) {
      const m = this.chunk(i, j); if (!m) continue;
      for (let y = a; y <= c; y++) {
        const b = m.get(cellKey(i, y, j)); if (!b) continue;
        for (const q of this.boxes(b, i, y, j)) {
          if (y + q[4] <= y0 + 1e-6 || y + q[1] >= y1 - 1e-6) continue; const X = i + q[0], Z = j + q[2], X1 = i + q[3], Z1 = j + q[5], dx = Math.max(X - x, 0, x - X1), dz = Math.max(Z - z, 0, z - Z1);
          d = Math.min(d, dx || dz ? Math.hypot(dx, dz) - r : -r - Math.min(x - X, X1 - x, z - Z, Z1 - z));
        }
      }
    } return d;
  }
  /** First block along a ray: { x, y, z, n: face normal, d, b }. */
  ray(o, v, max, past) {
    if (!this.size) return null; const p = o.map(fl), s = v.map(Math.sign), inv = v.map(a => a ? Math.abs(1 / a) : Infinity), t = o.map((a, i) => v[i] > 0 ? (p[i] + 1 - a) * inv[i] : v[i] < 0 ? (a - p[i]) * inv[i] : Infinity); let n = [0, 0, 0], d = 0;
    while (d <= max) {
      const b = this.get(...p);
      if (b && !(past && INFO[b.t].plant)) {
        if (!INFO[b.t].shape) return { x: p[0], y: p[1], z: p[2], n, d, b };
        let best = null; for (const q of this.hitBoxes(b, ...p)) { const h = slab(o, v, p, q); if (h && h.d <= max && (!best || h.d < best.d)) best = h; } if (best) return { x: p[0], y: p[1], z: p[2], n: best.n, d: best.d, b };
      }
      const i = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : t[1] < t[2] ? 1 : 2; d = t[i]; t[i] += inv[i]; p[i] += s[i]; n = [0, 0, 0]; n[i] = -s[i];
    } return null;
  }
  // The kind number carries bit 8 for blocks paid with a bag item; old saves never have it.
  save() { const o = []; for (const k of this.map.keys()) { const l = []; for (const [c, b] of this.map.get(k)) l.push(c, KINDS.indexOf(b.t) + (b.i ? 256 : 0), b.o); o.push([k, l]); } return o; }
  restore(s) { for (const [k, l] of s || []) for (let i = 0; i < l.length; i += 3) { const t = KINDS[l[i + 1] & 255], c = l[i]; if (!t) continue; const q = fl(c / 512); this.set((fl(k / 4096) - 2048) * CH + (q >> 4), c % 512 + YMIN, (k % 4096 - 2048) * CH + (q & 15), { t, o: l[i + 2], h: 0, ...(l[i + 1] & 256 ? { i: 1 } : {}) }); } }
}
/** Ray against one box of a cell: distance and the face normal it enters through. */
function slab(o, v, p, q) {
  let t0 = 0, t1 = Infinity, axis = -1;
  for (let i = 0; i < 3; i++) { const lo = p[i] + q[i], hi = p[i] + q[i + 3]; if (!v[i]) { if (o[i] < lo || o[i] > hi) return null; continue; } let a = (lo - o[i]) / v[i], b = (hi - o[i]) / v[i]; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; axis = i; } if (b < t1) t1 = b; if (t0 > t1) return null; }
  const n = [0, 0, 0]; if (axis >= 0) n[axis] = -Math.sign(v[axis]); return { d: t0, n };
}
