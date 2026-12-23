// Compresses people and movements for phones. usage: node pack.mjs <node_modules> <out dir> <in.glb>...
// People made by wear/make.py also get a light far-away mesh ("body_lod"; two sheets: "body1_lod" too) and a second file with half-size textures (<name>_s.glb).
import { pathToFileURL } from 'url'; import fs from 'fs';
const [, , nm, out, ...files] = process.argv, imp = p => import(pathToFileURL(`${nm}/${p}`).href), pick = n => imp(`@gltf-transform/${n}/dist/index.modern.js`).catch(() => imp(`@gltf-transform/${n}/dist/index.js`));
const { NodeIO } = await pick('core'), E = await pick('extensions'), F = await pick('functions'), M = await imp('meshoptimizer/index.js').catch(() => imp('meshoptimizer/index.module.js')); await M.MeshoptEncoder.ready; await M.MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(E.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder });
const sharp = await import(pathToFileURL(`${nm}/sharp/dist/index.mjs`).href).then(m => m.default).catch(() => null);
const attrs = p => { const nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), n = nor.getCount(), at = new Float32Array(n * 5), a = [], b = []; for (let i = 0; i < n; i++) { nor.getElement(i, a); uv.getElement(i, b); at.set([...a, ...b], i * 5); } return at; };
/** A shorter triangle list over the same vertices. */
function fewer(d, p, share, err = .05) {
  const pos = p.getAttribute('POSITION'), n = pos.getCount(), src = new Uint32Array(p.getIndices().getArray()), [idx, e] = M.MeshoptSimplifier.simplifyWithAttributes(src, new Float32Array(pos.getArray()), 3, attrs(p), 5, [.4, .4, .4, .8, .8], null, Math.round(src.length * share / 3) * 3, err);
  return { idx: d.createAccessor().setType('SCALAR').setArray(n < 65535 ? new Uint16Array(idx) : idx).setBuffer(d.getRoot().listBuffers()[0]), n: idx.length / 3, from: src.length / 3, e };
}
const parts = d => d.getRoot().listNodes().filter(n => /^(body\d*|pack)$/.test(n.getName()));
/** The far-away mesh shares every vertex with the full one, only the triangle list is shorter. */
function light(d, share) {
  const log = []; for (const body of parts(d)) { const p = body.getMesh().listPrimitives()[0], f = fewer(d, p, share), Q = d.createPrimitive().setMaterial(p.getMaterial()).setIndices(f.idx), nm = body.getName() + '_lod'; for (const s of p.listSemantics()) Q.setAttribute(s, p.getAttribute(s)); d.getRoot().listScenes()[0].addChild(d.createNode(nm).setMesh(d.createMesh(nm).addPrimitive(Q)).setSkin(body.getSkin())); log.push(`${f.from} > ${f.n} (${f.e.toFixed(3)})`); } return log;
}
async function shrink(d) { for (const t of d.getRoot().listTextures()) { const [w, h] = t.getSize(), i = sharp(Buffer.from(t.getImage())).resize(w >> 1, h >> 1, { kernel: 'lanczos3' }); t.setImage(new Uint8Array(await i.webp({ quality: 84, effort: 6, exact: true }).toBuffer())); } }
const NEAR = 40000; // triangles of body, clothes and pack seen from close by
for (const f of files) {
  const d = await io.read(f), moves = /moves|acts/.test(f), hero = d.getRoot().listMaterials().some(m => /^hero/.test(m.getName())), hd = d.getRoot().listMaterials().some(m => m.getName() === 'hero2'); await d.transform(F.resample({ ready: Promise.resolve(), tolerance: moves ? 6e-4 : 1e-4 }), F.reorder({ encoder: M.MeshoptEncoder })); if (hd) { const n = parts(d).reduce((a, b) => a + b.getMesh().listPrimitives()[0].getIndices().getCount() / 3, 0); for (const b of parts(d)) { const p = b.getMesh().listPrimitives()[0], f = fewer(d, p, Math.min(1, NEAR / n), .004); p.setIndices(f.idx); console.log(b.getName(), f.from, '>', f.n, f.e.toFixed(4)); } await d.transform(F.prune(), F.reorder({ encoder: M.MeshoptEncoder })); } const lod = hero && (hd ? [] : light(d, .24)); if (!moves) await d.transform(F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8, quantizationVolume: 'scene' }));
  d.createExtension(E.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: E.EXTMeshoptCompression.EncoderMethod.QUANTIZE }); const name = f.split('/').pop(), put = async o => { await io.write(`${out}/${o}`, d); return `${o} ${fs.statSync(`${out}/${o}`).size / 1024 | 0} KB`; }; const log = [`${fs.statSync(f).size / 1024 | 0} KB ->`, await put(name)]; if (hero) { await shrink(d); if (hd) for (const b of parts(d)) { const p = b.getMesh().listPrimitives()[0]; p.setIndices(fewer(d, p, .5).idx); } log.push(await put(name.replace('.glb', '_s.glb')), 'triangles', lod.join(' ')); } console.log(...log);
}
