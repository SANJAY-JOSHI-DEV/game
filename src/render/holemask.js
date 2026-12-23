// Which 1 m squares of the ground are dug out, for the shaders that draw the smooth ground and the grass:
// one texel per square of the world.
import * as THREE from 'three';

const N = 2048, data = new Uint8Array(N * N), tex = new THREE.DataTexture(data, N, N, THREE.RedFormat);
tex.needsUpdate = true;
export const uHole = { value: tex };
const cells = new Map(); let changes = 0;                              // 32 m squares with holes in them
export function setHole(x, z, on) {
  const i = x + N / 2, j = z + N / 2; if (i < 0 || j < 0 || i >= N || j >= N) return; const v = on ? 255 : 0, q = j * N + i; if (data[q] === v) return;
  data[q] = v; tex.addUpdateRange(q * 4, 4); /* three counts four numbers per texel, whatever the format */ tex.needsUpdate = true; const k = (i >> 5) * 64 + (j >> 5), n = (cells.get(k) || 0) + (on ? 1 : -1); changes++; if (n > 0) cells.set(k, n); else cells.delete(k);
}
/** Counts every change, so that others can tell whether they are up to date. */
export const dugCount = () => changes;
export function dugIn(x, z, size) { if (!cells.size) return false; for (let i = (x + N / 2) >> 5; i < (x + size + N / 2) / 32; i++) for (let j = (z + N / 2) >> 5; j < (z + size + N / 2) / 32; j++) if (cells.has(i * 64 + j)) return true; return false; }
/** GLSL: is the square under world point (x, z) dug out? */
export const HOLE_GLSL = 'uniform sampler2D uHole; bool dugAt(vec2 p){ return texelFetch(uHole, clamp(ivec2(floor(p)) + 1024, ivec2(0), ivec2(2047)), 0).r > .5; }';
