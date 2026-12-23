// Ready-made places that players can take over: where they stand, their walls, floors, stairs, roofs and furniture.
// Pure data without any import, so that world.js can use it for the ground. Local space of a place: u = right, v = front, y = metres above its ground level.
// tools/holds reads the same plans to build the models, so what you see is what stops you.

/** Shape of the ground: `pad` = flat rectangle [u0, v0, u1, v1] that blends out over PAD_EDGE metres (`edge`: towards the right); null = the ground stays as it is. `pit` = dug out below water. */
const SITES = [
  { id: 'cabin', name: 'Lakeside Cabin', kind: 'cabin', x: -512, z: 214, y: 2.4, yaw: .728, r: 20, pad: [-6.5, -5, 7, 7] },
  { id: 'farm', name: 'Old Farmhouse', kind: 'farm', x: 89, z: 245, y: 5.9, yaw: 0, r: 28, pad: [-17, -10, 17, 14] },
  { id: 'lodge', name: 'Forest Lodge', kind: 'lodge', x: -280, z: 638, y: 14.4, yaw: 2.3, r: 22, pad: [-6, -7, 6, 8] },
  { id: 'tower', name: 'Lookout Rock', kind: 'tower', x: 658, z: 634, y: 26.7, yaw: -2.4, r: 20, pad: [-6, -6, 6, 9] },
  { id: 'mill', name: 'Old Mill', kind: 'mill', x: 97.2, z: -195, y: 2.5, yaw: 0, r: 22, pad: [-7, -5, 3.4, 6.5], edge: 1.6, pit: [4, -3.6, 8.5, 3.4, -.9] },
  { id: 'mine', name: 'Mine Camp', kind: 'mine', x: -615, z: -475, y: 19, yaw: .5, r: 24, pad: [-8, -9, 9, 8] },
  { id: 'hunter', name: 'Hunting Hut', kind: 'hut', x: -213, z: -139, y: 6.45, yaw: 1.1, r: 16, pad: [-5, -4, 5, 6] },
  { id: 'keep', name: 'Stone Keep', kind: 'keep', x: 454, z: -706, y: 9.05, yaw: -.6, r: 26, pad: [-10, -9, 10, 11] },
  { id: 'cliff', name: 'Cliff House', kind: 'cliff', x: -567.5, z: 352, y: 28.3, yaw: Math.PI / 2, r: 22, pad: [-7, -6, 7, 4] },
  { id: 'bridge', name: 'Bridge House', kind: 'bridgehouse', x: 241, z: 450, y: 7.1, yaw: -.5, r: 18, pad: [-5, -5, 6, 7] },
  { id: 'stilts', name: 'Fishing Hut', kind: 'stilts', x: 116, z: -640, y: 1.7, yaw: -Math.PI / 2, r: 16, pad: null },
  { id: 'ranger', name: 'Ranger Station', kind: 'ranger', x: 697, z: -97, y: 8.1, yaw: 0, r: 22, pad: [-6, -5, 7, 8] },
  { id: 'green', name: 'Glasshouse Garden', kind: 'greenhouse', x: 13, z: 761, y: 9.2, yaw: 2.6, r: 22, pad: [-9, -6, 8, 10] },
  { id: 'shelter', name: 'Mountain Shelter', kind: 'shelter', x: -310, z: -752, y: 19.4, yaw: .4, r: 16, pad: [-5, -4, 5, 6] },
];
export const PAD_EDGE = 5;

// ---- building blocks of a plan
// wall: [u0, v0, u1, v1, y0, y1, half thickness, holes [[distance along the wall, width, from, to]], look]; floor: { u0, v0, u1, v1, y, y2?, axis?, up? }
const wall = (u0, v0, u1, v1, y0, y1, t, holes = [], look = '') => ({ u0, v0, u1, v1, y0, y1, t, holes, look });
/** Four walls and a floor. `o.front`, `o.back`, `o.left`, `o.right`: holes as [middle along u or v, width, from, to] above the floor. */
function room(P, u0, v0, u1, v1, o) {
  const f = o.f ?? .35, y1 = f + o.h, t = o.t ?? .14, H = (l, s) => (l || []).map(([m, w, a, b]) => [m - s, w, f + a, f + b]);
  P.walls.push(wall(u0, v1, u1, v1, 0, y1, t, H(o.front, u0), o.look), wall(u0, v0, u1, v0, 0, y1, t, H(o.back, u0), o.look), wall(u0, v0, u0, v1, 0, y1, t, H(o.left, v0), o.look), wall(u1, v0, u1, v1, 0, y1, t, H(o.right, v0), o.look));
  P.floors.push({ u0, v0, u1, v1, y: f, look: o.floor || 'planks' }); P.rooms.push({ u0, v0, u1, v1, y: f, h: o.h, look: o.look });
}
const door = (m, w = 1.4, h = 2.15) => [m, w, 0, h], win = (m, w = 1.1, a = .95, b = 2) => [m, w, a, b];
/** Roof over a rectangle: 'gable' along u or v, or 'shed' rising from low to high towards `to`. */
const gable = (u0, v0, u1, v1, eave, ridge, axis = 'u', look = 'shingle') => ({ type: 'gable', u0, v0, u1, v1, eave, ridge, axis, look });
const shed = (u0, v0, u1, v1, low, high, to = 'v1', look = 'shingle') => ({ type: 'shed', u0, v0, u1, v1, eave: low, ridge: high, to, look });
/** Furniture and yard things: half width, half depth, height. Zero height = nothing to bump into. */
export const THINGS = {
  bed: [.5, 1, .55], bunk: [.5, 1, 1.7], chest: [.45, .28, .55], table: [.75, .42, .78], bench: [.7, .18, .46], stool: [.18, .18, .46], stove: [.34, .3, 1.1], hearth: [.8, .38, 2.4], shelf: [.6, .18, 1.8], desk: [.7, .35, .78], crate: [.38, .38, .74], barrel: [.33, .33, .92], sacks: [.55, .35, .6], woodpile: [1.1, .36, 1.1], well: [.8, .8, .9], boat: [.75, 1.9, .6], trough: [.9, .3, .5], block: [.3, .3, .5], rack: [1.1, .12, 1.7], hide: [.8, .08, 1.8], cart: [.55, .8, 1.15], millstone: [.75, .75, .95], planter: [1.7, .5, .8], bed2: [1.6, .6, .35], barrow: [.35, .7, .6], board: [.8, .08, 1.9], mast: [.18, .18, 9], firepit: [.55, .55, .35], rocks: [1.2, 1, 1.4], hay: [.8, .8, 1.2], signpost: [.1, .1, 1.9], lamp: [.08, .08, 2.4], scarecrow: [.12, .12, 1.7], oar: [0, 0, 0], line: [0, 0, 0], rug: [0, 0, 0], tools: [0, 0, 0], sawhorse: [.7, .3, .8], tank: [.6, .6, 1.6], generator: [.5, .35, .8], compost: [.7, .6, .9], net: [.9, .1, 1.7], beehive: [.28, .28, .9],
};
const plan = make => { const P = { walls: [], floors: [], rooms: [], roofs: [], things: [], fences: [], flag: [0, 6], door: [0, 3], bed: [0, 0], chest: [0, 0] }; make(P, (k, u, v, a = 0, y) => { P.things.push([k, u, v, a, y]); if (k === 'bed' || k === 'bunk') P.bed = [u, v]; if (k === 'chest') P.chest = [u, v]; }); return P; };
const Q = Math.PI / 2, ramp = (u0, v0, u1, v1, y, y2, axis, up = true) => ({ u0, v0, u1, v1, y, y2, axis, up, look: 'stairs' });
const rail = (P, u0, v0, u1, v1, y, h = 1) => P.walls.push(wall(u0, v0, u1, v1, y - .1, y + h, .05, [], 'rail')), skirt = (P, u0, v0, u1, v1, y, y0 = 0) => P.walls.push(wall(u0, v0, u1, v1, y0, y, .06, [], 'skirt'));

export const PLANS = {
  cabin: plan((P, put) => {
    room(P, -4, -3, 4, 3, { f: .4, h: 2.6, t: .15, look: 'log', front: [door(-1.2), win(1.9, 1.5)], back: [win(-1.2, 1.2), win(2.2, 1)], left: [win(.4, 1.2)] });
    P.floors.push({ u0: -4, v0: 3, u1: 4, v1: 5.3, y: .4, look: 'planks' }); rail(P, .1, 5.2, 4, 5.2, .4, .95); rail(P, -4, 5.2, -2.6, 5.2, .4, .95); rail(P, 3.95, 3, 3.95, 5.2, .4, .95); rail(P, -3.95, 3, -3.95, 5.2, .4, .95);
    P.roofs.push(gable(-4.7, -3.7, 4.7, 3.7, 2.75, 5.2)); P.roofs.push(shed(-4.6, 3.2, 4.6, 5.75, 2.35, 3.2, 'v0'));
    put('bed', -3.3, -1.75, 0); put('chest', -3.3, .1, Q); put('hearth', 3.45, -.6, -Q); put('table', 1.1, .9); put('bench', 1.1, .2); put('stool', 2.3, 1.1); put('shelf', .5, -2.65); put('rug', .3, -1); put('bench', 2.4, 3.5, Math.PI, .4);
    put('woodpile', -4.75, -.8, Q); put('boat', 4.6, 9.6, .7); put('block', -5.6, 3.2); put('line', 6.2, -2.5, Q); put('barrel', 4.5, 2.6); P.door = [-1.2, 3]; P.flag = [6, 5.6];
  }),
  farm: plan((P, put) => {
    room(P, -13, -7, -4.5, -.8, { f: .4, h: 2.7, look: 'white', front: [door(-7.5), win(-10.8, 1.2), win(-5.7, .9)], back: [win(-10.4, 1.1), win(-6.4, 1.1)], left: [win(-3.9, 1.1)], right: [win(-3.9, 1.1)] });
    P.floors.push({ u0: -9.6, v0: -.8, u1: -5.2, v1: 1.1, y: .4, look: 'planks' }); P.roofs.push(gable(-13.6, -7.6, -3.9, -.2, 2.95, 6.1, 'u', 'tile'), shed(-9.9, -.7, -4.9, 1.45, 2.45, 3.05, 'v0', 'tile'));
    room(P, 4, -9, 13, -1.5, { f: .06, h: 3.5, t: .1, look: 'barn', floor: 'dirt', front: [[8.5, 3.4, 0, 3.1]], back: [[8.5, 3.4, 0, 3.1]], right: [win(-5.2, 1, 1.6, 2.4)] }); P.roofs.push({ ...gable(3.4, -9.7, 13.6, -.8, 3.3, 7, 'v', 'barn'), hip: 1 });
    put('bed', -12.3, -5.75, 0); put('chest', -12.35, -3.4, Q); put('table', -8.4, -4.6); put('bench', -8.4, -5.3); put('stool', -7.1, -4.4); put('stove', -5, -6.4, -Q); put('shelf', -9.2, -6.65); put('rug', -10.2, -3); put('bench', -5.9, -.4, Math.PI, .4);
    put('hay', 5.1, -7.9); put('hay', 5.2, -6.1, .5); put('hay', 11.9, -7.8, 1); put('cart', 11.6, -4.2, .15); put('barrow', 6, 1.4, 1.1); put('sacks', 5, -2.4); put('trough', 14.2, -4.5, Q); put('well', 0, 1.6); put('woodpile', -14.1, -4.6, Q); put('line', -2.2, -6, Q); put('scarecrow', -8, 8.6); put('barrel', -4, -1.6);
    P.crops = [-14.2, 4.4, -2.6, 12.6]; P.fences.push([-15, 3.6, -1.8, 3.6, [-3.4, 1.6]], [-15, 3.6, -15, 13.4], [-15, 13.4, -1.8, 13.4], [-1.8, 3.6, -1.8, 13.4]); P.door = [-7.5, -.8]; P.flag = [2.4, 5]; P.path = [[-7.5, 1.4, -7.2, 2.5], [-7.2, 2.5, 1, 4.2], [1, 4.2, 1.6, 13], [1, 4.2, 8.5, 0], [8.5, 0, 8.5, -1.2], [1, 4.2, 2.4, 5]];
  }),
  lodge: plan((P, put) => {
    const f = .5; P.rooms.push({ u0: -4.6, v0: -4.5, u1: 4.6, v1: 3.4, y: f, h: 7, look: 'frame' }); P.floors.push({ u0: -4.6, v0: -4.5, u1: 4.6, v1: 3.4, y: f, look: 'planks' }, { u0: -4.9, v0: 3.4, u1: 4.9, v1: 6.4, y: f, look: 'planks' });
    P.walls.push(wall(-3.9, 3.4, 3.9, 3.4, 0, 3.1, .1, [[3.9, 1.6, f, f + 2.3], [1.55, 1.7, f + .35, f + 2.3], [6.25, 1.7, f + .35, f + 2.3]], 'frame'), wall(-3.9, -4.5, 3.9, -4.5, 0, 3.1, .1, [[3.9, 1.6, f + 1, f + 2.2]], 'frame'), wall(-3.75, -4.5, -3.75, 3.4, 0, 2, .12, [], 'none'), wall(3.75, -4.5, 3.75, 3.4, 0, 2, .12, [], 'none'));
    for (const s of [-1, 1]) P.walls.push(wall(s * 4.7, -5, s * 4.7, 3.2, 0, 1.2, .15, [], 'none')); for (const s of [-1, 1]) skirt(P, s * 4.9, 3.4, s * 4.9, 6.4, .45); rail(P, -4.85, 3.4, -4.85, 6.35, f); rail(P, 4.85, 3.4, 4.85, 6.35, f); rail(P, -4.85, 6.35, -1.2, 6.35, f); rail(P, 1.2, 6.35, 4.85, 6.35, f);
    P.roofs.push(gable(-5.2, -5.2, 5.2, 4.3, .15, 7.9, 'v', 'shingle')); put('bed', -2.6, -3.3, 0); put('chest', -1.2, -4.1); put('hearth', 2.7, -2.2, -Q); put('table', 1.4, 1.2); put('bench', 1.4, 1.95); put('bench', 1.4, .45); put('shelf', .9, -4.2); put('rug', .2, -1.2); put('bench', -3, 3.8, Math.PI, f); put('barrel', -4.2, 5.8, 0, f);
    put('woodpile', 5.6, -1.6, Q); put('firepit', 1.5, 9.4); put('bench', 1.5, 11.2, Math.PI); put('block', 6, 2.6); put('lamp', -2, 7.4); P.door = [0, 3.4]; P.flag = [-5.4, 8.2];
  }),
  tower: plan((P, put) => {
    const g = 1.8, up = 5.5; P.rock = [-4.7, -4.7, 4.7, 4.7, g]; P.floors.push({ u0: -4.9, v0: -4.9, u1: 4.9, v1: 4.9, y: g, look: 'none' }, ramp(-1, 4.6, 1, 8.2, g, 0, 'v', false));
    for (const s of [-1, 1]) { P.walls.push(wall(s * 4.8, -4.8, s * 4.8, 4.8, 0, g - .1, .1, [], 'none'), wall(s * 1.05, 4.8, s * 4.8, 4.8, 0, g - .1, .1, [], 'none'), wall(s * 1.05, 4.6, s * 1.05, 6.4, 0, 1, .05, [], 'none')); } P.walls.push(wall(-4.8, -4.8, 4.8, -4.8, 0, g - .1, .1, [], 'none'));
    P.walls.push(wall(-6, -3.12, -6, -3.12, 0, 1, .32, [], 'none'), wall(-5.95, -.96, -5.95, -.96, 0, 1, .28, [], 'none'));   // the two high boulders
    room(P, -2.3, -2.3, 2.3, 2.3, { f: g + .12, h: 3.2, t: .22, look: 'stone', front: [door(-.7, 1.3)], back: [win(0, .5, 1.2, 2.1)], left: [win(0, .5, 1.2, 2.1)] });
    P.floors.push(ramp(2.6, -2.6, 3.75, 2.4, 4.1, g, 'v'), { u0: 2.6, v0: -3.75, u1: 3.75, v1: -2.6, y: 4.1, up: true, look: 'planks' }, ramp(-.4, -3.75, 2.6, -2.6, up, 4.1, 'u'), { u0: -2.9, v0: -3.75, u1: -.4, v1: -2.6, y: up, up: true, look: 'planks' }, { u0: -2.9, v0: -2.6, u1: 2.6, v1: 2.9, y: up, up: true, look: 'planks' });
    P.walls.push(wall(3.2, -2.6, 3.2, 0, g, 2.85, .5, [], 'none'), wall(-2.6, -3.2, 2.6, -3.2, g, 3.8, .3, [], 'none')); rail(P, 3.75, -3.75, 3.75, -2.4, 4.1); rail(P, 3.75, -2.4, 3.75, .4, 3.6); rail(P, 3.75, .4, 3.75, 2, 2.4, .8); rail(P, 1, -3.75, 3.75, -3.75, 4.1); rail(P, -2.9, -3.75, 1, -3.75, up - .3, 1.2);
    rail(P, -2.85, -3.7, -2.85, 2.85, up); rail(P, -2.85, 2.85, 2.55, 2.85, up); rail(P, 2.55, -2.5, 2.55, 2.85, up); rail(P, -.3, -2.55, 2.55, -2.55, up);
    P.roofs.push({ type: 'hip', u0: -3.4, v0: -3.1, u1: 3.1, v1: 3.4, eave: 7.9, ridge: 9.7, look: 'shingle' }); P.posts = [[-2.7, -2.4, up, 8.1], [2.4, -2.4, up, 8.1], [-2.7, 2.7, up, 8.1], [2.4, 2.7, up, 8.1]];
    put('bed', 1.6, -1, 0, g + .12); put('chest', -1.75, -1.7, 0, g + .12); put('stove', -1.8, .5, Q, g + .12); put('stool', .3, .9, 0, g + .12); put('crate', -2.2, 1.6, .2, up); put('desk', 1.4, 2.3, Math.PI, up); put('firepit', 3.4, 7.2); put('woodpile', -5.5, 1, Q); put('barrel', -3.6, 3.6, 0, g); put('crate', -3.7, 2.6, .4, g); P.door = [-.7, 2.3]; P.flag = [-3.8, 7.4];
  }),
  mill: plan((P, put) => {
    room(P, -4, -3, 3.4, 3, { f: .5, h: 2.7, t: .22, look: 'stone', front: [door(-2.2), win(1.2, 1)], back: [win(-2.2, 1), win(1.4, .9)], left: [win(0, 1.1)] });
    P.upper = { u0: -4.15, v0: -3.15, u1: 3.55, v1: 3.15, y: 3.2, h: 2.1, look: 'plank' }; P.roofs.push(gable(-4.7, -3.8, 4.1, 3.8, 5.05, 8, 'u', 'shingle')); P.wheel = { u: 4.75, v: -.2, y: -.15, R: 2.5, w: 1.1 };
    skirt(P, -3.1, 3.1, -1.2, 3.1, .3); P.floors.push({ u0: -3.2, v0: 3, u1: -1.2, v1: 3.9, y: .28, look: 'slab' }); put('bed', -3.3, -1.7, 0); put('chest', -1.9, -2.5); put('millstone', 1.7, 0); put('sacks', .4, -2.4); put('sacks', 2.6, 2.2, .3); put('table', -.9, 1.2, Q); put('stool', -1.8, 1.4); put('shelf', -3.65, 1.3, Q); put('sacks', -3.2, 4.2, .1); put('barrel', -.3, 3.7); put('cart', -5.3, 1.6, .4); put('woodpile', -4.9, -1.6, Q); put('lamp', -4.4, 4.6); P.walls.push(wall(4.75, -2.5, 4.75, 2.1, -2, 2.2, .5, [], 'none')); P.door = [-2.2, 3]; P.flag = [-5.4, 5.6];
  }),
  mine: plan((P, put) => {
    room(P, 3, -3, 7.6, .8, { f: .35, h: 2.3, look: 'plank', front: [door(4.2, 1.3), win(6.4, .9)], back: [win(5.3, 1)], right: [win(-1.1, .8)] }); P.roofs.push(shed(2.5, -3.6, 8.1, 1.7, 2.45, 3.5, 'v1', 'sheet'));
    P.mound = [-4.4, -10.5, 4.4, -3.6, 5.2]; P.walls.push(wall(-1.35, -10, -1.35, -3.6, 0, 3.4, .25, [], 'none'), wall(1.35, -10, 1.35, -3.6, 0, 3.4, .25, [], 'none'), wall(-1.35, -9.4, 1.35, -9.4, 0, 3.4, .4, [], 'none')); for (const s of [-1, 1]) P.walls.push(wall(s * 3, -9, s * 2.6, -5, 0, 3.6, 1.3, [], 'none'), wall(s * 4.6, -9.4, s * 4.5, -3.4, 0, 1.8, .5, [], 'none'));
    P.rails = [0, -9, 6.4]; put('cart', 0, 2.2); put('bed', 7, -1.9, 0); put('chest', 5.2, -2.6); put('stove', 3.5, -2.4, .4); put('table', 6.1, .1); put('stool', 5.1, .1); put('crate', -2.7, -2.4, .2); put('crate', -3.5, -2.1, .5); put('crate', -3, -2.2, .1, .74); put('barrel', 2.4, -.4); put('barrel', 2.3, .5); put('tools', 3, 1, 0, 0); put('rocks', -3.6, 3.4); put('sawhorse', -5.8, .6, .4); put('woodpile', 8.4, -1.2, Q); put('firepit', 3.4, 5); put('bench', 5, 5, Q); put('lamp', 1.9, -3, 0); put('barrow', -1.9, 5, .6); P.door = [4.2, .8]; P.flag = [-5.4, 6.4];
  }),
  hunter: plan((P, put) => {
    room(P, -2.4, -2, 2.4, 2, { f: .35, h: 2.35, look: 'log', front: [door(-.9, 1.3), win(1.1, .9)], back: [win(.6, .9)], left: [win(0, .8)] }); P.roofs.push(gable(-3, -2.7, 3, 3.5, 2.35, 4.4, 'u', 'moss')); P.posts = [[-2.7, 3.2, 0, 2.5], [2.7, 3.2, 0, 2.5]];
    P.floors.push({ u0: -2.4, v0: 2, u1: 2.4, v1: 3.3, y: .3, look: 'planks' }); put('bed', 1.8, -.8, 0); put('chest', .3, -1.65); put('stove', -1.9, -1.4, Q); put('stool', -.9, .2); put('desk', -1.7, .45, Q); put('hide', -4.2, 3, .5); put('rack', 4.3, 1, -Q); put('woodpile', -3.1, -.7, Q); put('firepit', .9, 6.4); put('bench', .9, 8, Math.PI); put('bench', 2.6, 6.2, -Q); put('block', -2.6, 5); put('barrel', 2.9, 2.4); P.door = [-.9, 2]; P.flag = [-4.4, 5.6];
  }),
  keep: plan((P, put) => {
    const up = 5.5; room(P, -4.4, -4, 4.4, 4, { f: .3, h: 4.8, t: .42, look: 'castle', floor: 'slab', front: [door(0, 1.7, 2.6), win(-2.8, .45, 1.6, 2.9), win(2.8, .45, 1.6, 2.9)], back: [win(-2, .45, 1.6, 2.9), win(1, .45, 1.6, 2.9)], right: [win(0, .45, 1.6, 2.9)] });
    P.floors.push({ u0: -4.7, v0: -4.4, u1: 4.7, v1: 4.4, y: up, up: true, look: 'slab' }, ramp(-6.2, -2.6, -4.85, 5.4, up, 0, 'v'), { u0: -6.2, v0: -4.3, u1: -4.6, v1: -2.6, y: up, up: true, look: 'slab' }); P.battlement = [-4.7, -4.4, 4.7, 4.4, up, 1.15];
    P.walls.push(wall(-4.6, -2.5, -4.6, 4.3, up, up + 1.1, .16, [], 'none'), wall(4.6, -4.3, 4.6, 4.3, up, up + 1.1, .16, [], 'none'), wall(-4.6, 4.3, 4.6, 4.3, up, up + 1.1, .16, [], 'none'), wall(-6.2, -4.3, 4.6, -4.3, up, up + 1.1, .16, [], 'none'), wall(-6.15, -4.3, -6.15, -2.6, up, up + 1.1, .12, [], 'none'));
    P.walls.push(wall(-5.5, -4.1, -5.5, 1.2, 0, 2.6, .55, [], 'none'), wall(-5.5, 1.2, -5.5, 3.2, 0, 1.2, .55, [], 'none')); P.turret = [3.7, -3.4, 1.5, 8.6]; P.walls.push(wall(3.7, -3.4, 3.7, -3.4, 0, 8.6, 1.5, [], 'none')); P.slab = up;
    for (const [a, b, c, d] of [[-9.5, 9.6, -1.6, 9.6], [1.6, 9.6, 9.5, 9.6], [9.5, 9.6, 9.5, 1], [-9.5, 9.6, -9.5, 2], [-9.5, -2, -9.5, -8.5], [-9.5, -8.5, -2, -8.5], [9.5, -3, 9.5, -8.5]]) P.walls.push(wall(a, b, c, d, 0, 1.3, .28, [], 'low'));
    put('bed', -3.5, -2.6, 0); put('chest', -2.2, -3.3); put('hearth', 3.55, .8, -Q); put('table', .2, 0, Q); put('bench', -.6, 0, Q); put('bench', 1, 0, Q); put('shelf', -3.75, 1.4, Q); put('barrel', -3.5, 3.1); put('barrel', -2.7, 3.2); put('rug', .2, -2); put('crate', 7.6, 6, .3); put('sacks', 6.4, 7.6, .1); put('well', -7.2, 7); put('hay', 7.4, -4.4); put('firepit', 4.8, 7); put('lamp', -2, 8.7); put('lamp', 2, 8.7); P.door = [0, 4]; P.flag = [3, 6.6];
  }),
  cliff: plan((P, put) => {
    room(P, -5, -3.4, 5, 3, { f: .3, h: 2.6, look: 'modern', back: [door(-2.4), win(1.6, 1.6, 1.2, 2)], front: [[2.6, 2.6, 0, 2.4], [-1.2, 2.6, .25, 2.4], [-3.9, 1.7, .25, 2.4]], left: [win(1, 1.8, .8, 2.2)], right: [win(1.2, 1.8, .6, 2.2)] });
    P.floors.push({ u0: -5.2, v0: 3, u1: 5.2, v1: 7.6, y: .3, look: 'planks' }); P.stilts = [[-4.8, 7.2], [0, 7.2], [4.8, 7.2]]; rail(P, -5.15, 7.55, 5.15, 7.55, .3, 1.05); rail(P, -5.15, 3.2, -5.15, 7.55, .3, 1.05); rail(P, 5.15, 3.2, 5.15, 7.55, .3, 1.05); P.roofs.push({ ...shed(-5.9, -4.1, 5.9, 4.6, 2.85, 4.1, 'v1', 'seam') });
    put('bed', -4.2, -2.1, 0); put('chest', -.95, -3); put('hearth', 4.45, -1.6, -Q); put('table', 1.6, -.4); put('bench', 1.6, .35); put('bench', 1.6, -1.1); put('desk', -4.5, 1.2, Q); put('shelf', .2, -3.05); put('rug', -1.6, .6); put('bench', -3, 6.4, 0, .3); put('stool', -1.2, 6.2, 0, .3); put('planter', 3.2, 7, 0, .3); put('woodpile', 3.4, -3.95); put('tank', 6.2, -2.2); put('lamp', -4.2, -4.6); put('signpost', -4, -6); P.door = [-2.4, -3.4]; P.flag = [-6.6, -5.2];
  }),
  bridge: plan((P, put) => {
    room(P, -3.6, -3, 3.6, 3, { f: .35, h: 2.55, t: .2, look: 'stone', front: [door(-1.4), win(1.6, 1.1)], back: [win(-1.4, 1), win(1.6, 1)], left: [win(0, 1)] }); P.upper = { u0: -4, v0: -3.4, u1: 4, v1: 3.4, y: 2.95, h: 2.3, look: 'timber' }; P.roofs.push(gable(-4.6, -4.1, 4.6, 4.1, 5.05, 8.4, 'u', 'tile'));
    P.floors.push({ u0: -2.4, v0: 3, u1: -.4, v1: 3.9, y: .2, look: 'slab' }); put('bed', -2.9, -1.8, 0); put('chest', -1.5, -2.6); put('hearth', 3.05, -.6, -Q); put('table', .9, .6); put('bench', .9, 1.3); put('stool', -.4, .4); put('shelf', 1.6 - 1.7, -2.65); put('rug', -1, -.6); put('barrel', 3, 3.6); put('barrel', 3.6, 2.8 + .3); put('bench', 1.4, 3.5, Math.PI); put('lamp', -3.4, 4.6); put('signpost', -4.4, 6); put('crate', -4.3, 1.4, .1); put('woodpile', -4.2, -1.3, Q); put('planter', 1.5, 5.6); P.door = [-1.4, 3]; P.flag = [4.6, 5.4];
  }),
  stilts: plan((P, put) => {
    P.floors.push({ u0: -3.6, v0: -3.4, u1: 3.6, v1: 3.6, y: 0, look: 'planks' }, { u0: -.85, v0: 3.6, u1: .85, v1: 12, y: 0, y2: 1.05, axis: 'v', look: 'planks' }); room(P, -2.4, -2.6, 2.4, 1.6, { f: .08, h: 2.3, t: .1, look: 'plank', front: [door(-.8, 1.3), win(1.2, .9)], back: [win(-.9, .9)], right: [win(-.5, 1)], left: [win(-.5, .8)] }); P.roofs.push(gable(-3, -3.3, 3, 2.9, 2.15, 4.3, 'u', 'thatch'));
    P.stilts = [[-3.4, -3.2], [0, -3.2], [3.4, -3.2], [-3.4, 0], [3.4, 0], [-3.4, 3.4], [-.8, 3.4], [.8, 3.4], [3.4, 3.4], [-.8, 6.6], [.8, 6.6], [-.8, 9.4], [.8, 9.4]]; for (const w of [[-3.55, -3.35, 3.55, -3.35], [-3.55, -3.35, -3.55, 3.55], [-3.55, 3.55, -.9, 3.55], [.9, 3.55, 2, 3.55], [3.55, -3.35, 3.55, 1.6]]) rail(P, ...w, 0, .95); rail(P, -.85, 3.6, -.85, 11, .5, .9);
    put('bunk', -1.85, -1.5, 0, .08); put('chest', -.6, -2.25, 0, .08); put('stove', 1.95, -2.1, -.6, .08); put('stool', .3, .3, 0, .08); put('desk', 1.95, .3, -Q, .08); put('net', -3, 2.4, Q, 0); put('barrel', 3.1, -2.8, 0, 0); put('crate', -3.1, -2.7, .2, 0); put('oar', 2.6, 1.8, 0, 0); put('boat', 5.2, 3, .2, -1.75); put('lamp', .95, 11.4, 0, .9); P.door = [-.8, 1.6]; P.flag = [2.2, 12.8]; P.flagY = .9;
  }),
  ranger: plan((P, put) => {
    const f = .8; room(P, -4.2, -3.2, 4.2, 2, { f, h: 2.6, look: 'green', front: [door(-1), win(1.6, 1.6), win(-3, .9)], back: [win(-2, 1.1), win(1.6, 1.1)], left: [win(-.6, 1.1)], right: [win(-.6, 1.1)] }); P.floors.push({ u0: -4.2, v0: 2, u1: 4.2, v1: 4.2, y: f, look: 'planks' }, ramp(-1.9, 4.2, -.1, 5.9, f, 0, 'v', false));
    P.roofs.push(gable(-4.9, -3.9, 4.9, 4.8, 3.1, 5.5, 'u', 'sheet')); P.posts = [[-4.1, 4.1, f, 3.5], [-2, 4.1, f, 3.5], [0, 4.1, f, 3.5], [2.2, 4.1, f, 3.5], [4.1, 4.1, f, 3.5]]; skirt(P, -4.2, 4.2, -1.9, 4.2, f - .1); skirt(P, -.1, 4.2, 4.2, 4.2, f - .1); skirt(P, -4.2, 2, -4.2, 4.2, f - .1); skirt(P, 4.2, 2, 4.2, 4.2, f - .1); rail(P, -4.1, 4.1, -2, 4.1, f); rail(P, 0, 4.1, 4.1, 4.1, f); rail(P, -4.1, 2.1, -4.1, 4.1, f); rail(P, 4.1, 2.1, 4.1, 4.1, f);
    put('bed', -3.5, -1.95, 0); put('chest', -2.2, -2.8); put('desk', 1.6, 1.4, Math.PI); put('stool', 1.6, .7); put('shelf', 0, -2.85); put('stove', 3.7, -2.6, -Q); put('table', 2, -1.4); put('rug', -.8, -.6); put('bench', 2.6, 2.5, Math.PI, f); put('mast', 5.9, -3.4); put('board', 3.4, 6.4); put('signpost', -3.6, 7); put('generator', 5.4, -1.2, Q); put('barrel', 5.3, .4); put('barrel', 5.4, 1.2); put('woodpile', -4.95, -.8, Q); put('tank', 5.4, -5); put('lamp', -2.8, 6.2); P.door = [-1, 2]; P.flag = [5.6, 5.6];
  }),
  green: plan((P, put) => {
    room(P, -6.6, -2.6, 1.6, 2.6, { f: .1, h: 2.15, t: .06, look: 'glass', floor: 'gravel', left: [door(0, 1.4)], right: [door(0, 1.4)], front: [door(-2.6, 1.3)] }); P.roofs.push(gable(-6.7, -2.75, 1.7, 2.75, 2.2, 3.9, 'u', 'glass'));
    room(P, 1.7, -2.4, 6, 2.4, { f: .1, h: 2.4, look: 'brick', floor: 'slab', left: [door(0, 1.4)], front: [door(3, 1.3), win(5, .9)], right: [win(0, 1.2)], back: [win(3.9, 1)] }); P.roofs.push(gable(1.3, -3, 6.6, 3, 2.45, 4.4, 'v', 'tile')); P.dbl = 1;
    put('bed', 5.3, -1.25, 0); put('chest', 4, -2); put('shelf', 2.6, -2.1); put('stove', 5.5, 1.7, -Q); for (const [u, v] of [[-4.7, -1.95], [-1.1, -1.95], [-4.9, 1.95], [-.2, 1.95]]) put('planter', u, v); for (const [u, v] of [[-5, 5], [-5, 7], [-1.2, 5], [-1.2, 7]]) put('bed2', u, v); put('barrel', -7, -2.3); put('tank', 6.7, -2); put('barrow', 1.6, 5.4, .8); put('compost', -7.8, 4.4); put('beehive', -8, 7.6); put('beehive', -7.2, 8.3, .2); put('bench', 4.6, 2.9, Math.PI); put('scarecrow', -3.1, 8.6); put('line', 7.4, 3.4, Q); put('well', 3, 7.6); P.door = [3, 2.4]; P.flag = [6.4, 7];
  }),
  shelter: plan((P, put) => {
    room(P, -2.9, -2.2, 2.9, 2.2, { f: .25, h: 2.1, t: .28, look: 'dry', floor: 'slab', front: [door(-.9, 1.3, 1.95), win(1.4, .7, .9, 1.6)], left: [win(0, .6, .9, 1.6)] }); P.roofs.push(gable(-3.6, -2.95, 3.6, 2.95, 2.15, 3.75, 'u', 'sod')); put('bunk', 2.2, -.9, 0); put('chest', .7, -1.75); put('stove', -2.3, -1.6, Q); put('bench', -1.1, -1.8); put('stool', -.4, .7); put('desk', 1, 1.55, Math.PI);
    P.walls.push(wall(-4.6, 3.4, -4.6, -1.5, 0, 1.25, .3, [], 'low'), wall(-4.6, 3.4, -2.4, 4.6, 0, 1.1, .3, [], 'low')); put('woodpile', 3.55, .2, Q); put('firepit', .8, 5.4); put('bench', .8, 7, Math.PI); put('rocks', 5, -2.6, .7); put('signpost', -2.6, 6.2); put('barrel', 2.4, 2.8); put('lamp', -2.4, 2.8); P.door = [-.9, 2.2]; P.flag = [3.8, 5];
  }),
};

// ---- from plans to the world
const spin = new Map(SITES.map(s => [s.id, [Math.cos(s.yaw), Math.sin(s.yaw)]])), out = (s, u, v) => { const [c, n] = spin.get(s.id); return [s.x + u * c + v * n, s.z - u * n + v * c]; };
const local = (s, x, z) => { const [c, n] = spin.get(s.id), a = x - s.x, b = z - s.z; return [a * c - b * n, a * n + b * c]; }, two = p => p.map(v => Math.round(v * 100) / 100);
/** The places: `x, z` middle, `y` ground level, `yaw` turn (front looks along sin, cos), `r` radius of the land that belongs to it. */
export const HOLDS = SITES.map(s => { const P = PLANS[s.id], at = p => two(out(s, ...p)); return { id: s.id, name: s.name, x: s.x, z: s.z, y: s.y, yaw: s.yaw, r: s.r, kind: s.kind, door: at(P.door), flag: at(P.flag), bed: at(P.bed), chest: at(P.chest) }; });
export const holdOf = id => HOLDS.find(h => h.id === id);
export const toWorld = (id, u, v) => out(SITES.find(s => s.id === id), u, v), toLocal = (id, x, z) => local(SITES.find(s => s.id === id), x, z);
/** Quick look-up: which places can matter at a point. */
const CELL = 64, REACH = 40, cells = new Map(), key = (x, z) => (Math.floor(x / CELL) + 64) * 256 + Math.floor(z / CELL) + 64, none = [];
for (const s of SITES) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = (Math.floor(s.x / CELL) + i) * CELL, z = (Math.floor(s.z / CELL) + j) * CELL; if (x > s.x + REACH || x + CELL < s.x - REACH || z > s.z + REACH || z + CELL < s.z - REACH) continue; const k = key(x, z); (cells.get(k) || cells.set(k, []).get(k)).push(s); }
const about = (x, z) => cells.get(key(x, z)) || none;
/** The place whose land (plus `m` metres) covers this point, or null. */
export function holdAt(x, z, m = 0) { for (const s of m > 12 ? SITES : about(x, z)) if ((x - s.x) ** 2 + (z - s.z) ** 2 < (s.r + m) ** 2) return HOLDS[SITES.indexOf(s)]; return null; }
const box = (b, u, v) => Math.hypot(Math.max(b[0] - u, 0, u - b[2]), Math.max(b[1] - v, 0, v - b[3]));
/** Ground height `h` changed by a place: flat under the house, blending out over PAD_EDGE metres. */
export function pad(x, z, h) {
  for (const s of about(x, z)) { if (!s.pad) continue; const [u, v] = local(s, x, z), p = s.pad, d = Math.hypot(Math.max(p[0] - u, 0) / PAD_EDGE, Math.max(u - p[2], 0) / (s.edge || PAD_EDGE), Math.max(p[1] - v, 0, v - p[3]) / PAD_EDGE); if (d < 1) h += (s.y - h) * (1 - d * d * (3 - 2 * d)); if (s.pit) { const e = box(s.pit, u, v) / .7; if (e < 1 && h > s.pit[4]) h += (s.pit[4] - h) * (1 - e * e * (3 - 2 * e)); } } return h;
}
/** How bare the ground is around a house, 0..1: 1 under floors and in worn yards. Grass, plants and litter stay away from here. */
export function bare(x, z) {
  let b = 0; for (const s of about(x, z)) { const P = PLANS[s.id], [u, v] = local(s, x, z); if (Math.abs(u) > 30 || Math.abs(v) > 30) continue; const near = (d, a, e) => { const t = Math.min(1, Math.max(0, (e - d) / (e - a))); b = Math.max(b, t * t * (3 - 2 * t)); };
    for (const f of P.floors) if (!f.up) near(box([f.u0, f.v0, f.u1, f.v1], u, v), .25, .95); if (P.mound) near(box(P.mound, u, v), 0, 1); if (P.crops) near(box(P.crops, u, v), .1, .6);
    for (const w of P.path || path(s.id)) near(seg(u, v, ...w), .45, 1.25); } return b;
}
/** Where trees and boulders may not stand: the building, its yard and the way to the door. */
export function keepClear(x, z, r = 0) { for (const s of about(x, z)) { const [u, v] = local(s, x, z); if (box(s.pad || [-5, -5, 5, 14], u, v) < 2.5 + r) return true; } return false; }
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0; return Math.hypot(x - ax - dx * t, z - az - dz * t); };
/** Trodden way from the door past the flag, as lines in local space. */
export function path(id) { const P = PLANS[id]; if (P.path) return P.path; const [a, b] = P.door, [c, d] = P.flag, o = id === 'cliff' ? -1 : 1, e = Math.max(...P.floors.filter(f => !f.up && f.u0 <= a && f.u1 >= a).map(f => o > 0 ? f.v1 : -f.v0)) + .6; return P.path = [[a, o * e, a, o * (e + 1.6)], [a, o * (e + 1.6), c, d], [a, o * (e + 1.6), a * .4, o * (e + 5)]]; }

/** Walking surface of a place. Without `max` only the ground floor counts; with it, the highest floor that is not above `max`. */
export function holdFloor(x, z, max) {
  const l = about(x, z); if (!l.length) return null; let b = null; const level = max !== undefined && max !== Infinity;
  for (const s of l) { const [u, v] = local(s, x, z); if (Math.abs(u) > 16 || Math.abs(v) > 16) continue; for (const f of PLANS[s.id].floors) { if (u < f.u0 || u > f.u1 || v < f.v0 || v > f.v1 || f.up && !level) continue; const t = f.y2 === undefined ? 0 : f.axis === 'u' ? (u - f.u0) / (f.u1 - f.u0) : (v - f.v0) / (f.v1 - f.v0), y = s.y + f.y + (f.y2 === undefined ? 0 : (f.y2 - f.y) * t); if ((!level || y <= max) && (b === null || y > b)) b = y; } } return b;
}

/** Lines that stop bodies: { seg: [ax, az, bx, bz, half thickness, 0], y0, y1 } in world space. Openings are left out. */
function solidsOf(s) {
  const P = PLANS[s.id], o = [], add = (u0, v0, u1, v1, t, y0, y1) => { if (y1 - y0 > .03) o.push({ hold: s.id, seg: [...out(s, u0, v0), ...out(s, u1, v1), t, 0], y0: s.y + y0, y1: s.y + y1 }); };
  for (const w of P.walls) {
    const L = Math.hypot(w.u1 - w.u0, w.v1 - w.v0), at = d => [w.u0 + (w.u1 - w.u0) * d / L, w.v0 + (w.v1 - w.v0) * d / L], c = L && Math.min(w.t, .12); let d = 0; if (!L) { add(w.u0, w.v0, w.u1, w.v1, w.t, w.y0, w.y1); continue; }
    for (const [m, q, a, b] of [...w.holes].sort((a, b) => a[0] - b[0])) { if (m - q / 2 - d > .05) add(...at(d), ...at(m - q / 2 - c), w.t, w.y0, w.y1); add(...at(m - q / 2), ...at(m + q / 2), w.t, w.y0, a); add(...at(m - q / 2), ...at(m + q / 2), w.t, b, w.y1); d = m + q / 2 + c; } if (L - d > .05) add(...at(d), ...at(L), w.t, w.y0, w.y1);
  }
  for (const [k, u, v, a, y] of P.things) { const [w, d, h] = THINGS[k]; if (!h) continue; const f = y ?? base(P, u, v), t = Math.min(w, d), e = Math.max(w, d) - t, q = w > d ? a : a + Q; add(u - Math.cos(q) * e, v + Math.sin(q) * e, u + Math.cos(q) * e, v - Math.sin(q) * e, t, f, f + h); }
  for (const [u0, v0, u1, v1, gap] of P.fences) { if (!gap) add(u0, v0, u1, v1, .06, 0, 1.15); else { add(u0, v0, gap[0] - gap[1] / 2, v1, .06, 0, 1.15); if (u1 - gap[0] - gap[1] / 2 > .1) add(gap[0] + gap[1] / 2, v0, u1, v1, .06, 0, 1.15); } }
  for (const [u, v, y0, y1] of P.posts || []) add(u, v, u, v, .09, y0, y1); const [u, v] = P.flag; add(u, v, u, v, .08, P.flagY || 0, (P.flagY || 0) + 7); return o;
}
/** Height of the ground floor under a thing. */
export const base = (P, u, v) => P.floors.reduce((b, f) => !f.up && u > f.u0 && u < f.u1 && v > f.v0 && v < f.v1 ? Math.max(b, f.y) : b, 0);
let all; export const holdSolids = () => all ||= SITES.flatMap(solidsOf);
/** Slopes of a roof as [u0, v0, u1, v1, height at (0, 0), rise per u, rise per v]. */
export function slopes(R) {
  const { u0, v0, u1, v1, eave: e, ridge: r } = R, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, du = (r - e) / ((u1 - u0) / 2), dv = (r - e) / ((v1 - v0) / 2);
  if (R.type === 'shed') { const k = (r - e) / (v1 - v0); return [R.to === 'v1' ? [u0, v0, u1, v1, e - v0 * k, 0, k] : [u0, v0, u1, v1, r + v0 * k, 0, -k]]; }
  if (R.type === 'hip') return [[u0, v0, u1, v1, e - u0 * du, du, 0], [u0, v0, u1, v1, e + u1 * du, -du, 0], [u0, v0, u1, v1, e - v0 * dv, 0, dv], [u0, v0, u1, v1, e + v1 * dv, 0, -dv]];
  return R.axis === 'u' ? [[u0, v0, u1, mv, e - v0 * dv, 0, dv], [u0, mv, u1, v1, e + v1 * dv, 0, -dv]] : [[u0, v0, mu, v1, e - u0 * du, du, 0], [mu, v0, u1, v1, e + u1 * du, -du, 0]];
}
const roofY = (R, u, v) => { let y = null; for (const [a, b, c, d, h, p, q] of slopes(R)) if (u >= a && u <= c && v >= b && v <= d) { const t = h + p * u + q * v; y = y === null ? t : Math.min(y, t); } return y; };
/** Is this point inside a roof or an upper floor? For the camera: `r` = its size. */
export function holdCover(x, y, z, r = .1) {
  for (const s of about(x, z)) { const [u, v] = local(s, x, z), h = y - s.y, P = PLANS[s.id]; if (Math.abs(u) > 16 || Math.abs(v) > 16 || h > 11 || h < -1) continue; for (const R of P.roofs) { const t = roofY(R, u, v); if (t !== null && Math.abs(h - t) < r + .12) return true; } for (const f of P.floors) if (f.up && f.y2 === undefined && u > f.u0 && u < f.u1 && v > f.v0 && v < f.v1 && h < f.y + r && h > f.y - .3 - r) return true; const U = P.upper; if (U && h > U.y - .2 - r && u > U.u0 - r && u < U.u1 + r && v > U.v0 - r && v < U.v1 + r && h < U.y + U.h) return true; if (P.mound && u > P.mound[0] && u < P.mound[2] && v > P.mound[1] && v < P.mound[3] && h > 2.6 - r && h < P.mound[4]) return true; } return false;
}
/** How far a straight line (unit direction) gets, at most `max`: walls with their openings, floors, roofs and furniture stop it. */
export function holdRay(x, y, z, dx, dy, dz, max) {
  let end = max; for (const s of SITES) {
    const ox = s.x - x, oz = s.z - z, f = dx * dx + dz * dz, t = f > 1e-9 ? Math.min(max, Math.max(0, (ox * dx + oz * dz) / f)) : 0; if ((ox - dx * t) ** 2 + (oz - dz * t) ** 2 > 900) continue; const P = PLANS[s.id];
    for (const o of byHold(s.id)) { const [ax, az, bx, bz, w] = o.seg, q = lineHit(x, z, dx, dz, ax, az, bx, bz, w); if (q === null || q >= end) continue; const h = y + dy * q; if (h > o.y0 && h < o.y1) end = Math.max(q, .05); }
    const [u, v] = local(s, x, z), [c, n] = spin.get(s.id), du = dx * c - dz * n, dv = dx * n + dz * c, h = y - s.y, plane = (a, b, e, d, k, p, r) => { const m = dy - p * du - r * dv; if (Math.abs(m) < 1e-6) return; const q = (k + p * u + r * v - h) / m; if (q <= .02 || q >= end) return; const U = u + du * q, V = v + dv * q; if (U >= a && U <= e && V >= b && V <= d) end = q; };
    for (const R of P.roofs) if (R.type === 'hip') { const l = slopes(R); for (const S of l) { const m = dy - S[5] * du - S[6] * dv; if (Math.abs(m) < 1e-6) continue; const q = (S[4] + S[5] * u + S[6] * v - h) / m; if (q <= .02 || q >= end) continue; const U = u + du * q, V = v + dv * q, Y = roofY(R, U, V); if (Y !== null && Math.abs(Y - h - dy * q) < .02) end = q; } } else for (const S of slopes(R)) plane(...S);
    for (const F of P.floors) { const k = F.y2 === undefined ? 0 : (F.y2 - F.y) / (F.axis === 'u' ? F.u1 - F.u0 : F.v1 - F.v0); plane(F.u0, F.v0, F.u1, F.v1, F.y - k * (F.axis === 'u' ? F.u0 : F.v0), F.axis === 'u' ? k : 0, F.axis === 'u' ? 0 : k); }
    const U = P.upper; if (U) for (const [a, b, d, e] of [[U.u0, U.v0, U.u1, U.v0], [U.u0, U.v1, U.u1, U.v1], [U.u0, U.v0, U.u0, U.v1], [U.u1, U.v0, U.u1, U.v1]]) { const q = lineHit(u, v, du, dv, a, b, d, e, .1); if (q !== null && q < end && h + dy * q > U.y && h + dy * q < U.y + U.h) end = q; }
  } return end;
}
let groups; const byHold = id => { if (!groups) { groups = {}; for (const o of holdSolids()) (groups[o.hold] ||= []).push(o); } return groups[id]; };
/** Where a line meets a wall with round ends, seen from above; null = never. */
function lineHit(x, z, dx, dz, ax, az, bx, bz, w) {
  let b = null; const hit = q => { if (q >= 0 && (b === null || q < b)) b = q; }, ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez), f = dx * dx + dz * dz; if (f < 1e-9) return null;
  if (L > 1e-6) { const nx = -ez / L, nz = ex / L; for (const k of [w, -w]) { const px = ax + nx * k, pz = az + nz * k, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) break; const q = ((px - x) * ez - (pz - z) * ex) / D, p = ((px - x) * dz - (pz - z) * dx) / D; if (p >= 0 && p <= 1) hit(q); } }
  for (const [px, pz] of L > 1e-6 ? [[ax, az], [bx, bz]] : [[ax, az]]) { const ux = px - x, uz = pz - z, t = (ux * dx + uz * dz) / f, d2 = (ux - dx * t) ** 2 + (uz - dz * t) ** 2; if (d2 < w * w) hit(t - Math.sqrt((w * w - d2) / f)); } return b;
}
