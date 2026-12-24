# Sound

The game plays recorded sounds. Nobody has listened to the result yet: the takes were chosen by name, waveform and spectrum, and checked by measurement only. Play `tools/sound.html` on a phone and judge each one.

## Files

| Path | What |
|---|---|
| `src/audio.js` | The engine: buses, distance and side, loops, engine blending, limiter |
| `src/audio/table.js` | What every name plays, tyres by ground |
| `src/audio/engine.js` | One car's engine: rev loops under load and off load, cross-faded in step |
| `src/audio/bank.js`, `manifest.js` | Loading and cutting the packs (`manifest.js` is generated) |
| `src/audio/ground.js` | Block kind to material, position to footstep surface |
| `src/audio/synth.js` | The old coded sounds: stand-in while a pack loads or if it is missing |
| `assets/sound/*.mp3` | Nine packs, 3.5 MB in all, mono, 44.1 kHz |
| `tools/sound/` | `fetch.py` downloads the sources, `build.py` cuts and packs them, `check.py`, `render.mjs`, `drive.mjs` and `compare.py` measure; `engine.py` and `engines.py` make the engine loops |
| `tools/sound.html` | Page that plays every sound. `tools/` is not deployed, so it needs a local server or a change to `.assetsignore` |

## Rebuild

```
python3 -I tools/sound/fetch.py <new folder outside the repository>   # .7z sources need py7zr
python3 tools/sound/build.py <that folder> [pack ...]                # needs ffmpeg, numpy, scipy; with names only those packs
python3 tools/sound/check.py
node tools/sound/render.mjs
node tools/sound/drive.mjs <folder> closed|dhool [drive|sweep|steady|beds]   # renders a drive to a wav
python3 tools/sound/compare.py ours=drive.wav@4-11 real=recording.mp3@13-33 # the two in numbers
```

`fetch.py` was written from the download records and has not been run from an empty folder.

## Calls

- `play(name, loudness, options)` and `event(name, loudness, place)`. A place is `{ x, z }`; without one the sound is at the player.
- Options: `surface` (grass, dirt, stone, wood, water, sand), `gait` (walk, run, sneak), `female`, `material` (wood, stone, earth, glass, sand, metal).
- Names for other code: `eat`, `drink`, `bed`, `chest`, `craft`, `swim`, `bowDraw`, `bowShoot`, `arrowHit`, `dig`, `takeover`, `lost`, `alarm`, and `loops('campfire' | 'furnace', loudness, place)` (0 switches off).
- `ambience({ river, falls, rain, night, wood, wind })`, `ear(x, z, yaw)`.
- `engine({ v, th, slip, ground, air, dt, kind, rpm, gear, load, bump } | null, pause)`: the car you drive. `kind` 0 closed, 1 pickup; without `rpm` it works out its own gears; null = engine off, with `pause` it only falls silent. `traffic([{ id, x, z, v, th, kind }], dt)`: other cars, the three nearest are heard, with doppler.
- `event('splash', strength, place)`: a foot, a body or a car into water. `crash`: soft below .5, hard, wreck above .78; repeats within half a second are dropped and the next ones get quieter.

At most 24 voices (loops included; the engines' own loops are extra: 12 sources for your car, up to 7 for each of three others). The least important, oldest one gives way.

## The cars

Each car has an idle loop and four or five rev layers, each recorded under load and off load. `engine.py` follows the firing frequency through a recording that revs up or down, replays it so that the frequency stays put, and closes it to a loop of whole engine cycles; so the strokes and their unevenness are the recorded ones, the pitch is not. The tone is moved by at most 14 dB towards one curve per car, strong between 100 and 1500 Hz because a phone plays little below that.

- Closed car: petrol four-cylinder. Under load a 1985 hatchback at full throttle and a saloon with a hole in the exhaust; off load and idle a pickup.
- Dhool: diesel four-cylinder with an open pipe. The clatter is from two small diesels, the pipe from a microphone at the muffler of a driven V8, so it is not one real engine.
- There was no recording off load above 3000 rpm: of the closed car's two highest off-load loops one is the 3000 rpm loop played faster, the other a full-throttle one made duller.

Measured on the rendered drive: 84 to 92 % of the energy lies between 80 and 1500 Hz (the old engine: 14 %, 85 % below 80 Hz), harmonics stand 9 to 11 dB out of the rest (real recordings 9 to 15), flutter .11 to .29 (real .08 to .25).

## Not real recordings, or missing

- Owl and fox: made by code. No hare and no breathing sound.
- Bow draw, release and arrow hit are built from creaks, swishes and hits on wood, not recorded from a bow.
- The waterfall is the river recording at another pitch. Tyres on grass are built from footstep grains, the ones on wood are a horse-drawn wagon.
- No music.
- Called by nobody yet: `eat`, `drink`, `bed`, `swim`, `bowDraw`, `bowShoot`, `arrowHit`, `takeover`, `furnace` and `campfire` loops.

## Sources

Every recording is CC0 and listed with author and address in [CREDITS.md](CREDITS.md#sounds) and `assets/sound/LICENSE.txt`. Most come from OpenGameArt; a few animal calls are freesound.org preview files, chosen with the site's Creative Commons 0 filter. For every sound added for the cars the sound's own page was read and named CC0; of the older ones only 546481.
