// Compresses people and movements for phones. usage: node pack.mjs <node_modules> <out dir> <in.glb>...
// People made by wear/make.py also get a light far-away mesh ("body_lod") and a second file with half-size textures (<name>_s.glb).
import { pathToFileURL } from 'url'; import fs from 'fs';
const [, , nm, out, ...files] = process.argv, imp = p => import(pathToFileURL(`${nm}/${p}`).href), pick = n => imp(`@gltf-transform/${n}/dist/index.modern.js`).catch(() => imp(`@gltf-transform/${n}/dist/index.js`));
const { NodeIO } = await pick('core'), E = await pick('extensions'), F = await pick('functions'), M = await imp('meshoptimizer/index.js').catch(() => imp('meshoptimizer/index.module.js')); await M.MeshoptEncoder.ready; await M.MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(E.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder });
const sharp = await import(pathToFileURL(`${nm}/sharp/dist/index.mjs`).href).then(m => m.default).catch(() => null);
/** Shares every vertex with the full mesh, only the triangle list is shorter. */
function light(d, share) {
  const body = d.getRoot().listNodes().find(n => n.getName() === 'body'), p = body.getMesh().listPrimitives()[0], pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), n = pos.getCount(), at = new Float32Array(n * 5); const a = [], b = [];
  for (let i = 0; i < n; i++) { nor.getElement(i, a); uv.getElement(i, b); at.set([...a, ...b], i * 5); }
  const src = new Uint32Array(p.getIndices().getArray()), [idx, err] = M.MeshoptSimplifier.simplifyWithAttributes(src, new Float32Array(pos.getArray()), 3, at, 5, [.4, .4, .4, .8, .8], null, Math.round(src.length * share / 3) * 3, .05), Q = d.createPrimitive().setMaterial(p.getMaterial()).setIndices(d.createAccessor().setType('SCALAR').setArray(n < 65535 ? new Uint16Array(idx) : idx).setBuffer(d.getRoot().listBuffers()[0]));
  for (const s of p.listSemantics()) Q.setAttribute(s, p.getAttribute(s)); d.getRoot().listScenes()[0].addChild(d.createNode('body_lod').setMesh(d.createMesh('body_lod').addPrimitive(Q)).setSkin(body.getSkin())); return [src.length / 3, idx.length / 3, err.toFixed(3)];
}
async function shrink(d) { for (const t of d.getRoot().listTextures()) { const [w, h] = t.getSize(), i = sharp(Buffer.from(t.getImage())).resize(w >> 1, h >> 1, { kernel: 'lanczos3' }); t.setImage(new Uint8Array(await i.webp({ quality: 84, effort: 6, exact: true }).toBuffer())); } }
for (const f of files) {
  const d = await io.read(f), moves = f.includes('moves'), hero = d.getRoot().listMaterials().some(m => m.getName() === 'hero'); await d.transform(F.resample({ ready: Promise.resolve(), tolerance: moves ? 6e-4 : 1e-4 }), F.reorder({ encoder: M.MeshoptEncoder })); const lod = hero && light(d, .24); await d.transform(F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8, quantizationVolume: 'scene' }));
  d.createExtension(E.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: E.EXTMeshoptCompression.EncoderMethod.QUANTIZE }); const name = f.split('/').pop(), put = async o => { await io.write(`${out}/${o}`, d); return `${o} ${fs.statSync(`${out}/${o}`).size / 1024 | 0} KB`; }; const log = [`${fs.statSync(f).size / 1024 | 0} KB ->`, await put(name)]; if (hero) { await shrink(d); log.push(await put(name.replace('.glb', '_s.glb')), 'triangles', lod.join(' ')); } console.log(...log);
}
