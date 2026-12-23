// Block building screen: hotbar, aiming by crosshair or tap, holding to break, the bag screens, and what the world's block events look like.
import { h, icon } from '../app/dom.js';
import { INFO, FACE, BLOCKS } from '../core/blocks.js';
import { ITEMS, FOOD, placed, rule, breakTime } from '../core/craft/items.js';
import { HOTBAR } from '../core/craft/bag.js';
import { container } from '../core/craft.js';
import { ready, icon as picture } from './craft/icons.js';
import { Panel, slotFill } from './craft/panel.js';
import { materialOf } from '../audio/ground.js';
import { PartsView } from './partsview.js';

const DUST = { stone: [.34, .33, .31], cobble: [.3, .29, .27], dirt: [.2, .13, .07], grass: [.16, .18, .06], sand: [.55, .45, .27], gravel: [.3, .27, .23], coal_ore: [.1, .1, .11], iron_ore: [.45, .3, .2], gold_ore: [.6, .45, .1] };
const dustOf = k => DUST[k] || (/planks|log|stairs|slab|chest|door|fence|ladder/.test(k) ? [.32, .2, .1] : DUST.stone);
export class CraftView {
  constructor(ctx) { this.c = ctx; this.on = false; this.sel = 0; this.hold = { place: false, break: false, down: false }; this.t = { place: 0, break: 0, chip: 0 }; this.touch = null; this.est = null; this.target = null; this.rise = 0; this.hudKey = ''; this.made = false; this.parts = new PartsView(ctx, this); this.purse = null; this.pred = []; }
  craft() { return this.c.sim.sys.craft; }
  /** Called once, when the player enters the world. */
  start(me) {
    this.craft().solo = !this.c.online; if (this.on) this.exit(); this.hudKey = ''; if (this.made) return; this.made = true; this.build(); ready().then(() => { this.hudKey = ''; if (this.panel) this.panel.key = ''; }).catch(() => {});
  }
  build() {
    const { ui, ctl } = this.c, E = ui.el;
    const hold = (btn, key, first) => { const up = () => { this.hold[key] = false; btn.classList.remove('down'); }; btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.c.sound.start(); this.hold[key] = true; btn.classList.add('down'); first?.(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, up); btn.addEventListener('contextmenu', e => e.preventDefault()); return btn; };
    this.placeIcon = h('span'); this.placeText = h('span', {}, 'Place'); E.cplace.append(this.placeIcon, this.placeText);
    this.placeBtn = hold(E.cplace, 'place', () => { this.t.place = .28; this.place(this.target, true); });
    this.breakBtn = hold(E.cbreak, 'break', () => { this.t.break = 0; });
    this.downBtn = hold(E.cdown, 'down');
    this.slots = Array.from({ length: HOTBAR }, (_, i) => h('button.cslot', { type: 'button', 'data-hot': i, onclick: () => { this.c.api.click(); this.select(i); } }));
    this.bar = E.chot; this.bar.append(...this.slots);
    const btn = (id, label, sym, fn) => h('button.rb.cbtn', { id, type: 'button', onclick: () => { this.c.api.click(); fn(); } }, icon(sym), h('span', {}, label));
    this.flyBtn = btn('cFly', 'Fly', 'jump', () => { const q = this.craft().bagOf(this.c.me); this.send({ t: 'c_fly', on: !q.fly }); this.hudKey = ''; });
    this.tools = E.ctools; this.tools.append(btn('cBag', 'Bag', 'bag', () => this.openPanel(this.purse ? 'stock' : 'bag')), btn('cCraft', 'Craft', 'hammer', () => this.openPanel('craft')), btn('cParts', 'Parts', 'window', () => this.parts.open()), btn('cWalls', 'Walls', 'build', () => this.c.api.walls()), btn('cDone', 'Exit', 'x', () => this.exit()), this.flyBtn);
    this.label = h('p', { id: 'cLabel', role: 'status' }); this.name = h('p', { id: 'cName' });
    ui.hud.append(this.bar, this.tools, this.label, this.name); this.parts.build();
    const self = this; this.panel = new Panel(ui.root, { me: () => this.c.me, craft: () => this.craft(), send: o => this.send(o), sel: () => this.purse ? -1 : this.sel, select: i => this.select(i), purse: () => this.purse, stock: k => { this.purse = k; this.hudKey = ''; this.showName(BLOCKS[k].name); this.panel.close(); }, get online() { return self.c.online; }, closed: tab => { if (tab === 'chest' || tab === 'furnace') this.send({ t: 'c_close' }); this.c.api.menu(false); } });
    // touches on the world: a tap places or opens, holding still breaks
    const look = document.getElementById('look'), drag = ctl.on.drag, clear = () => { clearTimeout(this.touch?.timer); this.touch = null; };
    ctl.on.drag = e => this.touch?.digging ? true : drag?.(e);
    look.addEventListener('pointerdown', e => { if (!this.on || ctl.blocked) return; if (this.touch) { clear(); return; } const t = this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, at: performance.now(), far: 0, digging: false, when: e.timeStamp }; t.timer = setTimeout(() => { if (this.touch === t && t.far < 14) { t.digging = true; this.t.break = 0; } }, 280); });
    look.addEventListener('pointermove', e => { const t = this.touch; if (!t || e.pointerId !== t.id) return; t.x = e.clientX; t.y = e.clientY; t.far = Math.max(t.far, Math.hypot(t.x - t.ox, t.y - t.oy)); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) look.addEventListener(n, e => { const t = this.touch; if (!t || e.pointerId !== t.id) return; clear(); if (n === 'pointerup' && this.on && t.far < 10 && e.timeStamp - t.when < 280) this.place(this.aim(t.x, t.y), true); });
    addEventListener('keydown', e => { if (e.code === 'Escape' && this.panel.open) { e.stopImmediatePropagation(); this.panel.close(); } else if (this.panel.open && (e.code === 'KeyI' || e.code === 'KeyE')) { e.stopImmediatePropagation(); this.panel.close(); } }, true);
    addEventListener('keyup', e => { if (e.code === 'KeyE') this.hold.place = false; if (e.code === 'KeyQ') this.hold.break = false; });
    addEventListener('blur', () => { this.hold.place = this.hold.break = this.hold.down = false; clear(); });
  }
  enter() {
    const { api, cam, ui, me } = this.c; if (!me || me.car || this.on) return; api.build(false); if (me.tool !== 'hands') this.c.send({ t: 'tool', tool: 'hands' }); ui.tools(false);
    this.on = true; this.hudKey = ''; document.documentElement.classList.add('crafting'); cam.aim = true; ui.el.cross.hidden = false; ui.layout();
    // With an empty bag you can still build straight from your wood and stone.
    const bag = this.craft().bagOf(me); if (!bag.creative && !bag.s.some(Boolean)) this.purse ||= 'planks';
    if (!this.told && !bag.s.some(Boolean)) { this.told = true; this.say('Hold Break on a tree to chop it. Tap to place.', 4200); }
  }
  exit() {
    if (!this.on) return; const { cam, ui, view, me } = this.c; this.on = false; this.panel.close(); this.parts.close(); this.hold.place = this.hold.break = this.hold.down = false; this.touch = null;
    if (me && this.craft().bagOf(me).fly) this.send({ t: 'c_fly', on: false }); document.documentElement.classList.remove('crafting'); cam.aim = false; ui.el.cross.hidden = true; view.blocks.aim(null, null); view.blocks.crack(null); ui.layout();
  }
  /** What the body shows in the hand while building. */
  handTool() { if (this.purse) return 'hands'; const t = ITEMS[this.held()]?.tool; return t === 'shovel' ? 'spade' : t || 'hands'; }
  say(text, ms = 1600, bad) { this.c.ui.say(text, ms, bad); }
  /** Sends one order; in a room the refusal comes back later and is shown by the game. */
  send(o, quiet) { const q = this.c.send(o); if (!q.ok && !quiet && q.why !== 'Busy') { this.say(q.why, 1500, true); this.c.sound.play('no', .5); } return q; }
  select(i) { if (this.parts.id) this.parts.close(); this.sel = i; this.purse = null; this.hudKey = ''; const s = this.craft().hand(this.craft().bagOf(this.c.me))[i]; this.showName(s ? ITEMS[s[0]].name : ''); }
  showName(t) { this.name.textContent = t; this.name.classList.remove('show'); void this.name.offsetWidth; this.name.classList.add('show'); }
  held() { return this.craft().held(this.c.me, this.sel); }
  openPanel(tab) { this.c.api.menu(true); this.panel.show(tab); }
  // ---- aiming
  /** What is under a screen point (the centre when none): a block, the ground, a tree or boulder. */
  aim(px, py) {
    const { view, sim, cam, me, THREE } = this.c, C = view.camera, o = C.position, centred = px === undefined, V = this.V ||= new THREE.Vector3();
    V.set(centred ? 0 : px / innerWidth * 2 - 1, centred ? 0 : 1 - py / innerHeight * 2, .5).unproject(C).sub(o).normalize(); const d = [V.x, V.y, V.z];
    const t0 = Math.max(.2, ((me.x - o.x) * d[0] + (me.y + 1.5 - o.y) * d[1] + (me.z - o.z) * d[2]) * .9), p = [o.x + d[0] * t0, o.y + d[1] * t0, o.z + d[2] * t0], max = 10;
    let best = null; const hit = sim.blocks.ray(p, d, max); if (hit) best = { kind: 'block', d: hit.d, hit, cell: { x: hit.x + hit.n[0], y: hit.y + hit.n[1], z: hit.z + hit.n[2] } };
    // the ground: the smooth surface, or a cube of it where someone has dug
    const H = sim.g.holes; let was = p;
    for (let t = 0; t < (best ? best.d : max); t += .08) {
      const x = p[0] + d[0] * t, y = p[1] + d[1] * t, z = p[2] + d[2] * t, i = Math.floor(x), j = Math.floor(z), dug = H.size ? H.get(i, j) : null;
      if (dug ? H.earth(x, y, z) : y < sim.g.at(x, z)) {
        const top = H.level(i, j) - 1, cube = { x: i, y: Math.min(Math.floor(y), top), z: j }, wx = Math.floor(was[0]), wz = Math.floor(was[2]), inHole = H.size && H.get(wx, wz);
        // right through the edge at the bottom of a hole: the cube behind is not open yet, the floor of the hole is meant
        if (inHole && (wx !== i || wz !== j) && Math.floor(y) < Math.floor(was[1]) && H.solid(wx, Math.floor(y), wz)) Object.assign(cube, { x: wx, y: Math.floor(y), z: wz });
        best = { kind: 'ground', d: t, x, z, cube, cell: inHole && !H.solid(wx, Math.floor(was[1]), wz) ? { x: wx, y: Math.floor(was[1]), z: wz } : this.floorCell(i, j) }; break;
      }
      was = [x, y, z];
    }
    for (const q of sim.near(me.x, me.z, 6)) {
      const rock = q.kind.startsWith('rock'), R = rock ? q.r * .92 : q.r + .12, ex = p[0] - q.x, ez = p[2] - q.z, a = d[0] * d[0] + d[2] * d[2], b = ex * d[0] + ez * d[2], k = b * b - a * (ex * ex + ez * ez - R * R); if (k < 0 || a < 1e-6) continue;
      const t = (-b - Math.sqrt(k)) / a, y = p[1] + d[1] * t; if (t < -.5 || t > (best ? best.d : max) || y < q.y - .3 || y > q.y + (rock ? q.r * 1.3 : 5)) continue; best = { kind: 'tree', d: t, o: q };
    }
    // Looking at nothing in reach: the crosshair offers the cell just ahead, so building never needs a perfect aim.
    if (centred && (!best || best.cell && Math.hypot(best.cell.x + .5 - me.x, best.cell.z + .5 - me.z) > 5.6)) { const i = Math.floor(me.x + Math.sin(cam.yaw) * 2.6), j = Math.floor(me.z + Math.cos(cam.yaw) * 2.6); best = { kind: 'ahead', cell: this.floorCell(i, j) }; }
    // Jumping and looking down: build under your own feet.
    if (centred && (me.air || this.pillar > 0) && cam.pitch > .55) { const c = this.floorCell(Math.floor(me.x), Math.floor(me.z), me.y); best = { kind: 'under', cell: c }; }
    return best;
  }
  /** The first free cell above the ground in a column (not above `below`). */
  floorCell(x, z, below = Infinity) { const B = this.c.sim.blocks; let y = this.c.sim.g.holes.get(x, z) ? Math.floor(this.c.sim.g.holes.floor(x + .5, z + .5, below) ?? 0) : Math.round(this.c.sim.g.raw(x + .5, z + .5)); while (y < below && B.get(x, y, z)) y++; return { x, y, z }; }
  usable(t) { if (t?.kind !== 'block') return null; const k = t.hit.b.t, base = INFO[k].base; return container(k) || (base === 'door' || base === 'doorx' ? 'door' : base === 'bed' || base === 'bedh' ? 'bed' : INFO[k].plant ? 'plant' : null); }
  /** Which way a block placed now would turn: its front to you; a ladder to the wall you tap. */
  facing(t, item) {
    if (item === 'ladder' && t.kind === 'block' && !t.hit.n[1]) return FACE.findIndex(([x, z]) => x === t.hit.n[0] && z === t.hit.n[2]);
    const x = -Math.sin(this.c.cam.yaw), z = -Math.cos(this.c.cam.yaw); return FACE.reduce((b, [a, c], i) => a * x + c * z > FACE[b][0] * x + FACE[b][1] * z ? i : b, 0);
  }
  place(t, say) {
    if (!t || !this.c.me) return; const use = this.usable(t); if (this.parts.id && !use) { if (say) this.parts.set(); return; }
    if (use) { if (!say) return; const q = this.send({ t: 'c_use', x: t.hit.x, y: t.hit.y, z: t.hit.z }); if (q.ok && container(t.hit.b.t)) { this.panel.asked = performance.now(); this.openPanel(use === 'campfire' ? 'furnace' : use); } if (q.ok && use === 'door') this.c.sound.play('door', .8); this.hold.place = false; return; }
    const item = this.purse || this.held(); if (FOOD[item]) { if (say && !this.hold.place) this.say('Hold the Eat button to eat', 1400); return; } if (!item || !placed(item)) { if (say) this.say('Choose a block in the bar', 1400, true); return; } if (!t.cell) { if (say) this.say('Aim at the ground or a block', 1400, true); return; }
    const o = { ...t.cell, i: this.sel, f: this.facing(t, item) };
    if (this.purse) { this.send({ t: 'block', ...t.cell, b: this.purse }, !say); if (this.c.online) this.predict(this.why(t.cell, 0, item) ? [] : [[t.cell.x, t.cell.y, t.cell.z, item]], 'block'); return; }
    const q = this.c.online ? this.craft().placeWhy(this.c.me, o) : null; const r = this.send({ t: 'c_place', ...o }, !say); if (q && r.ok && !q.why) this.predict(q.cells, 'c_place');
  }
  /** Why a block of this kind cannot go here, or ''. */
  why(cell, f, kind) { const { sim, me } = this.c; return this.purse ? sim.planBlock(me, { ...cell, b: this.purse }) : this.craft().placeWhy(me, { ...cell, i: this.sel, f }).why; }
  /** In a room your own block stands at once; it goes again if the server says no, or says nothing. */
  predict(cells, of) {
    const { sim, view, me } = this.c; if (!cells.length) return; const put = [];
    for (const [x, y, z, t] of cells) { if (sim.blocks.get(x, y, z)) continue; const b = { t, o: me.id, h: 0, predicted: true }; sim.blocks.set(x, y, z, b); view.blocks.touch(x, z); put.push([x, y, z, b]); }
    if (put.length) this.pred.push({ of, put, until: performance.now() + 4000 });
  }
  rollback(p) { const { sim, view } = this.c; for (const [x, y, z, b] of p.put) if (sim.blocks.get(x, y, z) === b) { sim.blocks.del(x, y, z); view.blocks.touch(x, z); } }
  /** Forgets guesses the server has answered and takes back the ones it has not. */
  settle(now) { const { sim } = this.c; this.pred = this.pred.filter(p => { if (p.put.every(([x, y, z, b]) => sim.blocks.get(x, y, z) !== b)) return false; if (now < p.until) return true; this.rollback(p); return false; }); }
  dig(t) {
    if (!t) return; const { me, sim } = this.c, item = this.held();
    if (t.kind === 'block') { const q = this.send({ t: 'c_dig', x: t.hit.x, y: t.hit.y, z: t.hit.z, i: this.sel }, true); this.note(q, `${t.hit.x},${t.hit.y},${t.hit.z}`, rule(t.hit.b.t), item); if (q.ok) this.chips(t, t.hit.b.t); return q; }
    if (t.kind === 'ground') { const { x, y, z } = t.cube, q = this.send({ t: 'c_hole', x, y, z, i: this.sel }, true), mat = this.craft().stratum(x + .5, z + .5, sim.g.holes.level(x, z) - 1 - y); this.note(q, `g${x},${y},${z}`, rule(mat), item); if (q.ok) this.chips(t, mat); return q; }
    if (t.kind === 'tree') { const q = this.send({ t: 'c_chop', o: t.o.id, i: this.sel }, true); if (q.ok) this.c.bodies.get(me.id)?.act(t.o.kind.startsWith('rock') ? 'pick' : 'axe', .36); else this.note(q); return q; }
  }
  /** Keeps a crack estimate where the answer is not at hand (online), and says why breaking is refused. */
  note(q, id, R, item) {
    if (!q.ok) { if (q.why !== 'Busy' && !(this.warned > performance.now())) { this.warned = performance.now() + 1400; this.say(q.why, 1400, true); } return; } if (!id) return; const now = this.c.S.time;
    if (this.est?.id !== id || now - this.est.at > .5) this.est = { id, p: 0, at: now, T: breakTime(R, item) }; this.est.p = Math.min(1, this.est.p + (now - this.est.at) / this.est.T); this.est.at = now;
    if (now - (this.swung || 0) > .4) { this.swung = now; this.c.bodies.get(this.c.me.id)?.act(R.tool === 'shovel' ? 'spade' : R.tool === 'pick' ? 'pick' : 'axe', .4); }
  }
  /** A steady little spray from the spot being worked on. */
  chips(t, k) {
    if (this.t.chip > 0) return; this.t.chip = .17; const { view } = this.c, q = t.kind === 'block' ? [t.hit.x + .5 + t.hit.n[0] * .52, t.hit.y + .5 + t.hit.n[1] * .52, t.hit.z + .5 + t.hit.n[2] * .52] : [t.cube.x + .5, Math.min(t.cube.y + 1, this.c.sim.g.at(t.x, t.z)) + .08, t.cube.z + .5];
    view.rubble.burst(...q, dustOf(k), 2, { spread: .35, up: 1.6, out: 1.1, size: .035 });
  }
  // ---- what happens in the world
  event(e) {
    const { sim, view, sound, me, online, set, ui } = this.c, C = this.craft(), own = me && e.id === me.id, near = p => me ? Math.max(0, 1 - Math.hypot(p.x - me.x, p.z - me.z) / 40) : 0;
    if (e.type === 'no' && own && (e.of === 'c_place' || e.of === 'block')) { const i = this.pred.findIndex(p => p.of === e.of); if (i >= 0) this.rollback(this.pred.splice(i, 1)[0]); }
    if (e.type === 'c_gone' && e.d && own) view.blocks.drops?.fly(e.d, me);
    if (online && e.type === 'c_drop') { const [id, k, n, x, y, z] = e.d; C.drops.set(id, { id, k, n, x, y, z }); }
    if (online && e.type === 'c_left') { const d = C.drops.get(e.d); if (d) d.n = e.n; }
    if (e.type === 'c_gone') { if (online) C.drops.delete(e.d); }
    if ((e.type === 'c_gone' || e.type === 'c_got') && own && e.k) { ui.got(`+${e.n} ${ITEMS[e.k].name}`); this.blip(); this.pop = e.k; if (set.get('buzz')) navigator.vibrate?.(8); }
    if (e.type === 'c_broke' && own) { this.say('Your tool broke', 1800, true); sound.play('break', .7); }
    if (e.type === 'c_made' && own) { ui.got(e.k ? `+${e.n} ${ITEMS[e.k].name}` : 'Done'); sound.play('craft', .8); }
    if (e.type === 'c_dig') {
      const v = own ? 1 : near(e) * .7, hard = !['dirt', 'grass', 'sand'].includes(e.k); if (e.box) { view.touch(e.box); for (let x = e.box.x0; x <= e.box.x1; x += 2) for (let z = e.box.z0; z <= e.box.z1; z += 2) view.blocks.touch(x, z); }
      sound.play(hard ? 'pick' : 'spade', v * (e.done ? 1 : .6)); if (v > .05) view.rubble.burst(e.y === undefined || e.box ? e.x : e.x + .5, e.y === undefined || e.box ? sim.g.at(e.x, e.z) + .15 : e.y + .7, e.box ? e.z : e.z + .5, dustOf(e.k), e.done ? 16 : 4, { spread: .8, up: e.done ? 2.6 : 1.4, size: e.done ? .09 : .05 }); if (own && e.done && set.get('buzz')) navigator.vibrate?.(14);
    }
    if (e.type === 'hole') view.blocks.hole(e.x, e.z);
    if (e.type === 'mine' && e.done) { if (own) { this.est = null; if (set.get('buzz')) navigator.vibrate?.(14); } if (near(e) > .05) { view.rubble.burst(e.x + .5, e.y + .5, e.z + .5, dustOf(e.k), own ? 22 : 10, { spread: .85, up: 2.4, out: 2, size: .085 }); sound.play('break', (own ? .8 : near(e) * .5), { material: materialOf(e.k) }); } }
    if (e.type === 'block' && me && Math.hypot(e.x - me.x, e.z - me.z) < 8 && e.id === me.id) { this.c.bodies.get(me.id)?.act('grab', .3); if (set.get('buzz')) navigator.vibrate?.(8); }
    if (e.type === 'enter' && own && this.on) this.exit();
  }
  /** Something is picked up. */
  blip() { this.c.sound.play('pickup', .9); }
  /** Every frame while playing. */
  frame(dt) {
    const { me, view, S, cam, sim } = this.c; if (!this.made || !me) return; if (this.panel.open) this.panel.render(); if (!this.on) return; if (me.car) { this.exit(); return; }
    this.settle(performance.now()); const C = this.craft(), bag = C.bagOf(me), t = this.touch?.digging ? this.aim(this.touch.x, this.touch.y) : this.aim(); this.target = t; this.pillar = me.air ? .25 : (this.pillar || 0) - dt;
    for (const k in this.t) this.t[k] -= dt;
    if (bag.creative) this.purse = null; const item = this.purse || (bag.creative ? bag.c[this.sel]?.[0] : bag.s[this.sel]?.[0]), kind = item && placed(item, t ? this.facing(t, item) : 0), use = this.usable(t);
    if (this.hold.place && !use && FOOD[item] && this.t.place <= 0) { const q = this.send({ t: 'c_eat', i: this.sel }, true); if (!q.ok) { this.say(q.why, 1400, true); this.hold.place = false; } else if (q.done) this.hold.place = false; this.t.place = .1; }
    if (this.hold.place && !use && !FOOD[item] && this.t.place <= 0) { const q = t?.cell; if (q && kind) { this.place(t, false); this.t.place = me.air ? .06 : .2; } }
    const breaking = (this.hold.break || this.touch?.digging) && !this.panel.open;
    if (breaking && this.t.break <= 0) { const q = this.dig(t); this.t.break = t?.kind === 'tree' ? .4 : .11; if (q?.done) this.t.break = bag.creative ? .16 : .24; }
    // outline, ghost, cracks
    const part = this.parts.id && !use && !breaking ? this.parts.frame(t, bag) : (this.parts.ghost.visible = false);
    const hit = t?.kind === 'block' ? t.hit : null, cell = !part && !breaking && !use && kind && t?.cell ? t.cell : null; let why = null; if (cell) why = this.why(cell, this.facing(t, item), kind);
    view.blocks.aim(hit, cell, !why, cell && INFO[kind].shape ? this.ghostBox(kind) : null);
    if (t?.kind === 'ground' && !cell) view.blocks.mark(t.cube, sim.g.holes.get(t.cube.x, t.cube.z) ? 0 : sim.g.raw(t.cube.x + .5, t.cube.z + .5));
    let p = 0, at = null;
    if (breaking && !bag.creative) {
      const real = !this.c.online && me.dig; if (hit) { at = hit; p = real ? me.dig.id === `${hit.x},${hit.y},${hit.z}` ? me.dig.p : 0 : this.est?.id === `${hit.x},${hit.y},${hit.z}` ? this.est.p : 0; }
      else if (t?.kind === 'ground') { const c = t.cube, id = `g${c.x},${c.y},${c.z}`; p = real ? me.dig.id === id ? me.dig.p : 0 : this.est?.id === id ? this.est.p : 0; at = c; }
    }
    view.blocks.crack(at, p);
    // labels and buttons
    let text = ''; if (t?.kind === 'tree') text = `${breaking ? '' : 'Hold Break: '}${t.o.kind.startsWith('rock') ? 'Boulder' : 'Tree'}`; else if (breaking && p > 0 && t?.kind === 'ground') text = `Digging ${Math.round(p * 100)}%`; else if (breaking && hit) text = ''; else if (use) text = { door: 'Tap to open or close the door', chest: 'Chest', furnace: 'Furnace', campfire: 'Camp fire: cook here', bed: 'Tap to sleep or set your home', plant: 'Tap to pick' }[use]; else if (why) text = why; else if (this.purse && cell) text = `${BLOCKS[this.purse].name}: ${[BLOCKS[this.purse].wood && BLOCKS[this.purse].wood + ' wood', BLOCKS[this.purse].stone && BLOCKS[this.purse].stone + ' stone'].filter(Boolean).join(' and ')}`;
    if (part) text = this.parts.why;
    if (this.label.textContent !== text) this.label.textContent = text;
    const verb = use ? { bed: 'Sleep', plant: 'Pick' }[use] || 'Open' : FOOD[item] ? 'Eat' : this.parts.id ? 'Build' : 'Place'; if (this.placeText.textContent !== verb) this.placeText.textContent = verb; this.placeBtn.classList.toggle('off', part ? !!this.parts.why : !use && !FOOD[item] && (!cell && !this.hold.place || !!why));
    const key = `${this.sel}|${this.purse}|${bag.v}|${bag.creative}|${bag.fly}|${JSON.stringify(bag.creative ? bag.c : bag.s.slice(0, HOTBAR))}`;
    if (key !== this.hudKey) { this.hudKey = key; const hand = C.hand(bag); this.slots.forEach((el, i) => { slotFill(el, hand[i]); el.setAttribute('aria-pressed', !this.purse && i === this.sel); if (this.pop && hand[i]?.[0] === this.pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); this.pop = null; } }); const u = item ? picture(item) : ''; this.placeIcon.replaceChildren(u ? h('img', { src: u, alt: '' }) : icon('cube')); this.flyBtn.hidden = !bag.creative; this.flyBtn.setAttribute('aria-pressed', bag.fly); this.downBtn.hidden = !bag.fly; document.documentElement.classList.toggle('flying', bag.fly); }
    const rise = bag.fly ? S.jump ? 1 : this.hold.down ? -1 : 0 : 0; if (rise !== this.rise) { this.rise = rise; this.send({ t: 'c_rise', v: rise }, true); }
  }
  ghostBox(kind) { return INFO[kind].shape === 'slab' ? [0, 0, 0, 1, .5, 1] : INFO[kind].shape === 'door' ? [0, 0, 0, 1, 2, 1] : null; }
  /** A key press; return true when it was used. */
  key(code) {
    if (!this.made || !this.c.me || this.c.me.car) return false; if (!this.on) return false;
    const n = /^Digit([1-9])$/.exec(code); if (n) { this.select(n[1] - 1); return true; }
    if (code === 'KeyE') { this.hold.place = true; this.t.place = .28; this.place(this.target, true); return true; }
    if (code === 'KeyQ') { this.hold.break = true; this.t.break = 0; return true; }
    if (code === 'KeyI') { this.openPanel('bag'); return true; }
    if (code === 'KeyR') { this.openPanel('craft'); return true; }
    if (code === 'KeyF') { const b = this.craft().bagOf(this.c.me); if (b.creative) { this.send({ t: 'c_fly', on: !b.fly }); return true; } return false; }
    if (code === 'KeyB') { this.exit(); return true; }
    return false;
  }
}
