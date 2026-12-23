// Places of the city side in the world: weapon stalls, mission starts, the goal of the running mission, crates; the same on both maps.
import * as THREE from 'three';
import { patch } from '../../render/shared.js';
import { WORLD } from '../../core/world.js';
import { roads, spots } from '../../core/city/space.js';
import { JOBS, JOBKEYS, starts, shops } from '../../core/city/jobs.js';
const R = 130, GOLD = '#ffb938', TEAL = '#5fd4c4', RED = '#ff7a6b';
function stall() {
  const p = [], n = [], c = [], C = new THREE.Color(), put = (g, col, x = 0, y = 0, z = 0, rx = 0) => { g = g.index ? g.toNonIndexed() : g; if (rx) g.rotateX(rx); g.translate(x, y, z); C.set(col); const a = g.attributes; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); c.push(C.r, C.g, C.b); } }, box = (w, h, l, col, x, y, z, rx) => put(new THREE.BoxGeometry(w, h, l), col, x, y, z, rx), WOOD = '#7a5330', DARK = '#4d3420';
  for (const x of [-1.25, 1.25]) for (const [z, h] of [[-.62, 2.35], [.62, 2.05]]) box(.09, h, .09, DARK, x, h / 2, z); box(2.7, .07, .72, WOOD, 0, .93, .36); for (let i = 0; i < 9; i++) box(.27, .80, .035, i % 2 ? WOOD : '#8a6038', -1.16 + i * .29, .50, .66); box(2.6, 1.5, .04, '#5c4026', 0, 1.45, -.62);
  for (let i = 0; i < 9; i++) { box(.312, .035, 1.62, i % 2 ? '#e9dfc8' : '#a83c2c', -1.248 + i * .312, 2.30, .08, .22); box(.300, .17, .02, i % 2 ? '#e9dfc8' : '#a83c2c', -1.248 + i * .312, 2.04, .872); }
  box(.62, .42, .42, '#6b6a45', -.85, 1.17, .30); box(.64, .05, .44, '#55543a', -.85, 1.40, .30); box(.46, .10, .30, '#2f3236', .15, 1.01, .34); box(.40, .16, .26, '#8c6a3a', .80, 1.04, .32); box(.75, .55, .55, '#6b6a45', .9, .28, 1.05); box(.77, .05, .57, '#55543a', .9, .57, 1.05);
  for (const [x, y, l] of [[-.6, 1.75, 1.0], [.45, 1.62, .9]]) { box(l, .05, .03, '#2f3236', x, y, -.57); box(l * .34, .11, .03, '#7d6a4c', x - l * .36, y - .02, -.565); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function crate() { const g = new THREE.BoxGeometry(.62, .46, .46); g.translate(0, .23, 0); return g; }
/** An upright strip of light that fades out upwards, and a ring on the ground. */
function beam() { const g = new THREE.CylinderGeometry(1, 1, 1, 26, 1, true); g.translate(0, .5, 0); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color() }, uT: { value: 0 }, uA: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uC; uniform float uT,uA; varying vec2 vU; void main(){ float y=vU.y, k=pow(1.-y,2.4)*.55+smoothstep(.05,.0,y)*.9+smoothstep(.07,0.,abs(fract(y*1.5-uT*.35)-.5))*.16*(1.-y); gl_FragColor=vec4(uC*k*uA,1.);\n#include <colorspace_fragment>\n}' }); return [g, m]; }
export class Marks {
  constructor(ctx) { this.c = ctx; this.t = 0; this.scan = 0; this.list = []; this.rings = []; this.stalls = null; const [g, m] = beam(); this.g = g; this.m = m; this.mc = m; }
  start() {
    const { sim, view } = this.c, geo = stall(), mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), { key: 'stall' }); if (this.stalls) return; this.stalls = shops(sim).map(s => { const o = new THREE.Mesh(geo, mat), q = spots(roads(sim), s.x, s.z, 0, 14).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; o.position.set(s.x, sim.floorAt(s.x, s.z), s.z); o.rotation.y = q ? Math.atan2(q.x - s.x, q.z - s.z) : 0; o.castShadow = o.receiveShadow = true; o.visible = false; view.scene.add(o); return { ...s, o }; });
    this.crate = new THREE.Mesh(crate(), patch(new THREE.MeshStandardMaterial({ color: 0x8c6a3a, roughness: .8 }), { key: 'crate' })); this.crate.castShadow = true; this.crate.visible = false; view.scene.add(this.crate);
  }
  ring(i) { let r = this.rings[i]; if (!r) { const m = this.m.clone(); r = this.rings[i] = new THREE.Mesh(this.g, m); r.renderOrder = 12; this.c.view.scene.add(r); } return r; }
  /** What can be seen and reached now: { x, z, r, kind, k, name }. */
  look() {
    const { sim, me } = this.c, p = sim.sys.city.of(me), j = p.job, o = []; if (j) { if (j.x !== null) o.push({ x: j.x, z: j.z, r: Math.min(j.r || 4, 12), kind: 'goal', k: j.k, name: JOBS[j.k].name }); } else for (const s of starts(sim, me.home)) { const i = JOBKEYS.indexOf(s.k), rest = p.next2 ? p.next2[i] : Math.max(0, (p.next[s.k] || 0) - sim.time); o.push({ x: s.x, z: s.z, r: 1.7, kind: 'start', k: s.k, name: JOBS[s.k].name, rest }); }
    for (const s of shops(sim)) o.push({ x: s.x, z: s.z, r: 1.4, kind: 'shop', name: 'Weapon stall' }); return o;
  }
  frame(dt) {
    const { sim, view, me } = this.c, cam = view.camera.position; this.t += dt; if ((this.scan -= dt) <= 0) { this.scan = .2; this.list = this.look(); for (const s of this.stalls || []) s.o.visible = Math.hypot(s.x - cam.x, s.z - cam.z) < 130; } const j = sim.sys.city.of(me).job; if (j?.x !== undefined && j?.x !== null) { const g = this.list.find(q => q.kind === 'goal'); if (g) { g.x = j.x; g.z = j.z; } }
    let i = 0; for (const q of this.list) { if (q.kind === 'shop' || q.rest > 0) continue; const d = Math.hypot(q.x - cam.x, q.z - cam.z); if (d > 190) continue; const e = this.ring(i++), box = q.kind === 'goal' && q.k === 'supply'; e.visible = true; q.y = sim.floorAt(q.x, q.z); e.position.set(q.x, q.y - .05, q.z); const r = box ? .8 : q.r; e.scale.set(r, q.kind === 'goal' ? 7 + d * .05 : 2.6 + d * .03, r); e.material.uniforms.uC.value.set(q.kind === 'goal' ? GOLD : '#ffd27a'); e.material.uniforms.uT.value = this.t; e.material.uniforms.uA.value = Math.min(1, Math.max(.25, (190 - d) / 60)) * (.45 + .55 * (1 - view.sky.night)) * Math.min(1, Math.max(q.r > 5 ? .4 : .16, (Math.hypot(q.x - me.x, q.z - me.z) - q.r) / 9)); } for (; i < this.rings.length; i++) this.rings[i].visible = false;
    const c = j?.k === 'supply' && j.x !== null; if (this.crate) { this.crate.visible = !!c; if (c) { this.crate.position.set(j.x, sim.floorAt(j.x, j.z) + .12 + Math.sin(this.t * 2.4) * .05, j.z); this.crate.rotation.y = this.t * .8; } }
  }
  /** Icons over the small round map, which turns with the camera. */
  mini(cv) {
    const { me, cam, sim } = this.c, x = cv.getContext('2d'), W = cv.width, k = W / (R * 2), a = cam.yaw - Math.PI, s = Math.sin(a), c = Math.cos(a), put = (px, pz, col, big, sq) => { let u = (px - me.x) * k, v = (pz - me.z) * k; [u, v] = [u * c - v * s, u * s + v * c]; const d = Math.hypot(u, v), m = W / 2 - 13; if (d > m) { if (!big) return; u *= m / d; v *= m / d; } x.beginPath(); if (sq) x.rect(W / 2 + u - 7, W / 2 + v - 7, 14, 14); else x.arc(W / 2 + u, W / 2 + v, big ? 9 : 5.5, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 2.5; x.strokeStyle = 'rgba(8,10,12,.9)'; x.stroke(); }; x.clearRect(0, 0, W, W);
    for (const q of this.list) if (q.kind === 'shop') put(q.x, q.z, TEAL, false, true); else if (q.kind === 'start') { if (!(q.rest > 0)) put(q.x, q.z, GOLD, false); } for (const n of sim.sys.city.folk.up) if (n.st !== 3) { if (n.role === 'officer') put(n.x, n.z, '#6aa5ff', false); else if (n.role === 'raider') put(n.x, n.z, RED, false); } for (const c of sim.cars.values()) if (c.npc === 2) put(c.x, c.z, c.siren ? '#6aa5ff' : '#3f66a8', false); const g = this.list.find(q => q.kind === 'goal'); if (g) put(g.x, g.z, GOLD, true);
  }
  /** The same on the big map. */
  big(cv, { view: v = { z: 1, x: 0, y: 0 } } = {}) {
    const x = cv.getContext('2d'), W = cv.width, k = W * v.z, ox = W / 2 - (v.x + .5) * k, oy = W / 2 - (v.y + .5) * k, f = W / 560; this.list = this.look(); x.textAlign = 'center'; x.font = `700 ${11 * f}px Mukta`; for (const q of this.list) { const a = ox + (q.x / WORLD + .5) * k, b = oy + (q.z / WORLD + .5) * k; x.beginPath(); if (q.kind === 'shop') x.rect(a - 5 * f, b - 5 * f, 10 * f, 10 * f); else x.arc(a, b, (q.kind === 'goal' ? 8 : 5.5) * f, 0, 7); x.fillStyle = q.kind === 'shop' ? TEAL : GOLD; x.globalAlpha = q.rest > 0 ? .4 : 1; x.fill(); x.lineWidth = 2 * f; x.strokeStyle = '#14110a'; x.stroke(); if (v.z > 1.5 || q.kind === 'goal') { x.lineWidth = 3 * f; x.strokeStyle = 'rgba(10,14,8,.8)'; x.strokeText(q.name, a, b + 19 * f); x.fillStyle = '#f5f2e8'; x.fillText(q.name, a, b + 19 * f); } x.globalAlpha = 1; }
  }
}
