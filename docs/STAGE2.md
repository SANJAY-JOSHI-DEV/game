# Kabza Kar (then Kabza Run 2.0), stage 2

![Home](shots/home.jpg) ![Village](shots/village.jpg) ![Waterfall](shots/waterfall.jpg) ![Bot fort](shots/bot_fort.jpg) ![Build](shots/build.jpg) ![Map](shots/map.jpg)

## Rules

- No timer and no forced ending. The world keeps going and is saved on the device.
- Walk over unclaimed land to claim it (a strip 2.5 m to each side). No closed loop is needed.
- Roads, bridges, rivers, villages and the castle are common land. Nobody can own them.
- A home circle of 16 m can never be taken.
- **Taking land:** stand on a rival's unguarded land that touches your own for 6 seconds. The owner can stop it by being there. Offline players' land is shielded.
- Land close to a wall or tower is protected until that piece is broken. Breaking it never moves the border by itself.
- Building and terrain editing work only on your own land. The bag holds 400 wood and 400 stone; each owner can have 160 pieces.

## Not included or limited

- **Online play with friends is not live.** This stage is a solo world with labelled bots. The rules already run behind the same join, message and leave calls a server will use, and tests cover separate sessions, reconnect tokens and full worlds. The server itself is stage 3.
- The saved world lives in one browser on one phone. Clearing browser data deletes it. The world pauses while closed.
- No jump, crouch or music track. Upper house floors are visual only. Towers are solid.
- While the build panel is open the joystick is hidden. Looking around still works.
- The look aims for realism inside a phone browser. It does not match console or Unreal Engine games and has no ray tracing.
- Tests ran in Chromium with simulated touch, tilt and screen sizes. No real phone was available, so real FPS, heat, battery use and iPhone Safari are unmeasured.

## Tests

```
npm test                       # 23 rule and world tests
node tools/qa.mjs controls     # 27: idle, joystick, sprint, look, zoom, recentre, no movement behind menus
node tools/qa.mjs tilt         # 11: tilt, calibrate, denied or missing sensor
node tools/qa.mjs build        # 14: tools, building, terrain, permissions
node tools/qa.mjs save         # 13: reload, land, buildings, settings
node tools/qa.mjs settings     # 26: every graphics setting changes the picture
node tools/qa.mjs presets      # 22: six presets, FPS caps 30-240, Auto, battery saver
node tools/qa.mjs screens      # 17 screens per size: overflow, overlap, small buttons, non-English text
```

Measured in the test scene (not on a phone): Low 359k triangles and 117 draw calls, Medium 552k / 133, High 877k / 133, Ultra 1.17M / 135, Super Ultra 1.56M / 144, Extreme 2.10M / 146. First load is about 15.5 MB.

## Hosting

Any static HTTPS host works, for example GitHub Pages. There is no build step. Phone tilt needs HTTPS.
