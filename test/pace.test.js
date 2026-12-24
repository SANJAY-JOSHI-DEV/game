import test from 'node:test'; import assert from 'node:assert/strict';
import { Pace } from '../src/app/perf.js'; import { Settings, SCHEMA } from '../src/app/settings.js';
/** A phone: graphics time = fixed part + pixels, both lighter with every easing step and level; draws are shown on the next free refresh. */
function phone({ hz, gpu, fixed = 1, cpu = 3, preset = 'auto', fps = 'auto', timer = true, secs = 60, heat = 0, adapt = 'auto' }) {
  const m = new Map(), store = { get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v), del: k => m.delete(k) }, set = new Settings(store, { level: 'high', dpr: 3, samples: 4 }); set.set('preset', preset); set.set('fps', fps); set.set('adapt', adapt);
  const view = { scale: 1, gpuMs: 0, resize() {} }, p = new Pace(set, view), lv = { high: 1, medium: .6, low: .35 }; set.on(() => p.reset());
  let shown = 0; const R = 1000 / hz, out = []; let busy = 0; for (let i = 0; i * R < secs * 1000; i++) {
    const t = i * R; if (t < busy - R * .6) continue; /* the browser skips refreshes while the chip is behind */ if (!p.due(t)) continue; const k = lv[set.device.level] * .82 ** set.ease * (1 + heat * t / 6e4), ms = Math.max(cpu, fixed * k + gpu * k * view.scale ** 2); busy = t + Math.ceil(ms / R - .02) * R; p.frame(t, cpu); if (timer) view.gpuMs = fixed * k + gpu * k * view.scale ** 2; p.adapt(); out.push(t); shown++;
  }
  const last = out.filter(t => t > (secs - 20) * 1000).length / 20; return { last, set, view, p };
}
test('a phone that falls just short of 60 gets lighter, it is not locked to 30', () => { for (const timer of [true, false]) for (const hz of [60, 90, 120]) { const r = phone({ hz, gpu: 24, timer }); assert.ok(r.last >= 57, `${hz} Hz, timer ${timer}: ${r.last}`); } });
test('where the player allows it always, it also holds with a chosen preset or a high target, and the choice stays saved', () => { for (const preset of ['high', 'ultra', 'extreme']) for (const fps of [60, 240]) { const r = phone({ hz: 120, gpu: 26, preset, fps, adapt: 'all' }); assert.ok(r.last >= 57, `${preset} ${fps}: ${r.last}`); assert.equal(r.set.v.preset, preset); } });
test('a strong phone keeps every pixel and every detail', () => { const r = phone({ hz: 120, gpu: 5, cpu: 2 }); assert.ok(r.last > 117, String(r.last)); assert.equal(r.view.scale, 1); assert.equal(r.set.ease, 0); });
test('between 60 and 120 it shows what it can', () => { const r = phone({ hz: 120, gpu: 14, cpu: 3 }); assert.ok(r.last >= 58, String(r.last)); assert.equal(r.set.ease, 0); });
test('a phone that gets hot stays near 60', () => { const r = phone({ hz: 120, gpu: 20, heat: .8, secs: 120 }); assert.ok(r.last >= 55, String(r.last)); });
test('too weak for 60 with everything eased: runs free, above 30', () => { const r = phone({ hz: 60, gpu: 150, fixed: 30 }); assert.ok(r.last > 28, String(r.last)); assert.equal(r.p.d, 1); });
test('a target of 30 is respected and nothing is eased for it', () => { const r = phone({ hz: 120, gpu: 20, fps: 30 }); assert.ok(Math.abs(r.last - 30) < 2, String(r.last)); assert.equal(r.set.ease, 0); });
test('eased details come back when the player picks graphics again', () => { const r = phone({ hz: 120, gpu: 40, preset: 'ultra', adapt: 'all' }); assert.ok(r.set.ease > 0); r.set.set('preset', 'high'); assert.equal(r.set.ease, 0); assert.equal(r.set.get('aa'), 'msaa2'); });
test('what is eased reaches the picture, in one place', () => { const r = phone({ hz: 120, gpu: 40, preset: 'ultra', adapt: 'all' }); assert.ok(r.set.ease > 1); assert.ok(r.set.now.shadow < r.set.v.shadow); assert.equal(r.set.now.shadow, r.set.get('shadow')); assert.equal(r.set.now.reflect, 0); });
test('graphics picked by hand stay exactly as picked, however slow the phone is, also after a restart', () => {
  for (const preset of ['high', 'ultra', 'extreme']) { const r = phone({ hz: 120, gpu: 60, preset }); assert.equal(r.set.ease, 0); assert.deepEqual(r.set.now, r.set.v); assert.equal(r.set.v.preset, preset); }
  const m = new Map([['ease', '3'], ['level', 'medium'], ['levelV', '7'], ['settings', JSON.stringify({ preset: 'custom', scale: 1.5, shadow: 4096, adapt: true })]]), store = { get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v), del: k => m.delete(k) }, s = new Settings(store, { level: 'medium', dpr: 3, samples: 4 }); assert.equal(s.get('scale'), 1.5); assert.equal(s.get('shadow'), 4096); assert.equal(s.get('adapt'), 'auto'); assert.equal(s.lighten(), false);
  m.set('settings', JSON.stringify({ adapt: false })); assert.equal(new Settings(store, { level: 'high', dpr: 3, samples: 4 }).get('adapt'), 'off');
});
