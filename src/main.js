import * as THREE from 'three';
import { U, PLAYER, makeNoise } from './render/shared.js';
import { Atmosphere, TIMES } from './render/atmosphere.js';
import { Terrain } from './render/terrain.js';
import { Grass, Flora, Trees } from './render/vegetation.js';
import { Props } from './render/props.js';
import { Water } from './render/water.js';
import { Post } from './render/post.js';
import { TerritoryView, Trail, Particles } from './render/effects.js';
import { Runner } from './render/runner.js';
import { Sim, STEP, practiceBot, wrap } from './core/sim.js';
import { HALF, FIELD, lerp } from './core/world.js';
import { makeWorker, textureArray, texture, model, json, geometries } from './assets.js';
import { Input } from './input.js';
import { Hud, $, pct } from './hud.js';
import { Sound } from './audio.js';

const Q = {
  low: { px: 1.0, min: .6, msaa: 0, post: false, shadow: 1024, sr: 26, tex: 512, tufts: 4800, gr: 14, blades: 5, flora: 1500, fr: 32, lod: .62, k: 1.15, treeShadow: false, refl: false },
  medium: { px: 1.35, min: .62, msaa: 2, post: true, shadow: 1536, sr: 34, tex: 512, tufts: 11000, gr: 18, blades: 7, flora: 4200, fr: 46, lod: .8, k: 1.4, treeShadow: true, refl: false },
  high: { px: 1.8, min: .7, msaa: 4, post: true, shadow: 2048, sr: 44, tex: 1024, tufts: 20000, gr: 27, blades: 8, flora: 9000, fr: 64, lod: 1.1, k: 1.7, treeShadow: true, refl: true },
};
const params = new URLSearchParams(location.search);
const store = { get: k => { try { return localStorage.getItem('kabza.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kabza.' + k, v); } catch { /* private mode */ } } };
const opt = { q: params.get('q') || store.get('q') || 'auto', time: params.get('t') || store.get('time') || 'golden', who: params.get('who') || store.get('who') || 'male', col: +(params.get('col') || store.get('col') || 1), zoom: +(store.get('zoom') || 5.4) };
const S = { mode: 'load', shake: 0, hurt: 0, face: 0 };

function guess(gl) {
  const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '', a = +(/Adreno.*?(\d{3})/.exec(n) || [])[1], m = +(/Mali-G(\d+)/.exec(n) || [])[1];
  if (a) return a >= 730 ? 'high' : a >= 610 ? 'medium' : 'low'; if (m) return m >= 710 ? 'high' : m >= 57 && m !== 57 ? 'medium' : 'low'; if (/Apple|NVIDIA|Radeon/i.test(n)) return 'high'; return (navigator.deviceMemory || 4) >= 6 ? 'medium' : 'low';
}

async function boot() {
  const canvas = $('gl'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { throw new Error('इस ब्राउज़र में WebGL2 नहीं चल रहा। Chrome अपडेट करके दोबारा खोलें।'); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
  let level = Q[opt.q] ? opt.q : guess(renderer.getContext()), auto = !Q[opt.q], q = Q[level];
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .25, 9000); makeNoise();
  let n = 0; const tot = 19, step = p => p.then(v => { $('bar').style.width = (100 * ++n / tot) + '%'; return v; });
  const work = makeWorker(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), L = ['grass', 'dirt', 'forest', 'rock'];
  const ground = sz => Promise.all([textureArray(L.map(l => `env/${l}_a.webp`), sz, aniso), textureArray(L.map(l => `env/${l}_n.webp`), sz, 2)]);
  const [fd, items, ga, trees, rocks, leaf, bark, barkN, flora, male, female, mm, fm, pg, pa, pn, leafN] = await Promise.all([step(work('field')), step(work('props')), step(ground(q.tex)), step(geometries('env/trees.glb')), step(geometries('env/rocks.glb')), step(texture('env/leaf_a.webp')), step(texture('env/bark_a.webp', { repeat: true, aniso })), step(texture('env/bark_n.webp', { srgb: false, repeat: true })), step(texture('env/flora_a.webp', { flip: true })), step(model('char/male.glb')), step(model('char/female.glb')), step(json('char/male.json')), step(json('char/female.json')), step(geometries('env/props.glb')), step(texture('env/props_a.webp', { aniso })), step(texture('env/props_n.webp', { srgb: false })), step(texture('env/leaf_n.webp', { srgb: false }))]);
  const w = FIELD + 1, at = (x, z) => { const u = Math.min(FIELD - 1e-3, Math.max(0, x + HALF)), v = Math.min(FIELD - 1e-3, Math.max(0, z + HALF)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * w + i; return lerp(lerp(fd.H[k], fd.H[k + 1], f), lerp(fd.H[k + w], fd.H[k + w + 1], f), g); }; const field = { ...fd, at };
  const hh = new Uint16Array(w * w); for (let i = 0; i < hh.length; i++) hh[i] = THREE.DataUtils.toHalfFloat(fd.H[i]);
  const mkt = (d, f, t) => { const x = new THREE.DataTexture(d, w, w, f, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; }; U.uFieldH.value = mkt(hh, THREE.RedFormat, THREE.HalfFloatType); U.uFieldC.value = mkt(fd.C, THREE.RGBAFormat, THREE.UnsignedByteType);
  const arr = { a: ga[0], n: ga[1] }, sky = new Atmosphere(renderer, scene), terrain = new Terrain(scene, (x, z, s) => work('chunk', [x, z, s]), arr), gu = terrain.mat.userData.uniforms;
  const forest = new Trees(scene, renderer, items, { ...trees, ...rocks }, { leaf, leafN, bark, barkN, ground: gu }), props = new Props(scene, pg, pa, pn, at), grass = new Grass(scene), plants = new Flora(scene, flora), water = new Water(scene), post = new Post(renderer), fx = new Particles(scene), sound = new Sound(), hud = new Hud(field);
  const gltf = { male: [male, mm], female: [female, fm] };

  // ---- match state
  let sim, view, bodies = new Map(), trails = new Map(), me, mine; const cam = { yaw: Math.PI, pos: new THREE.Vector3(), look: new THREE.Vector3(), dist: opt.zoom, first: true };
  function match() {
    for (const b of bodies.values()) scene.remove(b.root); for (const t of trails.values()) { scene.remove(t.mesh); t.g.dispose(); } bodies.clear(); trails.clear();
    sim = new Sim(field, items); const id = opt.col, rid = id === 3 ? 2 : 3; me = sim.add(id, 0, 0, Math.PI * .5); const o = [33, -30]; const foe = sim.add(rid, o[0], o[1], 0, practiceBot(o)); foe.idle = true; const b = foe.bot; foe.bot = (r, s) => { r.moving = me.moving || s.time > 1e8; if (r.moving) b(r, s); };
    for (const r of sim.runners) { const k = r === me ? opt.who : opt.who === 'male' ? 'female' : 'male', body = new Runner(gltf[k][0], gltf[k][1], PLAYER[r.id - 1]); scene.add(body.root); bodies.set(r.id, body); trails.set(r.id, new Trail(scene, PLAYER[r.id - 1], at)); }
    view = new TerritoryView(sim); hud.land(sim.t.owner); mine = bodies.get(me.id); U.uRunCol.value.copy(PLAYER[me.id - 1].glow); document.documentElement.style.setProperty('--me', PLAYER[me.id - 1].css); cam.first = true; cam.yaw = me.dir;
  }

  // ---- quality
  let W = 0, H = 0, scale = 1;
  function resize(force) {
    const pw = innerWidth, ph = innerHeight, px = Math.min(devicePixelRatio || 1, q.px) * scale, a = Math.max(2, Math.round(pw * px)), b = Math.max(2, Math.round(ph * px)); if (a === W && b === H && !force) return; W = a; H = b;
    if (q.post) { renderer.setPixelRatio(1); renderer.setSize(Math.round(pw * Math.min(devicePixelRatio || 1, q.px)), Math.round(ph * Math.min(devicePixelRatio || 1, q.px)), false); post.resize(a, b, q.msaa); } else { post.dispose(); renderer.setPixelRatio(1); renderer.setSize(a, b, false); }
    camera.aspect = pw / ph; camera.fov = pw < ph ? 66 : 54; camera.updateProjectionMatrix(); fx.uH.value = H / (2 * Math.tan(camera.fov * Math.PI / 360)) ;
  }
  async function quality(name) {
    const old = q.tex; level = name; q = Q[name]; scale = 1; if (q.tex !== old) { const [a, b] = await ground(q.tex); gu.uGA.value.dispose(); gu.uGN.value.dispose(); gu.uGA.value = a; gu.uGN.value = b; }
    sky.setShadow(q.shadow, q.sr); grass.set(q.tufts, q.gr, q.blades); plants.set(q.flora, q.fr, q.msaa > 0); forest.setQuality({ a2c: q.msaa > 0 || !q.post, treeShadow: q.treeShadow, lod: q.lod }); terrain.k = q.k; water.setReflection(q.refl); resize(true);
  }
  await quality(level); sky.set(TIMES[opt.time] ? opt.time : 'golden'); match(); addEventListener('resize', () => resize(true));

  // ---- events
  const V = new THREE.Vector3(), C = new THREE.Vector3(), rnd = () => Math.random() - .5;
  function handle(e) {
    const own = e.id === me.id, P = PLAYER[e.id - 1], T = trails.get(e.id), near = p => Math.max(0, 1 - Math.hypot(p.x - me.x, p.z - me.z) / 60);
    if (e.type === 'start') { T.start(); if (own) { sound.play('start'); if (!S.taught) { S.taught = 1; hud.say('घेरा बनाओ और अपनी ज़मीन पर लौटो', 3200); } } }
    if (e.type === 'capture') {
      T.close(); view.capture(e.id, e.cells, e.x, e.z); hud.land(sim.t.owner); const v = own ? 1 : near(e) * .5; if (e.cells.length > 12) { sound.play('capture', v); if (own && !e.fresh) hud.say(`+${pct(100 * e.cells.length / sim.t.total)} ज़मीन आपकी`); }
      const k = Math.min(260, e.cells.length); for (let i = 0; i < k; i++) { const c = e.cells[(Math.random() * e.cells.length) | 0], x = c % FIELD - HALF + Math.random(), z = ((c / FIELD) | 0) - HALF + Math.random(); fx.emit(x, at(x, z) + .1, z, rnd() * .5, .8 + Math.random() * 1.6, rnd() * .5, -.1, P.glow, 3.2, 0, 1.2 + Math.random() * 1.3, .05 + Math.random() * .05); }
    }
    if (e.type === 'cut' || e.type === 'homeless') {
      if (T.state === 1) { for (const p of T.pts) for (let i = 0; i < 2; i++) fx.emit(p[0] + rnd() * .5, at(p[0], p[1]) + .2, p[1] + rnd() * .5, rnd() * 3.4, 1 + Math.random() * 3.2, rnd() * 3.4, 5, P.glow, 5, 0, .5 + Math.random() * .8, .045 + Math.random() * .05); T.break(); }
      bodies.get(e.id).fall(); sound.play('cut', own || e.by === me.id ? 1 : near(e) * .6); if (own) { S.shake = 1; S.hurt = 1; navigator.vibrate?.(120); hud.say(e.type === 'cut' ? 'रेखा कट गई! अपनी ज़मीन पर लौटो' : 'सारी ज़मीन गई! नई शुरुआत करो', 2800); } else if (e.by === me.id) { S.shake = .45; hud.say(`आपने ${P.name} की रेखा काट दी!`); }
      for (let i = 0; i < 16; i++) fx.emit(e.x + rnd(), at(e.x, e.z) + .15, e.z + rnd(), rnd() * 2, .5 + Math.random(), rnd() * 2, .4, C.set(.30, .24, .17).multiplyScalar(.4 + U.uSunCol.value.y * .12), 1, .32, 1.1 + Math.random(), .35);
    }
    if (e.type === 'end') finish();
  }
  function finish() { S.mode = 'end'; const l = hud.ranking(sim); $('endt').textContent = l[0].id === me.id ? 'जीत आपकी!' : `${PLAYER[l[0].id - 1].name} जीत गया`; $('endl').replaceChildren(...l.map(r => hud.li(r, r.id === me.id))); $('end').hidden = false; }

  // ---- UI
  const input = new Input($('touch'), $('stick'), d => zoom(cam.dist + d)), press = (box, v) => { for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.v === String(v)); };
  function zoom(v) { cam.dist = Math.max(3.4, Math.min(9, v)); $('zoom').value = cam.dist; store.set('zoom', cam.dist.toFixed(1)); }
  for (const p of PLAYER) { const b = document.createElement('button'); b.dataset.v = p.id; b.style.setProperty('--c', p.css); b.setAttribute('aria-label', p.name); $('pickCol').append(b); } for (const k in TIMES) { const b = document.createElement('button'); b.dataset.v = k; b.textContent = TIMES[k].label; $('pickT').append(b); }
  const choose = (box, key, fn) => { press(box, opt[key]); box.addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; opt[key] = key === 'col' ? +v : v; store.set(key, v); press(box, v); fn(v); }); };
  choose($('pickWho'), 'who', match); choose($('pickCol'), 'col', match); choose($('pickT'), 'time', v => sky.set(v)); choose($('pickQ'), 'q', v => { auto = !Q[v]; quality(auto ? guess(renderer.getContext()) : v); });
  const play = () => { sound.start(); $('home').hidden = $('end').hidden = true; $('hud').hidden = false; S.mode = 'play'; S.pause = false; cam.first = true; cam.yaw = me.dir; hud.say('अंगूठे से दिशा दो', 3000); };
  const home = () => { match(); S.mode = 'home'; S.pause = false; $('home').hidden = false; $('hud').hidden = $('end').hidden = $('opts').hidden = true; };
  $('play').onclick = play; $('again').onclick = () => { match(); play(); }; const opts = v => { $('opts').hidden = !v; S.pause = v && S.mode === 'play'; $('quit').hidden = S.mode !== 'play'; $('close').textContent = S.mode === 'play' ? 'वापस खेल में' : 'हो गया'; };
  $('gear').onclick = $('set2').onclick = () => opts(true); $('close').onclick = () => opts(false); $('quit').onclick = home; $('zoom').value = cam.dist; $('zoom').oninput = e => zoom(+e.target.value); $('mapbox').onclick = () => { $('mapv').hidden = false; hud.update(0, sim, me, trails, cam.yaw, true); }; $('mapx').onclick = () => { $('mapv').hidden = true; };
  $('snd').onclick = e => { sound.set(!sound.on); e.target.textContent = sound.on ? 'आवाज़ चालू' : 'आवाज़ बंद'; e.target.setAttribute('aria-pressed', sound.on); }; $('fpsb').onclick = e => { const f = $('fps'); f.hidden = !f.hidden; e.target.setAttribute('aria-pressed', !f.hidden); }; if (params.has('fps')) $('fps').hidden = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.c?.suspend(); else { sound.c?.resume(); last = performance.now(); } });

  // ---- camera
  const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)); let spin = 0;
  function camera3(dt, x, y, z) {
    if (S.mode === 'home' || S.mode === 'load') {
      spin += dt; const tall = innerWidth < innerHeight, a = S.face + .35 + Math.sin(spin * .22) * .45, d = tall ? 4.1 : 3.7, r = tall ? 0 : -.75; V.set(x + Math.sin(a) * d, y + 1.45, z + Math.cos(a) * d); V.y = Math.max(V.y, at(V.x, V.z) + .4); C.set(x + Math.cos(a) * r, y + (tall ? .78 : .98), z - Math.sin(a) * r);
    } else {
      cam.yaw += wrap(me.dir - cam.yaw) * (1 - Math.exp(-dt * 2.1)); const d = cam.dist * (innerWidth < innerHeight ? 1.12 : 1), hgt = 1.25 + d * .22, fx0 = Math.sin(cam.yaw), fz = Math.cos(cam.yaw); let k = 1;
      for (let i = 1; i <= 8; i++) { const s = d * i / 8, b = sim.blocked(x - fx0 * s, z - fz * s, .15), top = b ? (b.kind.startsWith('rock') ? b.y + b.scale * .9 : 1e3) : 0; if (b && b.kind !== 'fence' && b.kind !== 'crate' && y + .9 + (hgt - .9) * i / 8 < top) { k = Math.max(.35, (i - 1) / 8); break; } }
      cam.k = damp(cam.k ?? 1, k, k < (cam.k ?? 1) ? 14 : 3, dt); V.set(x - fx0 * d * cam.k, y + lerp(1.7, hgt, cam.k), z - fz * d * cam.k); V.y = Math.max(V.y, Math.max(at(V.x, V.z), at((V.x + x) / 2, (V.z + z) / 2) - .1, 0) + .65); C.set(x + fx0 * 2.2, y + 1.12, z + fz * 2.2);
    }
    if (cam.first) { cam.pos.copy(V); cam.look.copy(C); cam.first = false; } const r = S.mode === 'play' ? 10 : 5; cam.pos.x = damp(cam.pos.x, V.x, r, dt); cam.pos.z = damp(cam.pos.z, V.z, r, dt); cam.pos.y = damp(cam.pos.y, V.y, 5, dt); cam.look.lerp(C, 1 - Math.exp(-dt * 12)); camera.position.copy(cam.pos); camera.lookAt(cam.look);
    if (S.shake > 0) { const t = U.uTime.value * 34, s = S.shake * S.shake; camera.position.x += Math.sin(t) * .10 * s; camera.position.y += Math.sin(t * 1.3 + 2) * .10 * s; camera.rotation.z += Math.sin(t * .9) * .022 * s; S.shake = Math.max(0, S.shake - dt * 1.9); } S.hurt = Math.max(0, S.hurt - dt * .8); camera.updateMatrixWorld();
  }

  // ---- frame
  let last = performance.now(), acc = 0, ft = 16.7, slow = 0, tk = 0, frames = 0; const dir = new THREE.Vector3(), foc = new THREE.Vector3();
  function frame(dt) {
    if (S.mode === 'play' && !S.pause) {
      if (input.active) sim.steer(me.id, wrap(cam.yaw + Math.atan2(-input.x, -input.y)));
      acc = Math.min(acc + dt, .2); while (acc >= STEP) { sim.step(); acc -= STEP; for (const e of sim.drain()) handle(e); }
    } const k = S.mode === 'play' ? acc / STEP : 0;
    for (const r of sim.runners) {
      const b = bodies.get(r.id), x = lerp(r.px, r.x, k), z = lerp(r.pz, r.z, k), y = at(x, z), d = wrap(r.pdir + wrap(r.dir - r.pdir) * k), sp = S.mode === 'play' && !S.pause ? r.speed : 0, sl = at(x + Math.sin(d), z + Math.cos(d)) - y; b.root.position.set(x, y, z); b.root.rotation.y = r === me && S.mode === 'home' ? (S.face = Math.atan2(U.uSunDir.value.x, U.uSunDir.value.z) - .5) : d;
      if (b.update(S.pause ? 0 : dt, sp, sp ? r.yaw : 0, sl)) { const v = r === me ? 1 : Math.max(0, 1 - Math.hypot(r.x - me.x, r.z - me.z) / 22); sound.play('step', v); if (v > .2) { const c = field.C[((((z + HALF) | 0) * w) + ((x + HALF) | 0)) * 4]; for (let i = 0; i < 1 + c / 60; i++) fx.emit(x + rnd() * .3, y + .06, z + rnd() * .3, rnd() * .7 - Math.sin(d) * .5, .25 + Math.random() * .5, rnd() * .7 - Math.cos(d) * .5, .1, C.set(.34, .27, .19).multiplyScalar(.35 + U.uSunCol.value.y * .11), 1, .05 + c / 255 * .20, .7 + Math.random() * .5, .16); } }
      const t = trails.get(r.id); if (t.state === 1) { t.add(x, z); if (Math.random() < dt * 26 && !S.pause) fx.emit(x + rnd() * .5, y + .1 + Math.random() * .4, z + rnd() * .5, rnd() * .5, .5 + Math.random() * .7, rnd() * .5, -.2, PLAYER[r.id - 1].glow, 3, 0, .7 + Math.random() * .7, .035 + Math.random() * .03); } t.update(dt);
    }
    const p = mine.root.position; U.uRun.value.set(p.x, p.y, p.z, trails.get(me.id).state === 1 ? 1 : .15); camera3(dt, p.x, p.y, p.z); camera.getWorldDirection(dir); foc.set(p.x + dir.x * q.sr * .45, p.y, p.z + dir.z * q.sr * .45); sky.update(dt, foc); view.update(dt);
    if (tk++ % 12 === 0) terrain.update(camera.position.x, camera.position.z); grass.update(camera.position, dir); plants.update(camera.position, dir); forest.update(camera.position); fx.flush(); if (S.mode !== 'home') hud.update(dt, sim, me, trails, cam.yaw);
    renderer.info.reset(); renderer.toneMappingExposure = sky.exposure * 1.5; water.reflect(renderer, camera, [grass.mesh, plants.mesh, fx.m, ...Object.keys(forest.near).filter(k => k.includes('0')).map(k => forest.near[k])]); if (q.post) post.render(scene, camera, sky.exposure, S.hurt); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
  }
  /** Keeps the frame rate up: resolution drops first, then (auto mode) the quality level. */
  function adapt(ms) {
    ft += (ms - ft) * .06; if (++frames % 30) return; if (!$('fps').hidden) $('fps').textContent = `${Math.round(1000 / ft)} FPS · ${level} · ${W}×${H}\n${renderer.info.render.calls} draw · ${(renderer.info.render.triangles / 1000) | 0}k tri`;
    if (S.mode !== 'play' || frames < 120 || params.has('fixed')) return; if (ft > 24 && scale > q.min) { scale = Math.max(q.min, scale - .08); resize(); slow = 0; } else if (ft > 31 && auto && level !== 'low' && ++slow > 4) { slow = 0; quality(level === 'high' ? 'medium' : 'low'); } else if (ft < 17.6 && scale < 1) { scale = Math.min(1, scale + .04); resize(); }
  }
  const loop = t => { const ms = Math.min(200, t - last); last = t; if (!S.manual) { frame(Math.min(.1, ms / 1000)); adapt(ms); } requestAnimationFrame(loop); };
  // wait for the nearest ground before showing the world
  for (let i = 0; i < 400 && (i < 3 || terrain.pending.size); i++) { terrain.update(0, 0); $('bar').style.width = Math.min(100, 86 + i) + '%'; await new Promise(r => setTimeout(r, 25)); }
  S.mode = 'home'; frame(.016); $('home').hidden = false; $('load').classList.add('off'); setTimeout(() => $('load').hidden = true, 650);
  if (params.has('debug')) window.K = { S, frame, get sim() { return sim; }, get me() { return me; }, cam, camera, play, home, match, quality, sky, renderer, terrain, scene, U, trails, bodies, forest, grass, plants, water, view, handle, THREE, input, hud };
  requestAnimationFrame(t => { last = t; loop(t); });
}
boot().catch(e => { console.error(e); $('loadmsg').textContent = e.message || 'कुछ गड़बड़ हुई। पेज दोबारा खोलें।'; });
