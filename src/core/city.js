// City life: weapons, fighting, traffic, walkers, police and missions. Runs inside the simulation, so the server decides everything.
export class City {
  constructor(sim) { this.sim = sim; this.remote = false; }
  /** Commands from players: name → handler(r, c) that returns { ok } or { ok: false, why }. */
  orders = {};
  step() {}
  /** What one player's phone must know right now (small, sent 10 times a second), and how the phone takes it. */
  net(r) { return null; }
  take(d, me) {}
  /** World state a phone gets when it joins a room (same form as save, without private things). */
  share() { return null; }
  save() { return null; }
  restore(s) {}
}
