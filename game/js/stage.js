// The stage: background scene, sprites (actors & props), caption bar, and visual effects.
// Coordinates are percentages of the 16:9 stage: x = horizontal center, y = where the sprite's
// feet/base sit (0 = top, 100 = bottom), size = sprite height as % of stage height.
import { artSvg, sceneSvg, characters } from './art/index.js';
import { $, el, escapeHtml, sleep, TEST } from './util.js';

const sprites = new Map();
let autoId = 0;
let currentScene = null;

export function setScene(name, opts = {}) {
  const bg = $('#bg');
  const key = name + '|' + (opts.time || 'day');
  if (key !== currentScene) {
    bg.innerHTML = sceneSvg(name, opts);
    currentScene = key;
  }
}

export function clearSprites() {
  for (const s of sprites.values()) s.el.remove();
  sprites.clear();
}

export function resetStage() {
  clearSprites();
  hideCaption();
  hideTray();
  $('#overlay').innerHTML = '';
  $('#overlay').className = 'layer';
  $('#fx').innerHTML = '';
}

export function spriteHtml(spec) {
  return artSvg(spec.art, { color: spec.color, emote: spec.emote, flip: spec.flip, silhouette: spec.silhouette, face: spec.face });
}

/** Add a sprite. layer: 'actors' | 'props'. Returns the sprite record. */
export function addSprite(spec, layer = 'actors', { pop = false } = {}) {
  const id = spec.id || spec.art || ('s' + (++autoId));
  if (sprites.has(id)) removeSprite(id, false);
  const s = { id, spec: { x: 50, y: 85, size: 30, ...spec, id }, layer };
  const e = el('div', 'sprite idle' + (spec.shadow === false || layer === 'props' ? '' : ' shadow'));
  e.dataset.id = id;
  const inner = el('div', 'inner', spriteHtml(s.spec));
  e.appendChild(inner);
  s.el = e;
  place(s);
  if (spec.rotate) inner.style.rotate = spec.rotate + 'deg';
  if (spec.z != null) e.style.zIndex = spec.z;
  $('#' + layer).appendChild(e);
  sprites.set(id, s);
  if (pop) animate(id, 'pop', 500);
  return s;
}

function place(s) {
  const { x, y, size } = s.spec;
  s.el.style.left = x + '%';
  s.el.style.bottom = (100 - y) + '%';
  s.el.style.height = size + '%';
  // keep things that are lower on screen in front
  if (s.spec.z == null) s.el.style.zIndex = Math.round(y * 10);
}

export function getSprite(id) { return sprites.get(id); }
export function allSprites() { return [...sprites.values()]; }

export async function removeSprite(id, poof = true) {
  const s = sprites.get(id);
  if (!s) return;
  sprites.delete(id);
  if (poof && !TEST) {
    s.el.classList.add('poof');
    await sleep(350);
  }
  s.el.remove();
}

export async function moveSprite(id, { x, y, flip, size }, walk = true) {
  const s = sprites.get(id);
  if (!s) return;
  if (flip != null && flip !== s.spec.flip) { s.spec.flip = flip; rerender(s); }
  else if (x != null && x !== s.spec.x && flip == null) {
    // face the direction of travel (art faces right by default... keep as-is unless asked)
  }
  if (x != null) s.spec.x = x;
  if (y != null) s.spec.y = y;
  if (size != null) s.spec.size = size;
  if (walk) s.el.classList.add('walking');
  place(s);
  await sleep(950);
  s.el.classList.remove('walking');
}

export function setEmote(id, emote) {
  const s = sprites.get(id);
  if (!s || !emote || s.spec.emote === emote) return;
  s.spec.emote = emote;
  rerender(s);
}

function rerender(s) {
  s.el.querySelector('.inner').innerHTML = spriteHtml(s.spec);
}

export async function animate(id, cls, ms = 1000) {
  const s = sprites.get(id);
  if (!s) return;
  s.el.classList.remove(cls);
  void s.el.offsetWidth;
  s.el.classList.add(cls);
  await sleep(ms);
  s.el.classList.remove(cls);
}

export function setTalking(id, on) {
  for (const s of sprites.values()) s.el.classList.remove('talking');
  const s = sprites.get(id);
  if (s && on) s.el.classList.add('talking');
}

// ---------------- caption ----------------
/** Which art should represent a speaker in the caption bubble? */
export function speakerArt(who) {
  if (!who || who === 'narrator') return null;
  const s = sprites.get(who);
  if (s && characters[s.spec.art]) return s.spec;
  if (characters[who]) return { art: who };
  return null;
}

export function showCaption(who, text) {
  const cap = $('#caption');
  const face = $('#capFace');
  const sa = speakerArt(who);
  if (sa) {
    face.className = '';
    face.innerHTML = artSvg(sa.art, { color: sa.color, emote: sa.emote });
  } else {
    face.className = 'none';
    face.innerHTML = '';
  }
  $('#capText').innerHTML = escapeHtml(text);
  const wasHidden = cap.classList.contains('hidden');
  cap.classList.remove('hidden');
  if (!wasHidden) { cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = ''; }
}
export function hideCaption() {
  $('#caption').classList.add('hidden');
  $('#nextHint').classList.add('hidden');
}
export function showNextHint(on) {
  $('#nextHint').classList.toggle('hidden', !on);
  $('#nextHint').textContent = 'A';
}

// ---------------- tray (top-of-screen progress / prompt) ----------------
export function showTray(html) {
  const t = $('#tray');
  t.innerHTML = html;
  t.classList.remove('hidden');
  return t;
}
export function hideTray() { $('#tray').classList.add('hidden'); $('#tray').innerHTML = ''; }

// ---------------- effects ----------------
const CONFETTI = ['#ff6b8b', '#ffd23f', '#4dd4ac', '#58a6ff', '#b388ff', '#ff9f43'];
export function confetti(n = 80) {
  if (TEST) return;
  const fx = $('#fx');
  for (let i = 0; i < n; i++) {
    const c = el('div', 'confetti');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = CONFETTI[i % CONFETTI.length];
    c.style.animationDuration = (1.8 + Math.random() * 1.8) + 's';
    c.style.animationDelay = (Math.random() * 0.6) + 's';
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    fx.appendChild(c);
    setTimeout(() => c.remove(), 4500);
  }
}

const STAR = '<svg viewBox="0 0 40 40"><path d="M20 2l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" fill="#ffe14d" stroke="#fff" stroke-width="2"/></svg>';
export function sparkle(xPct, yPct, n = 6) {
  if (TEST) return;
  const fx = $('#fx');
  for (let i = 0; i < n; i++) {
    const s = el('div', 'sparkle', STAR);
    const a = (i / n) * Math.PI * 2;
    s.style.left = `calc(${xPct}% + ${Math.cos(a) * 4}cqw)`;
    s.style.top = `calc(${yPct}% + ${Math.sin(a) * 4}cqw)`;
    s.style.animationDelay = (i * 0.04) + 's';
    fx.appendChild(s);
    setTimeout(() => s.remove(), 1200);
  }
}

/** Center of an element as stage percentages (for sparkles). */
export function stagePct(elem) {
  const st = $('#stage').getBoundingClientRect();
  const r = elem.getBoundingClientRect();
  return { x: ((r.left + r.width / 2) - st.left) / st.width * 100, y: ((r.top + r.height / 2) - st.top) / st.height * 100 };
}
