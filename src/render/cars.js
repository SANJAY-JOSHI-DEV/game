// The off-road cars: one own model at three detail levels, wheels that follow the ground one by one, and a body that rides on springs.
import * as THREE from 'three';
import { U, patch } from './shared.js';
import { CAR, HUBS, stance } from '../core/car.js';
import { binary } from '../assets.js';
const lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), G = 9.81;
/** Paint colours (linear): olive, sand, slate blue, brick, white, graphite. */
export const PAINT = [[.115, .135, .070], [.47, .33, .175], [.075, .135, .205], [.30, .050, .028], [.66, .65, .60], [.045, .048, .054]];
/** Where the driver's root sits in the car: right-hand seat. */
const SEAT = new THREE.Vector3(-.36, .33, -.17), M = new THREE.Matrix4(), V = new THREE.Vector3();
const LEVELS = { low: [0, 26, 90], medium: [0, 34, 130], high: [16, 60, 190], ultra: [32, 95, 260] };

function material(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); m.userData.uniforms = u;
  return patch(m, { key: 'car', lamps: true, vertHead: 'attribute vec4 _c; attribute vec4 _d; varying vec3 vC; varying vec4 vD; varying vec3 vO,vON;', vert: 'vC=_c.rgb*_c.rgb; vD=vec4(_d.xy,_d.z*25.5,_d.w); vO=position; vON=normal;',
    head: `varying vec3 vC; varying vec4 vD; varying vec3 vO,vON; uniform vec3 uTint; uniform vec4 uLit; uniform vec2 uWear; float dirt=0.,grain=0.,shade=1.; bool is(float k){ return abs(vD.z-k)<.5; }
      vec4 tri(float s){ vec3 b=abs(vON); b/=b.x+b.y+b.z; return texture2D(uNoise,vO.zy*s)*b.x+texture2D(uNoise,vO.xz*s)*b.y+texture2D(uNoise,vO.xy*s)*b.z; }`,
    map: `{ diffuseColor.rgb=vC; shade=vD.w; vec4 a=tri(.55),b=tri(3.7); grain=b.g*.6+b.b*.4; if(is(1.)) diffuseColor.rgb*=uTint;
      // Mud sprays up from the wheels, dust settles on level surfaces and in corners.
      float low=smoothstep(uWear.y+.62,uWear.y-.05,vO.y+(a.r-.5)*.55), arch=0.; for(int i=0;i<2;i++){ vec2 q=vO.zy-vec2(i==0?1.33:-1.27,.41); arch=max(arch,smoothstep(.86,.52,length(q)+(b.r-.5)*.22)*step(.6,abs(vO.x))); }
      if(uWear.x<0.){ low=.55; arch=0.; } float spots=smoothstep(.50,.64,a.g*.55+b.r*.45+max(low,arch)*.20); dirt=clamp(max(low*.75,arch*.8)*(.35+.65*spots),0.,1.)*abs(uWear.x); dirt=max(dirt,.24*smoothstep(.5,1.,vON.y)*smoothstep(.36,.62,a.b)*abs(uWear.x)); dirt=max(dirt,(1.-smoothstep(.25,.75,shade))*.35*abs(uWear.x)); if(is(3.)||is(9.)) dirt*=.25; if(is(5.)) dirt*=.3;
      if(is(5.)) diffuseColor.rgb*=.72+.5*grain; if(is(7.)||is(6.)) diffuseColor.rgb*=.75+.5*grain; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.105,.066)*(.7+.6*grain),dirt); }`,
    rough: 'float roughnessFactor=vD.x; if(is(1.)) roughnessFactor=.24+.10*grain; if(is(7.)) roughnessFactor+=.25*(grain-.5); roughnessFactor=clamp(mix(roughnessFactor,.94,dirt)-uRain*.22*(1.-roughnessFactor*.5),.06,1.);',
    metal: 'float metalnessFactor=vD.y*(1.-dirt);',
    normal: 'if(is(7.)||is(6.)||is(5.)){ vec3 g=vec3(dFdx(grain),dFdy(grain),0.); normal=normalize(normal-g*.16); }',
    emissive: 'if(is(2.)) totalEmissiveRadiance+=vec3(1.,.035,.02)*uLit.y; if(is(3.)) totalEmissiveRadiance+=vec3(1.,.93,.78)*uLit.x; if(is(9.)) totalEmissiveRadiance+=vec3(.25,.55,.7)*uLit.z;',
    ao: 'reflectedLight.indirectDiffuse*=shade*1.25; reflectedLight.indirectSpecular*=mix(.25,1.,smoothstep(.2,.8,shade)); reflectedLight.directDiffuse*=.55+.45*shade; reflectedLight.directSpecular*=smoothstep(.1,.6,shade);' });
}
/** Light bar and door sign of a patrol car. */
function barKit() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#10203c'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#eef3fa'; x.font = '700 46px Barlow, Mukta, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('POLICE', 128, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const lamp = (col, glow) => patch(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: glow, roughness: .3 }), { key: 'bar' }), g = new THREE.BoxGeometry(1.2, .05, .26); g.translate(0, BAR.y, BAR.z); return { base: g, dark: patch(new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: .6 }), { key: 'bar' }), lamp: new THREE.BoxGeometry(.52, .10, .22), mats: [lamp(0x123a9c, .25), lamp(0x8c1410, .25), lamp(0x2f6cff, 7), lamp(0xff2a1c, 6)], plate: new THREE.PlaneGeometry(1.15, .26), word: patch(new THREE.MeshStandardMaterial({ map: t, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), { key: 'bar' }), ...BAR };
}
const BAR = { y: 1.93, z: .12, side: .93 };
export class Cars {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.map = new Map(); this.geo = null; this.level = 'medium';
    this.glass = patch(new THREE.MeshStandardMaterial({ color: 0x0b1112, roughness: .04, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { key: 'carglass', ao: '{ float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); diffuseColor.a=.30+.62*f; reflectedLight.indirectSpecular*=1.6; }' });
    this.ready = binary('vehicles/offroad.bin').then(g => { this.geo = g; }).catch(() => { setTimeout(() => { this.ready = binary('vehicles/offroad.bin').then(g => { this.geo = g; }).catch(() => {}); }, 4000); });
  }
  make(c) {
    const g = this.geo, u = { uTint: { value: new THREE.Vector3(...PAINT[c.tint % PAINT.length]) }, uLit: { value: new THREE.Vector4() } }, body = material({ ...u, uWear: { value: new THREE.Vector2(.9, .62) } }), roll = material({ ...u, uWear: { value: new THREE.Vector2(-.75, 0) } });
    const o = { root: new THREE.Group(), u, body, roll, hull: [], wheels: [], axles: [], lod: -1, y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, v0: 0, spin: [0, 0, 0, 0], h: [0, 0, 0, 0], steer: 0, acc: 0, lat: 0, fresh: true, comp: [0, 0, 0, 0], puff: 0 }; o.root.rotation.order = 'YXZ';
    const mesh = (n, m, cast = true) => { const e = g[n] && new THREE.Mesh(g[n], m); if (e) { e.castShadow = cast; e.receiveShadow = m !== this.glass; } return e; };
    for (let q = 0; q < 3; q++) { const a = mesh('body' + q, body), b = mesh('body_glass' + q, this.glass, false), s = mesh('steer' + q, body, false), h = new THREE.Group(); b.renderOrder = 3; h.add(a, b); if (s) { const hold = new THREE.Group(); hold.position.set(-.36, 1.10, .255); hold.rotation.x = -.42; s.rotation.order = 'ZYX'; hold.add(s); h.add(hold); (o.turn ||= []).push(s); } h.visible = false; o.root.add(h); o.hull.push(h); }
    HUBS.forEach(([x, z], i) => { const hub = new THREE.Group(), spin = new THREE.Group(), L = [0, 1, 2].map(q => { const w = mesh('wheel' + q, roll, q > 0); if (x < 0) w.rotation.y = Math.PI; w.visible = false; spin.add(w); return w; }), sp = [0, 1].map(q => { const s = mesh('spring' + q, body, false); s.position.x = x * .52; s.visible = false; o.root.add(s); return s; }); hub.add(spin); hub.position.set(x, CAR.tyre, z); o.root.add(hub); o.wheels.push({ hub, spin, L, sp, x, z }); });
    for (const z of [HUBS[0][1], HUBS[2][1]]) { const h = new THREE.Group(), L = [0, 1, 2].map(q => { const a = mesh('axle' + q, body, false); a.visible = false; h.add(a); return a; }); h.position.set(0, CAR.tyre, z); o.root.add(h); o.axles.push({ h, L }); }
    this.scene.add(o.root); this.map.set(c.id, o); return o;
  }
  drop(id) { const o = this.map.get(id); if (!o) return; this.scene.remove(o.root); o.body.dispose(); o.roll.dispose(); this.map.delete(id); }
  /** Moves every car near the camera. Returns nothing; `dust(x, y, z, k)` is called where tyres throw up dirt. */
  update(dt, k, cam, night, dust) {
    if (!this.geo) return; const L = LEVELS[this.level] || LEVELS.medium, h = Math.min(dt, .05); for (const id of this.map.keys()) if (!this.sim.cars.has(id)) this.drop(id);
    for (const c of this.sim.cars.values()) {
      const x = lerp(c.px, c.x, k), z = lerp(c.pz, c.z, k), y = lerp(c.py, c.y, k), dir = c.pdir + wrap(c.dir - c.pdir) * k, d = Math.hypot(x - cam.x, z - cam.z, y - cam.y); if (d > L[2] + 60 || d > 420) { if (d > 460) this.drop(c.id); else if (this.map.has(c.id)) this.map.get(c.id).root.visible = false; continue; }
      const o = this.map.get(c.id) || this.make(c); if (!o.root.visible) o.fresh = true; o.root.visible = true; const lod = d < L[0] + (o.lod === 0 ? 1.5 : 0) ? 0 : d < L[1] + (o.lod === 1 ? 3 : 0) ? 1 : 2;
      if (lod !== o.lod) { o.lod = lod; o.hull.forEach((m, i) => { m.visible = i === lod; }); for (const w of o.wheels) { w.L.forEach((m, i) => { m.visible = i === lod; }); w.sp.forEach((m, i) => { m.visible = i === lod; }); } for (const a of o.axles) a.L.forEach((m, i) => { m.visible = i === lod; }); }
      const on = c.driver || c.npc, live = on || Math.abs(c.v) + Math.abs(c.s) > .02 || c.air || o.fresh || o.moving > 0; if (live) this.ride(o, c, h, x, y, z, dir); else if (o.still) { /* parked: nothing changes */ } o.moving = on || c.air || Math.abs(c.v) > .02 ? 2 : (o.moving || 0) - h;
      const near = d < 60, br = c.brake && on ? 1 : 0; o.u.uLit.value.set(on ? .35 + night * 5 : 0, on ? br * 2.6 + night * .45 : 0, on ? .2 + night * .5 : 0, 0); if (c.npc === 2 || o.bar) this.patrol(o, c, dt, d);
      if (near && dust && !c.air) { const slip = Math.abs(c.s) + (c.brake ? Math.abs(c.v) * .25 : 0), v = Math.abs(c.v); if (v > 3) { o.puff -= h * (v * .5 + slip * 3); while (o.puff < 0) { o.puff += 1; const w = o.wheels[2 + (Math.random() * 2 | 0)]; w.hub.getWorldPosition(V); dust(V.x, V.y - CAR.tyre + .05, V.z, clamp(v / 16 + slip / 6, .15, 1), dir, c.v); } } }
    }
  }
  /** Patrol cars carry a blue and red light bar and a word on both sides. */
  patrol(o, c, dt, d) {
    if (!o.bar) { const L = this.barKit ||= barKit(), b = o.bar = new THREE.Group(); b.position.y = 0; const m = new THREE.Mesh(L.base, L.dark); b.add(m); o.lamps = [0, 1].map(i => { const e = new THREE.Mesh(L.lamp, L.mats[i]); e.position.set(i ? -.29 : .29, L.y + .045, L.z); b.add(e); return e; }); for (const s of [-1, 1]) { const e = new THREE.Mesh(L.plate, L.word); e.position.set(s * L.side, .98, -.12); e.rotation.y = s * Math.PI / 2; b.add(e); } o.root.add(b); }
    o.bar.visible = d < 170; const t = this.blinkT = (performance.now() / 1000) % 1000; const on = c.siren; o.lamps.forEach((e, i) => { const hot = on && Math.floor(t * 6 + i * 3 % 6) % 6 < 3 !== !!i; e.material = (this.barKit.mats)[i + (hot ? 2 : 0)]; });
  }
  /** Springs: the body chases the plane under the wheels, squats when it speeds up, dives when it brakes and leans out of a bend. */
  ride(o, c, h, x, y, z, dir) {
    const S = this.sim, q = stance(S, x, z, dir, y + .2), first = o.fresh; o.fresh = false; const s = Math.sin(dir), k = Math.cos(dir); if (h > 0) { const a = clamp((c.v - o.v0) / h, -16, 16); o.acc += (a - o.acc) * Math.min(1, h * 7); o.v0 = c.v; } const yaw = c.v * Math.tan(c.steer) / CAR.base; o.lat += (clamp(yaw * c.v + c.s * 1.5, -11, 11) - o.lat) * Math.min(1, h * 7);
    const ty = c.air ? y : y, tp = (c.air ? o.p : q.pitch) + o.acc * .0085, tr = (c.air ? o.r * .98 : q.roll) + o.lat * .0105 * (c.v < 0 ? -1 : 1); if (first) { o.y = ty; o.p = q.pitch; o.r = q.roll; o.vy = o.vp = o.vr = 0; o.h = q.h.map(v => v); }
    if (c.land) { o.vy -= c.land * 3.2; c.land = 0; } const n = Math.max(1, Math.ceil(h / .012)), e = h / n; for (let i = 0; i < n; i++) { if (c.air) { o.vy += ((ty - o.y) * 260 - o.vy * 26) * e; } else o.vy += ((ty - o.y) * 150 - o.vy * 12) * e; o.y += o.vy * e; o.vp += ((tp - o.p) * 120 - o.vp * 9.5) * e; o.p += o.vp * e; o.vr += ((tr - o.r) * 130 - o.vr * 10) * e; o.r += o.vr * e; }
    // following error of a smooth climb is not a bump
    o.y = clamp(o.y, ty - .13, ty + .13); o.root.position.set(x, o.y, z); o.root.rotation.set(-o.p, dir, o.r); o.root.updateMatrix(); M.copy(o.root.matrix).invert(); o.steer += (c.steer - o.steer) * Math.min(1, h * 14);
    o.wheels.forEach((w, i) => { const wx = x + w.x * k + w.z * s, wz = z - w.x * s + w.z * k, g = q.h[i]; o.h[i] += (g - o.h[i]) * Math.min(1, h * 30); const ly = V.set(wx, (c.air ? -1e3 : o.h[i]) + CAR.tyre, wz).applyMatrix4(M).y; const to = clamp(c.air ? CAR.tyre - .13 : ly, CAR.tyre - .13, CAR.tyre + .15); o.comp[i] += (to - o.comp[i]) * (first ? 1 : Math.min(1, h * 34)); w.hub.position.y = o.comp[i]; w.hub.rotation.y = i < 2 ? o.steer : 0; const v = c.v + (i % 2 ? 1 : -1) * yaw * .76; o.spin[i] = (o.spin[i] + (c.hand && i > 1 ? 0 : v) * h / CAR.tyre) % 6.2832; w.spin.rotation.x = o.spin[i]; for (const p of w.sp) { p.position.set(p.position.x, o.comp[i] + .05, w.z - .02); p.scale.y = Math.max(.12, .80 - o.comp[i]); } });
    o.axles.forEach((a, j) => { const l = o.comp[j * 2], r = o.comp[j * 2 + 1]; a.h.position.y = (l + r) / 2; a.h.rotation.z = Math.atan2(l - r, CAR.track); }); for (const t of o.turn) t.rotation.z = -o.steer * 9;
  }
  /** Places a seated person: position and tilt of the driver's seat. */
  seat(id, root) { const o = this.map.get(id); if (!o) return false; o.root.updateMatrix(); root.position.copy(SEAT).applyMatrix4(o.root.matrix); root.quaternion.copy(o.root.quaternion); return true; }
  /** Fetches and compiles everything once, so the first car does not cause a pause. */
  at(id) { return this.map.get(id); }
}
