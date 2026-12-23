# Orders of the simulation

Sent with `sim.command(id, order)`; the answer is `{ ok, why }`. Bots use exactly these.

| order | fields | does |
|---|---|---|
| `c_hole` | `x y z` cube, `i` bag slot | takes one cube of earth out of your own land (hold: send until `done`) |
| `hold_take` | `id` of a place (`holds.js`) | stand at its flag and send again about every 0.1 s until `done` (8 s) |
| `hold_chest` / `hold_bed` | `id` | own (or friend's) place: open its chest / home and sleep there. Owners: `sim.sys.holds.owner(id)`, `.mine(player)`, `.stock(id)` |
| `c_eat` | `i` bag slot, or -1 for the best food | hold: send again about every 0.1 s until `done` (1.2 s) |
| `forage` | | picks the nearest ripe bush or mushrooms within 2.2 m |
| `c_use` | `x y z` | door, chest, furnace, campfire, bed (home; sleep at night), ripe plant |
| `wake` | | gets up from bed (moving also wakes) |
| `pack` | `on` | takes the backpack off (slots 9..35 stay with it) or puts your own back on |

Dug ground: `sim.g.holes` (`get(x,z)`, `solid(x,y,z)`, `level(x,z)`, `open(x,z)` = the surface is cut away: do not path or drive there).

Hunger: `r.food` 0..20, `r.weak` (no sprint). Food items: `berries`, `mushroom`, `meat_raw`, `meat_cooked`.
Recipes (`c_craft`): `campfire`, `bed`, `string`, `sinew`, `bow`, `arrows`. Clock: `sim.hour()` 0..24.
