// Getting in and out of a car as a short movement: to the door, up and onto the seat, and the same way back. Only a picture:
// the rules put the person in the car at once, so pedals and walking work from the first moment.
import * as THREE from 'three';
const IN = .8, OUT = .7, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, P = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), F = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** `b`: the body (render/runner.js), `cars`: render/cars.js, `now`: { x, y, z, a } where the rules have the person, `free(x, z)`: nobody stands there, `at(x, z, y)`: ground.
 *  Places b.root. Returns null on foot, else { o: the car's view, s: 0 beside the car .. 1 seated, speed: of the steps }. */
export function board(b, id, cars, now, dt, free, at) {
  const o = id && cars.at(id), R = b.root, w = b.boarding; let g = w;
  if (o) { // in, or on the way in
    if (!g || g.id !== id || g.out) { const f = b.afoot, ok = f && Math.hypot(f.x - now.x, f.z - now.z) < 4.6 && Math.abs(f.y - now.y) < 1.4; g = b.boarding = { id, t: ok ? 0 : 1, from: f, out: false }; if (ok && !door(o, f, g, at, free)) g.t = 1; }
    cars.seat(id, R); if (g.t >= 1) return { o, s: 1, speed: 0 }; g.t = Math.min(1, g.t + dt / IN * (o.quick ? 2.5 : 1));
  } else {
    b.afoot = now; if (!g) return null; const v = cars.at(g.id); if (!g.out) { g.out = true; g.t = g.t < 1 ? g.t : 1; if (!v || !door(v, now, g, at, free)) g.t = 0; } g.t -= dt / OUT; if (g.t <= 0 || !v) { b.boarding = null; return null; } g.from = now; cars.seat(g.id, R); return place(R, v, g);
  }
  return place(R, o, g);
}
/** The place to stand at the nearer door; false if somebody or something is there. */
function door(o, f, g, at, free) { P.set(f.x, f.y, f.z); o.root.worldToLocal(P); const side = P.x > 0 ? 1 : -1; g.side = side; D.set(side * 1.22, 0, o.B.hip[2] + .12).applyMatrix4(o.root.matrixWorld); g.y = at(D.x, D.z, o.root.position.y + .6); return Math.abs(g.y - o.root.position.y) < .8 && free(D.x, D.z); }
function place(R, o, g) {
  const u = g.t, s = smooth(.42, 1, u), k = smooth(0, .46, u), f = g.from; D.set(g.side * 1.22, 0, o.B.hip[2] + .12).applyMatrix4(o.root.matrixWorld); D.y = g.y; const far = Math.hypot(D.x - f.x, D.z - f.z), dir = new THREE.Euler().setFromQuaternion(o.root.quaternion, 'YXZ').y + g.side * .25;
  P.set(f.x, f.y, f.z).lerp(D, k); F.setFromAxisAngle(UP, f.a).slerp(Q.setFromAxisAngle(UP, dir), k); P.lerp(R.position, s); P.y += Math.sin(s * Math.PI) * .16; R.position.copy(P); R.quaternion.copy(F.slerp(Q.copy(R.quaternion), s)); return { o, s, speed: u < .46 ? Math.min(2.2, far / .37) : 0 };
}
