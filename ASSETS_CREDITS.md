# HD heroes: sources and licences

Ranger and Trailblazer were made for this game, not downloaded as finished characters. Everything used is free, without trials. The rest of the game is listed in [docs/CREDITS.md](docs/CREDITS.md).

| Used for | Source | Licence |
|---|---|---|
| Body and face shapes, bone weights, eyes, eyelashes, base skin photo | MakeHuman data 1.1.1: base mesh, targets, `young_lightskinned_male_diffuse3`, `young_lightskinned_female_diffuse3`, `eyelashes01` ([makehumancommunity.org](https://static.makehumancommunity.org/)) | CC0 |
| Idle, walk, jog, run, wave, dance and other captured movements | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | MIT, © 2020 Microsoft |
| Sprint, climbing onto an edge, picking up, lying down | Quaternius: [Universal Animation Library](https://opengameart.org/content/universal-animation-library) and [2](https://opengameart.org/content/universal-animation-library-2) (Standard) | CC0 |
| Forest and river picture behind the renders (not in the game) | Poly Haven HDRI: monbachtal_riverbank | CC0 |

Made in this project (`tools/people/hd`): all clothes, boots, gloves, belts, watch and the pack with everything on it, the painted cloth (weaves, seams, zips, mesh), the hair and ponytail, stubble and brows, the high-to-low normal and shade bakes, the rig fit, and the crouch, sneak, jump, eating and bow movements (`tools/people/moves.py`, `tools/people/acts.py`). The bow, its arrow and the food in the hand come from code (`src/play/combat/guns.js`).

The off-road car (`tools/car`) and the animals (`tools/animals`: horse, stag, doe, cow, fox, hare) are also own work: shapes, colours, skeletons and movement come from code in this project. No model, texture or animation was downloaded for them.

| Program | Licence |
|---|---|
| [Blender](https://www.blender.org) as a Python module (shade bakes, renders) | GPL, does not apply to the output |
| NumPy, SciPy, Pillow, [glTF Transform](https://gltf-transform.dev), meshoptimizer | BSD, BSD, MIT-CMU, MIT, MIT |

Not used, and why:

- **Mixamo**: needs an Adobe account, and its movement files may not be passed on as files, which a public repository would do.
- **ambientCG**: its download server was not reachable from the build machine. It was not needed: all cloth is painted by code.
- **Rigify**: the heroes use the skeleton all game characters share, so every movement works on everyone.
- **MPFB2 add-on**: its data source, the MakeHuman files, was read directly by the build scripts.
