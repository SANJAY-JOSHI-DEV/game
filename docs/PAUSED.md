# Paused work

Saved in the history of the work branch, **not in the game files**. The merge that holds these commits keeps the old files on purpose.
To go on: start a branch at `723e245` (0.7.2), merge the commits below there for real, test, then put that result on the work branch.

| Work | Commit | State |
|---|---|---|
| Survival: digging blocks out of the ground, taking places, hunger, cooking, sleep, hunting, bow | `9e068df` | rules done, 119 tests passed; open: quick building, start guide, pack button, online tests |
| Smart bots | `8524024` | done with older survival rules, 123 tests passed; open: hunting, 13 slow steps in 36,000, better look in the browser |
| World: green meadow, wind, trees, forest floor, finds | `5ce7c56` | unfinished: last changes not tested, felling with the new tree drawing to check; open: rivers, bridges, light |
| Ready-made houses (14) | `929e619` | unfinished: models built, game drawing begun, collision against models to check |
| New heroes | `91a732a` | early: builder scripts only, no model yet |

Order for merging: survival, bots, houses, world. The heroes come later.
