// Block-building screen: hotbar, bag, crafting, chests, falling trees.
export class CraftView {
  constructor(ctx) { this.c = ctx; }
  /** Called once, when the player enters the world. */
  start(me) {}
  /** Every event of the simulation. */
  event(e) {}
  /** Every frame while playing; k blends the last two simulation steps. */
  frame(dt, k) {}
  /** A key press; return true when it was used. */
  key(code) { return false; }
}
