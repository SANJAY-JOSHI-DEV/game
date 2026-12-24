// The first screen is a film set inside the real world: a timber gate across a track near the player's land, the name of the
// game in forged iron hanging in it, a fire, the player and their car. Camera angles per menu entry; the last one flies into play.
import * as THREE from 'three';
import { U, patch } from '../render/shared.js';
import { ROADS } from '../core/world.js';
import { DHOOL, newCar, stance, typeOf } from '../core/car.js';
import { GARAGE, wish } from './garage.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), rnd = () => Math.random() - .5, V = new THREE.Vector3(), C = new THREE.Color();

// ---- letters: straight cuts only, as if burnt out of plate. Units: height 1; [width, outline, holes]
const GLYPH = {
  K: [.72, [[0, 0], [.21, 0], [.21, .34], [.3, .43], [.47, 0], [.72, 0], [.45, .58], [.7, 1], [.44, 1], [.21, .64], [.21, 1], [0, 1]]],
  A: [.74, [[0, 0], [.21, 0], [.26, .21], [.48, .21], [.53, 0], [.74, 0], [.5, 1], [.24, 1]], [[[.305, .385], [.435, .385], [.37, .74]]]],
  B: [.66, [[0, 0], [.52, 0], [.66, .13], [.66, .42], [.57, .52], [.64, .61], [.64, .87], [.5, 1], [0, 1]], [[[.21, .18], [.44, .18], [.44, .42], [.21, .42]], [[.21, .6], [.42, .6], [.42, .82], [.21, .82]]]],
  Z: [.64, [[0, 0], [.64, 0], [.64, .2], [.27, .2], [.64, .8], [.64, 1], [.02, 1], [.02, .8], [.36, .8], [0, .2]]],
  R: [.7, [[0, 0], [.21, 0], [.21, .37], [.31, .37], [.46, 0], [.7, 0], [.51, .42], [.66, .54], [.66, .86], [.51, 1], [0, 1]], [[[.21, .55], [.44, .55], [.44, .82], [.21, .82]]]],
};
const GAP = .075, SPACE = .3;
function join(list) { const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const k of Object.keys(list[0].attributes)) { const z = list[0].attributes[k].itemSize, a = new Float32Array(n * z); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, z)); } for (const g of list) g.dispose(); return out; }
/** One line of text as a single body, its middle at x = 0, standing on y = 0. */
function word(text, size) {
  const l = []; let x = 0; for (const ch of text) { if (ch === ' ') { x += SPACE; continue; } const [w, o, holes = []] = GLYPH[ch], P = p => new THREE.Vector2(p[0], p[1]), s = new THREE.Shape(o.map(P)); for (const q of holes) s.holes.push(new THREE.Path(q.map(P)));
    const g = new THREE.ExtrudeGeometry(s, { depth: .17, bevelEnabled: true, bevelThickness: .035, bevelSize: .024, bevelOffset: -.012, bevelSegments: 1, curveSegments: 1 }); g.translate(x, 0, -.085); l.push(g); x += w + GAP; }
  const g = join(l); g.translate(-(x - GAP) / 2, 0, 0); g.scale(size, size, size); return [g, (x - GAP) * size];
}
/** A rough-hewn log between two points. */
function log(a, b, r, seed) { const d = V.copy(b).sub(a).length(), g = new THREE.CylinderGeometry(r * .9, r, d, 9, Math.max(1, Math.round(d / .7))), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getY(i) * 3.1 + seed * 7 + Math.atan2(p.getX(i), p.getZ(i)) * 2) * .06 + Math.sin(p.getY(i) * 9 + seed) * .03; p.setX(i, p.getX(i) * (1 + h)); p.setZ(i, p.getZ(i) * (1 + h)); } g.computeVertexNormals(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().copy(b).sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return paint(g, 1); }
/** kind: 0 iron, 1 wood, 2 stone, 3 charred wood */
function paint(g, kind) { if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; } g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); return g; }
const at3 = (x, y, z) => new THREE.Vector3(x, y, z);
function sprite(stops, sx = 1) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.scale(sx, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, 31); for (const [k, v] of stops) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(-32 / sx, -32, 64 / sx, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** Forged letters: cold steel with rust in the hollows, and cut edges that still glow. `uHeat` 1 = straight from the fire. */
function ironMaterial(uHeat) {
  const m = new THREE.MeshStandardMaterial({ metalness: .55, roughness: .5 }); m.userData.uniforms = { uHeat };
  return patch(m, { key: 'gate-iron', lamps: true, vertHead: 'varying vec3 vO,vN2;', vert: 'vO=position; vN2=normal;', head: 'uniform float uHeat; varying vec3 vO,vN2; float rust=0.,cut=0.;',
    map: '{ vec2 q=abs(vN2.z)>.6?vO.xy:vec2(vO.x+vO.y*.7,vO.z); vec4 a=texture2D(uNoise,q*.31),b=texture2D(uNoise,q*1.9+.2); rust=smoothstep(.44,.66,a.r*.6+b.g*.4+(.35-vO.y*.12)*.12); float face=smoothstep(.93,.99,abs(vN2.z)); cut=(1.-face)*smoothstep(.02,.3,abs(vN2.z)); vec3 steel=vec3(.15,.158,.17)*(.6+.8*b.b); diffuseColor.rgb=mix(steel,mix(vec3(.12,.036,.014),vec3(.25,.085,.028),b.r),rust*.82); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.47,.43),cut*(1.-rust*.6)); }',
    rough: 'float roughnessFactor=mix(.34,.92,rust);', metal: 'float metalnessFactor=mix(.72,.12,rust);',
    emissive: '{ float n=texture2D(uNoise,vO.xy*.7+vec2(uTime*.05,-uTime*.03)).g,e=cut*(.55+.9*n); vec3 hot=mix(vec3(1.,.16,.02),vec3(1.,.62,.2),clamp(uHeat*1.2-.2+n*.3,0.,1.)); totalEmissiveRadiance+=uGl*hot*(e*(.12+2.4*uHeat)+uHeat*uHeat*(.5+n)*1.5); }' });
}
const woodMaterial = () => patch(new THREE.MeshStandardMaterial({ metalness: 0, roughness: .9 }), { key: 'gate-wood', lamps: true, ambient: true, vertHead: 'attribute float kind; varying float vK; varying vec3 vO;', vert: 'vK=kind; vO=position;', head: 'varying float vK; varying vec3 vO;',
  map: '{ vec4 a=texture2D(uNoise,vec2((vO.x+vO.z)*2.3,vO.y*.22)),h=texture2D(uNoise,vec2(vO.x*.21,(vO.y+vO.z)*2.3)),b=texture2D(uNoise,vO.xz*1.3+vO.y); float g=vO.y>2.&&abs(vO.x)<9.?h.r:a.r; vec3 w=mix(vec3(.045,.032,.023),vec3(.15,.108,.074),smoothstep(.3,.7,g*.7+b.g*.3)); diffuseColor.rgb=vK<1.5?w:vK<2.5?vec3(.2,.19,.175)*(.6+.9*b.r):mix(vec3(.012),vec3(.09,.05,.03),b.b); }' });

/** Shots: camera and target in metres seen from the gate (x to the right, y up, z towards the viewer), and how far the subject sits from the middle (-1..1) so that the menu or a panel has its place. */
const WIDE = { main: { p: [-.5, 1.0, 11], t: [.35, 2.3, 0], x: .3, f: 46 }, hero: { p: [.1, 1.5, 8.9], t: [1.05, 1.12, 5.4], x: -.34, f: 34 }, car: { p: [2, 1.35, 10.4], t: [4.4, .95, 3.2], x: -.36, f: 40 }, friends: { p: [-4.4, 1.7, 11.6], t: [-.2, 1.7, 4], x: -.46, f: 50 }, settings: { p: [1.2, 2.3, 12.5], t: [.6, 2, 0], x: -.36, f: 50 }, from: { p: [-9, 7.5, 27], t: [0, 3.4, 0], x: .2, f: 40 } };
const TALL = { main: { p: [.1, 1.25, 13.2], t: [.1, 2.4, 0], x: 0, y: .16, f: 60 }, hero: { p: [.2, 1.45, 9.6], t: [1.05, 1.02, 5.4], x: 0, y: .3, f: 50 }, car: { p: [2, 1.6, 11.5], t: [4.1, .9, 3.2], x: 0, y: .34, f: 62 }, friends: { p: [-3.6, 1.6, 8.6], t: [1.5, 1.2, 2.2], x: 0, y: .3, f: 62 }, settings: { p: [.4, 2.2, 14], t: [0, 2.1, 0], x: 0, y: .34, f: 62 }, from: { p: [-7, 8, 28], t: [0, 3.6, 0], x: 0, y: .1, f: 56 } };
const FIRE = [-2.55, 5.1], HERO = [1.05, 5.4], CAR = [4.5, 3.0];

export class HomeScene {
  constructor(view, sim, set) { this.view = view; this.sim = sim; this.set = set; this.root = new THREE.Group(); this.root.visible = false; view.scene.add(this.root); this.cars = new Map(); this.heat = { value: 1 }; this.shot = 'main'; this.t = 0; this.turn = this.orbit = 0; this.lean = [0, 0]; this.want = [0, 0]; this.tilt = null; this.on = false; this.kind = 1; this.now = null; }
  /** A straight, level and open piece of track near `s`, looked along so that the evening sun stands beside the gate. */
  site(s, sun) {
    const S = this.sim, g = S.g; let best = null; const A = Math.atan2(sun.x, sun.z);
    for (const r of ROADS) for (let i = 1; i < r.p.length - 1; i++) { const [x, z] = r.p[i], far = Math.hypot(x - s.x, z - s.z); if (far > 260) continue; const d0 = Math.atan2(r.p[i + 1][0] - r.p[i - 1][0], r.p[i + 1][1] - r.p[i - 1][1]);
      for (const f of [d0, d0 + Math.PI]) { const k = Math.cos(f), n = Math.sin(f), at = (u, v) => [x - u * k - v * n, z + u * n - v * k], y = g.raw(x, z); let bad = far * .004; if (y < 1) continue;
        for (const [u, v] of [[-5, 0], [5, 0], [-3, 5], [0, 6], [4.5, 3], [0, 12], [-5, 8], [5, 8], [2, 10]]) { const [a, b] = at(u, v), q = g.raw(a, b); bad += Math.min(6, Math.abs(q - y) * 1.6) + (S.clearance(a, b) < 1.7 ? 3 : 0) + (q < .5 ? 9 : 0) + (g.onDeck(a, b) ? 9 : 0); }
        for (const v of [18, 25]) { const [a, b] = at(-6, v); if (S.clearance(a, b) < 1) bad += 1; } for (const v of [-6, -12, -20, -32, -50, -80]) for (const u of [-.35, 0, .35]) { const [a, b] = at(u * -v, v); bad += clamp((g.raw(a, b) - y) / -v * 9 - .4, 0, 4) + (v > -34 && S.clearance(a, b) < 1.5 ? .5 : 0); }
        const da = Math.abs(((A - f) % 6.2832 + 9.4248) % 6.2832 - Math.PI); bad += Math.abs(da - .75) * 2.2; if (!best || bad < best.bad) best = { x, z, y, f, bad }; } }
    if (!best) { const f = A - .75; best = { x: s.x - Math.sin(f) * -4, z: s.z - Math.cos(f) * -4, y: g.raw(s.x, s.z), f, bad: 99 }; } this.place = best; return best;
  }
  /** Ground point of the set: u to the right, v towards the viewer. */
  at(u, v) { const { x, z, f } = this.place, k = Math.cos(f), n = Math.sin(f); return [x - u * k - v * n, z + u * n - v * k]; }
  ground(u, v) { const [x, z] = this.at(u, v); return this.sim.g.at(x, z); }
  build(tall) {
    this.tall = tall; for (const m of [this.iron, this.wood]) if (m) { this.root.remove(m); m.geometry.dispose(); } const { x, z, y, f } = this.place; this.root.position.set(x, y, z); this.root.rotation.y = f + Math.PI;
    const rows = tall ? [['KABZA', 1.18], ['KAR', 1.18]] : [['KABZA KAR', 1.3]], low = 2.72, l = [], W = []; let h = low + .16, half = 0, seed = 1; const mid = []; for (const [t, s] of [...rows].reverse()) { const [g, w] = word(t, s); g.translate(0, h, 0); l.push(g); half = Math.max(half, w / 2); mid.push(h + s); h += s + .3; } const top = h + .02;
    half += .55; const L = (a, b, r) => W.push(log(at3(...a), at3(...b), r, seed++)), gy = u => this.ground(u, 0) - y;
    for (const s of [-1, 1]) { const u = s * half; L([u, gy(u) - .6, 0], [u + s * .04, top + .62, 0], .19); L([u + s * .02, gy(u) - .4, .34], [u, 1.9, .1], .1); L([u + s * 1.5, gy(u + s * 1.5) - .3, .1], [u, 2.1, 0], .085); for (const [d, a, b] of [[1.7, 1.05, 1], [3.5, .95, .98]]) { const e = u + s * d, c = u + s * (d - 1.8); L([e, gy(e) - .3, 0], [e, gy(e) + 1.28, 0], .085); for (const q of [.45, .92]) L([c, gy(c) + q * a, .06], [e, gy(e) + q * b, .06], .055); } }
    L([-half - .5, low, 0], [half + .5, low - .03, 0], .15); L([-half - .75, top, 0], [half + .75, top + .05, 0], .17); if (tall) L([-half, mid[0] + .15, -.02], [half, mid[0] + .15, -.02], .07);
    // straps that hold the letters, lanterns, the ring of stones and the logs in the fire
    const box = (w, h, d, x, y, z, k) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); W.push(paint(g, k)); }; this.lamps = [-1, 1].map(s => { const u = s * (half - .02); box(.03, .34, .03, u, 2.42, .42, 3); box(.05, .05, .5, u, 2.6, .22, 3); box(.2, .05, .2, u, 2.27, .42, 3); box(.2, .04, .2, u, 1.98, .42, 3); return [u, 2.12, .42]; });
    const fy = this.ground(...FIRE) - y; for (let i = 0; i < 9; i++) { const a = i * .698, g = new THREE.DodecahedronGeometry(.15 + .04 * Math.sin(i * 9), 0); g.scale(1.15, .8, 1); g.rotateY(i * 2.1); g.translate(FIRE[0] + Math.cos(a) * .56, fy + .06, FIRE[1] + Math.sin(a) * .56); W.push(paint(g, 2)); } for (let i = 0; i < 5; i++) { const a = i * 1.257; L([FIRE[0] + Math.cos(a) * .44, fy + .02, FIRE[1] + Math.sin(a) * .44], [FIRE[0] - Math.cos(a) * .05, fy + .5, FIRE[1] - Math.sin(a) * .05], .06); W.at(-1).attributes.kind.array.fill(3); }
    for (const g of W) { g.deleteAttribute('uv'); } for (const g of l) g.deleteAttribute('uv'); this.iron = new THREE.Mesh(join(l), this.ironM ||= ironMaterial(this.heat)); this.wood = new THREE.Mesh(join(W), this.woodM ||= woodMaterial()); for (const m of [this.iron, this.wood]) { m.castShadow = m.receiveShadow = true; this.root.add(m); } this.half = half; this.fy = fy; this.view.trees.stale = true;
    if (!this.fire) { const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, tongue = sprite([[0, 'rgba(255,246,200,1)'], [.3, 'rgba(255,170,50,.9)'], [.7, 'rgba(235,80,10,.35)'], [1, 'rgba(200,40,0,0)']], .6), disc = sprite([[0, 'rgba(255,190,110,.9)'], [.25, 'rgba(255,140,50,.35)'], [1, 'rgba(255,110,20,0)']]), S = (map, w, h) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map, ...add })); e.scale.set(w, h, 1); e.renderOrder = 14; this.root.add(e); return e; };
      this.fire = [0, 1, 2, 3, 4].map(() => { const e = S(tongue, 1, 1); e.center.set(.5, .15); return e; }); this.halo = S(disc, 5, 5); this.halo.renderOrder = 13; this.bulb = [0, 1].map(() => S(disc, .85, .85));
      const cone = new THREE.ConeGeometry(.95, 6, 20, 1, true); cone.translate(0, -3, 0); cone.rotateX(-Math.PI / 2 - .05); this.beamM = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { ...U, k: { value: 1 } }, vertexShader: 'varying float vD; varying vec3 vN,vP; void main(){ vD=length(position)/6.; vN=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float uGl,k; varying float vD; varying vec3 vN,vP; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vP))),2.2); gl_FragColor=vec4(vec3(1.,.8,.52)*uGl*k*f*pow(1.-vD,2.)*.55,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); this.beams = [-.62, .62].map(u => { const m = new THREE.Mesh(cone, this.beamM); m.renderOrder = 13; m.frustumCulled = false; m.userData.u = u; this.view.scene.add(m); return m; }); this.eyes = [-.62, .62].map(() => { const e = S(disc, 1.2, 1.2); this.root.remove(e); this.view.scene.add(e); return e; }); }
  }
  /** The vehicle on show: a copy of one of the game's cars, not one that stands in the world. */
  show(kind = this.kind) {
    this.kind = kind; const G = GARAGE[kind] || GARAGE[0], k = G.set, w = k ? this.set.get(k) : -1, tint = G.first + (w >= 0 ? w : kind ? 0 : 2), [x, z] = this.at(...CAR), y = this.sim.g.at(x, z), f = this.place.f + Math.PI; let c = this.cars.get(-7); if (c && c.tint !== tint) this.fleet?.drop(-7), c = null; if (!c) { c = newCar(-7, x, z, f - .62, tint); c.driver = -7; c.steer = .34; this.cars.clear(); this.cars.set(-7, c); } const d = f - .62, q = stance(this.sim, x, z, d, y + .3, typeOf(c)); Object.assign(c, { x, z, y: q.y, px: x, py: q.y, pz: z, dir: d, pdir: d, pitch: q.pitch, ppitch: q.pitch, roll: q.roll, proll: q.roll });
  }
  open(stand, first) {
    const u = U.uSunDir.value; if (!this.place || Math.hypot(stand.x - this.from.x, stand.z - this.from.z) > 90) { this.from = { x: stand.x, z: stand.z }; this.site(stand, u); this.build(innerWidth < innerHeight); }
    this.on = true; this.root.visible = true; this.shot = 'main'; this.turn = this.orbit = 0; this.show(); this.t = first && !this.set.get('calm') ? 0 : 9; this.now = null; this.heat.value = this.t ? .12 : 1; this.sub = U.uSubtle.value; U.uSubtle.value = 0; for (const m of [...this.beams, ...this.eyes]) m.visible = true;
  }
  /** The film's own evening: colder shadows and air than the game's, so that everything warm on the set is fire. */
  mood() { U.uHor.value.multiply(V.set(.62, .74, 1.02)); U.uZen.value.multiply(V.set(.62, .8, 1.15)); U.uAmbSky.value.multiply(V.set(.72, .86, 1.12)); U.uCloudDark.value.multiplyScalar(.62); U.uCloud.value.x = .4; U.uFog.value.x *= .8; }
  close() { this.on = false; this.root.visible = false; for (const m of [...(this.beams || []), ...(this.eyes || [])]) m.visible = false; U.uSubtle.value = this.sub ?? 1; for (let i = 0; i < 6; i++) U.uLamp.value[i].set(0, -999, 0, 0); this.view.structs.lt = 0; this.fleet?.drop(-7); this.view.trees.stale = true; }
  hero() { const [x, z] = this.at(...HERO); return { x, z, dir: this.place.f + Math.PI - .32 + this.turn }; }
  go(shot) { if (shot !== this.shot) { this.shot = shot; this.orbit = 0; if (shot !== 'hero') this.turn = 0; } }
  /** A finger on the picture: turns the hero, walks around the car, or leans the view a little. */
  look(dx, dy) { if (this.shot === 'hero') this.turn += dx * .011; else if (this.shot === 'car') this.orbit = clamp(this.orbit - dx * .008, -2.2, 1.6); else { this.want[0] = clamp(this.want[0] - dx * .004, -1, 1); this.want[1] = clamp(this.want[1] + dy * .004, -1, 1); } }
  frame(dt, cam) {
    const tall = innerWidth < innerHeight; if (tall !== this.tall) { this.build(tall); this.now = null; } const calm = this.set.get('calm'), T = this.t += dt, set = tall ? TALL : WIDE, parts = calm ? .3 : this.set.get('parts'), P = this.place;
    // ---- camera
    const s = set[this.shot], g = { p: [...s.p], t: [...s.t], x: s.x, y: s.y || 0, f: s.f }; if (this.shot === 'main' && T < 3.4) { const k = ease(clamp(T / 3.4, 0, 1)) ** .8, a = set.from; for (const q of ['p', 't']) g[q] = a[q].map((v, i) => v + (s[q][i] - v) * k); g.f = a.f + (s.f - a.f) * k; g.x = a.x + (s.x - a.x) * k; this.now = null; }
    if (!calm) { this.want[0] *= 1 - Math.min(1, dt * .6); this.want[1] *= 1 - Math.min(1, dt * .6); const q = this.tilt || [0, 0]; for (const i of [0, 1]) this.lean[i] += (clamp(this.want[i] + q[i], -1, 1) - this.lean[i]) * Math.min(1, dt * 4); const w = this.shot === 'main' ? 1 : .35; g.p[0] += (Math.sin(T * .16) * .5 + this.lean[0] * 1.3) * w; g.p[1] += (Math.sin(T * .23) * .1 + this.lean[1] * .5) * w; g.p[2] += Math.sin(T * .11) * .35 * w; }
    if (this.orbit) { const a = this.orbit, x = g.p[0] - g.t[0], z = g.p[2] - g.t[2], c = Math.cos(a), n = Math.sin(a); g.p[0] = g.t[0] + x * c - z * n; g.p[2] = g.t[2] + x * n + z * c; }
    if (this.dive) { const q = Math.min(1, this.dive += dt / .62), e = q * q; const a = [.1, 1.7, -1.5], b = [0, 2, -14]; for (let i = 0; i < 3; i++) { g.p[i] += (a[i] - g.p[i]) * e; g.t[i] += (b[i] - g.t[i]) * Math.min(1, q * 1.6); } g.x *= 1 - q; g.y *= 1 - q; g.f += 22 * e; this.now = null; }
    const N = this.now ||= g, k = calm ? 1 : 1 - Math.exp(-dt * 4.2); for (const q of ['p', 't']) for (let i = 0; i < 3; i++) N[q][i] += (g[q][i] - N[q][i]) * k; for (const q of ['x', 'y', 'f']) N[q] += (g[q] - N[q]) * k;
    const world = (p, o) => { const [x, z] = this.at(p[0], p[2]); return o.set(x, P.y + p[1], z); }, E = world(N.p, cam.position); E.y = Math.max(E.y, this.sim.g.at(E.x, E.z) + .55); if (cam.fov !== N.f) { cam.fov = N.f; cam.updateProjectionMatrix(); } cam.lookAt(world(N.t, V)); const th = Math.tan(N.f * Math.PI / 360); cam.rotateY(Math.atan(N.x * th * cam.aspect)); cam.rotateX(-Math.atan(N.y * th)); cam.updateMatrixWorld();
    // ---- fire, lanterns, glow of the letters
    const n = 1 + Math.sin(T * 9) * .07 + Math.sin(T * 23.7) * .05; this.heat.value += ((.1 + .05 * Math.sin(T * .9)) - this.heat.value) * Math.min(1, dt * (T < 1.2 ? .15 : .85));
    this.fire.forEach((e, j) => { const q = 1 + Math.sin(T * 11 + j * 2.1) * .16 + Math.sin(T * 23 + j * 4.7) * .1, m = j === 2; e.position.set(FIRE[0] + (j - 2) * .12, this.fy + .1, FIRE[1] + (j % 2 ? .1 : -.06)); e.scale.set(m ? .72 : .46, (m ? 1.55 : .8 + .12 * j) * q, 1); e.material.rotation = Math.sin(T * 6 + j) * .08; }); this.halo.position.set(FIRE[0], this.fy + .7, FIRE[1]); this.halo.material.opacity = .34 * n; this.bulb.forEach((b, i) => { b.position.set(...this.lamps[i]); b.material.opacity = .9 + .1 * Math.sin(T * 7 + i * 3); });
    const L = U.uLamp.value, put = (i, x, y, z, w) => { const [a, b] = this.at(x, z); L[i].set(a, y, b, w); }; this.view.structs.lt = 1; put(0, FIRE[0] + .1, P.y + this.fy + 1.05, FIRE[1] - .1, 3.3 * n); this.lamps.forEach(([x, y, z], i) => put(1 + i, x, P.y + y, z, 1.1)); put(3, .1, P.y + 1.3, 7.6, .8 * n); put(4, 0, P.y + 1.9, 2.4, .9 * n + this.heat.value * 5); L[5].w = 0;
    if (parts > 0) { const f = this.view.fx, [x, z] = this.at(...FIRE), y = P.y + this.fy; let q = dt * 46 * parts; while (q > 0) { if (Math.random() < q) f.emit(x + rnd() * .5, y + .4 + Math.random() * .5, z + rnd() * .5, rnd() * 1.3 + U.uWind.value.x * .7, 1.7 + Math.random() * 2.2, rnd() * 1.3 + U.uWind.value.y * .7, -.25, C.setRGB(1, .42 + Math.random() * .3, .1), 2.4, 0, 1.1 + Math.random() * 1.9, .022 + Math.random() * .02); q--; }
      if (Math.random() < dt * (3 + 34 * this.heat.value) * parts) { const [a, b] = this.at(rnd() * 2 * this.half, .15); f.emit(a, P.y + 2.95, b, rnd() * .5, -.2, rnd() * .5, 5, C.setRGB(1, .5, .14), 2.6, 0, .8 + Math.random() * .5, .024); } if (Math.random() < dt * 2.2 * parts) f.emit(x + rnd() * .2, y + 1.1, z + rnd() * .2, .15 + U.uWind.value.x * .4, .8, U.uWind.value.y * .4, -.1, C.setRGB(.2, .17, .15), 1, .16, 3.6, .55); }
    // ---- the car: the renderer's own class, fed with the one on show
    const R = this.view.cars; if (!R.geo) return; if (!this.fleet) { const S = Object.create(this.sim, { cars: { value: this.cars } }); this.fleet = Object.assign(Object.create(Object.getPrototypeOf(R)), R, { sim: S, map: new Map() }); } if (!this.fleet.open && this.cars.values().next().value?.tint >= DHOOL) { if (!R.open) { R.late(); return; } this.fleet.open = R.open; } this.fleet.level = R.level; this.fleet.update(dt, 1, cam.position, .1, null);
    const o = this.fleet.at(-7), c = this.cars.get(-7); if (o) { o.u.uLit.value.set(3.2, 1.2, 1, 0); o.root.updateMatrixWorld(); } const see = !!o; this.beams.forEach((b, i) => { b.visible = this.eyes[i].visible = see; if (!see) return; V.set(b.userData.u, .98, 2.12).applyMatrix4(o.root.matrixWorld); b.position.copy(V); b.quaternion.copy(o.root.quaternion); this.eyes[i].position.copy(V); this.eyes[i].material.opacity = .85; });
  }
}
/** The first second of play: the view comes down from the air to its place behind the player. */
export class Swoop {
  start(cam) { this.t = 0; this.f = cam.fov; this.p = null; this.on = true; }
  frame(dt, cam) {
    if (!this.on) return; if (!this.p) { this.F = cam.fov; const d = cam.getWorldDirection(V); this.p = cam.position.clone().addScaledVector(d, -15); this.p.y += 8.5; } const u = this.t += Math.min(dt, .05) / 1.25; if (u >= 1) { this.on = false; this.p = null; cam.fov = this.F; cam.updateProjectionMatrix(); return; }
    const k = 1 - (1 - u) ** 3; cam.fov = this.f + (this.F - this.f) * k; cam.updateProjectionMatrix(); cam.position.lerpVectors(this.p, V.copy(cam.position), k); cam.rotateX(-.42 * (1 - k)); cam.updateMatrixWorld();
  }
}
