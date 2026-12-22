# Kabza Kar 0.5: HD heroes

![In the forest](shots/hero_forest.jpg)

![Ranger, front, side, back](shots/hero_ranger.jpg) ![Trailblazer, front, side, back](shots/hero_trailblazer.jpg)

![In the game](shots/hero_game.jpg)

## New

| Area | What changed |
|---|---|
| Ranger, Trailblazer | New bodies, faces, hair and clothes. Jackets, trousers, straps, pouches, boots, packs, bottles, rope and lantern are real layers of geometry. Two 2K sheets each, with normal, gloss and shade baked from a finer version |
| Crouch | Button, key C, or the button editor. 1.35 m/s, no sprinting. Jump or sprint stands up |
| Jump | Push-off, tuck and reach follow the real speed; the knees give on landing |
| Pick up | Loose sticks and stones lie beside trees and boulders. With empty hands the action button turns to Pick up: +2 wood or stone. They come back after 7 minutes. The server decides in online rooms |
| Light | Soft rim of sky and sun light on the two heroes |

Recentre camera moved from key C to key V.

## Graphics levels

| Level | You | Others |
|---|---|---|
| Low | 1K textures, 42% of the triangles, all the hair | the same |
| Medium, High | 2K textures, all triangles (about 57,000, plus 12,000 for hair) | 1K textures, 42% |
| Ultra | 2K | 2K |

Farther away everyone switches to a model of about 6,700 triangles.

## Not in the game

- The faces do not move apart from blinking. Cloth and hair do not simulate, only the braid swings.
- Crouching does not hide you or lower what you bump into. Bots do not crouch or pick things up.
- In the game the heroes do not look as good as in the renders: phones draw them in real time.
- The other eight people keep their older models.
- FPS, heat and battery on a real phone are unmeasured.

## Tests

`npm test` runs 56 rule and world tests. `node tools/qa.mjs <part>`: controls 32, editor 17, app 11, play 20, online 21, tilt 11, build 14, save 13, settings 26, presets 22, screens 27. Everything ran in Chromium with simulated touch, not on a real phone.

After any change to game files run `node tools/files.mjs`.

## Build the heroes again

`tools/people/hd`: `make.py` (shapes, paint, bake), `rig.py` (skeleton, GLB), `../pack.mjs` (small files), `scene.py` (forest render). Paths to the MakeHuman data and textures come from `MAKEHUMAN` and `HD_TEX`; `raster.c` is compiled once (`gcc -O3 -shared -fPIC raster.c -o raster.so -lm`) and named in `RASTER_SO`.
