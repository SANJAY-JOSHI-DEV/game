// Fighting movements laid over the ordinary ones. The mixer keeps walking the legs; these layers take over the upper body, or all of it, bone by bone.
import * as THREE from 'three';
const LOW = new Set(['Pelvis', 'LThigh', 'LCalf', 'LFoot', 'LToe0', 'RThigh', 'RCalf', 'RFoot', 'RToe0']), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v0 = new THREE.Vector3();
/** One clip, readable at any time for the bones of one person. */
class Pose {
  constructor(clip, B) {
    this.up = []; this.low = []; this.T = clip.duration; for (const t of clip.tracks) { const [name, prop] = t.name.split('.'), b = B[name]; if (!b) continue; const it = t.createInterpolant(new Float32Array(t.getValueSize())); if (prop === 'position') { this.pos = it; this.hip = b; } else if (name === 'Pelvis') this.pel = it; else if (name === 'Spine') { this.spine = it; this.back = b; } else (LOW.has(name) ? this.low : this.up).push([b, it]); }
  }
  /** hips = hip height of this person; up and low = how much of the upper body and of hips and legs to take over (0 to 1). */
  lay(t, hips, up, low) {
    if (up < .002 && low < .002) return; const mix = (b, it, w) => { const a = it.evaluate(t); q0.set(a[0], a[1], a[2], a[3]); if (w > .998) b.quaternion.copy(q0); else b.quaternion.slerp(q0, w); };
    if (low > .002) { mix(this.hip, this.pel, low); for (const [b, i] of this.low) mix(b, i, low); const a = this.pos.evaluate(t); this.hip.position.lerp(v0.set(a[0], a[1], a[2]).multiplyScalar(hips), low); }
    // The back leaves from wherever the hips point now, so a turned stance looks the same over walking legs.
    if (up > .002) { let a = this.pel.evaluate(t); q1.set(a[0], a[1], a[2], a[3]); a = this.spine.evaluate(t); q1.multiply(q2.set(a[0], a[1], a[2], a[3])).premultiply(q2.copy(this.hip.quaternion).invert()); this.back.quaternion.slerp(q1, up); for (const [b, i] of this.up) mix(b, i, up); }
  }
}
export class Poses {
  constructor(clips, B) { this.clips = clips; this.B = B; this.got = new Map(); }
  get(n) { let p = this.got.get(n); if (p === undefined) { const c = this.clips.find(a => a.name === n); this.got.set(n, p = c ? new Pose(c, this.B) : null); } return p; }
}
/** One-time moves: at = when the clip hits (s), rate afterwards, end = where to stop, full = legs as well even while running. */
export const MOVES = {
  jab: { at: .19, rate: 1.25 }, cross: { at: .30, rate: 1.35 }, hook: { at: .40, rate: 1.4 }, kick: { at: .42, rate: 1.25, legs: true }, batA: { at: .27, rate: 1.1 }, batB: { at: .27, rate: 1.15 },
  roll: { full: true, from: .1, end: 1.12 }, gunLoad: { arms: true }, rifleLoad: { arms: true }, hitChest: { add: .75 }, hitHead: { add: .75 }, rise: { full: true },
  eat: { arms: true, food: true }, pickup: { legs: true }, bowDraw: { arms: true, rate: 1.55 }, bowShoot: { arms: true },
};
