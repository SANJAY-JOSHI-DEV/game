// The sound engine without a browser: its arithmetic, its name table, its files, and a stand-in WebAudio context.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { distance, side, pick, steal, layers, balance, revs, surfaceOf, gaitOf, MAX_VOICES } from '../src/audio/mix.js';
import { PLAY, EVENT, LOOPS, TYRES, WHEEL } from '../src/audio/table.js';
import { CARS, loopsOf } from '../src/audio/engine.js';
import { SOUNDS, SPRITES } from '../src/audio/manifest.js';
import { materialOf } from '../src/audio/ground.js';
import { Sound } from '../src/audio.js';

test('farther is quieter and duller, past the range there is silence', () => {
  let last = { gain: 1.01, lowpass: 20001 };
  for (const d of [0, 5, 10, 20, 30, 40]) { const q = distance(d, 45); assert.ok(q.gain < last.gain && q.lowpass <= last.lowpass, `${d} m`); last = q; }
  assert.equal(distance(45, 45), null);
});
test('left and right follow the listener', () => {
  const ear = [0, 0, 0];
  assert.ok(side(ear, -10, 0) > .5, 'facing +z, -x is on the right'); assert.ok(side(ear, 10, 0) < -.5); assert.ok(Math.abs(side(ear, 0, 10)) < 1e-9);
  assert.ok(side([0, 0, Math.PI], -10, 0) < -.5, 'turned round, it swaps');
});
test('the same take is never played twice in a row, and all takes come up', () => {
  let last; const seen = new Set();
  for (let i = 0; i < 400; i++) { const n = pick(5, last); assert.notEqual(n, last); assert.ok(n >= 0 && n < 5); seen.add(last = n); }
  assert.equal(seen.size, 5); assert.equal(pick(1, 0), 0);
});
test('at most 24 voices: the least important and oldest gives way, an unimportant newcomer is dropped', () => {
  const full = Array.from({ length: MAX_VOICES }, (_, i) => ({ pri: i === 7 || i === 9 ? 1 : 3, t: i }));
  assert.equal(steal(full.slice(1), 1), null); assert.equal(steal(full, 3), 7); assert.equal(steal(full, 0), -1); assert.equal(MAX_VOICES, 24);
});
test('engine loops: one or two at a time, never stretched by more than 1.35, evenly loud', () => {
  for (const [car, K] of Object.entries(CARS)) {
    const own = loopsOf(car).map(l => l.hz); assert.ok(own.length >= 5, `${car}: idle and four or more rev layers`);
    for (let hz = K.idle; hz <= K.top; hz *= 1.01) {
      const w = layers(hz, own), power = w.reduce((a, g) => a + g * g, 0), sum = w.reduce((a, g) => a + g, 0);
      assert.ok(w.filter(g => g > .02).length <= 2 && power > .74 && power <= 1.001 && sum >= .99 && sum < 1.27, `${car} ${hz.toFixed(0)} Hz`);
      w.forEach((g, i) => { if (g > .05) assert.ok(Math.max(hz / own[i], own[i] / hz) < 1.35, `${car} loop ${i} at ${hz.toFixed(0)} Hz`); });
    }
  }
  for (const l of [0, .3, 1]) { const b = balance(l); assert.ok(Math.abs(b.on ** 2 + b.off ** 2 - 1) < 1e-9); }
});
test('gears: each change drops the revs and takes the load off, braking has no load, both cars', () => {
  for (const kind of [0, 1]) {
    const S = { rpm: 0, gear: 0 }; let top = 0, low = 0, cuts = 0, was = 0;
    for (let v = 0; v < 33; v += .15) { revs(S, { v, th: 1, air: false, dt: .033, kind }); if (S.gear !== was) { was = S.gear; cuts++; top = S.rpm; assert.equal(S.load, 0); low = 1; } low = Math.min(low, S.rpm); }
    assert.equal(cuts, 4); assert.equal(S.gear, 4); assert.ok(top > .7 && low < top - .08, `${top} to ${low}`); assert.ok(S.rpm > .5);
    revs(S, { v: 20, th: -1, air: false, dt: .033, kind }); for (let i = 0; i < 20; i++) revs(S, { v: 20, th: -1, air: false, dt: .033, kind }); assert.equal(S.load, 0);
    for (let i = 0; i < 100; i++) revs(S, { v: 0, th: 0, air: false, dt: .05, kind }); assert.equal(S.gear, 0); assert.ok(S.rpm < .1);
  }
});
test('ground, pace and material names', () => {
  assert.equal(surfaceOf({ wet: true }), 'water'); assert.equal(surfaceOf({ surface: 'sand', wet: true }), 'sand'); assert.equal(surfaceOf({}), 'grass');
  assert.equal(gaitOf({ sneak: true }, 1), 'sneak'); assert.equal(gaitOf({}, 1), 'run'); assert.equal(gaitOf({}, .7), 'walk');
  for (const [k, m] of [['log_pine', 'wood'], ['cstairs2', 'stone'], ['glass', 'glass'], ['sand', 'sand'], ['grass', 'earth'], ['iron_block', 'metal']]) assert.equal(materialOf(k), m, k);
  for (const s of ['grass', 'dirt', 'stone', 'wood', 'water', 'sand']) assert.ok(SOUNDS[`step_${s}`].v.length >= 5, `5 takes of ${s}`);
});
test('every name the game may call is in the table', () => {
  for (const n of ['eat', 'drink', 'bowDraw', 'bowShoot', 'arrowHit', 'dig', 'takeover', 'lost', 'alarm', 'claim', 'bed', 'chest', 'craft', 'door', 'swim', 'click', 'no', 'step', 'jump', 'land', 'climb', 'pickup',
    'axe', 'pick', 'spade', 'hammer', 'crack', 'fall', 'break', 'build', 'cow', 'horse', 'stag', 'hind', 'fox', 'carDoor', 'carStart', 'crash', 'horn']) assert.ok(PLAY[n], n);
  for (const n of ['swing', 'punch', 'thud', 'body', 'ouch', 'fall', 'out', 'pistol', 'rifle', 'dirt', 'wood', 'stone', 'metal', 'empty', 'reload', 'draw', 'roll']) assert.ok(EVENT[n], n);
  assert.ok(LOOPS.campfire);
});
test('every sound the table asks for is packed, apart from the ones known to have no recording', () => {
  const coded = new Set(['fox', 'owl']), missing = new Set();
  for (const spec of [...Object.values(PLAY), ...Object.values(EVENT)]) for (const o of [{}, { female: true }, { hard: 1 }, { surface: 'water', gait: 'run' }, ...['wood', 'stone', 'earth', 'glass', 'sand', 'metal'].map(material => ({ material }))])
    for (const l of spec.make(o, 1)) if (!SOUNDS[l.s]) missing.add(l.s);
  for (const spec of Object.values(EVENT)) if (spec.far) assert.ok(SOUNDS[spec.far], spec.far);
  for (const l of Object.values(LOOPS)) assert.ok(SOUNDS[l.s]?.loop, l.s);
  for (const n of [...Object.values(TYRES).map(t => t[0]), 'skid', 'wind', 'leaves', 'birds', 'crickets', 'river', 'falls', 'rain']) assert.ok(SOUNDS[n]?.loop, n);
  for (const g of ['dirt', 'stone', 'sand', 'grass', 'wood', 'water']) assert.ok(TYRES[WHEEL[g]], g);
  for (const car of Object.keys(CARS)) for (const l of loopsOf(car)) for (const n of [l.on, l.off]) assert.ok(SOUNDS[n]?.loop && Math.abs(SOUNDS[n].hz / l.hz - 1) < .001, n);
  assert.deepEqual([...missing].filter(n => !coded.has(n)), []);
});
test('the files are there, small enough, and licensed', () => {
  let bytes = 0;
  for (const f of Object.values(SPRITES)) bytes += fs.statSync(new URL(`../assets/sound/${f}`, import.meta.url)).size;
  assert.ok(bytes < 4 * 1048576, `${bytes}`);
  for (const [n, e] of Object.entries(SOUNDS)) { assert.ok(SPRITES[e.f], n); for (const [a, d] of e.v) assert.ok(a >= .2 && d > 0 && d < 30, n); }
  const text = fs.readFileSync(new URL('../assets/sound/LICENSE.txt', import.meta.url), 'utf8'); assert.match(text, /publicdomain\/zero/); assert.doesNotMatch(text, /CC-BY|GPL/);
});

/** Just enough of WebAudio to run the engine: it counts what is started. */
function fakeContext() {
  const log = { started: 0, stopped: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = () => { const n = { gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), delayTime: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: to => to, disconnect() {}, start() { log.started++; }, stop() { log.stopped++; } }; return n; };
  const buffer = (ch, len, rate) => { const d = new Float32Array(len); return { getChannelData: () => d, length: len, sampleRate: rate }; };
  const c = { currentTime: 0, sampleRate: 8000, state: 'running', destination: node(), createBuffer: buffer, decodeAudioData: (data, ok) => ok(buffer(1, 8000 * 200, 8000)) };
  for (const k of ['Gain', 'BufferSource', 'BiquadFilter', 'StereoPanner', 'DynamicsCompressor', 'WaveShaper', 'Convolver', 'Delay', 'Oscillator']) c[`create${k}`] = node;
  return { c, log };
}
const settings = (v = {}) => ({ get: k => ({ mute: false, vol: .8, volEnv: .7, volFx: .9, volUi: .6, ...v })[k], on() {} });

test('before the files arrive the coded stand-in plays; after, the recording; muted, nothing', async () => {
  const { c, log } = fakeContext(), s = new Sound(settings(), { context: c, fetch: async () => new ArrayBuffer(8) });
  s.start(); s.play('step', 1); assert.ok(log.started > 0, 'stand-in');
  await s.bank.all(); log.started = 0; s.play('step', 1, { surface: 'stone', gait: 'walk' }); assert.equal(log.started, 1, 'one recording');
  for (const n of Object.keys(PLAY)) s.play(n, 1);
  for (const n of Object.keys(EVENT)) s.event(n, 1, { x: 3, z: 4 });
  s.play('no such name'); s.event('wanted', 1); s.loops('siren', 1);
  const quiet = fakeContext(), m = new Sound(settings({ mute: true }), { context: quiet.c, fetch: async () => new ArrayBuffer(8) }); m.start(); m.play('click'); m.event('rifle'); m.ambience({ river: 1 }); assert.equal(quiet.log.started, 0);
});
test('a hundred shots at once never hold more than 24 voices, and loops come and go', async () => {
  const { c } = fakeContext(), s = new Sound(settings(), { context: c, fetch: async () => new ArrayBuffer(8) }); s.start(); await s.bank.all();
  s.ambience({ wood: 1, river: 3, falls: 10, rain: 0 }); s.engine({ v: 20, th: 1, slip: 3, road: true, air: false, dt: .05 }); s.loops('campfire', 1, { x: 2, z: 2 });
  for (let i = 0; i < 100; i++) s.event('rifle', 1);
  assert.ok(s.voices.length + s.beds.size <= MAX_VOICES, `${s.voices.length} + ${s.beds.size}`); assert.ok(s.beds.has('campfire') && s.eng.motor?.ready);
  s.engine(null); s.loops('campfire', 0); c.currentTime = 30; s.ambience({}); s.engine(null); s.loops('campfire', 0);
  assert.ok(!s.beds.has('campfire'), 'a silent loop is stopped and forgotten');
});
test('the engine: started once, silent when paused, stopped on getting out; at most three other cars', async () => {
  const { c, log } = fakeContext(), s = new Sound(settings(), { context: c, fetch: async () => new ArrayBuffer(8) }), played = []; s.start(); await s.bank.all(); const play = s.play; s.play = (n, ...a) => { played.push(n); play.call(s, n, ...a); };
  const go = { v: 0, th: 0, slip: 0, ground: 'grass', air: false, dt: .03, kind: 1 }; for (let i = 0; i < 5; i++) s.engine(go); s.engine(null, true); s.engine(null, true); s.engine(go); s.engine(null);
  assert.deepEqual(played.filter(n => /Start|Stop/.test(n)), ['dhoolStart', 'dhoolStop']);
  s.traffic(Array.from({ length: 9 }, (_, i) => ({ id: i, x: i * 9, z: 5, v: 9, th: 1, kind: i & 1 })), .03); assert.equal(s.others.size, 3); s.traffic([], .03); assert.equal(s.others.size, 0);
  played.length = 0; s.engine({ ...go, v: 12, rpm: .7, load: 1, gear: 2, bump: 0 }); s.engine({ ...go, v: 12, rpm: .4, load: 1, gear: 3, bump: .6 }); assert.equal(s.eng.rpm, .4); assert.ok(played.includes('shift') && played.includes('bump'), `${played}`); assert.ok(log.started > 0);
});
test('driving along a wall is one crash that dies down, not one every frame', async () => {
  const { c, log } = fakeContext(), s = new Sound(settings(), { context: c, fetch: async () => new ArrayBuffer(8) }); s.start(); await s.bank.all(); s.voices = []; log.started = 0;
  for (let i = 0; i < 60; i++) { c.currentTime += .033; s.play('crash', .45); } assert.ok(log.started >= 2 && log.started <= 10, `${log.started}`);
});
test('a missing file is not asked for again and again', async () => {
  const { c } = fakeContext(); let asked = 0; const s = new Sound(settings(), { context: c, fetch: async () => { asked++; throw Error('404'); } });
  s.start(); await s.bank.all(); for (let i = 0; i < 20; i++) { s.play('click'); await null; } assert.ok(asked <= 4, `${asked}`);
});

test('every stand-in made by code ends: no sound calls itself', async () => {
  const { synth } = await import('../src/audio/synth.js'); const { readFileSync } = await import('node:fs'), names = [...new Set([...readFileSync(new URL('../src/audio/synth.js', import.meta.url), 'utf8').matchAll(/n === '(\w+)'|(\w+): \(\) =>/g)].map(m => m[1] || m[2]))];
  const node = () => new Proxy(function () {}, { get: (o, k) => k === Symbol.toPrimitive ? () => 0 : k === 'connect' ? x => x : node(), set: () => true, apply: () => node() }), c = node();
  assert.ok(names.includes('crash') && names.length > 20); for (const n of names) assert.doesNotThrow(() => synth(c, node(), node(), n, 0, 1, {}), n);
});
