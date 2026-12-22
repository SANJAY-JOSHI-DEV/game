// People: one skeleton per body with outfits, hair and extras loaded only when somebody wears them.
// Motion-captured walk, jog, sprint and idle are blended by real foot speed; tool swings are keyed to the simulation's strike time.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { patch } from './shared.js';
import { model, json, meshes } from '../assets.js';

export const OUTFITS = {
  male: { outfits: ['Traveller', 'Field shirt', 'Longsleeve', 'Dungarees', 'T-shirt', 'Suit'], hair: ['Short', 'Side part', 'Swept', 'Cropped', 'Afro'] },
  female: { outfits: ['Traveller', 'Runner', 'Shorts', 'Shirt and skirt'], hair: ['Ponytail', 'Bob', 'Braid', 'Long', 'Afro'] },
  skins: [['Light', '#e6bd9f'], ['Warm', '#cf9d78'], ['Olive', '#b98660'], ['Brown', '#936244'], ['Deep', '#6b442f'], ['Dark', '#472c20']],
  extras: ['None', 'Backpack', 'Hat'],
};
const TONE = [[1, 1, 1], [.85, .76, .67], [.72, .60, .49], [.55, .425, .33], [.40, .295, .225], [.285, .205, .160]].map(c => new THREE.Vector3(...c));
/** Tool geometry in its own space: s = shaft axis sign (towards the working end), edge = axis that cuts, u = where the hand holds it along the shaft (m) */
const HELD = {
  axe: { scale: 1.35, s: 1, edge: 'z', carry: .20, butt: -.22 }, pick: { scale: 1, s: 1, edge: 'x', carry: .34, butt: -.33 },
  spade: { scale: 1, s: -1, edge: 'z', carry: -.02, fixed: -.55 }, hammer: { scale: 1.25, s: 1, edge: 'x', carry: -.07, fixed: -.07 },
};
/** People get a little extra sky light so faces stay readable against the sun. */
const FILL = 'reflectedLight.indirectDiffuse*=1.7;';
const HIT_AT = .45, q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export async function loadCast() {
  const [m, f, mj, fj, tools] = await Promise.all([model('char/m.glb'), model('char/f.glb'), json('char/m.json'), json('char/f.json'), meshes('props/tools.glb')]), parts = new Map();
  const cast = { male: { gltf: m, meta: mj, k: 'm' }, female: { gltf: f, meta: fj, k: 'f' }, tools: {} };
  for (const t of tools) cast.tools[t.name.replace(/_\d+$/, '')] = t;
  /** A wardrobe file, fetched once. A failed download is forgotten so the next request tries again. */
  cast.part = n => { let p = parts.get(n); if (!p) { p = model(`char/${n}.glb`).then(g => { const o = []; g.scene.traverse(x => { if (x.isSkinnedMesh) o.push(x); }); return o; }); parts.set(n, p); p.catch(() => parts.delete(n)); } return p; };
  return cast;
}

export class Runner {
  constructor(cast, look, player) {
    this.cast = cast; this.root = new THREE.Group(); this.uCloth = { value: player.cloth.clone() }; this.uNeon = { value: player.glow.clone() }; this.uTone = { value: TONE[0].clone() };
    this.casts = true; this.near = true; this.body(look.who); this.setLook(look, player);
  }
  /** (Re)builds the skeleton, face and animation for one body type. */
  body(who) {
    this.strip(); this.who = who; const { gltf, meta } = this.cast[who]; this.meta = meta; this.model = clone(gltf.scene); this.model.visible = false; this.root.add(this.model); this.bones = {}; this.slots = {}; this.want = {}; this.mats = new Set(); this.blinks = []; this.face = [];
    this.model.traverse(o => { if (o.isBone) this.bones[o.name] = o; if (!o.isMesh) return; const n = o.material.name; if (n === 'skin') this.skinBase = o.material; o.material = this.material(o.material); if (n === 'skin') this.skin = o.material; else this.face.push(o); this.dress(o); if (o.morphTargetInfluences) this.blinks.push(o); });
    this.mix = new THREE.AnimationMixer(this.model); this.ac = {};
    for (const a of gltf.animations) { const c = this.ac[a.name] = this.mix.clipAction(a); c.enabled = true; c.setEffectiveWeight(0); c.play(); c.timeScale = a.name === 'idle' ? 1 : 0; }
    this.ac.idle.time = Math.random() * meta.idle.duration; this.w = { move: 0, turn: 0, act: 0, jog: 0, run: 0 }; this.phase = Math.random(); this.lean = this.pitch = this.turnHead = 0; this.foot = 0; this.swing = null; this.blink = 1 + Math.random() * 3; this.tool = 'hands';
    // Fingers closed around a handle, taken from the hammer swing.
    this.fist = []; const h = gltf.animations.find(a => a.name === 'hammer'); for (const t of h.tracks) { const m = /^(RightHand(?:Index|Middle|Pinky|Ring|Thumb)\d)\.quaternion$/.exec(t.name); if (m && this.bones[m[1]]) this.fist.push([this.bones[m[1]], new THREE.Quaternion().fromArray(t.values), new THREE.Quaternion()]); }
    this.posed = [this.bones.Neck, this.bones.Head].map(b => [b, new THREE.Quaternion()]); this.first = true;
  }
  dress(o) { o.castShadow = this.casts && !/brows|lashes|eyes/.test(o.material.name); o.receiveShadow = true; o.frustumCulled = false; }
  material(src) {
    const m = src.clone(), h = 'uniform vec3 uCloth,uNeon,uTone;'; m.userData = { ...m.userData, uniforms: { uCloth: this.uCloth, uNeon: this.uNeon, uTone: this.uTone } }; this.mats?.add(m);
    if (m.name === 'cloth') return patch(m, { key: 'cloth', head: h, ao: FILL, map: '{ vec4 tx=texture2D(map,vMapUv); float g=dot(tx.rgb,vec3(.33)); diffuseColor.rgb=mix(tx.rgb*.80,uCloth*g*2.7+g*g*.05,tx.a); }' });
    if (m.name === 'backpack') return patch(m, { key: 'backpack', head: h, ao: FILL, map: 'vec4 bx=texture2D(map,vMapUv); diffuseColor.rgb=bx.rgb*.9;', emissive: 'totalEmissiveRadiance+=uGl*uNeon*bx.a*3.2;' });
    if (m.name === 'skin') return patch(m, { key: 'skin2', head: h, map: '#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,.74)*vec3(.82,.79,.79)*uTone;', ao: FILL + '{ float w=max(0.,dot(normal,normalize(vViewPosition))); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.05,.018,.012)*(1.-w)*uAmbSky; }' });
    return patch(m, { key: 'p_' + m.name, head: h, ao: FILL });
  }
  setPlayer(p) { this.uCloth.value.copy(p.cloth); this.uNeon.value.copy(p.glow); }
  /** Changes clothes in place. Whatever is worn stays on until the new item has arrived. */
  setLook(l, p) {
    this.setPlayer(p); if (l.who !== this.who) this.body(l.who); const O = OUTFITS[this.who], k = this.cast[this.who].k, at = (v, n) => Math.min(n - 1, Math.max(0, v | 0)); this.uTone.value.copy(TONE[at(l.skin, TONE.length)]);
    const extra = at(l.extra ?? 1, 3); this.ready = Promise.all([this.wear('outfit', `${k}_o${at(l.outfit, O.outfits.length)}`), this.wear('hair', `${k}_h${at(l.hair, O.hair.length)}`), this.wear('extra', extra ? `${k}_x${extra}` : '')]);
  }
  async wear(slot, name, again = 2) {
    if (this.want[slot] === name) return; this.want[slot] = name; const model = this.model; let src = [];
    try { if (name) src = await this.cast.part(name); } catch (e) { if (this.model !== model || this.want[slot] !== name) return; this.want[slot] = null; if (again) { await new Promise(r => setTimeout(r, 1500)); if (!this.gone && this.want[slot] === null) return this.wear(slot, name, again - 1); } else if (slot === 'outfit' && !name.endsWith('_o0')) return this.wear(slot, name.replace(/\d$/, '0'), 1); return; }
    if (this.gone || this.model !== model || this.want[slot] !== name) return; this.take(slot);
    this.slots[slot] = src.map(s => { const mat = s.material.name === 'skin' ? this.skin : this.material(s.material), m = new THREE.SkinnedMesh(s.geometry, mat); m.name = s.name; m.bind(new THREE.Skeleton(s.skeleton.bones.map(b => this.bones[b.name]), s.skeleton.boneInverses), s.bindMatrix); this.dress(m); this.model.add(m); return m; });
    if (slot === 'outfit') this.model.visible = true;
  }
  take(slot) { for (const m of this.slots[slot] || []) { this.model.remove(m); m.skeleton.dispose(); if (m.material !== this.skin) { this.mats.delete(m.material); m.material.dispose(); } } this.slots[slot] = null; }
  strip() { if (!this.model) return; this.hold('hands'); for (const s of Object.keys(this.slots)) this.take(s); this.mix.stopAllAction(); this.mix.uncacheRoot(this.model); this.model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); for (const m of this.mats) m.dispose(); this.root.remove(this.model); }
  dispose() { this.gone = true; this.strip(); }
  shadow(v) { if (this.casts === v) return; this.casts = v; this.model.traverse(o => { if (o.isMesh) o.castShadow = v && !/brows|lashes|eyes/.test(o.material.name); }); }
  /** Puts a tool in the right hand. */
  hold(t) {
    if (t === this.tool) return; this.tool = t; if (this.held) { this.held.removeFromParent(); this.held.material.dispose(); this.mats.delete(this.held.material); this.held = null; } const src = this.cast.tools[t], T = HELD[t]; if (!src || !T) return;
    const g = this.meta.grip.Right, s = new THREE.Vector3(...g.shaft), e = new THREE.Vector3(...g.front), y = s.clone().multiplyScalar(T.s), M = new THREE.Matrix4();
    if (T.edge === 'z') M.makeBasis(y.clone().cross(e), y, e); else M.makeBasis(e, y, e.clone().cross(y));
    const m = this.held = new THREE.Mesh(src.geometry, this.material(src.material)); m.quaternion.setFromRotationMatrix(M); m.scale.setScalar(T.scale); m.castShadow = this.casts; m.receiveShadow = true; this.palm = new THREE.Vector3(...g.palm); this.shaft = s; this.bones.RightHand.add(m); this.slide(0);
  }
  /** Where the hand sits on the shaft: at the balance point while carrying, sliding with the swing while working. */
  slide(w) {
    const T = HELD[this.tool]; if (!this.held || !T) return; let u = T.fixed; if (u === undefined) { const G = this.meta[this.tool].gap, t = this.swing ? Math.min(1, this.swing.t) : 0; let g = G[0][1]; for (let i = 0; i < G.length; i++) { const a = G[i], b = G[i + 1] || [1, G[0][1]]; if (t >= a[0]) g = a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0])); } u = (T.butt + .05) * T.scale + g; }
    this.held.position.copy(this.palm).addScaledVector(this.shaft, -(T.carry * T.scale + (u - T.carry * T.scale) * w));
  }
  /** One swing. `time` is how long the simulation keeps the player busy, so the blow lands exactly when the hit counts. */
  act(tool, time = .9) { if (!this.ac[tool]) return; this.hold(tool); this.swing = { tool, t: 0, time }; }
  /** speed m/s, yaw rad/s, slope = rise per metre ahead, look = head turn towards the camera (rad), d = distance to the camera. Returns true on a foot strike. */
  update(dt, { speed, yaw = 0, slope = 0, tool = 'hands', look = 0, d = 5 }) {
    const k = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)), W = this.w, A = this.ac, M = this.meta, sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    if (!this.swing) this.hold(tool); const S = this.swing; if (S) { S.t += dt / S.time; if (S.t >= 1) this.swing = null; }
    W.act = k(W.act, S && S.t < .92 ? 1 : 0, S ? 16 : 9); W.move = k(W.move, Math.min(1, speed / .9), 10); W.turn = k(W.turn, Math.max(-1, Math.min(1, yaw / 3.2)), 7); W.jog = k(W.jog, sm(2.1, 3.3, speed), 9); W.run = k(W.run, sm(4.5, 5.9, speed), 7);
    // Blend stride lengths, not just poses, so feet stay planted at every speed.
    const side = Math.abs(W.turn) * .5 * W.jog, w = { walk: 1 - W.jog, jog: W.jog * (1 - W.run) * (1 - side), run: W.jog * W.run * (1 - side), runL: W.turn > 0 ? side : 0, runR: W.turn < 0 ? side : 0 }, len = c => M[c].speed * M[c].duration, stride = len('walk') * (1 - W.jog) + W.jog * (len('jog') * (1 - W.run) + len('run') * 1.16 * W.run);
    this.phase = (this.phase + dt * Math.max(speed, W.move * .7) / stride) % 1; const loco = W.move * (1 - W.act);
    for (const n in w) { A[n].time = this.phase * M[n].duration; A[n].setEffectiveWeight(w[n] * loco); } A.idle.setEffectiveWeight((1 - W.move) * (1 - W.act) + 1e-4);
    for (const n of ['axe', 'pick', 'spade', 'hammer']) { const on = S?.tool === n || (!S && this.tool === n); A[n].setEffectiveWeight(on ? W.act : 0); if (S?.tool === n) A[n].time = Math.min(.999, S.t) * M[n].duration; }
    if (!this.first) { for (const [b, q] of this.posed) b.quaternion.copy(q); for (const f of this.fist) f[0].quaternion.copy(f[2]); } this.first = false; this.mix.update(dt); for (const [b, q] of this.posed) q.copy(b.quaternion); for (const f of this.fist) f[2].copy(f[0].quaternion);
    if (this.held) { for (const f of this.fist) f[0].quaternion.copy(f[1]); this.slide(W.act); }
    // Head follows where the camera looks, within a natural range.
    const want = Math.abs(look) > 2.2 ? 0 : Math.max(-1.05, Math.min(1.05, look)); this.turnHead = k(this.turnHead, want * (1 - W.act) * (d < 30 ? 1 : 0), 5); q0.setFromAxisAngle(Y, this.turnHead * .4); this.bones.Neck.quaternion.multiply(q0); this.bones.Head.quaternion.multiply(q1.setFromAxisAngle(Y, this.turnHead * .5));
    this.lean = k(this.lean, -W.turn * Math.min(1, speed / 6) * .18, 8); this.pitch = k(this.pitch, Math.min(1, speed / 6) * (.04 + Math.max(-.12, Math.min(.16, slope * .22))), 6); this.model.rotation.set(this.pitch, 0, this.lean, 'YXZ');
    const near = d < 26; if (near !== this.near) { this.near = near; for (const o of this.face) o.visible = near; }
    if (near) { this.blink -= dt; if (this.blink < -.17) this.blink = Math.random() < .15 ? .12 : 1.8 + Math.random() * 4; const b = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / .17) * Math.PI) : 0; for (const m of this.blinks) m.morphTargetInfluences[0] = b; }
    const f = Math.floor(this.phase * 2), hit = f !== this.foot && W.move > .5 && W.act < .5; this.foot = f; return hit;
  }
}
export { HIT_AT };
