// Screens of the game systems. `ctx` gives them the running game (see main.js).
import { CombatView } from './combatview.js';
import { CraftView } from './craftview.js';
export const screens = ctx => [new CombatView(ctx), new CraftView(ctx)];
