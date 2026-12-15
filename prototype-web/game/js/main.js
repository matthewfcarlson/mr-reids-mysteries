// Boot, title screen, mystery picker, sticker book, pause menu, rewards, and the test runner.
import * as input from './input.js';
import * as audio from './audio.js';
import { artSvg, sceneSvg } from './art/index.js';
import { playChapter, abortRun, isRunning } from './player.js';
import { loadLines, line } from './lines.js';
import { save, settings, epState, markChapter, addSticker, persist } from './save.js';
import { el, $, sleep, escapeHtml, TEST, params } from './util.js';

const CONTENT = '../content/';
let catalog = { episodes: [] };
const episodeCache = new Map();

input.setSfxHook(n => audio.sfx(n));
input.setGlobal('replay', () => audio.replay());
input.setGlobal('pause', () => { if (isRunning()) showPause(); });
audio.setVolumes({ music: settings.music });

// ---------------- boot ----------------
boot().catch(err => fatal(err));

async function boot() {
  $('#screen').innerHTML = '<div class="scr title"><div class="loading">Loading…</div></div>';
  await Promise.all([loadCatalog(), loadLines(), audio.loadManifest(CONTENT + 'shared/audio/')]);
  // episode manifests carry the spoken titles used in the menu
  await Promise.all(catalog.episodes.map(e => audio.loadManifest(CONTENT + e.path + 'audio/', { front: true })));
  if (TEST) return runTests();
  // debug: ?screen=menu|book|reward jumps straight to a screen (used for screenshots)
  const scr = params.get('screen');
  if (scr === 'menu') return showMenu(false);
  if (scr === 'book') return openBook();
  if (scr === 'reward' && catalog.episodes[0]) return showReward(await loadEpisode(catalog.episodes[0]));
  if (scr === 'chapters' && catalog.episodes[0]) { await showMenu(false); return openEpisode(catalog.episodes[0]); }
  showTitle();
}

async function loadCatalog() {
  const r = await fetch(CONTENT + 'catalog.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Could not load content/catalog.json (' + r.status + ')');
  catalog = await r.json();
  catalog.episodes.sort((a, b) => (b.week || '').localeCompare(a.week || '') || b.id.localeCompare(a.id));
}

async function loadEpisode(meta) {
  if (episodeCache.has(meta.id)) return episodeCache.get(meta.id);
  const r = await fetch(CONTENT + meta.path + 'episode.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Could not load episode ' + meta.id);
  const ep = await r.json();
  ep._meta = meta;
  episodeCache.set(meta.id, ep);
  return ep;
}

function fatal(err) {
  console.error(err);
  $('#screen').innerHTML = `<div class="scr title"><div class="errorBox">Oops! Something went wrong.\n\n${escapeHtml(err && err.stack || err)}</div></div>`;
  if (TEST) document.title = 'TEST FAIL: ' + (err && err.message || err);
}

function screen(cls, html) {
  const s = $('#screen');
  s.innerHTML = '';
  const d = el('div', 'scr ' + cls, html);
  s.appendChild(d);
  return d;
}

// ---------------- title ----------------
function showTitle() {
  const d = screen('title', `${sceneSvg('park').replace('<svg ', '<svg class="bgScene" ')}
    <div class="titleLogo"><span class="small">Mr. Reid's</span>Mysteries</div>
    <div class="titleChars"><div class="c">${artSvg('reid')}</div><div class="c pip">${artSvg('pip')}</div></div>
    <div class="pressStart">Press <b>A</b> to play!</div>`);
  const btn = d.querySelector('.pressStart');
  const ctx = input.push({
    targets: [btn],
    onAny: () => {
      input.pop(ctx);
      audio.unlock();
      audio.sfx('cheer');
      audio.music('happy');
      showMenu(true);
      return true;
    },
  });
}

// ---------------- menu ----------------
let menuCtx = null;
/** Re-read the catalog (the updater may have swapped in new content while we played). */
async function refreshCatalog() {
  try {
    const known = new Set(catalog.episodes.map(e => e.id));
    await loadCatalog();
    episodeCache.clear();
    await Promise.all(catalog.episodes.filter(e => !known.has(e.id))
      .map(e => audio.loadManifest(CONTENT + e.path + 'audio/', { front: true })));
  } catch (e) { console.warn('catalog refresh failed', e); }
}

async function showMenu(greet = false) {
  if (!greet) await refreshCatalog();
  audio.music('happy');
  const d = screen('menu', `
    <div class="menuHead">
      <h1>Pick a mystery!</h1>
      <button class="pill stickers">${artSvg('star', { color: '#ffd23f' })} Stickers</button>
      <button class="pill bye">${artSvg('moon')} Bye-bye</button>
    </div>
    <div class="epRow"></div>`);
  const row = d.querySelector('.epRow');
  const cards = catalog.episodes.map(meta => {
    const st = epState(meta.id);
    const c = el('div', 'epCard');
    const cover = meta.cover || {};
    const who = (cover.characters || ['reid', 'pip']).slice(0, 2);
    const chips = (meta.chapters || []).map(ch => `<span>${artSvg('star', { color: st.chapters.includes(ch.id) ? '#ffd23f' : '#e5ddd3' })}</span>`).join('');
    c.innerHTML = `
      <div class="art">${sceneSvg(cover.scene || 'park', { time: cover.time })}
        <div class="who" style="left:6%">${artSvg(who[0] || 'reid')}</div>
        <div class="who" style="right:6%">${artSvg(who[1] || 'pip', { flip: true })}</div>
        ${cover.item ? `<div class="who" style="left:29%;width:42%;bottom:28%">${artSvg(cover.item, { color: cover.itemColor })}</div>` : ''}
      </div>
      <div class="meta"><div class="t">${escapeHtml(meta.title)}</div><div class="stars">${chips}</div></div>
      ${st.done ? '<div class="badge done">Solved!</div>' : (!st.started ? '<div class="badge">NEW!</div>' : '')}`;
    c._meta = meta;
    row.appendChild(c);
    return c;
  });
  if (!cards.length) row.innerHTML = '<div class="loading">No mysteries yet! Check back soon.</div>';
  const stickersBtn = d.querySelector('.stickers');
  const byeBtn = d.querySelector('.bye');
  const targets = [...cards, stickersBtn, byeBtn];
  // focus the newest unsolved mystery
  const firstUnsolved = cards.find(c => !epState(c._meta.id).done) || cards[0];
  let lastSpoken = null;
  menuCtx = input.push({
    targets, wrap: false, scrollIntoView: true,
    focus: Math.max(0, targets.indexOf(firstUnsolved)),
    onActivate: (t) => {
      if (t === stickersBtn) return openBook();
      if (t === byeBtn) return quit();
      if (t._meta) return openEpisode(t._meta);
    },
    onBack: () => {},
  });
  // read the focused card title aloud when focus changes
  const iv = setInterval(() => {
    if (input.top() !== menuCtx) return;
    const t = targets[menuCtx.focus];
    if (t && t !== lastSpoken) {
      lastSpoken = t;
      if (t._meta && !greet) audio.speak('narrator', t._meta.title);
      greet = false;
    }
  }, 250);
  menuCtx.cleanup = () => clearInterval(iv);
  if (greet) audio.speak('narrator', line('pickMystery'));
}

function leaveMenu() {
  if (menuCtx) { menuCtx.cleanup && menuCtx.cleanup(); input.pop(menuCtx); menuCtx = null; }
}

// ---------------- chapter picker ----------------
async function openEpisode(meta) {
  let ep;
  try { ep = await loadEpisode(meta); } catch (e) { return fatal(e); }
  const st = epState(meta.id);
  if (ep.chapters.length === 1) return startFrom(ep, 0);
  const wrap = el('div', 'chapterPick');
  const panel = el('div', 'panel', `<h2>${escapeHtml(ep.title)}</h2>`);
  const btns = ep.chapters.map((ch, i) => {
    const b = el('button', 'pill', `<span>${escapeHtml(ch.label || ('Mystery ' + (i + 1)))}: ${escapeHtml(ch.title)}</span><span class="tick">${st.chapters.includes(ch.id) ? '✔' : ''}</span>`);
    b._i = i;
    panel.appendChild(b);
    return b;
  });
  wrap.appendChild(panel);
  $('#screen .scr').appendChild(wrap);
  const next = ep.chapters.findIndex(ch => !st.chapters.includes(ch.id));
  const ctx = input.push({
    targets: btns, focus: next < 0 ? 0 : next,
    onActivate: (b) => { input.pop(ctx); wrap.remove(); startFrom(ep, b._i); },
    onBack: () => { input.pop(ctx); wrap.remove(); },
  });
  audio.speak('narrator', ep.title);
}

/** Play chapters from `idx` onward until the episode is done or the player quits. */
async function startFrom(ep, idx) {
  leaveMenu();
  $('#screen').innerHTML = '';
  audio.unlock();
  const meta = ep._meta;
  for (let i = idx; i < ep.chapters.length; i++) {
    const result = await playChapter(ep, i);
    if (result !== 'done') { if (result === 'error') showOops(); else showMenu(); return; }
    markChapter(meta.id, ep.chapters[i].id, ep.chapters.length);
    if (i < ep.chapters.length - 1 && !TEST) {
      const keepGoing = await askContinue(ep.chapters[i + 1]);
      if (!keepGoing) { showMenu(); return; }
    }
  }
  await showReward(ep);
  showMenu();
}

function askContinue(nextCh) {
  return new Promise(resolve => {
    const d = screen('pause', `<div class="panel" style="align-items:center">
      <div style="width:26cqh;height:26cqh">${artSvg('reid', { emote: 'happy' })}</div>
      <div style="font-size:3.4cqw;font-weight:700;text-align:center">Mystery solved!<br>Ready for the next one?</div>
      <button class="pill yes">${artSvg('magnifier')} Yes, next mystery!</button>
      <button class="pill no">${artSvg('moon')} Stop for now</button></div>`);
    audio.sfx('chime');
    audio.speak('narrator', line('nextMystery'));
    const yes = d.querySelector('.yes'), no = d.querySelector('.no');
    const ctx = input.push({
      targets: [yes, no],
      onActivate: t => { input.pop(ctx); $('#screen').innerHTML = ''; resolve(t === yes); },
      onBack: () => { input.pop(ctx); $('#screen').innerHTML = ''; resolve(false); },
    });
  });
}

function showOops() {
  const d = screen('pause', `<div class="panel" style="align-items:center">
    <div style="width:24cqh;height:24cqh">${artSvg('pip', { emote: 'sad' })}</div>
    <div style="font-size:3cqw;font-weight:700;text-align:center">Oops! This mystery got mixed up.</div>
    <button class="pill">Back</button></div>`);
  const ctx = input.push({ targets: [d.querySelector('.pill')], onActivate: () => { input.pop(ctx); showMenu(); } });
}

// ---------------- reward ----------------
async function showReward(ep) {
  const stk = ep.sticker || { art: 'star', color: '#ffd23f', name: ep.title };
  addSticker({ id: ep.id, art: stk.art, color: stk.color, name: stk.name || ep.title });
  const d = screen('reward', `
    <div class="msg">You earned a sticker!</div>
    <div class="bigSticker">${artSvg(stk.art, { color: stk.color, face: stk.face })}</div>
    <div class="name">${escapeHtml(stk.name || ep.title)}</div>
    <div class="pressStart">Yay! Press <b>A</b></div>`);
  audio.music('party');
  audio.sfx('cheer');
  confettiOn(d);
  await audio.speak('narrator', line('sticker'));
  if (stk.name) await audio.speak('narrator', stk.name);
  if (TEST) return;
  await new Promise(resolve => {
    const ctx = input.push({ targets: [d.querySelector('.pressStart')], onAny: () => { input.pop(ctx); resolve(); return true; } });
    input.block(1200);
  });
}

function confettiOn(container) {
  if (TEST) return;
  const colors = ['#ff6b8b', '#ffd23f', '#4dd4ac', '#58a6ff', '#b388ff', '#ff9f43'];
  for (let i = 0; i < 120; i++) {
    const c = el('div', 'confetti');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = (2 + Math.random() * 2.5) + 's';
    c.style.animationDelay = (Math.random() * 1.5) + 's';
    container.appendChild(c);
  }
}

// ---------------- sticker book ----------------
function openBook() {
  leaveMenu();
  const d = screen('book', `
    <div class="menuHead"><h1>My Stickers</h1><button class="pill back">Back</button></div>
    <div class="page"></div>`);
  const page = d.querySelector('.page');
  const have = new Map(save.stickers.map(s => [s.id, s]));
  const slots = [];
  // one slot per known episode, plus any stickers from episodes no longer in the catalog
  const ids = [...new Set([...catalog.episodes.map(e => e.id).reverse(), ...have.keys()])];
  for (const id of ids) {
    const s = have.get(id);
    const meta = catalog.episodes.find(e => e.id === id);
    const cell = el('div', 'sticker' + (s ? ' have' : ''), s ? artSvg(s.art, { color: s.color }) : '');
    cell._name = s ? s.name : (meta ? meta.title : '');
    cell._have = !!s;
    page.appendChild(cell);
    slots.push(cell);
  }
  const back = d.querySelector('.back');
  audio.speak('narrator', line(save.stickers.length ? 'stickerBook' : 'stickerBookEmpty'));
  const ctx = input.push({
    targets: [...slots, back], wrap: true,
    onActivate: t => {
      if (t === back) { input.pop(ctx); return showMenu(); }
      if (t._have) { audio.sfx('sparkle'); audio.speak('narrator', t._name); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = 'spin .8s'; }
      else audio.sfx('boing');
    },
    onBack: () => { input.pop(ctx); showMenu(); },
  });
}

// ---------------- pause ----------------
let pauseCtx = null;
function showPause() {
  if (pauseCtx) return;
  audio.stopVoice();
  const holder = $('#screen');
  const d = el('div', 'scr pause', `<div class="panel">
    <div style="font-size:3.6cqw;font-weight:700;text-align:center">Paused</div>
    <button class="pill go">${artSvg('magnifier')} Keep playing</button>
    <button class="pill auto">${settings.autoAdvance ? 'Talking: automatic' : 'Talking: press A for next'}</button>
    <button class="pill home">${artSvg('door')} Back to mysteries</button></div>`);
  holder.appendChild(d);
  const go = d.querySelector('.go'), auto = d.querySelector('.auto'), home = d.querySelector('.home');
  const close = () => { input.pop(pauseCtx); pauseCtx = null; d.remove(); };
  pauseCtx = input.push({
    targets: [go, auto, home],
    onActivate: t => {
      if (t === go) { close(); audio.replay(); }
      if (t === auto) { settings.autoAdvance = !settings.autoAdvance; persist(); auto.textContent = settings.autoAdvance ? 'Talking: automatic' : 'Talking: press A for next'; }
      if (t === home) { close(); abortRun(); }
    },
    onBack: () => { close(); audio.replay(); },
    onPause: () => { close(); audio.replay(); },
  });
}

// ---------------- quit ----------------
async function quit() {
  audio.speak('narrator', line('bye'));
  screen('title', `<div class="titleLogo"><span class="small">See you soon,</span>Detectives!</div>
    <div class="titleChars"><div class="c">${artSvg('reid', { emote: 'happy' })}</div><div class="c pip">${artSvg('pip')}</div></div>`);
  leaveMenu();
  await sleep(2600);
  try { await fetch('/api/quit', { method: 'POST' }); } catch (e) { /* not running under the launcher */ }
  window.close();
  setTimeout(() => showMenu(), 1500);
}

// ---------------- automated test runner (?test=1[&ep=id]) ----------------
async function runTests() {
  $('#screen').innerHTML = '';
  const only = params.get('ep');
  const metas = catalog.episodes.filter(e => !only || e.id === only);
  const results = [];
  for (const meta of metas) {
    window.__errors = [];
    const t0 = performance.now();
    let ep;
    try { ep = await loadEpisode(meta); } catch (e) { results.push({ id: meta.id, ok: false, err: String(e) }); continue; }
    let ok = true, err = '';
    for (let i = 0; i < ep.chapters.length; i++) {
      const r = await playChapter(ep, i);
      if (r !== 'done') { ok = false; err = `chapter ${ep.chapters[i].id} ended with ${r} at ${window.__step}`; break; }
    }
    if (window.__errors.length) { ok = false; err += ' ' + window.__errors.join(' | '); }
    results.push({ id: meta.id, ok, err, ms: Math.round(performance.now() - t0) });
  }
  const pass = results.length > 0 && results.every(r => r.ok);
  const pre = el('pre', '', JSON.stringify(results, null, 1));
  pre.id = 'testResult';
  pre.style.cssText = 'position:absolute;inset:0;background:#fff;z-index:99;margin:0;font-size:14px;overflow:auto';
  document.body.appendChild(pre);
  document.title = (pass ? 'TEST PASS' : 'TEST FAIL') + ' ' + results.map(r => `${r.id}:${r.ok ? 'ok' : r.err}`).join('; ');
}
