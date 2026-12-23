// What can be held, how long things take to break, what they leave behind, and every recipe. Plain data and small functions.
import { BLOCKS, baseKind } from '../blocks.js';
export const STACK = 64, TIERS = ['', 'wood', 'stone', 'iron'], WEAR = [0, 60, 132, 250], SPEEDUP = [1, 3, 5, 8];
const block = k => [k, { name: BLOCKS[k]?.name || BLOCKS[k + '0'].name, place: k }];
export const BLOCK_ITEMS = ['dirt', 'grass', 'sand', 'gravel', 'cobble', 'stone', 'mossy', 'brick', 'bricks', 'planks', 'planks_dark', 'planks_pale', 'log', 'log_pine', 'leaves', 'plaster', 'roof', 'thatch', 'glass', 'white', 'red', 'blue', 'green', 'yellow', 'black', 'iron_block', 'gold_block', 'coal_ore', 'iron_ore', 'gold_ore', 'lamp', 'lantern', 'slab', 'cslab', 'stairs', 'cstairs', 'fence', 'ladder', 'door', 'chest', 'furnace', 'campfire', 'bed'];
/** What can be eaten and how many steps of hunger each gives back. */
export const FOOD = { berries: 2, mushroom: 2, meat_raw: 3, meat_cooked: 8 };
export const ITEMS = Object.fromEntries([...BLOCK_ITEMS.map(block),
  ['stick', { name: 'Stick' }], ['berries', { name: 'Berries' }], ['mushroom', { name: 'Mushroom' }], ['meat_raw', { name: 'Raw meat' }], ['meat_cooked', { name: 'Cooked meat' }], ['hide', { name: 'Hide' }], ['string', { name: 'String' }], ['backpack', { name: 'Backpack' }], ['coal', { name: 'Coal' }], ['raw_iron', { name: 'Raw iron' }], ['iron', { name: 'Iron bar' }], ['raw_gold', { name: 'Raw gold' }], ['gold', { name: 'Gold bar' }],
  ...[1, 2, 3].flatMap(t => [['pick', 'pickaxe'], ['axe', 'axe'], ['shovel', 'shovel']].map(([k, n]) => [`${k}_${TIERS[t]}`, { name: `${TIERS[t][0].toUpperCase()}${TIERS[t].slice(1)} ${n}`, tool: k, tier: t, wear: WEAR[t] }]))]);
export const has = k => Object.hasOwn(ITEMS, k);
export const stackOf = k => ITEMS[k].tool ? 1 : STACK;
/** Kind of block an item becomes; turning kinds take the facing 0..3. */
export const placed = (item, f = 0) => { const k = ITEMS[item]?.place; return !k ? null : BLOCKS[k] ? k : k + (f & 3); };
// seconds by hand, the tool that helps, pickaxe tier needed to get anything, what drops
const B = (hard, tool, drop, need = 0) => ({ hard, tool, drop, need });
const HARD = {
  dirt: B(.75, 'shovel'), grass: B(.8, 'shovel', 'dirt'), sand: B(.65, 'shovel'), gravel: B(.9, 'shovel'), thatch: B(.6, 'axe'), leaves: B(.35, 'axe', null), glass: B(.45, 'pick'), lamp: B(.6, 'pick'), lantern: B(1.2, 'pick'),
  planks: B(1.8, 'axe'), planks_dark: B(1.8, 'axe'), planks_pale: B(1.8, 'axe'), log: B(2.4, 'axe'), log_pine: B(2.4, 'axe'), slab: B(1.4, 'axe'), stairs: B(1.8, 'axe'), fence: B(1.5, 'axe'), ladder: B(.6, 'axe'), door: B(1.8, 'axe'), chest: B(2, 'axe'), plaster: B(1.4, 'pick'),
  white: B(1, 'pick'), red: B(1, 'pick'), blue: B(1, 'pick'), green: B(1, 'pick'), yellow: B(1, 'pick'), black: B(1, 'pick'), roof: B(2.4, 'pick'),
  stone: B(3.6, 'pick'), cobble: B(3.6, 'pick'), mossy: B(3.6, 'pick'), brick: B(3.8, 'pick'), bricks: B(3.6, 'pick'), cslab: B(2.6, 'pick'), cstairs: B(3.4, 'pick'), furnace: B(4, 'pick'), iron_block: B(6, 'pick'), gold_block: B(5, 'pick'),
  campfire: B(1.5, 'axe'), bed: B(1.2, 'axe'), bedh: B(1.2, 'axe', 'bed'), bush_berry: B(.3, 'axe', null), bush: B(.3, 'axe', null), shroom: B(.2, 'axe', null), sprout: B(.2, 'axe', null),
  coal_ore: B(4.5, 'pick', 'coal', 1), iron_ore: B(5, 'pick', 'raw_iron', 2), gold_ore: B(5.5, 'pick', 'raw_gold', 3),
};
export const rule = kind => HARD[baseKind(kind === 'doorx0' || /^doorx/.test(kind) ? 'door' : kind)] || B(1, 'pick');
/** Seconds to break something with this item in hand. */
export function breakTime(r, item) { const t = ITEMS[item], good = t?.tool === r.tool; return Math.max(.15, r.hard / (good ? SPEEDUP[t.tier] : 1)); }
/** What a broken block leaves behind, or null. */
export function dropOf(kind, item) { const r = rule(kind), t = ITEMS[item]; if (r.need && !(t?.tool === 'pick' && t.tier >= r.need)) return null; if (r.drop !== undefined) return r.drop; const b = baseKind(kind); return b === 'doorx' ? 'door' : b; }
/** `#planks` and `#log` stand for any of their sorts. */
export const ANY = { '#planks': ['planks', 'planks_pale', 'planks_dark'], '#log': ['log', 'log_pine'] };
export const matches = (need, item) => need === item || !!ANY[need]?.includes(item);
const R = (out, n, need, purse, give) => ({ out, n, need, ...(purse ? { purse } : {}), ...(give ? { give } : {}) });
/** need = items from the bag, purse = wood/stone taken, give = wood/stone gained (out is then null). */
export const RECIPES = {
  planks: R('planks', 4, { log: 1 }), planks_pale: R('planks_pale', 4, { log_pine: 1 }), planks_timber: R('planks', 4, {}, { wood: 2 }), stick: R('stick', 4, { '#planks': 2 }),
  ...Object.fromEntries([1, 2, 3].flatMap(t => { const m = ['', '#planks', 'cobble', 'iron'][t]; return [['pick', 3], ['axe', 3], ['shovel', 1]].map(([k, n]) => [`${k}_${TIERS[t]}`, R(`${k}_${TIERS[t]}`, 1, { [m]: n, stick: 2 })]); })),
  chest: R('chest', 1, { '#planks': 8 }), campfire: R('campfire', 1, { '#log': 3, stick: 3 }), bed: R('bed', 1, { hide: 2, '#planks': 3 }), string: R('string', 2, { leaves: 3 }), sinew: R('string', 4, { hide: 1 }),
  furnace: R('furnace', 1, { cobble: 8 }), door: R('door', 1, { '#planks': 6 }), ladder: R('ladder', 3, { stick: 7 }), fence: R('fence', 3, { '#planks': 4, stick: 2 }),
  slab: R('slab', 6, { '#planks': 3 }), stairs: R('stairs', 4, { '#planks': 6 }), cslab: R('cslab', 6, { cobble: 3 }), cstairs: R('cstairs', 4, { cobble: 6 }),
  lamp: R('lamp', 2, { glass: 1, coal: 1 }), lantern: R('lantern', 1, { iron: 1, coal: 1 }), planks_dark: R('planks_dark', 4, { '#planks': 4, coal: 1 }),
  cobble: R('cobble', 1, {}, { stone: 1 }), brick: R('brick', 4, { stone: 4 }), mossy: R('mossy', 2, { cobble: 2, leaves: 1 }), bricks: R('bricks', 4, { dirt: 4, coal: 1 }), roof: R('roof', 4, { bricks: 2 }),
  plaster: R('plaster', 4, { sand: 2, dirt: 2 }), thatch: R('thatch', 2, { grass: 4 }),
  white: R('white', 4, { sand: 4 }), red: R('red', 2, { white: 2, bricks: 1 }), blue: R('blue', 2, { white: 2, gravel: 1 }), green: R('green', 2, { white: 2, leaves: 1 }), yellow: R('yellow', 2, { white: 2, sand: 1 }), black: R('black', 2, { white: 2, coal: 1 }),
  iron_block: R('iron_block', 1, { iron: 9 }), iron: R('iron', 9, { iron_block: 1 }), gold_block: R('gold_block', 1, { gold: 9 }), gold: R('gold', 9, { gold_block: 1 }),
  // straight to the weapon belt: arm = rounds, or the weapon itself with its first rounds
  ammo_pistol: { out: null, n: 24, need: { iron: 1, coal: 1 }, arm: 'pistol' }, rifle: { out: null, n: 30, need: { iron: 5, '#planks': 2, stick: 1 }, arm: 'rifle', whole: true }, ammo_rifle: { out: null, n: 30, need: { iron: 1, coal: 2 }, arm: 'rifle' },
  bow: { out: null, n: 6, need: { stick: 3, string: 3 }, arm: 'bow', whole: true, icon: 'string' }, arrows: { out: null, n: 6, need: { stick: 1, cobble: 1 }, arm: 'bow', icon: 'stick' },
  timber: R(null, 1, { '#log': 1 }, null, { wood: 3 }), rubble: R(null, 1, { cobble: 1 }, null, { stone: 1 }),
};
export const SMELT_TIME = 4;
export const SMELT = { meat_raw: 'meat_cooked', cobble: 'stone', sand: 'glass', raw_iron: 'iron', raw_gold: 'gold', log: 'coal', log_pine: 'coal' };
/** Seconds one unit of fuel burns. */
export const FUEL = { coal: 32, log: 8, log_pine: 8, planks: 6, planks_pale: 6, planks_dark: 6, stick: 2 };
