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
import { makeWorker, textureArray, texture, geometries, meshes } from '../assets.js';
const K = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], G = ['grass', 'dirt', 'forest', 'rock'];

export class View {
  constructor(canvas, set) {
    this.canvas = canvas; this.s = set; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.info.autoReset = false; this.gl = r.getContext(); this.samples = this.gl.getParameter(this.gl.MAX_SAMPLES) || 4; this.aniso = r.capabilities.getMaxAnisotropy();
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, .2, 9000); this.scale = 1; this.dir = new THREE.Vector3(); this.foc = new THREE.Vector3(); this.tk = 0; makeNoise(); const e = this.gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = e ? this.gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown GPU';
  }
  async load(step) {
    const an = Math.min(this.s.get('aniso'), this.aniso), work = this.work = makeWorker(), t = (p, o) => step(texture(p, o)); this.texSize = this.s.get('tex');
    const [ga, gn, ka, kn, trees, rocks, pg, props, leaf, leafN, bark, barkN, flora, pa, pn, map] = await Promise.all([step(this.ground('a')), step(this.ground('n')), step(textureArray(K.map(i => `kit/${i}_a.webp`), 512, an)), step(textureArray(K.map(i => `kit/${i}_n.webp`), 512, Math.min(4, an))), step(geometries('env/trees.glb')), step(meshes('props/rocks.glb')), step(geometries('env/props.glb')), step(meshes('props/props.glb')), t('env/leaf_a.webp'), t('env/leaf_n.webp', { srgb: false }), t('env/bark_a.webp', { repeat: true, aniso: an }), t('env/bark_n.webp', { srgb: false, repeat: true }), t('env/flora_a.webp', { flip: true }), t('env/props_a.webp', { aniso: an }), t('env/props_n.webp', { srgb: false }), step(work('map', [512]))]);
    this.a = { ground: { a: ga, n: gn }, kit: kitMaterial(ka, kn), kitTex: [ka, kn], trees, rocks, pg, props, leaf, leafN, bark, barkN, flora, old: oldMaterial(pa, pn), plain: [bark, barkN, pa, pn] }; const c = this.map = Object.assign(document.createElement('canvas'), { width: map.N, height: map.N }); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(map.px.buffer || map.px), map.N, map.N), 0, 0);
  }
  ground(k) { return textureArray(G.map(l => `env/${l}_${k}.webp`), this.s.get('tex'), Math.min(this.s.get('aniso'), this.aniso, k === 'a' ? 16 : 4)); }
  /** Connects the picture to a running world. */
  attach(sim) {
    this.sim = sim; const a = this.a, S = this.scene, r = this.renderer, rock = Object.fromEntries(a.rocks.map(m => [m.name, m.geometry])); this.sky = new Atmosphere(r, S); this.win = new Window(r, sim, this.work, id => colorOf(sim.get(id)) ? (sim.get(id)?.color || 1) - 1 : 0); this.structs = new Structures(S, sim, { kit: a.kit }); this.win.mask = (x, z, d) => this.structs.mask(x, z, d);
    this.terrain = new Terrain(S, (x, z, s) => this.work('chunk', [x, z, s]), a.ground, sim.g); this.trees = new Trees(S, r, sim, { ...a.trees, ...rock }, { leaf: a.leaf, leafN: a.leafN, bark: a.bark, barkN: a.barkN, rock: a.rocks[0].material }); this.props = new Props(S, sim, a.props, { geo: a.pg, mat: a.old }); this.grass = new Grass(S); this.flora = new Flora(S, a.flora); this.water = new Water(S); this.post = new Post(r); this.fx = new Particles(S); this.rain = new Rain(S); this.pulses = new Pulses(); this.border = new Border(sim); this.ghost = new Ghost(S, sim); this.blocks = new BlockView(S, sim, a.kit); this.balls = new Balls(S, sim); this.rubble = new Rubble(S, sim); this.loose = new Loose(S, sim); this.cars = new Cars(S, sim); this.animals = new Animals(S, sim); this.structs.lamps.push(...this.props.lamps); this.apply(['all']);
  }
  // ---- settings
  unsupported(id) { if (id === 'aa') return v => (v === 'msaa8' && this.samples < 8) || (v === 'msaa4' && this.samples < 4) ? `This device supports up to MSAA ${this.samples}×.` : null; if (id === 'aniso') return v => v > this.aniso ? `This device supports up to ${this.aniso}× filtering.` : null; if (id === 'shadow') return v => v > this.renderer.capabilities.maxTextureSize ? 'Too large for this device.' : null; return null; }
  get msaa() { const a = this.s.get('aa'); return a.startsWith('msaa') ? Math.min(+a.slice(4), this.samples) : 0; }
  apply(ch) {
    if (!this.sim) return; const v = this.s.v, all = ch.includes('all'), has = (...k) => all || k.some(i => ch.includes(i)), calm = v.calm;
    if (has('shadow', 'shadowDist')) this.sky.setShadow(v.shadow, v.shadowDist); if (has('grass', 'grassDist')) this.grass.set(Math.round(21000 * v.grass), v.grassDist, v.grass < .4 ? 7 : v.grass < .8 ? 10 : 12); if (has('plants', 'view', 'aa')) this.flora.set(Math.round(8500 * v.plants), Math.min(90, 34 + 30 * v.plants), this.msaa > 0); if (has('aa', 'trees', 'view', 'shadow', 'ground', 'env')) this.trees.setQuality({ a2c: this.msaa > 0, treeShadow: v.shadow > 0, lod: .45 + .4 * v.ground, view: v.view, density: v.trees }); if (has('ground')) this.terrain.k = v.ground;
    if (has('chars')) this.cars.level = this.animals.level = v.chars;
    if (has('view', 'env')) { this.structs.view = v.view * v.env; this.structs.lp = null; this.props.last.x = 1e9; } if (has('water', 'reflect')) this.water.setQuality({ reflect: v.reflect, fine: v.water === 'full' }); U.uWind.value.z = v.sway ? 1 : 0; U.uCloudQ.value = { off: 0, simple: 1, full: 2 }[v.clouds]; U.uSubtle.value = v.tint; this.boost = v.view < 350 ? 1 : 0;
    if (has('bloom', 'ao', 'dof', 'mblur', 'grade', 'aa', 'calm')) { Object.assign(this.post.o, { bloom: v.bloom, ao: v.ao, dof: v.dof, mb: calm ? 0 : v.mblur, fxaa: v.aa === 'fxaa', grade: v.grade }); this.resize(true); } if (has('scale', 'saver')) this.resize();
    if (!all && has('tex')) this.reloadGround(); if (!all && has('aniso')) { const n = Math.min(v.aniso, this.aniso); for (const t of [this.a.ground.a, this.a.ground.n, ...this.a.kitTex, ...this.a.plain]) { t.anisotropy = n; t.needsUpdate = true; } }
  }
  async reloadGround() { const size = this.s.get('tex'); if (this.loading) { this.again = true; return; } this.loading = true; try { const [a, n] = await Promise.all([this.ground('a'), this.ground('n')]), u = this.terrain.mat.userData.uniforms; u.uGA.value.dispose(); u.uGN.value.dispose(); u.uGA.value = this.a.ground.a = a; u.uGN.value = this.a.ground.n = n; this.texSize = size; } finally { this.loading = false; if (this.again) { this.again = false; this.reloadGround(); } } }
  resize(force) {
    const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1, k = dpr * this.s.get('scale') * this.scale * (this.s.get('saver') ? .8 : 1), max = Math.min(4096, this.renderer.capabilities.maxTextureSize), f = Math.min(1, max / (Math.max(w, h) * k)), a = Math.max(2, Math.round(w * k * f)), b = Math.max(2, Math.round(h * k * f)); if (!force && a === this.W && b === this.H) return; this.W = a; this.H = b;
    this.renderer.setPixelRatio(1); this.renderer.setSize(a, b, false); this.post.resize(a, b, this.msaa); this.aspect();
  }
  aspect() { const c = this.camera, w = innerWidth, h = innerHeight; c.aspect = w / h; const f = this.s.get('fov'); c.fov = (w < h ? Math.min(82, f + 6) : f - 4) + (this.kick?.() || 0); c.updateProjectionMatrix(); this.fx.uH.value = this.H / (2 * Math.tan(c.fov * Math.PI / 360)); }
  // ---- world changes
  touch(b) { if (!b) return; this.terrain.touch(b); this.win.touch(b); }
  box(s, m = 2) { const X = s.pts.map(p => p[0]), Z = s.pts.map(p => p[1]); return { x0: Math.min(...X) - m, x1: Math.max(...X) + m, z0: Math.min(...Z) - m, z1: Math.max(...Z) + m }; }
  built(s, pad) { this.structs.mark(s); this.touch(pad || this.box(s)); }
  /** Fraction of nearby land that is ready to be shown. */
  prepare(x, z) { this.terrain.update(x, z); this.win.update(x, z); this.trees.update({ x, y: 0, z }, 6); return (this.win.ready ? .5 : 0) + (this.terrain.pending.size ? 0 : .5); }
  // ---- frame
  frame(dt, me, focus) {
    const c = this.camera, v = this.s.v, cam = c.position; c.getWorldDirection(this.dir); const R = v.shadowDist || 30; this.foc.set(me.x + this.dir.x * R * .5, me.y, me.z + this.dir.z * R * .5); this.sky.update(dt, this.foc); this.pulses.update(dt); if (this.tk++ % 10 === 0) this.terrain.update(cam.x, cam.z); this.win.update(cam.x, cam.z); this.structs.update(dt, cam, this.sky.night); this.structs.light(me, this.sky.night, this.blocks.lamps); this.blocks.update(cam, v.view * v.env); this.rubble.update(dt); this.loose.update(cam); this.border.update(dt, cam, this.dir, this.fx, v.calm ? 0 : v.parts, id => colorOf(this.sim.get(id))?.glow); this.trees.animate(dt); this.trees.update(cam, 2); this.props.update(cam, v.view * v.env, false); this.grass.update(cam, this.dir); this.flora.update(cam, this.dir); this.water.mist(this.fx, cam, dt, v.parts); this.rain.update(cam, this.sky.rain > 0, Math.min(1, v.parts)); this.fx.flush();
    const r = this.renderer; r.info.reset(); r.toneMappingExposure = this.sky.exposure * .56; this.water.reflect(r, c, [this.grass.mesh, this.flora.mesh, this.fx.m, this.rain.m, this.ghost.m, this.blocks.ghost, this.blocks.line, ...Object.keys(this.trees.near).filter(k => k.includes('0')).map(k => this.trees.near[k])]); this.post.render(this.scene, c, this.sky.exposure, focus, dt);
  }
}
