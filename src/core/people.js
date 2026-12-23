// The people a player can be. The index is part of saved games: only ever add at the end.
/** Slots 0 to 18 were the stand-in cast of version 0.3. Whoever was saved with one becomes the new person named here. */
const BEFORE = [19, 24, 21, 27, 21, 24, 27, 26, 23, 26, 25, 20, 25, 22, 20, 22, 28, 28, 22];
/** file, body type, name, what they wear, pack: height of its top and depth behind the spine (m), so long hair rests on it. */
const NEW = [
  ['ranger', 'm', 'Ranger', 'Softshell vest, climbing trousers, trek pack'], ['trailblazer', 'f', 'Trailblazer', 'Shell jacket, trail tights, trek pack', [1.46, .25]], ['skyline', 'm', 'Skyline', 'Blue and white runner'], ['blossom', 'f', 'Blossom', 'Pink hoodie, headphones', [1.41, .37]], ['sentinel', 'm', 'Sentinel', 'Load vest, beanie'],
  ['viper', 'm', 'Viper', 'Green hoodie, glow pack'], ['rescue', 'f', 'Rescue', 'Medic vest, first-aid pack'], ['forge', 'm', 'Forge', 'Check shirt, tool belt'], ['nomad', 'm', 'Nomad', 'Black leather, satchel'], ['horizon', 'f', 'Horizon', 'Plum leather, satchel'],
];
export const PEOPLE = [...BEFORE.map(to => ({ to })), ...NEW.map(([file, sex, label, wears, pack = null]) => ({ file, sex, label, wears, pack }))];
/** Indices that can be chosen. */
export const CAST = PEOPLE.map((p, i) => i).filter(i => PEOPLE[i].file);
export const personOf = i => { i = Math.min(PEOPLE.length - 1, Math.max(0, Math.round(i) || 0)); return PEOPLE[i].to ?? i; };
