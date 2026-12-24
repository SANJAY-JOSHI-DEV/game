// What every name plays. A layer is one take of a recorded sound: { s: sound, g: loudness, d: delay in s, rate: speed }.
// `bus` picks the volume slider, `pri` who wins when all voices are busy, `range` how far it carries, `rev` how much room it gets.
import { surfaceOf, gaitOf } from './mix.js';

const L = (s, g = 1, d = 0, rate = 1) => ({ s, g, d, rate });
const GAIT = { sneak: [.3, .92], walk: [.55, 1], run: [.85, 1.07] };
const S = (bus, make, more) => ({ bus, make: typeof make === 'function' ? make : () => make, pri: 2, range: 45, rev: .06, ...more });
const MATERIAL = { wood: 'Wood', stone: 'Stone', earth: 'Earth', dirt: 'Earth', grass: 'Earth', glass: 'Glass', sand: 'Sand', gravel: 'Sand', metal: 'Metal' };
const mat = (o, fallback) => MATERIAL[o.material] || fallback;
const hurt = o => o.female ? 'hurtF' : 'hurtM';

function step(o, v) {
  const at = surfaceOf(o), gait = gaitOf(o, v), [g, rate] = GAIT[gait] || GAIT.walk, k = g / Math.max(.45, Math.min(1, v));
  const l = [L(`step_${at}`, k, 0, rate)];
  if (gait === 'run') l.push(L(`step_${at}`, k * .35, .012, .8));
  return l;
}

/** Heard through `play(name, loudness, options)`: the caller has already made it quieter with distance. */
export const PLAY = {
  step: S('steps', step, { pri: 1, range: 24, rev: .03 }),
  jump: S('steps', o => [L('cloth', .8), L(o.female ? 'jumpF' : 'jumpM', .5, .02)]),
  climb: S('steps', o => [L('cloth', .9), L('step_wood', .4, .12), L(o.female ? 'jumpF' : 'jumpM', .45, .18), L('cloth', .6, .4)]),
  land: S('steps', o => [L(`step_${surfaceOf(o)}`, .9, 0, .82), L('thump', .7), L('cloth', .45, .03)], { pri: 3 }),
  roll: S('steps', [L('cloth', 1), L('thump', .45, .14), L('cloth', .7, .28)], { pri: 3 }),
  swim: S('steps', [L('splash', .8)], { pri: 2 }),
  door: S('fights', [L('door', 1)], { rev: .12 }),
  chest: S('fights', [L('chest', 1)], { rev: .1 }),
  craft: S('fights', [L('craft', .9), L('placeWood', .5, .22)]),
  eat: S('steps', [L('eat', 1)], { range: 14 }),
  drink: S('steps', [L('drink', 1)], { range: 14 }),
  bed: S('steps', [L('cloth', 1), L('thump', .3, .25), L('cloth', .6, .45)], { range: 14 }),
  pickup: S('ui', [L('pickup', .9)], { pri: 3 }),
  // by strength: a dent, a hard hit, a wreck with glass. `again`: scraping along a wall is one crash that dies down, not one every frame
  crash: S('vehicles', (o, v) => v < .5 ? [L('crashSoft', 1, 0, .9), L('bump', .8)] : v < .78 ? [L('crash', .8), L('bump', .7), L('parts', .3, .25)] : [L('crashHard', 1), L('crash', .7), L('window', .55, .05), L('parts', .5, .5)], { pri: 5, range: 90, rev: .14, again: .5 }),
  stone: S('vehicles', [L('stone', 1)], { pri: 1, range: 20, rev: 0 }),
  creak: S('vehicles', [L('creak', 1)], { pri: 1, range: 20, rev: 0 }),
  bump: S('vehicles', (o, v) => v < .4 ? [L('bump', 1, 0, 1.25)] : [L('bump', 1), L('thump', .5), L('creak', .5, .09)], { pri: 2, range: 30, rev: .02 }),
  shift: S('vehicles', [L('bump', 1, 0, 1.7), L('stone', .25, .03, .7)], { pri: 2, range: 12, rev: 0 }),
  pop: S('vehicles', [L('pop', 1, 0, .85)], { pri: 2, range: 60, rev: .08 }),
  closedStop: S('vehicles', [L('closedStop', .9)], { pri: 4 }),
  dhoolStart: S('vehicles', [L('dhoolStart', .95)], { pri: 4 }),
  dhoolStop: S('vehicles', [L('dhoolStop', .95)], { pri: 4 }),
  horn: S('vehicles', [L('horn', .9)], { pri: 4, range: 110 }),
  carDoor: S('vehicles', [L('carDoor', .9)]),
  carStart: S('vehicles', [L('closedStart', .9)], { pri: 4 }),
  ball: S('fights', [L('thump', .9, 0, 1.5)]),
  talk: S('ui', [L('talk', .5)], { pri: 1 }),
  setWood: S('fights', [L('placeWood', 1)]),
  setStone: S('fights', [L('placeStone', 1)]),
  setEarth: S('fights', [L('placeEarth', 1)]),
  setGlass: S('fights', [L('placeGlass', 1)]),
  setSand: S('fights', [L('placeSand', 1)]),
  setMetal: S('fights', [L('placeMetal', 1)]),
  hoof: S('steps', o => [L(o.hard ? 'step_stone' : 'step_dirt', .75, 0, .72), L('hoof', .7)], { pri: 1, range: 30 }),
  cow: S('nature', [L('cow', 1)], { pri: 3, range: 60, rev: .12 }),
  horse: S('nature', [L('horse', 1)], { pri: 3, range: 60, rev: .12 }),
  stag: S('nature', [L('deer', 1, 0, .85)], { pri: 3, range: 60, rev: .15 }),
  hind: S('nature', [L('deer', .8, 0, 1.15)], { pri: 3, range: 60, rev: .15 }),
  boar: S('nature', [L('cow', .8, 0, 2.1)], { pri: 3, range: 50, rev: .1 }),
  bear: S('nature', [L('cow', 1.2, 0, .52)], { pri: 4, range: 70, rev: .2 }),
  fox: S('nature', [L('fox', .9)], { pri: 3, range: 60, rev: .15 }),
  owl: S('nature', [L('owl', .6)], { pri: 1, rev: .25 }),
  claim: S('ui', [L('claim', .6)], { pri: 3 }),
  take: S('ui', [L('takeover', .9)], { pri: 6, rev: 0 }),
  takeover: S('ui', [L('takeover', .9)], { pri: 6, rev: 0 }),
  lost: S('ui', [L('lost', .9)], { pri: 6, rev: 0 }),
  alarm: S('ui', [L('alarm', .8), L('alarm', .8, .42)], { pri: 6, rev: 0 }),
  no: S('ui', [L('no', .6)], { pri: 5, rev: 0 }),
  click: S('ui', [L('click', .6)], { pri: 5, rev: 0 }),
  axe: S('fights', [L('chop', 1)], { pri: 3, range: 70, rev: .12 }),
  pick: S('fights', [L('pick', 1)], { pri: 3, range: 70, rev: .12 }),
  spade: S('fights', [L('shovel', 1)], { pri: 3 }),
  dig: S('fights', [L('shovel', 1)], { pri: 3 }),
  hammer: S('fights', [L('hammer', 1)], { pri: 3, range: 60 }),
  crack: S('fights', [L('crack', 1), L('crack', .6, .28, .85)], { pri: 4, range: 90, rev: .15 }),
  fall: S('fights', [L('treeFall', 1)], { pri: 5, range: 110, rev: .2 }),
  break: S('fights', o => [L(`break${mat(o, 'Stone')}`, 1)], { pri: 3 }),
  build: S('fights', [L('hammer', .9), L('placeWood', .7, .14), L('hammer', .8, .3, 1.1)], { pri: 3 }),
  bowDraw: S('fights', [L('bowDraw', .8)], { range: 20 }),
  bowShoot: S('fights', [L('bowShoot', .9)], { pri: 4 }),
  arrowHit: S('fights', [L('arrowHit', .9)], { pri: 3 }),
};

/** Heard through `event(name, loudness, place)`: the place makes it quieter and moves it left or right. */
export const EVENT = {
  swing: S('fights', [L('swish', .8)]),
  punch: S('fights', [L('punchHit', 1)], { pri: 4 }),
  thud: S('fights', [L('batHit', 1), L('punchHit', .4)], { pri: 4 }),
  body: S('fights', [L('punchHit', .8, 0, .85), L('cloth', .35)], { pri: 4 }),
  ouch: S('fights', o => [L(hurt(o), .9, .03)], { pri: 4 }),
  fall: S('fights', [L('thump', 1, .34), L('cloth', .7, .3), L('step_dirt', .6, .38, .75)], { pri: 4 }),
  out: S('fights', o => [L(hurt(o), .8, .05, .86), L('lost', .35, .35)], { pri: 5 }),
  pistol: S('fights', [L('pistol', 1)], { pri: 6, range: 320, rev: .12, duck: true, far: 'pistolFar' }),
  rifle: S('fights', [L('rifle', 1)], { pri: 6, range: 380, rev: .14, duck: true, far: 'rifleFar' }),
  dirt: S('fights', [L('hitDirt', .8)], { pri: 3, range: 60 }),
  wood: S('fights', [L('hitWood', .8)], { pri: 3, range: 60 }),
  stone: S('fights', [L('hitStone', .8)], { pri: 3, range: 60 }),
  metal: S('fights', [L('hitMetal', .8)], { pri: 3, range: 60 }),
  empty: S('fights', [L('empty', .7)], { range: 20 }),
  reload: S('fights', [L('reload', .8, .1), L('empty', .5, 1.05)], { pri: 3, range: 25 }),
  draw: S('fights', [L('cloth', .5), L('empty', .35, .09)], { range: 25 }),
  roll: PLAY.roll,
  horn: PLAY.horn,
  // into water, by strength: a foot, a body, a car
  splash: S('steps', (o, v) => v < .45 ? [L('splash', 1, 0, 1.15)] : v < .8 ? [L('splash', 1), L('splash', .6, .09, .8)] : [L('splash', 1, 0, .6), L('splash', .9, .06, .8), L('splash', .5, .3, .7)], { pri: 3, range: 60, rev: .08, again: .15 }),
  crash: PLAY.crash,
};
for (const n of ['eat', 'drink', 'chest', 'craft', 'bowDraw', 'bowShoot', 'arrowHit', 'dig', 'takeover', 'pickup', 'lost', 'door', 'swim']) EVENT[n] = PLAY[n];

/** Names that sound as long as they are kept up: loops(name, loudness, place). */
export const LOOPS = { campfire: { s: 'campfire', bus: 'nature', range: 28 }, furnace: { s: 'campfire', bus: 'nature', range: 16, rate: .8 } };

/** What a car's tyres sound like by ground: [loop, loudness at full speed, how often a stone hits the body per metre]. */
export const TYRES = { road: ['tyreDirt', .8, .05], gravel: ['tyreGravel', .75, .16], grass: ['tyreGrass', .55, .012], wood: ['tyreWood', .8, 0], wet: ['tyreWet', .8, .01] };
/** Footstep surface (audio/ground.js) to the ground under a wheel. */
export const WHEEL = { dirt: 'road', stone: 'gravel', sand: 'gravel', grass: 'grass', wood: 'wood', water: 'wet' };
