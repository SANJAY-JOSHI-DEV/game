// First steps in the world. Progress is read from the real state, never guessed.
/** The first six are the start guide, shown as "Step 1 of 6"; the rest are things to aim for afterwards. */
export const GUIDE = 6;
export const GOALS = [
  { text: '1/6 Walk 10 metres', n: 10, at: (s, r) => Math.hypot(r.x - r.home.x, r.z - r.home.z), give: {} },
  { text: '2/6 Claim 500 m² of land', n: 500, at: (s, r) => s.land.areaOf(r.id), give: { wood: 20 }, unit: 'm²' },
  { text: '3/6 Chop a tree or dig', n: 1, at: (s, r) => (r.score.trees || 0) + (r.score.dug || 0), give: { wood: 20, stone: 20 } },
  { text: '4/6 Build 6 blocks', n: 6, at: (s, r) => r.score.laid || 0, give: { wood: 30, stone: 30 } },
  { text: '5/6 Eat something', n: 1, at: (s, r) => r.score.meals || (s.sys.craft.bagOf(r).creative ? 1 : 0), give: { stone: 40 } },
  { text: '6/6 Set a door or take a place', n: 1, at: (s, r) => (r.score.doors || 0) + (r.score.takeover || 0) + s.sys.holds.mine(r.id).length, give: { wood: 40, stone: 40 } },
  { text: 'Chop down 2 trees', n: 2, at: (s, r) => r.score.trees || 0, give: { stone: 20 } },
  { text: 'Break 2 boulders', n: 2, at: (s, r) => r.score.rocks || 0, give: { wood: 20 } },
  { text: 'Put up 2 structures with Build', n: 2, at: (s, r) => r.score.built || 0, give: { wood: 40, stone: 40 } },
  { text: 'Talk a neighbour into peace', n: 1, at: (s, r) => s.list.filter(p => p.bot?.mem.get(r.id)?.peace).length, give: { wood: 40, stone: 40 } },
  { text: 'Own 2,000 m² of land', n: 2000, at: (s, r) => s.land.areaOf(r.id), give: { wood: 60, stone: 60 }, unit: 'm²' },
  { text: 'Take over unguarded rival land', n: 1, at: (s, r) => r.score.takeover || 0, give: { wood: 80, stone: 80 } },
  { text: 'Own 6,000 m² of land', n: 6000, at: (s, r) => s.land.areaOf(r.id), give: { wood: 120, stone: 120 }, unit: 'm²' },
  { text: 'Place 150 blocks', n: 150, at: (s, r) => r.score.blocks || 0, give: { wood: 150, stone: 150 } },
  { text: 'Own a full hectare of land', n: 10000, at: (s, r) => s.land.areaOf(r.id), give: { wood: 200, stone: 200 }, unit: 'm²' },
];
/** Where a saved player of the older eleven-step list carries on: the start guide counts as done for them. */
export const oldStep = i => i <= 0 ? 0 : i <= 3 ? i + 5 : i + 4;
