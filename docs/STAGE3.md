# Kabza Kar, stage 3

![Home](shots/home.jpg) ![Village](shots/village.jpg) ![Lake](shots/waterfall.jpg) ![Blocks](shots/blocks.jpg) ![Talk](shots/chat.jpg)

The game was called Kabza Run before. Old saves still load.

## New in this stage

| Area | What changed |
|---|---|
| Two-thumb control | Left stick walks, right stick turns the camera. Dragging anywhere on the picture also turns it. Double tap the right stick to look forward again |
| Movement | Captured walk, jog, run and idle; soft starts and stops; feet follow the ground; body leans into turns; jump with a landing dip |
| Physics | Gravity, jumping, standing on blocks, people push each other apart, footballs that roll and bounce, flying chips and rubble |
| Blocks | Nine kinds of 1 m block: place, stack, break, jump on them. They cost wood or stone, need your own land and are saved |
| Talking | Type or tap a phrase. People and bots within 22 m hear it. Bots understand simple English, Hindi and Hinglish, and act on it: follow, stop, give wood or stone, make peace, tell the way |
| More to do | Goals with small rewards, a map marker, wave, clap, cheer, dance, sit |
| Picture | Tree crowns shaped from scanned trees, worn earth and grass that break up naturally, stronger colours, higher resolution in every preset |
| Screen layout | New look for the play screen, menus and start screen, in portrait and landscape, left-handed too |
| Auto graphics | If the phone stays slow at the lowest resolution, Auto drops one level and remembers it |

## Limits

- Bots answer from fixed rules. No AI service is used and no text leaves the phone.
- The people are stand-ins. The final characters and clothes will be added from the files the owner supplies.
- Cars are switched off until their models arrive. The driving rules are written and tested.
- At most 2,500 blocks per owner. Blocks are always whole 1 m cubes.
- Upper house floors made with the Build panel are visual only.
- The look does not match console or Unreal Engine games.
- Tests ran in Chromium with simulated touch. Real phone FPS, heat, battery use and iPhone Safari are unmeasured.

## Tests

```
npm test                       # rule and world tests
node tools/qa.mjs play         # 20: both sticks together, jump, blocks, football, chat, emotes, marker, goals
node tools/qa.mjs controls     # 27
node tools/qa.mjs tilt         # 11
node tools/qa.mjs build        # 14
node tools/qa.mjs save         # 13
node tools/qa.mjs settings     # 26
node tools/qa.mjs presets      # 22
node tools/qa.mjs screens      # 20 screens per size (SIZE=390x844,844x390)
```

Measured in the test scene (not on a phone): Low 443k triangles and 119 draw calls, Medium 634k / 121, High 1.12M / 125, Ultra 1.54M / 127, Super Ultra 2.09M / 136, Extreme 2.88M / 138.
