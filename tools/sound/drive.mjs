// Renders a 21 second drive through the real sound engine (OfflineAudioContext, headless Chromium): start, idle, through the gears, foot off,
// rolling, braking, stones, a crash, engine off. usage: node tools/sound/drive.mjs <folder> [closed|dhool] [drive|sweep|steady|beds]
import { open } from '../browser.mjs';
import fs from 'fs';
const [dir, car = 'dhool', mode = 'drive'] = process.argv.slice(2), { p, close } = await open('tools/sound.html', 390, 800);
const out = await p.evaluate(async ([car, mode]) => {
  const { Sound } = await import('/src/audio.js'), SR = 44100, len = mode === 'drive' ? 21 : 24, kind = car === 'dhool' ? 1 : 0;
  const set = { get: k => ({ mute: false, vol: .8, volEnv: .7, volFx: .9, volUi: .6 })[k], on() {} }, ctx = new OfflineAudioContext(2, SR * len, SR), s = new Sound(set, { context: ctx });
  s.start(); await s.bank.all(); if (s.bank.failed) throw Error('a pack is missing');
  const dt = 1 / 30, log = []; let v = 0, t = 0, bump = 0, crashed = false, voices = 0;
  const step = () => {
    t = ctx.currentTime; if (Math.round(t / dt) % 24 === 0) s.ambience({ wood: .5, river: 40 });
    if (mode === 'beds') return;
    if (mode === 'sweep') { const q = t / len; s.engine({ v: 0, th: 0, rpm: Math.min(1, (q * 2) % 1), load: q < .5 ? 1 : 0, gear: 1, slip: 0, bump: 0, ground: 'grass', air: false, dt, kind }); return; }
    if (mode === 'steady') { s.engine({ v: 17, th: .5, slip: 0, bump: 0, ground: 'grass', air: false, dt, kind }); return; }
    const th = t < 3.2 ? 0 : t < 11.5 ? 1 : t < 14 ? 0 : t < 15.5 ? -1 : t < 18.4 ? .8 : 0, slip = t > 3.2 && t < 3.8 ? 3.5 : t > 14.6 && t < 15.5 ? 4 : .2, ground = t < 6 ? 'grass' : t < 14.5 ? 'dirt' : 'stone';
    const acc = kind ? 6.2 : 5.6, top = kind ? 30 : 34; v = Math.max(0, v + dt * (th > 0 ? th * acc * (1 - (v / top) ** 2) : th < 0 ? -9 : -.9 - v * .05));
    bump = Math.max(0, bump - dt * 5); for (const [at, f] of [[5.2, .35], [8.1, .2], [12.6, .5], [16.6, .7], [17.3, .4]]) if (t >= at && t < at + dt) bump = f;
    if (t >= 18.4) { if (!crashed) { crashed = true; s.play('crash', .95); v = 0; } }
    s.engine(t < .2 || t > 19.6 ? null : { v, th, slip, bump, ground, air: false, dt, kind }); if (s.eng) log.push([+t.toFixed(2), +v.toFixed(1), s.eng.gear, +s.eng.rpm.toFixed(2), +s.eng.load.toFixed(2)]);
    voices = Math.max(voices, s.voices.filter(q => q.end > t).length + s.beds.size);
  };
  for (let i = 1; i < len / dt; i++) ctx.suspend(i * dt).then(() => { step(); ctx.resume(); });
  const b = await ctx.startRendering(), n = b.length, d = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, x) => [...x].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))); let peak = 0;
  str(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, SR, true); d.setUint32(28, SR * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, n * 4, true);
  for (let ch = 0; ch < 2; ch++) b.getChannelData(ch).forEach((x, i) => { peak = Math.max(peak, Math.abs(x)); d.setInt16(44 + i * 4 + ch * 2, Math.max(-1, Math.min(1, x)) * 32767, true); });
  let bin = ''; const u = new Uint8Array(d.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768)); return { wav: btoa(bin), peak, voices, log };
}, [car, mode]);
await close();
fs.writeFileSync(`${dir}/${mode}_${car}.wav`, Buffer.from(out.wav, 'base64')); fs.writeFileSync(`${dir}/${mode}_${car}.json`, JSON.stringify(out.log));
console.log(`${dir}/${mode}_${car}.wav peak ${(20 * Math.log10(out.peak)).toFixed(1)} dB, at most ${out.voices} voices and loops beside the engine`);
