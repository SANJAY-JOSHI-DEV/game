// People: photographed, fully rigged characters that share one set of captured movements per body type.
// Locomotion is blended by real foot speed, feet follow the ground, and the body leans, looks and reacts on top of it.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { patch } from './shared.js';
import { model, json, meshes } from '../assets.js';
import { PEOPLE } from '../core/people.js';
export { PEOPLE };
export const EMOTES = { wave: 'Wave', clap: 'Clap', cheer: 'Cheer', dance: 'Dance', sit: 'Sit' };
/** Tool geometry in its own space: s = shaft axis sign (towards the working end), edge = axis that cuts, carry/fixed = where the hand holds it along the shaft (m) */
const HELD = {
  axe: { scale: 1.35, s: 1, edge: 'z', carry: .20, butt: -.22 }, pick: { scale: 1, s: 1, edge: 'x', carry: .34, butt: -.33 },
  spade: { scale: 1, s: -1, edge: 'z', carry: -.02, fixed: -.55 }, hammer: { scale: 1.25, s: 1, edge: 'x', carry: -.07, fixed: -.07 },
};
/** People get a little extra sky light so faces stay readable against the sun. */
const FILL = 'reflectedLight.indirectDiffuse*=1.55;';
const HIT_AT = .45, LOOPS = ['walk', 'jog', 'run'], q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

export async function loadCast() {
  const [m, f, mj, fj, tools] = await Promise.all([model('people/moves_m.glb'), model('people/moves_f.glb'), json('people/moves_m.json'), json('people/moves_f.json'), meshes('props/tools.glb')]), got = new Map();
  const cast = { m: { clips: m.animations, meta: mj }, f: { clips: f.animations, meta: fj }, tools: {} }; for (const t of tools) cast.tools[t.name.replace(/_\d+$/, '')] = t;
  /** One person, fetched once. A failed download is forgotten so the next request tries again. */
  cast.person = i => { let p = got.get(i); if (!p) { p = model(`people/${PEOPLE[i].file}.glb`); got.set(i, p); p.catch(() => got.delete(i)); } return p; };
  return cast;
}
export class Runner {
  constructor(cast, look) {
    this.cast = cast; this.root = new THREE.Group(); this.casts = true; this.near = true; this.mats = new Set(); this.want = -1; this.tool = 'hands'; this.phase = Math.random(); this.w = { move: 0, turn: 0, act: 0, jog: 0, run: 0, air: 0, drive: 0, em: 0, look: 0 }; this.lean = this.pitch = this.twist = this.turnHead = this.acc = this.last = this.drop = this.foot = 0; this.fy = [0, 0]; this.swing = null; this.blink = 1 + Math.random() * 3; this.idleT = 4 + Math.random() * 8; this.setLook(look);
  }
  setLook(l) { const i = clamp(l?.person | 0, 0, PEOPLE.length - 1); if (i !== this.want) { this.want = i; this.ready = this.become(i); } }
  /** Swaps to another person. Whoever is shown stays until the new one has arrived. */
  async become(i, again = 2) {
    let g; try { g = await this.cast.person(i); } catch { if (again && !this.gone) { await new Promise(r => setTimeout(r, 1500)); if (this.want === i) return this.become(i, again - 1); } return; }
    if (this.gone || this.want !== i) return; const tool = this.tool; this.strip(); const sex = PEOPLE[i].sex; this.meta = this.cast[sex].meta; this.model = clone(g.scene); this.root.add(this.model); const B = this.b = {}; this.blinks = []; this.hair = [];
    this.model.traverse(o => { if (o.isBone) B[o.name] = o; if (!o.isMesh) return; o.material = this.material(o.material); o.castShadow = this.casts; o.receiveShadow = true; o.frustumCulled = false; if (o.material.name === 'hair') this.hair.push(o); if (o.morphTargetInfluences) this.blinks.push(o); });
    this.hips = B.Pelvis.position.y; B.Pelvis.position.multiplyScalar(1 / this.hips); this.leg = [B.LThigh.position.length(), B.LCalf.position.length(), B.LFoot.position.length()];
    this.mix = new THREE.AnimationMixer(this.model); this.ac = {}; for (const a of this.cast[sex].clips) { if (a.name === 'fist') continue; const c = this.ac[a.name] = this.mix.clipAction(a); c.enabled = true; c.setEffectiveWeight(a.name === 'idle' ? 1 : 0); c.play(); c.timeScale = ['idle', 'look', 'sit', 'crouch'].includes(a.name) ? 1 : 0; } this.ac.idle.time = Math.random() * this.meta.idle.duration;
    this.fist = []; for (const t of this.cast[sex].clips.find(a => a.name === 'fist').tracks) { const m = /^(R\w+)\.quaternion$/.exec(t.name); if (m && B[m[1]]) this.fist.push([B[m[1]], new THREE.Quaternion().fromArray(t.values)]); }
    // Bones that get changed after the clips have been applied; the mixer needs its own values back before the next frame.
    this.own = [...['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LThigh', 'LCalf', 'LFoot', 'RThigh', 'RCalf', 'RFoot'].map(n => B[n]), ...this.fist.map(f => f[0])].map(b => [b, b.quaternion.clone()]); this.pel = B.Pelvis.position.clone(); this.first = true; this.tool = 'hands'; this.hold(tool); this.update(0, { speed: 0 });
  }
  material(src) {
    const m = src.clone(); this.mats.add(m); const wrap = '{ float w=max(0.,dot(normal,normalize(vViewPosition))); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.10,.035,.022)*(1.-w)*skin*uAmbSky; reflectedLight.directDiffuse*=mix(vec3(1.),vec3(1.06,.99,.96),skin); }';
    if (m.name === 'person') return patch(m, { key: 'person', head: 'float skin=0.;', map: '#include <map_fragment>\n{ vec3 t=diffuseColor.rgb; skin=smoothstep(1.12,1.45,t.r/max(t.g,.01))*smoothstep(1.02,1.3,t.g/max(t.b,.01))*smoothstep(.03,.12,t.r)*(vMapUv.x>.5?1.:.5); }', rough: 'float roughnessFactor=roughness; { float gl=texture2D(normalMap,vNormalMapUv).b; roughnessFactor=clamp(.92-gl*.62,.28,1.); }', normal: '{ vec3 nm=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); nm.z=sqrt(max(0.,1.-dot(nm.xy,nm.xy))); nm.xy*=1.15; normal=normalize(tbn*nm); }', ao: FILL + wrap });
    if (m.name === 'hair') { m.alphaTest = .32; m.alphaToCoverage = true; m.transparent = false; return patch(m, { key: 'hair2', ao: FILL + 'reflectedLight.directSpecular*=.5;' }); }
    return patch(m, { key: 'held', ao: FILL });
  }
  strip() { if (!this.model) return; this.hold('hands'); this.mix.stopAllAction(); this.mix.uncacheRoot(this.model); this.model.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); for (const m of this.mats) m.dispose(); this.mats.clear(); this.root.remove(this.model); this.model = null; }
  dispose() { this.gone = true; this.strip(); }
  shadow(v) { if (this.casts === v) return; this.casts = v; this.model?.traverse(o => { if (o.isMesh) o.castShadow = v; }); }
  /** Puts a tool in the right hand. */
  hold(t) {
    if (t === this.tool) return; this.tool = t; if (this.held) { this.held.removeFromParent(); this.held.material.dispose(); this.mats.delete(this.held.material); this.held = null; } const src = this.cast.tools[t], T = HELD[t]; if (!src || !T || !this.model) return;
    const g = this.meta.grip.Right, s = new THREE.Vector3(...g.shaft), e = new THREE.Vector3(...g.front), y = s.clone().multiplyScalar(T.s), M = new THREE.Matrix4(); if (T.edge === 'z') M.makeBasis(y.clone().cross(e), y, e); else M.makeBasis(e, y, e.clone().cross(y));
    const m = this.held = new THREE.Mesh(src.geometry, this.material(src.material)); m.quaternion.setFromRotationMatrix(M); m.scale.setScalar(T.scale); m.castShadow = this.casts; m.receiveShadow = true; this.palm = new THREE.Vector3(...g.palm); this.shaft = s; this.b.RHand.add(m); this.slide(0);
  }
  /** Where the hand sits on the shaft: at the balance point while carrying, sliding with the swing while working. */
  slide(w) {
    const T = HELD[this.tool]; if (!this.held || !T) return; let u = T.fixed; if (u === undefined) { const G = this.meta[this.tool].gap, t = this.swing ? Math.min(1, this.swing.t) : 0; let g = G[0][1]; for (let i = 0; i < G.length; i++) { const a = G[i], b = G[i + 1] || [1, G[0][1]]; if (t >= a[0]) g = a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0])); } u = (T.butt + .05) * T.scale + g; }
    this.held.position.copy(this.palm).addScaledVector(this.shaft, -(T.carry * T.scale + (u - T.carry * T.scale) * w));
  }
  /** One swing. `time` is how long the simulation keeps the player busy, so the blow lands exactly when the hit counts. */
  act(tool, time = .9) { if (!this.meta?.[tool]) return; this.hold(tool); this.swing = { tool, t: 0, time }; }
  /** Turns a bone around a world axis. */
  spin(b, axis, a) { if (Math.abs(a) < 1e-4) return; b.parent.getWorldQuaternion(q0); q1.setFromAxisAngle(axis, a); q2.copy(q0).invert().multiply(q1).multiply(q0); b.quaternion.premultiply(q2); }
  /** Two-bone leg solve: puts the ankle at `to` (world) and keeps the knee pointing where it was. */
  legTo(S, to) {
    const T = this.b[S + 'Thigh'], C = this.b[S + 'Calf'], F = this.b[S + 'Foot']; T.getWorldPosition(v1); C.getWorldPosition(v2); F.getWorldPosition(v3); F.getWorldQuaternion(this.fq ||= new THREE.Quaternion()); const a = v1.distanceTo(v2), b = v2.distanceTo(v3), d0 = v1.distanceTo(v3), d1 = clamp(v1.distanceTo(to), Math.abs(a - b) + .01, (a + b) * .9995);
    const ang = d => Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)); v4.copy(v2).sub(v1); v5.copy(v3).sub(v2); const ax = v4.cross(v5); if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0).applyQuaternion(this.root.quaternion); ax.normalize(); this.spin(C, ax, ang(d0) - ang(d1)); F.getWorldPosition(v3); v4.copy(v3).sub(v1).normalize(); v5.copy(to).sub(v1).normalize(); const c = v4.cross(v5), s = c.length(); if (s > 1e-5) this.spin(T, c.multiplyScalar(1 / s), Math.asin(clamp(s, -1, 1)));
    F.parent.getWorldQuaternion(q0); F.quaternion.copy(q0.invert().multiply(this.fq));
  }
  /** speed m/s, yaw rad/s, slope = rise per metre ahead, look = head turn towards the camera (rad), d = distance to the camera, ground(x,z) = height, air = off the ground, drive = steering -1..1 while seated in a vehicle. Returns true on a foot strike. */
  update(dt, { speed, yaw = 0, slope = 0, tool = 'hands', look = 0, d = 5, ground = null, air = 0, drive = null, emote = null }) {
    if (!this.model) return false; const k = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)), W = this.w, A = this.ac, M = this.meta, B = this.b;
    if (!this.swing) this.hold(drive === null && !emote ? tool : 'hands'); const S = this.swing; if (S) { S.t += dt / S.time; if (S.t >= 1) this.swing = null; } const seated = drive !== null;
    if (dt) this.acc = k(this.acc, clamp((speed - this.last) / dt, -14, 14), 7); this.last = speed;
    W.act = k(W.act, S && S.t < .92 ? 1 : 0, S ? 16 : 9); W.move = k(W.move, seated ? 0 : smooth(.05, 1.1, speed), speed > .1 ? 12 : 9); W.turn = k(W.turn, clamp(yaw / 3.2, -1, 1), 7); W.jog = k(W.jog, smooth(1.75, 2.9, speed), 9); W.run = k(W.run, smooth(4.0, 5.9, speed), 7); W.air = k(W.air, air ? 1 : 0, air ? 14 : 18); W.drive = seated ? 1 : 0; W.em = k(W.em, emote && speed < .3 && !S ? 1 : 0, 7);
    if (emote && emote !== this.em) { this.em = emote; if (A[emote]) A[emote].time = 0; }
    // Blend stride lengths, not just poses, so feet stay planted at every speed.
    const w = { walk: 1 - W.jog, jog: W.jog * (1 - W.run), run: W.jog * W.run }, len = c => M[c].speed * M[c].duration * this.hips / M.hips; let stride = 0; for (const n of LOOPS) stride += len(n) * w[n]; const rate = clamp(Math.max(speed, W.move * .8) / stride, 0, 2.6); this.phase = (this.phase + dt * rate) % 1;
    let left = 1; const give = (n, x) => { const v = Math.max(0, Math.min(1, x)) * left; A[n].setEffectiveWeight(v); left -= v; };
    for (const n of ['axe', 'pick', 'spade', 'hammer']) { const on = S?.tool === n || (!S && this.tool === n); give(n, on ? W.act : 0); if (S?.tool === n) A[n].time = Math.min(.999, S.t) * M[n].duration; }
    give('drive', W.drive); give('air', W.air); for (const n in EMOTES) { give(n, this.em === n ? W.em : 0); if (n !== 'sit' && this.em === n && W.em > .01) A[n].time = (A[n].time + dt) % M[n].duration; } A.crouch.setEffectiveWeight(0); const loco = W.move; for (const n of LOOPS) A[n].time = this.phase * M[n].duration; { const l = left * loco; for (const n of LOOPS) A[n].setEffectiveWeight(l * w[n]); left -= l; }
    // Standing still: mostly the long idle, now and then a look around.
    this.idleT -= dt; if (this.idleT < 0) { this.idleT = 9 + Math.random() * 10; A.look.time = 0; this.lookT = M.look.duration; } this.lookT = Math.max(0, (this.lookT || 0) - dt); W.look = k(W.look, this.lookT > .5 && speed < .1 ? 1 : 0, 4); give('look', W.look); A.idle.setEffectiveWeight(left);
    if (!this.first) { for (const [b, q] of this.own) b.quaternion.copy(q); B.Pelvis.position.copy(this.pel); } this.first = false; this.mix.update(dt); for (const [b, q] of this.own) q.copy(b.quaternion); this.pel.copy(B.Pelvis.position); B.Pelvis.position.multiplyScalar(this.hips);
    if (this.held) { for (const f of this.fist) f[0].quaternion.copy(f[1]); this.slide(W.act); }
    // Weight: lean into speed changes, hills and bends.
    const fast = Math.min(1, speed / 6); this.lean = k(this.lean, seated ? 0 : -W.turn * fast * .24, 7); this.pitch = k(this.pitch, seated ? 0 : clamp(this.acc * .014, -.13, .13) + fast * .03 + clamp(slope * .2, -.12, .16) * W.move, 8); this.model.rotation.set(this.pitch, 0, this.lean, 'YXZ');
    if (d < 34) {
      this.root.updateMatrixWorld(true); const side = v0.set(1, 0, 0).applyQuaternion(this.root.quaternion).clone(), calm = 1 - W.act;
      this.twist = k(this.twist, seated ? 0 : W.turn * .30 * W.move, 6); this.spin(B.Spine, UP, this.twist * .35 * calm); this.spin(B.Spine1, UP, this.twist * .35 * calm); this.spin(B.Spine2, UP, this.twist * .3 * calm);
      const want = Math.abs(look) > 2.3 ? 0 : clamp(look, -1.15, 1.15); this.turnHead = k(this.turnHead, want * calm * (1 - W.em), 5); this.spin(B.Neck, UP, this.turnHead * .35); this.spin(B.Head, UP, this.turnHead * .5); this.spin(B.Head, side, -this.pitch * .8);
      // Feet follow the ground under them.
      if (ground && !seated && d < 20) {
        const base = this.root.position.y, still = 1 - W.air, L = ['L', 'R'].map((s, i) => { const p = B[s + 'Foot'].getWorldPosition(new THREE.Vector3()); this.fy[i] = k(this.fy[i], clamp(ground(p.x, p.z) - base, -.45, .45) * still, 22); return p; }); const low = Math.min(this.fy[0], this.fy[1], 0), hi = Math.max(0, Math.min(this.fy[0], this.fy[1])); this.drop = k(this.drop, low + hi, 16);
        if (Math.abs(this.drop) > .003 || Math.abs(this.fy[0]) > .004 || Math.abs(this.fy[1]) > .004) { B.Pelvis.position.y += this.drop; this.root.updateMatrixWorld(true); L.forEach((p, i) => { p.y += this.fy[i]; this.legTo(i ? 'R' : 'L', p); }); }
      }
    }
    const near = d < 26; if (near !== this.near) { this.near = near; } if (near) { this.blink -= dt; if (this.blink < -.17) this.blink = Math.random() < .15 ? .12 : 1.8 + Math.random() * 4; const b = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / .17) * Math.PI) : 0; for (const m of this.blinks) m.morphTargetInfluences[0] = b; }
    const f = Math.floor(this.phase * 2), hit = f !== this.foot && W.move > .5 && W.act < .5 && !air; this.foot = f; return hit;
  }
}
export { HIT_AT };
