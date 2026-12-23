// Tells every drawn person what the fight is doing: weapon, aim, side steps, falls.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Bodies {
  constructor(ctx) { this.c = ctx; }
  body(id) { return this.c.bodies.get(id); }
  /** Copies what the simulation knows about a fighter to the body that shows it. */
  dress(b, r, p, own) {
    b.gear = r.car || r.ko ? null : p?.w || null; if (own) return; b.aiming = !!p?.aim; b.aimYaw = null; b.aimPitch = 0;
  }
  frame() {
    const { sim, bodies, me } = this.c, C = sim.sys.combat;
    for (const [id, b] of bodies) { const r = sim.get(id); if (!r) continue; this.dress(b, r, C.men.get(id), r === me); const vx = r.x - r.px, vz = r.z - r.pz; b.strafe = r.speed > .4 && Math.hypot(vx, vz) > .008 ? wrap(Math.atan2(vx, vz) - r.dir) : 0; if (!!r.ko !== b.down) { b.fall(!!r.ko, b.hard); b.hard = false; } }
  }
}
