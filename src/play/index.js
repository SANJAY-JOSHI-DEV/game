// Screens of the game systems. `ctx` gives them the running game (see main.js).
import { CombatView } from './combatview.js';
import { CraftView } from './craftview.js';
import { HoldsView } from './holdsview.js';
import { SurvivalView } from './survivalview.js';
import { FlameView } from './flames.js';
export const screens = ctx => { const craft = new CraftView(ctx); return [new CombatView(ctx), craft, new HoldsView(ctx, craft), new SurvivalView(ctx, craft), new FlameView(ctx)]; };
