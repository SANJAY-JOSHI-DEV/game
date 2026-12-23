// Numbers of the city side in one place: weapons, prices, wanted levels, who the city people are. No graphics, no DOM.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), num = (v, a, b, d = 0) => (Number.isFinite(v) ? clamp(v, a, b) : d);
/** Order matters: the index travels over the network. gap: s between attacks, hit: s from the press to the blow. */
export const WEAPONS = {
  fists: { name: 'Fists', melee: true, dmg: 9, range: 1.55, arc: 1.15, gap: .46, hit: .2 },
  bat: { name: 'Bat', melee: true, dmg: 27, range: 2.0, arc: 1.25, gap: .82, hit: .36, price: 60 },
  pistol: { name: 'Pistol', dmg: 25, range: 55, near: 18, spread: .012, gap: .26, mag: 12, max: 120, load: 1.5, price: 150, pack: 36, packPrice: 30 },
  rifle: { name: 'Rifle', dmg: 19, range: 90, near: 34, spread: .02, gap: .125, mag: 30, max: 240, load: 2.1, price: 600, pack: 60, packPrice: 70 },
};
export const KEYS = [null, ...Object.keys(WEAPONS)];
/** The third blow of a quick series is a kick: slower, wider and harder. */
export const KICK = { dmg: 17, range: 1.8, gap: .72, hit: .3 };
export const HP = 100, HEAL = { wait: 6, rate: 7 }, KO = 4.6, SAFE = 20, SAFE_R = 22, ROLL = { time: .62, speed: 6.6, gap: 1.05, dodge: .42 }, PURSE = 999999;
export const START = { money: 120, guns: { fists: 1, bat: 1, pistol: [12, 24] } };
/** City people by number: their job and looks follow from the number, so nothing about them has to be sent. */
export const FOLK = { walker: 18, officer: 6, raider: 7 }, CARS = { traffic: 8, police: 3 };
const WALK = [21, 22, 24, 25, 26, 27, 28], RAID = [27, 24, 26];
export const roleOf = i => (i <= FOLK.walker ? 'walker' : i <= FOLK.walker + FOLK.officer ? 'officer' : 'raider');
export const lookOf = i => { const r = roleOf(i); return r === 'walker' ? WALK[(i * 5) % WALK.length] : r === 'officer' ? 23 : RAID[i % RAID.length]; };
export const ROLE = { walker: { hp: 60, run: 5.3, walk: 1.35 }, officer: { hp: 110, run: 5.3, walk: 1.6 }, raider: { hp: 80, run: 4.7, walk: 1.5 } };
/** What people do; the index travels over the network. */
export const ST = ['walk', 'idle', 'flee', 'down', 'fight', 'hands'];
/** Wanted level: heat adds up from crimes and cools down while the police cannot see you. */
export const CRIME = { shot: .5, hit: 1, down: 1, steal: 1, police: 1.5, ram: .6 }, STARS = 5, LOSE = [0, 9, 11, 13, 15, 18], OFFICERS = [0, 2, 3, 4, 5, 6], PATROL = [0, 1, 1, 2, 2, 3], ARREST = { time: 1.6, r: 1.7, fine: 40 };
/** Two people a player can be; everyone else in the cast lives in the city. */
export const CLIPS = ['punchA', 'punchB', 'kick', 'bat', 'shoot'];
