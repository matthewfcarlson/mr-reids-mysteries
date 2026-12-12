// Character art library for Mr. Reid's Mysteries.
// Each function returns inner SVG markup for viewBox="0 0 100 100":
// feet at y≈98, centred on x=50. opts.emote: happy|surprised|thinking|sad,
// opts.color: overrides main body/fur colour. No ids/gradients/filters.

const K = '#4a3428';          // outline
const EYE = '#2b1d16';
const CHEEK = '#ff8fa3';
const MOUTH = '#c4485a';
const TONGUE = '#ff8a9a';

// ---------- primitives ----------
const S = (sw = 2.5) => `stroke="${K}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`;
const el = (cx, cy, rx, ry, f, x = '', sw = 2.5) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${sw ? S(sw) : ''} ${x}/>`;
const ci = (cx, cy, r, f, x = '', sw = 2.5) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${sw ? S(sw) : ''} ${x}/>`;
const pa = (d, f, x = '', sw = 2.5) => `<path d="${d}" fill="${f}" ${sw ? S(sw) : ''} ${x}/>`;
const rr = (x, y, w, h, r, f, extra = '', sw = 2.5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${sw ? S(sw) : ''} ${extra}/>`;
const ln = (d, w = 2.5, c = K, x = '') =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const hi = (cx, cy, rx, ry, o = 0.35) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}"/>`;
const shade = (d, o = 0.15) => `<path d="${d}" fill="${K}" opacity="${o}"/>`;
const rot = (a, cx, cy) => `transform="rotate(${a} ${cx} ${cy})"`;
// outlined tube (tails, trunks, antennae)
const tube = (d, c, w = 6) => ln(d, w + 5, K) + ln(d, w, c);
// fluffy cloud (wool, mane, hat). Stroke drawn wide; half is covered by fills.
const cloud = (cx, cy, rx, ry, n, r, f) => {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([+(cx + rx * Math.cos(a)).toFixed(1), +(cy + ry * Math.sin(a)).toFixed(1)]);
  }
  return pts.map(([x, y]) => ci(x, y, r, f, '', 5)).join('') +
    pts.map(([x, y]) => ci(x, y, r, f, '', 0)).join('') + el(cx, cy, rx, ry, f, '', 0);
};
const shadow = (w = 20) => `<ellipse cx="50" cy="98" rx="${w}" ry="2.6" fill="${K}" opacity=".12"/>`;

// ---------- face ----------
function eye(x, y, r, emote) {
  if (emote === 'thinking') {
    return ci(x, y, r * 1.05, '#fff', '', 2) + ci(x + r * 0.35, y - r * 0.4, r * 0.62, EYE, '', 0) +
      ci(x + r * 0.2, y - r * 0.62, r * 0.2, '#fff', '', 0);
  }
  const rx = emote === 'surprised' ? r * 1.12 : r;
  const ry = emote === 'surprised' ? r * 1.28 : emote === 'sad' ? r * 0.95 : r * 1.08;
  let s = el(x, y, rx, ry, EYE, '', 0) + ci(x - r * 0.32, y - r * 0.38, r * 0.4, '#fff', '', 0) +
    ci(x + r * 0.36, y + r * 0.38, r * 0.17, '#fff', '', 0);
  if (emote === 'sad') s += el(x, y + r * 0.62, r * 0.6, r * 0.22, '#9fd8ff', 'opacity=".9"', 0);
  return s;
}

function brows(x, y, dx, r, emote, c = K) {
  const yb = y - r * 1.3 - 3.5;
  let s = '';
  for (const side of [-1, 1]) {
    const ex = x + side * dx;
    const out = ex + side * 4, inn = ex - side * 4;
    if (emote === 'surprised') s += ln(`M${ex - 4} ${yb - 1} Q${ex} ${yb - 5} ${ex + 4} ${yb - 1}`, 2.2, c);
    else if (emote === 'sad') s += ln(`M${out} ${yb + 1.5} L${inn} ${yb - 2}`, 2.2, c);
    else if (emote === 'thinking') {
      if (side < 0) s += ln(`M${ex - 4} ${yb + 0.5} L${ex + 4} ${yb + 0.5}`, 2.2, c);
      else s += ln(`M${ex - 4} ${yb - 1} Q${ex} ${yb - 5} ${ex + 4} ${yb - 2.5}`, 2.2, c);
    }
  }
  return s;
}

function mouth(type, x, y, emote, s = 1) {
  if (type === 'none') return '';
  const w = 5.5 * s;
  if (emote === 'surprised') return el(x, y + 2, 2.8 * s, 3.6 * s, MOUTH, '', 2);
  if (emote === 'thinking') return ln(`M${x - 4 * s} ${y + 1.6} Q${x - 1} ${y + 0.6} ${x + 2.5 * s} ${y + 0.2}`, 2.3);
  if (emote === 'sad') return ln(`M${x - 4 * s} ${y + 3} Q${x} ${y - 0.5} ${x + 4 * s} ${y + 3}`, 2.3);
  if (type === 'cat') {
    return ln(`M${x - w} ${y} Q${x - w / 2} ${y + 4} ${x} ${y} Q${x + w / 2} ${y + 4} ${x + w} ${y}`, 2.2);
  }
  return pa(`M${x - w} ${y - 0.5} Q${x} ${y + 9 * s} ${x + w} ${y - 0.5} Z`, MOUTH, '', 2) +
    el(x, y + 3.6 * s, 2.5 * s, 1.5 * s, TONGUE, '', 0);
}

function face(o = {}) {
  const { x = 50, y = 45, dx = 11, r = 4.8, emote = 'happy', mouth: mt = 'human', my = y + 9.5,
    mx = x, ms = 1, cheeks = true, cdx = dx + 7, cy = y + 6.5, browC = K, noBrows = false } = o;
  let s = '';
  if (cheeks) s += el(x - cdx, cy, 4.6, 2.8, CHEEK, 'opacity=".6"', 0) + el(x + cdx, cy, 4.6, 2.8, CHEEK, 'opacity=".6"', 0);
  s += eye(x - dx, y, r, emote) + eye(x + dx, y, r, emote);
  if (!noBrows) s += brows(x, y, dx, r, emote, browC);
  s += mouth(mt, emote === 'thinking' ? mx - 2 : mx, my, emote, ms);
  return s;
}

// beaks / bills
function bill(x, y, emote, w = 12, c = '#ff9a3c') {
  if (emote === 'surprised') {
    return el(x, y + 5.5, w * 0.78, 3.6, c) + el(x, y + 2.8, w * 0.6, 3, MOUTH, '', 0) +
      el(x, y - 0.5, w, 4.4, c) + hi(x - w * 0.35, y - 2, w * 0.3, 1.2);
  }
  const k = w * 0.7;
  const line = emote === 'sad' ? `M${x - k} ${y + 1.5} Q${x} ${y - 2} ${x + k} ${y + 1.5}`
    : emote === 'thinking' ? `M${x - k} ${y + 0.5} L${x + k * 0.6} ${y}`
      : `M${x - k} ${y - 0.5} Q${x} ${y + 3} ${x + k} ${y - 0.5}`;
  return el(x, y, w, w * 0.5, c) + ln(line, 2) + hi(x - w * 0.35, y - w * 0.22, w * 0.3, 1.3);
}
function beak(x, y, emote, s = 1, c = '#ff9a3c') {
  if (emote === 'surprised') {
    return pa(`M${x - 4 * s} ${y + 2} L${x + 4 * s} ${y + 2} L${x} ${y + 6.5 * s} Z`, c, '', 2) +
      el(x, y + 1.6, 3 * s, 1.6, MOUTH, '', 0) +
      pa(`M${x - 4.5 * s} ${y} L${x} ${y - 3.5 * s} L${x + 4.5 * s} ${y} Q${x} ${y + 1.5} ${x - 4.5 * s} ${y} Z`, c, '', 2);
  }
  return pa(`M${x - 4.5 * s} ${y} L${x} ${y - 3.5 * s} L${x + 4.5 * s} ${y} L${x} ${y + 4.5 * s} Z`, c, '', 2) +
    ln(`M${x - 4 * s} ${y + 0.3} L${x + 4 * s} ${y + 0.3}`, 1.6);
}

// ---------- limbs ----------
// returns { mid, top }: mid draws over body, top draws after face (thinking paw)
function arms({ c, emote = 'happy', sx = 17, y = 78, s = 1, chin = [57, 64], paw }) {
  const rx = 5 * s, ry = 8.5 * s, L = 50 - sx, R = 50 + sx;
  const p = paw ? (ax, ay) => ci(ax, ay, 3.4 * s, paw, '', 2) : () => '';
  if (emote === 'surprised') {
    return {
      mid: el(L - 2, y - 11, rx, ry, c, rot(-40, L - 2, y - 11)) + el(R + 2, y - 11, rx, ry, c, rot(40, R + 2, y - 11)) +
        p(L - 7, y - 17) + p(R + 7, y - 17), top: ''
    };
  }
  const a = emote === 'sad' ? 10 : 25;
  const left = el(L, y, rx, ry, c, rot(a, L, y)) + p(L - 2.5, y + 6.5);
  if (emote === 'thinking') {
    const [px, py] = chin;
    const ax = (R + px) / 2 + 1.5, ay = (y - 4 + py) / 2;
    return { mid: left, top: el(ax, ay, rx * 0.95, ry * 0.95, c, rot(-38, ax, ay)) + ci(px, py, 4.6 * s, paw || c) };
  }
  return { mid: left + el(R, y, rx, ry, c, rot(-a, R, y)) + p(R + 2.5, y + 6.5), top: '' };
}

// Standard chibi animal: body, feet, arms, ears, head, face, extras.
function std(o) {
  const { c, belly, emote = 'happy', behind = '', ears = '', headMark = '', front = '', bodyExtra = '',
    feetC = c, armC = c, head = [50, 42, 29, 25], faceO = {}, armO = {}, headFn, after = '' } = o;
  const [hx, hy, hrx, hry] = head;
  const A = arms({ c: armC, emote, ...armO });
  return behind +
    el(50, 80, 17, 15.5, c) +
    (belly ? el(50, 83, 10.5, 10, belly, '', 0) : '') + hi(42, 74, 5, 3, 0.3) + bodyExtra +
    el(41, 94.5, 7.5, 4.5, feetC) + el(59, 94.5, 7.5, 4.5, feetC) +
    A.mid + ears +
    (headFn ? headFn : el(hx, hy, hrx, hry, c)) + hi(hx - hrx * 0.42, hy - hry * 0.55, hrx * 0.3, hry * 0.18) +
    headMark + face({ emote, ...faceO }) + front + A.top + after;
}

const whiskers = (y, x1 = 31, x2 = 69) =>
  ln(`M${x1} ${y - 1} L${x1 - 12} ${y - 3} M${x1} ${y + 2} L${x1 - 12} ${y + 3}` +
    ` M${x2} ${y - 1} L${x2 + 12} ${y - 3} M${x2} ${y + 2} L${x2 + 12} ${y + 3}`, 1.8);
const opt = (o) => ({ emote: o.emote || 'happy', color: o.color });

// ---------- characters ----------
export const characters = {
  reid: (o = {}) => {
    const { emote } = opt(o);
    const skin = '#e9b48a', hair = '#7a4a2a', coat = o.color || '#ff9a3c', cap = '#c99a5b', capD = '#a5773d';
    const glass = (hx, hy, lx, ly) =>
      tube(`M${hx} ${hy} L${lx} ${ly}`, '#8a5a34', 4) + ci(lx + 4, ly - 6, 9.5, '#cdeeff', 'fill-opacity=".85"', 0) +
      ci(lx + 4, ly - 6, 9.5, 'none', '', 4.5) + ci(lx + 4, ly - 6, 9.5, 'none', 'stroke="#f2b33d" stroke-width="2.4"', 0) +
      ln(`M${lx} ${ly - 11} Q${lx - 1} ${ly - 7} ${lx + 1} ${ly - 4}`, 2, '#fff') + ci(hx, hy, 4.2, skin, '', 2.2);
    // left arm by emote, right arm always holds the glass
    let leftArm = '', top = '';
    if (emote === 'surprised') leftArm = el(31, 69, 5, 8.5, coat, rot(-40, 31, 69)) + ci(26.5, 63, 4, skin, '', 2.2);
    else if (emote === 'thinking') top = el(38, 69, 5, 8, coat, rot(38, 38, 69)) + ci(42.5, 64, 4.4, skin, '', 2.2);
    else leftArm = el(33, 79, 5, 8.5, coat, rot(emote === 'sad' ? 10 : 25, 33, 79)) + ci(31, 86, 4, skin, '', 2.2);
    const right = emote === 'surprised'
      ? el(69, 70, 5, 8.5, coat, rot(40, 69, 70)) + glass(74, 63, 78, 52)
      : el(67, 79, 5, 8.5, coat, rot(-30, 67, 79)) + glass(70, 84, 78, 68);
    return shadow(22) +
      // legs + boots
      rr(41, 86, 7, 8, 2, '#4a5d8f') + rr(52, 86, 7, 8, 2, '#4a5d8f') +
      el(43, 95, 7, 4.2, '#a0522d') + el(57, 95, 7, 4.2, '#a0522d') + hi(41, 93.5, 3, 1.2, 0.4) + hi(55, 93.5, 3, 1.2, 0.4) +
      // coat
      pa('M36 65 Q31 80 32 90 Q50 95 68 90 Q69 80 64 65 Z', coat) +
      shade('M57 66 Q66 78 66 89 Q60 92 55 92 Q59 80 57 66 Z', 0.12) +
      ln('M50 70 L50 91', 2) + ci(46, 76, 1.6, K, '', 0) + ci(46, 83, 1.6, K, '', 0) +
      pa('M40 65 L50 72 L46 64 Z', '#ffd27a', '', 2) + pa('M60 65 L50 72 L54 64 Z', '#ffd27a', '', 2) +
      leftArm +
      // ears + head
      ci(21.5, 47, 5, skin) + ci(78.5, 47, 5, skin) +
      el(50, 43, 28.5, 25, skin) +
      pa('M22 40 Q23 27 50 26 Q77 27 78 40 Q73 34 67 38 Q61 32 55 38 Q49 31 43 38 Q37 32 31 38 Q26 35 22 40 Z', hair) +
      // deerstalker cap
      pa('M18 36 Q18 8 50 8 Q82 8 82 36 Q50 28 18 36 Z', cap) +
      ln('M30 12 Q26 22 27 33 M42 9 Q38 20 39 31 M58 9 Q62 20 61 31 M70 12 Q74 22 73 33', 1.8, capD) +
      ln('M20 24 Q50 16 80 24', 1.8, capD) +
      pa('M19 30 Q12 38 17 46 Q23 47 25 36 Z', cap) + pa('M81 30 Q88 38 83 46 Q77 47 75 36 Z', cap) +
      pa('M32 32 Q50 43 68 32 Q50 35 32 32 Z', capD) +
      ci(50, 8, 3.2, capD, '', 2) + hi(34, 17, 7, 3.5, 0.3) +
      face({ emote, y: 47, dx: 11, r: 5, browC: hair, my: 56.5 }) +
      right + top;
  },

  pip: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#f5cf86', patch = '#a8642c', muz = '#fff2d6';
    const wag = emote === 'sad' ? 'M64 88 Q74 92 78 96' : 'M63 84 Q78 84 80 70 Q81 64 86 62';
    return shadow() + tube(wag, c, 6) +
      std({
        c, belly: muz, emote,
        ears: '',
        headMark: ci(64, 30, 7, patch, 'opacity=".9"', 0) + el(50, 56, 12, 8.5, muz, '', 0) +
          pa('M27 24 Q10 28 13 52 Q17 61 26 55 Q29 42 34 29 Z', patch) +
          pa('M73 24 Q90 28 87 52 Q83 61 74 55 Q71 42 66 29 Z', '#e7ad5c'),
        faceO: { y: 44, my: 55.5 },
        front: el(50, 51.5, 4.5, 3.2, EYE, '', 0) + hi(48.6, 50.6, 1.4, 0.8, 0.6) +
          // collar + tag
          pa('M35 64 Q50 70 65 64 L65 68.5 Q50 74.5 35 68.5 Z', '#e8433f', '', 2) +
          ci(50, 74.5, 3.4, '#ffcd3c', '', 2),
      });
  },

  cat: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#ffa94d', pink = '#ffb3c1';
    return shadow() + tube('M64 88 Q82 90 80 74 Q79 64 86 59', c, 6) +
      std({
        c, belly: '#fff1dc', emote,
        ears: pa('M24 32 L25 9 L43 21 Z', c) + pa('M28 26 L28.5 15 L37 21.5 Z', pink, '', 0) +
          pa('M76 32 L75 9 L57 21 Z', c) + pa('M72 26 L71.5 15 L63 21.5 Z', pink, '', 0),
        headMark: ln('M50 18 L50 24 M43 19 L44.5 24 M57 19 L55.5 24', 2.5, K, 'opacity=".28"'),
        faceO: { y: 44, mouth: 'cat', my: 53.5 },
        front: pa('M47.3 50 L52.7 50 L50 52.8 Z', '#ff8fa3', '', 1.8) + whiskers(51),
      });
  },

  bunny: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#f7f1fb', pink = '#ffb3c8';
    const droop = emote === 'sad';
    const ears = droop
      ? el(34, 18, 7, 16, c, rot(-35, 34, 18)) + el(34, 18, 3.5, 11, pink, rot(-35, 34, 18), 0) +
        el(66, 18, 7, 16, c, rot(35, 66, 18)) + el(66, 18, 3.5, 11, pink, rot(35, 66, 18), 0)
      : el(39, 12, 7.5, 17, c, rot(-10, 39, 12)) + el(39, 13, 3.8, 12, pink, rot(-10, 39, 13), 0) +
        el(61, 12, 7.5, 17, c, rot(10, 61, 12)) + el(61, 13, 3.8, 12, pink, rot(10, 61, 13), 0);
    const teeth = emote === 'happy' ? pa('M48 57 L52 57 L52 60.5 L48 60.5 Z', '#fff', '', 1.6) + ln('M50 57 L50 60.5', 1.2) : '';
    return shadow() + ci(69, 90, 5, '#fff') +
      std({
        c, belly: '#ffffff', emote, ears, head: [50, 46, 27, 23],
        faceO: { y: 47, mouth: 'cat', my: 56.5, dx: 10.5 },
        front: pa('M47.5 53.3 L52.5 53.3 L50 55.8 Z', '#ff8fa3', '', 1.8) + teeth,
        armO: { chin: [57, 67] },
      });
  },

  duck: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#ffd83d', org = '#ff9a3c';
    return shadow() +
      std({
        c, belly: '#fff3a8', emote, feetC: org,
        ears: pa('M47 19 Q42 7 52 7 Q48 12 55 15 Q52 18 47 19 Z', c),
        faceO: { y: 43, mouth: 'none', cdx: 19, cy: 52 },
        front: bill(50, 55, emote, 12.5, org),
        armO: { chin: [63, 64] },
      });
  },

  chick: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#ffe14d', org = '#ff9a3c';
    const up = emote === 'surprised';
    const wings = emote === 'thinking'
      ? el(17.5, 69, 5.5, 9.5, c, rot(25, 17.5, 69)) + el(79, 61, 5.5, 9.5, c, rot(-140, 79, 61))
      : up
      ? el(15, 54, 5.5, 9, c, rot(-45, 15, 54)) + el(85, 54, 5.5, 9, c, rot(45, 85, 54))
      : el(17.5, 69, 5.5, 9.5, c, rot(25, 17.5, 69)) + el(82.5, 69, 5.5, 9.5, c, rot(-25, 82.5, 69));
    return shadow(22) + el(42, 97, 5.5, 2.6, org) + el(58, 97, 5.5, 2.6, org) + wings +
      ci(50, 63, 34, c) + hi(37, 48, 8, 5) + shade('M76 72 Q72 92 50 96 Q70 94 79 76 Z', 0.1) +
      pa('M27 44 Q28 21 50 21 Q72 21 73 44 L67 38.5 L62 45 L56 38.5 L50 45 L44 38.5 L38 45 L33 38.5 Z', '#fffaf0') +
      hi(40, 28, 6, 3, 0.6) + ci(60, 30, 1.5, '#e8dcc6', '', 0) +
      face({ emote, y: 56, dx: 11, mouth: 'none', cdx: 19, cy: 64 }) + beak(50, 65, emote, 1.1, org) +
      '';
  },

  bear: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#b5793f', tan = '#f0d3a8';
    return shadow() +
      std({
        c, belly: tan, emote,
        ears: ci(27, 21, 9.5, c) + ci(27, 21, 5, tan, '', 0) + ci(73, 21, 9.5, c) + ci(73, 21, 5, tan, '', 0),
        headMark: el(50, 55.5, 11.5, 8.5, tan),
        faceO: { y: 43, my: 56 },
        front: el(50, 51.5, 4.3, 3, EYE, '', 0) + hi(48.7, 50.7, 1.3, 0.7, 0.6),
      });
  },

  mouse: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#bdb6c9', pink = '#ffb3c8';
    return shadow() + tube('M64 90 Q84 95 85 82 Q86 72 78 73', pink, 2.5) +
      std({
        c, belly: '#f1edf6', emote, head: [50, 46, 26, 22],
        ears: ci(25, 24, 14, c) + ci(25, 24, 8.5, pink, '', 0) + ci(75, 24, 14, c) + ci(75, 24, 8.5, pink, '', 0),
        faceO: { y: 46, mouth: 'cat', my: 56, dx: 10 },
        front: ci(50, 53, 2.6, '#ff7f9a', '', 1.8) + whiskers(54, 32, 68),
        armO: { chin: [57, 66] },
      });
  },

  owl: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#a8754e', cream = '#f7e3c4';
    const A = arms({ c, emote, sx: 30, y: 68, s: 1.15, chin: [56, 62] });
    const sc = (x, y) => ln(`M${x - 3} ${y} Q${x} ${y + 3} ${x + 3} ${y}`, 1.8, K, 'opacity=".45"');
    return shadow(22) + el(41, 96, 5.5, 3, '#ff9a3c') + el(59, 96, 5.5, 3, '#ff9a3c') +
      pa('M24 34 L20 15 L38 27 Z', c) + pa('M76 34 L80 15 L62 27 Z', c) +
      el(50, 60, 32, 37, c) + hi(34, 36, 7, 4) +
      el(50, 78, 18, 15, cream, '', 0) + sc(43, 72) + sc(50, 75) + sc(57, 72) + sc(46, 81) + sc(54, 81) +
      A.mid +
      ci(38.5, 46, 12, cream) + ci(61.5, 46, 12, cream) +
      face({ emote, y: 46, dx: 11.5, r: 5.6, mouth: 'none', cdx: 18, cy: 58 }) +
      beak(50, 56, emote, 0.95) + A.top;
  },

  frog: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#7fd35a';
    const wide = emote === 'happy'
      ? pa('M37 54 Q50 66 63 54 Q50 59 37 54 Z', MOUTH, '', 2.2) : '';
    return shadow() +
      std({
        c, belly: '#dcf7b5', emote, head: [50, 48, 31, 20],
        ears: ci(35, 29, 11.5, c) + ci(65, 29, 11.5, c),
        faceO: { y: 29, dx: 15, r: 5.2, mouth: emote === 'happy' ? 'none' : 'human', my: 54, cdx: 22, cy: 52 },
        front: wide + ci(46, 46, 1.1, K, '', 0) + ci(54, 46, 1.1, K, '', 0),
        armO: { chin: [58, 64] },
      }) + hi(30, 24, 3, 2);
  },

  pig: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#ffb4c8', snout = '#ff94b0';
    return shadow() + tube('M65 86 q7 -1 6 -6 q-1 -3 -4 -1 q-2 3 2 4 q4 1 7 -2', c, 2.6) +
      std({
        c, belly: '#ffd6e1', emote,
        ears: pa('M24 30 L22 11 L41 20 Z', c) + pa('M76 30 L78 11 L59 20 Z', c),
        headMark: el(50, 53.5, 10, 7, snout) + el(46.3, 53.5, 1.7, 2.4, K, '', 0) + el(53.7, 53.5, 1.7, 2.4, K, '', 0) +
          hi(46, 49.5, 4, 1.4, 0.4),
        faceO: { y: 42, my: 61.5, ms: 0.8, cdx: 20, cy: 51 },
        armO: { chin: [58, 66] },
      });
  },

  fox: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#ff8b3d', wh = '#fff6ea', tip = '#5a3a2a';
    const headFn = el(50, 42, 29, 25, c) +
      pa('M21.5 46 Q32 50 42 49 Q50 56 58 49 Q68 50 78.5 46 Q76 65 50 67 Q24 65 21.5 46 Z', wh, '', 0) +
      el(50, 42, 29, 25, 'none');
    return shadow() +
      pa('M62 88 Q90 92 89 70 Q88 56 79 51 Q81 70 63 79 Z', c) +
      pa('M89 70 Q88 56 79 51 Q80 60 77 66 Q84 70 89 70 Z', wh, '', 2) +
      std({
        c, belly: wh, emote, headFn,
        ears: pa('M23 30 L21 5 L42 20 Z', c) + pa('M22 14 L21 5 L29 10 Z', tip, '', 0) + pa('M27 25 L26 14 L36 21 Z', wh, '', 0) +
          pa('M77 30 L79 5 L58 20 Z', c) + pa('M78 14 L79 5 L71 10 Z', tip, '', 0) + pa('M73 25 L74 14 L64 21 Z', wh, '', 0),
        faceO: { y: 42, mouth: 'cat', my: 55.5 },
        front: el(50, 51.8, 3.6, 2.6, EYE, '', 0) + hi(49, 51, 1.1, 0.6, 0.6),
        feetC: tip, armC: c,
      });
  },

  elephant: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#a9b8dd';
    const trunk = {
      happy: 'M50 50 Q50 63 55 67 Q60 70 64 65',
      surprised: 'M50 50 Q50 60 58 60 Q66 59 66 49',
      thinking: 'M50 50 Q49 62 45 68',
      sad: 'M50 50 Q50 62 50 71',
    }[emote] || 'M50 50 Q50 64 56 68 Q63 70 62 63';
    return shadow() +
      std({
        c, belly: '#d3dcf2', emote, head: [50, 42, 27, 24],
        ears: el(21, 43, 15, 18, c) + el(22, 44, 9, 12, '#f6bccb', '', 0) + el(79, 43, 15, 18, c) + el(78, 44, 9, 12, '#f6bccb', '', 0),
        faceO: { y: 41, mouth: 'none', dx: 10, cdx: 17, cy: 50 },
        front: tube(trunk, c, 9) + ln('M46.5 57 Q50 58.5 53.5 57 M46.5 61.5 Q50 63 53.5 61.5', 1.5, K, 'opacity=".3"'),
        armO: { chin: [60, 66] },
      });
  },

  penguin: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#3d4f75';
    const headFn = el(50, 42, 29, 25, c) +
      pa('M50 31 Q38 22 29 36 Q24 52 37 61 Q50 68 63 61 Q76 52 71 36 Q62 22 50 31 Z', '#fff', '', 0) +
      el(50, 42, 29, 25, 'none');
    return shadow() +
      std({
        c, belly: '#ffffff', emote, headFn, feetC: '#ff9a3c',
        faceO: { y: 44, dx: 10, mouth: 'none', cdx: 16, cy: 52 },
        front: beak(50, 53, emote, 1),
        armO: { chin: [59, 63] },
      });
  },

  cow: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#fffaf3', spot = '#5b4336', muz = '#ffc2cf';
    return shadow() +
      std({
        c, belly: null, emote,
        behind: '',
        bodyExtra: pa('M38 74 Q42 70 46 74 Q47 79 42 80 Q37 79 38 74 Z', spot, '', 0) +
          pa('M56 84 Q60 80 64 83 Q65 88 60 89 Q55 88 56 84 Z', spot, '', 0),
        ears: pa('M33 22 Q30 12 35 9 Q34 15 38 19 Z', '#f3e2b5', '', 2) + pa('M67 22 Q70 12 65 9 Q66 15 62 19 Z', '#f3e2b5', '', 2) +
          el(18, 37, 9.5, 5, c, rot(-20, 18, 37)) + el(19, 37.5, 5, 2.5, muz, rot(-20, 19, 37.5), 0) +
          el(82, 37, 9.5, 5, c, rot(20, 82, 37)) + el(81, 37.5, 5, 2.5, muz, rot(20, 81, 37.5), 0),
        headMark: pa('M28 30 Q32 22 41 24 Q44 30 38 34 Q30 37 28 30 Z', spot, '', 0) +
          pa('M64 22 Q71 22 73 28 Q70 31 66 29 Q62 26 64 22 Z', spot, '', 0) +
          el(50, 57, 15.5, 8.5, muz) + el(44.5, 55, 1.8, 2.4, K, '', 0) + el(55.5, 55, 1.8, 2.4, K, '', 0),
        faceO: { y: 41, my: 59.5, ms: 0.8, cdx: 20, cy: 49 },
        front: pa('M43 66 Q50 69 57 66', 'none', '', 0) + ci(50, 69.5, 3.6, '#ffcd3c', '', 2),
      });
  },

  lion: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#ffc451', mane = '#e0782c', tan = '#fff0c9';
    return shadow() + tube('M64 88 Q80 90 82 78', c, 4) + ci(83, 75, 5, mane) +
      std({
        c, belly: tan, emote,
        ears: cloud(50, 42, 33, 29, 14, 8, mane) + ci(29, 22, 7, c) + ci(29, 22, 3.5, tan, '', 0) + ci(71, 22, 7, c) + ci(71, 22, 3.5, tan, '', 0),
        head: [50, 43, 26, 23],
        headMark: el(50, 55.5, 11, 7.5, tan),
        faceO: { y: 44, dx: 10, my: 56, cdx: 16, cy: 51 },
        front: pa('M46 50.5 L54 50.5 L50 54 Z', '#a0522d', '', 2),
      });
  },

  turtle: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#9bd96b', shell = '#4f9a55', lite = '#77c06b', belly = '#f2dc8c';
    const shellBack = el(50, 76, 31, 22, shell) +
      pa('M22 70 L27 63 L33 66 L32 74 L25 76 Z', lite, '', 0) + pa('M78 70 L73 63 L67 66 L68 74 L75 76 Z', lite, '', 0) +
      pa('M24 84 L29 79 L34 82 L33 89 L27 90 Z', lite, '', 0) + pa('M76 84 L71 79 L66 82 L67 89 L73 90 Z', lite, '', 0);
    return shadow(26) + shellBack +
      std({
        c, belly: null, emote, head: [50, 41, 25, 22],
        bodyExtra: el(50, 80, 14, 14, belly, '', 2) + ln('M37 76 L63 76 M37 84 L63 84 M50 66 L50 94', 1.6, K, 'opacity=".35"'),
        faceO: { y: 42, dx: 10, my: 52, cdx: 15, cy: 49 },
        armO: { sx: 19, chin: [57, 60] },
      });
  },

  sheep: (o = {}) => {
    const { emote } = opt(o);
    const wool = o.color || '#fffdf7', fc = '#ffdcbf', leg = '#6b4a3a';
    const A = arms({ c: fc, emote, sx: 19, y: 79, chin: [57, 64] });
    return shadow() +
      el(41, 95, 6.5, 4, leg) + el(59, 95, 6.5, 4, leg) +
      cloud(50, 80, 15, 11, 10, 6.5, wool) + A.mid +
      el(26, 44, 9, 4.5, fc, rot(25, 26, 44)) + el(74, 44, 9, 4.5, fc, rot(-25, 74, 44)) +
      el(50, 46, 22, 21, fc) + hi(41, 36, 6, 3.5) +
      cloud(50, 27, 15, 6, 8, 6.5, wool) +
      face({ emote, y: 47, dx: 9.5, r: 4.6, mouth: 'cat', my: 57, cdx: 14, cy: 53 }) +
      pa('M48 53.5 L52 53.5 L50 55.6 Z', '#ff8fa3', '', 1.6) + A.top;
  },

  monkey: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#a86a3d', fc = '#f6d2a6';
    return shadow() + tube('M64 88 Q82 92 82 78 Q82 68 74 70 Q70 73 74 76', c, 4) +
      std({
        c, belly: fc, emote,
        ears: ci(20, 44, 9.5, c) + ci(20, 44, 5.2, fc, '', 0) + ci(80, 44, 9.5, c) + ci(80, 44, 5.2, fc, '', 0),
        headMark: ci(40.5, 42, 10.5, fc, '', 0) + ci(59.5, 42, 10.5, fc, '', 0) + el(50, 55, 15.5, 10.5, fc, '', 0) +
          pa('M44 18 Q48 10 54 14 Q50 14 50 19 Z', c, '', 2),
        faceO: { y: 42, dx: 9.5, my: 56, cdx: 16, cy: 51 },
        front: ci(47.5, 51, 1.1, K, '', 0) + ci(52.5, 51, 1.1, K, '', 0),
      });
  },

  dino: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#7ed36b', sp = '#ffb347';
    return shadow(24) + pa('M62 82 Q82 88 93 74 Q88 92 63 94 Z', c) +
      pa('M78 84 L81 77 L85 82 Z', sp, '', 2) +
      std({
        c, belly: '#fff0a8', emote,
        ears: pa('M29 25 L32 12 L39 21 Z', sp, '', 2) + pa('M42 19 L50 6 L58 19 Z', sp, '', 2) + pa('M71 25 L68 12 L61 21 Z', sp, '', 2),
        head: [50, 42, 29, 24],
        faceO: { y: 42, my: 54 },
        front: ci(46, 50, 1.1, K, '', 0) + ci(54, 50, 1.1, K, '', 0) +
          ci(66, 30, 2.2, '#5fb850', '', 0) + ci(71, 36, 1.6, '#5fb850', '', 0),
        armO: { s: 0.8, sx: 15, y: 75, chin: [57, 63] },
      });
  },

  robot: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#8fd0f2', metal = '#b9c4d8', dark = '#6f7c96';
    const A = arms({ c: metal, emote, sx: 19, y: 77, chin: [57, 63], paw: '#ffcf5a' });
    const blink = emote === 'surprised' ? '#ffcf5a' : '#ff6b6b';
    return shadow() +
      rr(36, 90, 11, 7, 3, dark) + rr(53, 90, 11, 7, 3, dark) +
      rr(31, 63, 38, 29, 10, c) + hi(38, 68, 4, 2.5) +
      rr(40, 70, 20, 14, 5, '#eaf7ff', '', 2) +
      ci(45, 77, 2.4, '#ff6b6b', '', 1.6) + ci(50, 77, 2.4, '#ffcf5a', '', 1.6) + ci(55, 77, 2.4, '#6ee07a', '', 1.6) +
      A.mid +
      ln('M50 18 L50 8', 2.5) + ci(50, 6.5, 4.2, blink) + hi(48.6, 5.2, 1.4, 1, 0.7) +
      rr(15, 33, 8, 16, 3, '#ffcf5a') + rr(77, 33, 8, 16, 3, '#ffcf5a') +
      rr(20, 17, 60, 48, 18, c) + hi(31, 24, 7, 3) +
      rr(27, 26, 46, 32, 13, '#eaf7ff', '', 2) +
      face({ emote, y: 40, dx: 10, r: 4.8, my: 48.5, cdx: 16, cy: 47 }) + A.top;
  },

  grandma: (o = {}) => {
    const { emote } = opt(o);
    const skin = '#f2c6a2', hair = '#dcd8e4', dress = o.color || '#b48ae0', apron = '#fffaf2';
    const A = arms({ c: dress, emote, sx: 18, y: 77, chin: [57, 65], paw: skin });
    const glasses = ci(39, 47, 7.5, '#fff', 'fill-opacity=".25"', 2) + ci(61, 47, 7.5, '#fff', 'fill-opacity=".25"', 2) +
      ln('M46.5 46 Q50 44 53.5 46', 2);
    return shadow() +
      el(42, 95, 7, 4, '#8a5a8a') + el(58, 95, 7, 4, '#8a5a8a') +
      pa('M36 65 Q30 84 30 92 Q50 97 70 92 Q70 84 64 65 Z', dress) +
      pa('M40 70 Q38 84 39 92 Q50 94 61 92 Q62 84 60 70 Z', apron, '', 2) +
      pa('M45 80 L55 80 L55 86 Q50 88 45 86 Z', '#ffd0dc', '', 1.8) +
      ln('M38 70 Q50 74 62 70', 2) +
      A.mid +
      ci(50, 14, 9.5, hair) + ln('M44 12 Q50 9 56 12', 1.6, K, 'opacity=".4"') +
      el(50, 44, 28, 24.5, skin) +
      pa('M21 44 Q19 17 50 17 Q81 17 79 44 Q75 31 62 28 Q55 31 50 26 Q45 31 38 28 Q25 31 21 44 Z', hair) +
      hi(36, 23, 7, 3, 0.45) +
      face({ emote, y: 47, dx: 11, r: 4.2, my: 56.5, cdx: 18, cy: 55, browC: '#9b93a8' }) + glasses +
      ci(50, 66.5, 1.6, '#fff', '', 1.2) + ci(45.5, 65.5, 1.6, '#fff', '', 1.2) + ci(54.5, 65.5, 1.6, '#fff', '', 1.2) +
      A.top;
  },

  baker: (o = {}) => {
    const { emote } = opt(o);
    const skin = '#c98d62', hair = '#5a3a28', coat = o.color || '#ffffff';
    const A = arms({ c: coat, emote, sx: 18, y: 78, chin: [57, 67], paw: skin });
    const tache = pa('M50 56 Q45 52.5 41 55 Q42 59 46 58 Q49 58 50 56 Q51 58 54 58 Q58 59 59 55 Q55 52.5 50 56 Z', hair, '', 1.8);
    return shadow() +
      el(42, 95, 7, 4, '#5a4a6a') + el(58, 95, 7, 4, '#5a4a6a') +
      pa('M35 66 Q31 82 33 92 Q50 96 67 92 Q69 82 65 66 Z', coat) +
      shade('M57 67 Q65 80 65 91 Q60 93 56 93 Q59 80 57 67 Z', 0.1) +
      ci(45, 77, 1.7, K, '', 0) + ci(45, 85, 1.7, K, '', 0) + ci(55, 77, 1.7, K, '', 0) + ci(55, 85, 1.7, K, '', 0) +
      pa('M40 66 L60 66 L50 75 Z', '#ff5a5a', '', 2) +
      A.mid +
      ci(21.5, 49, 4.5, skin) + ci(78.5, 49, 4.5, skin) +
      el(50, 47, 28, 23.5, skin) +
      pa('M23 40 Q24 30 50 30 Q76 30 77 40 Q66 35 50 36 Q34 35 23 40 Z', hair, '', 2) +
      // chef hat
      ci(35, 13, 9.5, '#fff') + ci(65, 13, 9.5, '#fff') + ci(50, 8, 11, '#fff') +
      ci(35, 13, 9.5, '#fff', '', 0) + ci(65, 13, 9.5, '#fff', '', 0) + ci(50, 8, 11, '#fff', '', 0) +
      rr(29, 15, 42, 12, 1, '#fff', '', 0) +
      rr(28, 22, 44, 11, 4, '#fff') + ln('M30 15 L30 22 M70 15 L70 22', 2.5) +
      shade('M30 30 L70 30 L70 32 L30 32 Z', 0.08) + hi(42, 6, 5, 2.5, 0.8) +
      face({ emote, y: 46.5, dx: 10.5, r: 4.6, my: 59, ms: 0.8, cdx: 18, cy: 53, browC: hair }) +
      (emote === 'surprised' ? '' : tache) + A.top;
  },

  ghost: (o = {}) => {
    const { emote } = opt(o);
    const c = o.color || '#fdfbff';
    const up = emote === 'surprised';
    const nubs = up
      ? el(20, 46, 5, 8, c, rot(-35, 20, 46)) + el(80, 46, 5, 8, c, rot(35, 80, 46))
      : el(20, 60, 5, 8, c, rot(55, 20, 60)) + el(80, 60, 5, 8, c, rot(-55, 80, 60));
    return shadow(17) + nubs +
      pa('M22 50 Q22 14 50 14 Q78 14 78 50 L78 84 Q73 93 66 87 Q60 81 55 88 Q50 94 45 88 Q40 81 34 87 Q27 93 22 84 Z', c) +
      `<path d="M66 20 Q78 30 78 50 L78 84 Q73 93 66 87 Q72 70 70 50 Q69 32 66 20 Z" fill="#9b8be0" opacity=".14"/>` +
      hi(36, 26, 7, 4.5, 0.9) +
      face({ emote, y: 44, dx: 10.5, r: 5, my: 54, cdx: 17, cy: 51 }) +
      (emote === 'thinking' ? el(60, 62, 5, 7.5, c, rot(-40, 60, 62)) : '');
  },
};
