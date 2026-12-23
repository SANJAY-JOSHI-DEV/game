// The bag, crafting list, chest and furnace screens. Drag a stack or tap it and then tap where it goes.
import { WEAPONS } from '../../core/combat/data.js';
import { h, icon } from '../../app/dom.js';
import { ITEMS, RECIPES, BLOCK_ITEMS } from '../../core/craft/items.js';
import { BAG, HOTBAR, count } from '../../core/craft/bag.js';
import { BLOCKS } from '../../core/blocks.js';
import { icon as picture } from './icons.js';
const nameOf = k => k === '#planks' ? 'Any planks' : k === '#log' ? 'Any log' : ITEMS[k].name;
/** A slot: picture, count, wear left. */
export function slotFill(el, s) {
  const key = s ? s.join() : ''; if (el.dataset.k === key && (!s || el.firstChild?.getAttribute('src'))) return; el.dataset.k = key; el.replaceChildren(); el.setAttribute('aria-label', s ? `${ITEMS[s[0]].name}${s[1] > 1 ? `, ${s[1]}` : ''}` : 'Empty slot'); if (!s) return;
  el.append(h('img', { src: picture(s[0]), alt: '', draggable: 'false' })); if (s[1] > 1) el.append(h('b', {}, String(s[1]))); const t = ITEMS[s[0]]; if (t.tool && s[2] < t.wear) el.append(h('i.wear', { style: { '--w': s[2] / t.wear } }));
}
export class Panel {
  /** v gives: me(), craft(), send(order), say(text), closed(), online */
  constructor(root, v) {
    this.v = v; this.tab = 'bag'; this.pick = null; this.open = false; this.key = '';
    this.el = h('div.csheet', { hidden: true, onclick: e => { if (e.target === this.el && this.outside) this.close(); this.outside = false; } }); root.append(this.el); this.el.addEventListener('pointerdown', e => { this.outside = e.target === this.el; }); this.drag = null;
    this.el.addEventListener('pointerdown', e => this.down(e)); this.el.addEventListener('pointermove', e => this.moved(e)); this.el.addEventListener('pointerup', e => this.up(e)); this.el.addEventListener('pointercancel', () => this.cancel());
  }
  show(tab) { this.tab = tab; this.pick = null; this.open = true; this.el.hidden = false; this.key = ''; this.render(); }
  close() { if (!this.open) return; this.cancel(); this.open = false; this.el.hidden = true; this.el.replaceChildren(); this.v.closed(this.tab); }
  state() { const r = this.v.me(), C = this.v.craft(), bag = C.bagOf(r), box = r.box ? C.boxes.get(r.box) : null; return { r, C, bag, box, hand: bag.creative ? bag.c : bag.s }; }
  /** Redraws when something changed. */
  render() {
    if (!this.open) return; const { r, C, bag, box, hand } = this.state(); if ((this.tab === 'chest' || this.tab === 'furnace') && !box) { if (this.asked && performance.now() - this.asked < 2500) return; this.close(); return; } this.asked = 0;
    const key = JSON.stringify([this.tab, hand, box, bag.creative, this.pick, r.inv.wood, r.inv.stone, this.v.sel(), this.v.purse(), r.pack]); if (key === this.key || this.drag?.ghost) return; this.key = key; const at = this.scroll?.scrollTop || 0;
    const tabs = box && (this.tab === 'chest' || this.tab === 'furnace') ? [[this.tab, this.tab === 'chest' ? 'Chest' : box.type === 'campfire' ? 'Camp fire' : 'Furnace']] : [['bag', bag.creative ? 'All blocks' : 'Bag'], ...(bag.creative ? [] : [['stock', 'Wood & stone'], ['craft', 'Crafting']])];
    const body = this.tab === 'craft' ? this.recipes(C, r) : this.tab === 'stock' ? this.stock(r) : this.tab === 'chest' ? this.chest(box, hand) : this.tab === 'furnace' ? this.furnace(box, hand) : bag.creative ? this.creative(bag) : this.inventory(r, hand);
    this.scroll = h('div.cbody', {}, body);
    this.el.replaceChildren(h('div.cpanel', { role: 'dialog', 'aria-modal': 'true', 'aria-label': tabs.find(t => t[0] === this.tab)?.[1] || 'Bag' }, h('header', {}, h('nav', {}, tabs.map(([k, l]) => h('button.ctab', { 'aria-pressed': k === this.tab, onclick: () => { this.tab = k; this.pick = null; this.render(); } }, l))), this.v.online || this.tab === 'chest' || this.tab === 'furnace' ? null : h('button.ctab.mode', { 'aria-pressed': bag.creative, onclick: () => { this.v.send({ t: 'c_mode', on: !bag.creative }); this.tab = 'bag'; this.pick = null; this.render(); } }, 'Creative'), h('button.rb', { 'aria-label': 'Close', onclick: () => this.close() }, icon('x'))), this.scroll));
    this.scroll.scrollTop = at;
  }
  slot(where, i, s, extra) { const el = h('button.cslot', { type: 'button', 'data-at': `${where},${i}`, 'aria-pressed': !!this.pick && this.pick[0] === where && this.pick[1] === i, ...extra }); slotFill(el, s); return el; }
  grid(where, list, from, to) { return h('div.cgrid', {}, list.slice(from, to).map((s, i) => this.slot(where, from + i, s))); }
  bagGrids(hand) { return [this.grid('b', hand, HOTBAR, BAG), h('div.chotrow', {}, this.grid('b', hand, 0, HOTBAR))]; }
  actions(hand, box) {
    const s = this.pick && (this.pick[0] === 'b' ? hand : box?.s)?.[this.pick[1]]; if (!s) return h('p.cnote', {}, box ? 'Tap a stack to move it across. Drag it to choose the slot.' : 'Drag a stack, or tap it and then tap where it goes.');
    const at = [...this.pick], half = Math.ceil(s[1] / 2);
    return h('div.cacts', {}, h('b', {}, ITEMS[s[0]].name), s[1] > 1 && h('button.ctab', { 'aria-pressed': this.pick[2] === half, onclick: () => { this.pick = [at[0], at[1], this.pick[2] ? undefined : half]; this.render(); } }, `Half (${half})`), at[0] === 'b' && h('button.ctab', { onclick: () => { this.v.send({ t: 'c_drop', i: at[1], n: this.pick[2] }); this.pick = null; this.render(); } }, 'Throw out'));
  }
  /** Blocks built straight from the wood and stone you carry; breaking one gives them back. */
  stock(r) {
    const cost = b => [b.wood && `${b.wood} wood`, b.stone && `${b.stone} stone`].filter(Boolean).join(', ');
    return [h('p.cpurse', {}, h('span', {}, icon('wood'), `${r.inv.wood} wood`), h('span', {}, icon('stone'), `${r.inv.stone} stone`)), h('div.cstock', {}, Object.entries(BLOCKS).map(([k, b]) => { const pic = h('i.cslot'); slotFill(pic, [k, 1]); return h(`button.cpick${(!b.wood || r.inv.wood >= b.wood) && (!b.stone || r.inv.stone >= b.stone) ? '' : '.short'}`, { type: 'button', 'data-stock': k, 'aria-pressed': this.v.purse() === k, 'aria-label': `${b.name}, ${cost(b)}`, onclick: () => this.v.stock(k) }, pic, h('b', {}, b.name), h('small', {}, cost(b))); })), h('p.cnote', {}, 'Choose a block, then Place. Breaking it gives the wood and stone back.')];
  }
  inventory(r, hand) { return [h('p.cpurse', {}, h('span', {}, icon('wood'), `${r.inv.wood} wood`), h('span', {}, icon('stone'), `${r.inv.stone} stone`)), ...this.bagGrids(hand), this.actions(hand, null), h('button.ctab.cpack', { type: 'button', onclick: () => { this.pick = null; this.v.send({ t: 'pack', on: r.pack === false }); this.render(); } }, r.pack === false ? 'Put on your pack' : 'Take off your pack')]; }
  creative(bag) {
    const all = [...BLOCK_ITEMS, ...Object.keys(ITEMS).filter(k => !BLOCK_ITEMS.includes(k))];
    return [h('p.cnote', {}, 'Tap anything to put it in the chosen place of your bar. Nothing runs out.'), h('div.chotrow', {}, h('div.cgrid', {}, bag.c.map((s, i) => { const el = this.slot('h', i, s); el.setAttribute('aria-pressed', i === this.v.sel()); return el; }))), h('div.cgrid', {}, all.map(k => { const el = h('button.cslot', { type: 'button', 'data-give': k }); slotFill(el, [k, 1, ITEMS[k].wear]); return el; }))];
  }
  recipes(C, r) {
    const have = k => count(C.bagOf(r).s, k), list = Object.entries(RECIPES).map(([id, q]) => [id, q, C.possible(r, q)]).sort((a, b) => (b[2] > 0) - (a[2] > 0));
    return [h('p.cpurse', {}, h('span', {}, icon('wood'), `${r.inv.wood} wood`), h('span', {}, icon('stone'), `${r.inv.stone} stone`)), ...list.map(([id, q, n]) => {
      const W = q.arm && WEAPONS[q.arm], out = q.out || q.icon || (q.arm ? 'iron' : q.give.wood ? 'log' : 'cobble'), title = q.out ? `${ITEMS[q.out].name}${q.n > 1 ? ` × ${q.n}` : ''}` : W ? (q.whole ? W.name : `${W.ammo || `${W.name} rounds`} × ${q.n}`) : q.give.wood ? `Wood × ${q.give.wood}` : `Stone × ${q.give.stone}`;
      const need = [...Object.entries(q.need).map(([k, v]) => h(`span${have(k) >= v ? '' : '.no'}`, {}, `${v} ${nameOf(k)}`, h('small', {}, ` (${have(k)})`))), ...Object.entries(q.purse || {}).map(([k, v]) => h(`span${r.inv[k] >= v ? '' : '.no'}`, {}, `${v} ${k}`, h('small', {}, ` (${r.inv[k]})`)))];
      const pic = h('i.cslot'); slotFill(pic, [out, 1, ITEMS[out].wear]);
      return h(`div.crow${n > 0 ? '' : '.short'}`, { 'data-r': id }, pic, h('div', {}, h('b', {}, title), h('p', {}, need)), h('button.cmake', { type: 'button', disabled: n <= 0, onclick: () => { this.v.send({ t: 'c_craft', r: id, n: 1 }); this.render(); } }, 'Make'));
    })];
  }
  chest(box, hand) { return [this.grid('c', box.s, 0, box.s.length), h('h3', {}, 'Your bag'), ...this.bagGrids(hand), this.actions(hand, box)]; }
  furnace(box, hand) {
    return [h('div.cfurn', {}, h('div', {}, h('small', {}, 'Put in'), this.slot('c', 0, box.s[0]), box.type === 'campfire' ? null : [h('small', {}, 'Fuel'), this.slot('c', 1, box.s[1])]), h('div.cprog', {}, h('i.fire', { style: { '--v': box.max ? box.burn / box.max : 0 } }), h('i.arrow', { style: { '--v': box.p / 4 } })), h('div', {}, h('small', {}, 'Result'), this.slot('c', 2, box.s[2]))),
      h('p.cnote', {}, box.type === 'campfire' ? 'Put raw meat in and it cooks over the fire.' : 'Cobblestone makes stone, sand makes glass, raw meat cooks, raw metal makes bars, logs make coal. Coal, wood and sticks burn.'), ...this.bagGrids(hand), this.actions(hand, box)];
  }
  // ---- touch
  target(e) { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.cslot[data-at]'); if (!el) return null; const [w, i] = el.dataset.at.split(','); return [w, +i]; }
  down(e) {
    const el = e.target.closest?.('.cslot'); if (!el) return; if (el.dataset.give) { this.drag = { give: el.dataset.give, x: e.clientX, y: e.clientY, scroll: true }; return; } if (!el.dataset.at) return;
    const from = this.target(e); if (!from) return; this.drag = { from, x: e.clientX, y: e.clientY, img: el.querySelector('img')?.src, ghost: null }; try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
  }
  moved(e) {
    const d = this.drag; if (!d || d.scroll || !d.img) return; if (!d.ghost && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) { d.ghost = h('img.cdrag', { src: d.img, alt: '' }); this.el.append(d.ghost); }
    if (d.ghost) d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  }
  cancel() { this.drag?.ghost?.remove(); this.drag = null; }
  up(e) {
    const d = this.drag; if (!d) return; const far = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10; this.drag = null; d.ghost?.remove();
    if (d.give) { if (!far) this.v.send({ t: 'c_give', k: d.give, i: this.v.sel() }); this.render(); return; }
    const to = this.target(e), from = d.from; if (from[0] === 'h') { this.v.select(from[1]); this.render(); return; }
    const { hand, box, bag } = this.state(), list = w => w === 'b' ? hand : box?.s;
    if (far) { if (to && to[0] !== 'h') this.v.send({ t: 'c_move', a: from, b: to }); this.pick = null; }
    else if (this.pick && to && (this.pick[0] !== to[0] || this.pick[1] !== to[1])) { this.v.send({ t: 'c_move', a: this.pick.slice(0, 2), b: to, n: this.pick[2] }); this.pick = null; }
    else if (this.pick) this.pick = null;
    else if (list(from[0])?.[from[1]]) { if (box && !bag.creative) this.v.send({ t: 'c_quick', a: from }); else this.pick = [from[0], from[1]]; }
    this.key = ''; this.render();
  }
}
