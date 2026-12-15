export const params = new URLSearchParams(location.search);
/** ?test=1 runs the automated playthrough: no audio, instant waits, puzzles auto-solved. */
export const TEST = params.has('test');

export const sleep = ms => new Promise(r => setTimeout(r, TEST ? Math.min(ms, 5) : ms));

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

export function $(sel) { return document.querySelector(sel); }

export function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
