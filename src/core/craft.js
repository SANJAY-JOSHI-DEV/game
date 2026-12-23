// Block-world side of the game: inventory, crafting, chests, ores and trees that give wood. Runs inside the simulation.
export class Craft {
  constructor(sim) { this.sim = sim; this.remote = false; }
  orders = {};
  step() {}
  net(r) { return null; }
  take(d, me) {}
  /** World state a phone gets when it joins a room (same form as save, without private things). */
  share() { return null; }
  save() { return null; }
  restore(s) {}
}
