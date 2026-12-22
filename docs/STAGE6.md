# Kabza Kar 0.6: car, animals, camera, buttons

## New

| Area | What changed |
|---|---|
| Off-road car | Own detailed model, springs, wheels that follow the ground one by one, slides, handbrake, horn, engine sound. Works in online rooms |
| Animals | Horses, deer, cows, foxes and hares. They graze, look up, walk on and run from people, cars and horns. Sneaking gets you closer to deer. Cows only step aside. Cars push animals aside, nobody is hurt. Everyone in a room sees the same animals |
| Movement | Planted feet, own steps when stopping and turning, climbing onto edges and blocks up to 2.5 m. A rival's wall of two blocks still cannot be climbed |
| Camera | Follows by itself, steps back when you sprint or drive, stays out of walls |
| Buttons | Bigger, with larger touch areas, a layout for driving and a Large preset in the button editor |

Lower Graphics levels draw fewer and simpler animals: at most 7 on Low, 12 on Medium, 20 on High, 32 on Ultra.

## Not in the game

- No opening doors or getting-in movement: the driver just appears in the seat.
- Animals cannot be ridden, fed or hunted. At full sprint a hare's feet still slide a little.
- Rocks, built walls and cars cannot be climbed.
- FPS, heat and battery on a real phone are unmeasured.

## Tests

`npm test` for rules and world, `node tools/qa.mjs <part>` for the real game in Chromium with simulated touch, not on a real phone. New parts: moves, animals, drive, camera. The car check "wheels stand on the ground" failed in one of four runs; where the car stops differs from run to run.

After any change to game files run `node tools/files.mjs`.
