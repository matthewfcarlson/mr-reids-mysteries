// Object / prop art library for Mr. Reid's Mysteries.
// Each entry: (opts) => inner SVG markup for viewBox 0 0 100 100, resting on the
// bottom edge (base y≈96), centered on x=50. opts.color recolours the main colour;
// opts.face === true adds a tiny happy face where it makes sense.
// No ids / gradients / filters / text: flat shapes + translucent overlays only.

const OL = '#4a3428';
const ST = `stroke="${OL}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
const st = (x) => (x.includes('stroke-width') ? ST.replace(' stroke-width="2.5"', '') : ST) + x;
const W = '#ffffff';
const n2 = (v) => Math.round(v * 10) / 10;

/** Lighten (amt>0) or darken (amt<0) a hex colour. Non-hex colours pass through. */
export function shade(hex, amt) {
  if (typeof hex !== 'string' || !/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return hex;
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h, 16);
  const t = amt < 0 ? 0 : 255, p = Math.min(1, Math.abs(amt));
  const m = (v) => Math.round(v + (t - v) * p);
  const r = m((n >> 16) & 255), g = m((n >> 8) & 255), b = m(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const col = (o, d) => (o && o.color) || d;
const op = (v) => (v < 1 ? ` opacity="${v}"` : '');

// Outlined primitives
const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${st(x)}/>`;
const C = (cx, cy, r, f, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${st(x)}/>`;
const E = (cx, cy, rx, ry, f, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${st(x)}/>`;
const R = (x, y, w, h, rx, f, xx = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${st(xx)}/>`;
// Flat (no outline) primitives
const FP = (d, f, o = 1, x = '') => `<path d="${d}" fill="${f}"${op(o)}${x}/>`;
const FC = (cx, cy, r, f, o = 1) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"${op(o)}/>`;
const FE = (cx, cy, rx, ry, f, o = 1, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"${op(o)}${x}/>`;
const FR = (x, y, w, h, rx, f, o = 1, xx = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${op(o)}${xx}/>`;
// Stroke-only line
const L = (d, w = 2.5, c = OL, o = 1, x = '') => `<path d="${d}" fill="none" fill-opacity="0" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op(o)}${x}/>`;
const G = (t, s) => `<g transform="${t}">${s}</g>`;
const rot = (a, x, y) => ` transform="rotate(${a} ${x} ${y})"`;
const EO = ' fill-rule="evenodd"';

/** Union of overlapping shapes with one clean outline: f(attrs) returns markup. */
const U = (f, fill) =>
  f(`fill="${fill}" stroke="${OL}" stroke-width="5" stroke-linejoin="round"`) + f(`fill="${fill}"`);
const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

/** Polygon with rounded corners (t = fraction of each edge used for the curve). */
const rp = (pts, t = 0.2) => {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i - 1 + n) % n], [x, y] = pts[i], [nx, ny] = pts[(i + 1) % n];
    const tt = Array.isArray(t) ? t[i % t.length] : t;
    d += `${i ? 'L' : 'M'}${n2(x + (px - x) * tt)} ${n2(y + (py - y) * tt)}Q${n2(x)} ${n2(y)} ${n2(x + (nx - x) * tt)} ${n2(y + (ny - y) * tt)}`;
  }
  return d + 'Z';
};
const starPts = (cx, cy, R0, r0, n = 5) => {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r0 : R0;
    p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return p;
};
const HEART = 'M50 94 C22 76 8 60 8 42 C8 27 19 18 31 18 C40 18 46 23 50 31 C54 23 60 18 69 18 C81 18 92 27 92 42 C92 60 78 76 50 94Z';

/** Tiny happy face. */
const face = (cx, cy, s = 1) =>
  FE(cx - 12 * s, cy + 4 * s, 3.6 * s, 2.3 * s, '#ff6f91', 0.55) +
  FE(cx + 12 * s, cy + 4 * s, 3.6 * s, 2.3 * s, '#ff6f91', 0.55) +
  FC(cx - 7 * s, cy, 2.8 * s, OL) + FC(cx + 7 * s, cy, 2.8 * s, OL) +
  FC(cx - 6 * s, cy - 1 * s, 0.9 * s, W) + FC(cx + 8 * s, cy - 1 * s, 0.9 * s, W) +
  L(`M${cx - 4 * s} ${cy + 4 * s} Q${cx} ${cy + 8.5 * s} ${cx + 4 * s} ${cy + 4 * s}`, 2.2 * s);
const maybeFace = (o, cx, cy, s) => (o && o.face === true ? face(cx, cy, s) : '');
const shine = (cx, cy, rx, ry, a = -30) => FE(cx, cy, rx, ry, W, 0.5, rot(a, cx, cy));

// ---------- bubble numerals (built from thick bands, unioned) ----------
const arcPts = (cx, cy, rx, ry, a0, a1, n = 28) => {
  const p = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return p;
};
const band = (pts, h, closed) => {
  const n = pts.length, A = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    const b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, [x, y] = pts[i];
    A.push(`${n2(x + nx * h)} ${n2(y + ny * h)}`);
    B.push(`${n2(x - nx * h)} ${n2(y - ny * h)}`);
  }
  return closed ? `M${A.join('L')}Z M${B.join('L')}Z` : `M${A.join('L')}L${B.reverse().join('L')}Z`;
};
const seg = (...pts) => pts.slice(1).map((p, i) => ({ pts: [pts[i], p] }));
const arc = (...a) => [{ pts: arcPts(...a) }];
const loop = (cx, cy, rx, ry) => [{ pts: arcPts(cx, cy, rx, ry, 0, 360, 40).slice(0, -1), closed: true }];
const numeral = (parts, k, h = 8.5) => {
  const shapes = (a) =>
    parts.map((pt) => {
      let s = `<path d="${band(pt.pts, h, pt.closed)}" ${a}${pt.closed ? EO : ''}/>`;
      if (!pt.closed) {
        const [x0, y0] = pt.pts[0], [x1, y1] = pt.pts[pt.pts.length - 1];
        s += `<circle cx="${n2(x0)}" cy="${n2(y0)}" r="${h}" ${a}/><circle cx="${n2(x1)}" cy="${n2(y1)}" r="${h}" ${a}/>`;
      }
      return s;
    }).join('');
  return U(shapes, k);
};
const D = {
  1: [...seg([40, 34], [53, 22], [53, 85]), ...seg([37, 85], [69, 85])],
  2: (() => { const a = arcPts(50, 40, 17, 17, 195, 395); return [{ pts: a }, ...seg(a[a.length - 1], [33, 85], [68, 85])]; })(),
  3: [...arc(50, 38, 15, 15, 200, 455), ...arc(50, 68, 17, 17, 265, 520)],
  4: seg([60, 85], [60, 22], [30, 66], [72, 66]),
  5: [...seg([67, 23], [37, 23], [35, 52]), ...arc(50, 65, 18, 18, 215, 492)],
  6: [...arc(66, 62, 34, 40, 265, 185), ...loop(50, 66, 18, 18)],
  7: seg([31, 23], [69, 23], [45, 85]),
  8: [...loop(50, 36, 15, 13.5), ...loop(50, 67, 18.5, 17.5)],
  9: [...loop(50, 41, 18, 18), ...arc(34, 38, 34, 47, 0, 80)],
};
const NUMCOL = { 1: '#ff5a5a', 2: '#ff9a3c', 3: '#ffc928', 4: '#5cbf4a', 5: '#2ec4b6', 6: '#4aa3ff', 7: '#9b6bff', 8: '#ff7eb6', 9: '#e05ad6', 10: '#5a8dff' };

// ---------- objects ----------
export const objects = {
  // ===== Food =====
  cookie: (o = {}) => {
    const k = col(o, '#e0a458');
    const chips = [[36, 46], [57, 54], [40, 72], [63, 78], [27, 61], [52, 38], [50, 86], [70, 63]]
      .map(([x, y], i) => FE(x, y, 4.6, 3.8, '#6b3e26', 1, rot(i * 40, x, y))).join('');
    return P('M67 32.6A34 34 0 1 0 80.8 47.6A7 7 0 0 1 75 39.5A7 7 0 0 1 67 32.6Z', k) +
      FE(36, 42, 9, 5, W, 0.25, rot(-35, 36, 42)) +
      (o.face ? FE(36, 46, 4.6, 3.8, '#6b3e26') + FE(63, 78, 4.6, 3.8, '#6b3e26') + face(50, 62, 1.1) : chips);
  },
  crumb: (o = {}) => {
    const k = col(o, '#e0a458');
    return P('M34 95 Q27 85 36 78 Q40 66 54 68 Q68 68 68 81 Q73 93 61 95Z', k) +
      FE(47, 81, 4, 3.2, '#6b3e26') + FE(59, 88, 2.8, 2.3, '#6b3e26') + FE(44, 73, 6, 2.5, W, 0.3) +
      C(22, 92, 3.5, k) + C(79, 91, 4, k) + C(74, 80, 2.5, k);
  },
  cake: (o = {}) => {
    const k = col(o, '#ff8fb6');
    return P('M18 56L18 88Q18 95 50 95Q82 95 82 88L82 56Z', '#ffe2a8') +
      FR(19.3, 71, 61.4, 6, 0, k) + FR(19.3, 77, 61.4, 2, 0, shade(k, -0.2), 0.5) +
      P('M16 56Q16 44 50 44Q84 44 84 56L84 60Q80 69 76 60Q72 71 66 60Q60 67 56 60Q50 71 44 60Q38 67 34 60Q28 71 24 60Q20 67 16 60Z', k) +
      FE(38, 50, 13, 3, W, 0.45) +
      L('M50 37Q52 28 61 23', 2.5) + C(50, 39, 7, '#e8283c') + FC(47.5, 36.5, 2, W, 0.8) +
      maybeFace(o, 50, 84, 0.9);
  },
  cupcake: (o = {}) => {
    const k = col(o, '#ff8fb6'), wr = '#7fd0ff';
    const spr = [[38, 52, '#ffd23f', 30], [56, 48, '#5cbf4a', -40], [46, 40, '#4aa3ff', 70], [62, 57, '#fff', 10], [40, 60, '#9b6bff', -20], [55, 34, '#ff5a5a', 50]]
      .map(([x, y, c, a]) => FR(x - 3, y - 1.2, 6, 2.4, 1.2, c, 1, rot(a, x, y))).join('');
    return P('M23 60L77 60L68 95L32 95Z', wr) +
      ['M36 62L40 93', 'M46 62L47.5 93', 'M54 62L52.5 93', 'M64 62L60 93'].map((d) => L(d, 2, OL, 0.25)).join('') +
      U((a) => `<ellipse cx="50" cy="58" rx="30" ry="9" ${a}/><ellipse cx="50" cy="46" rx="24" ry="10" ${a}/><ellipse cx="50" cy="34" rx="15" ry="8" ${a}/><circle cx="50" cy="26" r="6" ${a}/>`, k) +
      FE(40, 44, 8, 3, W, 0.4) + spr + C(50, 18, 6, '#e8283c') + FC(48, 16, 1.6, W, 0.8) +
      maybeFace(o, 50, 76, 0.8);
  },
  apple: (o = {}) => {
    const k = col(o, '#ff4b4b');
    return P('M48 34L46 17Q50 13 53 17L52 34Z', '#8a5a32') +
      P('M50 34C40 26 16 28 16 54C16 78 33 96 44 94C48 93 52 93 56 94C67 96 84 78 84 54C84 28 60 26 50 34Z', k) +
      P('M53 26Q62 12 76 17Q68 31 53 26Z', '#6cc04a') + shine(30, 50, 5, 10, 15) + maybeFace(o, 50, 62, 1.1);
  },
  banana: (o = {}) => {
    const k = col(o, '#ffd93b');
    return G('translate(0 6)',
      P('M17 31L19 20L27 22L26 33Z', '#8a6a32') +
      P('M18 28Q13 70 48 86Q73 97 89 70Q88 65 84 66Q69 82 50 74Q30 64 28 30Z', k) +
      L('M23 34Q24 66 50 80Q71 89 85 70', 2, OL, 0.3) + FP('M24 36Q24 56 36 68Q28 54 28 36Z', W, 0.45) +
      C(88, 68, 2.5, '#6b4a2a'));
  },
  carrot: (o = {}) => {
    const k = col(o, '#ff8c2b'), g = '#5cbf4a';
    return P('M50 34Q36 22 37 7Q50 17 50 34Z', g) + P('M50 34Q50 14 59 5Q63 22 50 34Z', g) + P('M50 34Q61 21 73 16Q71 31 50 34Z', g) +
      P('M33 36Q50 25 67 36Q63 66 52.5 93.5Q50 97 47.5 93.5Q37 66 33 36Z', k) +
      L('M39 49L46 49', 2.2, OL, 0.4) + L('M55 61L61 61', 2.2, OL, 0.4) + L('M42 72L48 72', 2.2, OL, 0.4) + L('M52 82L56 82', 2.2, OL, 0.4) +
      FP('M38 40Q40 58 46 74Q42 56 42 40Z', W, 0.4);
  },
  cheese: (o = {}) => {
    const k = col(o, '#ffcf3a'), h = shade(k, -0.22);
    return P('M10 62L88 62L88 94L10 94Z', k) + P('M10 62L64 30L88 62Z', shade(k, 0.3)) +
      FC(60, 50, 4, h) + FC(46, 54, 3, h) + FC(72, 55, 2.5, h) +
      (o.face ? FC(21, 86, 4, h) + FC(80, 74, 4.5, h) + face(50, 77, 1) : FC(27, 79, 6, h) + FC(52, 73, 4, h) + FC(70, 84, 5.5, h) + FC(44, 88, 2.8, h));
  },
  fish: (o = {}) => {
    const k = col(o, '#ff9a3c');
    return P('M66 72L90 52Q84 72 90 92Z', shade(k, -0.1)) + P('M32 54Q46 38 60 56Z', shade(k, -0.15)) +
      E(44, 72, 31, 22, k) +
      L('M50 56Q58 72 50 88', 3, shade(k, 0.45)) + L('M60 58Q67 72 60 86', 3, shade(k, 0.45)) +
      C(28, 68, 5.5, W) + FC(27, 68, 3, OL) + FC(26, 66.5, 1, W) + L('M14 77Q18 80 22 77', 2.2) +
      FE(38, 62, 8, 3, W, 0.4, rot(-15, 38, 62));
  },
  egg: (o = {}) => {
    const k = col(o, '#fff4dc');
    return P('M50 16C71 16 81 50 81 66C81 84 67 96 50 96C33 96 19 84 19 66C19 50 29 16 50 16Z', k) +
      FE(37, 44, 5, 11, W, 0.8, rot(20, 37, 44)) + FP('M24 78Q50 92 76 78Q70 92 50 93Q30 92 24 78Z', OL, 0.06) +
      maybeFace(o, 50, 66, 1.1);
  },
  pie: (o = {}) => {
    const k = col(o, '#e8384f'), cr = '#e8b060', cy = 56, ry = 12;
    const lat = [cy - 4.5, cy + 4.5].map((y) => { const w = 35 * Math.sqrt(1 - ((y - cy) / ry) ** 2) - 0.8; return R(n2(50 - w), y - 2.8, n2(2 * w), 5.6, 2.5, cr, ' stroke-width="1.6"'); }).join('') +
      [38, 62].map((x) => { const h = ry * Math.sqrt(1 - ((x - 50) / 35) ** 2) - 0.8; return R(x - 2.8, n2(cy - 1 - h), 5.6, n2(2 * h), 2.5, cr, ' stroke-width="1.6"'); }).join('');
    let crimp = '';
    for (let a = 8; a <= 172; a += 13.6) crimp += FC(n2(50 + 42 * Math.cos(a * Math.PI / 180)), n2(cy + 1 + 17 * Math.sin(a * Math.PI / 180)), 3.6, shade(cr, 0.3));
    return E(50, cy, 43, 17, cr) + E(50, cy - 1, 35, 12, k) + lat +
      P(`M7 ${cy}A43 17 0 0 0 93 ${cy}L84 91Q50 99 16 91Z`, shade(cr, -0.15)) + crimp +
      L('M20 84Q50 92 80 84', 2.5, W, 0.3);
  },
  icecream: (o = {}) => {
    const k = col(o, '#ff9ec4'), k2 = o.color ? shade(o.color, 0.4) : '#fff3c4';
    return P('M31 56L69 56L50 96Z', '#e8b06a') +
      ['M35 62L57 80', 'M43 58L62 72', 'M53 58L65 64', 'M65 62L43 80', 'M57 58L38 72', 'M47 58L35 64'].map((d) => L(d, 2, OL, 0.35)).join('') +
      C(50, 30, 16, k2) + FE(43, 24, 5, 3, W, 0.6) +
      P('M27 57Q22 42 35 36Q50 28 65 36Q78 42 73 57Q69 64 65 57Q61 66 55 58Q49 68 44 58Q38 65 34 57Q30 63 27 57Z', k) +
      FE(40, 44, 7, 3, W, 0.45) + C(50, 13, 5, '#e8283c') + FC(48.5, 11.5, 1.5, W, 0.8);
  },
  donut: (o = {}) => {
    const k = col(o, '#ff7eb6');
    let ic = '';
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2, rr = 29 + 2.6 * Math.sin(a * 7);
      ic += `${i ? 'L' : 'M'}${n2(50 + rr * Math.cos(a))} ${n2(62 + rr * Math.sin(a))}`;
    }
    const spr = [[50, 39, 0, '#ffd23f'], [67, 46, 50, '#4aa3ff'], [74, 64, 100, '#fff'], [64, 80, 20, '#5cbf4a'], [44, 84, 140, '#ffd23f'], [29, 74, 60, '#4aa3ff'], [28, 54, 120, '#fff'], [36, 42, 30, '#5cbf4a'], [56, 46, 80, '#fff'], [42, 49, 160, '#ff5a5a']]
      .map(([x, y, a, c]) => FR(x - 3, y - 1.2, 6, 2.4, 1.2, c, 1, rot(a, x, y))).join('');
    return P(circ(50, 62, 34) + circ(50, 62, 10), '#e8b06a', EO) +
      P(ic + 'Z' + circ(50, 62, 14), k, EO) + spr + FE(36, 48, 7, 3, W, 0.4, rot(-40, 36, 48));
  },
  strawberry: (o = {}) => {
    const k = col(o, '#ff4058');
    const seeds = [[38, 48], [50, 46], [62, 48], [32, 60], [44, 58], [56, 58], [68, 60], [38, 70], [50, 70], [62, 70], [44, 81], [56, 81], [50, 90]]
      .map(([x, y]) => FE(x, y, 1.6, 2.4, '#ffe066')).join('');
    return P('M50 96C29 90 14 64 18 46C22 32 40 32 50 36C60 32 78 32 82 46C86 64 71 90 50 96Z', k) +
      (o.face ? seeds.split('/>').filter((s, i) => i < 3 || i > 9).join('/>') + face(50, 64, 1) : seeds) +
      P('M48 30L47 14Q50 11 53 14L52 30Z', '#5c9a3a') +
      P('M28 38Q36 26 44 31Q50 20 56 31Q64 26 72 38Q61 42 50 39Q39 42 28 38Z', '#5cbf4a') + shine(29, 52, 3.5, 7, 20);
  },
  watermelon: (o = {}) => {
    const k = col(o, '#ff4f6a');
    const seeds = [[34, 46], [50, 50], [66, 46], [42, 62], [58, 62], [50, 76]]
      .map(([x, y]) => FE(x, y, 2, 3.2, '#3a2a22')).join('');
    return P('M7 34A43 62 0 0 0 93 34Z', '#4cae4c') + FP('M12 34A38 56 0 0 0 88 34Z', '#eaffd8') +
      FP('M16 34A34 50 0 0 0 84 34Z', k) + L('M7 34L93 34') + seeds + FP('M22 38Q30 56 42 66Q28 58 22 38Z', W, 0.3);
  },
  milk: (o = {}) => {
    const k = col(o, '#4aa3ff');
    return P('M58 44L76 36L76 87L58 95Z', '#dfe8f0') + P('M40 26L58 44L76 36L58 18Z', '#eef3f8') +
      P('M40 26L58 18L58 11L40 19Z', '#ffffff') +
      P('M22 95L22 44L40 26L58 44L58 95Z', '#ffffff') +
      FP('M23.3 58L56.7 58L56.7 82L23.3 82Z', k) + FP('M58.5 58L75 51L75 74L58.5 82Z', shade(k, -0.2)) +
      P('M40 61Q47 70 47 74Q47 79 40 79Q33 79 33 74Q33 70 40 61Z', W) +
      FC(30, 90, 2.5, OL, 0.15) + FC(49, 50, 3, k, 0.5);
  },
  honey: (o = {}) => {
    const k = col(o, '#f0a830');
    return G('rotate(18 62 40)', R(59, 4, 6, 40, 3, '#c98a4b') + C(62, 6, 4.5, '#c98a4b')) +
      P('M26 48C11 60 13 95 50 95C87 95 89 60 74 48Z', k) +
      R(22, 38, 56, 12, 6, shade(k, -0.18)) +
      P('M30 49L70 49Q70 56 66 53Q64 63 60 53Q56 58 52 53Q48 66 44 53Q40 58 37 53Q33 60 30 53Z', '#ffd23f', ' stroke-width="2"') +
      E(50, 74, 15, 11, '#fff3c4') + P(rp([[50, 67], [56, 70.5], [56, 77.5], [50, 81], [44, 77.5], [44, 70.5]], 0.15), '#ffd23f', ' stroke-width="2"') +
      FE(30, 66, 3.5, 8, W, 0.4, rot(15, 30, 66));
  },

  // ===== Toys / things =====
  ball: (o = {}) => {
    const k = col(o, '#ff5a5a'), k2 = o.color ? shade(o.color, 0.55) : '#ffd23f';
    return C(50, 62, 34, k) + P('M50 28Q31 62 50 96Q69 62 50 28Z', k2) +
      FP('M50 28Q22 40 18 58Q22 44 50 28Z', W, 0.3) + FE(33, 46, 5, 8, W, 0.55, rot(35, 33, 46)) + C(50, 62, 34, 'none');
  },
  balloon: (o = {}) => {
    const k = col(o, '#ff5a7a');
    return L('M50 80Q45 87 50 91Q54 94 51 97', 2) + P('M45.5 81L50 75L54.5 81Z', k) +
      P('M50 8C71 8 81 24 81 40C81 60 63 74 50 77C37 74 19 60 19 40C19 24 29 8 50 8Z', k) +
      FE(36, 30, 5, 10, W, 0.55, rot(25, 36, 30)) + FC(38, 46, 2.5, W, 0.4);
  },
  star: (o = {}) => {
    const k = col(o, '#ffd23f');
    return P(rp(starPts(50, 61, 42, 20), 0.18), k) + FP(rp(starPts(46, 55, 14, 7), 0.25), W, 0.35) + maybeFace(o, 50, 64, 1);
  },
  heart: (o = {}) => {
    const k = col(o, '#ff5a7a');
    return P(HEART, k) + FE(28, 38, 6, 9, W, 0.5, rot(35, 28, 38)) + maybeFace(o, 50, 52, 1.1);
  },
  key: (o = {}) => {
    const k = col(o, '#ffc93c');
    return G('translate(0 10)',
      P('M44 59L88 59Q92 64 88 69L86 69L86 82L78 82L78 69L72 69L72 78L64 78L64 69L44 69Z', k) +
      P(circ(28, 64, 20) + circ(28, 64, 8), k, EO) + FE(20, 54, 5, 3, W, 0.5, rot(-40, 20, 54)) + FR(50, 61, 30, 2.5, 1.2, W, 0.45));
  },
  present: (o = {}) => {
    const k = col(o, '#ff5a7a'), rb = '#ffd23f';
    return R(19, 50, 62, 45, 4, k) + R(44, 50, 12, 45, 0, rb) + R(14, 38, 72, 14, 4, shade(k, 0.12)) + R(44, 38, 12, 14, 0, rb) +
      P('M50 38C40 20 25 25 31 35C34 40 44 40 50 38Z', rb) + P('M50 38C60 20 75 25 69 35C66 40 56 40 50 38Z', rb) +
      C(50, 36, 5, rb) + FR(20, 40, 22, 3, 1.5, W, 0.4) + maybeFace(o, 31, 72, 0.8);
  },
  hat: (o = {}) => {
    const k = col(o, '#7d6bff');
    return P('M50 14L79 90Q50 99 21 90Z', k) +
      FC(45, 48, 4, '#ffd23f') + FC(58, 64, 4.5, '#ff5a7a') + FC(40, 76, 4.5, '#5cd6a0') + FC(53, 32, 3, W) + FC(64, 82, 3.5, W) + FC(33, 88, 2.5, '#ffd23f') +
      L('M23 89Q50 97 77 89', 5, W, 0.6) + C(50, 12, 7, '#ffd23f') + FP('M44 30L50 16L48 34Z', W, 0.35);
  },
  sock: (o = {}) => {
    const k = col(o, '#5cb8ff'), d = shade(k, -0.25);
    const S = 'M30 14L60 14L60 60L80 70C94 78 90 98 72 96L42 92C28 90 26 78 30 68Z';
    return P(S, k) + FR(31, 38, 28, 5, 0, shade(k, 0.45)) + FR(31, 49, 28, 5, 0, shade(k, 0.45)) +
      FP('M76 71C92 79 90 97 72 96L67 95.5Q75 84 76 71Z', d) + FP('M30.5 68C27 79 29 89 42 92Q38 80 30.5 68Z', d) +
      P(S, 'none') + R(27, 10, 36, 16, 4, W) + L('M35 13L35 23M42 13L42 23M49 13L49 23M56 13L56 23', 1.8, OL, 0.25);
  },
  teddy: (o = {}) => {
    const k = col(o, '#c98a4b'), l = shade(k, 0.4);
    return C(33, 21, 9, k) + C(67, 21, 9, k) + FC(33, 21, 4.5, l) + FC(67, 21, 4.5, l) +
      E(26, 68, 8, 13, k, rot(30, 26, 68)) + E(74, 68, 8, 13, k, rot(-30, 74, 68)) +
      E(50, 74, 24, 21, k) + FE(50, 77, 14, 12, l) +
      E(33, 88, 11, 8, k) + E(67, 88, 11, 8, k) + FE(33, 89, 5.5, 4, l) + FE(67, 89, 5.5, 4, l) +
      C(50, 37, 21, k) + E(50, 44, 10, 7.5, l) + FE(50, 40.5, 4, 3, OL) +
      FC(42, 34, 2.8, OL) + FC(58, 34, 2.8, OL) + FC(43, 33, 0.9, W) + FC(59, 33, 0.9, W) +
      L('M50 43.5L50 46', 2) + (o.face ? L('M46 46Q50 50 54 46', 2) + FE(36, 42, 3.5, 2.2, '#ff6f91', 0.55) + FE(64, 42, 3.5, 2.2, '#ff6f91', 0.55) : '');
  },
  book: (o = {}) => {
    const k = col(o, '#ff6b5b');
    const lines = [44, 52, 60, 68].map((y) => L(`M18 ${y}Q30 ${y - 4} 44 ${y + 1}M56 ${y + 1}Q70 ${y - 4} 82 ${y}`, 2, OL, 0.25)).join('');
    return P('M6 40L6 90Q30 86 50 94Q70 86 94 90L94 40Q70 36 50 44Q30 36 6 40Z', k) +
      P('M50 40Q32 27 11 33L11 85Q32 80 50 89Z', W) + P('M50 40Q68 27 89 33L89 85Q68 80 50 89Z', '#fffaf0') + lines +
      L('M50 40L50 89', 2.5);
  },
  flower: (o = {}) => {
    const k = col(o, '#ff7eb6'), g = '#5cbf4a';
    const pet = (a) => [0, 72, 144, 216, 288].map((t) => { const r = ((t - 90) * Math.PI) / 180; return `<circle cx="${n2(50 + 15 * Math.cos(r))}" cy="${n2(34 + 15 * Math.sin(r))}" r="12" ${a}/>`; }).join('');
    return R(46.5, 46, 7, 50, 3, g) + P('M50 82Q30 82 24 66Q42 63 50 82Z', g) + P('M50 72Q70 72 76 56Q58 53 50 72Z', g) +
      U(pet, k) + C(50, 34, 9, '#ffd23f') + FC(47, 31, 2.5, W, 0.6);
  },
  tree: (o = {}) => {
    const k = col(o, '#5cbf4a');
    return P('M41 96L44 62L56 62L59 96Z', '#a0673a') + L('M50 76L60 68', 4, '#a0673a') +
      U((a) => [[50, 28, 22], [29, 45, 18], [71, 45, 18], [38, 62, 16], [62, 62, 16], [50, 50, 20]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`).join(''), k) +
      FC(42, 22, 7, W, 0.25) + FC(26, 42, 5, W, 0.2) + FC(60, 46, 3.5, '#ff5a5a') + FC(36, 56, 3.5, '#ff5a5a') + FC(66, 30, 3.5, '#ff5a5a');
  },
  bush: (o = {}) => {
    const k = col(o, '#4fb54a');
    return U((a) => [[30, 72, 20], [50, 62, 24], [70, 72, 20], [17, 84, 12], [83, 84, 12]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`).join('') + `<rect x="17" y="72" width="66" height="23" ${a}/>`, k) +
      FC(44, 54, 7, W, 0.22) + FC(24, 68, 4.5, W, 0.2) +
      [[38, 72], [62, 66], [52, 84], [74, 82], [26, 86]].map(([x, y]) => FC(x, y, 3.2, '#ff7eb6') + FC(x, y, 1.2, '#ffd23f')).join('');
  },
  bone: (o = {}) => {
    const k = col(o, '#fff4dc');
    return G('translate(0 4)', U((a) => [[20, 60], [20, 80], [80, 60], [80, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" ${a}/>`).join('') + `<rect x="20" y="62" width="60" height="16" ${a}/>`, k) +
      FR(24, 64, 52, 3.5, 1.7, W, 0.8) + FR(24, 74, 52, 3, 1.5, OL, 0.08));
  },
  pawprint: (o = {}) => {
    const k = col(o, '#7a5236');
    return P('M50 58C62 58 77 72 77 82C77 92 67 95 59 93C55 92 45 92 41 93C33 95 23 92 23 82C23 72 38 58 50 58Z', k) +
      E(21, 49, 8, 10.5, k, rot(-22, 21, 49)) + E(38, 32, 8.5, 11.5, k, rot(-8, 38, 32)) +
      E(62, 32, 8.5, 11.5, k, rot(8, 62, 32)) + E(79, 49, 8, 10.5, k, rot(22, 79, 49)) +
      FE(44, 68, 6, 3, W, 0.2, rot(-20, 44, 68));
  },
  footprint: (o = {}) => {
    const k = col(o, '#7a5236');
    const tr = [[24, 40, 60], [32, 34, 66], [40, 32, 69], [48, 33, 67], [78, 41, 59], [86, 41, 59]].map(([y, a, b]) => L(`M${a + 2} ${y}L${b - 2} ${y}`, 3, W, 0.35)).join('');
    return G('rotate(8 50 54)', P('M50 9C69 9 75 30 73 46C71 58 64 63 64 72C64 87 60 96 50 96C40 96 36 87 36 74C36 62 27 52 27 40C27 22 36 9 50 9Z', k) + tr);
  },
  shoe: (o = {}) => {
    const k = col(o, '#ff5a5a');
    return P('M14 82L14 50Q14 42 22 42L40 42Q46 42 48 48L54 57Q72 59 85 65Q93 70 93 80L93 82Z', k) +
      FP('M70 60Q90 64 92 78L80 78Q80 66 70 60Z', W, 0.4) + FP('M16 72Q40 60 60 72Q40 66 16 76Z', W, 0.7) +
      L('M44 50L54 54M47 56L57 58', 2.5, W) + FR(14, 45, 6, 20, 3, shade(k, -0.25)) +
      R(10, 80, 86, 14, 7, W) + L('M18 88L88 88', 2, OL, 0.25);
  },
  crayon: (o = {}) => {
    const k = col(o, '#3fa9f5'), d = shade(k, -0.25);
    return P('M36 32L46 11Q50 5 54 11L64 32Z', k) + FP('M44.6 14L46 11Q50 5 54 11L55.4 14Z', d) +
      P('M34 32L66 32L66 91Q66 96 61 96L39 96Q34 96 34 91Z', k) +
      FR(35.3, 44, 29.4, 38, 0, d) + L('M38 52Q44 48 50 52Q56 56 62 52M38 74Q44 70 50 74Q56 78 62 74', 2.5, shade(k, 0.5)) +
      FR(37, 34, 4, 56, 2, W, 0.35) + L('M34 44L66 44M34 82L66 82', 2.5);
  },
  block: (o = {}) => {
    const k = col(o, '#ff5a5a');
    return P('M14 42L30 26L86 26L70 42Z', shade(k, 0.3)) + P('M70 42L86 26L86 80L70 96Z', shade(k, -0.22)) +
      P('M14 42L70 42L70 96L14 96Z', k) + R(20, 48, 44, 42, 5, 'none', ` stroke="${W}" stroke-opacity=".6" stroke-width="2.5"`) +
      P(rp(starPts(42, 70, 15, 7), 0.15), W) + FP(rp([[40, 31], [78, 31], [72, 37], [34, 37]], 0.2), W, 0.35);
  },
  car: (o = {}) => {
    const k = col(o, '#ff5a5a');
    return P('M8 72Q8 60 20 58L30 58L37 41Q39 36 45 36L66 36Q72 36 74 41L82 58Q92 60 92 72L92 80Q92 84 88 84L12 84Q8 84 8 80Z', k) +
      P('M41 56L46 42L55 42L55 56Z', '#bfe8ff', ' stroke-width="2"') + P('M59 42L67 42L74 56L59 56Z', '#bfe8ff', ' stroke-width="2"') +
      FR(12, 61, 30, 3, 1.5, W, 0.45) + FR(58, 62, 7, 2.5, 1.2, OL, 0.5) + FE(88, 66, 3, 4, '#ffe066') + FR(8, 70, 5, 6, 2, '#ff9a3c') +
      C(28, 84, 11, '#4a4a5a') + FC(28, 84, 4.5, '#cfd8e0') + C(72, 84, 11, '#4a4a5a') + FC(72, 84, 4.5, '#cfd8e0');
  },
  boat: (o = {}) => {
    const k = col(o, '#ff6b5b');
    return R(48, 12, 4, 56, 2, '#a0673a') + P('M52 9L64 13L52 17Z', '#ffd23f', ' stroke-width="2"') +
      P('M55 16L55 60L86 60Z', W) + P('M45 24L45 60L20 60Z', W) +
      P('M8 64L92 64Q87 80 74 92L26 92Q13 80 8 64Z', k) + FR(10, 66, 80, 4, 2, W, 0.6) +
      C(34, 77, 3.5, '#bfe8ff', ' stroke-width="2"') + C(50, 77, 3.5, '#bfe8ff', ' stroke-width="2"') + C(66, 77, 3.5, '#bfe8ff', ' stroke-width="2"') +
      P('M4 89Q14 83 24 89Q34 95 44 89Q54 83 64 89Q74 95 84 89Q90 85 96 89L96 96L4 96Z', '#6cc4ff');
  },
  train: (o = {}) => {
    const k = col(o, '#ff5a5a'), dk = '#4a4a5a';
    return C(72, 24, 6, W) + C(82, 13, 4.5, W) + P('M62 52L60 34L76 34L73 52Z', dk) +
      R(40, 50, 46, 30, 12, k) + FR(46, 54, 32, 3.5, 1.7, W, 0.45) + R(58, 49, 10, 31, 0, '#ffd23f', ' stroke-width="2"') +
      R(12, 34, 30, 46, 4, k) + R(8, 27, 38, 9, 4, shade(k, -0.25)) + R(18, 40, 18, 14, 3, '#bfe8ff') +
      C(88, 62, 4, '#ffe066') + R(8, 77, 84, 7, 3, dk) + P('M86 78L95 93L84 93Z', dk) +
      [24, 50, 72].map((x) => C(x, 86, 9, dk) + FC(x, 86, 3.5, '#ffd23f')).join('');
  },
  kite: (o = {}) => {
    const k = col(o, '#ff5a7a'), K = 'M50 6L79 37L50 70L21 37Z';
    return L('M50 70Q40 78 50 85Q60 92 52 97', 2) +
      P('M50 79L42 74L42 84Z', '#ffd23f', ' stroke-width="2"') + P('M50 79L58 74L58 84Z', '#ffd23f', ' stroke-width="2"') +
      P('M53 91L46 87L46 96Z', '#4aa3ff', ' stroke-width="2"') + P('M53 91L60 87L60 96Z', '#4aa3ff', ' stroke-width="2"') +
      P(K, k) + FP('M50 6L79 37L50 37Z', shade(k, 0.4)) + FP('M50 37L21 37L50 70Z', shade(k, 0.4)) +
      L('M50 8L50 68M23 37L77 37', 2) + P(K, 'none');
  },
  drum: (o = {}) => {
    const k = col(o, '#ff5a5a');
    const stick = (a) => G(`rotate(${a} 50 44)`, R(47, 6, 6, 38, 3, '#e8b06a') + C(50, 7, 5, '#f3d9a4'));
    return stick(-38) + stick(38) +
      P('M18 46L18 84Q18 94 50 94Q82 94 82 84L82 46Z', k) + L('M20 54L31 86L43 56L56 88L68 56L80 84', 2.5, W) +
      FP('M19.3 78Q19 86 50 87Q81 86 80.7 78L80.7 84Q80 92 50 92.7Q20 92 19.3 84Z', shade(k, -0.25)) +
      E(50, 46, 32, 10, '#fff6e6') + FE(42, 44, 12, 3, W, 0.8);
  },
  bell: (o = {}) => {
    const k = col(o, '#ffc93c');
    return P(circ(50, 13, 6) + circ(50, 13, 2.8), k, EO) + C(50, 89, 6, shade(k, -0.3)) +
      P('M50 17C32 17 26 32 26 50C26 66 22 74 14 81L86 81C78 74 74 66 74 50C74 32 68 17 50 17Z', k) +
      R(10, 78, 80, 10, 5, shade(k, -0.12)) + FP('M36 30Q32 44 33 62Q28 46 36 30Z', W, 0.55) + FR(14, 80, 30, 3, 1.5, W, 0.4);
  },
  cup: (o = {}) => {
    const k = col(o, '#4aa3ff');
    return P(ell(71, 64, 15, 16) + ell(71, 64, 7, 8), k, EO) +
      P('M20 40L72 40L72 86Q72 95 62 95L30 95Q20 95 20 86Z', k) + E(46, 40, 26, 6, shade(k, 0.25)) + FE(46, 41, 21, 3.8, '#8b5a3c') +
      P('M46 76C38 70 35 64 39 60C42 57 45 59 46 62C47 59 50 57 53 60C57 64 54 70 46 76Z', W, ' stroke-width="2"') +
      FR(25, 48, 5, 38, 2.5, W, 0.35);
  },
  umbrella: (o = {}) => {
    const k = col(o, '#ff5a7a'), h = '#a0673a';
    return P('M47 54L53 54L53 86A9 9 0 0 1 35 86L35 82L41 82L41 86A3 3 0 0 0 47 86Z', h) +
      R(48, 6, 4, 9, 2, h) +
      P('M10 54C10 28 30 12 50 12C70 12 90 28 90 54Q80 46 70 54Q60 46 50 54Q40 46 30 54Q20 46 10 54Z', k) +
      FP('M50 12Q38 30 36 50Q43 46 50 54Q57 46 64 50Q62 30 50 12Z', shade(k, 0.35)) +
      L('M50 13Q32 26 30 53M50 13Q68 26 70 53', 2, OL, 0.4) + FP('M22 38Q26 24 38 18Q28 28 26 40Z', W, 0.45);
  },
  magnifier: (o = {}) => {
    const k = col(o, '#ff8c2b');
    return G('translate(2 6)',
      G('rotate(-45 42 42)', R(36, 70, 12, 36, 6, '#a0673a') + R(35, 66, 14, 8, 3, shade(k, -0.2))) +
      FC(42, 42, 21, '#bfe8ff', 0.5) + P(circ(42, 42, 28) + circ(42, 42, 21), k, EO) +
      L('M28 40Q29 31 37 28', 4, W, 0.8) + FC(26, 47, 2, W, 0.8));
  },
  letter: (o = {}) => {
    const k = col(o, '#fff6e0');
    return R(10, 36, 80, 58, 6, k) + L('M13 91L42 65M87 91L58 65', 2.5, OL, 0.6) +
      P('M11 38Q12 36 16 36L84 36Q88 36 89 38L55 66Q50 70 45 66Z', shade(k, -0.07)) +
      P('M50 74C42 68 39 62 43 58C46 55 49 57 50 60C51 57 54 55 57 58C61 62 58 68 50 74Z', '#ff4b6b', ' stroke-width="2"');
  },
  map: (o = {}) => {
    const k = col(o, '#f3d9a4'), d = shade(k, -0.15);
    return R(9, 18, 13, 78, 6.5, d) + R(78, 18, 13, 78, 6.5, d) +
      P('M18 24Q50 20 82 24L82 90Q50 94 18 90Z', k) +
      FP('M25 48L32 34L39 48Z', '#5cbf4a') + FP('M33 48L40 38L47 48Z', '#4fa44a') + FC(70, 74, 6, '#6cc4ff', 0.7) +
      `<path d="M28 80Q36 60 50 66Q64 72 60 52Q58 42 66 38" fill="none" fill-opacity="0" stroke="#c0392b" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round"/>` +
      L('M64 30L74 40M74 30L64 40', 4.5, '#e8283c') + C(15.5, 22, 3, d) + C(84.5, 22, 3, d);
  },
  treasure: (o = {}) => {
    const k = col(o, '#b8743a'), g = '#ffd23f', m = '#e8a830';
    return P('M18 54L22 26Q50 16 78 26L82 54Z', shade(k, -0.25)) + FP('M26 50L29 30Q50 23 71 30L74 50Z', shade(k, -0.45)) +
      U((a) => [[30, 52, 9], [44, 46, 11], [58, 46, 10], [70, 52, 9], [51, 39, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`).join(''), g) +
      FC(40, 42, 3.5, W, 0.6) + FC(60, 40, 2.5, W, 0.6) + C(56, 50, 3.5, '#ff4b6b', ' stroke-width="2"') + C(36, 50, 3, '#4aa3ff', ' stroke-width="2"') +
      R(14, 54, 72, 40, 6, k) + R(24, 54, 9, 40, 0, m) + R(67, 54, 9, 40, 0, m) + FR(15.3, 62, 69.4, 3, 0, OL, 0.15) +
      R(43, 60, 14, 15, 3, g) + FC(50, 66, 2.2, OL) + FR(49.2, 66, 1.6, 5, 0.8, OL);
  },
  lamp: (o = {}) => {
    const k = col(o, '#ffb347');
    return R(46, 54, 8, 30, 3, '#a0673a') + P('M25 95Q25 82 50 82Q75 82 75 95Z', '#a0673a') +
      L('M64 56L64 68', 2) + C(64, 70, 2.5, '#ffd23f', ' stroke-width="2"') +
      P('M28 18L72 18L84 56L16 56Z', k) + FP('M23 38L77 38L80 46L20 46Z', W, 0.4) + FP('M34 22L40 22L32 52L24 52Z', W, 0.3);
  },
  clock: (o = {}) => {
    const k = col(o, '#ff5a5a'), dk = '#4a4a5a';
    return C(27, 28, 10, k) + C(73, 28, 10, k) + R(45, 20, 10, 8, 3, dk) +
      P('M26 80L18 95L29 95L35 85Z', dk) + P('M74 80L82 95L71 95L65 85Z', dk) +
      C(50, 58, 32, k) + C(50, 58, 24, W) + [[50, 38], [70, 58], [50, 78], [30, 58]].map(([x, y]) => FC(x, y, 2.5, OL)).join('') +
      L('M50 58L50 44', 3.5) + L('M50 58L61 63', 3.5) + FC(50, 58, 3, k) + FE(34, 40, 6, 3, W, 0.4, rot(-40, 34, 40));
  },
  pillow: (o = {}) => {
    const k = col(o, '#9fd8ff');
    return P('M10 46Q50 36 90 46Q96 70 90 92Q50 100 10 92Q4 70 10 46Z', k) +
      `<path d="M17 52Q50 44 83 52Q88 70 83 87Q50 93 17 87Q12 70 17 52Z" fill="none" fill-opacity="0" stroke="${W}" stroke-width="2" stroke-dasharray="4 4" opacity=".8"/>` +
      FE(36, 58, 12, 4, W, 0.4, rot(-6, 36, 58)) + C(50, 70, 3, shade(k, -0.25), ' stroke-width="2"');
  },
  blanket: (o = {}) => {
    const k = col(o, '#ff8fb6');
    const st = (y, h) => FR(32, y, 6, h, 0, W, 0.4) + FR(60, y, 6, h, 0, W, 0.4);
    return R(14, 76, 72, 20, 9, shade(k, -0.15)) + st(77.3, 17.4) + R(10, 60, 80, 20, 9, k) + st(61.3, 17.4) +
      R(16, 44, 68, 20, 9, shade(k, 0.15)) + st(45.3, 17.4) + FR(20, 47, 30, 3, 1.5, W, 0.5);
  },
  bucket: (o = {}) => {
    const k = col(o, '#ff5a5a');
    return P('M24 44A26 30 0 0 1 76 44L72 44A22 26 0 0 0 28 44Z', '#9aa4b0') +
      P('M20 44L80 44L72 95L28 95Z', k) + R(16, 37, 68, 11, 5.5, shade(k, 0.18)) +
      P(rp(starPts(50, 70, 11, 5), 0.15), '#ffd23f', ' stroke-width="2"') + FP('M25 50L31 50L35 90L32 90Z', W, 0.35);
  },
  shovel: (o = {}) => {
    const k = col(o, '#4aa3ff'), h = '#ffd23f';
    return R(46, 14, 8, 46, 3, h) + R(35, 6, 30, 11, 5.5, h) +
      P('M29 60L71 60L71 77Q71 92 50 96Q29 92 29 77Z', k) + R(42, 54, 16, 10, 3, shade(k, -0.2)) +
      L('M50 66L50 88', 3, shade(k, -0.25), 0.7) + FP('M33 64L38 64L38 82L33 78Z', W, 0.35);
  },
  shell: (o = {}) => {
    const k = col(o, '#ffb0a0');
    return P('M41 84L32 95L68 95L59 84Z', shade(k, -0.12)) +
      P('M50 92L15 56Q10 40 21 31Q28 21 39 21Q50 13 61 21Q72 21 79 31Q90 40 85 56Z', k) +
      ['M50 89L22 40', 'M50 89L35 26', 'M50 89L50 20', 'M50 89L65 26', 'M50 89L78 40'].map((d) => L(d, 2.2, OL, 0.35)).join('') +
      FP('M26 36Q32 28 40 26Q32 32 30 40Z', W, 0.5);
  },
  sandcastle: (o = {}) => {
    const k = col(o, '#f2c46d'), d = shade(k, -0.35);
    const r = (x, y, w, h, a) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`;
    return R(49, 2, 3, 18, 1.5, '#a0673a', ' stroke-width="2"') + P('M52 3L64 7L52 11Z', '#ff5a5a', ' stroke-width="2"') +
      U((a) => r(16, 56, 68, 39, a) + r(10, 36, 24, 59, a) + r(66, 36, 24, 59, a) + r(37, 24, 26, 40, a) +
        r(10, 29, 6, 8, a) + r(19, 29, 6, 8, a) + r(28, 29, 6, 8, a) + r(66, 29, 6, 8, a) + r(75, 29, 6, 8, a) + r(84, 29, 6, 8, a) +
        r(37, 17, 6, 8, a) + r(47, 17, 6, 8, a) + r(57, 17, 6, 8, a), k) +
      FP('M42 95L42 82Q42 74 50 74Q58 74 58 82L58 95Z', d) + FR(19, 48, 6, 8, 3, d) + FR(75, 48, 6, 8, 3, d) + FR(47, 36, 6, 9, 3, d) +
      [[24, 70], [30, 84], [70, 70], [76, 86], [62, 60], [38, 62]].map(([x, y]) => FC(x, y, 1.4, d, 0.6)).join('');
  },
  snowman: (o = {}) => {
    const k = col(o, '#ff5a5a'), dk = '#4a4a5a', tw = '#8a5a32';
    return L('M30 70L13 57M18 61L13 65M70 70L87 57M82 61L87 65', 3, tw) +
      C(50, 74, 22, W) + C(50, 41, 16, W) + R(37, 8, 26, 20, 3, dk) + R(31, 25, 38, 6, 3, dk) + FR(38, 21, 24, 4, 0, k) +
      FC(44, 39, 2.4, OL) + FC(56, 39, 2.4, OL) + P('M50 43L64 46L50 48Z', '#ff8c2b', ' stroke-width="2"') +
      (o.face ? [44, 47, 50, 53, 56].map((x, i) => FC(x, 51 + (i % 4 ? 1.5 : 0), 1.2, OL)).join('') : '') +
      R(33, 54, 34, 8, 4, k) + P('M57 58L64 76L56 77L52 60Z', k) + FC(50, 72, 2.5, OL) + FC(50, 82, 2.5, OL) +
      FE(40, 66, 6, 3, '#cfe6ff', 0.6);
  },
  mitten: (o = {}) => {
    const k = col(o, '#4aa3ff');
    return P('M32 96L32 64C22 62 14 52 16 44C18 36 28 36 32 44L32 34C32 10 72 10 72 34L72 96Z', k) +
      R(28, 78, 48, 18, 5, W) + L('M36 81L36 93M44 81L44 93M52 81L52 93M60 81L60 93M68 81L68 93', 2, OL, 0.2) +
      P('M54 62C46 56 43 50 47 46C50 43 53 45 54 48C55 45 58 43 61 46C65 50 62 56 54 62Z', W, ' stroke-width="2"') +
      FP('M40 26Q46 18 56 18Q46 22 42 32Z', W, 0.45);
  },
  scarf: (o = {}) => {
    const k = col(o, '#ff5a5a'), s = shade(k, 0.55);
    return P(ell(50, 32, 32, 17) + ell(50, 30, 19, 7), shade(k, -0.12), EO) +
      P('M54 42L66 84L52 87L44 44Z', shade(k, -0.08)) + FP('M59 62L62.5 74L54 76L51 64Z', s) +
      P('M38 44L30 88L46 89L52 44Z', k) + FP('M34.5 64L33 74L47 75L48.5 65Z', s) +
      L('M33 89L32 95M38 89L38 95M43 89L44 95M55 87L56 93M60 86L62 92M64 85L67 90', 2.5, k) +
      FP('M22 26Q30 18 44 16Q30 22 26 32Z', W, 0.35);
  },
  leaf: (o = {}) => {
    const k = col(o, '#6cc04a');
    return L('M20 86L10 96', 4, '#8a5a32') + P('M18 88C14 50 40 16 88 12C88 56 60 88 18 88Z', k) +
      L('M21 85Q46 56 80 20', 2.5, shade(k, -0.35)) +
      L('M38 64L36 48M52 50L52 34M64 38L66 26M44 58L58 60M56 46L70 46', 2, shade(k, -0.35), 0.8) +
      FP('M30 66Q34 40 60 24Q40 40 34 66Z', W, 0.3);
  },
  acorn: (o = {}) => {
    const k = col(o, '#c98a4b'), cap = shade(k, -0.35);
    return R(47, 12, 6, 16, 3, cap) + P('M28 50L72 50C72 74 60 94 50 96C40 94 28 74 28 50Z', k) +
      P('M22 52C22 32 36 24 50 24C64 24 78 32 78 52Q50 58 22 52Z', cap) +
      L('M30 40L38 48M40 32L52 44M54 30L64 42M66 34L72 42M32 46L42 34M46 48L58 32M62 48L70 38', 1.8, W, 0.3) +
      FP('M34 60Q36 76 46 88Q38 76 38 60Z', W, 0.45);
  },
  mushroom: (o = {}) => {
    const k = col(o, '#ff4b4b');
    return P('M36 58L64 58Q69 80 64 95L36 95Q31 80 36 58Z', '#fff4dc') + FP('M40 62L44 62Q42 78 44 92L40 92Q37 78 40 62Z', W, 0.7) +
      P('M10 60C10 31 30 15 50 15C70 15 90 31 90 60Q50 68 10 60Z', k) +
      FC(32, 40, 6, W) + FC(56, 28, 5, W) + FC(66, 48, 7, W) + FC(46, 52, 4, W) + FC(20, 54, 3, W) + FC(80, 56, 3, W) + FC(42, 26, 2.5, W);
  },
  rock: (o = {}) => {
    const k = col(o, '#a8a39a');
    return P('M10 95C8 75 18 58 32 52C38 40 60 37 71 47C85 51 93 74 90 95Z', k) +
      FP('M30 56C38 44 58 41 68 50Q50 46 34 60Z', W, 0.35) + L('M58 66L64 74L60 82', 2.2, OL, 0.4) +
      [[30, 76], [42, 86], [74, 70], [78, 86], [50, 72]].map(([x, y]) => FC(x, y, 2, shade(k, -0.3))).join('');
  },
  puddle: (o = {}) => {
    const k = col(o, '#6cc4ff');
    return P('M8 84C8 72 26 70 38 73C48 64 74 66 84 74C96 78 94 95 80 95L20 95C10 95 8 90 8 84Z', k) +
      FP('M20 82C22 76 34 76 40 79C48 72 66 73 74 78Q60 76 48 80Q36 84 20 82Z', W, 0.45) +
      `<ellipse cx="56" cy="86" rx="12" ry="3.5" fill="none" fill-opacity="0" stroke="${W}" stroke-width="2" opacity=".7"/>` +
      FE(24, 88, 4, 1.5, W, 0.6);
  },
  rainbow: () => {
    const cs = ['#ff5a5a', '#ff9a3c', '#ffd23f', '#5cbf4a', '#4aa3ff', '#9b6bff'];
    let s = '';
    const Ro = 44, Ri = 16, w = (Ro - Ri) / cs.length;
    cs.forEach((c, i) => {
      const a = Ro - i * w, b = a - w;
      s += FP(`M${50 - a} 86A${a} ${a} 0 0 1 ${50 + a} 86L${50 + b} 86A${b} ${b} 0 0 0 ${50 - b} 86Z`, c);
    });
    const cl = (x) => U((a) => `<circle cx="${x - 7}" cy="88" r="7" ${a}/><circle cx="${x + 1}" cy="84" r="9" ${a}/><circle cx="${x + 9}" cy="89" r="6" ${a}/><rect x="${x - 7}" y="88" width="16" height="7" ${a}/>`, W);
    return s + P(`M6 86A44 44 0 0 1 94 86L66 86A16 16 0 0 0 34 86Z`, 'none') + FP('M14 70Q24 46 50 42Q30 50 18 72Z', W, 0.3) + cl(12) + cl(86);
  },
  sun: (o = {}) => {
    const k = col(o, '#ffd23f'), ray = shade(k, -0.08);
    let rays = '';
    for (let i = 0; i < 10; i++) {
      const a = (i * 36 - 90) * Math.PI / 180, b = 0.22;
      const pt = (ang, r) => `${n2(50 + r * Math.cos(ang))} ${n2(52 + r * Math.sin(ang))}`;
      rays += P(`M${pt(a - b, 27)}L${pt(a, 43)}L${pt(a + b, 27)}Z`, i % 2 ? shade(k, -0.2) : ray);
    }
    return rays + C(50, 52, 27, k) + FE(40, 42, 8, 4, W, 0.45, rot(-35, 40, 42)) + maybeFace(o, 50, 54, 1.2);
  },
  moon: (o = {}) => {
    const k = col(o, '#ffe680');
    return P('M54.5 18.3A38 38 0 1 0 85.9 68.4A30 30 0 1 1 54.5 18.3Z', k) +
      FC(30, 72, 4, shade(k, -0.15)) + FC(42, 84, 2.5, shade(k, -0.15)) + FP('M30 36Q22 50 24 64Q18 48 30 36Z', W, 0.5) +
      maybeFace(o, 34, 56, 0.85);
  },
  cloud: (o = {}) => {
    const k = col(o, '#ffffff');
    return U((a) => [[30, 70, 18], [50, 57, 24], [72, 67, 18], [84, 82, 12], [16, 83, 12]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`).join('') + `<rect x="16" y="70" width="68" height="25" rx="2" ${a}/>`, k) +
      FP('M14 90Q50 96 86 88L84 93Q50 96 16 94Z', '#9fc9ef', 0.45) + FC(42, 48, 6, W, 0.8) + maybeFace(o, 50, 74, 1.1);
  },
  lightbulb: (o = {}) => {
    const k = col(o, '#ffe066');
    return P('M50 9C70 9 82 23 82 41C82 55 70 61 66 72L34 72C30 61 18 55 18 41C18 23 30 9 50 9Z', k) +
      L('M42 72L42 54Q46 46 50 54Q54 46 58 54L58 72', 2.2, '#ff9a3c') + FE(36, 30, 6, 10, W, 0.6, rot(35, 36, 30)) +
      R(34, 71, 32, 8, 3, '#c0c8d4') + R(36, 78, 28, 7, 3, '#a8b2c0') + R(38, 84, 24, 6, 3, '#c0c8d4') + P('M42 90L58 90L54 96L46 96Z', '#4a4a5a');
  },
  door: (o = {}) => {
    const k = col(o, '#ff8c42'), d = shade(k, -0.15);
    return P('M17 96L17 39A33 33 0 0 1 83 39L83 96Z', shade(k, -0.3)) + P('M23 96L23 40A27 27 0 0 1 77 40L77 96Z', k) +
      FR(31, 48, 16, 20, 3, d) + FR(53, 48, 16, 20, 3, d) + FR(31, 73, 16, 18, 3, d) + FR(53, 73, 16, 18, 3, d) +
      C(50, 30, 6.5, '#bfe8ff', ' stroke-width="2"') + C(70, 70, 3.5, '#ffd23f', ' stroke-width="2"') + R(11, 92, 78, 5, 2, '#c9b8a0');
  },
  window: (o = {}) => {
    const k = col(o, '#4aa3ff');
    const pane = (x, y, w, h) => R(x, y, w, h, 2, '#bfe8ff', ' fill-opacity=".85" stroke-width="2"') + L(`M${x + 5} ${y + h - 6}L${x + w - 8} ${y + 5}`, 3, W, 0.7);
    return R(15, 12, 70, 74, 6, k) + pane(22, 19, 26, 30) + pane(52, 19, 26, 30) + pane(22, 53, 26, 27) + pane(52, 53, 26, 27) +
      FP('M22.5 19.5L36 19.5Q30 30 22.5 42Z', '#ff8fb6') + FP('M77.5 19.5L64 19.5Q70 30 77.5 42Z', '#ff8fb6') +
      R(9, 84, 82, 10, 4, shade(k, -0.22));
  },
  basket: (o = {}) => {
    const k = col(o, '#d39a52'), d = shade(k, -0.18);
    let weave = '';
    [60, 71, 82].forEach((y, r) => { for (let x = 20 + (r % 2) * 9; x < 70; x += 18) weave += FR(x, y, 9, 6, 2, W, 0.25); });
    return P('M22 52A28 36 0 0 1 78 52L72 52A22 30 0 0 0 28 52Z', d) +
      P('M14 52L86 52L78 95L22 95Z', k) + weave + L('M17 64L83 64M19 75L81 75M21 86L79 86', 2, OL, 0.25) + R(10, 46, 80, 10, 5, d);
  },
  nest: (o = {}) => {
    const k = col(o, '#a0673a'), eg = '#9fdcff';
    return E(36, 60, 9, 12, eg) + E(64, 60, 9, 12, eg) + E(50, 55, 9, 12, eg) + FE(47, 50, 2.5, 4, W, 0.7) +
      L('M10 64L4 58M90 64L97 59M22 88L14 92', 2.5, k) +
      P('M8 63Q50 73 92 63C92 85 74 96 50 96C26 96 8 85 8 63Z', k) +
      L('M14 70Q40 82 86 70M16 80Q50 90 82 78M24 72L44 90M56 76L72 90M70 72L52 92M36 76L22 86', 2, shade(k, -0.35), 0.6) +
      L('M18 74Q50 84 84 72', 2, shade(k, 0.35), 0.8);
  },
  feather: (o = {}) => {
    const k = col(o, '#7ac6ff');
    return P('M28 94C24 64 40 26 78 8C84 40 66 78 28 94Z', k) + FP('M78 8C82 22 78 34 70 44Q66 26 78 8Z', W, 0.35) +
      L('M38 72L30 64M46 60L36 50M54 48L46 36M62 36L56 24M42 74L54 74M52 62L64 60M60 48L70 44', 2, shade(k, -0.35), 0.6) +
      L('M22 97Q42 56 76 12', 3, shade(k, -0.45));
  },
  bubble: (o = {}) => {
    const k = col(o, '#8fd8ff');
    return C(50, 59, 36, k, ' fill-opacity=".35"') + FP('M60 88Q80 80 84 62Q82 82 62 92Z', '#ff8fd0', 0.45) +
      L('M27 46Q31 31 46 27', 5, W, 0.9) + FC(68, 38, 4, W, 0.9);
  },
  spoon: (o = {}) => {
    const k = col(o, '#cfd8e0');
    return P('M46 50L54 50L56 88Q56 96 50 96Q44 96 44 88Z', k) + E(50, 30, 18, 24, k) +
      FE(50, 32, 12.5, 17.5, shade(k, -0.1)) + FE(44, 24, 3.5, 8, W, 0.8, rot(15, 44, 24)) + FR(47.5, 60, 3, 28, 1.5, W, 0.6);
  },
  bowl: (o = {}) => {
    const k = col(o, '#4aa3ff');
    return R(33, 86, 34, 9, 4, shade(k, -0.2)) + P('M8 54L92 54C92 78 74 91 50 91C26 91 8 78 8 54Z', k) +
      E(50, 54, 42, 9, shade(k, 0.2)) + FE(50, 55, 36, 6, shade(k, -0.3)) +
      [[26, 68], [42, 74], [58, 74], [74, 68], [50, 84], [34, 82], [66, 82]].map(([x, y]) => FC(x, y, 3, W, 0.75)).join('');
  },
  toothbrush: (o = {}) => {
    const k = col(o, '#4aa3ff');
    return G('translate(0 6)',
      R(64, 62, 27, 15, 2, W) + L('M69 64L69 76M74 64L74 76M79 64L79 76M84 64L84 76', 2, '#7fd0ff') +
      P('M62 62Q60 54 68 54Q71 45 80 49Q90 48 92 56Q94 62 89 62Z', W) + FP('M66 58Q72 52 80 54Q88 52 90 58Q80 56 72 59Z', '#7fd8ff') +
      R(8, 77, 66, 11, 5.5, k) + R(60, 75, 34, 14, 6, k) + FR(14, 79, 40, 3, 1.5, W, 0.4) + FE(28, 84, 8, 2, shade(k, -0.3), 0.5));
  },
  bath: (o = {}) => {
    const k = col(o, '#7cc8ff');
    return U((a) => [[24, 44, 9], [36, 38, 11], [50, 42, 10], [64, 38, 12], [76, 44, 9], [44, 30, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`).join(''), W) +
      C(82, 24, 4, '#e6f6ff') + C(18, 28, 3, '#e6f6ff') + FC(34, 34, 3, '#bfe8ff', 0.7) +
      E(60, 42, 9, 6, '#ffd23f') + C(66, 33, 5.5, '#ffd23f') + P('M71 33L77 34.5L71 36Z', '#ff8c2b', ' stroke-width="1.8"') + FC(67, 31.5, 1.3, OL) +
      P('M21 84L30 84L28 95L22 95Z', '#ffc93c') + P('M79 84L70 84L72 95L78 95Z', '#ffc93c') +
      P('M12 52L88 52C88 76 78 87 64 87L36 87C22 87 12 76 12 52Z', k) + R(6, 46, 88, 10, 5, shade(k, 0.3)) +
      FP('M18 60Q20 76 32 82Q24 72 22 60Z', W, 0.4);
  },
  bed: (o = {}) => {
    const k = col(o, '#4aa3ff'), wd = '#a0673a';
    return R(6, 28, 14, 68, 5, wd) + R(82, 50, 12, 46, 5, wd) + R(16, 72, 68, 10, 3, shade(wd, 0.15)) +
      R(16, 58, 68, 15, 5, W) + E(30, 52, 13, 8, W) + R(36, 52, 50, 24, 6, k) + FR(37.3, 53.3, 47.4, 6, 4, W, 0.4) +
      FC(50, 68, 2.5, W, 0.8) + FC(64, 66, 2.5, W, 0.8) + FC(76, 70, 2.5, W, 0.8) + FR(9, 32, 4, 30, 2, W, 0.3);
  },
  chair: (o = {}) => {
    const k = col(o, '#d9874a'), d = shade(k, -0.15);
    return R(24, 10, 8, 86, 4, k) + R(68, 10, 8, 86, 4, k) + R(24, 10, 52, 12, 5, k) +
      R(37, 21, 6, 33, 2, d) + R(47, 21, 6, 33, 2, d) + R(57, 21, 6, 33, 2, d) +
      R(22, 63, 8, 33, 3, d) + R(70, 63, 8, 33, 3, d) + R(18, 53, 64, 12, 5, shade(k, 0.15)) + FR(22, 55, 40, 3, 1.5, W, 0.4);
  },
  table: (o = {}) => {
    const k = col(o, '#c98a4b'), d = shade(k, -0.15);
    return R(14, 50, 9, 46, 3, d) + R(77, 50, 9, 46, 3, d) + R(12, 50, 76, 9, 2, shade(k, -0.25)) +
      R(6, 42, 88, 11, 5, k) + FR(12, 44, 50, 3, 1.5, W, 0.4) + L('M66 48L84 48', 2, OL, 0.25);
  },

  // ===== Shapes (flat, bold) =====
  circle: (o = {}) => C(50, 58, 38, col(o, '#ff5a5a')),
  square: (o = {}) => R(14, 24, 72, 72, 8, col(o, '#4aa3ff')),
  triangle: (o = {}) => P(rp([[50, 10], [93, 95], [7, 95]], 0.1), col(o, '#5cbf4a')),
  'shape-star': (o = {}) => P(rp(starPts(50, 60, 45, 21), 0.12), col(o, '#ffd23f')),
  'shape-heart': (o = {}) => P(HEART, col(o, '#ff7eb6')),
  diamond: (o = {}) => P(rp([[50, 5], [85, 51], [50, 96], [15, 51]], 0.1), col(o, '#9b6bff')),
  oval: (o = {}) => E(50, 65, 44, 30, col(o, '#ff9a3c')),
  rectangle: (o = {}) => R(6, 46, 88, 49, 7, col(o, '#2ec4b6')),
};

// Numbers n1..n10
for (let i = 1; i <= 9; i++) objects['n' + i] = (o = {}) => numeral(D[i], col(o, NUMCOL[i]));
objects.n10 = (o = {}) =>
  numeral([...seg([13, 34], [25, 22], [25, 85]), ...loop(65, 54, 19, 31)], col(o, NUMCOL[10]), 8);
