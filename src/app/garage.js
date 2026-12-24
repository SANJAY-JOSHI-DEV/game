// The vehicles one can own the look of. Every entry of TYPES in core/car.js shows up here, in the Garage and in the Car settings by itself.
import { TYPES, typeOf } from '../core/car.js';
/** Paints in the order of render/cars.js, with the colour of their button. */
export const PAINTS = [['Olive', '#69713f'], ['Sand', '#b99c70'], ['Slate blue', '#446a7d'], ['Brick', '#95412c'], ['White', '#d2cfc6'], ['Graphite', '#3b3d42']];
const NAME = { closed: 'Closed 4x4', dhool: 'Dhool pickup' }, TELL = { closed: 'Planted on roads, dry inside', dhool: 'Light and quick off the road' };
/** Model and paint travel as one number (0-5 the first vehicle, 6-11 the second, and so on). */
export const GARAGE = TYPES.map((t, i) => ({ i, id: t.id, name: NAME[t.id] || t.name || t.id, tell: TELL[t.id] || '', first: i * PAINTS.length, set: `paint_${t.id}` }));
export const vehicleOf = c => GARAGE[TYPES.indexOf(typeOf(c))];
/** The number a car should carry for this player: their own paint, or as it is. */
export const wish = (set, c) => { const v = vehicleOf(c), p = v ? set.get(v.set) : -1; return p < 0 ? c.tint : v.first + p; };
