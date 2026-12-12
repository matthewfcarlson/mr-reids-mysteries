// Art registry. Every drawable thing in the game is referenced by name
// ("cat", "cookie", "kitchen") from episode JSON and rendered here.
//
// characters/objects: functions (opts) => SVG *inner* markup for viewBox 0 0 100 100,
//   standing on the bottom edge (feet / base at y≈100), horizontally centered at x=50.
// scenes: functions (opts) => SVG inner markup for viewBox 0 0 1600 900.
//   The floor/ground line sits around y≈620 so actors at y≈70-90% look grounded.
import { characters } from './characters.js';
import { objects } from './objects.js';
import { scenes } from './scenes.js';

export { characters, objects, scenes };

export function hasArt(name) {
  return name in characters || name in objects || name in scenes;
}

export function artKind(name) {
  if (name in characters) return 'character';
  if (name in objects) return 'object';
  if (name in scenes) return 'scene';
  return null;
}

/** Full <svg> element markup for a character or object. */
export function artSvg(name, opts = {}) {
  const fn = characters[name] || objects[name];
  if (!fn) return missing(name);
  let inner;
  try { inner = fn(opts); } catch (e) { console.error('art failed', name, e); return missing(name); }
  const flip = opts.flip ? ' style="transform:scaleX(-1)"' : '';
  const sil = opts.silhouette ? ' class="silhouette"' : '';
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" overflow="visible"${flip}${sil}>${inner}</svg>`;
}

/** Full <svg> markup for a background scene. */
export function sceneSvg(name, opts = {}) {
  const fn = scenes[name];
  if (!fn) return `<svg viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice"><rect width="1600" height="900" fill="#bde8ff"/><rect y="620" width="1600" height="280" fill="#9be07a"/></svg>`;
  return `<svg viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${fn(opts)}</svg>`;
}

function missing(name) {
  console.warn('missing art:', name);
  if (window.__errors) window.__errors.push('missing art: ' + name);
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="60" r="36" fill="#ffd36e" stroke="#5a3d2b" stroke-width="4"/><text x="50" y="72" font-size="34" text-anchor="middle" fill="#5a3d2b">?</text></svg>`;
}
