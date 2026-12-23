// The animals: own skinned models at three detail levels, moved by code. Every foot stands still on the ground until its next step,
// legs bend to reach it, and the neck finds the grass, so the same rig walks, trots, gallops, turns, grazes and watches on any slope.
import * as THREE from 'three';
import { patch } from './shared.js';
import { SPECIES } from '../core/wild.js';
import { beasts } from '../assets.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Range, near-detail and middle-detail distances, most animals drawn at once. */
const LEVELS = { low: [65, 0, 12, 7], medium: [100, 5, 20, 12], high: [150, 9, 34, 20], ultra: [210, 14, 55, 32] };
/** Gaits: when each foot leaves the ground (LF, RF, LH, RH as parts of a stride) and the part of the stride it stands. */
const WALK = { at: [.25, .75, .0, .5], duty: .64 }, TROT = { at: [0, .5, .5, 0], duty: .42 }, GALLOP = { at: [.42, .56, .0, .13], duty: .27 }, BOUND = { at: [.46, .54, .0, .04], duty: .34 };
/** Longest way a foot may stay behind the body, in leg lengths, for each gait. */
const REACH = [1, .84, .82, .70];
/** Bend of upper, middle and lower leg when it shortens: standing and swinging. Positive turns the lower end backwards. */
const BEND = { fore: [[1, -.5, -.5], [.55, -.75, 1.25]], hind: [[-1, .9, -.5], [-1, 1.05, -.35]] };
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler();

function material(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, side: THREE.DoubleSide }); m.userData.uniforms = u;
  return patch(m, { key: 'beast', lamps: true, vertHead: 'attribute vec4 _c; attribute vec4 _d; varying vec3 vC; varying vec4 vD; varying vec3 vO,vON;', vert: 'vC=_c.rgb*_c.rgb; vD=vec4(_d.xy,_d.z*25.5,_d.w); vO=position; vON=normal;',
    head: `varying vec3 vC; varying vec4 vD; varying vec3 vO,vON; uniform vec3 uTone; uniform vec2 uFur; float coat=0.,shade=1.,hide=0.;
      // hairs: rows of tapering strands that lie along the body or down the legs, bent a little by broad noise
      float h2(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.); }
      float lay(vec2 q,float w){ float c=floor(q.y),r=h2(vec2(c,7.)),l=q.x+r*5.,e=h2(vec2(c,floor(l))),a=abs(fract(q.y)-.5)*2.,f=fract(l); return mix(.5,(.25+.75*e)*(1.-a*a*.8)*(.55+.45*f),w); }
      float strands(vec2 p,float s){ p.y+=(texture2D(uNoise,p*.55*s).r-.5)*.065/s; vec2 q=p*vec2(21.,330.)*s; float w=1.-smoothstep(.35,.95,fwidth(q.y)); vec2 z=p*vec2(10.,118.)*s+3.7; float v=1.-smoothstep(.35,.95,fwidth(z.y)); return lay(q,w)*.55+lay(z,v)*.45; }
      float hairs(float s){ vec3 b=abs(vON); b*=b; b*=b; b/=b.x+b.y+b.z; float f=step(.5,vD.y); vec3 o=vO; return b.x*strands(mix(vec2(-o.z,o.y+o.z*.35),vec2(o.y,o.z),f),s)+b.y*strands(vec2(-o.z,o.x),s)+b.z*strands(vec2(o.y,o.x),s); }`,
    map: `{ hide=step(vD.z,.5); shade=vD.w; float c=texture2D(uNoise,vec2(vO.z+vO.x*.4,vO.y+vO.x*.3)*.55*uFur.x).r*.6+texture2D(uNoise,vec2(vO.z,vO.y-vO.x*.5)*1.9*uFur.x).g*.4; coat=(hairs(uFur.x)-.42)*2.; float skin=clamp(vD.x*1.4,0.,1.); diffuseColor.rgb=vC*mix(vec3(1.),uTone,hide);
      if(hide>.5) diffuseColor.rgb*=1.+(coat*.55+(c-.5)*.42)*(1.-skin*.75)*uFur.y; if(abs(vD.z-3.)<.5) diffuseColor.rgb*=.7+.6*texture2D(uNoise,vec2(vO.y*2.,(vO.x+vO.z)*46.)).g; if(abs(vD.z-1.)<.5) diffuseColor.rgb*=.75+.5*texture2D(uNoise,vec2(vO.y*3.,(vO.x+vO.z)*22.)).b; }`,
    rough: 'float roughnessFactor=mix(.86-.12*coat,.36,vD.x*.8); if(abs(vD.z-2.)<.5) roughnessFactor=.07; if(abs(vD.z-3.)<.5) roughnessFactor=.72; roughnessFactor=clamp(roughnessFactor-uRain*.25,.06,1.);',
    normal: 'if(hide>.5){ vec3 g=vec3(dFdx(coat),dFdy(coat),0.); float k=length(fwidth(vO)); normal=normalize(normal-g*.20*(1.-vD.x)*(1.-smoothstep(.004,.016,k))); }',
    ao: `reflectedLight.indirectDiffuse*=shade*1.1; reflectedLight.directDiffuse*=.45+.55*shade; reflectedLight.indirectSpecular*=shade*shade*(hide>.5?.55:abs(vD.z-3.)<.5?.3:1.); reflectedLight.directSpecular*=smoothstep(.15,.7,shade)*(hide>.5?.7:1.);
      if(hide>.5){ float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); reflectedLight.indirectDiffuse*=1.+f*.9*(1.-vD.x); }` });
}
/** One species: rest skeleton and everything measured from it once. */
class Kind {
  constructor(k, d, rig) {
    this.k = k; this.geo = d.geo; this.J = {}; for (const b in d.J) this.J[b] = new THREE.Vector3(...d.J[b]); this.B = rig.B; this.P = rig.P; const J = this.J, i = n => rig.B.indexOf(n); this.i = Object.fromEntries(rig.B.map((b, n) => [b, n]));
    this.legs = [['fore', 'L'], ['fore', 'R'], ['hind', 'L'], ['hind', 'R']].map(([f, s]) => { const n = f === 'fore' ? ['hum', 'rad', 'can', 'hof'] : ['fem', 'tib', 'met', 'hif'], p = n.map(b => J[b + s]), toe = J[(f === 'fore' ? 'toeF' : 'toeH') + s], seg = [0, 1, 2].map(j => [p[j + 1].z - p[j].z, p[j + 1].y - p[j].y]), L = Math.hypot(p[3].z - p[0].z, p[3].y - p[0].y); return { f, s, bones: n.map(b => i(b + s)), scap: f === 'fore' ? i('scap' + s) : -1, A: p[0], D: p[3], toe, seg, L, rest: Math.atan2(p[3].z - p[0].z, p[0].y - p[3].y), max: seg.reduce((a, q) => a + Math.hypot(...q), 0) }; });
    /* the doe runs as fast as the stag on shorter legs: her feet leave the ground sooner */ this.reach = k === 'hind' ? .8 : 1; this.hip = J.femL.y; this.leg = this.legs[0].A.y; this.t0 = Math.sqrt(this.leg / 1.1); this.fz = this.legs[0].toe.z; this.hz = this.legs[2].toe.z;
    // how far the neck must turn to bring the lips to the ground
    const c = [J.neck1, J.neck2, J.neck3, J.head], face = d.geo[0].getAttribute('position'), hd = J.head; let best = -1, lip = new THREE.Vector3(); for (let v = 0; v < face.count; v++) { const z = face.getZ(v), y = face.getY(v); if (z - (y > hd.y ? 9 : 0) - (hd.y - y) * -.35 > best && z > hd.z) { const q = z + (hd.y - y) * .35; if (q > best) { best = q; lip.set(0, y, z); } } } this.lip = lip;
    this.down = [.45, .35, .25]; const at = a => { let y = J.neck1.y, z = J.neck1.z, r = 0; for (let j = 0; j < 3; j++) { r += a * this.down[j]; const dy = c[j + 1].y - c[j].y, dz = c[j + 1].z - c[j].z; y += dy * Math.cos(r) - dz * Math.sin(r); } const h = this.nose(a), dy = lip.y - hd.y, dz = lip.z - hd.z; return y + dy * Math.cos(h) - dz * Math.sin(h); }; let lo = 0, hi = 2.6; for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; if (at(m) > .02) lo = m; else hi = m; } this.graze = Math.min(hi, 2.35); this.lack = Math.max(0, at(this.graze) - .02); this.neckLen = J.neck1.distanceTo(J.head) + hd.distanceTo(lip);
  }
  /** Tilt of the head itself for a neck lowered by `a`. */
  nose(a) { return a * (this.k === 'hare' || this.k === 'fox' ? .30 : .34); }
}
class Beast {
  constructor(kind, mats) {
    const J = kind.J; this.kind = kind; this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.u = { uTone: { value: new THREE.Vector3(1, 1, 1) }, uFur: { value: new THREE.Vector2(1, 1) } }; this.mat = material(this.u);
    this.bones = kind.B.map(() => new THREE.Bone()); const inv = []; kind.B.forEach((b, i) => { const p = kind.P[i], o = this.bones[i], j = J[b]; o.position.copy(j); if (p >= 0) { o.position.sub(J[kind.B[p]]); this.bones[p].add(o); } o.rest = o.position.clone(); o.updateMatrix(); o.matrixAutoUpdate = false; /* composed at the end of update(), so one that waits its turn costs nothing */ inv.push(new THREE.Matrix4().makeTranslation(-j.x, -j.y, -j.z)); }); this.bones[0].visible = false; /* nothing hangs on a beast's bones: drawing need not walk through them */ const sk = new THREE.Skeleton(this.bones, inv); this.root.add(this.bones[0]);
    this.L = kind.geo.map((g, q) => { const m = new THREE.SkinnedMesh(g, this.mat); m.bind(sk, new THREE.Matrix4()); m.visible = false; m.frustumCulled = true; m.castShadow = true; m.receiveShadow = true; m.boundingSphere = g.boundingSphere.clone(); m.computeBoundingSphere = () => {}; m.matrixAutoUpdate = false; this.root.add(m); return m; }); this.lod = -1; this.a = null;
    this.feet = kind.legs.map(l => ({ l, p: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), up: 0, u: 0, T: .3, roll: 0, on: true }));
  }
  start(a) { this.a = a; this.fresh = true; this.ph = Math.random(); this.v = a.v; this.g = 0; this.gz = 0; this.lookY = 0; this.lookP = 0; this.yaw = 0; this.pitch = 0; this.tilt = 0; this.t = a.id * 3.7; this.tail = 0; this.tv = 0; this.ear = [0, 0]; this.et = [1, 2]; this.bob = 0; this.kk = 0; const f = a.tone; this.u.uTone.value.set(.80 + .42 * f, .82 + .36 * f, .84 + .30 * f); this.u.uFur.value.set({ horse: .8, cow: .8, stag: 1.15, hind: 1.2, fox: 2.4, hare: 3.2, boar: .85, bear: .62 }[a.k], { horse: .35, cow: .55, stag: 1, hind: .9, fox: 1.25, hare: 1.5, boar: 1.5, bear: 1.55 }[a.k]); }
  bone(n) { return this.bones[this.kind.i[n]]; }
  /** `x, y, z, dir`: where the rules put the animal now; `at(x, z)`: ground height; `eye`: point it watches or null. */
  update(dt, x, y, z, dir, at, eye) {
    const K = this.kind, a = this.a, S = SPECIES[a.k], s = a.size, h = Math.min(dt, .1);
    // fallen: the whole body rolls onto its side where it stood, legs as they were
    if (a.mode === 'dead') { const u = this.fell = this.fresh ? 1 : Math.min(1, (this.fell || 0) + h * 2.2), q = u * u, hip = K.J.pelvis.y * s; this.fresh = false; this.Y = at(x, z); Q.setFromEuler(E.set(0, dir, q * 1.5, 'YXZ')); this.root.matrix.compose(V.set(x + Math.cos(dir) * hip * q, this.Y + S.r * s * .8 * q, z - Math.sin(dir) * hip * q), Q, W.set(s, s, s)); this.root.matrixWorldNeedsUpdate = true; return; }
    this.fell = 0; const first = this.fresh; this.fresh = false; this.t += h; const T = this.t, hop = a.k === 'hare', V0 = this.v; this.v += (a.v - this.v) * Math.min(1, h * 9); const v = this.v; if (first) this.dir = dir; const w = h > 0 ? clamp(wrap(dir - this.dir) / h, -6, 6) : 0; this.dir = dir; this.yaw += ((first ? 0 : w) - this.yaw) * Math.min(1, h * 7);
    // gait: chosen by speed, with a little hysteresis so it does not flicker
    const lim = [S.walk * 1.55, S.trot * 1.5]; let G = this.g; if (hop) G = 3; else if (G === 0) { if (v > lim[0]) G = 1; } else if (G === 1) { if (v < lim[0] * .85) G = 0; else if (v > lim[1]) G = 2; } else if (v < lim[1] * .88) G = 1; else G = 2; this.g = G; const g = [WALK, TROT, GALLOP, BOUND][G], go = v > .12;
    const stride = K.t0 * s * (G === 0 ? clamp(1.5 - .35 * v / S.walk, .85, 1.5) : G === 1 ? clamp(.86 - .14 * v / S.trot, .56, .86) : G === 2 ? .52 : clamp(.62 - .02 * v, .36, .62)); if (go) this.ph = (this.ph + h / stride) % 1; const run = this.kk += ((G >= 2 && go ? clamp(v / S.run * 1.3, .35, 1) : 0) - this.kk) * Math.min(1, h * 6);
    // body: over its feet, tilted with the ground, rocking with the stride
    const c = Math.cos(dir), n = Math.sin(dir), px = (lx, lz) => [x + c * lx + n * lz, z - n * lx + c * lz], [fx, fz] = px(0, K.fz * s), [bx, bz] = px(0, K.hz * s), gf = at(fx, fz), gb = at(bx, bz), slope = Math.atan2(gf - gb, (K.fz - K.hz) * s); this.pitch += (clamp(slope, -.5, .5) - this.pitch) * (first ? 1 : Math.min(1, h * 9)); this.tilt += (clamp(-this.yaw * v * .012, -.16, .16) - this.tilt) * Math.min(1, h * 5); const mid = (gf * -K.hz + gb * K.fz) / (K.fz - K.hz);
    const P = this.ph * 6.283, lift = !go ? 0 : G === 0 ? Math.cos(P * 2 + .8) * .010 : G === 1 ? Math.cos(P * 2 + 2.4) * .026 : (hop ? .22 : .05) * run * Math.sin(P + (hop ? 2.4 : 2.9)), rock = G >= 2 ? run * (hop ? .22 : .10) * Math.sin(P + (hop ? .9 : 1.3)) : go && G === 0 ? Math.sin(P * 2) * .012 : 0; this.bob += (lift * K.leg * s - this.bob) * Math.min(1, h * 24); this.gz += (((a.mode === 'graze' && v < .15 ? 1 : 0)) - this.gz) * Math.min(1, h * (this.gz > .5 && a.mode === 'graze' ? 1.6 : a.mode === 'look' || a.mode === 'flee' ? 5 : 1.9)); const gr = this.gz * this.gz * (3 - 2 * this.gz);
    const Y = this.Y = first ? mid : lerp(this.Y, mid, Math.min(1, h * 14)), low = K.lack * gr * .55 * s + (hop && !go ? .03 * s : 0) + run * (hop ? .16 : .065) * K.leg * s; Q.setFromEuler(E.set(-this.pitch, dir, this.tilt, 'YXZ')); this.root.matrix.compose(V.set(x, Y + this.bob - low, z), Q, W.set(s, s, s)); this.root.matrixWorldNeedsUpdate = true;
    const pel = this.bone('pelvis'), loin = this.bone('loin'), chest = this.bone('chest'), fl = G >= 2 ? run * Math.sin(P + (hop ? 2.7 : 3.1)) * (hop ? .42 : .13) : 0, bend = clamp(this.yaw * .16, -.22, .22), breath = Math.sin(T * (1.4 + v * .3)) * .004;
    pel.rotation.set(rock + fl * .6, -bend * .4, go && G === 0 ? Math.sin(P) * .018 : 0); loin.rotation.set(-fl * .7, bend * .5, 0); chest.rotation.set(-fl * .5 - K.lack * gr * .12, bend * .6, go && G === 0 ? Math.sin(P + 1.3) * .015 : 0); chest.scale.set(1 + breath, 1 + breath, 1); for (const b of [pel, loin, chest]) b.updateMatrix(); const C = this.C ||= new THREE.Matrix4(), PM = this.PM ||= new THREE.Matrix4(); PM.copy(pel.matrix); C.copy(PM).multiply(loin.matrix).multiply(chest.matrix);
    /* a leg only reaches so far: the faster, the shorter it stands */ const duty = go ? Math.min(g.duty, REACH[G] * K.reach * K.leg * s / (v * stride)) : g.duty; this.steps(h, x, z, dir, at, g, duty, go, stride, v, first, px, s); const inv = M.copy(this.root.matrix).invert(); for (const f of this.feet) this.leg(f, inv, f.l.f === 'fore' ? C : PM, f.l.f === 'fore' ? K.J.chest : K.J.pelvis, s);
    this.head(h, T, gr, eye, x, z, dir, v, G, P, run, go, at, s); this.trim(h, T, v, gr, run, go); for (const b of this.bones) b.updateMatrix();
  }
  /** Feet: planted ones stay where they are; the others travel to where the body will be when they land. */
  steps(h, x, z, dir, at, g, duty, go, stride, v, first, px, s) {
    const K = this.kind, swing = go ? (1 - duty) * stride : .34 * K.t0 * s, hold = go ? duty * stride : 0, wv = this.yaw; let busy = 0; for (const f of this.feet) if (!f.on) busy++;
    this.feet.forEach((f, i) => {
      const l = f.l, aim = t => { const d = dir + wv * t * .8, c = Math.cos(d), n = Math.sin(d), m = dir + wv * t * .4, X = x + Math.sin(m) * v * t, Z = z + Math.cos(m) * v * t, q = l.toe.x * (this.kk > .2 ? .8 : 1) * s, r = l.toe.z * s; return [X + c * q + n * r, Z - n * q + c * r]; };
      if (first) { const [a, b] = aim(0); f.p.set(a, at(a, b), b); f.on = true; f.u = 1; }
      if (f.on) {
        const [a, b] = aim(0), e = Math.hypot(f.p.x - a, f.p.z - b), q = (this.ph - g.at[i] + 1) % 1; let up = false; if (go) up = q < (1 - duty) * .75 && e > .02; else up = e > .085 * K.leg * s && busy === 0; if (e > (go ? Math.max(.42 * K.leg, v * hold * .62) : .5 * K.leg) * s) up = up || busy < 3; if (go && f.far && e > .1 * K.leg && ((f.p.x - a) * Math.sin(dir) + (f.p.z - b) * Math.cos(dir)) < 0) up = true; /* out of reach behind the body: leave the ground now */ if (e > 2.5) { f.p.set(a, at(a, b), b); up = false; }
        if (up) { f.on = false; f.u = go ? clamp(q / (1 - duty), 0, .6) * .5 : 0; f.from.copy(f.p); f.T = swing; f.high = (go ? .10 + .06 * this.kk + (this.g === 1 ? .06 : 0) : .055) * K.leg * s; busy++; }
      }
      if (!f.on) {
        f.u = Math.min(1, f.u + h / Math.max(.06, f.T)); const [a, b] = aim((1 - f.u) * f.T + hold * .5), u = f.u, k = u * u * (3 - 2 * u), o = go ? 1 : .8; f.p.x = lerp(f.from.x, a, k * o + (1 - o) * k); f.p.z = lerp(f.from.z, b, k); const G0 = at(f.p.x, f.p.z); f.p.y = Math.max(lerp(f.from.y, G0, sm(0, .6, u)), G0) + Math.sin(Math.PI * Math.pow(u, .8)) * f.high; if (u >= 1) { f.on = true; f.p.y = at(f.p.x, f.p.z); }
      }
      const sw = f.on ? 0 : Math.sin(Math.PI * f.u); f.up += (sw - f.up) * Math.min(1, h * 30);
    });
  }
  /** Bends one leg so that the hoof stands on its point: a bend that grows evenly in all joints, then the whole leg is aimed. */
  leg(f, inv, parent, pj, s) {
    const l = f.l, up = f.up; V.copy(f.p).applyMatrix4(inv); V.applyMatrix4(IN.copy(parent).invert()).add(pj); // the foot in the rest pose of chest or pelvis
    const back = Math.atan2(l.A.z - (V.z - (l.toe.z - l.D.z)), Math.max(.05, l.A.y - V.y)) + l.rest, psi = f.on ? sm(.18, .62, back) * .75 : lerp(sm(0, .5, 1 - f.u) * 1.15, -.10, sm(.55, .95, f.u)) * (.4 + .6 * up); f.roll += (psi - f.roll) * .6; const r = f.roll, dz = l.D.z - l.toe.z, dy = l.D.y - l.toe.y, cr = Math.cos(r), sr = Math.sin(r);
    let tx = V.x, ty = V.y + (l.toe.y ? 0 : 0) + dy * cr - dz * sr, tz = V.z + dy * sr + dz * cr; let A = l.A, ax = A.z, ay = A.y; const sb = l.scap >= 0 ? this.bones[l.scap] : null; let sa = 0; if (sb) { sa = clamp(back * .28, -.22, .22); const j = this.kind.J['scap' + l.s], ey = A.y - j.y, ez = A.z - j.z; ay = j.y + ey * Math.cos(sa) - ez * Math.sin(sa); ax = j.z + ey * Math.sin(sa) + ez * Math.cos(sa); sb.rotation.set(sa, 0, 0); }
    const side = Math.atan2(tx - l.D.x, Math.max(.05, ay - ty)); ty = ay - Math.hypot(tx - l.D.x, ay - ty); f.far = Math.hypot(tz - ax, ty - ay) > l.max * 1.0; const D = clamp(Math.hypot(tz - ax, ty - ay), l.L * .35, l.max * .995), B = BEND[l.f], b0 = lerp(B[0][0], B[1][0], up), b1 = lerp(B[0][1], B[1][1], up), b2 = lerp(B[0][2], B[1][2], up), q = l.seg; let lo = -.55, hi = 1.9, ez = 0, ey = 0;
    const reach = t => { ez = 0; ey = 0; for (let i = 0; i < 3; i++) { const k = t * (i === 0 ? b0 : i === 1 ? b1 : b2), c = Math.cos(k), n = Math.sin(k); ez += q[i][1] * n + q[i][0] * c; ey += q[i][1] * c - q[i][0] * n; } return Math.hypot(ez, ey); };
    for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (reach(m) > D) lo = m; else hi = m; } const t = (lo + hi) / 2; reach(t); const turn = Math.atan2(ty - ay, tz - ax) - Math.atan2(ey, ez), a0 = t * b0 - turn, a1 = t * b1 - turn, a2 = t * b2 - turn, [b, d, e, o] = l.bones;
    this.bones[b].rotation.set(wrap(a0 - sa), 0, side, 'ZYX'); this.bones[d].rotation.x = wrap(a1 - a0); this.bones[e].rotation.x = wrap(a2 - a1); this.bones[o].rotation.x = wrap(r - a2);
  }
  head(h, T, gr, eye, x, z, dir, v, G, P, run, go, at, s) {
    const K = this.kind, a = this.a; let ly = 0, lp = 0; if (eye) { const e = Math.atan2(eye.x - x, eye.z - z), d = Math.hypot(eye.x - x, eye.z - z); ly = clamp(wrap(e - dir), -1.5, 1.5); lp = clamp((K.J.head.y * s + this.Y - eye.y) / Math.max(1, d), -.35, .4) - .10; } else if (a.mode === 'idle') { ly = Math.sin(T * .31 + a.id) * .55 * sm(.1, .5, Math.sin(T * .17 + a.id * 2)); lp = .12; } ly += clamp(this.yaw * .35, -.5, .5); const q = Math.min(1, h * (eye ? 5 : 2.4)); this.lookY += (ly * (1 - gr) - this.lookY) * q; this.lookP += (lp - this.lookP) * q;
    let need = K.graze; if (gr > .02) { const hd = K.J.neck1.z + K.neckLen * .30, gy = at(x + Math.sin(dir) * hd * s, z + Math.cos(dir) * hd * s), rel = (gy - this.Y) / s - Math.sin(this.pitch) * hd; need = clamp(K.graze - rel / K.neckLen * 1.1, K.graze * .6, K.graze + .35); }
    const crop = gr * Math.sin(T * 2.1 + a.id) * .035 + gr * Math.sin(T * .43 + a.id) * .05, nod = go ? (G === 0 ? Math.sin(P * 2 + .5) * .045 : G === 1 ? Math.sin(P * 2) * .012 : -Math.sin(P + 2.2) * .13 * run) : Math.sin(T * .9 + a.id) * .008, low = need * gr + (1 - gr) * (nod + run * { horse: .36, cow: .25, stag: .10, hind: .12, fox: .25, hare: .45, boar: .30, bear: .28 }[a.k] + this.lookP * .4 + (a.mode === 'look' ? -.10 : a.mode === 'warn' ? .30 + .10 * Math.sin(T * 1.7) : 0) + (a.mode === 'walk' ? .10 : 0)) + crop, Y = this.lookY, sway = gr * Math.sin(T * .37 + a.id * 1.7) * .22;
    for (let i = 0; i < 3; i++) this.bone('neck' + (i + 1)).rotation.set(low * K.down[i], (Y * [.16, .22, .26][i] + sway * .3) * 1, 0, 'YXZ'); const total = low * 1.05, hx = gr * K.nose(need) + (1 - gr) * (low * .45 + this.lookP * .6 + run * -(a.k === 'horse' ? .42 : .22)); this.bone('head').rotation.set(hx - total + (1 - gr) * total * .55, Y * .36, Y * -.10, 'YXZ'); this.bone('jaw').rotation.x = gr * Math.max(0, Math.sin(T * 7.5)) * .10 + (run > .7 ? .05 : 0) + (a.mode === 'warn' ? .16 + .10 * Math.sin(T * 3.1) : a.mode === 'charge' ? .14 : 0) + (a.mode === 'idle' ? Math.max(0, Math.sin(T * 5)) * .05 : 0);
  }
  /** Ears that flick and turn, a tail that hangs, swishes and streams behind. */
  trim(h, T, v, gr, run, go) {
    const k = this.a.k, alert = this.a.mode === 'look' || this.a.mode === 'warn'; for (const [i, s] of [[0, 'L'], [1, 'R']]) { if ((this.et[i] -= h) < 0) { this.et[i] = 1.2 + Math.random() * 5; this.ear[i] = 1; } this.ear[i] *= Math.exp(-h * 9); const f = i ? -1 : 1, e = this.bone('ear' + s).rotation, tw = Math.sin(this.ear[i] * 14) * this.ear[i] * .35, bk = run * { horse: .7, cow: .1, stag: .5, hind: .5, fox: .6, hare: .75, boar: .5, bear: .4 }[k]; this.eb = lerp(this.eb || 0, alert ? 1 : 0, Math.min(1, h * 4)); e.set(-bk + tw * .5 + (k === 'hare' && !alert ? -.25 * (1 - this.eb) : 0), f * (.45 * (1 - this.eb) * (k === 'cow' ? .3 : 1) + tw), 0); }
    const sw = k === 'horse' || k === 'cow' ? Math.pow(Math.max(0, Math.sin(T * .7 + this.a.id)), 6) * Math.sin(T * 6.5) * .5 : k === 'fox' ? Math.sin(T * 1.3) * .10 : Math.pow(Math.max(0, Math.sin(T * .9 + this.a.id)), 10) * Math.sin(T * 18) * .5, tx = k === 'fox' ? -.06 + run * .22 + clamp(v * .1, 0, .16) : k === 'hare' ? -run * .3 : k === 'cow' ? run * .7 : k === 'bear' ? 0 : k === 'boar' ? -run * 1.1 : (k === 'horse' ? run * .75 + clamp(v * .05, 0, .2) : run * 1.5), acc = (sw - this.yaw * .10 - this.tail) * 60 - this.tv * 9; this.tv += acc * h; this.tail = clamp(this.tail + this.tv * h, -.8, .8); this.tx = lerp(this.tx || 0, tx, Math.min(1, h * 5)); const wag = go && k === 'horse' ? Math.sin(this.ph * 12.57) * .05 : 0;
    this.bone('tail1').rotation.set(this.tx + wag, 0, k === 'fox' ? 0 : this.tail * .5); this.bone('tail2').rotation.set(this.tx * (k === 'fox' ? .35 : -.25) + wag, k === 'fox' ? this.tail * .7 : 0, k === 'fox' ? 0 : this.tail * .6); this.bone('tail3').rotation.set(this.tx * (k === 'fox' ? .2 : -.3), k === 'fox' ? this.tail * .8 : 0, k === 'fox' ? 0 : this.tail * .5);
  }
}
const IN = new THREE.Matrix4();
export class Animals {
  constructor(scene, sim) { this.scene = scene; this.sim = sim; this.level = 'medium'; this.map = new Map(); this.spare = {}; this.kinds = null; this.list = []; this.t = 0; const get = () => beasts('animals/animals.bin').then(g => { this.kinds = {}; for (const k in g) if (k !== 'rig') this.kinds[k] = new Kind(k, g[k], g.rig); }); this.ready = get().catch(() => { setTimeout(() => { this.ready = get().catch(() => {}); }, 4000); }); }
  /** One of every kind in advance, so that nothing has to be built when the first one walks into view. */
  stock() { return Object.keys(this.kinds || {}).map(k => { const l = this.spare[k] ||= []; if (!l.length) l.push(new Beast(this.kinds[k])); return l[0].root; }); }
  take(a) { const l = this.spare[a.k] ||= [], b = l.pop() || new Beast(this.kinds[a.k]); b.start(a); this.scene.add(b.root); this.map.set(a.id, b); return b; }
  drop(id) { const b = this.map.get(id); if (!b) return; this.map.delete(id); this.scene.remove(b.root); (this.spare[b.a.k] ||= []).push(b); }
  /** Draws the nearest animals. `step(x, y, z, k, v)` is called when a heavy hoof lands close by. */
  update(dt, k, cam, step) {
    const W = this.sim.wild; if (!this.kinds || !W) return; const L = LEVELS[this.level] || LEVELS.medium; if ((this.t -= dt) <= 0) { this.t = .3; this.list = W.near(cam.x, cam.z, L[0]).filter(c => !W.remote || c.seen).map(c => [Math.hypot(c.x - cam.x, c.z - cam.z) * (this.map.has(c.id) ? .94 : 1), c]).filter(q => q[0] < L[0] * (SPECIES[q[1].k].big ? 1 : .55)).sort((a, b) => a[0] - b[0]).slice(0, L[3]).map(q => q[1]); const keep = new Set(this.list.map(c => c.id)); for (const id of [...this.map.keys()]) if (!keep.has(id)) this.drop(id); }
    this.n = (this.n || 0) + 1; const at = (x, z) => this.sim.floorAt(x, z, (this.y0 ?? 1e9) + .9); for (const a of this.list) {
      const b = this.map.get(a.id) || this.take(a), x = lerp(a.px, a.x, k), z = lerp(a.pz, a.z, k), dir = a.pdir + wrap(a.dir - a.pdir) * k, d = Math.hypot(x - cam.x, z - cam.z), z0 = SPECIES[a.k].big ? 1 : .5, lod = d < L[1] * z0 + (b.lod === 0 ? 1 : 0) ? 0 : d < L[2] * z0 + (b.lod === 1 ? 2 : 0) ? 1 : 2; if (lod !== b.lod) { b.lod = lod; b.L.forEach((m, i) => { m.visible = i === lod; }); }
      b.skip = (b.skip || 0) + dt; if (d > 45 && (this.n + a.id) % (d > 90 ? 3 : 2) && !b.fresh) continue; const e = a.look && (a.mode === 'look' || a.mode === 'warn') ? this.sim.get(a.look) : null, was = b.feet.map(f => f.on); this.y0 = lerp(a.py, a.y, k); b.update(b.skip, x, this.y0, z, dir, at, e && { x: e.x, y: e.y + 1.5, z: e.z }); b.skip = 0; b.L[lod].castShadow = d < 45; if (step && d < 26 && SPECIES[a.k].big && a.v > .3) b.feet.forEach((f, i) => { if (f.on && !was[i]) step(f.p.x, f.p.y, f.p.z, a.k, a.v, d); });
    }
  }
  at(id) { return this.map.get(id); }
}
