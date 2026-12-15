// Voice lines (pre-rendered .ogg files), synthesized sound effects, and gentle procedural music.
import { TEST } from './util.js';

let ctx = null;
let master, musicGain, sfxGain;
const manifests = []; // [{ base, lines }]
let current = null;   // currently playing voice Audio element
let lastLine = null;  // { who, text } for replay
let voiceVolume = 1;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

/** Register an audio manifest. Episode manifests are added before shared ones so they win. */
export async function loadManifest(base, { front = false } = {}) {
  try {
    const r = await fetch(base + 'manifest.json', { cache: 'no-cache' });
    if (!r.ok) return;
    const m = await r.json();
    const entry = { base, lines: m.lines || {} };
    front ? manifests.unshift(entry) : manifests.push(entry);
  } catch (e) { console.warn('no manifest at', base); }
}
export function dropManifest(base) {
  const i = manifests.findIndex(m => m.base === base);
  if (i >= 0) manifests.splice(i, 1);
}

function lookup(who, text) {
  const k = `${who}|${text}`;
  for (const m of manifests) if (m.lines[k]) return { url: m.base + m.lines[k].file, dur: m.lines[k].dur };
  // fall back to the narrator reading it
  const k2 = `narrator|${text}`;
  for (const m of manifests) if (m.lines[k2]) return { url: m.base + m.lines[k2].file, dur: m.lines[k2].dur };
  return null;
}

export function lineDuration(who, text) {
  const f = lookup(who, text);
  return f ? f.dur : estimate(text);
}
function estimate(text) { return 0.6 + text.split(/\s+/).length * 0.36; }

export function stopVoice() {
  if (current) { current.onended = null; current.pause(); current = null; }
  duck(false);
}

/** Speak a line. Resolves when it finishes (or is interrupted). */
export function speak(who, text) {
  lastLine = { who, text };
  stopVoice();
  if (TEST) return new Promise(r => setTimeout(r, 15));
  const f = lookup(who, text);
  return new Promise(resolve => {
    if (!f) {
      console.warn('no audio for', who, text);
      setTimeout(resolve, estimate(text) * 1000);
      return;
    }
    const a = new Audio(f.url);
    a.volume = voiceVolume;
    current = a;
    duck(true);
    const done = () => { if (current === a) { current = null; duck(false); } resolve(); };
    a.onended = done;
    a.onerror = () => { console.warn('audio failed', f.url); setTimeout(done, estimate(text) * 1000); };
    a.play().catch(() => setTimeout(done, estimate(text) * 1000));
    // safety net
    setTimeout(() => { if (current === a && a.paused) done(); }, (f.dur || estimate(text)) * 1000 + 4000);
  });
}

export function replay() {
  if (lastLine) speak(lastLine.who, lastLine.text);
}
export function getLastLine() { return lastLine; }

function duck(on) {
  if (!ctx) return;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.setTargetAtTime(on ? 0.05 : musicLevel, ctx.currentTime, 0.15);
}

// ---------------- sound effects (synthesized) ----------------
function tone(freq, start, dur, { type = 'sine', vol = 0.5, slide = 0, attack = 0.01 } = {}) {
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(sfxGain);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

const SFX = {
  tick: () => tone(880, 0, 0.06, { type: 'triangle', vol: 0.15 }),
  pop: () => tone(520, 0, 0.12, { type: 'sine', vol: 0.5, slide: 2.2 }),
  boing: () => { tone(300, 0, 0.35, { type: 'triangle', vol: 0.35, slide: 0.55 }); },
  chime: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.4, { type: 'triangle', vol: 0.3 })),
  sparkle: () => [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, i * 0.045, 0.25, { vol: 0.14 })),
  whoosh: () => tone(200, 0, 0.35, { type: 'sawtooth', vol: 0.06, slide: 4 }),
  step: () => tone(240 + Math.random() * 60, 0, 0.09, { type: 'triangle', vol: 0.25, slide: 0.7 }),
  cheer: () => {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.35, { type: 'square', vol: 0.09 }));
    [523, 659, 784].forEach(f => tone(f, 0.65, 0.9, { type: 'triangle', vol: 0.18 }));
  },
  ding: () => { tone(1319, 0, 0.6, { type: 'sine', vol: 0.35 }); tone(1976, 0, 0.4, { type: 'sine', vol: 0.12 }); },
  mystery: () => [392, 466, 523, 622].forEach((f, i) => tone(f, i * 0.16, 0.5, { type: 'triangle', vol: 0.22 })),
  drumroll: () => { for (let i = 0; i < 18; i++) tone(120 + Math.random() * 40, i * 0.05, 0.06, { type: 'square', vol: 0.06 }); },
  knock: () => [0, 0.22].forEach(t => tone(160, t, 0.1, { type: 'square', vol: 0.18, slide: 0.6 })),
  meow: () => tone(700, 0, 0.5, { type: 'sawtooth', vol: 0.06, slide: 1.4 }),
  woof: () => { tone(260, 0, 0.12, { type: 'sawtooth', vol: 0.12, slide: 0.6 }); tone(240, 0.18, 0.14, { type: 'sawtooth', vol: 0.12, slide: 0.6 }); },
  quack: () => tone(420, 0, 0.18, { type: 'square', vol: 0.08, slide: 0.7 }),
  splash: () => { for (let i = 0; i < 10; i++) tone(800 + Math.random() * 1800, i * 0.02, 0.12, { vol: 0.05 }); },
  bell: () => [1047, 1568].forEach((f, i) => tone(f, i * 0.02, 1.2, { vol: 0.2 })),
};
export const sfxNames = Object.keys(SFX);

export function sfx(name) {
  if (!ctx || TEST) return;
  const f = SFX[name];
  if (f) try { f(); } catch (e) { /* ignore */ }
}

// ---------------- music ----------------
// A tiny sequencer: soft plucky melody + bass, loops forever. Moods change scale & tempo.
let musicTimer = null, musicLevel = 0.16, musicMood = null, step16 = 0, nextTime = 0;
const MOODS = {
  happy:   { bpm: 112, root: 60, scale: [0, 2, 4, 7, 9], bass: [0, 5, 7, 5], wave: 'triangle' },
  mystery: { bpm: 92,  root: 57, scale: [0, 3, 5, 7, 10], bass: [0, 0, 3, 5], wave: 'triangle' },
  calm:    { bpm: 76,  root: 64, scale: [0, 2, 4, 7, 9], bass: [0, 7, 5, 7], wave: 'sine' },
  party:   { bpm: 132, root: 62, scale: [0, 2, 4, 7, 9], bass: [0, 7, 9, 7], wave: 'square' },
};
let melody = [];
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function makeMelody(mood) {
  // a gentle repeating 2-bar phrase, random walk on the scale
  const out = []; let idx = 2;
  for (let i = 0; i < 32; i++) {
    if (i % 2 === 1 && Math.random() < 0.55) { out.push(null); continue; }
    idx = Math.max(0, Math.min(mood.scale.length * 2 - 1, idx + Math.round((Math.random() - 0.5) * 3)));
    const oct = Math.floor(idx / mood.scale.length);
    out.push(mood.root + 12 + mood.scale[idx % mood.scale.length] + oct * 12);
  }
  // repeat first half for catchiness
  for (let i = 16; i < 32; i++) out[i] = (i >= 28) ? out[i] : out[i - 16];
  return out;
}

export function music(mood) {
  if (TEST) return;
  if (mood === musicMood) return;
  musicMood = mood;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (!ctx || !mood || mood === 'off' || !MOODS[mood]) return;
  const m = MOODS[mood];
  melody = makeMelody(m);
  step16 = 0; nextTime = ctx.currentTime + 0.1;
  const spb = 60 / m.bpm / 2; // eighth notes
  musicTimer = setInterval(() => {
    while (nextTime < ctx.currentTime + 0.3) {
      const n = melody[step16 % melody.length];
      if (n) note(mtof(n), nextTime, spb * 1.6, m.wave, 0.22);
      if (step16 % 4 === 0) note(mtof(m.root - 12 + m.bass[(step16 / 4) % m.bass.length]), nextTime, spb * 3, 'sine', 0.35);
      step16++; nextTime += spb;
    }
  }, 100);
}
function note(freq, t0, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(musicGain);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

export function setVolumes({ music: mv, voice: vv } = {}) {
  if (mv != null) { musicLevel = mv; if (musicGain) musicGain.gain.value = mv; }
  if (vv != null) voiceVolume = vv;
}
