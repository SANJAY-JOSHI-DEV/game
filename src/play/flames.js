// Fire you can see and hear: flames, a warm pool of light, smoke and sparks at the camp fires near the player,
// and the crackle of the nearest burning fire or furnace. A few sprites, all made once and reused.
import * as THREE from 'three';
import { INFO } from '../core/blocks.js';

const N = 4, C = new THREE.Color(), rnd = () => Math.random() - .5;
function glow(stops, sx = 1) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.scale(sx, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, 31); for (const [k, v] of stops) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(-32 / sx, -32, 64 / sx, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class FlameView {
  constructor(ctx) { this.c = ctx; this.t = 0; this.near = []; this.acc = 0; this.on = false; this.heard = { campfire: 0, furnace: 0 }; }
  event() {}
  key() { return false; }
  start() {
    if (this.on) return; this.on = true; const s = this.c.view.scene, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const tongue = glow([[0, 'rgba(255,246,200,1)'], [.3, 'rgba(255,170,50,.9)'], [.7, 'rgba(235,80,10,.35)'], [1, 'rgba(200,40,0,0)']], .6), disc = glow([[0, 'rgba(255,170,80,.55)'], [.5, 'rgba(255,130,40,.2)'], [1, 'rgba(255,110,20,0)']]), puff = glow([[0, 'rgba(255,255,255,.9)'], [.55, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]), flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    this.fires = Array.from({ length: N }, () => {
      const root = new THREE.Group(), l = [0, 1, 2].map(i => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: tongue, ...add })); e.center.set(.5, .15); e.position.set((i - 1) * .13, .1, i === 1 ? 0 : .06 * (i - 1)); e.renderOrder = 14; root.add(e); return e; });
      const pool = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: disc, polygonOffset: true, polygonOffsetFactor: -2, ...add })); pool.scale.setScalar(5); pool.position.y = .03; root.add(pool); const smoke = Array.from({ length: 5 }, () => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 })); e.renderOrder = 13; root.add(e); return e; }); root.visible = false; s.add(root); return { root, l, pool, smoke };
    });
  }
  /** Camp fires and working furnaces within 30 m, nearest first. */
  look() {
    const { me, sim, view } = this.c, out = { campfire: [], furnace: [] }; const boxes = sim.sys.craft.boxes;
    for (const l of view.blocks.lamps.values()) for (const [x, y, z] of l) { const d = Math.hypot(x - me.x, z - me.z); if (d > 30) continue; const b = sim.blocks.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (b && INFO[b.t].base === 'campfire') out.campfire.push({ x, y: y - .5, z, d }); }
    for (const [k, f] of boxes) if (f.type === 'furnace' && f.burn > 0) { const [x, y, z] = k.split(',').map(Number), d = Math.hypot(x + .5 - me.x, z + .5 - me.z); if (d < 30) out.furnace.push({ x: x + .5, y, z: z + .5, d }); }
    out.campfire.sort((a, b) => a.d - b.d); out.furnace.sort((a, b) => a.d - b.d); return out;
  }
  frame(dt) {
    if (!this.on) return; const { me, view, sound } = this.c; if (!me) return;
    if ((this.acc -= dt) <= 0) {
      this.acc = .4; const q = this.look(); this.near = q.campfire.slice(0, N);
      this.fires.forEach((f, i) => { const at = this.near[i]; f.root.visible = !!at; if (at) f.root.position.set(at.x, at.y, at.z); });
      for (const k of ['campfire', 'furnace']) { const at = q[k][0], v = at ? Math.round(Math.max(0, 1 - at.d / 18) * 100) / 100 : 0; if (v || this.heard[k]) sound.loops?.(k, v, at ? { x: at.x, z: at.z } : null); this.heard[k] = v; }
    }
    if (!this.near.length) return; this.t += dt; const night = view.sky.night || 0, T = this.t;
    this.near.forEach((at, i) => {
      const f = this.fires[i]; f.l.forEach((e, j) => { const k = 1 + Math.sin(T * 11 + j * 2.1 + i) * .16 + Math.sin(T * 23 + j * 4.7) * .1; e.scale.set(.36 * (j === 1 ? 1.25 : .9), (j === 1 ? .78 : .52) * k, 1); e.material.rotation = Math.sin(T * 6 + j) * .08; });
      f.pool.material.opacity = (.14 + night * .86) * (1 + Math.sin(T * 9 + i) * .08);
      if (at.d > 25) return; const P = view.fx;
      // smoke: a few soft sprites climbing and thinning, each starting again at the fire
      f.smoke.forEach((e, j) => { const u = (T * .32 + j / f.smoke.length + i * .13) % 1; e.position.set(Math.sin(u * 4 + j * 2) * .1 + u * u * .7, .8 + u * 1.9, Math.cos(u * 3 + j) * .1 + u * .15); e.scale.setScalar(.22 + u * .65); e.material.opacity = Math.min(1, u * 6) * (1 - u) * (.3 - night * .18); e.material.color.setScalar(.75 - night * .5); });
      if (Math.random() < dt * 3) P.emit(at.x + rnd() * .2, at.y + .4, at.z + rnd() * .2, rnd() * .6, 1.2 + Math.random(), rnd() * .6, .6, C.setRGB(1, .6, .18), 2.2, 0, .7 + Math.random() * .6, .025);
    });
  }
}
