# Working on Kabza Kar

three.js r188 / WebGL2 browser game for phones, ES modules, no build step. `src/core` = rules (no three.js, no DOM), `src/render` = pictures, `src/play` = play views, `src/app` = shell, settings, view, `tools` = checks and Blender scripts. Text in the game is English.

## Spend little
- Read only your own files. Find with `grep -n ... | cut -c1-200`; source lines are very long, so never print whole files.
- Run `tools/check.sh unit play` and the like: it prints failures only. While working run only the part you touch; the full set for your part once at the end.
- At most one contact sheet of pictures per round, 1200 px wide or less, at most 4 rounds. No reports in between, no subagents, no polling.
- Stuck after three tries: commit, say what blocks you, stop.

## Rules
- Work only in the worktree you were given, on its branch. Commit there; never push. Merge only from the local branch `integ`, never from `main` or `claude/nice-rubin-3yt6dt`.
- After file changes `node tools/files.mjs` (check.sh does it). Conflict in `sw.js`: take either side, run it again.
- Four processor cores for everybody: one browser at a time, long runs in the background.
- Assets only CC0 or similarly free, credited in `docs/CREDITS.md`. No raw Mixamo files, GTA material or real car brands. No secrets, no personal details, nothing about the owner, no model names.
- Never weaken a check to make it pass. Say plainly what does not work.
- Phone budget on High, shadows and mirror included: 400k triangles, 100 draws; Medium 250k; Low 130k.

## Hand over
Merge `integ`, check, commit, then your final report in at most 12 lines: commit, what changed, checks with numbers, what is open, path of the picture.
