// People: photographed, fully rigged characters that share one set of captured movements per body type.
// Locomotion is blended by real foot speed, feet follow the ground, and the body leans, looks and reacts on top of it.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { patch } from './shared.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { model, json, meshes } from '../assets.js';
import { Poses, MOVES } from '../play/combat/poses.js';
import { weapons, SUPPORT, MUZZLE, BowString, SLOT } from '../play/combat/guns.js';
import { PEOPLE, personOf } from '../core/people.js';
export { PEOPLE };
export const EMOTES = { wave: 'Wave', clap: 'Clap', cheer: 'Cheer', dance: 'Dance', sit: 'Sit' };
/** Tool geometry in its own space: s = shaft axis sign (towards the working end), edge = axis that cuts, carry/fixed = where the hand holds it along the shaft (m) */
const HELD = {
  axe: { scale: 1.35, s: 1, edge: 'z', carry: .20, butt: -.22 }, pick: { scale: 1, s: 1, edge: 'x', carry: .34, butt: -.33 },
  bat: { scale: 1, s: 1, edge: 'z', carry: 0, fixed: 0 }, pistol: { scale: 1, s: 1, edge: 'z', carry: 0, fixed: 0 }, rifle: { scale: 1, s: 1, edge: 'z', carry: 0, fixed: 0 },
  bow: { scale: 1, s: 1, edge: 'z', carry: 0, fixed: 0, left: true }, food: { scale: 1, s: 1, edge: 'z', carry: 0, fixed: 0 },
  spade: { scale: 1, s: -1, edge: 'z', carry: -.02, fixed: -.55 }, hammer: { scale: 1.25, s: 1, edge: 'x', carry: -.07, fixed: -.07 },
};
/** People get a little extra sky light so faces stay readable against the sun. */
const FILL = 'reflectedLight.indirectDiffuse*=1.55;';
/** Sunlight on skin: a little less yellow, and soft in the brightest places instead of flat and burnt out. */
const SKIN = '{ vec3 d=reflectedLight.directDiffuse*mix(vec3(1.),vec3(.95,.985,1.16),skin); float l=max(d.r,max(d.g,d.b)); reflectedLight.directDiffuse=d/(1.+skin*max(0.,l-.22)*1.15); }';
/** Skin photographs with a yellow cast are pulled towards blood-warm skin. */
const TONE = 'diffuseColor.g=mix(t.g,min(t.g,t.r*.60),.75*skin); diffuseColor.b=mix(t.b,max(t.b,t.r*.37),.75*skin); ';
/** Pores and fine lines: a small procedural relief, only where the picture is close enough to show it. */
const PORES = '{ vec2 q=vNormalMapUv*620.; float w=skin*clamp(1.6-fwidth(q.x)*1.1-fwidth(q.y)*1.1,0.,1.); if(w>.01){ vec2 c=floor(q),f=fract(q)-.5,h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453)-.5; f-=h*.55; float r=dot(f,f); nm.xy+=f*exp(-r*22.)*w*.62; roughnessFactor=clamp(roughnessFactor+(h.x*.16)*w,.2,1.); } }';
/** Light that has gone through skin: past the edge of the shadow it turns warm red instead of black. */
const DEEP = '\n#if NUM_DIR_LIGHTS > 0\n{ float nl=dot(normal,directionalLights[0].direction),w=max(0.,(nl+.34)/1.34); w=w*w-max(nl,0.)*max(nl,0.)*1.; reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*vec3(.115,.032,.016)*max(0.,w)*skin*(.35+.65*shade); }\n#endif\n';
/** Direction of the strands at every vertex, from how the hair texture runs over the triangles (v = root to tip). */
function strands(g) {
  if (g.attributes.strand) return; const p = g.attributes.position, u = g.attributes.uv, ix = g.index?.array, n = ix ? ix.length : p.count, T = new Float32Array(p.count * 3), I = i => ix ? ix[i] : i;
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [I(i), I(i + 1), I(i + 2)], x1 = u.getX(b) - u.getX(a), y1 = u.getY(b) - u.getY(a), x2 = u.getX(c) - u.getX(a), y2 = u.getY(c) - u.getY(a), d = Math.sign(x1 * y2 - x2 * y1); v0.fromBufferAttribute(p, a); v1.fromBufferAttribute(p, b).sub(v0); v2.fromBufferAttribute(p, c).sub(v0); v2.multiplyScalar(x1).addScaledVector(v1, -x2).multiplyScalar(d).normalize(); for (const k of [a, b, c]) { T[k * 3] += v2.x; T[k * 3 + 1] += v2.y; T[k * 3 + 2] += v2.z; } }
  g.setAttribute('strand', new THREE.BufferAttribute(T, 3));
}
/** Two soft bands of light that run across the strands, found from how the strands lie on the screen. */
const STRANDS = `{ vec3 e=normalize(vViewPosition),T=normalize(vStrand+normal*(fract(sin(floor(vMapUv.x*560.)*12.9898)*43758.5)-.5)*.30*clamp(1.2-fwidth(vMapUv.x)*620.,0.,1.));\n#if NUM_DIR_LIGHTS > 0\n  vec3 L=directionalLights[0].direction; float th=dot(T,normalize(L+e)),s1=sqrt(max(0.,1.-th*th)),w=.3+.7*max(0.,dot(normal,L)); reflectedLight.directDiffuse*=1.15; reflectedLight.directSpecular=reflectedLight.directDiffuse*(pow(s1,60.)*.75+pow(s1,14.)*.35)*w;\n#endif\n reflectedLight.indirectSpecular*=.35; }`;
/** Light that wraps around the outline from behind: a little sky everywhere, more where the sun stands behind the person. */
const RIM = 'vec3 rim=vec3(0.); { float e=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.2); rim=uAmbSky*.16*e*(.4+.6*max(0.,normal.y+.4)); \n#if NUM_DIR_LIGHTS > 0\n vec3 L=directionalLights[0].direction; rim+=directionalLights[0].color*e*.16*smoothstep(-.35,.6,dot(normal,L))*(.35+.65*smoothstep(.3,-.8,dot(L,normalize(vViewPosition))));\n#endif\n }';
const BARE = [1.42, .15], HIT_AT = .45, LOOPS = ['walk', 'jog', 'run', 'sprint', 'sneak'], q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

/** Shorter triangle lists over the same vertices (tools/people/lod.mjs): near, middle, far. Null when they cannot be had; the old light mesh is used then. */
async function lists(file) {
  await MeshoptDecoder.ready; const r = await fetch(new URL(`../../assets/fight/lod/${file}.bin`, import.meta.url)); if (!r.ok) return null; const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), o = {}; for (const [name, l, count, verts, at, size] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) { const u = new Uint8Array(count * 4); MeshoptDecoder.decodeIndexBuffer(u, count, 4, new Uint8Array(b, 4 + n + at, size)); const w = new Uint32Array(u.buffer); (o[name] ||= { verts, l: [] }).l[l] = new THREE.BufferAttribute(verts < 65535 ? new Uint16Array(w) : w, 1); } return o;
}
/** Clothes and pack are one drawing: the pack's triangles stand at the end of the list, so taking it off only shortens what is drawn. */
function join(g) {
  let A = null, P = null; g.scene.traverse(o => { if (o.name === 'body1') A = o; if (o.name === 'pack') P = o; }); if (!A || !P || !A.isSkinnedMesh) return g; const a = A.geometry, b = P.geometry, n = a.attributes.position.count, m = b.attributes.position.count, G = new THREE.BufferGeometry();
  for (const k in a.attributes) { const x = a.attributes[k], y = b.attributes[k], z = x.itemSize, T = (x.isInterleavedBufferAttribute ? x.data : x).array.constructor, out = new T((n + m) * z); let at = 0; for (const [q, c] of [[x, n], [y, m]]) { const I = q.isInterleavedBufferAttribute, src = I ? q.data.array : q.array, st = I ? q.data.stride : z, of = I ? q.offset : 0; for (let i = 0; i < c; i++) for (let j = 0; j < z; j++) out[at++] = src[i * st + of + j]; } const w = new THREE.BufferAttribute(out, z, x.normalized); w.gpuType = x.gpuType; G.setAttribute(k, w); }
  G.setIndex(both(a.index, b.index, n, n + m)); G.userData.first = n; g.pack = P; A.geometry = G; P.removeFromParent(); return g;
}
const both = (a, b, n, all) => { const o = new (all < 65535 ? Uint16Array : Uint32Array)(a.count + b.count); o.set(a.array); for (let i = 0; i < b.count; i++) o[a.count + i] = b.array[i] + n; const r = new THREE.BufferAttribute(o, 1); r.cut = a.count; return r; };
/** first = [person, big]: someone to start fetching right away, beside everything else. */
export async function loadCast(first) {
  const got = new Map(), person = (i, big) => { const f = PEOPLE[i].file + (big ? '' : '_s'); let p = got.get(f); if (!p) { p = model(`people/${f}.glb`).then(join); got.set(f, p); p.catch(() => got.delete(f)); } return p; }; if (first) person(...first).catch(() => {});
  const [m, f, mj, fj, tools, fm, ff, am, af, amj, afj] = await Promise.all([model('people/moves_m.glb'), model('people/moves_f.glb'), json('people/moves_m.json'), json('people/moves_f.json'), meshes('props/tools.glb'), model('fight/fight_m.glb'), model('fight/fight_f.glb'), model('fight/acts_m.glb'), model('fight/acts_f.glb'), json('fight/acts_m.json'), json('fight/acts_f.json')]);
  // The jump from the fighting set replaces the older keyed one; it follows the same clock.
  for (const [a, b] of [[m, fm], [f, ff]]) { const i = a.animations.findIndex(c => c.name === 'jump'), n = b.animations.find(c => c.name === 'leap'); if (i >= 0 && n) { a.animations[i] = n; n.name = 'jump'; } }
  // Sprint and the way up an edge come from the later set, and so do eating, picking up and the bow.
  for (const [a, b, c, j, k] of [[m, am, fm, mj, amj], [f, af, ff, fj, afj]]) for (const n of b.animations) { if (n.name === 'sprint' || n.name === 'climb') { const i = a.animations.findIndex(q => q.name === n.name); if (i >= 0) a.animations[i] = n; else a.animations.push(n); j[n.name] = { ...j[n.name], ...k[n.name] }; } else c.animations.push(n); }
  const cast = { m: { clips: m.animations, meta: mj, fight: fm.animations }, f: { clips: f.animations, meta: fj, fight: ff.animations }, tools: { ...weapons() }, mats: new Map(), lists: new Map() }; for (const t of tools) cast.tools[t.name.replace(/_\d+$/, '')] = t;
  /** One person, fetched once: `big` has full-size textures, the other file half-size ones. A failed download is forgotten so the next request tries again. */
  cast.person = person; cast.lod = file => { let p = cast.lists.get(file); if (!p) cast.lists.set(file, p = lists(file).catch(() => null)); return p; };
  return cast;
}
export class Runner {
  /** big = full-size textures; far = distance (m) from which the light mesh is drawn. */
  constructor(cast, look, big = true, far = 14) {
    this.cast = cast; this.far = far; this.root = new THREE.Group(); this.casts = true; this.near = true; this.mats = new Set(); this.want = -1; this.gear = null; this.shot = this.jolt = null; this.down = this.hands = this.aiming = false; this.hot = 0; this.aimPitch = 0; this.aimYaw = null; this.strafe = 0; this.kick = 0; this.late = 0; this.drawn = true; this.pack = true; this.back = null; this.lie = false; this.draw = 0; this.nock = true; this.eyes = [0, 0, 1]; this.tool = 'hands'; this.phase = Math.random(); this.w = { move: 0, turn: 0, act: 0, jog: 0, run: 0, air: 0, drive: 0, em: 0, look: 0, low: 0, land: 0, climb: 0, stance: 0, aim: 0, down: 0, hands: 0, strafe: 0, lie: 0 }; this.off = [0, 1].map(() => ({ x: 0, z: 0, a: 0, st: -1, px: 0, pz: 0, on: false, at: 0 })); this.rest = 0; this.gait = 1; this.jt = .3; this.vy = 0; this.lean = this.pitch = this.twist = this.turnHead = this.acc = this.last = this.drop = this.foot = 0; this.fy = [0, 0]; this.swing = null; this.blink = 1 + Math.random() * 3; this.idleT = 4 + Math.random() * 8; this.setLook(look, big);
  }
  setLook(l, big = true) { const i = personOf(l?.person), k = i * 2 + big; if (k !== this.want) { this.want = k; this.ready = this.become(k); } }
  /** Swaps to another person. Whoever is shown stays until the new one has arrived. */
  async become(k, again = 2) {
    const i = k >> 1; let g, lod; try { [g, lod] = await Promise.all([this.cast.person(i, k & 1), this.cast.lod(PEOPLE[i].file)]); } catch { if (again && !this.gone) { await new Promise(r => setTimeout(r, 1500)); if (this.want === k) return this.become(k, again - 1); } return; }
    if (this.gone || this.want !== k) return; const tool = this.tool; this.strip(); const sex = PEOPLE[i].sex; this.meta = this.cast[sex].meta; this.model = clone(g.scene); this.root.add(this.model); const B = this.b = {}, own = new Map(); let sk = null; this.blinks = []; this.lod = {}; const drop = [];
    this.model.traverse(o => { if (o.isBone) B[o.name] = o; if (!o.isMesh) return; if (lod && /_lod$/.test(o.name)) { drop.push(o); return; } if (!own.has(o.material)) { let m = this.cast.mats.get(o.material); if (!m) { m = this.material(o.material); this.mats.delete(m); this.cast.mats.set(o.material, m); } own.set(o.material, m); } if (o.material.name === 'hair') strands(o.geometry); o.material = own.get(o.material); if (sk && sk.boneInverses.every((m, j) => m.equals(o.skeleton.boneInverses[j]))) o.skeleton = sk; else sk ||= o.skeleton; this.lod[o.name] = o; o.castShadow = this.casts; o.receiveShadow = true; this.levels(o, lod); if (o.morphTargetInfluences?.length) this.blinks.push(o); });
    for (const o of drop) o.removeFromParent(); this.listed = !!lod; this.ball(); this.pose = new Poses(this.cast[sex].fight, B); this.sex = sex;
    { this.root.updateMatrixWorld(true); this.chest = B.Spine2.matrixWorld.clone().premultiply(m4.copy(this.model.matrixWorld).invert()).invert(); const y = o => o.getWorldPosition(v0).y - this.root.position.y; this.sole = [y(B.LFoot), y(B.LToe0)]; } this.hips = B.Pelvis.position.y; B.Pelvis.position.multiplyScalar(1 / this.hips); this.leg = [B.LThigh.position.length(), B.LCalf.position.length(), B.LFoot.position.length()];
    this.mix = new THREE.AnimationMixer(this.model); this.ac = {}; for (const a of this.cast[sex].clips) { if (a.name === 'fist') continue; const c = this.ac[a.name] = this.mix.clipAction(a); c.enabled = true; c.setEffectiveWeight(a.name === 'idle' ? 1 : 0); c.play(); c.timeScale = ['idle', 'look', 'sit', 'crouch'].includes(a.name) ? 1 : 0; } this.ac.idle.time = Math.random() * this.meta.idle.duration;
    this.fist = []; this.fistL = []; for (const t of this.cast[sex].clips.find(a => a.name === 'fist').tracks) { const m = /^([LR]\w+)\.quaternion$/.exec(t.name); if (m && B[m[1]]) (m[1][0] === 'L' ? this.fistL : this.fist).push([B[m[1]], new THREE.Quaternion().fromArray(t.values)]); }
    // Bones that get changed after the clips have been applied; the mixer needs its own values back before the next frame.
    this.own = Object.keys(B).filter(n => !/^Tail/.test(n)).map(n => B[n]).map(b => [b, b.quaternion.clone()]); this.pel = B.Pelvis.position.clone(); this.first = true; this.tail = B.Tail0 && this.strand(PEOPLE[i].pack); this.detail(5); this.tool = 'hands'; this.hold(tool); this.slotted = undefined; this.carry(); this.update(0, { speed: 0 });
  }
  /** The mesh shares its vertices with everyone who looks the same; which triangles are drawn is chosen at the moment of drawing, for the picture and for the shadow. */
  levels(o, lod) {
    let L = lod?.[o.name]; const n = o.geometry.userData.first, use = l => { const g = o.geometry; this.drawn = true; if (o.list) g.index = o.list[l]; if (n) g.drawRange.count = this.packed === false ? g.index.cut : Infinity; }; o.frustumCulled = true; o.onBeforeRender = () => use(this.level); o.onBeforeShadow = () => use(this.shade);
    if (n && L && lod.pack) { const P = lod.pack, all = L.verts + P.verts; L = L.joined ||= { verts: all, l: L.l.map((x, i) => both(x, P.l[i], L.verts, all)) }; } if (!L || L.verts !== o.geometry.attributes.position.count) { o.list = null; return; } const g = o.geometry; g.userData.full ||= g.index; o.list = [g.userData.full, ...L.l]; this.level = this.shade = 1;
  }
  /** A sphere round the whole body in any pose, so people behind the camera are neither drawn nor moved. */
  ball() { this.root.updateMatrixWorld(true); const inv = new THREE.Matrix4(); this.model.traverse(o => { if (!o.isSkinnedMesh) return; inv.copy(o.matrixWorld).invert(); const c = this.root.getWorldPosition(new THREE.Vector3()); c.y += .95; o.boundingSphere = new THREE.Sphere(c.applyMatrix4(inv), 1.35 * inv.getMaxScaleOnAxis()); }); }
  material(src) {
    const m = src.clone(); this.mats.add(m); const wrap = '{ float w=max(0.,dot(normal,normalize(vViewPosition))); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.10,.035,.022)*(1.-w)*skin*uAmbSky; '+SKIN+'}';
    if (m.name === 'hero2') { // high-detail heroes: two sheets, baked shade in the colour map's alpha, soft rim of sky and sun light
      m.metalness = 1; m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide; return patch(m, { key: 'hero6', metal: 'float metalnessFactor=vMask.g*.9;', vertHead: 'attribute vec4 _mask; varying vec4 vMask;', vert: 'vMask=_mask;', head: 'varying vec4 vMask; float skin=0.; float shade=1.;', map: '#include <map_fragment>\n{ shade=diffuseColor.a; diffuseColor.a=1.; vec3 t=diffuseColor.rgb; skin=vMask.r*smoothstep(1.06,1.35,t.r/max(t.g,.004))*smoothstep(.008,.05,t.r); '+TONE+'}',
        rough: 'float roughnessFactor=roughness; { float gl=texture2D(normalMap,vNormalMapUv).b; roughnessFactor=gl>.9?.1:clamp(.92-gl*.62,.22,1.); }', normal: '{ vec3 nm=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); '+PORES+' nm.z=sqrt(max(0.,1.-dot(nm.xy,nm.xy))); normal=normalize(tbn*nm); }',
        emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vMask.b*2.6;', ao: FILL + wrap + DEEP + `{ float a=shade; reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a*a; reflectedLight.directDiffuse*=.62+.38*a; vec3 dd=reflectedLight.directDiffuse; float pk=max(dd.r,max(dd.g,dd.b)); reflectedLight.directDiffuse=mix(vec3(pk),dd,1.-.25*skin*smoothstep(.4,1.4,pk))/(1.+max(0.,pk-.42)*mix(.75,1.15,skin)); ${RIM} reflectedLight.directSpecular+=rim*a; }` });
    }
    if (m.name === 'hero') { // one sheet per outfit; _mask: r skin, g metal, b glow, a contact shade
      m.metalness = 1; return patch(m, { key: 'hero', metal: 'float metalnessFactor=vMask.g*.85;', vertHead: 'attribute vec4 _mask; varying vec4 vMask;', vert: 'vMask=_mask;', head: 'varying vec4 vMask; float skin=0.;', map: '#include <map_fragment>\n{ vec3 t=diffuseColor.rgb; skin=vMask.r*smoothstep(1.06,1.35,t.r/max(t.g,.004))*smoothstep(.008,.05,t.r); '+TONE+'}',
        rough: 'float roughnessFactor=roughness; { float gl=texture2D(normalMap,vNormalMapUv).b; roughnessFactor=clamp(.92-gl*.62,.24,1.); }', normal: '{ vec3 nm=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); nm.z=sqrt(max(0.,1.-dot(nm.xy,nm.xy))); nm.xy*=1.2; normal=normalize(tbn*nm); }',
        emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vMask.b*2.6;', ao: FILL + wrap + '{ float a=vMask.a; reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a*a; reflectedLight.directDiffuse*=.55+.45*a; vec3 dd=reflectedLight.directDiffuse; float pk=max(dd.r,max(dd.g,dd.b)); reflectedLight.directDiffuse=mix(vec3(pk),dd,1.-.25*skin*smoothstep(.4,1.4,pk))/(1.+max(0.,pk-.42)*mix(.75,1.15,skin)); }' });
    }
    if (m.name === 'person') return patch(m, { key: 'person', head: 'float skin=0.;', map: '#include <map_fragment>\n{ vec3 t=diffuseColor.rgb; skin=smoothstep(1.12,1.45,t.r/max(t.g,.01))*smoothstep(1.02,1.3,t.g/max(t.b,.01))*smoothstep(.03,.12,t.r)*(vMapUv.x>.5?1.:.5); '+TONE+'}', rough: 'float roughnessFactor=roughness; { float gl=texture2D(normalMap,vNormalMapUv).b; roughnessFactor=clamp(.92-gl*.62,.28,1.); }', normal: '{ vec3 nm=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); nm.z=sqrt(max(0.,1.-dot(nm.xy,nm.xy))); nm.xy*=1.15; normal=normalize(tbn*nm); }', ao: FILL + wrap });
    if (m.name === 'hair') { m.alphaTest = .32; m.alphaToCoverage = true; m.transparent = false; return patch(m, { key: 'hair5', vertHead: 'attribute vec3 strand; varying vec3 vStrand;', vert: 'vStrand=normalize((modelViewMatrix*skinMatrix*vec4(strand,0.)).xyz+1e-6);', head: 'varying vec3 vStrand;', map: '#include <map_fragment>\n{ vec2 q=fwidth(vMapUv)*vec2(textureSize(map,0)); diffuseColor.a*=1.+.28*clamp(log2(max(max(q.x,q.y),1.)),0.,4.); }', ao: FILL + STRANDS }); }
    return patch(m, { key: 'held', ao: FILL });
  }
  strip() { if (!this.model) return; this.hold('hands'); this.mix.stopAllAction(); this.mix.uncacheRoot(this.model); this.model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); for (const m of this.mats) m.dispose(); this.mats.clear(); this.root.remove(this.model); this.model = null; }
  dispose() { this.gone = true; this.strip(); }
  shadow(v) { if (this.casts === v) return; this.casts = v; this.model?.traverse(o => { if (o.isMesh) o.castShadow = v; }); }
  /** Swaps between the full and the light mesh, with a little slack so it never flickers. */
  detail(d) { if (this.listed) { const f = Math.max(6, this.far), e = [3.2, f, f * 2.4], w = l => e[l] + (this.level <= l ? .6 : -.6); this.level = d < w(0) ? 0 : d < w(1) ? 1 : d < w(2) ? 2 : 3; this.shade = d < 12 ? 2 : 3; if (this.lod.hair) this.lod.hair.castShadow = this.casts && d < 20; if (this.slung) this.slung.visible = d < 45; return; } const L = this.lod || {}; if (!L.body_lod) return; const v = d > this.far + (this.light ? -1 : 1); this.light = v; for (const n of ['body', 'body1']) if (L[n + '_lod']) { L[n].visible = !v; L[n + '_lod'].visible = v; } }
  /** Long hair: three bones that trail behind the head, fall under gravity and rest on the back or the pack. */
  strand(pack) { this.model.updateMatrixWorld(true); const bind = this.model.matrixWorld.clone().invert().multiply(this.b.Spine2.matrixWorld), b = [0, 1, 2].map(i => this.b['Tail' + i]), seg = [b[1].position.clone(), b[2].position.clone()]; seg.push(seg[1].clone()); return { b, bind, pack: pack || [1.3, .17], rest: b.map(o => o.quaternion.clone()), seg, len: seg.map(s => s.length()), p: null, q: null }; }
  sway(dt) {
    const T = this.tail, h = Math.min(dt, .05); if (!T.p) { T.p = [0, 1, 2, 3].map(() => new THREE.Vector3()); T.q = T.p.map(() => new THREE.Vector3()); } T.b.forEach((b, i) => b.quaternion.copy(T.rest[i])); T.b[0].updateWorldMatrix(true, true); const root = T.b[0].getWorldPosition(v0), jump = !T.on || root.distanceToSquared(T.p[0]) > 4; T.on = true;
    T.b.forEach((b, i) => { v1.copy(T.seg[i]).applyMatrix4(b.matrixWorld); if (jump) { T.p[i + 1].copy(v1); T.q[i + 1].copy(v1); return; } const p = T.p[i + 1], q = T.q[i + 1]; v2.copy(p).sub(q).multiplyScalar(Math.exp(-h * 3.2)); q.copy(p); p.add(v2); p.y -= 6 * h * h; p.lerp(v1, 1 - Math.exp(-h * [9, 5, 3][i])); }); T.p[0].copy(root); if (jump) T.q[0].copy(root);
    const inv = this.inv ||= new THREE.Matrix4(), M = (this.pm ||= new THREE.Matrix4()).copy(this.b.Spine2.matrixWorld).multiply(inv.copy(T.bind).invert()), s = this.model.getWorldScale(v3).x; inv.copy(M).invert(); /* the pack leans with the back */ for (let n = 0; n < 2; n++) for (let i = 1; i < 4; i++) { const p = T.p[i], a = T.p[i - 1]; v1.copy(p).applyMatrix4(inv); const P = this.pack ? T.pack : BARE, up = P[0] - v1.y, back = v1.z + P[1]; if (up > 0 && back > 0) { if (up < back) v1.y = P[0]; else v1.z = -P[1]; p.copy(v1.applyMatrix4(M)); } v1.copy(p).sub(a); const l = v1.length() || 1; p.copy(a).addScaledVector(v1, T.len[i - 1] * s / l); }
    T.b.forEach((b, i) => { b.parent.getWorldQuaternion(q0).invert(); v1.copy(T.p[i + 1]).sub(T.p[i]).normalize().applyQuaternion(q0); v2.copy(T.seg[i]).normalize().applyQuaternion(T.rest[i]); b.quaternion.copy(q1.setFromUnitVectors(v2, v1)).multiply(T.rest[i]); b.updateWorldMatrix(false, false); });
  }
  /** Puts a tool in the right hand. */
  hold(t) {
    if (t === this.tool) return; this.tool = t; if (this.held) { this.held.removeFromParent(); this.held.material.dispose(); this.mats.delete(this.held.material); this.held = null; } const src = this.cast.tools[t], T = HELD[t]; if (!src || !T || !this.model) return;
    const g = this.meta.grip[T.left ? 'Left' : 'Right'], s = new THREE.Vector3(...g.shaft), e = new THREE.Vector3(...g.front), y = s.clone().multiplyScalar(T.s), M = new THREE.Matrix4(); if (T.edge === 'z') M.makeBasis(y.clone().cross(e), y, e); else M.makeBasis(e, y, e.clone().cross(y));
    const m = this.held = new THREE.Mesh(src.geometry, this.material(src.material)); m.quaternion.setFromRotationMatrix(M); m.scale.setScalar(T.scale); m.castShadow = this.casts; m.receiveShadow = true; m.onBeforeRender = () => { this.drawn = true; }; this.palm = new THREE.Vector3(...g.palm); this.shaft = s; (T.left ? this.b.LHand : this.b.RHand).add(m); this.string?.dispose(); this.string = t === 'bow' ? new BowString(m) : null; this.slide(0);
  }
  /** The pack comes off and on; an axe, a pick, a rifle or a bow hangs on its side, or on the back when there is no pack. */
  carry() {
    const on = this.packed = this.pack && this.w.lie < .5; const k = this.back && this.back !== this.tool ? this.back + (on ? 1 : 0) : null; if (k === this.slotted) return; this.slotted = k; if (this.slung) { this.slung.removeFromParent(); this.slung.material.dispose(); this.mats.delete(this.slung.material); this.slung = null; } if (!k) return;
    const src = this.cast.tools[this.back], S = SLOT[this.back]; if (!src || !S) return; const B = this.b.Spine2, m = this.slung = new THREE.Mesh(src.geometry, this.material(src.material)); m4.copy(this.chest); const size = this.hips / 1.046, [x, y, z] = S.at[on ? 1 : 0]; const M = new THREE.Matrix4().compose(v0.set(x * size, y * size, z * size + (on && this.sex === 'f' ? .045 : 0)), q0.setFromEuler(new THREE.Euler(...S.turn)), v1.setScalar(S.scale || 1)); m4.multiply(M).decompose(m.position, m.quaternion, m.scale); m.castShadow = this.casts; m.receiveShadow = true; m.onBeforeRender = () => { this.drawn = true; }; B.add(m); m.visible = this.level < 3;
  }
  /** Where the hand sits on the shaft: at the balance point while carrying, sliding with the swing while working. */
  slide(w) {
    const T = HELD[this.tool]; if (!this.held || !T) return; let u = T.fixed; if (u === undefined) { const G = this.meta[this.tool].gap, t = this.swing ? Math.min(1, this.swing.t) : 0; let g = G[0][1]; for (let i = 0; i < G.length; i++) { const a = G[i], b = G[i + 1] || [1, G[0][1]]; if (t >= a[0]) g = a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0])); } u = (T.butt + .05) * T.scale + g; }
    this.held.position.copy(this.palm).addScaledVector(this.shaft, -(T.carry * T.scale + (u - T.carry * T.scale) * w));
  }
  /** One swing. `time` is how long the simulation keeps the player busy, so the blow lands exactly when the hit counts. */
  act(tool, time = .9) { if (!this.meta?.[tool]) return; this.hold(tool); this.swing = { tool, t: 0, time }; }
  /** A one-time fighting move; `hit` = seconds from now at which the blow counts. */
  play(name, { hit = 0, time = 0 } = {}) { const M = MOVES[name], p = this.pose?.get(name); if (!M || !p) return; if (name === 'bowDraw') this.nock = false; const from = M.from || 0, end = M.end || p.T; if (M.add) { this.jolt = { name, t: 0, p, w: M.add }; return; } this.shot = { name, M, p, t: 0, from, end, hit, rate: time ? (end - from) / time : M.rate || 1 }; if (!M.arms) this.hot = 4; this.swing = null; }
  /** Knocked down (hard = thrown off the feet) or back up. */
  fall(on, hard = false) { if (on === this.down) return; this.down = on; if (on) { this.dn = { t: 0, p: this.pose?.get(hard ? 'knock' : 'fall') }; this.shot = this.jolt = this.swing = this.cl = null; } else { this.dn = null; this.w.down = 0; this.wipe(); } }
  /** The end of the barrel in the world, or null. */
  muzzle(v) { const m = this.held && MUZZLE[this.tool]; return m ? this.held.localToWorld(v.set(...m)) : null; }
  /** Fighting layers over what the mixer left. Returns how much of the legs they use. */
  layers(dt, k, speed, seated) {
    const W = this.w, g = seated ? null : this.gear, bow = g === 'bow', gun = g === 'pistol' || g === 'rifle' || bow, S = this.shot, h = this.hips; this.hot = Math.max(0, this.hot - dt); const ready = this.aiming || this.hot > 0; let legs = 0;
    W.stance = k(W.stance, !g || this.down || g !== 'rifle' && !ready ? 0 : g === 'fists' || g === 'bat' ? 1 - smooth(2.4, 4.6, speed) : 1, ready ? 14 : 7); W.aim = k(W.aim, gun && ready && !this.down && !(S && (S.M.arms || S.M.full) && !bow) ? 1 : 0, bow ? 10 : 15); W.hands = k(W.hands, this.hands ? 1 : 0, 9); if (g) this.stance = g;
    if (W.stance > .01) { const st = this.stance, n = st === 'fists' ? 'guard' : st === 'bat' ? 'batIdle' : st === 'pistol' ? 'gunIdle' : null, low = W.stance * (1 - W.move) * (ready ? 1 : 0) * (1 - W.air) * (1 - W.low); this.st = ((this.st || 0) + dt); legs = low; if (n) { const p = this.pose.get(n); p?.lay(this.st % Math.max(.01, p.T), h, W.stance * (1 - W.air * .6), low); } else { const o = st === 'bow'; if (!o) this.pose.get('rifleLow')?.lay(0, h, W.stance, 0); const p = this.pose.get(o ? 'bowAim' : 'rifleAim'), q = o && !this.nock && !S && this.pose.get('bowShoot'); if (q) q.lay(q.T - .001, h, W.aim, low); else p?.lay(0, h, W.aim, low); } }
    if (W.hands > .01) this.pose.get('hands')?.lay(0, h, W.hands, 0);
    if (S) { S.t += dt * (S.name === 'rise' && speed > 1 ? 4 : 1); const M = S.M, c = S.hit && S.t < S.hit ? S.t * M.at / S.hit : (S.hit ? M.at + (S.t - S.hit) * S.rate : S.from + S.t * S.rate); if (c >= S.end) { this.shot = null; if (S.name === 'bowDraw') this.nock = true; if (M.full) this.wipe(); } else { const out = (S.end - c) / S.rate, w = smooth(0, M.full ? .05 : .07, S.t) * smooth(0, M.full ? .1 : .22, out), low = M.full ? w : M.arms ? 0 : w * (M.legs ? 1 - W.move * .5 : 1 - W.move) * (1 - W.air); S.p.lay(c, h, w, low); legs = Math.max(legs, low * (M.full || M.legs || M.at ? 2 : 1)); } }
    const J = this.jolt; if (J) { J.t += dt; if (J.t >= J.p.T) this.jolt = null; else J.p.lay(J.t, h, J.w * smooth(0, .05, J.t) * smooth(0, .16, J.p.T - J.t), 0); }
    if (bow) { const s = S?.name, u = S ? clamp((S.from + S.t * S.rate) / S.p.T, 0, 1) : 0; this.draw = s === 'bowDraw' ? smooth(.66, 1, u) : s === 'bowShoot' ? 0 : W.aim > .3 && this.nock ? W.aim : 0; this.arrow = s === 'bowDraw' ? u > .33 : s !== 'bowShoot' && this.nock && W.aim > .3; this.grab = s === 'bowDraw' ? smooth(.56, .62, u) : s === 'bowShoot' ? 0 : this.arrow ? W.aim : 0; if (s === 'bowShoot') this.nock = false; else if (!S && W.aim < .05) this.nock = true; }
    W.lie = seated || this.down ? 0 : k(W.lie, this.lie ? 1 : 0, this.lie ? 5 : 30); if (this.lie !== !!this.laid) { this.laid = this.lie; if (!this.lie && !this.down) this.play('rise', { time: 1.5 }); } if (W.lie > .01) { this.pose.get('rise')?.lay(0, h, W.lie, W.lie); legs = 2; }
    if (this.dn?.p) { this.dn.t += dt; W.down = k(W.down, 1, 20); this.dn.p.lay(Math.min(this.dn.p.T - .001, this.dn.t), h, W.down, W.down); legs = 2; } return legs;
  }
  /** Bends the back so that the barrel follows the aim, then sets both hands exactly. */
  point(dt, side) {
    const W = this.w, B = this.b, a = W.aim, face = Math.atan2(2 * this.root.quaternion.w * this.root.quaternion.y, 1 - 2 * this.root.quaternion.y ** 2), yaw = this.aimYaw === null ? 0 : clamp(Math.atan2(Math.sin(this.aimYaw - face), Math.cos(this.aimYaw - face)), -1, 1), p = clamp(this.aimPitch, -1, 1), long = this.tool === 'rifle'; this.kick *= Math.exp(-dt * (long ? 16 : 11)); const up = this.kick * (long ? .035 : .11);
    for (const [n, s] of [['Spine', .25], ['Spine1', .35], ['Spine2', .4]]) { this.spin(B[n], UP, yaw * s * a); this.spin(B[n], side, -(p + up * .3) * s * a); } if (!this.held || a < .02) return; const F = v1.set(Math.sin(face + yaw) * Math.cos(p + up), Math.sin(p + up), Math.cos(face + yaw) * Math.cos(p + up)), X = v2.crossVectors(UP, F).normalize(), Y = v3.crossVectors(F, X); m4.makeBasis(X, Y, F); q1.setFromRotationMatrix(m4); q0.copy(this.held.quaternion).invert(); q1.multiply(q0); const hand = this.tool === 'bow' ? B.LHand : B.RHand; hand.parent.getWorldQuaternion(q2).invert(); hand.quaternion.slerp(q2.multiply(q1), a);
    if (this.tool === 'bow') return; const s = SUPPORT[this.tool]; if (s) { this.root.updateMatrixWorld(true); const t = this.held.localToWorld(new THREE.Vector3(...s)), H = B.LHand, g = this.meta.grip.Left; v0.set(...g.palm); H.localToWorld(v0); const o = H.getWorldPosition(new THREE.Vector3()).sub(v0); t.add(o); const n = H.getWorldPosition(new THREE.Vector3()).lerp(t, a); this.reach(B.LUpperArm, B.LForearm, H, n); }
  }
  /** The string follows the fingers of the right hand, and they follow the string once it is taken. */
  nockAt(dt) {
    const B = this.b; if (this.grab > .01) { this.root.updateMatrixWorld(true); const t = this.string.point(this.draw, new THREE.Vector3()); this.held.localToWorld(t); const g = this.meta.grip.Right, H = B.RHand, r = Math.hypot(...g.palm); v0.set(...g.front).multiplyScalar(r * 1.22).addScaledVector(v1.set(...g.normal), .012); H.localToWorld(v0); const o = H.getWorldPosition(new THREE.Vector3()).sub(v0); t.add(o); this.reach(B.RUpperArm, B.RForearm, H, H.getWorldPosition(new THREE.Vector3()).lerp(t, this.grab)); }
    this.string.set(this.draw, this.arrow, dt);
  }
  /** Turns a bone around a world axis. */
  spin(b, axis, a) { if (Math.abs(a) < 1e-4) return; b.parent.getWorldQuaternion(q0); q1.setFromAxisAngle(axis, a); q2.copy(q0).invert().multiply(q1).multiply(q0); b.quaternion.premultiply(q2); }
  /** Two-bone leg solve: puts the ankle at `to` (world) and keeps the knee pointing where it was. */
  legTo(S, to) { this.reach(this.b[S + 'Thigh'], this.b[S + 'Calf'], this.b[S + 'Foot'], to); }
  reach(T, C, F, to) {
    T.getWorldPosition(v1); C.getWorldPosition(v2); F.getWorldPosition(v3); F.getWorldQuaternion(this.fq ||= new THREE.Quaternion()); const a = v1.distanceTo(v2), b = v2.distanceTo(v3), d0 = v1.distanceTo(v3), d1 = clamp(v1.distanceTo(to), Math.abs(a - b) + .01, (a + b) * .9995);
    const ang = d => Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)); v4.copy(v2).sub(v1); v5.copy(v3).sub(v2); const ax = v4.cross(v5); if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0).applyQuaternion(this.root.quaternion); ax.normalize(); this.spin(C, ax, ang(d0) - ang(d1)); F.getWorldPosition(v3); v4.copy(v3).sub(v1).normalize(); v5.copy(to).sub(v1).normalize(); const c = v4.cross(v5), s = c.length(); if (s > 1e-5) this.spin(T, c.multiplyScalar(1 / s), Math.asin(clamp(s, -1, 1)));
    F.parent.getWorldQuaternion(q0); F.quaternion.copy(q0.invert().multiply(this.fq));
  }
  wipe() { for (const o of this.off) o.x = o.z = o.a = 0, o.st = -1, o.on = false; }
  /** Starts pulling up onto an edge: e = { T seconds, x, y, z middle of the edge, dir }. */
  climb(e) { this.cl = { t: 0, ...e }; this.swing = null; this.wipe(); }
  /** Keeps planted feet planted. Whatever the blended clip and the body's own movement would make a standing foot slide is taken back; the foot lets go
   *  when it swings, and when it has been left too far behind (stopping, turning on the spot) it takes a small step of its own. */
  plant(dt, speed, free) {
    const B = this.b, a = Math.atan2(2 * (this.root.quaternion.w * this.root.quaternion.y), 1 - 2 * this.root.quaternion.y ** 2), da = Math.atan2(Math.sin(a - (this.pa ?? a)), Math.cos(a - (this.pa ?? a))); this.pa = a; const still = speed < .12, base = this.root.position.y; this.rest = still ? this.rest + dt : 0;
    const out = this.off.map((o, i) => {
      const S = i ? 'R' : 'L', F = B[S + 'Foot'], T = B[S + 'Toe0']; F.getWorldPosition(v0); T.getWorldPosition(v1); const heel = v0.y - base - this.sole[0], toe = v1.y - base - this.sole[1], low = Math.min(heel, toe), useToe = toe < heel + (still ? .06 : .02), p = useToe ? v1 : v0, vx = p.x - o.px, vz = p.z - o.pz, same = o.toe === useToe && dt > 0 && Math.hypot(vx, vz) < .45; o.px = p.x; o.pz = p.z; o.toe = useToe;
      const pv = dt ? Math.hypot(vx, vz) / dt : 0; /* a foot that travels with a stride is swinging, however low it passes */ let on = free && (still ? low < .09 : low < (o.on ? .06 : .05) && pv < .45 + speed * .5); if (o.st >= 0) { // a step of its own
        o.st += dt / .30; const u = Math.min(1, o.st), e = 1 - smooth(.14, .86, u); o.x = o.sx * e; o.z = o.sz * e; o.a = o.sa * e; o.up = Math.sin(u * Math.PI) ** .7 * (.035 + Math.min(.06, Math.hypot(o.sx, o.sz) * .35)); if (u >= 1 || !free) o.st = -1; on = false; o.at = 0;
      } else if (on) { if (same && o.on) { o.x -= vx; o.z -= vz; o.a -= da; if (speed > .8 && Math.abs(da) < .02 && Math.abs(this.w.strafe) < .15 && !this.rev) this.gait = clamp(this.gait + (vx * Math.sin(a) + vz * Math.cos(a)) / speed * 1.2, .8, 1.3); } o.at += dt; } else { const e = Math.exp(-dt * (free ? 11 : 16)); o.x *= e; o.z *= e; o.a *= e; o.at = 0; }
      if (o.st < 0) { const lift = on || !free ? 0 : clamp(.05 - low, 0, .06); o.up += (lift - (o.up || 0)) * (1 - Math.exp(-dt * 24)); } /* a swinging foot clears the ground */ o.tw = (o.tw ?? 1) + ((useToe ? 1 : 0) - (o.tw ?? 1)) * (1 - Math.exp(-dt * 22)); o.tx = (v1.x - v0.x) * o.tw; o.tz = (v1.z - v0.z) * o.tw;
      const l = Math.hypot(o.x, o.z), M = still ? .3 : .26; if (l > M) { o.x *= M / l; o.z *= M / l; } o.a = clamp(o.a, -.75, .75); o.on = on; o.need = l / .15 + Math.abs(o.a) / .5; return o;
    });
    if (free && out[0].st < 0 && out[1].st < 0 && speed < .9) { const o = out[0].need > out[1].need ? out[0] : out[1]; if (o.on && (o.need > 1 || this.rest > .22 && o.need > .22)) { o.st = 0; o.sx = o.x; o.sz = o.z; o.sa = o.a; } } return out;
  }
  /** speed m/s, yaw rad/s, slope = rise per metre ahead, look = head turn towards the camera (rad), d = distance to the camera, ground(x,z) = height, air = off the ground, vy = upward speed (m/s), low = crouching, drive = steering -1..1 while seated in a vehicle. Returns true on a foot strike. */
  update(dt, { speed, yaw = 0, slope = 0, tool = 'hands', look = 0, d = 5, ground = null, air = 0, vy = 0, low = false, drive = null, emote = null }) {
    if (!this.model) return false; if (!this.drawn && !this.first && d > 9 && this.late < .5) { this.late += dt; return false; } dt += this.late; this.late = 0; this.drawn = false; const C = this.cl; if (C) { C.t += dt / C.T; if (C.t >= 1) { this.cl = null; this.wipe(); } } const k = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)), W = this.w, A = this.ac, M = this.meta, B = this.b;
    if (!this.swing) this.hold(this.shot?.M.food ? 'food' : drive !== null || emote ? 'hands' : this.gear && this.gear !== 'fists' ? (this.down ? 'hands' : this.gear) : tool); this.carry(); const S = this.swing; if (S) { S.t += dt / S.time; if (S.t >= 1) this.swing = null; } const seated = drive !== null;
    if (dt) this.acc = k(this.acc, clamp((speed - this.last) / dt, -14, 14), 7); this.last = speed;
    W.act = k(W.act, S && S.t < .92 ? 1 : 0, S ? 16 : 9); W.move = k(W.move, seated ? 0 : smooth(.05, 1.1, speed), speed > .1 ? 12 : 9); W.sprint = k(W.sprint || 0, .55 * smooth(5.2, 6.2, speed), 6); W.turn = k(W.turn, clamp(yaw / 3.2, -1, 1), 7); W.jog = k(W.jog, smooth(1.75, 2.9, speed), 9); W.run = k(W.run, smooth(4.0, 5.9, speed), 7); W.low = k(W.low, low && !seated ? 1 : 0, 9);
    // A jump follows the real upward speed: push off, tuck, reach down. How hard the knees give on landing depends on the fall.
    if (air) { this.jt = k(this.jt, .12 + .72 * clamp((5.6 - vy) / 11.2, 0, 1), W.air < .1 ? 60 : 14); this.vy = vy; W.land = 0; } else if (this.flew) { W.land = clamp((-this.vy - 1.5) / 6, 0, 1) * (1 - W.move * .55); this.jt = Math.max(this.jt, .84); } else { this.jt = k(this.jt, 1, 16); if (this.jt > .97) W.land = k(W.land, 0, 6.5); } this.flew = !!air; W.air = k(W.air, air ? 1 : 0, air ? 16 : 13); W.drive = seated ? 1 : 0; W.climb = this.cl ? k(W.climb, 1, 18) : k(W.climb, 0, 14); W.em = k(W.em, emote && speed < .3 && !S ? 1 : 0, 7);
    if (emote && emote !== this.em) { this.em = emote; if (A[emote]) A[emote].time = 0; }
    // Blend stride lengths, not just poses, so feet stay planted at every speed.
    const w = { walk: 1 - W.jog, jog: W.jog * (1 - W.run), run: W.jog * W.run * (1 - W.sprint), sprint: W.jog * W.run * W.sprint, sneak: W.low }; for (const n of ['walk', 'jog', 'run', 'sprint']) w[n] *= 1 - W.low; const len = c => M[c].speed * M[c].duration * this.hips / M.hips; let stride = 0; for (const n of LOOPS) stride += len(n) * w[n]; const rate = clamp(Math.max(speed, W.move * .8) / stride * this.gait, 0, 2.6); if (W.move < .06 && speed > .05 && !this.went) { this.phase = this.side ? .70 : .20; this.side = !this.side; } this.went = speed > .05; /* set off with a foot already swinging */ this.phase = (this.phase + dt * rate * (this.rev ? -1 : 1) + 1) % 1;
    let left = 1; const give = (n, x) => { const v = Math.max(0, Math.min(1, x)) * left; A[n].setEffectiveWeight(v); left -= v; }; if (A.climb) { if (C) A.climb.time = Math.min(.999, C.t); give('climb', W.climb); }
    for (const n of ['axe', 'pick', 'spade', 'hammer', 'grab']) { const on = S?.tool === n || (!S && this.tool === n); give(n, on ? W.act : 0); if (S?.tool === n) A[n].time = Math.min(.999, S.t) * M[n].duration; }
    give('drive', W.drive); A.jump.time = this.jt * M.jump.duration * .999; give('jump', Math.max(W.air, W.land)); for (const n in EMOTES) { give(n, this.em === n ? W.em : 0); if (n !== 'sit' && this.em === n && W.em > .01) A[n].time = (A[n].time + dt) % M[n].duration; } const loco = W.move; for (const n of LOOPS) A[n].time = this.phase * M[n].duration; { const l = left * loco; for (const n of LOOPS) A[n].setEffectiveWeight(l * w[n]); left -= l; }
    // Standing still: mostly the long idle, now and then a look around.
    this.idleT -= dt; if (this.idleT < 0) { this.idleT = 9 + Math.random() * 10; A.look.time = 0; this.lookT = M.look.duration; } this.lookT = Math.max(0, (this.lookT || 0) - dt); W.look = k(W.look, this.lookT > .5 && speed < .1 && !low ? 1 : 0, 4); give('crouch', W.low); give('look', W.look); A.idle.setEffectiveWeight(left);
    if (!this.first) { for (const [b, q] of this.own) b.quaternion.copy(q); B.Pelvis.position.copy(this.pel); } this.first = false; this.mix.update(dt); for (const [b, q] of this.own) q.copy(b.quaternion); this.pel.copy(B.Pelvis.position); B.Pelvis.position.multiplyScalar(this.hips);
    if (this.held) { for (const f of HELD[this.tool]?.left ? this.fistL : this.fist) f[0].quaternion.copy(f[1]); this.slide(W.act); }
    // Walking one way while facing another: the hips turn with the feet, the back turns against them, and past a right angle the steps run backwards.
    { let s = speed > .3 ? this.strafe : 0; if (Math.abs(s) > (this.rev ? 1.45 : 1.75)) { this.rev = true; s -= Math.sign(s) * Math.PI; } else this.rev = false; W.strafe = k(W.strafe, clamp(s, -1.2, 1.2), 9); if (Math.abs(W.strafe) > .01) { q0.setFromAxisAngle(UP, W.strafe); B.Pelvis.quaternion.premultiply(q0); } }
    const legs = this.layers(dt, k, speed, seated); if (Math.abs(W.strafe) > .01 && legs < 1 && W.stance < .5) { this.root.updateMatrixWorld(true); this.spin(B.Spine, UP, -W.strafe); }
    // Weight: lean into speed changes, hills and bends.
    const fast = Math.min(1, speed / 6); this.lean = k(this.lean, seated ? 0 : -W.turn * fast * .24, 7); this.pitch = k(this.pitch, seated ? 0 : clamp(this.acc * .014, -.13, .13) + fast * .03 + clamp(slope * .2, -.12, .16) * W.move, 8); this.model.rotation.set(this.pitch, this.lie ? Math.PI : 0, this.lean, 'YXZ'); this.model.position.set(0, this.lie ? -.055 : 0, this.lie ? -.13 * this.hips / 1.046 : 0); // asleep: on the mattress, head at the end one faces
    if (d < 34) {
      this.root.updateMatrixWorld(true); const side = v0.set(1, 0, 0).applyQuaternion(this.root.quaternion).clone(), calm = (1 - W.act) * (1 - W.aim) * (1 - W.down); if (W.aim > .01 && d < 34) this.point(dt, side);
      this.twist = k(this.twist, seated ? 0 : W.turn * .30 * W.move, 6); this.spin(B.Spine, UP, this.twist * .35 * calm); this.spin(B.Spine1, UP, this.twist * .35 * calm); this.spin(B.Spine2, UP, this.twist * .3 * calm);
      const want = Math.abs(look) > 2.3 ? 0 : clamp(look, -1.15, 1.15); this.turnHead = k(this.turnHead, want * calm * (1 - W.em), 5); this.spin(B.Neck, UP, this.turnHead * .35); this.spin(B.Head, UP, this.turnHead * .5); this.spin(B.Head, side, -this.pitch * .8);
      if (d < 9 && B.LEye && dt) { // glances: both eyes jump to a new spot now and then, the head follows a little later
        const E = this.eyes; if ((E[2] -= dt) < 0) { E[2] = .5 + Math.random() * 2.2; const far = Math.random() < .3 ? 2.2 : 1; E[0] = (Math.random() - .5) * .22 * far; E[1] = (Math.random() - .5) * .09 * far; } this.gx = k(this.gx || 0, E[0] * calm, 38); this.gy = k(this.gy || 0, E[1] * calm, 38); this.hx = k(this.hx || 0, E[0] * .35 * calm, 2.2); this.spin(B.Head, UP, this.hx * (1 - W.move)); for (const e of [B.LEye, B.REye]) { this.spin(e, UP, this.gx); this.spin(e, side, this.gy); }
      }
      if (W.lie > .3) { this.spin(B.Spine1, side, -.10 * W.lie); this.spin(B.Spine2, side, (-.10 - .012 * Math.sin((this.br = (this.br || 0) + dt) * 1.4)) * W.lie); this.spin(B.Neck, side, -.16 * W.lie); } // the head rests on the pillow, the chest breathes
      // Planted feet stay where they are, and all feet follow the ground under them.
      if (d < 20 && !seated && !C && W.lie < .1) {
        const free = W.air < .3 && W.climb < .1 && W.em < .3 && W.act < .4 && legs < 1.1, off = this.plant(dt, speed, free), base = this.root.position.y, still = 1 - W.air, L = ['L', 'R'].map((s, i) => { const p = B[s + 'Foot'].getWorldPosition(new THREE.Vector3()), o = off[i]; const c = Math.cos(o.a) - 1, n = Math.sin(o.a), tx = o.tx || 0, tz = o.tz || 0; /* the foot turns around the ball that stands */ p.x += o.x - (c * tx + n * tz); p.z += o.z - (c * tz - n * tx); this.fy[i] = ground ? k(this.fy[i], clamp(ground(p.x, p.z) - base, -.45, .45) * still, 22) : 0; return p; }); const low = Math.min(this.fy[0], this.fy[1], 0), hi = Math.max(0, Math.min(this.fy[0], this.fy[1])), far = Math.max(Math.hypot(off[0].x, off[0].z), Math.hypot(off[1].x, off[1].z)); this.drop = k(this.drop, low + hi - far * far * .5, 16);
        if (Math.abs(this.drop) > .003 || Math.abs(this.fy[0]) > .004 || Math.abs(this.fy[1]) > .004 || far > .002 || off[0].up || off[1].up) { B.Pelvis.position.y += this.drop; this.root.updateMatrixWorld(true); L.forEach((p, i) => { p.y += this.fy[i] + (off[i].up || 0); this.legTo(i ? 'R' : 'L', p); if (off[i].a) this.spin(B[i ? 'RFoot' : 'LFoot'], UP, off[i].a); }); }
      }
      if (this.string) this.nockAt(dt);
      // Hands on the edge while climbing.
      if (C && d < 30) { const w = smooth(.03, .16, C.t) * (1 - smooth(.62, .76, C.t)); if (w > .01) { this.root.updateMatrixWorld(true); for (const s of ['L', 'R']) { const H = B[s + 'Hand'], x = (s === 'L' ? 1 : -1) * .23, p = H.getWorldPosition(new THREE.Vector3()), t = v0.set(C.x + Math.cos(C.dir) * x - Math.sin(C.dir) * .03, C.y + .045, C.z - Math.sin(C.dir) * x - Math.cos(C.dir) * .03); p.lerp(t, w); this.reach(B[s + 'UpperArm'], B[s + 'Forearm'], H, p); } } }
    }
    this.detail(d); if (this.tail) { if (d < 30 && dt) { this.root.updateMatrixWorld(true); this.sway(dt); } else if (d >= 30) this.tail.on = false; }
    const near = d < 26; if (near !== this.near) { this.near = near; } if (near) { this.blink -= dt; if (this.blink < -.17) this.blink = Math.random() < .15 ? .12 : 1.8 + Math.random() * 4; const b = W.lie > .5 || this.down ? 1 : this.blink < 0 ? Math.sin(Math.min(1, -this.blink / .17) * Math.PI) : 0; for (const m of this.blinks) m.morphTargetInfluences[0] = b; }
    const f = Math.floor(this.phase * 2), hit = f !== this.foot && W.move > .5 && W.act < .5 && !air && legs < 1.5; this.foot = f; return hit;
  }
}
/** The pack of one person as a thing of its own, lying on the ground: a mesh whose lowest point is at y = 0, lid towards +z. Shares picture and material with the person. */
export async function packMesh(cast, person = 19, big = false) {
  const g = await cast.person(personOf(person), big); const o = g.pack; g.scene.updateMatrixWorld(true); if (!o) return null; const src = o.geometry, G = new THREE.BufferGeometry(), n = src.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), M = new THREE.Matrix4().makeRotationX(.14);
  o.skeleton.update(); for (let k = 0; k < n; k++) { v1.fromBufferAttribute(src.attributes.position, k); o.applyBoneTransform(k, v1); v1.applyMatrix4(o.matrixWorld).applyMatrix4(M).toArray(P, k * 3); } for (let k = 0; k < n; k++) v2.fromBufferAttribute(src.attributes.normal, k).transformDirection(M).toArray(N, k * 3);
  let low = 1e9, x = 0, z = 0; for (let k = 0; k < n; k++) { low = Math.min(low, P[k * 3 + 1]); x += P[k * 3] / n; z += P[k * 3 + 2] / n; } for (let k = 0; k < n; k++) { P[k * 3] -= x; P[k * 3 + 1] -= low; P[k * 3 + 2] -= z; } G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); for (const k of ['uv', '_mask']) if (src.attributes[k]) G.setAttribute(k, src.attributes[k]); G.setIndex(src.index); G.computeBoundingSphere();
  const mat = cast.mats.get(o.material) || Runner.prototype.material.call({ mats: new Set() }, o.material); cast.mats.set(o.material, mat); const m = new THREE.Mesh(G, mat); m.castShadow = m.receiveShadow = true; return m;
}
export { HIT_AT };
