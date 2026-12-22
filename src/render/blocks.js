// Player blocks: one mesh per 16 m column of the block world, hidden faces removed, soft corner shading baked in.
import * as THREE from 'three';
import { Kit, M } from './kit.js';
import { toGeometry } from './structures.js';
import { U } from './shared.js';
import { chunkKey, CH } from '../core/blocks.js';
const W = [1, 1, 1];
/** side layer, top layer, colour, metres per texture repeat */
const LOOK = { planks: [M.plankH, M.plankV, [1.25, 1.1, .92], 1.5], log: [M.bark, M.plankV, [1.5, 1.35, 1.15], 1.4], stone: [M.slate, M.slate, [1.35, 1.32, 1.25], 2], brick: [M.block, M.block, [1.3, 1.22, 1.1], 2], plaster: [M.plaster, M.plaster, [1.1, 1.04, .92], 2], roof: [M.tile, M.tile, [1.35, 1.05, .9], 2], thatch: [M.thatch, M.thatch, [1.4, 1.2, .85], 2], glass: [M.glass, M.glass, W, 1], lamp: [M.glass, M.plankV, [3, 1, 1], 1] };
const F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
/** Adds one cube to a kit. `solid(x,y,z)` hides covered faces and darkens inner corners. */
export function cube(K, x, y, z, t, solid, foot = 0) {
  const L = LOOK[t], fr = t === 'glass' || t === 'lamp';
  for (const [n, u, v] of F) {
    const h = solid(x + n[0], y + n[1], z + n[2]); if (h && (!see(h) || h === t)) continue; const at = (a, b) => { const p = [0, 1, 2].map(i => [x, y, z][i] + .5 + n[i] * .5 + u[i] * a + v[i] * b); if (foot && v[1] && b < -.49) p[1] -= foot; return p; }, S = (a, b) => { const c = solid(x + n[0] + u[0] * a + v[0] * b, y + n[1] + u[1] * a + v[1] * b, z + n[2] + u[2] * a + v[2] * b); return c && !see(c) ? 1 : 0; }, ao = (a, b) => { const p = S(a, 0), q = S(0, b); return 1 - .2 * (p && q ? 3 : p + q + S(a, b)); }, A = [ao(-1, -1), ao(1, -1), ao(1, 1), ao(-1, 1)], l = Math.abs(n[1]) ? L[1] : L[0], s = L[3], pu = (u[0] + u[2]) * (u[0] ? x : z) + (u[0] + u[2] < 0 ? -1 : 0), pv = v[1] ? y : v[2] * z - 1, q0 = K.i.length;
    if (fr) { const g = .42, e = t === 'lamp' ? [.55, .4, .28] : [.8, .7, .58]; K.quad(at(-g, -g).map((p, i) => p - n[i] * .04), at(g, -g).map((p, i) => p - n[i] * .04), at(g, g).map((p, i) => p - n[i] * .04), at(-g, g).map((p, i) => p - n[i] * .04), M.glass, L[2], 1, A); for (const [a, b, c, d] of [[-.5, -.5, .5, -g], [-.5, g, .5, .5], [-.5, -g, -g, g], [g, -g, .5, g], ...(t === 'glass' ? [[-.03, -g, .03, g], [-g, -.03, g, .03]] : [])]) K.quad(at(a, b), at(c, b), at(c, d), at(a, d), M.plankH, e, 1.2, A); continue; }
    K.quad(at(-.5, -.5), at(.5, -.5), at(.5, .5), at(-.5, .5), l, L[2], s, A, [pu / s, (v[1] ? pv - foot : pv) / s]); if (A[0] + A[2] < A[1] + A[3]) { const q = K.i[q0]; K.i.splice(q0, 6, q + 1, q + 2, q + 3, q + 1, q + 3, q); }
  }
}
const see = t => t === 'glass' || t === 'lamp';
export class BlockView {
  constructor(scene, sim, mat) {
    this.sim = sim; this.mat = mat; this.group = new THREE.Group(); scene.add(this.group); this.mesh = new Map(); this.lamps = new Map(); this.dirty = new Set(sim.blocks.map.keys());
    const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)); this.line = new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, toneMapped: false })); this.line.visible = false; this.line.frustumCulled = false; scene.add(this.line);
    this.uni = { ...U, uOk: { value: 1 } }; this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vN; void main(){ vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vN; uniform float uOk,uGl,uTime; void main(){ gl_FragColor=vec4(mix(vec3(1.,.14,.08),vec3(.75,.95,1.),uOk)*(.55+.45*abs(vN.y*.9+vN.x*.3))*uGl*(1.05+.2*sin(uTime*5.)),.34);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.ghost.visible = false; this.ghost.frustumCulled = false; scene.add(this.ghost);
  }
  /** One block changed: rebuild its column and, at the rim, the neighbours that share a face. */
  touch(x, z) { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.dirty.add(chunkKey(x + a, z + b)); }
  flush(n = 2) {
    for (const k of this.dirty) { if (n-- <= 0) break; this.dirty.delete(k); const old = this.mesh.get(k); if (old) { this.group.remove(old); old.geometry.dispose(); this.mesh.delete(k); } this.lamps.delete(k); if (!this.sim.blocks.map.has(k)) continue; const K = new Kit(), l = [], B = this.sim.blocks, solid = (x, y, z) => B.get(x, y, z)?.t; for (const [x, y, z, b] of B.list(k)) { const low = !B.get(x, y - 1, z) && Math.max(this.sim.g.raw(x, z), this.sim.g.raw(x + 1, z), this.sim.g.raw(x, z + 1), this.sim.g.raw(x + 1, z + 1)) > y - .6; cube(K, x, y, z, b.t, solid, low ? 1.1 : 0); if (b.t === 'lamp') l.push([x + .5, y + .5, z + .5]); } if (l.length) this.lamps.set(k, l); if (K.empty) continue; const m = new THREE.Mesh(toGeometry(K), this.mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); this.mesh.set(k, m); }
  }
  update(cam, view) { if (this.dirty.size) this.flush(); for (const m of this.mesh.values()) { const c = m.geometry.boundingSphere.center, d = Math.hypot(c.x - cam.x, c.z - cam.z); m.visible = d < view + CH; m.castShadow = d < 90; } }
  /** Marks the block being looked at and the free cell where the next one would go. */
  aim(hit, cell, ok) { this.line.visible = !!hit; if (hit) this.line.position.set(hit.x + .5, hit.y + .5, hit.z + .5); this.ghost.visible = !!cell; if (cell) { this.ghost.position.set(cell.x + .5, cell.y + .5, cell.z + .5); this.uni.uOk.value = ok ? 1 : 0; } }
}
