# Paused on 23 December 2026

The game on `main` is 0.8.2. Unfinished work is kept in the history of `claude/nice-rubin-3yt6dt` (commits below) and is **not** part of the files here.
To go on: `git branch integ 67937d0` and one branch per part from its commit. Merge parts only into `integ`, never this branch into them.

| Part | Commit | State |
|---|---|---|
| Shared base, with the new green world and the speed work | 67937d0 | tests pass; the world is too heavy for a phone |
| Candidate 0.8.3: fewer hitches | 57a9c20 | browser check `camera` fails (6-7 of 8, a different line each time): find out why before release |
| World, being made lighter | d4d8bb8 | half done, not reviewed |
| Two heroes: clothes, hair, backpack, new movements | 50ab9ad | half done, not reviewed; files of the last build not checked |
| Houses, more detail | 376ecd4 | the owner said no to the present houses: make them anew |
| Start guide, pack button | 1d825a5 | half done, not reviewed |

Next: script time per frame (10-12 ms on the owner's phone, even on Low), a steadier `tools/speedtest.html`, new cars and animals, Android app. Not started: the last two.
