import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, STEP, SPEED, practiceBot } from '../src/core/sim.js';
import { buildField, HALF, FIELD, walkable, height } from '../src/core/world.js';
import { props, chunk } from '../src/core/chunks.js';
const field = buildField(), items = props();
test('the world is identical every time it is generated', () => { assert.deepEqual(chunk(64, -32, 32).pos, chunk(64, -32, 32).pos); assert.equal(height(12.5, -40.25), height(12.5, -40.25)); });
test('neighbouring terrain chunks meet without a crack', () => {
  const a = chunk(0, 0, 32), b = chunk(32, 0, 32), w = 33; for (let j = 0; j < w; j++) assert.ok(Math.abs(a.pos[(j * w + 32) * 3 + 1] - b.pos[(j * w) * 3 + 1]) < 1e-4);
});
test('a runner reaches full speed, loops out and captures land', () => {
  const s = new Sim(field, items), r = s.add(1, 0, 0, 0); const a0 = s.t.players.get(1).area; const ev = [];
  for (const [ang, sec] of [[0, 4], [1.57, 3], [3.14, 5.5], [-1.57, 5]]) for (let i = 0; i < sec / STEP; i++) { s.steer(1, ang); s.step(); ev.push(...s.drain()); }
  for (let i = 0; i < 300; i++) { s.steer(1, Math.atan2(-r.x, -r.z)); s.step(); ev.push(...s.drain()); }
  assert.ok(ev.some(e => e.type === 'capture' && e.cells.length > 60)); assert.ok(s.t.players.get(1).area > a0 + 60); assert.ok(r.speed > SPEED * .6);
});
test('random runners never enter water, leave the basin or get stuck', () => {
  const s = new Sim(field, items); const P = [[0, 0], [-80, 60], [60, -90], [-60, -110]].map(([x, z], i) => s.add(i + 1, x, z, i, () => {})); let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; let still = 0, n = 0; s.left = 1e9;
  for (let k = 0; k < 9000; k++) { for (const p of P) if (rnd() < .02) p.want = rnd() * 6.283; s.step(); s.drain(); for (const p of P) { assert.ok(walkable(p.x, p.z, field.at(p.x, p.z)), `left the map at ${p.x},${p.z}`); if (p.state === 'run') { n++; if (Math.hypot(p.x - p.px, p.z - p.pz) < .02) still++; } } }
  assert.ok(still / n < .02, `stuck ${(100 * still / n).toFixed(1)}% of the time`);
});
test('cutting a trail makes the victim fall but keeps their land', () => {
  const s = new Sim(field, []), a = s.add(1, 0, 0, 0), b = s.add(2, 30, 14, -1.57); a.moving = b.moving = true; a.want = 0; b.want = -1.57; const ev = []; let area = s.t.players.get(1).area;
  for (let i = 0; i < 260; i++) { s.step(); ev.push(...s.drain()); if (i === 10) area = s.t.players.get(1).area; }
  const c = ev.find(e => e.type === 'cut'); assert.ok(c && c.id === 1); assert.equal(s.t.players.get(1).area, area); assert.equal(b.cuts, 1);
});
test('the practice runner keeps capturing on its own', () => { const s = new Sim(field, items); s.add(3, 40, 24, 0, practiceBot([40, 24])); let c = 0; s.left = 1e9; for (let i = 0; i < 3600; i++) { s.step(); c += s.drain().filter(e => e.type === 'capture').length; } assert.ok(c >= 3, `captures ${c}`); });
