// Compresses people and movements for phones. usage: node pack.mjs <node_modules> <out dir> <in.glb>...
import { pathToFileURL } from 'url'; import fs from 'fs';
const [, , nm, out, ...files] = process.argv, imp = p => import(pathToFileURL(`${nm}/${p}`).href), pick = n => imp(`@gltf-transform/${n}/dist/index.modern.js`).catch(() => imp(`@gltf-transform/${n}/dist/index.js`));
const { NodeIO } = await pick('core'), E = await pick('extensions'), F = await pick('functions'), M = await imp('meshoptimizer/index.js').catch(() => imp('meshoptimizer/index.module.js')); await M.MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(E.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder });
for (const f of files) {
  const d = await io.read(f), moves = f.includes('moves'); await d.transform(F.resample({ ready: Promise.resolve(), tolerance: moves ? 6e-4 : 1e-4 }), F.reorder({ encoder: M.MeshoptEncoder }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }));
  d.createExtension(E.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: E.EXTMeshoptCompression.EncoderMethod.QUANTIZE }); const o = `${out}/${f.split('/').pop()}`; await io.write(o, d); console.log(f.split('/').pop(), (fs.statSync(f).size / 1024 | 0) + ' ->', (fs.statSync(o).size / 1024 | 0) + ' KB');
}
