// Numbers of fighting in one place. No graphics, no DOM.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), num = (v, a, b, d = 0) => (Number.isFinite(v) ? clamp(v, a, b) : d);
/** Order matters: the index travels over the network. gap: s between attacks, hit: s from the press to the blow. */
export const WEAPONS = {
  fists: { name: 'Fists', melee: true, dmg: 9, range: 1.55, arc: 1.15, gap: .46, hit: .2 },
  bat: { name: 'Bat', melee: true, dmg: 27, range: 2.0, arc: 1.25, gap: .82, hit: .36 },
  pistol: { name: 'Pistol', dmg: 25, range: 55, near: 18, spread: .012, gap: .26, mag: 12, max: 120, load: 1.5 },
  rifle: { name: 'Rifle', dmg: 19, range: 90, near: 34, spread: .02, gap: .125, mag: 30, max: 240, load: 2.1 },
  // one arrow on the string, the rest in the quiver; `arrow` m/s: it takes time to fly and drops on the way
  bow: { name: 'Bow', dmg: 34, range: 60, near: 24, spread: .01, gap: .4, mag: 1, max: 40, load: .7, arrow: 46, ammo: 'Arrows' },
};
export const DROP = 9.8;
export const KEYS = [null, ...Object.keys(WEAPONS)];
/** The third blow of a quick series is a kick: slower, wider and harder. */
export const KICK = { dmg: 17, range: 1.8, gap: .72, hit: .3 };
export const HP = 100, HEAL = { wait: 6, rate: 7 }, KO = 4.6, SAFE = 20, SAFE_R = 22, ROLL = { time: .62, speed: 6.6, gap: 1.05, dodge: .42 };
export const START = { guns: { fists: 1, bat: 1, pistol: [12, 24] } };
