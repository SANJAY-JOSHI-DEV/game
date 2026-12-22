// First steps in the world. Progress is read from the real state, never guessed.
export const GOALS = [
  { text: 'Claim 500 m² of land', n: 500, at: (s, r) => s.land.areaOf(r.id), give: { wood: 20 }, unit: 'm²' },
  { text: 'Chop down 2 trees', n: 2, at: (s, r) => r.score.trees || 0, give: { stone: 20 } },
  { text: 'Break 2 boulders', n: 2, at: (s, r) => r.score.rocks || 0, give: { wood: 20 } },
  { text: 'Place 12 blocks', n: 12, at: (s, r) => r.score.blocks || 0, give: { wood: 30, stone: 30 } },
  { text: 'Put up 2 structures with Build', n: 2, at: (s, r) => r.score.built || 0, give: { wood: 40, stone: 40 } },
  { text: 'Talk a neighbour into peace', n: 1, at: (s, r) => s.list.filter(p => p.bot?.mem.get(r.id)?.peace).length, give: { wood: 40, stone: 40 } },
  { text: 'Own 2,000 m² of land', n: 2000, at: (s, r) => s.land.areaOf(r.id), give: { wood: 60, stone: 60 }, unit: 'm²' },
  { text: 'Take over unguarded rival land', n: 1, at: (s, r) => r.score.takeover || 0, give: { wood: 80, stone: 80 } },
  { text: 'Own 6,000 m² of land', n: 6000, at: (s, r) => s.land.areaOf(r.id), give: { wood: 120, stone: 120 }, unit: 'm²' },
  { text: 'Place 150 blocks', n: 150, at: (s, r) => r.score.blocks || 0, give: { wood: 150, stone: 150 } },
  { text: 'Own a full hectare of land', n: 10000, at: (s, r) => s.land.areaOf(r.id), give: { wood: 200, stone: 200 }, unit: 'm²' },
];
