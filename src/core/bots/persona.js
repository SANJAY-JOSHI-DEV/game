/** Who a bot is. `grow` land, `build` walls, `raid` how readily it takes land, `shape` of its ring, `designs` of its house,
 *  `land` m² it wants, `arms` how much it cares about weapons, `social` how much it talks, visits and follows. */
export const PERSONAS = [
  { id: 'builder', grow: .7, build: 1.2, raid: 0, shape: 'circle', designs: ['long', 'stone'], land: 2200, arms: .3, social: .5, walls: true },
  { id: 'hunter', grow: 1.1, build: .4, raid: .1, shape: 'polygon', designs: ['stilt', 'cabin'], land: 2600, arms: .9, social: .3, walls: false },
  { id: 'raider', grow: 1.2, build: .7, raid: .6, shape: 'triangle', designs: ['tower', 'stone'], land: 3800, arms: 1, social: .3, walls: true },
  { id: 'farmer', grow: 1, build: .7, raid: 0, shape: 'square', designs: ['cabin', 'long'], land: 3200, arms: .2, social: .6, walls: false },
  { id: 'friend', grow: .8, build: 1, raid: .15, shape: 'polygon', designs: ['yard', 'cabin'], land: 2000, arms: .4, social: 1, walls: true },
];
export const personaOf = id => PERSONAS[(id - 1) % PERSONAS.length];
export const designOf = id => { const p = personaOf(id); return p.designs[Math.floor((id - 1) / PERSONAS.length) % p.designs.length]; };
