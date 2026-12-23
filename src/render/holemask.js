// Which 1 m squares of the ground are dug out, for the shaders that draw the smooth ground and the grass:
// one texel per square of the world.
import * as THREE from 'three';

const N = 2048, data = new Uint8Array(N * N), tex = new THREE.DataTexture(data, N, N, THREE.RedFormat);
tex.needsUpdate = true;
export const uHole = { value: tex };
export function setHole(x, z, on) { const i = x + N / 2, j = z + N / 2; if (i < 0 || j < 0 || i >= N || j >= N) return; const v = on ? 255 : 0, q = j * N + i; if (data[q] !== v) { data[q] = v; tex.needsUpdate = true; } }
/** GLSL: is the square under world point (x, z) dug out? */
export const HOLE_GLSL = 'uniform sampler2D uHole; bool dugAt(vec2 p){ return texelFetch(uHole, clamp(ivec2(floor(p)) + 1024, ivec2(0), ivec2(2047)), 0).r > .5; }';
