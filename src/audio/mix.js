// The arithmetic of the sound engine, free of WebAudio so it can be tested: distance, side, choice of take, the voice limit, engine layers.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const MAX_VOICES = 24;

/** A sound `d` metres away: loudness, how much treble is left, and silence at `range`. */
export function distance(d, range) {
  if (d >= range) return null;
  const near = 3, roll = near / (near + Math.max(0, d - near) * .55), edge = 1 - clamp((d / range - .6) / .4);
  return { gain: roll * edge, lowpass: Math.round(20000 * Math.pow(.045, clamp(d / range))) };
}
/** Left (-1) to right (1) for a place, seen by a listener at [x, z, yaw]; yaw 0 looks along +z. */
export function side(ear, x, z) {
  const dx = x - ear[0], dz = z - ear[1], d = Math.hypot(dx, dz);
  return d < .5 ? 0 : -Math.sin(Math.atan2(dx, dz) - ear[2]) * .8 * clamp(d / 6);
}
/** Any of `n` takes, never the one just played. */
export function pick(n, last, random = Math.random) {
  if (n < 2) return 0;
  if (!(last >= 0 && last < n)) return Math.floor(random() * n);
  const i = Math.floor(random() * (n - 1));
  return i >= last ? i + 1 : i;
}
/** Which playing voice makes room for one of priority `pri`: null = there is room, -1 = drop the new one, else its index. */
export function steal(voices, pri, max = MAX_VOICES) {
  if (voices.length < max) return null;
  let at = -1;
  for (let i = 0; i < voices.length; i++) {
    const v = voices[i], w = voices[at];
    if (v.pri <= pri && (at < 0 || v.pri < w.pri || v.pri === w.pri && v.t < w.t)) at = i;
  }
  return at;
}
/** How loud each engine loop is at `hz`; `own` are the loops' firing frequencies, lowest first. A loop plays alone near its own pitch and
 *  hands over around the middle to the next, so none is heard stretched by more than 1.35. The loops run in step, which makes their sum
 *  a little louder than unrelated sounds: the curve lies between equal power and equal sum. */
export function layers(hz, own) {
  const w = own.map(() => 0), n = own.length;
  if (hz <= own[0]) w[0] = 1;
  else if (hz >= own[n - 1]) w[n - 1] = 1;
  else {
    let i = 0; while (hz > own[i + 1]) i++;
    const k = clamp((Math.log(hz / own[i]) / Math.log(own[i + 1] / own[i]) - .3) / .4), a = Math.cos(k * Math.PI / 2), b = Math.sin(k * Math.PI / 2), even = Math.pow(a * a + b * b + .5 * a * b, -.5);
    w[i] = a * even; w[i + 1] = b * even;
  }
  return w;
}
/** Shares of the loops recorded under load and off load. */
export const balance = load => ({ on: Math.sin(clamp(load) * Math.PI / 2), off: Math.cos(clamp(load) * Math.PI / 2) });
/** Speed at which each gear runs out of revs, m/s. */
const GEARS = [[8, 14, 21, 29, 40], [7, 12, 18.5, 26, 36]];
/** Revs, gear and load from what the car does, for cars that do not tell: { rpm 0..1, gear, load 0..1, cut }. `S` is kept between calls. */
export function revs(S, { v, th, air, dt, kind = 0 }) {
  const top = GEARS[kind] || GEARS[0], s = Math.abs(v), pull = Math.abs(th) > .05 && (Math.sign(th) === Math.sign(v) || s < .6), foot = pull ? Math.abs(th) : 0;
  S.cut = Math.max(0, (S.cut || 0) - dt); S.wait = Math.max(0, (S.wait || 0) - dt);
  if (v < -.3) S.gear = 0;
  else if (!air && !S.wait) {
    const up = top[S.gear] * (.6 + .32 * foot);
    if (s > up && S.gear < 4) { S.gear++; S.cut = .24; S.wait = .7; } else if (S.gear && s < top[S.gear - 1] * (.4 + .18 * foot)) { S.gear--; S.cut = foot ? .16 : .1; S.wait = .4; }
  }
  // the clutch slips when setting off: revs come before speed
  const slip = S.gear || s > 5 ? 0 : foot * .3 * (1 - s / 5), want = air && foot ? .97 : clamp(Math.max(s / top[S.gear] * 1.02 - .06, slip + s / top[S.gear] * .7));
  S.rpm += (want - S.rpm) * Math.min(1, dt * (S.cut ? 11 : air ? 5 : 9));
  S.load = S.cut ? 0 : foot; return S;
}
/** The ground under a footstep when the caller does not name it. */
export const surfaceOf = o => o.surface || (o.wet ? 'water' : o.hard ? 'wood' : 'grass');
/** Walk, run or sneak, from what the caller tells (or from the loudness it used to send). */
export const gaitOf = (o, v) => o.gait || (o.sneak ? 'sneak' : o.run ? 'run' : v > .9 ? 'run' : 'walk');
