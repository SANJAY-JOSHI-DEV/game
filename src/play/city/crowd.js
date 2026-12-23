// Draws walkers, police and raiders, and tells every drawn person what the fight is doing: weapon, aim, falls, hands up.
import * as THREE from 'three';
import { Runner, PEOPLE } from '../../render/runner.js';
import { patch } from '../../render/shared.js';
import { lookOf, KEYS } from '../../core/city/data.js';
const lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), V = new THREE.Vector3(), KEEP = 25;
const REACH = { low: 60, medium: 85, high: 105, ultra: 120 }, FINE = { low: 6, medium: 11, high: 18, ultra: 32 };
/** Plates with the word POLICE for back and chest, so nobody takes officers for anyone else. */
let plate = null;
function badge() {
  if (plate) return plate; const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#16243f'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#dfe7f2'; x.lineWidth = 6; x.strokeRect(7, 7, 242, 82); x.fillStyle = '#eef3fa'; x.font = '700 58px Barlow, Mukta, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('POLICE', 128, 52, 216); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = patch(new THREE.MeshStandardMaterial({ map: t, roughness: .75, metalness: 0 }), { key: 'plate' }), g = new THREE.PlaneGeometry(.27, .10, 6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / .135) ** 2) * .022); g.computeVertexNormals(); return plate = { g, m };
}
export class Crowd {
  constructor(ctx) { this.c = ctx; this.men = new Map(); this.list = []; this.t = 0; this.clip = new Map(); }
  get cast() { return this.kit ||= this.c.bodies.get(this.c.me.id)?.cast; }
  body(id) { return this.men.get(id)?.b || this.c.bodies.get(id); }
  make(n) {
    const b = new Runner(this.cast, { person: lookOf(n.i) }, false, FINE[this.c.set.get('chars')] * .8); this.c.view.scene.add(b.root); const o = { n, b, skip: 0, seen: 0, bar: 0 }; this.men.set(n.id, o);
    if (n.role === 'officer') b.ready.then(() => { if (!b.model) return; const { g, m } = badge(); b.root.updateMatrixWorld(true); const s = b.b.Spine2, inv = new THREE.Matrix4().copy(s.matrixWorld).invert(); for (const [y, z, r] of [[1.30, -.205, Math.PI], [1.27, .205, 0]]) { const e = new THREE.Mesh(g, m); e.applyMatrix4(new THREE.Matrix4().makeRotationY(r).setPosition(0, y, z).premultiply(b.root.matrixWorld).premultiply(inv)); s.add(e); } }); return o;
  }
  drop(id) { const o = this.men.get(id); if (!o) return; this.c.view.scene.remove(o.b.root); o.b.dispose(); this.men.delete(id); }
  /** Copies what the simulation knows about a fighter to the body that shows it. */
  dress(b, r, p, own) {
    const T = this.c.sim.time; b.gear = r.car || r.ko ? null : p?.w || null; if (own) return; b.aiming = !!p?.aim; b.aimYaw = null; b.aimPitch = 0;
  }
  frame(dt, k) {
    const { sim, view, set, bodies, me } = this.c, C = sim.sys.city, cam = view.camera.position, far = REACH[set.get('chars')] || 85, cs = set.get('charShadow'); this.t += dt; if (!this.cast) return;
    for (const [id, b] of bodies) { const r = sim.get(id); if (!r) continue; const p = C.men.get(id); this.dress(b, r, p, r === me); const vx = r.x - r.px, vz = r.z - r.pz, a = r.dir; b.strafe = r.speed > .4 && Math.hypot(vx, vz) > .008 ? wrap(Math.atan2(vx, vz) - a) : 0; if (!!r.ko !== b.down) { b.fall(!!r.ko, b.hard); b.hard = false; } if (b.aiming || b.hot > 0) b.head = 0; }
    for (const n of C.folk.up) {
      const x = lerp(n.px, n.x, k), y = lerp(n.py, n.y, k), z = lerp(n.pz, n.z, k), d = Math.hypot(x - cam.x, z - cam.z), had = this.men.get(n.id); if (d > far + (had ? 6 : 0)) { if (had) had.b.root.visible = false; continue; } const o = had || this.make(n), b = o.b; o.seen = this.t; o.d = d; o.skip += dt;
      b.root.position.set(x, y, z); b.root.rotation.set(0, n.pdir + wrap(n.dir - n.pdir) * k, 0); b.root.visible = true; if (o.skip < (d < 22 ? 0 : d < 45 ? .03 : .08)) continue; const down = n.st === 3; b.gear = n.arm || (n.st === 4 ? 'fists' : null); b.aiming = n.st === 4; b.aimYaw = null; b.hands = n.st === 5; const vx = n.x - n.px, vz = n.z - n.pz; b.strafe = n.speed > .4 && Math.hypot(vx, vz) > .008 ? wrap(Math.atan2(vx, vz) - n.dir) : 0; if (down !== b.down) { b.fall(down, b.hard); b.hard = false; }
      if (n.st === 4) { const f = this.aimAt(n); b.aimPitch = f; } b.update(o.skip, { speed: down ? 0 : n.speed || 0, yaw: n.yaw || 0, slope: 0, tool: 'hands', look: 0, d, ground: d < 16 ? (u, w) => sim.floorAt(u, w, n.y + .6) : null }); b.shadow(cs === 'all' ? d < 45 : cs === 'near' && d < 18); o.skip = 0;
    }
    for (const [id, o] of this.men) { if (!o.n.on) { o.b.root.visible = false; if (this.t - o.seen > KEEP) this.drop(id); } }
  }
  aimAt(n) { const { me } = this.c, d = Math.hypot(me.x - n.x, me.z - n.z); return d < 60 ? Math.atan2(me.y - n.y, Math.max(2, d)) : 0; }
}
export { KEYS, PEOPLE };
