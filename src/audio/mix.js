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
/** Equal-power blend of the two engine recordings around `hz`. `layers` are their own pitches, lowest first. */
export function blend(hz, layers) {
  const w = layers.map(() => 0), n = layers.length;
  if (hz <= layers[0]) w[0] = 1;
  else if (hz >= layers[n - 1]) w[n - 1] = 1;
  else {
    let i = 0; while (hz > layers[i + 1]) i++;
    const k = Math.log(hz / layers[i]) / Math.log(layers[i + 1] / layers[i]);
    w[i] = Math.cos(k * Math.PI / 2); w[i + 1] = Math.sin(k * Math.PI / 2);
  }
  return w.map((g, i) => ({ gain: g, rate: clamp(hz / layers[i], .75, 1.35) }));
}
const TOP = [6, 11.5, 18, 26, 40];
/** Five gears: revs 0..1 climb and drop with each change. `S` keeps { rpm, gear, cut } between calls. */
export function revs(S, { v, th, air, dt }) {
  const s = Math.abs(v);
  if (v < -.3) S.gear = 0;
  else {
    if (s > TOP[S.gear] * .97 && S.gear < 4) { S.gear++; S.cut = .16; }
    if (S.gear && s < TOP[S.gear - 1] * .72) S.gear--;
  }
  S.cut = Math.max(0, (S.cut || 0) - dt);
  const low = S.gear ? TOP[S.gear - 1] * .45 : 0, want = .06 + .82 * clamp((s - low) / (TOP[S.gear] - low)) + (air && th ? .2 : 0) + (s < 2 ? Math.abs(th) * .2 : 0);
  S.rpm += (clamp(want) - S.rpm) * Math.min(1, dt * 7);
  return S;
}
/** The ground under a footstep when the caller does not name it. */
export const surfaceOf = o => o.surface || (o.wet ? 'water' : o.hard ? 'wood' : 'grass');
/** Walk, run or sneak, from what the caller tells (or from the loudness it used to send). */
export const gaitOf = (o, v) => o.gait || (o.sneak ? 'sneak' : o.run ? 'run' : v > .9 ? 'run' : 'walk');
