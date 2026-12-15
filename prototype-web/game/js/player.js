// Runs an episode chapter: a list of declarative steps from episode.json.
// See AUTHORING.md for the step reference.
import * as input from './input.js';
import * as audio from './audio.js';
import * as stage from './stage.js';
import { artSvg } from './art/index.js';
import { line, numberWord } from './lines.js';
import { el, sleep, shuffle, escapeHtml, TEST, params, $ } from './util.js';
import { settings } from './save.js';

const HINT_IDLE_MS = 13000;

class Aborted extends Error {}

/** Currently running chapter (so the pause menu can abort it). */
let run = null;

export function abortRun() {
  if (run) { run.aborted = true; run.abortResolve(); }
}
export function isRunning() { return !!run; }

/** Await `p` but bail out if the run is aborted (back to menu). */
function guard(p) {
  return Promise.race([p, run.abortPromise.then(() => { throw new Aborted(); })]);
}

export async function playChapter(ep, chIndex) {
  const ch = ep.chapters[chIndex];
  let abortResolve;
  const abortPromise = new Promise(r => { abortResolve = r; });
  run = { ep, ch, aborted: false, abortResolve, abortPromise, contexts: [] };
  $('#pauseBtn').classList.remove('hidden');
  $('#replayBtn').classList.remove('hidden');
  stage.resetStage();
  try {
    await guard(chapterIntro(ep, ch, chIndex));
    for (let i = 0; i < ch.steps.length; i++) {
      if (run.aborted) throw new Aborted();
      run.stepIndex = i;
      const st = ch.steps[i];
      window.__step = `${ch.id}:${i}:${st.type}`;
      if (params.get('stopAt') === `${ch.id}:${i}`) {
        // screenshot mode: stop auto-solving and freeze on this step
        window.__noDrive = true;
        setTimeout(() => { document.title = 'SHOT READY'; }, 1500);
      }
      await guard(runStep(st));
      if (window.__noDrive) await guard(new Promise(() => {})); // screenshot mode: hold here
    }
    return 'done';
  } catch (e) {
    if (e instanceof Aborted) return 'quit';
    console.error('step failed', e);
    window.__errors = (window.__errors || []).concat(String(e && e.stack || e));
    return 'error';
  } finally {
    for (const c of run.contexts) input.pop(c);
    audio.stopVoice();
    stage.resetStage();
    $('#pauseBtn').classList.add('hidden');
    $('#replayBtn').classList.add('hidden');
    run = null;
  }
}

// ---------- helpers ----------
function pushCtx(ctx) { const c = input.push(ctx); run.contexts.push(c); return c; }
function popCtx(c) { input.pop(c); run.contexts = run.contexts.filter(x => x !== c); }

/** Speak a line with caption + talking animation. Resolves when done or skipped (press A). */
async function say(who = 'narrator', text, { emote, anim, minMs = 700, wait = true } = {}) {
  if (!text) return;
  if (emote) stage.setEmote(who, emote);
  asyncSeq++;
  stage.showCaption(who, text);
  stage.setTalking(who, true);
  if (anim) stage.animate(who, anim, 1000);
  const t0 = performance.now();
  let skip;
  const skipped = new Promise(r => { skip = r; });
  const ctx = pushCtx({ targets: [], onAny: () => { if (performance.now() - t0 > minMs) skip(); return true; } });
  try {
    await guard(Promise.race([audio.speak(who, text), skipped]));
    audio.stopVoice();
    stage.setTalking(who, false);
    if (wait) {
      if (settings.autoAdvance || TEST) {
        await guard(Promise.race([sleep(500), skipped]));
      } else {
        stage.showNextHint(true);
        let go; const p = new Promise(r => { go = r; });
        ctx.onAny = () => { go(); return true; };
        await guard(p);
        stage.showNextHint(false);
      }
    }
  } finally {
    popCtx(ctx);
    stage.setTalking(who, false);
  }
}

/** Speak without blocking interaction (puzzle prompts, reactions). The caption tucks away
 *  afterwards so it doesn't cover puzzle items near the bottom of the screen. */
let asyncSeq = 0;
function sayAsync(who = 'narrator', text) {
  if (!text) return Promise.resolve();
  const my = ++asyncSeq;
  stage.showCaption(who, text);
  stage.setTalking(who, true);
  return audio.speak(who, text).then(async () => {
    stage.setTalking(who, false);
    await sleep(700);
    if (my === asyncSeq && run && !TEST) stage.hideCaption();
  });
}

function idleHinter(fn) {
  let fired = 0;
  const iv = setInterval(() => {
    if (input.idleMs() > HINT_IDLE_MS * (fired ? 1.5 : 1)) { fired++; input.touchActivity(); fn(fired); }
  }, 1000);
  return () => clearInterval(iv);
}

/** Test mode: is the element really what a finger at its centre would hit? */
function assertTappable(e, what) {
  if (!TEST || !e) return;
  const r = e.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  if (!hit || !(hit === e || e.contains(hit))) {
    const desc = hit ? (hit.closest('[id]')?.id || hit.className || hit.tagName) : 'nothing';
    window.__errors = (window.__errors || []).concat(`${window.__step}: ${what} is covered by ${desc} (not tappable)`);
  }
}

/** In ?test=1 mode the puzzle drives itself. */
function testDrive(fn) {
  if (TEST && !window.__noDrive) setTimeout(() => fn().catch(e => { window.__errors = (window.__errors || []).concat(String(e)); }), 20);
}

async function chapterIntro(ep, ch, idx) {
  if (ch.intro === false) return;
  const ov = $('#overlay');
  ov.className = 'layer dim';
  const card = el('div', 'reveal');
  card.style.width = '70cqw'; card.style.height = 'auto'; card.style.top = '42%';
  card.innerHTML = `<div style="background:#fffdf7;border:.6cqw solid #4a3428;border-radius:4cqw;padding:4cqh 3cqw;text-align:center;box-shadow:0 1cqw 0 #4a342866;animation:popIn .6s cubic-bezier(.3,1.6,.5,1) both">
    <div style="width:22cqh;height:22cqh;margin:0 auto">${artSvg(ch.icon || 'magnifier', { color: ch.iconColor })}</div>
    <div style="font-size:2.2cqw;font-weight:700;color:#e8590c">${escapeHtml(ch.label || ('Mystery ' + (idx + 1)))}</div>
    <div style="font-size:4.4cqw;font-weight:700;line-height:1.1">${escapeHtml(ch.title)}</div></div>`;
  ov.appendChild(card);
  audio.sfx('mystery');
  if (ch.music) audio.music(ch.music);
  await sleep(500);
  await say('narrator', ch.title, { minMs: 300 });
  await sleep(300);
  ov.innerHTML = ''; ov.className = 'layer';
}

// ---------- step dispatcher ----------
async function runStep(st) {
  const fn = STEPS[st.type];
  if (!fn) { console.warn('unknown step type', st.type); return; }
  if (st.music) audio.music(st.music);
  if (st.sfx && st.type !== 'sfx') audio.sfx(st.sfx);
  await fn(st);
}

const STEPS = {
  async scene(st) {
    stage.resetStage();
    stage.setScene(st.scene, { time: st.time });
    for (const p of st.props || []) stage.addSprite(p, 'props');
    for (const a of st.actors || []) stage.addSprite(a, 'actors');
    if (!st.sfx) audio.sfx('whoosh');
    await sleep(st.wait ?? 400);
  },

  async say(st) {
    await say(st.who || 'narrator', st.text, { emote: st.emote, anim: st.anim });
  },

  async add(st) {
    const spec = st.actor || st.prop || st;
    const layer = st.prop ? 'props' : 'actors';
    stage.addSprite(spec, layer, { pop: true });
    audio.sfx('pop');
    await sleep(st.wait ?? 450);
  },

  async remove(st) {
    audio.sfx('pop');
    await stage.removeSprite(st.id || st.who);
  },

  async move(st) {
    const id = st.id || st.who;
    const p = stage.moveSprite(id, st, st.walk !== false);
    if (st.wait === false) return;
    await p;
  },

  async emote(st) {
    stage.setEmote(st.who || st.id, st.emote);
    await sleep(st.wait ?? 200);
  },

  async anim(st) {
    const id = st.who || st.id;
    const p = stage.animate(id, st.anim || 'hop', st.ms || 1000);
    if (st.wait === false) return;
    await p;
  },

  async sfx(st) { audio.sfx(st.name); await sleep(st.wait ?? 300); },
  async music(st) { audio.music(st.mood); },
  async wait(st) { await sleep(st.ms || 800); },

  async celebrate(st) {
    stage.confetti(st.confetti ?? 90);
    audio.sfx('cheer');
    for (const a of stage.allSprites()) if (a.layer === 'actors') stage.animate(a.id, 'hop', 1000);
    if (st.text) await say(st.who || 'narrator', st.text, { emote: 'happy' });
    else await sleep(1600);
  },

  async reveal(st) {
    const ov = $('#overlay');
    ov.className = 'layer dim';
    const r = el('div', 'reveal', `<div class="burst"></div><div class="itemWrap">${artSvg(st.art, { color: st.color, emote: st.emote, face: st.face })}</div>`);
    ov.appendChild(r);
    audio.sfx(st.sfx || 'ding');
    stage.sparkle(50, 44, 8);
    await sleep(600);
    if (st.text) await say(st.who || 'narrator', st.text);
    else await sleep(1500);
    ov.innerHTML = ''; ov.className = 'layer';
  },

  // ---------- puzzles ----------

  /** Pick the right card. options: [{art,color,label,correct,says}] */
  async choose(st) {
    const ov = $('#overlay');
    ov.className = 'layer dim';
    if (st.show && st.show.length) {
      const row = el('div', 'showRow');
      for (const it of st.show) {
        if (it === '?' || it.art === '?') row.appendChild(el('div', 'qmark', '?'));
        else row.appendChild(el('div', 'item', artSvg(it.art, { color: it.color, emote: it.emote, silhouette: it.silhouette ?? st.silhouette, face: it.face })));
      }
      ov.appendChild(row);
    }
    const wrap = el('div', 'choices' + (st.show && st.show.length ? ' withShow' : ''));
    const opts = st.shuffle === false ? st.options : shuffle(st.options);
    const cards = opts.map(o => {
      const c = el('div', 'card' + (opts.length > 3 ? ' many' : ''), artSvg(o.art, { color: o.color, emote: o.emote, face: o.face, silhouette: o.silhouette }) + (o.label ? `<div class="label">${escapeHtml(o.label)}</div>` : ''));
      c._opt = o;
      wrap.appendChild(c);
      return c;
    });
    ov.appendChild(wrap);
    const who = st.who || 'narrator';
    sayAsync(who, st.prompt);

    let tries = 0, busy = false, finish;
    const done = new Promise(r => { finish = r; });
    const correctCards = () => cards.filter(c => c._opt.correct);
    const pickCard = async (c) => {
      if (busy || c.classList.contains('nope')) return;
      busy = true;
      if (c._opt.correct) {
        stopHint();
        c.classList.add('yes');
        audio.sfx('chime');
        const p = stage.stagePct(c); stage.sparkle(p.x, p.y, 8);
        cards.forEach(x => x.classList.remove('hint'));
        await say(who, st.success || line('great'), { emote: 'happy' });
        finish();
      } else {
        tries++;
        c.classList.add('nope');
        audio.sfx('boing');
        await say(who, c._opt.says || line('tryAgain'), { minMs: 300 });
        if (tries >= 2) correctCards().forEach(x => x.classList.add('hint'));
        // if every wrong option is used up, the remaining one is right
        const remaining = cards.filter(x => !x.classList.contains('nope'));
        input.setTargets(ctx, remaining);
        busy = false;
      }
    };
    const ctx = pushCtx({ targets: cards, wrap: true, onActivate: pickCard });
    const stopHint = idleHinter(() => {
      correctCards().forEach(x => x.classList.add('hint'));
      sayAsync(who, st.hint || line('hint'));
    });
    testDrive(async () => {
      cards.forEach(c => assertTappable(c, 'choice card'));
      const wrong = cards.find(c => !c._opt.correct);
      if (wrong) { await pickCard(wrong); }
      await pickCard(correctCards()[0]);
    });
    try { await done; } finally { stopHint(); popCtx(ctx); ov.innerHTML = ''; ov.className = 'layer'; }
  },

  /** Find the hidden things in the scene. targets/decoys: [{art,x,y,size,color,rotate,says}] */
  async find(st) {
    const who = st.who || 'narrator';
    const targets = st.targets.map((t, i) => {
      const s = stage.addSprite({ size: 12, ...t, id: `find_t${i}` }, 'props', { pop: true });
      s.el.classList.add('hot'); s.el.classList.remove('idle'); s._target = true; s._spec = t;
      return s;
    });
    const decoys = (st.decoys || []).map((t, i) => {
      const s = stage.addSprite({ size: 12, ...t, id: `find_d${i}` }, 'props', { pop: true });
      s.el.classList.add('hot'); s.el.classList.remove('idle'); s._spec = t;
      return s;
    });
    const all = [...targets, ...decoys];
    const trayIcon = st.trayArt || st.targets[0];
    const slots = targets.map(t => `<div class="slot empty">${artSvg(t.spec.art, { color: t.spec.color })}</div>`).join('');
    const tray = stage.showTray(slots);
    const slotEls = [...tray.querySelectorAll('.slot')];
    void trayIcon;
    audio.sfx('sparkle');
    sayAsync(who, st.prompt);

    let found = 0, finish, busy = false;
    const done = new Promise(r => { finish = r; });
    const byEl = new Map(all.map(s => [s.el, s]));
    const pickEl = async (e) => {
      const s = byEl.get(e);
      if (!s || busy || s.el.classList.contains('found')) return;
      if (s._target) {
        s.el.classList.add('found');
        const p = stage.stagePct(s.el); stage.sparkle(p.x, p.y);
        audio.sfx('sparkle');
        const slot = slotEls[found++];
        slot.classList.remove('empty'); slot.classList.add('filled');
        const remaining = all.filter(x => !x.el.classList.contains('found'));
        input.setTargets(ctx, remaining.map(x => x.el));
        if (st.keep) setTimeout(() => s.el.classList.remove('found'), 900);
        if (found >= targets.length) {
          busy = true; stopHint();
          await sleep(600);
          await say(who, st.success || line('great'), { emote: 'happy' });
          finish();
        } else {
          sayAsync(who, s._spec.says || (targets.length - found === 1 ? line('oneMore') : line('found')));
        }
      } else {
        stage.animate(s.id, 'wiggle', 1000);
        audio.sfx('boing');
        sayAsync(who, s._spec.says || line('notThat'));
      }
    };
    const ctx = pushCtx({ targets: all.map(s => s.el), wrap: true, onActivate: pickEl });
    const stopHint = idleHinter(() => {
      const left = targets.filter(t => !t.el.classList.contains('found'));
      if (left[0]) { stage.animate(left[0].id, 'wiggle', 2500); input.setTargets(ctx, ctx.targets, left[0].el); }
      sayAsync(who, st.hint || line('hintFind'));
    });
    testDrive(async () => {
      await sleep(600); // let pop-in finish
      all.forEach((x, i) => assertTappable(x.el, `find item ${x.spec.art}`));
      if (decoys[0]) await pickEl(decoys[0].el);
      for (const t of targets) { await pickEl(t.el); await sleep(30); }
    });
    try { await done; } finally {
      stopHint(); popCtx(ctx); stage.hideTray();
      for (const s of all) if (!st.keep) stage.removeSprite(s.id, false); else s.el.classList.remove('hot');
    }
  },

  /** Follow a trail: press A (or tap) on each glowing step in order. points: [[x,y],...] */
  async path(st) {
    const who = st.who || 'narrator';
    const pts = st.points;
    const dots = pts.map((p, i) => {
      const [x, y] = Array.isArray(p) ? p : [p.x, p.y];
      const nx = pts[Math.min(i + 1, pts.length - 1)], px = pts[Math.max(i - 1, 0)];
      const [ax, ay] = Array.isArray(nx) ? nx : [nx.x, nx.y];
      const [bx, by] = Array.isArray(px) ? px : [px.x, px.y];
      // stage is 16:9; convert % deltas to a real angle so prints point along the path
      const ang = Math.atan2((ay - by) * 9, (ax - bx) * 16) * 180 / Math.PI + 90;
      const s = stage.addSprite({ art: st.art || 'pawprint', color: st.color, x, y: y + (st.size || 9) / 2, size: st.size || 9, id: `path${i}`, rotate: st.rotate === false ? 0 : ang }, 'props');
      s.el.classList.add('path-dot', 'hot'); s.el.classList.remove('idle');
      return s;
    });
    sayAsync(who, st.prompt);
    let idx = 0, finish;
    const done = new Promise(r => { finish = r; });
    const setNext = () => {
      dots.forEach((d, i) => d.el.classList.toggle('next', i === idx));
      input.setTargets(ctx, idx < dots.length ? [dots[idx].el] : []);
    };
    const stepOn = async (e) => {
      if (idx >= dots.length || e !== dots[idx].el) return;
      const d = dots[idx];
      d.el.classList.remove('next'); d.el.classList.add('done');
      audio.sfx('step');
      const p = stage.stagePct(d.el); stage.sparkle(p.x, p.y, 4);
      if (st.follower) stage.moveSprite(st.follower, { x: d.spec.x, y: Math.min(95, d.spec.y + 6) }, true);
      idx++;
      if (idx >= dots.length) {
        stopHint();
        input.setTargets(ctx, []);
        await sleep(700);
        await say(who, st.success || line('great'), { emote: 'happy' });
        finish();
      } else setNext();
    };
    const ctx = pushCtx({ targets: [], onActivate: stepOn, onMove: () => true });
    setNext();
    const stopHint = idleHinter(() => { if (dots[idx]) stage.animate(dots[idx].id, 'wiggle', 1500); sayAsync(who, st.hint || line('hintPath')); });
    testDrive(async () => { dots.forEach(d => { d.el.classList.add('hot'); }); assertTappable(dots[0].el, 'first path step'); while (idx < dots.length) { await stepOn(dots[idx].el); await sleep(10); } });
    try { await done; } finally {
      stopHint(); popCtx(ctx);
      if (!st.keep) for (const d of dots) stage.removeSprite(d.id, false);
    }
  },

  /** Count things: tap each one, it says the number. */
  async count(st) {
    const who = st.who || 'narrator';
    const n = st.n || (st.positions || []).length || 3;
    const size = st.size || 16;
    const pos = st.positions || Array.from({ length: n }, (_, i) => {
      const cols = Math.min(n, 5), row = Math.floor(i / cols), col = i % cols;
      const rowCount = Math.min(cols, n - row * cols);
      const spacing = Math.min(16, 80 / cols);
      return [50 + (col - (rowCount - 1) / 2) * spacing, 55 + row * 22];
    });
    const items = pos.slice(0, n).map((p, i) => {
      const [x, y] = Array.isArray(p) ? p : [p.x, p.y];
      const s = stage.addSprite({ art: st.art, color: st.color, face: st.face, x, y, size, id: `count${i}` }, 'props', { pop: true });
      s.el.classList.add('hot'); s.el.classList.remove('idle');
      return s;
    });
    const tray = stage.showTray(`<div class="slot big">${artSvg(st.art, { color: st.color })}</div><div class="countNum">0</div>`);
    const num = tray.querySelector('.countNum');
    sayAsync(who, st.prompt);
    let counted = 0, finish, busy = false;
    const done = new Promise(r => { finish = r; });
    const countOne = async (e) => {
      const s = items.find(it => it.el === e);
      if (!s || busy || s.el.classList.contains('counted')) return;
      s.el.classList.add('counted');
      counted++;
      num.textContent = counted;
      num.style.animation = 'none'; void num.offsetWidth; num.style.animation = 'popIn .35s';
      const badge = el('div', '', `<div style="position:absolute;left:50%;top:-30%;transform:translateX(-50%);background:#ff7aa2;color:#fff;border:.3cqw solid #fff;border-radius:50%;width:5cqw;height:5cqw;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:3cqw;animation:popIn .4s">${counted}</div>`);
      s.el.appendChild(badge.firstChild);
      stage.animate(s.id, 'hop', 600);
      audio.sfx('pop');
      const remaining = items.filter(it => !it.el.classList.contains('counted'));
      input.setTargets(ctx, remaining.map(r => r.el));
      busy = true;
      await sayAsync(who, numberWord(counted));
      busy = false;
      if (counted >= items.length) {
        stopHint();
        busy = true;
        await sleep(300);
        audio.sfx('chime');
        await say(who, st.success || line('great'), { emote: 'happy' });
        finish();
      }
    };
    const ctx = pushCtx({ targets: items.map(i => i.el), wrap: true, onActivate: countOne });
    const stopHint = idleHinter(() => {
      const left = items.find(it => !it.el.classList.contains('counted'));
      if (left) { stage.animate(left.id, 'wiggle', 1500); input.setTargets(ctx, ctx.targets, left.el); }
      sayAsync(who, st.hint || line('hintCount'));
    });
    testDrive(async () => { await sleep(600); items.forEach(it => assertTappable(it.el, `count item ${st.art}`)); for (const it of items) { await countOne(it.el); } });
    try { await done; } finally {
      stopHint(); popCtx(ctx); stage.hideTray();
      for (const it of items) stage.removeSprite(it.id, false);
    }
  },

  /** Press A to do something fun (knock on a door, open a box, wake someone up). */
  async tap(st) {
    const who = st.who || 'narrator';
    const id = st.target;
    const s = stage.getSprite(id);
    if (!s) { console.warn('tap target missing', id); return; }
    const times = st.times || 1;
    s.el.classList.add('hot');
    sayAsync(who, st.prompt);
    let count = 0, finish;
    const done = new Promise(r => { finish = r; });
    const hit = async () => {
      if (count >= times) return;
      count++;
      audio.sfx(st.tapSfx || 'pop');
      stage.animate(id, st.anim || 'wiggle', 500);
      const p = stage.stagePct(s.el); stage.sparkle(p.x, p.y, 5);
      if (count >= times) {
        stopHint();
        await sleep(500);
        if (st.success) await say(who, st.success);
        finish();
      }
    };
    const ctx = pushCtx({ targets: [s.el], onActivate: hit, onMove: () => true });
    const stopHint = idleHinter(() => { stage.animate(id, 'wiggle', 1500); sayAsync(who, st.hint || st.prompt); });
    testDrive(async () => { assertTappable(s.el, `tap target ${id}`); for (let i = 0; i < times; i++) await hit(); });
    try { await done; } finally { stopHint(); popCtx(ctx); s.el.classList.remove('hot'); }
  },
};

export const stepTypes = Object.keys(STEPS);
