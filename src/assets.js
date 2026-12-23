// Loading: images into texture arrays, GLB models, and world generation in a worker.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { jobs } from './core/chunks.js';

/** Runs generation jobs in a worker; falls back to small main-thread slices if workers are blocked. */
export function makeWorker() {
  let w = null, id = 0, dead = false; const wait = new Map(), queue = []; let busy = false;
  const pump = () => { if (!queue.length) { busy = false; return; } busy = true; const [job, args, ok] = queue.shift(); ok(jobs[job](args)); setTimeout(pump, 8); };
  const local = (job, args) => new Promise(ok => { queue.push([job, args, ok]); if (!busy) { busy = true; setTimeout(pump, 0); } });
  try {
    w = new Worker(new URL('./core/worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const e = wait.get(data.id); wait.delete(data.id); e?.ok(data.r); };
    w.onerror = () => { dead = true; for (const e of wait.values()) local(e.job, e.args).then(e.ok); wait.clear(); };
  } catch { dead = true; }
  return (job, args) => dead ? local(job, args) : new Promise(ok => { wait.set(++id, { ok, job, args }); w.postMessage({ id, job, args }); });
}
const url = p => new URL('../assets/' + p, import.meta.url).href;
const image = async p => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = url(p); await i.decode().catch(() => { throw new Error('Could not load ' + p + '. Check your connection and try again.'); }); return i; };
export async function textureArray(files, size, aniso) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(size * size * 4 * files.length); const im = await Promise.all(files.map(image));
  im.forEach((i, k) => { x.drawImage(i, 0, 0, size, size); d.set(x.getImageData(0, 0, size, size).data, k * size * size * 4); });
  const t = new THREE.DataArrayTexture(d, size, size, files.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function texture(p, { srgb = true, repeat = false, aniso = 4, flip = false } = {}) { const t = new THREE.Texture(await image(p)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = flip; t.anisotropy = aniso; t.needsUpdate = true; return t; }
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
// Plain <img> decoding: hosts with a strict content policy refuse the fetch() of blob URLs that ImageBitmap needs.
gl.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img-textures' }; });
export const model = p => gl.loadAsync(url(p));
export const json = p => fetch(url(p)).then(r => r.json());
/** Named meshes of a GLB with their world transform baked in. */
export async function meshes(p) { const g = await model(p), o = []; g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (m.isMesh) { const n = m.name && !m.name.startsWith('mesh') ? m.name : m.parent.name; for (const k of ['position', 'normal']) { const a = m.geometry.attributes[k], f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } m.geometry.setAttribute(k, new THREE.BufferAttribute(f, 3)); } m.geometry.applyMatrix4(m.matrixWorld); o.push({ name: n, geometry: m.geometry, material: m.material }); } }); return o; }
export async function geometries(p) { const g = await model(p), o = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (m.isMesh) o[m.name] = m.geometry; }); return o; }
/** One sheet of 4 x 4 tiles as a texture array, so that every tile repeats without seams. */
export async function tiles(p, aniso = 4) { const im = await image(p), n = im.width / 4, c = document.createElement('canvas'); c.width = n; c.height = n * 16; const x = c.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < 16; i++) x.drawImage(im, i % 4 * n, (i >> 2) * n, n, n, 0, i * n, n, n); const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, n, n * 16).data.buffer), n, n, 16); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; }
/** Compact meshes made by tools/car/export.py: header, then per mesh int16 positions, int8 normals, uint8 colour and surface data, int16 uv (only with a fourth header entry), uint16 indices. */
export async function binary(p) {
  const r = await fetch(url(p)); if (!r.ok) throw new Error('Could not load ' + p); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), o = {}; let base = 8 + n;
  for (const k in H) { const [v, i, off, uv] = H[k], g = o[k] = new THREE.BufferGeometry(); let a = base + off; const q = new Int16Array(b, a, v * 4), f = new Float32Array(v * 3); for (let j = 0; j < v; j++) for (let c = 0; c < 3; c++) f[j * 3 + c] = q[j * 4 + c] * 3 / 32767; a += v * 8; g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, a, v * 4), 4, true)); a += v * 4; g.setAttribute('_c', new THREE.BufferAttribute(new Uint8Array(b, a, v * 4), 4, true)); a += v * 4; g.setAttribute('_d', new THREE.BufferAttribute(new Uint8Array(b, a, v * 4), 4, true)); a += v * 4; if (uv) { g.setAttribute('_t', new THREE.BufferAttribute(new Int16Array(b, a, v * 2), 2)); a += v * 4; } g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, a, i), 1)); g.computeBoundingSphere(); }
  return o;
}
/** Rigged animals made by tools/animals/export.py: {name: {J: rest joints, geo: [three detail levels]}, rig: {B, P}}. */
export async function beasts(p) {
  const r = await fetch(url(p)); if (!r.ok) throw new Error('Could not load ' + p); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), o = { rig: H._ }, base = 8 + n;
  for (const k in H) { if (k === '_') continue; const { S, J, L } = H[k]; o[k] = { J, geo: L.map(([v, i, off]) => { const g = new THREE.BufferGeometry(); let a = base + off; const q = new Int16Array(b, a, v * 4), f = new Float32Array(v * 3); for (let j = 0; j < v; j++) for (let c = 0; c < 3; c++) f[j * 3 + c] = q[j * 4 + c] * S / 32767; a += v * 8; g.setAttribute('position', new THREE.BufferAttribute(f, 3));
    for (const [name, T, norm] of [['normal', Int8Array, true], ['_c', Uint8Array, true], ['_d', Uint8Array, true], ['skinIndex', Uint8Array, false], ['skinWeight', Uint8Array, true]]) { g.setAttribute(name, new THREE.BufferAttribute(new T(b, a, v * 4), 4, norm)); a += v * 4; } g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, a, i), 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; return g; }) }; }
  return o;
}
