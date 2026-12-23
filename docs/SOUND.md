# Sound

The game plays recorded sounds. Nobody has listened to the result yet: the takes were chosen by name, waveform and spectrum, and checked by measurement only. Play `tools/sound.html` on a phone and judge each one.

## Files

| Path | What |
|---|---|
| `src/audio.js` | The engine: buses, distance and side, loops, engine blending, limiter |
| `src/audio/table.js` | What every name plays |
| `src/audio/bank.js`, `manifest.js` | Loading and cutting the packs (`manifest.js` is generated) |
| `src/audio/ground.js` | Block kind to material, position to footstep surface |
| `src/audio/synth.js` | The old coded sounds: stand-in while a pack loads or if it is missing |
| `assets/sound/*.mp3` | Eight packs, 2.6 MB in all, mono, 44.1 kHz |
| `tools/sound/` | `fetch.py` downloads the sources, `build.py` cuts and packs them, `check.py` and `render.mjs` measure |
| `tools/sound.html` | Page that plays every sound. `tools/` is not deployed, so it needs a local server or a change to `.assetsignore` |

## Rebuild

```
python3 -I tools/sound/fetch.py <new folder outside the repository>   # .7z sources need py7zr
python3 tools/sound/build.py <that folder>                          # needs ffmpeg and numpy
python3 tools/sound/check.py
node tools/sound/render.mjs
```

`fetch.py` was written from the download records and has not been run from an empty folder.

## Calls

- `play(name, loudness, options)` and `event(name, loudness, place)`. A place is `{ x, z }`; without one the sound is at the player.
- Options: `surface` (grass, dirt, stone, wood, water, sand), `gait` (walk, run, sneak), `female`, `material` (wood, stone, earth, glass, sand, metal).
- Names for other code: `eat`, `drink`, `bed`, `chest`, `craft`, `swim`, `bowDraw`, `bowShoot`, `arrowHit`, `dig`, `takeover`, `lost`, `alarm`, and `loops('campfire' | 'furnace', loudness, place)` (0 switches off).
- `ambience({ river, falls, rain, night, wood, wind })`, `engine({ v, th, slip, road, air, dt } | null)`, `ear(x, z, yaw)`.

At most 24 voices (loops included). The least important, oldest one gives way.

## Not real recordings, or missing

- Owl and fox: made by code. No hare and no breathing sound.
- Bow draw, release and arrow hit are built from creaks, swishes and hits on wood, not recorded from a bow.
- The waterfall is the river recording at another pitch. Tyres are built from footstep grains.
- No music.
- Called by nobody yet: `eat`, `drink`, `bed`, `swim`, `bowDraw`, `bowShoot`, `arrowHit`, `takeover`, `furnace` and `campfire` loops.

## Sources

Every recording is CC0 and listed with author and address in [CREDITS.md](CREDITS.md#sounds) and `assets/sound/LICENSE.txt`. Most come from OpenGameArt; a few animal calls are freesound.org preview files, chosen with the site's Creative Commons 0 filter. Only one freesound page (546481) was also opened to confirm the licence.
