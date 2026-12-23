# Version 0.7.0

## New
- **Fighting:** punches, kick, bat, pistol, rifle, aim, reload, roll, hit reactions, knock-out. You wake up at home and keep your land.
- **City life:** traffic, walkers, police on foot and in cars, a wanted level of five stars, six missions, money, weapon stalls.
- **Block building:** one mode, opened with Build. Hotbar, bag, crafting, furnace, chests, more than 24 blocks, ores, falling trees, tools that wear out. Creative and flying in solo worlds.
- **Picture:** scanned plants and tree crowns, natural water, film-like light.
- **Speed:** far less is drawn (village: 222 to 62 draw calls, 1.48 to 0.52 million triangles on frames without a shadow redraw). The frame goal follows the screen, up to 120 Hz.
- **People:** you play as one man or one woman; the others are walkers, police and bots. New faces, skin and hair for both.

## Checked
Rules: 114 tests, three runs without a failure. Browser checks on phone-sized screens: all 19 parts passed, among them an online room and two phones fighting in one room.

## Known limits
- Frame rate, heat and battery on a real phone are not measured.
- The six missions pass their rule tests; they were not all played through on screen.
- Sounds are still simple ones made by code. Recorded sounds are next.
- You cannot shoot from a car, and you can walk through weapon stalls. Sprint and climb still use the older movements.
- In online rooms a placed block appears after the server answers.
- The forest light is flat, tree trunks are plain, dry grass can show as orange spots.
- Online rooms need the server in [ONLINE.md](ONLINE.md); the public page has none.

## 0.7.1: only survival and land
Walkers, police, traffic, missions, money and shops are gone; a separate city game may use them later (history: commit `9a19ae4`). Fighting stays: fists, bat, pistol, rifle, roll, knock-out. Rounds and the rifle are now crafted from the bag (iron, coal, planks). Saves of 0.7.0 load; the money in them is dropped.
