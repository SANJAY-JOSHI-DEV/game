// Buildings, bridges, scanned props, gates and lamps on top of the procedural kit.
import * as THREE from 'three';
import { patch, U, colorOf } from './shared.js';
import { Kit, piece, bridge, small, leaf, sails } from './kit.js';
import { landmarks } from '../core/landmarks.js';
import { BRIDGES, FALLS, TILE, hash, smooth } from '../core/world.js';
import { centre, lines, segDist, inside, PIECES } from '../core/build.js';
export const uNight = { value: 0 };
const KIT_HEAD = 'varying vec4 vT; varying vec3 vK; uniform mediump sampler2DArray uKA,uKN; uniform float uNight;';
export function kitMaterial(a, n) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9 }); m.userData.uniforms = { uKA: { value: a }, uKN: { value: n }, uNight };
  return patch(m, {
    key: 'kit', lamps: true, vertHead: 'attribute vec3 kuv; attribute vec4 tint; varying vec4 vT; varying vec3 vK;', vert: 'vT=tint; vK=kuv;', head: KIT_HEAD,
    map: `float kl=floor(vK.z+.5); vec3 kn=vec3(.5,.5,1.); { vec3 c=vec3(1.); if(kl<9.5){ c=texture(uKA,vec3(vK.xy,kl)).rgb; c=c*c*(c*.305+.695); kn=texture(uKN,vec3(vK.xy,kl)).rgb; c*=mix(.62,1.06,kn.b); } else if(kl>10.5) c=vec3(.018,.024,.028); float g=texture2D(uNoise,vW.xz*.19+vW.y*.23).r,h=texture2D(uNoise,(vW.xz+vW.yy)*.043).g; diffuseColor.rgb=c*(kl>10.5?vec3(1.):vT.rgb)*mix(.30,1.,vT.a)*mix(1.,.72+.56*h,step(kl,9.5)); if(kl<2.5||kl==5.||kl==6.||kl==8.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.058,.02)*(.5+kn.b),smoothstep(.58,.80,g+.16*(1.-vT.a))*.55); }`,
    rough: 'float roughnessFactor=kl>10.5?.12:kl==10.?.7:mix(.96,.80,kn.b)*(1.-.35*uRain);',
    normal: `if(kl<9.5){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vK.xy),s1=dFdy(vK.xy); vec3 N=normal,a=cross(q1,N),b=cross(N,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)),sc=d==0.?0.:inversesqrt(d); vec2 xy=(kn.xy*2.-1.)*1.15; normal=normalize(T*sc*xy.x+B*sc*xy.y+N); }`,
    emissive: 'if(kl>10.5) totalEmissiveRadiance+=vec3(1.,.52,.18)*uNight*(vT.r>2.?5.5:.9*step(.35,fract(sin(dot(floor(vW.xz*.31),vec2(12.9,78.2)))*437.5)));',
    ao: 'reflectedLight.indirectDiffuse*=vT.a; reflectedLight.indirectSpecular*=vT.a*step(kl,9.5)+step(10.5,kl)*1.6;',
  });
}
export function toGeometry(K) { const a = K.arrays(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3)); g.setAttribute('kuv', new THREE.BufferAttribute(a.kuv, 3)); g.setAttribute('tint', new THREE.BufferAttribute(a.tint, 4)); g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.computeBoundingSphere(); return g; }
const accent = p => { const g = colorOf(p).cloth; return [g.x * 1.1 + .01, g.y * 1.1 + .01, g.z * 1.1 + .01]; };

export class Structures {
  constructor(scene, sim, mats) {
    this.scene = scene; this.sim = sim; this.kit = mats.kit; this.group = new THREE.Group(); scene.add(this.group); this.fixed = []; this.dyn = new Map(); this.dirty = new Set(); this.gates = new Map(); this.view = 420; this.lamps = []; this.dynLamps = new Map(); this.at = (x, z) => sim.g.raw(x, z);
    const by = new Map(), get = (x, z) => { const k = `${Math.floor(x / 128)},${Math.floor(z / 128)}`; return by.get(k) || by.set(k, new Kit()).get(k); }, L = landmarks();
    for (const s of L.pieces) this.lamps.push(...piece(get(...centre(s)), s, this.at, null)); for (const b of BRIDGES) bridge(get(b.x, b.z), b); for (const p of L.props) if (['well', 'bench', 'hay', 'sign', 'parapet', 'windmill', 'lookout'].includes(p.kind)) { small(get(p.x, p.z), p.kind === 'parapet' ? { ...p, at: this.at } : p, this.at(p.x, p.z)); if (p.kind === 'windmill') this.mill(p); if (p.post && p.x * 7 % 2 < 1) this.lamps.push([p.x, this.at(p.x, p.z) + 1.4, p.z]); }
    for (const K of by.values()) { const m = this.mesh(K); this.fixed.push(m); }
    for (const p of L.props) if (p.text) this.sign(p);
    for (const s of sim.builds.values()) this.mark(s); while (this.dirty.size) this.flush();
  }
  mesh(K) { const m = new THREE.Mesh(toGeometry(K), this.kit); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); return m; }
  mill(p) { const m = new THREE.Mesh(toGeometry(sails()), this.kit), s = Math.sin(p.yaw), c = Math.cos(p.yaw); m.castShadow = true; m.position.set(p.x + s * 2.72, this.at(p.x, p.z) + 8.45, p.z + c * 2.72); m.rotation.y = p.yaw; this.group.add(m); (this.mills ||= []).push(m); }
  sign(p) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(28,22,14,.95)'; x.font = '700 74px Mukta, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.text, 256, 68, 480); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .4), patch(new THREE.MeshLambertMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), { key: 'sign' })), s = Math.sin(p.yaw), n = Math.cos(p.yaw); m.position.set(p.x + s * .127, this.at(p.x, p.z) + 1.95, p.z + n * .127); m.rotation.y = p.yaw; this.group.add(m); (this.signs ||= []).push(m); }
  key(s) { const [x, z] = centre(s); return `${Math.floor(x / 48)},${Math.floor(z / 48)}`; }
  mark(s) { this.dirty.add(this.key(s)); }
  /** Rebuilds one changed block of player buildings. */
  flush() {
    const k = this.dirty.values().next().value; if (k === undefined) return; this.dirty.delete(k); const old = this.dyn.get(k); if (old) { this.group.remove(old); old.geometry.dispose(); this.dyn.delete(k); } this.dynLamps.delete(k); const K = new Kit(), l = []; const seen = new Set();
    for (const s of this.sim.builds.values()) if (this.key(s) === k) { l.push(...piece(K, s, this.at, accent(this.sim.get(s.owner)))); if (s.kind === 'gate') { seen.add(s.id); this.gate(s); } } for (const [id, g] of this.gates) if (g.k === k && !seen.has(id)) { this.group.remove(g.a, g.b); this.gates.delete(id); }
    if (l.length) this.dynLamps.set(k, l); if (!K.empty) this.dyn.set(k, this.mesh(K));
  }
  gate(s) { if (this.gates.has(s.id)) return; this.leaf ||= toGeometry(leaf(1.5)); const [a, b] = s.pts, y = Math.max(this.at(...a), this.at(...b)) - .05, yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mk = (p, r) => { const m = new THREE.Mesh(this.leaf, this.kit); m.castShadow = m.receiveShadow = true; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); m.position.set(p[0] + (r ? -1 : 1) * (b[0] - a[0]) / d * .19, y, p[1] + (r ? -1 : 1) * (b[1] - a[1]) / d * .19); m.rotation.y = yaw + r; m.userData.r = yaw + r; this.group.add(m); return m; }; this.gates.set(s.id, { s, k: this.key(s), a: mk(a, 0), b: mk(b, Math.PI), o: 0 }); }
  /** Bare ground under floors and walls so grass does not grow through them. */
  mask(x0, z0, C) {
    const put = s => { if (s.kind === 'lamp') return; const X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]), a = Math.max(0, Math.floor(Math.min(...X) - 1 - x0)), b = Math.min(TILE - 1, Math.ceil(Math.max(...X) + 1 - x0)), c = Math.max(0, Math.floor(Math.min(...Z) - 1 - z0)), d = Math.min(TILE - 1, Math.ceil(Math.max(...Z) + 1 - z0)); if (a > b || c > d) return; const L = lines(s), full = s.closed && s.kind !== 'fence' && s.kind !== 'wall' && s.kind !== 'palisade';
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const x = x0 + i + .5, z = z0 + j + .5; if ((full && inside(s.pts, x, z)) || (s.kind !== 'fence' && L.some(l => segDist(x, z, l[0], l[1], l[2], l[3]) < l[4] + .5))) { const q = (j * TILE + i) * 4; C[q + 3] = 0; C[q + 1] = 0; C[q] = Math.max(C[q], 200); } } };
    for (const s of this.sim.fixed) put(s); for (const s of this.sim.builds.values()) put(s); for (const f of BRIDGES) { if (Math.abs(f.x - x0 - 32) > 64 || Math.abs(f.z - z0 - 32) > 64) continue; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) { const dx = x0 + i + .5 - f.x, dz = z0 + j + .5 - f.z; if (Math.abs(dx * f.ux + dz * f.uz) < f.len / 2 + 1.5 && Math.abs(-dx * f.uz + dz * f.ux) < f.w / 2 + .6) C[(j * TILE + i) * 4 + 3] = 0; } }
  }
  update(dt, cam, night) {
    uNight.value = night; for (const m of this.mills || []) if (U.uWind.value.z) m.rotation.z -= dt * .55; if (this.dirty.size) this.flush(); const V = this.view; if (!this.lp || Math.hypot(cam.x - this.lp.x, cam.z - this.lp.z) > 4 || this.dirty.size) { this.lp = cam.clone(); for (const m of [...this.fixed, ...this.dyn.values()]) { const b = m.geometry.boundingSphere, d = Math.hypot(b.center.x - cam.x, b.center.z - cam.z) - b.radius; m.visible = d < Math.max(V * 1.15, 90); /* no further than the trees around it */ m.castShadow = d < 90; } for (const s of this.signs || []) s.visible = s.position.distanceTo(cam) < 60; }
    for (const g of this.gates.values()) { const s = g.s, [a, b] = s.pts, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let open = 0; for (const p of this.sim.players.values()) if (p.online && Math.hypot(p.x - mx, p.z - mz) < 3.4 && this.sim.friend(s.owner, p.id)) { open = ((p.x - mx) * -(b[1] - a[1]) + (p.z - mz) * (b[0] - a[0]) > 0 ? 1 : -1); break; } if (open && Math.abs(g.o) < .05) g.d = open; const t = open ? g.d : 0; g.o += (t - g.o) * Math.min(1, dt * 5); g.a.rotation.y = g.a.userData.r + g.o * 1.45; g.b.rotation.y = g.b.userData.r - g.o * 1.45; g.a.visible = g.b.visible = Math.hypot(mx - cam.x, mz - cam.z) < V; }
  }
  /** The six closest lamps light the ground around them after dark. */
  light(p, night, more) { this.lt = (this.lt || 0) + 1; if (this.lt % 15 !== 1) return; const n = []; if (night > .02) for (const l of [...this.lamps, ...[...this.dynLamps.values()].flat(), ...(more ? [...more.values()].flat() : [])]) { const d = (l[0] - p.x) ** 2 + (l[2] - p.z) ** 2; if (d < 6400) n.push([d, l]); } n.sort((a, b) => a[0] - b[0]); U.uLamp.value.forEach((u, i) => n[i] ? u.set(...n[i][1], night * 5.5 * (1 - smooth(3000, 6400, n[i][0]))) : u.set(0, -999, 0, 0)); }
  dispose() { this.scene.remove(this.group); this.group.traverse(o => o.isMesh && o.geometry.dispose()); }
}

const big = g => (g.index?.count || 0) > 4500;
/** The same thing from afar: corners closer together than `s` metres that face the same way become one. */
function coarse(g, s) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, at = new Map(), to = [], idx = [], q = (v, k) => Math.round(v / k); for (let i = 0; i < P.count; i++) { const k = [q(P.getX(i), s), q(P.getY(i), s), q(P.getZ(i), s), q(N.getX(i), .9), q(N.getY(i), .9), q(N.getZ(i), .9)].join(); if (!at.has(k)) at.set(k, i); to[i] = at.get(k); }
  const seen = new Set(); for (let i = 0; i < I.length; i += 3) { const a = to[I[i]], b = to[I[i + 1]], c = to[I[i + 2]]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c); } const r = new THREE.BufferGeometry(); for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); r.setIndex(idx); return r;
}
/** Scanned props, instanced per kind with a light version for distance. */
export class Props {
  constructor(scene, sim, models, old) {
    this.scene = scene; this.sets = []; this.last = new THREE.Vector2(1e9, 0); this.lamps = []; const by = {}, at = (x, z) => sim.g.raw(x, z), put = (k, x, z, yaw, o = {}) => { const e = new THREE.Euler(o.rx || 0, yaw, o.rz || 0, 'YXZ'), s = o.s || 1; (by[k] ||= []).push({ x, z, m: new THREE.Matrix4().compose(new THREE.Vector3(x, (o.y ?? at(x, z)) + (o.dy || 0), z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s, s)), s }); };
    const S = { log: 1, stumpA: 1, stumpB: 1 }; for (const p of landmarks().props) {
      if (['wild', 'well', 'bench', 'hay', 'sign', 'rail', 'parapet', 'windmill', 'lookout'].includes(p.kind)) continue; const c = Math.cos(p.yaw), n = Math.sin(p.yaw);
      if (p.kind === 'fence') { const a = at(p.x - c * 1.15, p.z + n * 1.15), b = at(p.x + c * 1.15, p.z - n * 1.15); put('fence', p.x, p.z, p.yaw, { y: (a + b) / 2, rz: Math.atan2(b - a, 2.3) }); } else if (p.kind === 'streetlamp') { put(p.kind, p.x, p.z, p.yaw); this.lamps.push([p.x, at(p.x, p.z) + 3.35, p.z]); } else if (p.kind === 'tyre') put(p.kind, p.x, p.z, p.yaw, { rx: -Math.PI / 2, dy: .09 }); else if (p.kind === 'log') { const a = at(p.x - c * 1.5, p.z + n * 1.5), b = at(p.x + c * 1.5, p.z - n * 1.5); put(p.kind, p.x, p.z, p.yaw, { y: (a + b) / 2 + .16, rz: Math.atan2(b - a, 3) }); } else put(p.kind, p.x, p.z, p.yaw, { dy: S[p.kind] ? -.03 : 0 });
    }
    // rock faces frame the waterfall
    for (let i = 0; i < 15; i++) { const s = i % 2 ? 1 : -1, k = (i >> 1) + 1, z = FALLS.z + s * (3.4 + k * 2.6 + hash(i, 1, 70) * 1.5), x = FALLS.x + 1 + hash(i, 2, 70) * 3 + k * .25; put(i % 3 ? 'cliffA' : 'cliffB', x, z, Math.PI / 2 + (hash(i, 3, 70) - .5) * .9, { y: -1 + (i * 5.3) % 14, s: 1.8 + hash(i, 4, 70) * 1.3 }); }
    for (const k in by) { const G = models.filter(m => m.name.startsWith(k + '_')), near = G.filter(m => m.name.startsWith(k + '_0')), far = G.filter(m => m.name.startsWith(k + '_1')); const L = near.length ? [near, far.length ? far : near] : big(old.geo[k]) ? [[{ geometry: old.geo[k], material: old.mat }], [{ geometry: coarse(old.geo[k], .16), material: old.mat }], [{ geometry: coarse(old.geo[k], .55), material: old.mat }]] : [[{ geometry: old.geo[k], material: old.mat }]]; const R = k === 'cliffA' || k === 'cliffB' || k === 'container' || k === 'hut' ? 420 : k === 'car' || k === 'streetlamp' || k === 'castledoor' ? 240 : 130;
      const mesh = (m, cast) => { const i = new THREE.InstancedMesh(m.geometry, this.mat(m.material), by[k].length); i.count = 0; i.visible = i.frustumCulled = i.matrixAutoUpdate = false; i.castShadow = cast; i.receiveShadow = !cast; if (cast) i.layers.set(2); /* layer 2: only in the shadow map */ scene.add(i); return i; };
      let ball = 0; for (const m of L.flat()) { m.geometry.computeBoundingSphere(); const b = m.geometry.boundingSphere; ball = Math.max(ball, b.center.length() + b.radius); } for (const o of by[k]) { o.r = ball * o.s; o.y = o.m.elements[13]; o.d = 1e9; }
      this.sets.push({ list: by[k], R, near: k.startsWith('cliff') ? 45 : near.length ? 15 : 24, act: [], lv: L.map(ms => ms.map(m => mesh(m, false))), cast: L[Math.min(1, L.length - 1)].map(m => mesh(m, true)), seen: L.map(() => []), dark: [] }); }
  }
  mat(m) { this.mats ||= new Map(); let r = this.mats.get(m); if (r) return r; if (m.userData.patched) return m; r = m.clone(); r.userData.patched = true; const glass = m.transparent || m.name.toLowerCase().includes('glass') || m.name.toLowerCase().includes('light') || m.name.toLowerCase().includes('emi'); r.transparent = false; r.depthWrite = true; r.userData.uniforms = { uNight }; patch(r, { key: 'prop' + (glass ? 'G' : ''), lamps: true, head: 'uniform float uNight;', emissive: glass ? 'totalEmissiveRadiance+=vec3(1.,.55,.2)*uNight*7.;' : '' }); this.mats.set(m, r); return r; }
  /** What is near enough to be drawn at all, and how finely. */
  update(cam, view, force) {
    if (!force && Math.hypot(cam.x - this.last.x, cam.z - this.last.y) < 3) return; this.last.set(cam.x, cam.z); const k = Math.min(1.4, view / 400);
    for (const s of this.sets) { s.act.length = 0; for (const o of s.list) { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d > s.R * k * (o.s > 1 ? 1.5 : 1)) continue; o.l = s.lv.length > 1 && d > s.near * Math.max(.6, Math.min(1, k * .75)) ? s.lv.length > 2 && d > 70 ? 2 : 1 : 0; s.act.push(o); } }
  }
  /** Puts these things into these meshes. Nothing is sent to the graphics chip while the list stays the same. */
  fill(meshes, list, was) {
    let same = list.length === was.length; for (let i = 0; same && i < list.length; i++) same = list[i] === was[i]; if (same) return; was.length = 0; for (let i = 0; i < list.length; i++) was.push(list[i]);
    for (const m of meshes) { const a = m.instanceMatrix; for (let i = 0; i < list.length; i++) list[i].m.toArray(a.array, i * 16); m.count = list.length; m.visible = list.length > 0; if (m.visible) { a.clearUpdateRanges(); a.addUpdateRange(0, list.length * 16); a.needsUpdate = true; } }
  }
  /** Every frame: only what is inside the picture. `tall` ignores the upper and lower edge, for reflections. */
  cull(fr, tall) {
    const T = this.tmp ||= [[], [], []]; for (const s of this.sets) { T[0].length = T[1].length = T[2].length = 0; for (const o of s.act) { let out = false; for (let i = 0; i < 5; i++) { if (tall && (i === 2 || i === 3)) continue; const p = fr.planes[i], n = p.normal; if (n.x * o.x + n.y * o.y + n.z * o.z + p.constant < -o.r) { out = true; break; } } if (!out) T[o.l].push(o); } for (let l = 0; l < s.lv.length; l++) this.fill(s.lv[l], T[l], s.seen[l]); }
  }
  /** Before the shadow map is drawn: only what can throw a shadow into the square around `f` with half size R, in its light version. */
  shade(f, R, sun) {
    const T = (this.tmp ||= [[], [], []])[0]; for (const s of this.sets) { T.length = 0; for (const o of s.act) { const x = o.x - f.x, y = o.y - f.y, z = o.z - f.z, k = x * sun.x + y * sun.y + z * sun.z; if (Math.hypot(x - sun.x * k, y - sun.y * k, z - sun.z * k) < R * 1.42 + o.r) T.push(o); } this.fill(s.cast, T, s.dark); }
  }
}
export function oldMaterial(map, normalMap) { const m = patch(new THREE.MeshStandardMaterial({ map, normalMap, side: THREE.DoubleSide }), { key: 'props', lamps: true, vertHead: 'attribute vec4 color; varying vec4 vC;', vert: 'vC=color;', head: 'varying vec4 vC;', map: '#include <map_fragment>\n{ float g=texture2D(uNoise,vW.xz*.6+vW.y*.8).r; diffuseColor.rgb*=mix(.35,1.,vC.g)*(.55+.9*vC.r)*(.75+.5*g); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.058,.02),smoothstep(.5,.75,g)*vC.b*.7); }', rough: 'float roughnessFactor=mix(.90,.55,step(.25,vMapUv.x)*step(vMapUv.x,.75));', ao: 'reflectedLight.indirectDiffuse*=vC.g; reflectedLight.indirectSpecular*=vC.g;' }); m.userData.patched = true; return m; }

/** See-through outline of a planned building: green when the rules allow it, red when they do not. */
export class Ghost {
  constructor(scene, sim) { this.sim = sim; this.uni = { ...U, uOk: { value: 1 } }; this.mat = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vN,vW; void main(){ vN=normal; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vN,vW; uniform float uOk,uGl,uTime; void main(){ float l=.55+.45*abs(dot(normalize(vN),normalize(vec3(.4,.8,.45)))); float s=.85+.15*sin(vW.y*7.-uTime*4.); gl_FragColor=vec4(mix(vec3(1.,.12,.06),vec3(.16,.95,.42),uOk)*l*s*uGl*1.3,.46);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); this.m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 15; scene.add(this.m); }
  show(s, ok) { this.m.geometry.dispose(); const K = new Kit(); piece(K, s, (x, z) => this.sim.g.raw(x, z), null); if (s.kind === 'gate') { const [a, b] = s.pts, y = Math.max(this.sim.g.raw(...a), this.sim.g.raw(...b)); K.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 2.8, b[1]], [a[0], y + 2.8, a[1]], 10); } this.m.geometry = toGeometry(K); this.uni.uOk.value = ok ? 1 : 0; this.m.visible = !K.empty; }
  hide() { this.m.visible = false; }
}
export { PIECES };
