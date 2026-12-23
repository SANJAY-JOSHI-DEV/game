// Watches the bots play and measures them from outside, so any version of the bots can be compared. `node test/bots.report.js [minutes] [bots]`
import { Host } from '../src/core/host.js';
import { STEP } from '../src/core/sim.js';
export function report({ minutes = 20, bots = 7, cars = true, host, each } = {}) {
  const h = host || new Host({ bots, cars }), s = h.sim, list = s.list.filter(r => r.bot), T = new Map(list.map(r => [r.id, { stuck: 0, idle: 0, sec: 0, blocks: 0, eaten: 0, fights: 0, last: -99, x: r.x, z: r.z, want: 0, did: -99 }]));
  const command = s.command.bind(s); s.command = (id, c) => { const q = command(id, c), t = T.get(id); if (t && q.ok) { if (c.t !== 'say' && c.t !== 'aim') t.did = s.time; if (c.t === 'block' || c.t === 'c_place') t.blocks++; } return q; };
  let cpu = 0, worst = 0, over = 0, inBot = 0; for (const r of list) { const step = r.bot.step.bind(r.bot); r.bot.step = (a, b) => { const c = process.cpuUsage(); step(a, b); const d = process.cpuUsage(c); inBot += (d.user + d.system) / 1000; }; }
  const N = Math.round(minutes * 60 / STEP), times = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    inBot = 0; const w = performance.now(); h.step(); times[i] = performance.now() - w; cpu += inBot; if (inBot > worst) worst = inBot; if (inBot > 8) over++;
    for (const e of s.drain()) if (e.type === 'ate' && T.has(e.id)) T.get(e.id).eaten++; else if ((e.type === 'shot' || e.type === 'swing') && T.has(e.id)) { const t = T.get(e.id); if (s.time - t.last > 20) t.fights++; t.last = s.time; }
    for (const r of list) T.get(r.id).want += r.want.m > .3 ? 1 : 0;
    if (i % 30 === 29) for (const r of list) { const t = T.get(r.id), moved = Math.hypot(r.x - t.x, r.z - t.z), quiet = s.time - t.did > 4 && !(r.busy > 0) && !r.ko && !r.car, asleep = r.asleep || r.bot.asleep; t.sec++; if (moved < .25 && t.want > 20 && !r.ko) t.stuck++; if (moved < .3 && quiet && !asleep && s.time - t.last > 5) t.idle++; t.x = r.x; t.z = r.z; t.want = 0; }
    each?.(i, h);
  }
  const rows = list.map(r => { const t = T.get(r.id); return { name: r.name, kind: r.bot.persona?.id || '-', land: s.land.areaOf(r.id), blocks: s.blocks.count.get(r.id) || 0, built: r.score.built, house: r.bot.house?.done ? r.bot.house.d : '-', eaten: t.eaten, food: r.food === undefined ? '-' : Math.round(r.food), fights: t.fights, 'stuck s': t.stuck, 'stuck %': +(t.stuck / t.sec * 100).toFixed(1), 'idle %': +(t.idle / t.sec * 100).toFixed(1), wood: r.inv.wood, stone: r.inv.stone, say: r.bot.say }; });
  return { rows, host: h, cpu: { mean: cpu / N, worst, over8: over, stepMs: times.reduce((a, b) => a + b, 0) / N }, stuck: rows.reduce((a, r) => a + r['stuck %'], 0) / rows.length, idle: rows.reduce((a, r) => a + r['idle %'], 0) / rows.length };
}
export function print(o) { console.table(o.rows); console.log(`bots: ${o.cpu.mean.toFixed(3)} ms cpu a step on average, worst ${o.cpu.worst.toFixed(1)} ms, ${o.cpu.over8} steps over 8 ms; whole step ${o.cpu.stepMs.toFixed(2)} ms wall; stuck ${o.stuck.toFixed(1)} %, idle ${o.idle.toFixed(1)} %`); }
if (process.argv[1]?.endsWith('bots.report.js')) print(report({ minutes: +process.argv[2] || 20, bots: +process.argv[3] || 7 }));
