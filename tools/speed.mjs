// Measures what one frame costs, in numbers that also hold on a phone: processor time, garbage, draw calls, triangles, uploads, shader builds.
// Nothing is really drawn while measuring (this machine has no graphics chip), so the times are script only. They are processor time of the
// page's main thread: other programs on this machine do not change them much.
// usage: node tools/speed.mjs [stand,run,drive,village,bots,fight] [--sec=30] [--q=high] [--hz=60] [--json=file] [--profile] [--alloc] [--worst]
import fs from 'fs'; import { execFileSync } from 'child_process'; import { open } from './browser.mjs';
const flags = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v = '1'] = a.slice(2).split('='); return [k, v]; })), ALL = ['stand', 'run', 'drive', 'village', 'bots', 'fight'];
const names = (process.argv.slice(2).find(a => !a.startsWith('--')) || ALL.join()).split(','), sec = +(flags.sec || 30), hz = +(flags.hz || 60), q = flags.q || 'high', sleep = ms => new Promise(r => setTimeout(r, ms));

/** Runs in the page: hooks the graphics calls, sets the scenes, steers. */
const page = () => {
  const gl = K.view.gl, r = K.view.renderer, c = { up: 0, prog: 0, buf: 0 }, me = () => K.me, sim = K.sim; window.SP = { c };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer', 'clearBufferfv']) gl[n] = () => {};
  const md = gl.getExtension('WEBGL_multi_draw'); if (md) for (const n of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL']) md[n] = () => {};
  const size = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i]?.byteLength) return a[i].byteLength; return 0; };
  const link = gl.linkProgram; gl.linkProgram = function (p) { c.prog++; return link.call(gl, p); };
  const bs = gl.bufferSubData; gl.bufferSubData = function (t, o, d, s, l) { c.up += l ? l * d.BYTES_PER_ELEMENT : d.byteLength; return bs.apply(gl, arguments); }; const bd = gl.bufferData; gl.bufferData = function () { c.up += size(arguments); c.buf++; return bd.apply(gl, arguments); };
  for (const n of ['texSubImage2D', 'texImage2D', 'texSubImage3D', 'texImage3D']) { const f = gl[n]; gl[n] = function () { c.up += size(arguments); return f.apply(gl, arguments); }; }
  SP.step = dt => { const m = performance.memory.usedJSHeapSize, u = c.up, p = c.prog, t = performance.now(); K.frame(dt); const e = performance.now(), i = r.info.render; return [e - t, performance.memory.usedJSHeapSize - m, i.calls, i.triangles, c.up - u, c.prog - p]; };
  // steering: the free way nearest to where we want to go
  const free = (x, z, a, L, w) => { let d = 0; while (d < L) { const e = d + 1.4, X = x + Math.sin(a) * e, Z = z + Math.cos(a) * e; if (sim.g.raw(X, Z) < .5 && !sim.g.onDeck(X, Z) || Math.abs(sim.g.raw(X, Z) - sim.g.raw(x + Math.sin(a) * d, z + Math.cos(a) * d)) > .9 || sim.clearance(X, Z) < w) break; d = e; } return d; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); SP.head = 0; SP.way = [];
  SP.go = (L, w) => { const m = me(), t = SP.way[0]; let want = SP.head; if (t) { want = Math.atan2(t.x - m.x, t.z - m.z); if (Math.hypot(t.x - m.x, t.z - m.z) < L * .6) SP.way.push(SP.way.shift()); } let b = 0, s = -1e9; for (let i = -12; i <= 12; i++) { const a = SP.head + i * .26, q = free(m.x, m.z, a, L, w) / L * 3 - Math.abs(wrap(a - want)) * .8 - Math.abs(i) * .02; if (q > s) { s = q; b = a; } } SP.head = wrap(b); };
  SP.steer = { stand() {}, run() { SP.go(14, .35); K.cam.yaw = SP.head; }, drive() { const c = sim.cars.get(me().car); if (!c) return; SP.go(34, 1.1); const e = wrap(SP.head - c.dir); K.ctl.keys.delete('KeyA'); K.ctl.keys.delete('KeyD'); if (Math.abs(e) > .05) K.ctl.keys.add(e > 0 ? 'KeyA' : 'KeyD'); K.ctl.keys.delete('KeyS'); K.ctl.keys.add('KeyW'); if (Math.abs(c.v) < 1) { SP.stuck = (SP.stuck || 0) + 1; if (SP.stuck > 6) { K.ctl.keys.delete('KeyW'); K.ctl.keys.add('KeyS'); if (SP.stuck > 14) SP.stuck = 0; } } else SP.stuck = 0; } };
  const put = (x, z) => { const m = me(), y = sim.g.at(x, z); Object.assign(m, { x, z, y, px: x, pz: z, py: y, speed: 0 }); K.cam.first = true; };
  const spot = (x, z) => { for (let R = 0; R < 60; R += 2) for (let a = 0; a < 6.2; a += .5) { const X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R; if (sim.g.raw(X, Z) > 1 && sim.clearance(X, Z) > 1.2) return [X, Z]; } return [x, z]; };
  SP.scene = async (n) => {
    const m = me(), W = await import(new URL('src/core/world.js', location.href).href); m.food = 20; K.ctl.keys.clear(); sim.sys.combat.of(m).safe = 1e9;
    // a stretch with forest on one side and meadow on the other, the same on every run
    let best = null; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const x = i * 45, z = j * 45, d = W.forestDensity(x, z); if (d > .25 || sim.g.raw(x, z) < 2) continue; for (let a = 0; a < 6.2; a += .785) { const X = x + Math.cos(a) * 110, Z = z + Math.sin(a) * 110, e = W.forestDensity(X, Z); if (sim.g.raw(X, Z) < 2) continue; const s = e - d - Math.abs(sim.g.raw(X, Z) - sim.g.raw(x, z)) * .02 - Math.hypot(x, z) * .0002; if (!best || s > best[0]) best = [s, x, z, X, Z]; } } const [, x, z, X, Z] = best;
    if (n === 'stand') put(...spot(x, z));
    if (n === 'run') { put(...spot(x, z)); SP.way = [{ x: X, z: Z }, { x, z }]; SP.head = Math.atan2(X - x, Z - z); K.ctl.keys.add('KeyW'); K.ctl.keys.add('ShiftLeft'); }
    if (n === 'drive') { const c = [...sim.cars.values()].find(c => c.owner === m.id) || [...sim.cars.values()][0]; put(c.x + 2.2 * Math.cos(c.dir), c.z - 2.2 * Math.sin(c.dir)); m.busy = 0; K.api.enter(); SP.head = c.dir; SP.way = W.PLACES.filter(p => Math.hypot(p.x - c.x, p.z - c.z) > 120).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 5).map(p => ({ x: p.x, z: p.z })); }
    if (n === 'village') {   // 5,000 blocks: houses with doors, windows and lamps on a grid
      const [a, b] = spot(x, z), B = sim.blocks, kinds = ['planks', 'stone', 'brick', 'plaster', 'log']; let k = 0, h = 0; const set = (x, y, z, t) => { if (!B.get(x, y, z)) { B.set(x, y, z, { t, o: m.id, h: 0 }); k++; } };
      for (let ring = 0; k < 5000; ring++) for (let i = -ring; i <= ring && k < 5000; i++) for (let j = -ring; j <= ring && k < 5000; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== ring || !i && !j) continue; const X = Math.round(a) + i * 13, Z = Math.round(b) + j * 13, t = kinds[h++ % 5], y0 = Math.ceil(Math.max(sim.g.raw(X, Z), sim.g.raw(X + 7, Z), sim.g.raw(X, Z + 7), sim.g.raw(X + 7, Z + 7))); for (let u = 0; u < 7; u++) for (let v = 0; v < 7; v++) { const e = u === 0 || v === 0 || u === 6 || v === 6; set(X + u, y0, Z + v, 'cobble'); if (e) for (let y = 1; y < 5; y++) { if (v === 0 && u === 3 && y < 3) continue; set(X + u, y0 + y, Z + v, (u + v) % 3 === 1 && y === 2 ? 'glass' : t); } set(X + u, y0 + 5, Z + v, e ? 'roof' : 'thatch'); } set(X + 3, y0 + 4, Z + 3, 'lamp'); set(X + 2, y0 + 1, Z + 2, 'chest0'); }
      for (const q of B.map.keys()) K.view.blocks.dirty.add(q); put(a, b); SP.way = [{ x: a + 30, z: b }, { x: a + 30, z: b + 30 }, { x: a - 20, z: b + 20 }]; SP.blocks = k; K.ctl.keys.add('KeyW'); SP.edit = 0; }
    if (n === 'bots' || n === 'fight') { put(...spot(x, z)); SP.crowd(); }
    if (n === 'fight') { const p = sim.sys.combat.of(m); p.guns.rifle = [30, 90]; p.w = 'rifle'; p.last = 'rifle'; K.plays[0].fire = true; }
    return `${m.x.toFixed(0)},${m.z.toFixed(0)}`;
  };
  SP.crowd = () => { const m = me(); let i = 0; for (const r of sim.players.values()) if (r.bot) { i++; if (Math.hypot(r.x - m.x, r.z - m.z) > 16) { const a = i * .9, x = m.x + Math.sin(a) * (4 + i), z = m.z + Math.cos(a) * (4 + i), y = sim.g.at(x, z); Object.assign(r, { x, z, y, px: x, pz: z, py: y }); } } };
  SP.keep = n => {
    const m = me(), p = sim.sys.combat.of(m); m.food = 20; p.hp = 100; m.weak = false; if (n === 'bots' || n === 'fight') SP.crowd(); if (n === 'fight') { p.guns.rifle = [30, 90]; p.load = 0; p.w = 'rifle'; if (m.tool !== 'hands') m.tool = 'hands'; K.plays[0].fire = true; K.cam.yaw += .02; for (const r of sim.players.values()) if (r.bot) { const v = sim.sys.combat.of(r); v.hp = 100; v.safe = 0; } }
    if (n === 'village' && ++SP.edit % 4 === 0) { const x = Math.floor(m.x) + 3, z = Math.floor(m.z) + 2, y = Math.ceil(sim.g.raw(x, z)); if (sim.blocks.get(x, y, z)) sim.blocks.del(x, y, z); else sim.blocks.set(x, y, z, { t: 'planks', o: m.id, h: 0 }); K.view.blocks.touch(x, z); } if (n === 'village') SP.steer.run(); else SP.steer[n]?.(); return `${m.x.toFixed(0)},${m.z.toFixed(0)}`;
  };
};
const pct = (l, p) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0; }, avg = l => l.reduce((a, b) => a + b, 0) / (l.length || 1), f1 = v => v.toFixed(1);
const out = {}, kids = pid => { try { return execFileSync('ps', ['-o', 'pid=', '--ppid', String(pid)]).toString().trim().split(/\s+/).filter(Boolean).flatMap(k => [k, ...kids(k)]); } catch { return []; } }, cpuOf = k => +fs.readFileSync(`/proc/${k}/task/${k}/schedstat`, 'utf8').split(' ')[0] / 1e6;
for (const n of names) {
  const t0 = Date.now(), { p, close } = await open(`index.html?debug&new&q=${q}&t=noon&w=clear`, 412, 915, { hasTouch: true, isMobile: true, deviceScaleFactor: 1, args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] }); p.setDefaultTimeout(110000);
  await p.waitForFunction(() => window.K, null, { timeout: 110000 }); const load = Date.now() - t0; await p.evaluate(() => { K.S.manual = true; K.set.set('adapt', false, true); }); await p.evaluate(page); await p.evaluate(() => { K.api.join(K.api.starters()[0]); for (let i = 0; i < 5; i++) K.frame(1 / 60); });
  const c = await p.context().newCDPSession(p), ev = async s => { const o = await c.send('Runtime.evaluate', { expression: s, returnByValue: true, awaitPromise: true }); if (o.exceptionDetails) throw new Error(o.exceptionDetails.exception?.description || o.exceptionDetails.text); return o.result.value; };
  // the page's main thread, by the time it has used; only this browser's own processes are looked at
  const pid = kids(process.pid).filter(k => { try { return fs.readFileSync(`/proc/${k}/cmdline`, 'utf8').includes('--type=renderer'); } catch { return false; } }).sort((a, b) => cpuOf(b) - cpuOf(a))[0], cpu = () => cpuOf(pid);
  const at = await ev(`SP.scene('${n}')`); for (let i = 0; i < 180; i++) { await ev('SP.step(1/60)'); if (i % 30 === 0) await ev(`SP.keep('${n}')`); await sleep(4); } await ev('gc()');
  const F = [], N = sec * hz; let trail = at; if (flags.profile) { await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 }); await c.send('Profiler.start'); } if (flags.alloc) await c.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const heap0 = await ev('performance.memory.usedJSHeapSize'); let a = cpu(), next = performance.now();
  for (let i = 0; i < N; i++) {
    const f = await ev(`SP.step(${1 / hz})`); next = Math.max(next + 1000 / hz, performance.now() - 50); await sleep(Math.max(1, next - performance.now())); const b = cpu(); f.push(b - a); F.push(f); a = b;
    if (i % (hz / 4) === 0) { trail = await ev(`SP.keep('${n}')`); await sleep(1); a = cpu(); }
  }
  if (flags.profile) { const { profile } = await c.send('Profiler.stop'); report(profile, N); }
  if (flags.alloc) { const { profile } = await c.send('HeapProfiler.stopSampling'), S = new Map(), walk = n => { const k = name(n); if (n.selfSize) S.set(k, (S.get(k) || 0) + n.selfSize); for (const q of n.children || []) walk(q); }; walk(profile.head); console.log('garbage per frame, KB:'); for (const [k, v] of [...S].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log((v / 1024 / N).toFixed(2).padStart(8), k); }
  await ev('gc()'); const heap1 = await ev('performance.memory.usedJSHeapSize'), info = await ev('[K.view.renderer.info.memory.textures, K.view.renderer.info.memory.geometries, K.view.renderer.info.programs.length]'), col = i => F.map(f => f[i]), T = col(0), C = col(6);
  if (flags.worst) console.log('worst frames (number: script ms, processor ms):', F.map((f, i) => [i, f[0], f[6]]).sort((a, b) => b[2] - a[2]).slice(0, 12).map(f => `${f[0]}: ${f1(f[1])}, ${f1(f[2])}`).join('  '));
  const g = col(1).filter(v => v > 0), o = out[n] = { load, from: at, to: trail, script: [avg(T), pct(T, .5), pct(T, .95), Math.max(...T)], cpu: [avg(C), pct(C, .5), pct(C, .95), pct(C, .99), Math.max(...C)], over8: C.filter(v => v > 8).length, frames: N, garbage: avg(g) / 1024, calls: [avg(col(2)), Math.max(...col(2))], tris: [avg(col(3)) / 1000, Math.max(...col(3)) / 1000], upload: [avg(col(4)) / 1024, Math.max(...col(4)) / 1024], programs: col(5).reduce((a, b) => a + b, 0), info, grew: (heap1 - heap0) / 1048576 };
  console.log(`${n.padEnd(8)} cpu ms avg ${f1(o.cpu[0])} p50 ${f1(o.cpu[1])} p95 ${f1(o.cpu[2])} p99 ${f1(o.cpu[3])} max ${f1(o.cpu[4])} (>8ms: ${o.over8}/${N}) | script p50 ${f1(o.script[1])} p95 ${f1(o.script[2])} max ${f1(o.script[3])} | garbage ${f1(o.garbage)} KB | draws ${o.calls[0].toFixed(0)}/${o.calls[1]} | tris ${o.tris[0].toFixed(0)}k/${o.tris[1].toFixed(0)}k | upload ${f1(o.upload[0])}/${o.upload[1].toFixed(0)} KB | shaders built ${o.programs} | textures ${info[0]} meshes ${info[1]} programs ${info[2]} | heap ${o.grew >= 0 ? '+' : ''}${f1(o.grew)} MB | ${at} -> ${trail} | ready in ${f1(load / 1000)} s`);
  await close();
}
if (flags.json) fs.writeFileSync(flags.json, JSON.stringify(out, null, 1));
process.exit(0);
function name(n) { const f = n.callFrame; return `${f.functionName || '(anon)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber + 1}:${f.columnNumber}`; }
function report(pr, N) {
  const by = new Map(pr.nodes.map(n => [n.id, n])), self = new Map(), incl = new Map(); for (const n of pr.nodes) n.self = 0; pr.samples.forEach((id, i) => { by.get(id).self += pr.timeDeltas[i] / 1000; });
  const walk = (n, seen) => { let t = n.self; const k = name(n), first = !seen.has(k); if (first) seen.add(k); for (const c of n.children || []) t += walk(by.get(c), seen); if (first) { seen.delete(k); incl.set(k, (incl.get(k) || 0) + t); } self.set(k, (self.get(k) || 0) + n.self); return t; }; walk(pr.nodes[0], new Set());
  for (const [t, m, l] of [['own time', self, 45], ['with everything it calls', incl, 60]]) { console.log(`--- ${t}, ms per frame`); for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, l)) console.log((v / N).toFixed(3).padStart(8), k); }
}
