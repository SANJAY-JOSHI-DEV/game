// Quick building: pick a ready part, see it standing as a glass copy where you aim, turn it, set it down, take it back.
import { h, icon } from '../app/dom.js';
import { PARTS, layout, cost } from '../core/craft/parts.js';
import { ITEMS, placed } from '../core/craft/items.js';
import { FACE, INFO } from '../core/blocks.js';

const need = id => cost(PARTS[id].cells.map(([x, y, z, item, , free]) => [x, y, z, item, 0, free]));
const label = k => (k === '#planks' ? 'planks' : ITEMS[k]?.name || k).toLowerCase();
/** How much of a cell the glass copy fills: [width, height, depth]. */
const SIZE = { slab: [1, .5, 1], fence: [.25, 1, .25], lantern: [.5, .6, .5], ladder: [.8, 1, .2] };
const MAX = 200;
export class PartsView {
  constructor(ctx, view) { this.c = ctx; this.v = view; this.id = null; this.turn = 0; this.list = false; this.key = ''; this.at = 0; this.why = ''; }
  build() {
    const { ui, view, THREE } = this.c, btn = (id, sym, text, fn) => h('button.pbtn', { id, type: 'button', onclick: () => { this.c.api.click(); fn(); } }, icon(sym), h('span', {}, text));
    this.chips = h('div', { id: 'partList' }, ...Object.entries(PARTS).map(([id, p]) => h('button.chip', { type: 'button', 'data-part': id, onclick: () => { this.c.api.click(); this.pick(id); } }, h('b', {}, p.name), h('small', {}, Object.entries(need(id)).map(([k, n]) => `${n} ${label(k)}`).join(', ')))));
    this.title = h('b'); this.price = h('small', { id: 'partCost' });
    this.head = h('div', { id: 'partHead' }, h('div', {}, this.title, this.price), btn('partTurn', 'next', 'Turn', () => { this.turn = (this.turn + 1) & 3; this.key = ''; }), btn('partUndo', 'down', 'Undo', () => { const q = this.v.send({ t: 'c_undo' }); if (q.ok) this.c.sound.play('axe', .6); }), btn('partOff', 'x', 'Close', () => this.close()));
    this.box = h('div', { id: 'partBar', hidden: true }, this.head, this.chips); ui.hud.append(this.box);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: .34, depthWrite: false }), geo = new THREE.BoxGeometry(1, 1, 1);
    this.ghost = new THREE.InstancedMesh(geo, mat, MAX); this.ghost.frustumCulled = false; this.ghost.visible = false; this.ghost.renderOrder = 3; view.scene.add(this.ghost);
    this.m = new THREE.Matrix4(); this.colour = { ok: new THREE.Color(.25, .9, .45), no: new THREE.Color(1, .25, .15) };
  }
  open() { this.list = true; this.box.hidden = false; this.chips.hidden = !!this.id; this.draw(); if (this.id) this.chips.hidden = !this.chips.hidden; }
  pick(id) { this.id = id; this.turn = 0; this.key = ''; this.chips.hidden = true; this.draw(); }
  close() { this.id = null; this.list = false; this.key = ''; this.box.hidden = true; this.ghost.visible = false; }
  draw() {
    this.title.textContent = this.id ? PARTS[this.id].name : 'Ready parts'; this.price.textContent = this.id ? '' : 'Pick one, aim, then Build';
    for (const b of this.chips.children) b.setAttribute('aria-pressed', b.dataset.part === this.id);
    this.head.querySelector('#partTurn').hidden = !this.id;
  }
  facing() { const x = Math.sin(this.c.cam.yaw), z = Math.cos(this.c.cam.yaw); return (FACE.reduce((b, [a, c], i) => a * x + c * z > FACE[b][0] * x + FACE[b][1] * z ? i : b, 0) + this.turn) & 3; }
  set() {
    const t = this.v.target; if (!t?.cell) { this.v.say('Aim at the ground', 1400, true); return; }
    if (this.v.send({ t: 'c_part', p: this.id, ...t.cell, f: this.facing() }).ok) this.c.sound.play('setWood', .9);
  }
  /** Each frame while a part is chosen: the copy and the cost line, redrawn only when something changed. */
  frame(t, bag) {
    const cell = t?.cell; if (!cell) { this.ghost.visible = false; return false; }
    const C = this.v.craft(), f = this.facing(), key = `${this.id},${cell.x},${cell.y},${cell.z},${f},${bag.v}`, now = performance.now();
    if (key !== this.key || now - this.at > 500) {
      this.key = key; this.at = now; const q = C.partWhy(this.c.me, { p: this.id, ...cell, f }), cells = q.cells || layout(this.id, cell.x, cell.y, cell.z, f), needs = q.need || cost(cells), short = C.lacking(this.c.me, needs);
      this.why = q.why || (Object.keys(short).length ? `Need ${Object.entries(short).map(([k, n]) => `${n} more ${label(k)}`).join(', ')}` : '');
      const price = bag.creative ? 'Free' : Object.entries(needs).map(([k, n]) => `${n} ${label(k)}`).join(' · '); if (this.price.textContent !== price) this.price.textContent = price; this.price.classList.toggle('short', !!Object.keys(short).length);
      let i = 0; for (const [x, y, z, item, face] of cells) { if (i >= MAX) break; const kind = INFO[placed(item, face)].base, [w, hh, d] = SIZE[kind] || [.96, .96, .96], side = face & 1 && kind === 'ladder'; this.m.makeScale(side ? d : w, hh, side ? w : d).setPosition(x + .5, y + hh / 2, z + .5); this.ghost.setMatrixAt(i++, this.m); }
      this.ghost.count = i; this.ghost.instanceMatrix.needsUpdate = true; this.ghost.material.color.copy(this.why ? this.colour.no : this.colour.ok);
    }
    this.ghost.visible = true; return true;
  }
}
