// The off-road cars: one own model at three detail levels, drawn as core/car.js moves them (body, springs, wheels).
import * as THREE from 'three';
import { surf } from './water.js';
import { U, patch } from './shared.js';
import { CAR, TYPES, stance, typeOf, lockAt } from '../core/car.js';
import { binary, tiles } from '../assets.js';
const lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Paint colours (linear): olive, sand, slate blue, brick, white, graphite. */
export const PAINT = [[.115, .135, .070], [.47, .33, .175], [.075, .135, .205], [.30, .050, .028], [.66, .65, .60], [.045, .048, .054]];
/** What differs between the closed car and the open pickup. seat: the driver's root, right-hand side; wheel: hub of the steering wheel, rim: its radius; hip: middle of the driver's hips, floor: height of the soles, feet: how far forward the ankles are. */
const BODY = [{ seat: new THREE.Vector3(-.36, .33, -.17), wheel: [-.36, 1.13, .235], rim: .19, hip: [-.36, .955, -.17], floor: .63, feet: .50, spring: .52 }, { seat: new THREE.Vector3(-.36, .28, -.21), wheel: [-.36, 1.09, .19], rim: .182, hip: [-.36, .895, -.225], floor: .57, feet: .44, spring: .58 }], M = new THREE.Matrix4(), V = new THREE.Vector3();
const LEVELS = { low: [0, 26, 90], medium: [0, 34, 130], high: [16, 60, 190], ultra: [32, 95, 260] };

/** `T`: the pickup, whose colours come from a sheet of tiles (assets/vehicles/dhool.webp). */
function material(u, T) {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); m.userData.uniforms = u;
  return patch(m, { key: T ? 'dhool' : 'car', lamps: true, vertHead: (T ? 'attribute vec2 _t; varying vec3 vT;' : '') + 'attribute vec4 _c; attribute vec4 _d; attribute float _r; varying float vR; varying vec3 vC; varying vec4 vD; varying vec3 vO,vON;', vert: 'vR=_r; vC=_c.rgb*_c.rgb; vD=vec4(_d.xy,_d.z*25.5,_d.w); vO=position; vON=normal;' + (T ? 'vT=vec3(_t/1024.,floor(_c.a*255.+.5));' : ''),
    head: (T ? 'uniform mediump sampler2DArray uSheet; varying vec3 vT;' : '') + `varying vec3 vC; varying vec4 vD; varying vec3 vO,vON; uniform vec3 uTint; uniform vec4 uLit; uniform vec2 uWear; varying float vR; float dirt=0.,grain=0.,shade=1.; bool is(float k){ return abs(vD.z-k)<.5; }
      vec4 tri(float s){ vec3 b=abs(vON); b/=b.x+b.y+b.z; return texture2D(uNoise,vO.zy*s)*b.x+texture2D(uNoise,vO.xz*s)*b.y+texture2D(uNoise,vO.xy*s)*b.z; }`,
    map: `{ vec2 wear=vR>.5?vec2(-.75,0.):uWear; /* wheels wear their own dirt */ diffuseColor.rgb=vC; shade=vD.w; vec4 a=tri(.55),b=tri(3.7); grain=b.g*.6+b.b*.4; ${T ? 'vec3 st=texture(uSheet,vec3(vT.xy,floor(vT.z+.5))).rgb; float lum=dot(st,vec3(.3,.6,.1)); st*=st; diffuseColor.rgb*=st*1.15; grain=clamp(mix(grain,lum,.6),0.,1.);' : ''} if(is(1.)) diffuseColor.rgb*=uTint;
      // Mud sprays up from the wheels, dust settles on level surfaces and in corners.
      float low=smoothstep(wear.y+.62,wear.y-.05,vO.y+(a.r-.5)*.55), arch=0.; for(int i=0;i<2;i++){ vec2 q=vO.zy-vec2(i==0?${T ? '1.42:-1.36,.43' : '1.33:-1.27,.41'}); arch=max(arch,smoothstep(.86,.52,length(q)+(b.r-.5)*.22)*step(.6,abs(vO.x))); }
      if(wear.x<0.){ low=.55; arch=0.; } float spots=smoothstep(.50,.64,a.g*.55+b.r*.45+max(low,arch)*.20); dirt=clamp(max(low*.75,arch*.8)*(.35+.65*spots),0.,1.)*abs(wear.x); dirt=max(dirt,.24*smoothstep(.5,1.,vON.y)*smoothstep(.36,.62,a.b)*abs(wear.x)); dirt=max(dirt,(1.-smoothstep(.25,.75,shade))*.35*abs(wear.x)); if(is(3.)||is(9.)) dirt*=.25; if(is(5.)) dirt*=.3;
      if(is(5.)) diffuseColor.rgb*=.72+.5*grain; if(is(7.)||is(6.)) diffuseColor.rgb*=.75+.5*grain; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.105,.066)*(.7+.6*grain),dirt); }`,
    rough: 'float roughnessFactor=vD.x; if(is(1.)) roughnessFactor=.24+.10*grain; if(is(7.)) roughnessFactor+=.25*(grain-.5); roughnessFactor=clamp(mix(roughnessFactor,.94,dirt)-uRain*.22*(1.-roughnessFactor*.5),.06,1.);',
    metal: 'float metalnessFactor=vD.y*(1.-dirt);',
    normal: 'if(is(7.)||is(6.)||is(5.)){ vec3 g=vec3(dFdx(grain),dFdy(grain),0.); normal=normalize(normal-g*.16); }',
    emissive: 'if(is(2.)) totalEmissiveRadiance+=vec3(1.,.035,.02)*uLit.y; if(is(3.)) totalEmissiveRadiance+=vec3(1.,.93,.78)*uLit.x; if(is(9.)) totalEmissiveRadiance+=vec3(.25,.55,.7)*uLit.z;',
    ao: 'reflectedLight.indirectDiffuse*=shade*1.25; reflectedLight.indirectSpecular*=mix(.25,1.,smoothstep(.2,.8,shade)); reflectedLight.directDiffuse*=.55+.45*shade; reflectedLight.directSpecular*=smoothstep(.1,.6,shade);' });
}
/** Everything opaque of a car at one detail level as one mesh: each part is moved by its own "bone" (the object that
 *  moved it before), so a car is one draw for the picture and one for its shadow. Whatever casts a shadow comes first.
 *  Takes any list of parts, so another car model needs nothing here. */
function merge(parts) {
  const at = ['position', 'normal', '_c', '_d', ...(parts[0].g.attributes._t ? ['_t'] : [])], G = new THREE.BufferGeometry(); let V = 0, I = 0, cast = 0; for (const p of parts) { V += p.g.attributes.position.count; I += p.g.index.count; if (p.cast) cast += p.g.index.count; }
  for (const n of at) { const f = parts[0].g.attributes[n], a = new f.array.constructor(V * f.itemSize); let o = 0; for (const p of parts) { a.set(p.g.attributes[n].array, o); o += p.g.attributes[n].array.length; } G.setAttribute(n, new THREE.BufferAttribute(a, f.itemSize, f.normalized)); }
  const bone = new Uint8Array(V * 4), weight = new Uint8Array(V * 4), roll = new Uint8Array(V), index = new (V > 65535 ? Uint32Array : Uint16Array)(I); let v = 0, i = 0;
  for (const p of parts) { const n = p.g.attributes.position.count; for (let k = v; k < v + n; k++) { bone[k * 4] = p.bone; weight[k * 4] = 255; roll[k] = p.roll ? 1 : 0; } for (const x of p.g.index.array) index[i++] = x + v; v += n; }
  G.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true)); G.setAttribute('_r', new THREE.BufferAttribute(roll, 1)); G.setIndex(new THREE.BufferAttribute(index, 1)); G.userData.cast = cast; return G;
}
function shadowStart() { this.geometry.setDrawRange(0, this.geometry.userData.cast); }
function shadowEnd() { this.geometry.setDrawRange(0, Infinity); }
export class Cars {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.map = new Map(); this.geo = null; this.open = null; this.sheet = { value: null }; this.merged = []; this.level = 'medium';
    this.glass = patch(new THREE.MeshStandardMaterial({ color: 0x0b1112, roughness: .04, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { key: 'carglass', ao: '{ float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); diffuseColor.a=.30+.62*f; reflectedLight.indirectSpecular*=1.6; }' });
    this.ready = binary('vehicles/offroad.bin').then(g => { this.geo = g; this.late(); }).catch(() => { setTimeout(() => { this.ready = binary('vehicles/offroad.bin').then(g => { this.geo = g; }).catch(() => {}); }, 4000); });
  }
  /** The open pickup arrives after the closed car; until then its place stays empty. */
  late() { return this.geo2 ||= Promise.all([binary('vehicles/dhool.bin'), tiles('vehicles/dhool.webp')]).then(([g, t]) => { this.sheet.value = t; this.open = g; }).catch(() => { setTimeout(() => { this.geo2 = null; }, 4000); }); }
  make(c) {
    const K = typeOf(c), T = K === TYPES[1], B = BODY[T ? 1 : 0], g = T ? this.open : this.geo, u = { uSheet: this.sheet,  uTint: { value: new THREE.Vector3(...PAINT[c.tint % PAINT.length]) }, uLit: { value: new THREE.Vector4() } }, body = material({ ...u, uWear: { value: new THREE.Vector2(.9, .62) } }, T);
    const o = { K, B, root: new THREE.Group(), u, body, hull: [], wheels: [], axles: [], lod: -1, y: 0, p: 0, r: 0, spin: [0, 0, 0, 0], steer: 0, turn1: 0, acc: 0, lat: 0, bob: 0, vb: 0, vy0: 0, v0: 0, brake: 0, fresh: true, comp: [0, 0, 0, 0], puff: 0, dirty: true }; o.root.rotation.order = 'YXZ';
    // the places where parts sit; they are moved by ride() and carry the merged mesh with them
    const node = (parent, x = 0, y = 0, z = 0) => { const n = new THREE.Object3D(); n.position.set(x, y, z); parent.add(n); return n; };
    const hold = node(o.root, ...B.wheel); hold.rotation.x = -.42; const wheel = node(hold); wheel.rotation.order = 'ZYX'; o.turn = [wheel];
    const rolls = [], springs = [];
    K.hubs.forEach(([x, z], i) => { const hub = node(o.root, x, K.tyre, z), spin = node(hub), w = node(spin), s = node(o.root, x * B.spring); if (x < 0) w.rotation.y = Math.PI; rolls.push(w); springs.push(s); o.wheels.push({ hub, spin, sp: [s], x, z }); });
    for (const z of [K.hubs[0][1], K.hubs[2][1]]) o.axles.push({ h: node(o.root, 0, K.tyre, z) });
    const bones = [o.root, ...rolls, wheel, ...springs, ...o.axles.map(a => a.h)], skeleton = o.skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), update = skeleton.update.bind(skeleton); skeleton.update = () => { if (o.dirty) { o.dirty = false; update(); } };
    for (let q = 0; q < 3; q++) {
      const G = this.merged[q + (T ? 3 : 0)] ||= merge([['body' + q, 0, true], ...[1, 2, 3, 4].map(b => ['wheel' + q, b, q > 0, true]), ['steer' + q, 5, false], ...(q < 2 ? [6, 7, 8, 9].map(b => ['spring' + q, b]) : []), ...(q < 2 ? [10, 11].map(b => ['axle' + q, b]) : [])].filter(([n]) => g[n]).map(([n, bone, cast, roll]) => ({ g: g[n], bone, cast, roll })));
      const m = new THREE.SkinnedMesh(G, body), h = new THREE.Group(), glass = g['body_glass' + q]; m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.onBeforeShadow = shadowStart; m.onAfterShadow = shadowEnd; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), CAR.len / 2 + .8); m.computeBoundingSphere = () => {}; h.add(m);
      if (glass) { const b = new THREE.Mesh(glass, this.glass); b.renderOrder = 3; h.add(b); } h.visible = false; o.root.add(h); o.hull.push(h);
    }
    /* only what ride() moves is composed again: a parked car costs nothing */ o.root.traverse(n => { n.updateMatrix(); n.matrixAutoUpdate = false; });
    this.scene.add(o.root); this.map.set(c.id, o); return o;
  }
  drop(id) { const o = this.map.get(id); if (!o) return; this.scene.remove(o.root); o.body.dispose(); o.skeleton.dispose(); this.map.delete(id); }
  /** Moves every car near the camera. Returns nothing; `dust(x, y, z, k)` is called where tyres throw up dirt. */
  update(dt, k, cam, night, dust) {
    if (!this.geo) return; const L = LEVELS[this.level] || LEVELS.medium, h = Math.min(dt, .05); for (const id of this.map.keys()) if (!this.sim.cars.has(id)) this.drop(id);
    for (const c of this.sim.cars.values()) {
      const x = lerp(c.px, c.x, k), z = lerp(c.pz, c.z, k), y = lerp(c.py, c.y, k), dir = c.pdir + wrap(c.dir - c.pdir) * k, d = Math.hypot(x - cam.x, z - cam.z, y - cam.y); if (d > L[2] + 60 || d > 420) { if (d > 460) this.drop(c.id); else if (this.map.has(c.id)) this.map.get(c.id).root.visible = false; continue; }
      if (typeOf(c) === TYPES[1] && !this.open) { this.late(); continue; } if (this.map.has(c.id) && this.map.get(c.id).K !== typeOf(c)) this.drop(c.id); const o = this.map.get(c.id) || this.make(c); if (!o.root.visible) o.fresh = true; o.root.visible = true; const lod = d < L[0] + (o.lod === 0 ? 1.5 : 0) ? 0 : d < L[1] + (o.lod === 1 ? 3 : 0) ? 1 : 2;
      if (lod !== o.lod) { o.lod = lod; o.hull.forEach((m, i) => { m.visible = i === lod; }); }
      const on = c.driver, live = on || c.sink && c.sink < 1 || Math.abs(c.v) + Math.abs(c.s) > .02 || c.air || c.right || c.py !== c.y || c.proll !== c.roll || o.fresh || o.moving > 0; if (live) this.ride(o, c, h, x, y, z, dir, k); /* parked: nothing changes */ o.moving = on || c.air || c.right || Math.abs(c.v) > .02 || c.py !== c.y || c.proll !== c.roll ? 2 : (o.moving || 0) - h;
      const near = d < 60, br = c.brake && on ? 1 : 0; o.u.uLit.value.set(on ? .35 + night * 5 : 0, on ? br * 2.6 + night * .45 : 0, on ? .2 + night * .5 : 0, 0);
      if (near && dust && !c.air) { const slip = Math.max(c.slip, c.brake ? Math.abs(c.v) * .25 : 0), v = Math.abs(c.v) + c.slip; if (v > 3) { o.puff -= h * (v * .5 + slip * 3); while (o.puff < 0) { o.puff += 1; const w = o.wheels[2 + (Math.random() * 2 | 0)]; w.hub.getWorldPosition(V); dust(V.x, V.y - o.K.tyre + .05, V.z, clamp(v / 16 + slip / 6, .15, 1), dir, c.v); } } }
    }
  }
  /** The picture of what the rules worked out: body, springs, axles and wheels, between the last step and this one (k). */
  ride(o, c, h, x, y, z, dir, k) {
    o.dirty = true; const K = o.K, R = K.tyre, first = o.fresh; o.fresh = false; if (c.pitch === undefined) { const q = stance(this.sim, x, z, dir, y + .2, K); c.pitch = c.ppitch = q.pitch; c.roll = c.proll = q.roll; }
    o.p = lerp(c.ppitch, c.pitch, k); o.r = c.proll + wrap(c.roll - c.proll) * k; if (c.sink && c.sink < .6) { const w = surf(x, z); y += w * 1.5; o.p += w; } o.y = y; 
    // the picture of the steering is larger than the angle the tyres need: 32 degrees when slow, still 12 when fast, and the steering wheel turns up to one and a half times
    const full = clamp(c.steer / lockAt(K, c.v), -1, 1); o.turn1 = first ? full : o.turn1 + (full - o.turn1) * Math.min(1, h * 9); o.steer = o.turn1 * (.215 + .345 / (1 + (c.v / 9) ** 2));
    // what the driver feels: push from the engine and the brakes, the bend, bumps
    if (h > 0) { const e = Math.min(1, h * 6), q = 1 / h, up = (c.vy - o.vy0) * q; o.acc += (clamp((c.v - o.v0) * q, -14, 12) - o.acc) * e; o.lat += (clamp((c.wy || c.v * Math.tan(c.steer) / K.base) * c.v, -10, 10) - o.lat) * e; o.vb += (-o.bob * 190 - o.vb * 15 - clamp(up, -30, 30) * .22) * h; o.bob = clamp(o.bob + o.vb * h, -.035, .035); o.v0 = c.v; o.vy0 = c.vy; o.brake += ((c.brake ? 1 : 0) - o.brake) * Math.min(1, h * 10); }
    o.root.position.set(x, y, z); o.root.rotation.set(-o.p, dir, o.r); o.root.updateMatrix(); const yaw = c.v * Math.tan(c.steer) / K.base;
    o.wheels.forEach((w, i) => {
      o.comp[i] = R + clamp(lerp(c.pcomp[i], c.comp[i], k), -.13, .17); w.hub.position.y = o.comp[i]; w.hub.rotation.y = i < 2 ? o.steer : 0; const v = c.v + (i % 2 ? 1 : -1) * yaw * .76 + (c.spin || 0) * (c.v < 0 ? -1 : 1); o.spin[i] = (o.spin[i] + (c.hand && i > 1 ? 0 : v) * h / R) % 6.2832; w.spin.rotation.x = o.spin[i];
      for (const p of w.sp) { p.position.set(p.position.x, o.comp[i] + .05, w.z - .02); p.scale.y = Math.max(.12, .80 - o.comp[i]); p.updateMatrix(); } w.hub.updateMatrix(); w.spin.updateMatrix();
    });
    o.axles.forEach((a, j) => { const l = o.comp[j * 2], r = o.comp[j * 2 + 1]; a.h.position.y = (l + r) / 2; a.h.rotation.z = Math.atan2(l - r, K.track); }); for (const a of o.axles) a.h.updateMatrix(); for (const t of o.turn || []) { t.rotation.z = -o.steer / .56 * 9.42; t.updateMatrix(); }
  }
  /** Places a seated person: position and tilt of the driver's seat. */
  seat(id, root) { const o = this.map.get(id); if (!o) return false; o.root.updateMatrix(); root.position.copy(o.B.seat).applyMatrix4(o.root.matrix); root.quaternion.copy(o.root.quaternion); return o; }
  /** Fetches and compiles everything once, so the first car does not cause a pause. */
  at(id) { return this.map.get(id); }
}
