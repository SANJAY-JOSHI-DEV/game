// What the game knows about the ground and about blocks, turned into the names the sounds use.
import { cover } from '../core/world.js';
import { baseKind } from '../core/blocks.js';

const STONE = /^(stone|brick|bricks|cobble|mossy|roof|cslab|cstairs|furnace|coal_ore|iron_ore|gold_ore|plaster|white|red|blue|green|yellow|black)$/;
/** 'wood' | 'stone' | 'earth' | 'glass' | 'sand' | 'metal' for a block kind. */
export function materialOf(kind) {
  const k = baseKind(String(kind));
  if (k === 'glass' || k === 'lamp' || k === 'lantern') return 'glass';
  if (k === 'sand' || k === 'gravel') return 'sand';
  if (k === 'dirt' || k === 'grass' || k === 'leaves' || k === 'thatch') return 'earth';
  if (k === 'iron_block' || k === 'gold_block') return 'metal';
  return STONE.test(k) ? 'stone' : 'wood';
}
/** The footstep surface at a place where someone stands at height `y`. */
export function surfaceAt(sim, x, y, z) {
  const g = sim.g, h = g.raw(x, z), deck = g.onDeck(x, z);
  if (!deck && h < .02 && y < .3) return 'water';
  if (y > h + .6 || deck) {
    const b = sim.blocks?.get(Math.floor(x), Math.floor(y - .25), Math.floor(z));
    if (!b) return 'wood';
    const m = materialOf(b.t);
    return m === 'stone' || m === 'metal' || m === 'glass' ? 'stone' : m === 'sand' ? 'sand' : m === 'earth' ? 'dirt' : 'wood';
  }
  if (sim.smoothRoad(x, z)) return 'dirt';
  if (h < .5) return 'sand';
  const [dirt, forest, rock] = cover(x, z, h, 0);
  return rock > .5 ? 'stone' : dirt > .5 || forest > .6 ? 'dirt' : 'grass';
}
