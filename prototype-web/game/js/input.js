// Unified input: gamepad (D-pad / stick + buttons), keyboard and touch/mouse.
// The UI pushes "contexts" onto a stack; only the top context receives input.
// A context is { targets: [Element], focus: index, onActivate(el), onBack(), onAny(), onPause(), wrap }

const stack = [];
let lastActivity = performance.now();
let blockedUntil = 0;
const listeners = { replay: null, pause: null };

export function setGlobal(name, fn) { listeners[name] = fn; }
export function idleMs() { return performance.now() - lastActivity; }
export function touchActivity() { lastActivity = performance.now(); }
/** Ignore all input for `ms` (used during transitions so toddler mashing doesn't skip things). */
export function block(ms) { blockedUntil = Math.max(blockedUntil, performance.now() + ms); }

export function push(ctx) {
  ctx.targets = ctx.targets || [];
  ctx.focus = ctx.focus ?? (ctx.targets.length ? 0 : -1);
  stack.push(ctx);
  render();
  return ctx;
}
export function pop(ctx) {
  const i = stack.lastIndexOf(ctx);
  if (i >= 0) stack.splice(i, 1);
  for (const t of ctx.targets || []) t.classList.remove('focus');
  render();
}
export function top() { return stack[stack.length - 1]; }

export function setTargets(ctx, targets, focusEl) {
  for (const t of ctx.targets) t.classList.remove('focus');
  ctx.targets = targets;
  ctx.focus = focusEl ? Math.max(0, targets.indexOf(focusEl)) : Math.min(Math.max(ctx.focus, 0), targets.length - 1);
  render();
}

function render() {
  for (const ctx of stack) for (const t of ctx.targets) t.classList.remove('focus');
  const ctx = top();
  if (!ctx || ctx.hideFocus) return;
  const el = ctx.targets[ctx.focus];
  if (el) {
    el.classList.add('focus');
    if (ctx.scrollIntoView) el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
}

function center(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function move(dx, dy) {
  const ctx = top();
  if (!ctx || !ctx.targets.length) return;
  if (ctx.onMove && ctx.onMove(dx, dy) === true) return;
  if (ctx.hideFocus) { ctx.hideFocus = false; render(); return; }
  const cur = ctx.targets[ctx.focus];
  if (!cur) { ctx.focus = 0; render(); return; }
  const c = center(cur);
  let best = -1, bestScore = Infinity;
  ctx.targets.forEach((t, i) => {
    if (i === ctx.focus || t.classList.contains('found') || t.classList.contains('disabled')) return;
    const p = center(t);
    const ddx = p.x - c.x, ddy = p.y - c.y;
    const along = dx ? ddx * dx : ddy * dy;
    if (along <= 4) return;
    const across = dx ? Math.abs(ddy) : Math.abs(ddx);
    const score = along + across * 2.2;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  if (best < 0 && ctx.wrap) {
    // wrap to the far side along the axis
    let far = -1, farVal = Infinity;
    ctx.targets.forEach((t, i) => {
      if (t.classList.contains('found')) return;
      const p = center(t);
      const v = dx ? p.x * dx : p.y * dy;
      if (v < farVal) { farVal = v; far = i; }
    });
    best = far;
  }
  if (best >= 0) { ctx.focus = best; render(); sfxHook && sfxHook('tick'); }
}

let sfxHook = null;
export function setSfxHook(fn) { sfxHook = fn; }

function activate(el) {
  const ctx = top();
  if (!ctx) return;
  if (ctx.onAny && ctx.onAny() === true) return;
  if (!el) el = ctx.targets[ctx.focus];
  if (el && ctx.onActivate) ctx.onActivate(el);
}

function press(action, el) {
  lastActivity = performance.now();
  if (performance.now() < blockedUntil) return;
  const ctx = top();
  switch (action) {
    case 'up': return move(0, -1);
    case 'down': return move(0, 1);
    case 'left': return move(-1, 0);
    case 'right': return move(1, 0);
    case 'a': return activate(el);
    case 'b':
      if (ctx && ctx.onBack) return ctx.onBack();
      if (ctx && ctx.onAny) return ctx.onAny();
      return;
    case 'y': return listeners.replay && listeners.replay();
    case 'start':
      if (ctx && ctx.onPause) return ctx.onPause();
      return listeners.pause && listeners.pause();
  }
}

// ---------- keyboard ----------
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  Enter: 'a', ' ': 'a', z: 'a', Escape: 'b', Backspace: 'b', x: 'b', r: 'y', y: 'y', p: 'start',
};
window.addEventListener('keydown', e => {
  const act = KEYS[e.key];
  if (!act) return;
  e.preventDefault();
  if (e.repeat && act === 'a') return;
  document.body.classList.add('hideCursor');
  press(act);
});

// ---------- pointer / touch ----------
window.addEventListener('pointerdown', e => {
  lastActivity = performance.now();
  if (performance.now() < blockedUntil) return;
  const ctx = top();
  if (!ctx) return;
  // Replay & pause buttons are global
  if (e.target.closest('#capReplay, #replayBtn')) { listeners.replay && listeners.replay(); return; }
  if (e.target.closest('#pauseBtn')) { listeners.pause && listeners.pause(); return; }
  const hit = ctx.targets.find(t => t === e.target || t.contains(e.target));
  if (hit) {
    ctx.focus = ctx.targets.indexOf(hit);
    ctx.hideFocus = false;
    render();
    press('a', hit);
  } else if (ctx.onAny) {
    press('a');
  } else if (ctx.onMiss) {
    ctx.onMiss(e);
  }
});
window.addEventListener('pointermove', () => document.body.classList.remove('hideCursor'));
window.addEventListener('contextmenu', e => e.preventDefault());

// ---------- gamepad ----------
const prevButtons = new Map();
const axisState = new Map();
const BTN = { 0: 'a', 1: 'b', 2: 'a', 3: 'y', 9: 'start', 8: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const pad of pads) {
    if (!pad) continue;
    const prev = prevButtons.get(pad.index) || [];
    const now = pad.buttons.map(b => b.pressed);
    for (const [i, act] of Object.entries(BTN)) {
      if (now[i] && !prev[i]) { document.body.classList.add('hideCursor'); press(act); }
    }
    prevButtons.set(pad.index, now);
    // left stick as D-pad with repeat
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    let dir = null;
    if (Math.abs(ax) > 0.6 && Math.abs(ax) > Math.abs(ay)) dir = ax > 0 ? 'right' : 'left';
    else if (Math.abs(ay) > 0.6) dir = ay > 0 ? 'down' : 'up';
    const st = axisState.get(pad.index) || { dir: null, t: 0 };
    const t = performance.now();
    if (dir && (dir !== st.dir || t - st.t > 420)) { press(dir); st.t = t; }
    st.dir = dir;
    axisState.set(pad.index, st);
  }
  requestAnimationFrame(pollPads);
}
requestAnimationFrame(pollPads);

// Test hook: lets the automated playtest drive input.
window.__input = { press, top: () => top() };
