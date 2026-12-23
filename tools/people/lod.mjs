// Shorter triangle lists for people, over the same vertices as the finished models: near (heroes about 18k), middle (about 6k), far and shadow (about 2k).
// usage: node lod.mjs <node_modules> <assets/people> <out dir>
import { pathToFileURL } from 'url'; import fs from 'fs';
const [, , nm, dir, out] = process.argv, imp = p => import(pathToFileURL(`${nm}/${p}`).href), pick = n => imp(`@gltf-transform/${n}/dist/index.modern.js`).catch(() => imp(`@gltf-transform/${n}/dist/index.js`));
const { NodeIO } = await pick('core'), E = await pick('extensions'), M = await imp('meshoptimizer/index.js').catch(() => imp('meshoptimizer/index.module.js')); await Promise.all([M.MeshoptEncoder.ready, M.MeshoptDecoder.ready, M.MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(E.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder });
const read = (p, k, n) => { const a = p.getAttribute(k), o = new Float32Array(a.getCount() * n), e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < n; j++) o[i * n + j] = e[j]; } return o; };
/** Hair is made of cards. Whole cards go first, the smallest in front, so what stays keeps its shape. */
function cards(idx, pos, n) {
  const up = new Map(), f = a => { while (up.has(a)) a = up.get(a); return a; }, key = i => `${pos[i * 3].toFixed(4)},${pos[i * 3 + 1].toFixed(4)},${pos[i * 3 + 2].toFixed(4)}`, id = new Map(), v = i => { const k = key(i); if (!id.has(k)) id.set(k, i); return id.get(k); }; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => v(idx[i + j])); for (const [x, y] of [[a, b], [a, c]]) { const p = f(x), q = f(y); if (p !== q) up.set(p, q); } }
  const set = new Map(); for (let i = 0; i < idx.length; i += 3) { const k = f(v(idx[i])), s = set.get(k) || set.set(k, { t: [], a: 0 }).get(k); s.t.push(idx[i], idx[i + 1], idx[i + 2]); const p = [0, 1, 2].map(j => [0, 1, 2].map(c => pos[idx[i + j] * 3 + c])), u = p[1].map((x, c) => x - p[0][c]), w = p[2].map((x, c) => x - p[0][c]); s.a += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); }
  const l = [...set.values()].sort((a, b) => b.a - a.a), o = []; for (const s of l) { if (o.length / 3 + s.t.length / 3 > n && o.length) continue; o.push(...s.t); } return new Uint32Array(o);
}
const SHARE = { ranger: [14200, 3300, 4800, 1600], trailblazer: [14200, 3300, 4800, 1600] };
for (const file of fs.readdirSync(dir).filter(f => /^[a-z]+\.glb$/.test(f))) {
  const name = file.slice(0, -4), d = await io.read(`${dir}/${file}`), parts = d.getRoot().listNodes().filter(n => /^(body\d*|pack|hair)$/.test(n.getName()) && n.getMesh()), head = [], blobs = []; let at = 0; const [B0, H0, B1, B2] = SHARE[name] || [6000, 2200, 2700, 800], body = parts.filter(p => p.getName() !== 'hair').reduce((n, p) => n + p.getMesh().listPrimitives()[0].getIndices().getCount() / 3, 0), log = [];
  for (const n of parts) {
    const p = n.getMesh().listPrimitives()[0], src = new Uint32Array(p.getIndices().getArray()), pos = read(p, 'POSITION', 3), nor = read(p, 'NORMAL', 3), uv = read(p, 'TEXCOORD_0', 2), v = pos.length / 3, at5 = new Float32Array(v * 5); for (let i = 0; i < v; i++) at5.set([...nor.subarray(i * 3, i * 3 + 3), uv[i * 2], uv[i * 2 + 1]], i * 5); const hair = n.getName() === 'hair', part = src.length / 3 / body;
    (hair ? [H0, 900, 220] : n.getName() === 'pack' ? [1300, 700, 320] : [B0 * part, B1 * part, B2 * part]).forEach((want, l) => { let from = src; if (hair && l) from = cards(src, pos, l === 1 ? 5200 : 1600); let [idx, e] = src.length / 3 <= want ? [from, 0] : M.MeshoptSimplifier.simplifyWithAttributes(from, pos, 3, at5, 5, l > 1 ? [.1, .1, .1, .2, .2] : [.3, .3, .3, .8, .8], null, Math.round(want) * 3, l ? .25 : .05); if (l > 1 && idx.length / 3 > want * 1.5) [idx, e] = M.MeshoptSimplifier.simplifySloppy(from, pos, 3, null, Math.round(want) * 3, .2);
      const tri = new Uint32Array(idx); M.MeshoptEncoder.reorderMesh ? 0 : 0; const enc = M.MeshoptEncoder.encodeIndexBuffer(new Uint8Array(tri.buffer, 0, tri.byteLength), tri.length, 4); head.push([n.getName(), l, tri.length, v, at, enc.length]); blobs.push(enc); at += enc.length; log.push(`${n.getName()}${l}:${tri.length / 3}(${e.toFixed(3)})`); });
  }
  const j = Buffer.from(JSON.stringify(head)), h = Buffer.alloc(4); h.writeUInt32LE(j.length); fs.writeFileSync(`${out}/${name}.bin`, Buffer.concat([h, j, ...blobs.map(b => Buffer.from(b))])); console.log(name, fs.statSync(`${out}/${name}.bin`).size, log.join(' '));
}
