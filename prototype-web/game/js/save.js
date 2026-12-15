// Progress + stickers + settings, persisted in localStorage (the launcher gives Chrome a
// persistent profile and a fixed origin, so this survives restarts and content updates).
const KEY = 'mrm.save.v1';

const defaults = () => ({ episodes: {}, stickers: [], settings: { autoAdvance: true, music: 0.16 } });

export const save = load();
export const settings = save.settings;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') {
      const d = defaults();
      return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
    }
  } catch (e) { /* fall through */ }
  return defaults();
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { console.warn('save failed', e); }
}

export function epState(id) {
  return save.episodes[id] || (save.episodes[id] = { chapters: [], done: false, started: false });
}

export function markChapter(epId, chId, totalChapters) {
  const s = epState(epId);
  s.started = true;
  if (!s.chapters.includes(chId)) s.chapters.push(chId);
  if (s.chapters.length >= totalChapters) s.done = true;
  persist();
}

export function addSticker(st) {
  if (save.stickers.some(s => s.id === st.id)) return false;
  save.stickers.push({ ...st, at: Date.now() });
  persist();
  return true;
}
