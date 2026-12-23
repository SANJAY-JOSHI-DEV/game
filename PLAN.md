# Kabza Kar: plan

A survival game about land: walk to claim an area, gather, craft and build on it as in a block game, and protect it from other players. Everyone in the world is a player (bots now, people online later). No walkers, police, traffic, missions, money or shops: those belong to a separate city game. Its code as of 0.7.0 stays in the history at commit `9a19ae4` (`src/core/city`, `src/play/city`).

**Aim:** finished quality instead of speed. Phone: Snapdragon 8 Gen 3, 120 Hz. Aim 120 FPS with a rich picture; only a test on the phone can show what is reached. Two playable people, one man and one woman, as good as possible, in sporty survival clothes.

**Engine: three.js r188 for now (locked, copy in `vendor/`), WebGL 2.** A native app can use the phone's graphics chip better. The comparison is made later, with a forest scene of this game. Until then, game rules stay free of drawing code (`src/core`).

## If Godot is wanted later (checked in a trial project)
Lock **Godot 4.7.2**. GUT 9.7.1, LimboAI 1.8.1, Sky3D 2.1.0, Phantom Camera 0.12.1.1, Easy Vehicle Physics and netfox load without script errors.
Scatter: two editor scripts did not load in the trial. Virtual Joystick does not load: 4.7 has its own `VirtualJoystick`; use that. The scanned LimboAI version needs Godot 4.8 and the scanned GUT version is for 4.6, so they cannot be used together. No web or Android export was tried.

## Rules
At most 3 agents at once, each with its own files. Own designs only: no real brands, nothing copied from other games. Free assets with a licence, listed in `ASSETS_CREDITS.md`. Every step: tests, own play in a browser, pictures, frame time.

## Steps
1. City parts out, fighting kept. Done.
2. Survival: hunger, food, hunting, cooking, bed and sleep, bow. Bots that live by the same rules: eat, hunt, craft, build with blocks, defend, raid.
3. World: better trees, grass, forest floor, rivers, bridges, more places to find.
4. The two people: sporty clothes, detailed faces, a backpack that comes off, tools carried on the body, picking things up.
5. Screen design, quick building (walls, houses, ready parts), map.
6. Off-road cars, animals, recorded sounds.
7. Long test, Android app, people online.

Each finished thing is shown as a picture and changed until the owner says yes. Tested parts go to `main`.
