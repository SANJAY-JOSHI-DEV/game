// Animated runner: motion-capture clips, foot-speed matching, banked turns, fall and get-up.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { patch } from './shared.js';
import { model, json } from '../assets.js';
export const OUTFITS = { male: { outfits: ['Traveller'], hair: ['Short'] }, female: { outfits: ['Traveller'], hair: ['Ponytail'] }, skins: [['Light', '#e0b090']], extras: ['Backpack'] };
export async function loadCast() { const [a, b, c, d] = await Promise.all([model('char/male.glb'), model('char/female.glb'), json('char/male.json'), json('char/female.json')]); return { male: [a, c], female: [b, d] }; }
const NEON = new THREE.Vector3();
export class Runner {
  constructor(cast, look, player) { const [gltf, meta] = cast[look.who];
    this.meta = meta; this.root = new THREE.Group(); this.model = clone(gltf.scene); this.root.add(this.model); this.uCloth = { value: player.cloth.clone() }; this.uNeon = { value: player.glow.clone() }; const done = new Map();
    this.model.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (!done.has(o.material)) done.set(o.material, this.material(o.material.clone())); o.material = done.get(o.material); if (/brows|lashes/.test(o.material.name)) o.castShadow = false; });
    this.mix = new THREE.AnimationMixer(this.model); this.ac = {}; for (const a of gltf.animations) { const c = this.ac[a.name] = this.mix.clipAction(a); c.enabled = true; c.setEffectiveWeight(0); c.play(); } this.ac.fall.setLoop(THREE.LoopOnce); this.ac.fall.clampWhenFinished = true;
    this.w = { move: 0, turn: 0, fall: 0 }; this.phase = 0; this.pos = new THREE.Vector3(); this.lean = 0; this.pitch = 0; this.falling = false; this.foot = 0;
  }
  material(m) {
    m.userData.uniforms = { uCloth: this.uCloth, uNeon: this.uNeon }; const h = 'uniform vec3 uCloth,uNeon;', rim = 'reflectedLight.indirectDiffuse*=1.0;';
    if (m.name === 'cloth') return patch(m, { key: 'cloth', head: h, map: '{ vec4 tx=texture2D(map,vMapUv); float g=dot(tx.rgb,vec3(.33)); diffuseColor.rgb=mix(tx.rgb*.80,uCloth*g*2.7+g*g*.05,tx.a); }' });
    if (m.name === 'backpack') return patch(m, { key: 'backpack', head: h, map: 'vec4 bx=texture2D(map,vMapUv); diffuseColor.rgb=bx.rgb*.9;', emissive: 'totalEmissiveRadiance+=uGl*uNeon*bx.a*3.2;' });
    if (m.name === 'skin') return patch(m, { key: 'skin', head: h, map: '#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,.70)*vec3(.80,.78,.79);', ao: '{ float w=max(0.,dot(normal,normalize(vViewPosition))); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.05,.018,.012)*(1.-w)*uAmbSky; }' });
    if (m.name === 'gloves') return patch(m, { key: 'gloves', head: h });
    return patch(m, { key: m.name, head: h });
  }
  setPlayer(p) { this.uCloth.value.copy(p.cloth); this.uNeon.value.copy(p.glow); }
  setLook(l, p) { this.setPlayer(p); } act() {} shadow(v) { this.root.traverse(o => { if (o.isMesh) o.castShadow = v; }); } dispose() {}
  fall() { this.falling = true; this.ac.fall.reset().play(); this.ac.fall.timeScale = this.meta.fall.duration / 2.45; }
  /** speed m/s, yawRate rad/s, slope = rise per metre ahead. Returns true on a foot strike. */
  update(dt, { speed, yaw: yawRate, slope = 0 }) {
    const k = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)), W = this.w; W.move = k(W.move, this.falling ? 0 : Math.min(1, speed / 2.2), 9); W.turn = k(W.turn, Math.max(-1, Math.min(1, yawRate / 3.2)), 7);
    if (this.falling && (this.ac.fall.time >= this.meta.fall.duration - .05)) this.falling = false; W.fall = k(W.fall, this.falling ? 1 : 0, this.falling ? 16 : 7);
    const R = this.meta.run, r = Math.max(.55, speed / R.speed) ; this.phase = (this.phase + dt * r / R.duration) % 1; const A = this.ac, side = Math.abs(W.turn) * .55, nf = 1 - W.fall;
    for (const n of ['run', 'runL', 'runR']) { A[n].timeScale = 0; A[n].time = this.phase * this.meta[n].duration; }
    A.run.setEffectiveWeight(W.move * (1 - side) * nf); A.runL.setEffectiveWeight(W.move * nf * (W.turn > 0 ? side : 0)); A.runR.setEffectiveWeight(W.move * nf * (W.turn < 0 ? side : 0)); A.idle.setEffectiveWeight((1 - W.move) * nf + 1e-4); A.fall.setEffectiveWeight(W.fall);
    this.mix.update(dt); this.lean = k(this.lean, -W.turn * Math.min(1, speed / 6) * .20, 8); this.pitch = k(this.pitch, Math.min(1, speed / 6) * (.05 + Math.max(-.12, Math.min(.16, slope * .22))), 6); this.model.rotation.set(this.pitch, 0, this.lean, 'YXZ');
    const f = Math.floor(this.phase * 2), hit = f !== this.foot && W.move > .5 && !this.falling; this.foot = f; return hit;
  }
}
