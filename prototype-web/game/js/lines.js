// Shared spoken lines (pre-rendered into content/shared/audio by tools/build.py).
import { pick } from './util.js';

let L = {};
export async function loadLines() {
  try { L = await (await fetch('../content/shared/lines.json', { cache: 'no-cache' })).json(); }
  catch (e) { console.warn('no shared lines'); }
}
/** Returns a random variant of a shared line group (or the string itself). */
export function line(key) {
  const v = L[key];
  if (!v) return key;
  return Array.isArray(v) ? pick(v) : v;
}
export function numberWord(n) {
  const arr = L.numbers || [];
  return arr[n - 1] || String(n);
}
