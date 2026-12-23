// Renders every sound, a short mixed scene and a flood of shots through the real engine (OfflineAudioContext, headless Chromium)
// and prints what comes out. usage: node tools/sound/render.mjs [folder for scene.wav]
import { open } from '../browser.mjs';
import fs from 'fs';
const { p, close } = await open('tools/sound.html', 390, 800);
const out = await p.evaluate(async () => {
  const { Sound } = await import('/src/audio.js'), { PLAY, EVENT, LOOPS } = await import('/src/audio/table.js'), { SOUNDS } = await import('/src/audio/manifest.js');
  const SR = 44100, set = { get: k => ({ mute: false, vol: .8, volEnv: .7, volFx: .9, volUi: .6 })[k], on() {} };
  let files = null;
  const rig = async seconds => {
    const ctx = new OfflineAudioContext(2, SR * seconds, SR), s = new Sound(set, { context: ctx }); s.start();
    if (files) s.bank.files = files; else { await s.bank.all(); files = s.bank.files; if (s.bank.failed) throw Error('a sprite did not load'); }
    return { ctx, s };
  };
  const at = (ctx, t, f) => ctx.suspend(t).then(() => { f(); ctx.resume(); });
  // ITU-R BS.1770 weighting, loudest 400 ms of the two channels together
  const loud = b => {
    const run = (x, B, A) => { const y = new Float32Array(x.length); let a = 0, c = 0, d = 0, e = 0; for (let i = 0; i < x.length; i++) { const v = B[0] * x[i] + B[1] * a + B[2] * c - A[1] * d - A[2] * e; c = a; a = x[i]; e = d; d = v; y[i] = v; } return y; };
    const w = Math.round(.4 * SR), sum = new Float64Array(b.length + 1); let peak = 0, over = 0;
    for (let ch = 0; ch < 2; ch++) {
      const x = b.getChannelData(ch); for (const v of x) { const a = Math.abs(v); if (a > peak) peak = a; if (a >= .999) over++; }
      const y = run(run(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]), [1, -2, 1], [1, -1.99004745483398, .99007225036621]);
      for (let i = 0; i < y.length; i++) sum[i + 1] += y[i] * y[i];
    }
    for (let i = 1; i < sum.length; i++) sum[i] += sum[i - 1];
    let max = 0; for (let i = 0; i + w < sum.length; i += 441) max = Math.max(max, (sum[i + w] - sum[i]) / w);
    return { lufs: max ? +(-.691 + 10 * Math.log10(max)).toFixed(1) : null, peak: peak ? +(20 * Math.log10(peak)).toFixed(1) : null, over };
  };
  const rows = [];
  const names = [...Object.keys(EVENT).map(n => ['event', n]), ...Object.keys(PLAY).filter(n => !EVENT[n]).map(n => ['play', n])];
  for (const [how, n] of names) {
    const { ctx, s } = await rig(3.5); at(ctx, .1, () => s[how](n, 1));
    const made = (how === 'event' ? EVENT : PLAY)[n].make({}, 1);
    rows.push({ n, how, recorded: made.every(l => SOUNDS[l.s]), ...loud(await ctx.startRendering()) });
  }
  for (const n of Object.keys(LOOPS)) { const { ctx, s } = await rig(3); at(ctx, .1, () => s.loops(n, 1)); rows.push({ n, how: 'loop', recorded: true, ...loud(await ctx.startRendering()) }); }
  for (const [n, env] of [['day in the forest', { wood: 1 }], ['night', { wood: 1, night: 1 }], ['river bank', { river: 2 }], ['waterfall', { falls: 10 }], ['rain', { rain: 1 }]]) {
    const { ctx, s } = await rig(6); for (let t = .1; t < 6; t += .8) at(ctx, t, () => s.ambience(env)); rows.push({ n: `bed: ${n}`, how: 'ambience', recorded: true, ...loud(await ctx.startRendering()) });
  }
  for (const [n, v, th] of [['idle', 0, 0], ['slow', 8, .6], ['fast', 30, 1]]) {
    const { ctx, s } = await rig(5); for (let i = 1; i < 90; i++) at(ctx, i * .05, () => s.engine({ v, th, slip: 0, road: true, air: false, dt: .05 })); rows.push({ n: `engine ${n}`, how: 'engine', recorded: true, ...loud(await ctx.startRendering()) });
  }
  // a mixed scene: walking in the wood by a river, a fight, shots near and far, a car, a fire
  const { ctx, s } = await rig(12); let most = 0;
  const does = (t, f) => at(ctx, +t.toFixed(3), () => { f(); most = Math.max(most, s.voices.filter(v => v.end > ctx.currentTime).length + s.beds.size); });
  const plan = [];
  for (let t = .11; t < 12; t += .8) plan.push([t, () => s.ambience({ wood: 1, river: 14 })]);
  for (let i = 0; i < 9; i++) plan.push([.3 + i * .42, () => s.play('step', 1, { surface: i < 5 ? 'grass' : 'stone', run: i > 4 })]);
  plan.push([1.5, () => s.loops('campfire', 1, { x: 3, z: 4 })], [4.2, () => s.event('swing', .6)], [4.45, () => { s.event('punch', .9); s.event('ouch', .7); }], [5, () => s.event('thud', .9)],
    [5.6, () => s.event('pistol', 1)], [5.95, () => s.event('pistol', 1)], [6.3, () => s.event('rifle', 1, { x: 90, z: 120 })], [6.6, () => s.event('wood', .6, { x: 4, z: 9 })], [7, () => s.play('fall', 1)]);
  for (let i = 0; i < 70; i++) plan.push([7.5 + i * .06, () => s.engine({ v: i * .45, th: 1, slip: i > 55 ? 4 : 0, road: i < 40, air: false, dt: .06 })]);
  plan.push([11.7, () => s.engine(null)]);
  const used = new Set(); for (const [t, f] of plan.sort((a, b) => a[0] - b[0])) { let u = Math.round(t * 1000) / 1000; while (used.has(u)) u = +(u + .004).toFixed(3); used.add(u); does(u, f); }
  const scene = await ctx.startRendering(), mixed = { ...loud(scene), voices: most };
  const wav = () => { const n = scene.length, b = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); str(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, SR, true); b.setUint32(28, SR * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 4, true); for (let ch = 0; ch < 2; ch++) scene.getChannelData(ch).forEach((v, i) => b.setInt16(44 + i * 4 + ch * 2, Math.max(-1, Math.min(1, v)) * 32767, true)); let t = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
  // worst case: forty shots and forty blows in the same instant, at full volume
  const f = await rig(3); let held = 0; at(f.ctx, .1, () => { for (let i = 0; i < 40; i++) { f.s.event('rifle', 1); f.s.event('punch', 1); } held = f.s.voices.length; });
  const flood = { ...loud(await f.ctx.startRendering()), voices: held };
  return { rows, mixed, flood, wav: wav() };
});
await close();
console.log('name                 call      LUFS  peak dB  clipped  recorded');
for (const r of out.rows) console.log(`${r.n.padEnd(20)} ${r.how.padEnd(8)} ${String(r.lufs).padStart(6)} ${String(r.peak).padStart(8)} ${String(r.over).padStart(8)}  ${r.recorded ? 'yes' : 'coded'}`);
console.log('mixed scene (12 s):', JSON.stringify(out.mixed)); console.log('flood of 80 at once:', JSON.stringify(out.flood));
if (process.argv[2]) fs.writeFileSync(`${process.argv[2]}/scene.wav`, Buffer.from(out.wav, 'base64'));
const bad = out.rows.filter(r => r.over || r.recorded && r.lufs === null).map(r => r.n); if (out.mixed.over || out.flood.over || out.mixed.voices > 24 || out.flood.voices > 24) bad.push('scene');
console.log(bad.length ? `PROBLEMS: ${bad.join(', ')}` : 'no clipping, every recorded sound is heard, at most 24 voices'); process.exit(bad.length ? 1 : 0);
