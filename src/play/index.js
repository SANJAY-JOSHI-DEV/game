// Screens of the game systems. `ctx` gives them the running game (see main.js).
import { CityView } from './cityview.js';
import { CraftView } from './craftview.js';
export const screens = ctx => [new CityView(ctx), new CraftView(ctx)];
