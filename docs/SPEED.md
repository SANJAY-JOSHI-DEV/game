# Speed

`node tools/speed.mjs [stand,run,drive,village,bots,fight] [--sec=30] [--profile] [--alloc] [--worst]` measures one frame's script (drawing calls are
switched off). There is no phone here and the browser draws in software, so **none of this is a phone frame rate**. For that, open
`tools/speedtest.html` on the phone: it runs about 40 s, turns each expensive thing off in turn and shows a table to photograph.

## Before and after

High preset, 60 steps a second. "Before" is `integ` at 0dc6061.

Draws and triangles (average / most) do not depend on how busy the machine is. One run of 20 s each:

| scenario | draws before | draws after | triangles before | triangles after |
|---|---|---|---|---|
| stand | 83 / 110 | 62 / 82 | 410k / 493k | 354k / 417k |
| run | 103 / 110 | 65 / 85 | 477k / 562k | 364k / 478k |
| drive | 108 / 135 | 77 / 123 | 615k / 777k | 485k / 719k |
| village, 5,000 blocks | 120 / 128 | 74 / 104 | 451k / 502k | 339k / 421k |
| seven bots near | 87 / 119 | 66 / 91 | 420k / 505k | 365k / 429k |
| fight | 115 / 124 | 71 / 98 | 487k / 529k | 373k / 460k |

Processor time per frame in ms and garbage, two runs of 15 s each (final version), on a machine shared with other work:

| scenario | | average | 95th percentile | worst | garbage |
|---|---|---|---|---|---|
| run | before | 6.2, 6.7 | 9.4, 10.2 | 18, 17 | 575 KB |
| run | after | 6.3, 6.1 | 9.2, 8.7 | 17, 19 | 478 KB |
| drive | before | 5.7, 5.9 | 8.9, 8.9 | 31, 34 | 616 KB |
| drive | after | 5.8, 5.7 | 8.6, 8.8 | 37, 31 | 475 KB |

So script time did **not** change by more than the noise; draws, triangles and garbage did.

A setting eased in play (one run each): shaders built 10 before, 1 after; worst following frame 168 ms before, 42 ms after.

## Not reached

- "No frame over 8 ms of script": 8-11 % of the frames in run and drive are over it (before: 8-18 %).
- Under 400k triangles on high: the average holds except in drive (485k); the peaks do not.
- Late shaders: two hero variants and one plain one are still built when first seen.
