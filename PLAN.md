# Kabza Kar: plan

One game from two ideas: an open-world city game (walk, drive, fight, police, missions, take over areas) and a full block-building mode.

**Aim (23 December 2026):** finished quality instead of speed. Phone: Snapdragon 8 Gen 3, 120 Hz. Aim 120 FPS with a rich picture; only a test on the phone can show what is reached. Two playable people, one man and one woman, as good as possible.

**Engine: three.js r188 for now (locked, copy in `vendor/`), WebGL 2.** A native app can use the phone's graphics chip better, so step 5 builds the same small street as a Godot app and compares both on the phone. Only then is the engine decided. Until that, game rules stay free of drawing code (`src/core`), and models are kept as GLB, so both can move. Tried: both heroes open and draw in Godot 4.7.2 (mobile renderer) after unpacking.

## If Godot is wanted later (checked in a trial project)
Lock **Godot 4.7.2**. GUT 9.7.1, LimboAI 1.8.1, Sky3D 2.1.0, Phantom Camera 0.12.1.1, Easy Vehicle Physics and netfox load without script errors.
Scatter: two editor scripts did not load in the trial. Virtual Joystick does not load: 4.7 has its own `VirtualJoystick`; use that. The scanned LimboAI version needs Godot 4.8 and the scanned GUT version is for 4.6, so they cannot be used together. No web or Android export was tried.

## Rules
At most 3 agents at once, each with its own files. Own designs only: no real brands, nothing copied from other games. Free assets with a licence, listed in `ASSETS_CREDITS.md`. Every step: tests, own play in a browser, pictures, frame time.

## Steps
1. Faster and more natural picture: grass, trees, water, light.
2. City life: weapons, fighting with real movement clips, traffic, police, missions.
3. Block mode: hotbar, bag, crafting, chests, ores, falling trees.
4. The two heroes: face, skin, hair, clothes, movement. Recorded free sounds for steps, fights, shots, cars, nature.
5. Engine test on the phone: one street as an Android app against the browser game. Decide.
6. City district, highway, dirt roads, new cars with doors.
7. Long test, saving, Android app, bigger map, online.

Each finished thing is shown as a picture and changed until the owner says yes. Tested parts go to `main`.
