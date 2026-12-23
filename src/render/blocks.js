// Player blocks: one mesh per 16 m column of the block world, hidden faces removed, soft corner shading baked in.
// Leaves and window glass get their own mesh only where a column has them. Outline, ghost and cracks show what you aim at.
import * as THREE from 'three';
import { patch, U } from './shared.js';
import { uNight } from './structures.js';
import { chunkKey, CH, INFO, FACE, turn } from '../core/blocks.js';
import { atlas, cracks, LAYERS, NAMES, L, S } from '../play/craft/textures.js';
import { Drops } from './toys.js';
import { setHole } from './holemask.js';

const DIRS = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
const SIDE = { log: ['bark', 'log_end', 'log_end'], log_pine: ['bark_pine', 'log_end', 'log_end'], grass: ['grass_side', 'grass_top', 'dirt'], chest: ['chest_side', 'chest_top', 'chest_top'], furnace: ['furnace_side', 'furnace_side', 'furnace_side'], slab: ['planks'], cslab: ['cobble'], stairs: ['planks'], cstairs: ['cobble'], fence: ['planks'], ladder: ['planks'], door: ['door_low'], doorx: ['door_low'], brick: ['brick'] };
const FRONT = [2, 0, 3, 1];   // which of the six faces looks towards facing 0..3
/** Texture layer of one face of a block. */
export function layerOf(t, face, upper) {
  const b = INFO[t].base; if ((b === 'door' || b === 'doorx') && upper) return L.door_top; if ((b === 'chest' || b === 'furnace') && face === FRONT[INFO[t].f]) return L[b === 'chest' ? 'chest_front' : 'furnace_front'];
  const s = SIDE[b]; return L[s ? (face === 4 ? s[1] || s[0] : face === 5 ? s[2] || s[0] : s[0]) : b];
}
const rot = (list, f) => list.map(b => b.length > 6 ? [...turn(b, f), b[6]] : turn(b, f));
// Plants, the camp fire and the bed are drawn from small boxes, each naming its own surface.
const box = (a, b, c, d, e, f, layer) => [a, b, c, d, e, f, layer];
const BUSH = [box(.14, 0, .14, .86, .62, .86, 'leaves'), box(.28, .56, .24, .72, .84, .7, 'leaves')];
const DECOR = {
  bush: BUSH, bush_berry: [...BUSH, ...[[.1, .34, .4], [.86, .28, .6], [.5, .42, .86], [.36, .44, .1], [.42, .84, .42], [.6, .84, .56]].map(([x, y, z]) => box(x - .06, y - .06, z - .06, x + .06, y + .06, z + .06, 'red'))],
  sprout: [box(.42, 0, .42, .5, .1, .5, 'white'), box(.56, 0, .56, .62, .07, .62, 'white')],
  shroom: [box(.3, 0, .32, .42, .26, .44, 'white'), box(.2, .24, .22, .52, .38, .54, 'red'), box(.58, 0, .56, .66, .16, .64, 'white'), box(.5, .15, .48, .74, .25, .72, 'red')],
  campfire: [box(.08, 0, .28, .92, .16, .44, 'bark'), box(.08, 0, .56, .92, .16, .72, 'bark'), box(.28, .12, .08, .44, .28, .92, 'bark'), box(.56, .12, .08, .72, .28, .92, 'bark'), box(.36, .1, .36, .64, .46, .64, 'lamp'), box(.43, .44, .43, .57, .66, .57, 'lamp')],
  bed: [box(.02, 0, 0, .98, .28, 1, 'planks'), box(.06, .28, 0, .94, .46, 1, 'red')],
  bedh: [box(.02, 0, 0, .98, .28, 1, 'planks'), box(.06, .28, 0, .94, .44, .98, 'red'), box(.18, .42, .5, .82, .56, .88, 'white'), box(.02, 0, .9, .98, .8, 1, 'planks')],
};
const LADDER = [[.12, 0, .02, .2, 1, .1], [.8, 0, .02, .88, 1, .1], ...[.08, .33, .58, .83].map(y => [.2, y, .03, .8, y + .07, .09])];
/** The boxes a block is drawn from. `joins(x,y,z)` tells a fence where its rails go. */
const shapes = new Map(), ARM = FACE.map(([a, c]) => [.38, .76].map(h => a > 0 ? [.625, h, .44, 1, h + .18, .56] : a < 0 ? [0, h, .44, .375, h + .18, .56] : c > 0 ? [.44, h, .625, .56, h + .18, 1] : [.44, h, 0, .56, h + .18, .375]));
export function shapeOf(t, x, y, z, joins) {
  const I = INFO[t], mask = I.shape === 'fence' ? FACE.reduce((m, [a, c], i) => joins?.(x + a, y, z + c) ? m | 1 << i : m, 0) : 0, key = t + mask; let out = shapes.get(key); if (out) return out;
  if (DECOR[I.base]) out = rot(DECOR[I.base], I.f || 0); else if (!I.shape) out = [[0, 0, 0, 1, 1, 1]]; else if (I.shape === 'ladder') out = rot(LADDER, I.f); else if (I.shape === 'door') out = rot([[0, 0, .84, 1, 1, 1]], I.f); else if (I.shape === 'doorx') out = rot([[0, 0, 0, .16, 1, 1]], I.f);
  else if (I.shape === 'chest') out = rot([[.06, 0, .06, .94, .86, .94], [.43, .46, .94, .57, .68, .98]], I.f); else if (I.shape === 'lantern') out = [[.26, 0, .26, .74, .6, .74], [.4, .6, .4, .6, .74, .6]]; else if (I.shape === 'slab') out = [[0, 0, 0, 1, .5, 1]]; else if (I.shape === 'stairs') out = rot([[0, 0, 0, 1, .5, 1], [0, .5, 0, 1, 1, .5]], I.f);
  else out = [[.375, 0, .375, .625, 1.1, .625], ...ARM.flatMap((l, i) => mask & 1 << i ? l : [])];
  shapes.set(key, out); return out;
}
const CORNER = DIRS.map(([n, u, v]) => [0, 1, 2, 3].map(c => [0, 1, 2].map(k => { const a = c === 1 || c === 2, b = c > 1; return (n[k] ? n[k] > 0 : u[k] ? (u[k] > 0) === a : (v[k] > 0) === b) ? k + 3 : k; })));
class Buf {
  constructor() { this.p = []; this.n = []; this.k = []; this.a = []; this.i = []; }
  /** One face of a box: `f` 0..5, box in cell units, light at the four corners. */
  face(x, y, z, f, q, layer, s, ao, drop = 0) {
    const [n, u, v] = DIRS[f], C = CORNER[f], base = this.p.length / 3;
    for (let c = 0; c < 4; c++) {
      const w = C[c], px = x + q[w[0]], pz = z + q[w[2]]; let py = y + q[w[1]]; if (drop && v[1] && c < 2) py -= drop;
      this.p.push(px, py, pz); this.n.push(n[0], n[1], n[2]); this.k.push((px * u[0] + py * u[1] + pz * u[2]) / s, -(px * v[0] + py * v[1] + pz * v[2]) / s, layer); this.a.push(ao ? ao[c] : 1);
    }
    if (ao && ao[0] + ao[2] < ao[1] + ao[3]) this.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base); else this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Two slanted quads through a cell, a little bigger than it. */
  sprays(x, y, z, layer, turn) {
    for (const [dx, dz] of turn ? [[.66, .42], [-.42, .66]] : [[.42, .66], [-.66, .42]]) {
      const base = this.p.length / 3, l = Math.hypot(dx, dz);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + .5 + a * dx, y + .5 + b * .68, z + .5 + a * dz); this.n.push(-dz / l * .55, .83, dx / l * .55); this.k.push(a * .6 + .5 + turn * .37, -b * .6 + .5, layer); this.a.push(b < 0 ? .72 : 1); }
      this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  geometry() {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry(), A = (a, T, n, norm) => new THREE.BufferAttribute(new T(a), n, norm);
    g.setAttribute('position', A(this.p, Float32Array, 3)); g.setAttribute('normal', A(this.n, Float32Array, 3)); g.setAttribute('kuv', A(this.k, Float32Array, 3)); g.setAttribute('ao', A(this.a, Float32Array, 1)); g.setIndex(A(this.i, Uint32Array, 1)); g.computeBoundingSphere(); return g;
  }
}
// ---- dug ground: the walls, floors and roofs of holes. Only the air side is walked, so no face is made twice.
const EARTH = { grass: ['grass_side', 'grass_top', 'dirt'] };
function meshHoles(G, k, buf, stratum) {
  const H = G.holes, layer = (x, y, z, f) => { const m = stratum(x + .5, z + .5, H.level(x, z) - 1 - y), s = EARTH[m]; return L[s ? (f === 4 ? s[1] : f === 5 ? s[2] : s[0]) : m]; };
  const solid = (x, y, z) => H.solid(x, y, z), dark = d => Math.max(.3, 1 - Math.max(0, d) * .085);
  const IN = [1, 0, 3, 2, 5, 4];
  for (const c of H.list(k)) {
    const { x, z, t } = c, corner = [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]].map(([a, b]) => G.raw(a, b)); let high = Math.max(...corner, t);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) high = Math.max(high, H.get(x + a, z + b)?.t ?? G.raw(x + .5 + a, z + .5 + b) + .5);
    for (let y = t - 13; y < Math.ceil(high); y++) {
      if (solid(x, y, z)) continue; const deep = G.raw(x + .5, z + .5) - y;
      for (let f = 0; f < 6; f++) {
        const n = DIRS[f][0], X = x + n[0], Y = y + n[1], Z = z + n[2], other = n[1] ? null : H.get(X, Z);
        let top = null;   // for a wall against untouched ground: the smooth surface at the two shared corners
        if (n[1]) { if (!solid(x, Y, z)) continue; }
        else if (other) { if (!solid(X, Y, Z)) continue; }
        else { const ex = n[0] > 0 ? [x + 1, x + 1] : n[0] < 0 ? [x, x] : [x, x + 1], ez = n[2] > 0 ? [z + 1, z + 1] : n[2] < 0 ? [z, z] : [z, z + 1]; top = [G.raw(ex[0], ez[0]) - y, G.raw(ex[1], ez[1]) - y]; if (Math.max(...top) <= 0) continue; }
        // the face points back into the air cell: the opposite direction of where the earth is
        const F = IN[f], [N, u, v] = DIRS[F], cube = [X, Y, Z], base = buf.p.length / 3, layerNo = layer(X, Math.min(Y, H.level(X, Z) - 1), Z, F), s = LAYERS[NAMES[layerNo]][0];
        for (let i = 0; i < 4; i++) {
          const a = i === 1 || i === 2 ? 1 : -1, b = i > 1 ? 1 : -1, at = [0, 1, 2].map(q => [x, y, z][q] + .5 - N[q] * .5 + u[q] * a * .5 + v[q] * b * .5);
          if (top) { const e = n[0] ? (at[2] > z + .5 ? 1 : 0) : at[0] > x + .5 ? 1 : 0; if (at[1] > y + .5) at[1] = y + Math.max(0, Math.min(1, top[e])); }
          // corners where the air cell meets more earth are darker, and everything darkens going down
          const at2 = (p, q) => solid(x + u[0] * p + v[0] * q, y + u[1] * p + v[1] * q, z + u[2] * p + v[2] * q) ? 1 : 0, p = at2(a, 0), q = at2(0, b), ao = 1 - .18 * (p && q ? 3 : p + q + at2(a, b));
          buf.p.push(...at); buf.n.push(...N); buf.k.push((at[0] * u[0] + at[1] * u[1] + at[2] * u[2]) / s, -(at[0] * v[0] + at[1] * v[1] + at[2] * v[2]) / s, layerNo); buf.a.push(ao * dark(G.raw(x + .5, z + .5) - at[1]));
        }
        buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    // downhill the floor of a hole can stand above the ground beside it: close that with the side of the earth
    if (!(c.m & 1)) continue;
    let floor = t; while (!solid(x, floor - 1, z)) floor--;
    for (const [f, a, b, i, j] of [[0, 1, 0, 1, 3], [1, -1, 0, 0, 2], [2, 0, 1, 2, 3], [3, 0, -1, 0, 1]]) {
      if (H.get(x + a, z + b) || Math.min(corner[i], corner[j]) >= floor) continue; const lo = Math.min(corner[i], corner[j]) - .05, n = layer(x, floor - 1, z, f);
      buf.face(x, lo, z, f, [0, 0, 0, 1, floor - lo, 1], n, LAYERS[NAMES[n]][0], null);
    }
  }
}
/** Builds the faces of one column: { solid, leaves, glass, lamps }. `ground(x,z)` closes the gap under blocks on a slope. */
export function meshChunk(B, k, ground, earth) {
  const out = { solid: new Buf(), leaves: new Buf(), glass: new Buf(), lamps: [] }, opaque = (x, y, z) => { const b = B.get(x, y, z); return !!b && !INFO[b.t].see; }, joins = (x, y, z) => B.joins(x, y, z);
  for (const [x, y, z, b] of B.list(k)) {
    const I = INFO[b.t], t = b.t, into = t === 'glass' ? out.glass : t === 'leaves' ? out.leaves : out.solid; if (I.light) out.lamps.push([x + .5, y + .5, z + .5]);
    if (I.shape) {
      const upper = (I.base === 'door' || I.base === 'doorx') && B.get(x, y - 1, z)?.t === t, whole = [0, 0, 0, 1, 1, 1];
      const up = B.lift?.(t, x, y, z) || 0; for (const q of shapeOf(t, x, y, z, joins)) for (let f = 0; f < 6; f++) { const n = DIRS[f][0], axis = n[0] ? 0 : n[1] ? 1 : 2, edge = n[axis] > 0 ? q[axis + 3] === 1 : q[axis] === 0; if (edge && opaque(x + n[0], y + n[1], z + n[2])) continue; const layer = q[6] ? L[q[6]] : layerOf(t, f, upper), ao = f === 5 ? [.7, .7, .7, .7] : null; into.face(x, y + up, z, f, q, layer, LAYERS[NAMES[layer]][0], ao); }
      continue;
    }
    if (t === 'leaves' && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]].some(([a, c, d]) => !B.get(x + a, y + c, z + d))) out.leaves.sprays(x, y, z, layerOf(t, 0, false), (x + y + z) & 1);
    let drop = 0; if (ground && !B.get(x, y - 1, z)) { const h = [ground(x, z), ground(x + 1, z), ground(x, z + 1), ground(x + 1, z + 1)], lo = Math.min(...h); if (lo < y && Math.max(...h) > y - .6) drop = Math.min(1.1, y - lo + .05); }
    for (let f = 0; f < 6; f++) {
      const [n, u, v] = DIRS[f], nb = B.get(x + n[0], y + n[1], z + n[2]); if (nb && (!INFO[nb.t].see || nb.t === t && (t === 'glass' || t === 'leaves'))) continue;
      const fx = x + n[0], fy = y + n[1], fz = z + n[2], S0 = (a, c) => opaque(fx + u[0] * a + v[0] * c, fy + u[1] * a + v[1] * c, fz + u[2] * a + v[2] * c) ? 1 : 0, corner = (a, c) => { const p = S0(a, 0), q = S0(0, c); return 1 - .2 * (p && q ? 3 : p + q + S0(a, c)); };
      const layer = layerOf(t, f, false); into.face(x, y, z, f, [0, 0, 0, 1, 1, 1], layer, LAYERS[NAMES[layer]][0], [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], drop);
    }
  }
  if (earth) meshHoles(earth.g, k, out.solid, earth.stratum);
  return out;
}
/** `alpha`: an optional grey picture per layer packed into the fourth channel (never through a canvas, which would spoil the colours under it). */
const toArray = (list, alpha) => { const d = new Uint8Array(S * S * 4 * list.length); list.forEach((c, k) => { d.set(c.getContext('2d').getImageData(0, 0, S, S).data, k * S * S * 4); if (alpha) { const a = alpha[k].getContext('2d').getImageData(0, 0, S, S).data; for (let i = 0; i < S * S; i++) d[k * S * S * 4 + i * 4 + 3] = a[i * 4]; } }); const t = new THREE.DataArrayTexture(d, S, S, list.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
/** Physically lit material over the layer arrays. kind: 'solid' | 'leaves' | 'glass'. */
function material(uni, kind) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9 }); m.userData.uniforms = uni; if (kind === 'glass') { m.transparent = true; m.depthWrite = false; } if (kind === 'leaves') m.side = THREE.DoubleSide;
  return patch(m, {
    key: 'blocks-' + kind, lamps: false, vertHead: 'attribute vec3 kuv; attribute float ao; varying vec3 vK; varying float vAo; varying vec3 vN0;', vert: 'vK=kuv; vAo=ao; vN0=normal;',
    head: `varying vec3 vK,vN0; varying float vAo; uniform mediump sampler2DArray uBA,uBN; uniform vec4 uBM[${NAMES.length}]; uniform float uNight;`,
    // the block's edges are slightly worn and every block a touch different, so a wall still reads as separate blocks
    map: `int kl=int(vK.z+.5); vec4 bm=uBM[kl]; vec4 bt=texture(uBA,vec3(vK.xy,float(kl))); ${kind === 'leaves' ? 'if(bt.a<.45) discard;' : ''}
      vec3 an=abs(vN0); vec3 cellp=vW-vN0*.02; vec2 fp=an.x>.5?cellp.zy:an.y>.5?cellp.xz:cellp.xy; vec2 fe=fract(fp); vec2 ed=min(fe,1.-fe); float px=max(fwidth(fp.x),fwidth(fp.y)); float edge=(1.-smoothstep(.0,.028+px,min(ed.x,ed.y)))*clamp(1.-px*7.,0.,1.);
      vec3 cell=floor(cellp); float vary=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
      vec3 bc=bt.rgb*bt.rgb*(bt.rgb*.305+.695); float drift=texture2D(uNoise,cellp.xz*.061+cellp.y*.047).r; bc*=(.93+.13*vary)*(.86+.28*drift)*(1.-.34*edge)*mix(.34,1.,vAo); diffuseColor.rgb=bc; ${kind === 'glass' ? 'diffuseColor.a=max(bt.a,.14);' : ''}`,
    rough: 'vec4 bn=texture(uBN,vec3(vK.xy,float(kl))); float roughnessFactor=clamp(bm.x*bn.a*1.992*(1.-.3*uRain),.04,1.);', metal: 'float metalnessFactor=bm.y;',
    normal: `{ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vK.xy),s1=dFdy(vK.xy); vec3 N=normal,a=cross(q1,N),b=cross(N,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)),sc=d==0.?0.:inversesqrt(d); vec2 xy=(bn.xy*2.-1.)*vec2(1.,-1.)*bm.w; normal=normalize(T*sc*xy.x+B*sc*xy.y+N); }`,
    // no reflection map: glass and polished metal take the sky's own colours. Lamp light saturates, so a room full of lamps glows without burning out.
    emissive: `if(bm.z>0.) totalEmissiveRadiance+=diffuseColor.rgb*bm.z*(.3+1.5*uNight)*smoothstep(.05,.45,dot(bt.rgb,vec3(.33)));
      { vec3 ll=lampLight(vW,normalize((vec4(normal,0.)*viewMatrix).xyz)); totalEmissiveRadiance+=diffuseColor.rgb*ll/(1.+ll*1.9)*(.45+.55*vAo); }
      ${kind === 'leaves' ? '' : `if(bm.y>0.||bm.x<.2){ vec3 V=normalize(vW-cameraPosition),Nw=normalize((vec4(normal,0.)*viewMatrix).xyz),R=reflect(V,Nw); vec3 sky=R.y>0.?mix(uHor,uZen,sqrt(R.y)):mix(uHor,uAmbGnd,min(-R.y*3.,1.)); float fr=pow(1.-max(dot(-V,Nw),0.),3.);
        ${kind === 'glass' ? 'totalEmissiveRadiance+=sky*(.12+.7*fr); diffuseColor.a=min(1.,diffuseColor.a+.45*fr);' : 'totalEmissiveRadiance+=diffuseColor.rgb*sky*bm.y*(.55+1.6*fr);'} }`}`,
    ao: 'reflectedLight.indirectDiffuse*=vAo; reflectedLight.indirectDiffuse+=diffuseColor.rgb*bm.y*.35*vAo;',
  });
}
export class BlockView {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.group = new THREE.Group(); scene.add(this.group); this.mesh = new Map(); this.lamps = new Map(); this.dirty = new Set([...sim.blocks.map.keys(), ...sim.g.holes.chunks.keys()]); for (const c of sim.g.holes.map.values()) setHole(c.x, c.z, c.m & 1); this.mats = null; this.slow = 0; this.built = 0;
    const bar = c => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false }));   // real strips: a one-pixel line vanishes on a sharp phone screen
    this.line = bar(0x0a0a0c); this.line.add(bar(0xffffff)); this.line.visible = false; this.line.frustumCulled = this.line.children[0].frustumCulled = false; this.edgeKey = ''; scene.add(this.line);
    this.uni = { ...U, uOk: { value: 1 } }; this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vN; void main(){ vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vN; uniform float uOk,uGl,uTime; void main(){ gl_FragColor=vec4(mix(vec3(1.,.14,.08),vec3(.75,.95,1.),uOk)*(.55+.45*abs(vN.y*.9+vN.x*.3))*uGl*(1.05+.2*sin(uTime*5.)),.26);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.ghost.visible = false; this.ghost.frustumCulled = false; scene.add(this.ghost);
    this.crackTex = cracks().map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }); this.crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: this.crackTex[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.crackMesh.visible = false; this.crackMesh.renderOrder = 2; scene.add(this.crackMesh);
    this.ready = atlas().then(a => { const uni = { uBA: { value: toArray(a.albedo) }, uBN: { value: toArray(a.normal, a.rough) }, uBM: { value: NAMES.map(n => { const l = LAYERS[n]; return new THREE.Vector4(l[1], l[2], l[3], l[4]); }) }, uNight }; this.mats = { solid: material(uni, 'solid'), leaves: material(uni, 'leaves'), glass: material(uni, 'glass') }; this.drops = new Drops(scene, this.sim, this.mats.solid, Buf); }).catch(e => console.warn('Block textures could not be loaded', e));
  }
  /** One block changed: rebuild its column and, at the rim, the neighbours that share a face. */
  touch(x, z) { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.dirty.add(chunkKey(x + a, z + b)); }
  /** A column of the ground changed: cut or close the smooth ground over it and rebuild what it shows. */
  hole(x, z) { setHole(x, z, this.sim.g.holes.get(x, z)?.m & 1); this.touch(x, z); if (this.mats) { const k = chunkKey(x, z); this.dirty.delete(k); this.build(k); } }
  /** The square of ground being looked at, lying on the surface. `h` is the smooth ground there, 0 in a hole. */
  mark(c, h) { const up = h ? Math.max(0, h - c.y - 1) : 0; this.outline({ x: c.x, y: c.y, z: c.z, box: [0, h ? Math.min(.9, h - c.y - .06) : 0, 0, 1, 1 + up, 1] }); }
  /** An empty shape with the same data as a real one, to build the shaders with. */
  sample() { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['kuv', 3], ['ao', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n)); return g; }
  build(k) {
    const old = this.mesh.get(k); if (old) { for (const m of old) { this.group.remove(m); m.geometry.dispose(); } this.mesh.delete(k); } this.lamps.delete(k); if (!this.sim.blocks.map.has(k) && !this.sim.g.holes.chunks.has(k)) return;
    const t0 = performance.now(), o = meshChunk(this.sim.blocks, k, (x, z) => this.sim.g.holes.near(x, z, 0) ? Infinity : this.sim.g.raw(x, z), this.sim.g.holes.size ? { g: this.sim.g, stratum: (x, z, d) => this.sim.sys.craft.stratum(x, z, d) } : null), list = [];
    for (const n of ['solid', 'leaves', 'glass']) { const g = o[n].geometry(); if (!g) continue; const m = new THREE.Mesh(g, this.mats[n]); m.castShadow = n !== 'glass'; m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); list.push(m); }
    // a column that only holds berry bushes and mushrooms is small: it is not drawn from far off, so it costs no draw call there
    if (!this.sim.g.holes.chunks.has(k) && [...this.sim.blocks.map.get(k)?.values() || []].every(b => INFO[b.t].plant)) list.far = 45; if (o.lamps.length) this.lamps.set(k, o.lamps); if (list.length) this.mesh.set(k, list); this.slow = Math.max(this.slow, performance.now() - t0); this.built++;
  }
  /** At most two columns a frame, and only one when that took longer than 3 ms; the nearest first, so a big change never stalls the picture. */
  flush(n = 2, at) {
    if (!this.mats) return; const t0 = performance.now(); let some = false; while (n-- > 0 && this.dirty.size && !(at && some && performance.now() - t0 > 3)) { some = true; let best, d = Infinity; for (const k of this.dirty) { const q = at ? Math.hypot((Math.floor(k / 4096) - 2048) * CH + 8 - at.x, (k % 4096 - 2048) * CH + 8 - at.z) : 0; if (q < d) { d = q; best = k; } if (!at) break; } this.dirty.delete(best); this.build(best); }
  }
  update(cam, view) { if (this.dirty.size) this.flush(2, cam); for (const list of this.mesh.values()) { const c = list[0].geometry.boundingSphere.center, d = Math.hypot(c.x - cam.x, c.z - cam.z); for (const m of list) { m.visible = d < (list.far || view) + CH; if (m.material !== this.mats.glass) m.castShadow = d < 90; } } this.drops?.update(cam); }
  bounds(obj, x, y, z, b, grow) { const q = b || [0, 0, 0, 1, 1, 1]; obj.position.set(x + (q[0] + q[3]) / 2, y + (q[1] + q[4]) / 2, z + (q[2] + q[5]) / 2); obj.scale.set(q[3] - q[0] + grow, q[4] - q[1] + grow, q[5] - q[2] + grow); obj.visible = true; }
  /** Outer box of a placed block, in cell units. */
  outer(x, y, z) { const B = this.sim.blocks, b = B.get(x, y, z); if (!b || !INFO[b.t].shape) return null; const l = B.hitBoxes(b, x, y, z); return [0, 1, 2, 3, 4, 5].map(i => (i < 3 ? Math.min : Math.max)(...l.map(q => q[i]))); }
  /** The twelve edges of a box of size w,h,d as thin solid strips. */
  edges(w, h, d, t, out) {
    const list = [], size = [w, h, d];
    for (let axis = 0; axis < 3; axis++) for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = [t, t, t], p = [0, 0, 0], u = (axis + 1) % 3, v = (axis + 2) % 3; s[axis] = size[axis] + t; p[u] = a * (size[u] / 2 + out); p[v] = b * (size[v] / 2 + out); list.push(new THREE.BoxGeometry(...s).translate(...p)); }
    const g = new THREE.BufferGeometry(), pos = [], idx = []; for (const q of list) { const base = pos.length / 3; pos.push(...q.attributes.position.array); for (const i of q.index.array) idx.push(base + i); q.dispose(); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }
  outline(hit) {
    const q = hit.box || this.outer(hit.x, hit.y, hit.z) || [0, 0, 0, 1, 1, 1], w = q[3] - q[0] + .006, h = q[4] - q[1] + .006, d = q[5] - q[2] + .006, key = `${w},${h},${d}`, L = this.line;
    if (key !== this.edgeKey) { this.edgeKey = key; L.geometry.dispose(); L.children[0].geometry.dispose(); L.geometry = this.edges(w, h, d, .022, 0); L.children[0].geometry = this.edges(w, h, d, .009, .012); }
    L.position.set(hit.x + (q[0] + q[3]) / 2, hit.y + (q[1] + q[4]) / 2, hit.z + (q[2] + q[5]) / 2); L.visible = true;
  }
  /** Marks the block being looked at and the free cell where the next one would go. */
  aim(hit, cell, ok, box) { this.line.visible = false; this.ghost.visible = false; if (hit) this.outline(hit); if (cell) { this.bounds(this.ghost, cell.x, cell.y, cell.z, box, .004); this.uni.uOk.value = ok ? 1 : 0; } }
  /** Cracks on what is being broken; p 0..1, or nothing. */
  crack(hit, p) { const m = this.crackMesh; if (!hit || !(p > 0)) { m.visible = false; return; } this.bounds(m, hit.x, hit.y, hit.z, this.outer(hit.x, hit.y, hit.z), .008); const t = this.crackTex[Math.min(7, Math.floor(p * 8))]; if (m.material.map !== t) m.material.map = t; }
}
