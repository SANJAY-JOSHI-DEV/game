// Reads a packed house (gzip + GLB with meshopt data, made by tools/holds/pack.mjs) into arrays that go straight to the graphics chip.
// Runs in its own worker so that walking up to a house does not cost a frame; the page can call `unpack` itself where workers are blocked.
import { MeshoptDecoder as M } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';

const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', COLOR_0: 'color', _L: '_l' };
export async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('Could not load ' + url); let b = await r.arrayBuffer(); await M.ready;
  if (new Uint8Array(b, 0, 1)[0] === 31) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(b).getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), bin = 28 + n, seen = new Map();
  const view = i => { let d = seen.get(i); if (d) return d; const v = J.bufferViews[i], e = v.extensions.EXT_meshopt_compression; d = new Uint8Array(e.count * e.byteStride); M.decodeGltfBuffer(d, e.count, e.byteStride, new Uint8Array(b, bin + (e.byteOffset || 0), e.byteLength), e.mode, e.filter); seen.set(i, d); return d; };
  const read = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], d = view(a.bufferView), A = T[a.componentType], one = a.type === 'SCALAR', st = one ? A.BYTES_PER_ELEMENT : (v.extensions.EXT_meshopt_compression.byteStride || v.byteStride); return { a: new A(d.buffer, a.byteOffset || 0, a.count * st / A.BYTES_PER_ELEMENT), w: st / A.BYTES_PER_ELEMENT, norm: !!a.normalized, count: a.count }; };
  const by = {}; for (const q of J.nodes) if (q.mesh !== undefined) { const k = q.name.slice(0, -1); (by[k] ||= [])[+q.name.slice(-1)] = q; }
  const out = {}; for (const k in by) {
    const l = by[k].filter(Boolean).map(q => ({ q, p: J.meshes[q.mesh].primitives[0] })), at = {}, range = []; let total = 0; for (const g of l) { g.at = {}; for (const a in g.p.attributes) g.at[N[a]] = read(g.p.attributes[a]); g.ix = read(g.p.indices); g.n = g.at.position.count; total += g.n; }
    for (const a in l[0].at) { const f = l[0].at[a], d = new f.a.constructor(total * f.w); let o = 0; for (const g of l) { d.set(g.at[a].a, o * f.w); o += g.n; } at[a] = { a: d, w: f.w, norm: f.norm }; }
    const I = new (total > 65535 ? Uint32Array : Uint16Array)(l.reduce((s, g) => s + g.ix.a.length, 0)); let i = 0, o = 0; for (const g of l) { range.push([i, g.ix.a.length]); for (const x of g.ix.a) I[i++] = x + o; o += g.n; }
    const s = l[0].q.scale || [1, 1, 1], t = l[0].q.translation || [0, 0, 0], p = at.position, kf = p.norm ? 1 / 32767 : 1, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let j = 0; j < total; j++) for (let c = 0; c < 3; c++) { const x = p.a[j * p.w + c] * kf; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } const mid = lo.map((x, c) => (x + hi[c]) / 2);
    if (k === 'cloth') { const f = new Float32Array(total * 3); for (let j = 0; j < total; j++) for (let c = 0; c < 3; c++) f[j * 3 + c] = p.a[j * p.w + c] * kf * s[c] + t[c]; at.position = { a: f, w: 3, norm: false }; }   // flags move in metres
    out[k] = { at, index: I, range, s: k === 'cloth' ? [1, 1, 1] : s, t: k === 'cloth' ? [0, 0, 0] : t, ball: k === 'cloth' ? [...mid.map((x, c) => x * s[c] + t[c]), Math.hypot(...hi.map((x, c) => (x - lo[c]) / 2 * s[c]))] : [...mid, Math.hypot(...hi.map((x, c) => (x - lo[c]) / 2))] };
  } return out;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && typeof document === 'undefined') self.onmessage = async ({ data: { id, url } }) => {
  try { const r = await unpack(url), t = []; for (const k in r) { t.push(r[k].index.buffer); for (const a in r[k].at) t.push(r[k].at[a].a.buffer); } self.postMessage({ id, r }, t); } catch (e) { self.postMessage({ id, e: e.message }); }
};
