// Stacks in slots. A slot is null, [item, count] or [tool, 1, wear left]. Every function keeps the total number of items.
import { ITEMS, has, stackOf, matches } from './items.js';
export const BAG = 36, HOTBAR = 9, BOX = 27;
export const empty = n => new Array(n).fill(null);
/** Cleans slots that come from a save. */
export const tidy = (l, n) => Array.from({ length: n }, (_, i) => { const s = l?.[i]; if (!Array.isArray(s) || !has(s[0])) return null; const c = Math.floor(s[1]); if (!(c > 0)) return null; const t = ITEMS[s[0]]; return t.tool ? [s[0], 1, Math.max(1, Math.min(t.wear, s[2] ?? t.wear))] : [s[0], Math.min(c, stackOf(s[0]))]; });
/** Puts items in; returns how many did not fit. */
export function add(slots, item, n, wear) {
  const max = stackOf(item);
  if (max > 1) for (const s of slots) if (n > 0 && s && s[0] === item && s[1] < max) { const k = Math.min(n, max - s[1]); s[1] += k; n -= k; }
  for (let i = 0; i < slots.length && n > 0; i++) if (!slots[i]) { const k = Math.min(n, max); slots[i] = ITEMS[item].tool ? [item, 1, wear ?? ITEMS[item].wear] : [item, k]; n -= k; }
  return n;
}
export const count = (slots, need) => slots.reduce((a, s) => a + (s && matches(need, s[0]) ? s[1] : 0), 0);
export function take(slots, need, n) { for (let i = slots.length - 1; i >= 0 && n > 0; i--) { const s = slots[i]; if (!s || !matches(need, s[0])) continue; const k = Math.min(n, s[1]); s[1] -= k; n -= k; if (!s[1]) slots[i] = null; } return n; }
export function useOne(slots, i) { const s = slots[i]; if (s && !--s[1]) slots[i] = null; }
/** One use of a tool; true when it breaks. */
export function wear(slots, i) { const s = slots[i]; if (!s || !ITEMS[s[0]].tool) return false; if (--s[2] > 0) return false; slots[i] = null; return true; }
/** Moves `n` from one slot to another; merges equal stacks, swaps different ones when the whole stack moves. */
export function move(A, i, B, j, n) {
  const a = A[i], b = B[j]; if (!a || (A === B && i === j)) return false; n = Math.min(Number.isInteger(n) && n > 0 ? n : a[1], a[1]);
  if (!b) { if (n === a[1]) { B[j] = a; A[i] = null; } else { B[j] = [a[0], n]; a[1] -= n; } return true; }
  if (b[0] === a[0] && stackOf(a[0]) > 1) { const k = Math.min(n, stackOf(a[0]) - b[1]); if (!k) return false; b[1] += k; a[1] -= k; if (!a[1]) A[i] = null; return true; }
  if (n !== a[1]) return false; A[i] = b; B[j] = a; return true;
}
