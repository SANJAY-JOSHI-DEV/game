# Kabza Kar 0.4

![Home](shots/home.jpg) ![Sky Terrace](shots/terrace.jpg) ![People](shots/people.jpg) ![Button editor](shots/editor.jpg) ![Settings](shots/settings.jpg)

![Sky Terrace in landscape](shots/terrace_wide.jpg)

## New

| Area | What changed |
|---|---|
| Full screen | Button on the start screen, in play and in Settings. iPhone Safari has no such function, so the game shows how to add it to the Home Screen instead |
| Install | The game is a web app: Android and desktop Chrome or Edge install it from the button, iPhone through Share, Add to Home Screen. Once saved, the solo world also opens without internet (about 28 MB) |
| Button editor | Every on-screen control can be dragged, resized, made clearer or fainter, or hidden. Separate layouts for portrait and landscape, four ready-made ones, undo and reset |
| Settings | An overview with ten sections, switches, step buttons, short explanations |
| People | Ten people in complete outfits with their own faces and hair: Ranger, Trailblazer, Skyline, Blossom, Sentinel, Viper, Rescue, Forge, Nomad, Horizon. They replace the 19 stand-ins; saved characters become the closest new one |
| Sky Terrace | New place and first start choice: a round meadow on a rock with a stone parapet and lamps, a big oak on a boulder mound, windmill with turning sails, lookout, two waterfalls with ponds, and a ramp down to the road. The land can be claimed. Bots do not start there |
| Land | Owned land takes the full colour of its owner, grass included. Borders are irregular, glow and give off sparks |
| Nature | Pink, purple and white flowers, lighter mossy boulders, ferns in the shade, mist in the valleys |

## Not in the game

- Vehicles (the driving rules exist, the car models are still to come), swimming, wildlife, weapons and combat.
- Moving faces, lip sync, cloth simulation, clothes that can be combined freely.
- The lookout and the windmill cannot be climbed or entered.
- The look does not match console or Unreal Engine games.
- Real phone FPS, heat, battery use, iPhone Safari and installing on a real phone are unmeasured. Tests ran in Chromium with simulated touch.
- Online rooms still need the server from [ONLINE.md](ONLINE.md), which is not deployed.

## Tests

`npm test` runs 53 rule and world tests. `node tools/qa.mjs <part>`: controls 27, editor 17, app 11, play 20, online 21, tilt 11, build 14, save 13, settings 26, presets 22, screens 27 per size (320x568, 390x844, 568x320, 844x390, 820x1180).

After any change to game files run `node tools/files.mjs`, otherwise installed copies do not notice the update.
