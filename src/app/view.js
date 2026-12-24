// The rendered world: owns the WebGL renderer, everything drawn, and turns graphics settings into real changes.
import * as THREE from 'three';
import { U, colorOf, makeNoise } from '../render/shared.js';
import { Atmosphere } from '../render/atmosphere.js';
import { Terrain } from '../render/terrain.js';
import { Grass, Flora, Trees } from '../render/vegetation.js';
import { Structures, Props, Ghost, kitMaterial, oldMaterial } from '../render/structures.js';
import { Water } from '../render/water.js';
import { Post } from '../render/post.js';
import { Particles, Rain, Pulses, Border } from '../render/effects.js';
import { BlockView } from '../render/blocks.js';
import { Balls, Rubble, Loose } from '../render/toys.js';
import { Cars } from '../render/cars.js';
import { Animals } from '../render/animals.js';
import { Window } from '../render/window.js';
import { shadowsDepthOnly } from './gpu.js';
import { Holds } from '../render/holds.js';
import { makeWorker, textureArray, texture, geometries, meshes } from '../assets.js';
const K = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], G = ['grass', 'dirt', 'forest', 'rock', 'pebbles', 'scree'], B = [0, 1, 2, 3, 4, 5, 6];

export class View {
  constructor(canvas, set) {
    this.canvas = canvas; this.s = set; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' }); const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.info.autoReset = false; shadowsDepthOnly(r); this.gl = r.getContext(); this.samples = this.gl.getParameter(this.gl.MAX_SAMPLES) || 4; this.aniso = r.capabilities.getMaxAnisotropy();
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, .2, 9000); this.scale = 1; this.gpuMs = 0; this.fr = new THREE.Frustum(); this.pv = new THREE.Matrix4(); this.sh = { x: 1e9, y: 0, z: 0, n: 0, d: new THREE.Vector3(), dx: 0, dz: 0 }; this.dir = new THREE.Vector3(); this.foc = new THREE.Vector3(); this.tk = 0; makeNoise(); this.tq = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); const e = this.gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = e ? this.gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown GPU';
  }
  async load(step) {
    const an = Math.min(this.s.get('aniso'), this.aniso), work = this.work = makeWorker(), t = (p, o) => step(texture(p, o)); this.texSize = this.s.get('tex');
    const [ga, gn, ka, kn, trees, wild, rocks, pg, props, leaf, leafN, bark, barkN, flora, pa, pn, map] = await Promise.all([step(this.ground('a')), step(this.ground('n')), step(textureArray(K.map(i => `kit/${i}_a.webp`), 512, an)), step(textureArray(K.map(i => `kit/${i}_n.webp`), 512, Math.min(4, an))), step(geometries('env/trees.glb')), step(geometries('env/wild.glb')), step(meshes('props/rocks.glb')), step(geometries('env/props.glb')), step(meshes('props/props.glb')), t('env/leaf_a.webp'), t('env/leaf_n.webp', { srgb: false }), step(textureArray(B.map(i => `env/bark${i}_a.webp`), 512, an)), step(textureArray(B.map(i => `env/bark${i}_n.webp`), 512, Math.min(4, an))), t('env/flora_a.webp', { flip: true }), t('env/props_a.webp', { aniso: an }), t('env/props_n.webp', { srgb: false }), step(work('map', [512]))]);
    this.a = { ground: { a: ga, n: gn }, kit: kitMaterial(ka, kn), kitTex: [ka, kn], trees, wild, rocks, pg, props, leaf, leafN, bark, barkN, flora, old: oldMaterial(pa, pn), plain: [bark, barkN, pa, pn] }; const c = this.map = Object.assign(document.createElement('canvas'), { width: map.N, height: map.N }); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(map.px.buffer || map.px), map.N, map.N), 0, 0);
  }
  ground(k) { return textureArray(G.map(l => `env/${l}_${k}.webp`), this.s.get('tex'), Math.min(this.s.get('aniso'), this.aniso, k === 'a' ? 16 : 4)); }
  /** Connects the picture to a running world. */
  attach(sim) {
    /* whoever is out of sight keeps their fifty bones where they are */ this.scene.updateMatrixWorld = function (force) { for (const c of this.children) if (c.visible || force) c.updateMatrixWorld(force); }; /* once a frame in frame(), not again for the mirror and the picture */ this.scene.matrixWorldAutoUpdate = false;
    this.sim = sim; const a = this.a, S = this.scene, r = this.renderer, rock = Object.fromEntries(a.rocks.map(m => [m.name, m.geometry])); this.sky = new Atmosphere(r, S); this.win = new Window(r, sim, this.work, id => colorOf(sim.get(id)) ? (sim.get(id)?.color || 1) - 1 : 0); this.structs = new Structures(S, sim, { kit: a.kit }); this.win.mask = (x, z, d) => this.structs.mask(x, z, d);
    this.terrain = new Terrain(S, (x, z, s) => this.work('chunk', [x, z, s]), a.ground, sim.g); this.trees = new Trees(S, r, sim, { ...a.trees, ...rock, wild: a.wild }, { leaf: a.leaf, leafN: a.leafN, bark: [a.bark, a.barkN], rock: a.rocks[0].material }, this.work); this.props = new Props(S, sim, a.props, { geo: a.pg, mat: a.old }); this.grass = new Grass(S, sim.g); this.flora = new Flora(S, a.flora, sim.g); this.water = new Water(S); this.post = new Post(r); this.fx = new Particles(S); this.rain = new Rain(S); this.pulses = new Pulses(); this.border = new Border(sim); this.ghost = new Ghost(S, sim); this.blocks = new BlockView(S, sim, a.kit); this.balls = new Balls(S, sim); this.rubble = new Rubble(S, sim); this.loose = new Loose(S, sim); this.cars = new Cars(S, sim); this.animals = new Animals(S, sim); this.structs.lamps.push(...this.props.lamps); this.holds = new Holds(this); this.apply(['all']); const late = () => this.warmed && this.warm(); /* what arrives after the start screen */
    this.animals.ready?.then(() => { const G = new THREE.Group(); G.visible = false; G.add(...this.animals.stock()); this.scene.add(G); return late(); }); this.holds.ready?.then(late); this.cars.ready?.then(late);
  }
  // ---- settings
  unsupported(id) { if (id === 'aa') return v => (v === 'msaa8' && this.samples < 8) || (v === 'msaa4' && this.samples < 4) ? `This device supports up to MSAA ${this.samples}×.` : null; if (id === 'aniso') return v => v > this.aniso ? `This device supports up to ${this.aniso}× filtering.` : null; if (id === 'shadow') return v => v > this.renderer.capabilities.maxTextureSize ? 'Too large for this device.' : null; return null; }
  get msaa() { const a = this.s.get('aa'); return a.startsWith('msaa') ? Math.min(+a.slice(4), this.samples) : 0; }
  apply(ch) {
    if (!this.sim) return; const v = this.s.now, all = ch.includes('all'), has = (...k) => all || k.some(i => ch.includes(i)), calm = v.calm;
    if (has('shadow', 'shadowDist')) { this.sky.setShadow(v.shadow, v.shadowDist); this.sh.force = true; } if (has('grass', 'grassDist')) this.grass.set(275 * v.grass, v.grassDist); if (has('plants')) this.flora.set(Math.round(8500 * v.plants), Math.min(90, 34 + 30 * v.plants)); if (has('trees', 'view', 'shadow', 'ground', 'env')) this.trees.setQuality({ treeShadow: v.shadow > 0, lod: v.ground < 1 ? .22 + .35 * v.ground : .45 + .4 * v.ground, view: v.view, density: v.trees }); if (has('ground')) { this.terrain.k = v.ground; this.terrain.soft = v.ground < 1 ? 2.2 : v.ground < 1.3 ? 1.4 : 1; }
    this.sh.force = true; if (has('chars')) this.cars.level = this.animals.level = v.chars;
    if (has('view', 'env')) { this.structs.view = v.view * v.env; this.structs.lp = null; this.props.last.x = 1e9; } if (has('water', 'reflect')) this.water.setQuality({ reflect: v.reflect, fine: v.water === 'full' }); this.sky.sway = v.sway ? 1 : 0; U.uCloudQ.value = { off: 0, simple: 1, full: 2 }[v.clouds]; U.uSubtle.value = v.tint; this.boost = v.view < 350 ? 1 : 0;
    if (has('bloom', 'ao', 'dof', 'mblur', 'grade', 'aa', 'calm')) { Object.assign(this.post.o, { bs: v.ao ? 1 : 2, bloom: v.bloom, ao: v.ao, dof: v.dof, mb: calm ? 0 : v.mblur, fxaa: v.aa === 'fxaa', grade: v.grade }); this.resize(true); } if (has('scale', 'saver')) this.resize();
    if (!all && has('tex')) this.reloadGround(); if (!all && has('aniso')) { const n = Math.min(v.aniso, this.aniso); for (const t of [this.a.ground.a, this.a.ground.n, ...this.a.kitTex, ...this.a.plain]) { t.anisotropy = n; t.needsUpdate = true; } }
  }
  async reloadGround() { const size = this.s.get('tex'); if (this.loading) { this.again = true; return; } this.loading = true; try { const [a, n] = await Promise.all([this.ground('a'), this.ground('n')]), u = this.terrain.mat.userData.uniforms; u.uGA.value.dispose(); u.uGN.value.dispose(); u.uGA.value = this.a.ground.a = a; u.uGN.value = this.a.ground.n = n; this.texSize = size; } finally { this.loading = false; if (this.again) { this.again = false; this.reloadGround(); } } }
  resize(force) {
    const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1, k = dpr * this.s.get('scale') * this.scale * (this.s.get('saver') ? .8 : 1), max = Math.min(4096, this.renderer.capabilities.maxTextureSize), f = Math.min(1, max / (Math.max(w, h) * k)), a = Math.max(2, Math.round(w * k * f)), b = Math.max(2, Math.round(h * k * f)); if (!force && a === this.W && b === this.H) return; this.W = a; this.H = b;
    const q = 1 / this.scale, A = Math.min(max, Math.round(a * q)), B = Math.min(max, Math.round(b * q)), z = this.renderer.getSize(new THREE.Vector2()); this.renderer.setPixelRatio(1); if (z.x !== A || z.y !== B) this.renderer.setSize(A, B, false); /* the canvas keeps its size while the picture behind it changes */ this.post.resize(a, b, this.msaa); this.aspect();
  }
  aspect() { const c = this.camera, w = innerWidth, h = innerHeight; c.aspect = w / h; const f = this.s.get('fov'); c.fov = (w < h ? Math.min(82, f + 6) : f - 4) + (this.kick?.() || 0); c.updateProjectionMatrix(); this.fx.uH.value = this.H / (2 * Math.tan(c.fov * Math.PI / 360)); }
  // ---- world changes
  touch(b) { if (!b) return; this.terrain.touch(b); this.win.touch(b); }
  box(s, m = 2) { const X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]); return { x0: Math.min(...X) - m, x1: Math.max(...X) + m, z0: Math.min(...Z) - m, z1: Math.max(...Z) + m }; }
  built(s, pad) { this.structs.mark(s); this.touch(pad || this.box(s)); }
  /** Fraction of nearby land that is ready to be shown. */
  prepare(x, z) { this.terrain.update(x, z); this.win.update(x, z); this.trees.update({ x, y: 0, z }, 6); return (this.win.ready ? .4 : 0) + (this.terrain.pending.size ? 0 : .4) + (this.trees.ready ? .2 : 0); }
  /** Builds every shader behind the start screen, also those needed only later: the ground with holes, smoothing, things out of sight. */
  async warm() {
    this.warmed = true; await this.blocks.ready; const r = this.renderer, was = r.getRenderTarget(), B = this.terrain.batch, P = this.post, wait = []; r.setRenderTarget(P.rt);
    try {
      wait.push(r.compileAsync(this.scene, this.camera)); if (B) { const q = new THREE.Mesh(B.geometry, this.terrain.dugMat); q.receiveShadow = true; wait.push(r.compileAsync(q, this.camera, this.scene)); }
      if (this.blocks.mats) { const G = new THREE.Group(), g = this.blocks.sample(); for (const k in this.blocks.mats) { const q = new THREE.Mesh(g, this.blocks.mats[k]); q.receiveShadow = true; G.add(q); } wait.push(r.compileAsync(G, this.camera, this.scene)); }
      const m = P.tri.material; for (const [k, t] of [['down', P.rt], ['upm', P.rt], ['fin', P.rt], ['fin', null], ['fxaa', null]]) { P.tri.material = P[k]; r.setRenderTarget(t); wait.push(r.compileAsync(P.sc, P.cam)); } P.tri.material = m;
    } finally { r.setRenderTarget(was); }
    // textures too: whatever is behind the camera now would otherwise be sent in the very frame somebody turns around
    const T = new Set(), add = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && t.image) T.add(t); };
    this.scene.traverse(o => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { for (const k in m) add(m[k]); for (const k in m.userData.uniforms) add(m.userData.uniforms[k].value); } });
    let t0 = performance.now(); for (const t of T) { r.initTexture(t); if (performance.now() - t0 > 30) { await new Promise(ok => setTimeout(ok)); t0 = performance.now(); } }
    await Promise.race([Promise.allSettled(wait), new Promise(ok => setTimeout(ok, 8000))]); // a slow device goes on and builds the rest in play
  }
  // ---- frame
  frame(dt, me, focus) {
    const c = this.camera, v = this.s.now, cam = c.position; c.getWorldDirection(this.dir); const R = v.shadowDist || 30; this.foc.set(me.x + this.dir.x * R * .5, me.y, me.z + this.dir.z * R * .5); this.sky.update(dt, this.foc); this.water.flow(dt, cam, cam.y < 0 && this.sim.g.raw(cam.x, cam.z) < cam.y); this.pulses.update(dt); if (this.tk++ % 10 === 0) this.terrain.update(cam.x, cam.z); this.win.update(cam.x, cam.z); this.structs.update(dt, cam, this.sky.night); this.holds.frame(dt, c); this.structs.light(me, this.sky.night, this.blocks.lamps); this.blocks.update(cam, v.view * v.env); this.rubble.update(dt); this.loose.update(cam); this.border.update(dt, cam, this.dir, this.fx, v.calm ? 0 : v.parts, id => colorOf(this.sim.get(id))?.glow); this.trees.animate(dt); c.updateMatrixWorld(); const fr = this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), fast = dt < .0145, mirror = this.water.plan(c, fast); this.trees.update(cam, 2); this.trees.cull(fr, mirror); this.props.update(cam, v.view * v.env); this.props.cull(fr, mirror); this.grass.update(cam, this.dir, fr); this.flora.update(cam, this.dir, fr); this.water.mist(this.fx, cam, dt, v.parts); this.rain.update(cam, this.sky.rain > 0, Math.min(1, v.parts)); this.fx.flush();
    const r = this.renderer; r.info.reset(); r.toneMappingExposure = this.sky.exposure * .56; r.shadowMap.autoUpdate = this.shadows(dt, fast, v); const T = this.timer(); this.scene.updateMatrixWorld(); if (mirror) { this.terrain.mirror(true); this.water.reflect(r, c, this.small(me)); this.terrain.mirror(false); } this.post.render(this.scene, c, this.sky.exposure, focus, dt); if (T) this.gl.endQuery(this.tq.TIME_ELAPSED_EXT);
  }
  /** True when the shadow map has to be drawn again: every second frame, every frame only when the picture is slower than 38 a second (standing things keep their shadow in place anyway), rarely while nothing moves. */
  shadows(dt, fast, v) {
    if (!v.shadow) return false; const s = this.sh, f = this.foc, S = U.uSunDir.value, p = this.camera.position, m = Math.hypot(f.x - s.x, f.y - s.y, f.z - s.z), sun = S.distanceToSquared(s.d) > 1e-9, still = m < .001 && !sun && s.cx === p.x && s.cz === p.z; s.cx = p.x; s.cz = p.z; s.n++; if (s.force) s.n = 99; else if (s.n < (still ? 3 : dt < .026 ? 2 : 1)) return false;
    s.n = 0; s.force = false; if (sun || this.trees.stale || this.dir.x * s.dx + this.dir.z * s.dz < .97 * Math.hypot(this.dir.x, this.dir.z) * Math.hypot(s.dx, s.dz) || Math.hypot(f.x - s.x0, f.z - s.z0) > 1.5 || s.R !== v.shadowDist) { this.trees.stale = false; this.trees.shade(f, v.shadowDist, S, p, this.dir); this.props.shade(f, v.shadowDist, S); s.dx = this.dir.x; s.dz = this.dir.z; s.x0 = f.x; s.z0 = f.z; s.R = v.shadowDist; } s.x = f.x; s.y = f.y; s.z = f.z; s.d.copy(S); return true;
  }
  /** What a reflection can do without: grass, plants, sparks, loose things, animals and everybody who is not close by, and houses too far away to be more than a dot in the ripples. */
  small(me) { const l = [this.grass.mesh, this.flora.mesh, this.fx.m, this.rain.m, this.ghost.m, this.blocks.ghost, this.blocks.line, this.loose.m, this.rubble.m]; for (const o of this.scene.children) if (o.isGroup && (o.position.x || o.position.z) && Math.hypot(o.position.x - me.x, o.position.z - me.z) > 9) l.push(o); for (const s of this.props.sets) if (s.R < 200 || s.near < 45) for (const L of s.lv) l.push(...L); l.push(this.trees.many.nr.m, this.trees.many.nw.m, ...Object.values(this.loose.m)); for (const b of this.animals.map.values()) l.push(b.root); const p = this.camera.position; for (const o of this.structs.group.children) { const b = o.geometry.boundingSphere, q = o.position; if (b && Math.hypot(b.center.x + q.x - p.x, b.center.z + q.z - p.z) - b.radius > 90) l.push(o); } for (const o of this.holds.list) if (o.root) { if (Math.hypot(o.x - p.x, o.z - p.z) > 150) l.push(o.root); else for (const m of o.root.children) if (m.material !== o.mat.solid) l.push(m); } return l; }
  /** Time the graphics chip needs for one frame, where the browser tells: one sample every eighth frame. */
  timer() {
    const g = this.gl, e = this.tq; if (!e) return false; if (this.tqs) { if (!g.getQueryParameter(this.tqs, g.QUERY_RESULT_AVAILABLE)) return false; const ms = g.getQueryParameter(this.tqs, g.QUERY_RESULT) / 1e6; if (!g.getParameter(e.GPU_DISJOINT_EXT) && ms > 0 && ms < 400) this.gpuMs += (ms - this.gpuMs) * (this.gpuMs ? .25 : 1); g.deleteQuery(this.tqs); this.tqs = null; }
    if (this.tk % 8) return false; this.tqs = g.createQuery(); g.beginQuery(e.TIME_ELAPSED_EXT, this.tqs); return true;
  }
}
