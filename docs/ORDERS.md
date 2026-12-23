# Orders of the simulation

Sent with `sim.command(id, order)`; the answer is `{ ok, why }`. Bots use exactly these.

| order | fields | does |
|---|---|---|
| `c_hole` | `x y z` cube, `i` bag slot | takes one cube of earth out of your own land (hold: send until `done`) |
| `hold_take` | `id` of a place (`holds.js`) | stand at its flag and send again about every 0.1 s until `done` (8 s) |
| `hold_chest` / `hold_bed` | `id` | own (or friend's) place: open its chest / home and sleep there. Owners: `sim.sys.holds.owner(id)`, `.mine(player)`, `.stock(id)` |
| `c_eat` | `i` bag slot, or -1 for the best food | hold: send again about every 0.1 s until `done` (1.2 s) |
| `forage` | | takes meat and hide from a fallen animal within 2.2 m, else picks the nearest ripe bush or mushrooms |
| `attack` with the bow | `a, p, d` | `d` 0..1 is how far the string was drawn (clamped); the arrow flies with drop. Animals: `sim.wild.near(x,z,R)`, fallen ones have `mode === "dead"` |
| `c_use` | `x y z` | door, chest, furnace, campfire, bed (home; sleep at night), ripe plant |
| `c_part` | `p` part id, `x y z` aimed cell, `f` 0..3 | a ready part (src/core/craft/parts.js): all or nothing on own land, cost taken from the bag |
| `c_undo` | | takes down your last part; returns the material of the cells still standing |
| `wake` | | gets up from bed (moving also wakes) |
| `pack` | `on` | takes the backpack off (slots 9..35 stay with it) or puts your own back on |

Dug ground: `sim.g.holes` (`get(x,z)`, `solid(x,y,z)`, `level(x,z)`, `open(x,z)` = the surface is cut away: do not path or drive there).

Hunger: `r.food` 0..20, `r.weak` (no sprint). Food items: `berries`, `mushroom`, `meat_raw`, `meat_cooked`.
Recipes (`c_craft`): `campfire`, `bed`, `string`, `sinew`, `bow`, `arrows`. Clock: `sim.hour()` 0..24.
