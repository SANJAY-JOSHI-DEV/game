// Houses from build.py to compressed GLB (near models gzipped as <id>.bin). usage: node tools/holds/pack.mjs <node_modules with gltf-transform, meshoptimizer> <folder with *.glb from glb.py> <assets/holds>
import { pathToFileURL } from 'url'; import fs from 'fs'; import { gzipSync } from 'zlib';
console.warn = () => {}; const [, , nm, src, dst] = process.argv, imp = (...p) => p.reduce((a, q) => a.catch(() => import(pathToFileURL(`${nm}/${q}`).href)), Promise.reject());
const { NodeIO } = await imp('@gltf-transform/core/dist/index.modern.js', '@gltf-transform/core/dist/index.js'), E = await imp('@gltf-transform/extensions/dist/index.modern.js', '@gltf-transform/extensions/dist/index.js'), F = await imp('@gltf-transform/functions/dist/index.modern.js', '@gltf-transform/functions/dist/index.js'), M = await imp('meshoptimizer/index.js', 'meshoptimizer/index.module.js');
await M.MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(E.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder }); let sum = 0;
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.glb'))) {
  const d = await io.read(`${src}/${f}`); await d.transform(F.reorder({ encoder: M.MeshoptEncoder, target: 'size' }), F.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 11, pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/, quantizationVolume: 'scene' }));
  d.createExtension(E.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: E.EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(`${dst}/${f}`, d); let n = fs.statSync(`${dst}/${f}`).size; if (f !== 'far.glb') { const z = gzipSync(fs.readFileSync(`${dst}/${f}`), { level: 9 }); fs.writeFileSync(`${dst}/${f.replace('.glb', '.bin')}`, z); fs.unlinkSync(`${dst}/${f}`); n = z.length; } sum += n; console.log(f, n / 1024 | 0, 'KB');
}
console.log('all', sum / 1048576);
