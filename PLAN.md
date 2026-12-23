# Kabza Kar: plan

One game from two ideas: an open-world city game (walk, drive, fight, police, missions, take over areas) and a full block-building mode.

**Engine: three.js r188 (locked, copy in `vendor/`), WebGL 2.** Decided on 23 December 2026: keep it. A move to Godot would mean rebuilding the world, car, people, animals and online rooms before anything new could be played. The game already opens on the phone from one link.

## If Godot is wanted later (checked in a trial project, not used)
Lock **Godot 4.7.2**. GUT 9.7.1, LimboAI 1.8.1, Sky3D 2.1.0, Phantom Camera 0.12.1.1, Easy Vehicle Physics and netfox load without script errors.
Scatter: two editor scripts did not load in the trial. Virtual Joystick does not load: 4.7 has its own `VirtualJoystick`; use that. The scanned LimboAI version needs Godot 4.8 and the scanned GUT version is for 4.6, so they cannot be used together. No web or Android export was tried.

## Rules
At most 3 agents at once, each with its own files. Own designs only: no real brands, nothing copied from other games. Free assets with a licence, listed in `ASSETS_CREDITS.md`. Every step: tests, own play in a browser, pictures, frame time.

## Steps
1. Faster and more natural picture: grass, trees, water, light. (graphics)
2. City life: weapons, fighting, traffic, walkers, police, missions. (gameplay)
3. Block mode: hotbar, bag, crafting, chests, ores, falling trees. (building)
4. City district with streets and buildings; new cars with doors; people finished. (world, art)
5. Sound, saving, long test, release.
6. Android APK, bigger map.
