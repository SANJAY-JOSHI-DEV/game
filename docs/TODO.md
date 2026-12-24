# Open list from the owner's play test (24 December, version 0.10.0)

The owner said go on 24 December. Each part is merged as soon as it is finished and checked.

| # | What the owner saw | Wanted | Part |
|---|---|---|---|
| 1 | One cannot go into water | Wade in, swim, dive in deep water; cars wade in shallow water and stall or float in deep water | water |
| 2 | Water looks flat, no physics | Waves, depth colour, clear shallows, foam where it touches things, splashes and rings from people, cars, animals | water |
| 3 | Physics are weak on the whole | Weight, momentum, slopes, things that can be pushed | physics |
| 4 | A car drives into another car (picture: pickup inside the closed car) | Solid cars that push each other by weight and speed, dents or scratches optional | physics |
| 5 | A car stops dead at a small stone (picture: 2 km/h) | Wheels climb over small stones, the body tilts and the springs work; only big rocks stop it | physics |
| 6 | The car's sound is not real | Recorded engine by revs and load, gears, tyres by ground, suspension, bumps | sound |
| 7 | The picture still looks like a cartoon | More natural colour, light, ground and far view | picture |
| 8 | Trees look like flat cards | Fuller crowns with volume, leaves that catch light, better middle and far versions; no large dark shapes inside the crowns | trees |
| 9 | Setting screens hide the game | New screens after the owner picks demo 1, 2 or 3; the game stays visible while setting | screens |
| 10 | Start page | A moving 3D scene, professional type and layout (same pick) | screens |
| 11 | A car drives up a vertical rock wall at 72 km/h (video) | Tyres hold only to a real slope; a wall stops the car hard, too steep a slope lets it slide back or roll over | physics |
| 12 | Engine is a faint hum with bursts of noise (video) | See 6 | sound |

The owner did not like demos 1 to 3: the screens are ours to design, bold and in real 3D.

Everything has to keep 60 frames per second on High on an Adreno 750.
Also open: eleven houses in the new style, own voices for boar and bear, Android app.

## Second list, 24 December

Small, being done now with the running parts:

| # | Wanted | Part |
|---|---|---|
| 13 | Front tyres, steering wheel and the driver's hands clearly turn left and right; better sitting posture, body moves with the car | physics |
| 14 | Getting in and out looks like getting in and out | physics |
| 15 | Car settings: steering, camera, colour, look of the car | screens |

Big, later, in this order:

| # | Wanted | Notes |
|---|---|---|
| 16 | New off-road cars after the kinds one knows from the road: a square luxury 4x4, a heavy full-size pickup, a long luxury SUV, a work truck | Own designs and names, no maker's names, logos or exact copies of a protected shape. Paint, glass, lamps and cabin at a much higher level; the two present cars get the same treatment |
| 17 | Off-road motorbike | Lean, jumps, rider pose, own sound |
| 18 | Wider, more open roads | After the trees and ground part is merged, as both touch the ground |
| 19 | Larger and better map | Memory and loading time on the phone to be measured |
| 20 | Two more villages with people who live there | They farm, fetch wood and water, trade, repair, cook, eat and sleep in their own beds by a daily plan; no aimless walking |

Owner, 24 December: animals come later. First improve what is there, above all the two cars (their look is being worked on now, before any new vehicle). Dhool stays; boar and bear stay as they are until the animals' turn.

## Saved on 24 December, 02:05 UTC (work stopped at the owner's word; limit)

Live: 0.12.0. Everything below is in the history of the branch `claude/nice-rubin-3yt6dt` but not in the game yet; fetch with `git checkout -b x <commit>`.

| Part | Commit | State |
|---|---|---|
| New screens, step 1 (settings strip, editor, build row, HUD, car settings) joined with 0.12.0 | 132583c | agent's checks passed; the joined version needs the full set of checks |
| 3D home and garage | 18be2a5 | in the middle; black patch above the camp fire to be fixed |
| Trees and colours | cd1f27e | nearly done, final checks and numbers missing |
| Look of the two cars | 8b7f671 | nearly done, final checks and numbers missing |
| Camera when leaving a car | 92ccbda | small fix, one drive check missing |

Next: check and merge these five, then rows 16 to 20, eleven houses, animals last.
