// Background scenes for Mr. Reid's Mysteries.
// Each function returns INNER svg markup for viewBox="0 0 1600 900".
// Floor / ground line sits at about y=620. Keep the middle band calm so
// characters and hidden items stand out. Outdoor scenes accept
// opts.time = 'night'. Indoor scenes with a window also show night outside.
// Flat shapes only: no ids, gradients, filters, masks, clipPaths or text.

const BR = '#4a3428';
const ol = (w = 4) => `stroke="${BR}" stroke-opacity=".35" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const isNight = o => !!o && o.time === 'night';
const rng = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const q = v => Math.round(v * 10) / 10;
const shadow = (x, y, rx, op = 0.12) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${q(rx * 0.12)}" fill="${BR}" opacity="${op}"/>`;

// ---------- sky bits ----------
function sparkle(x, y, r, fill = '#fff8d6', op = 1) {
  return `<path d="M${x} ${q(y - r)}Q${x} ${y} ${q(x + r)} ${y}Q${x} ${y} ${x} ${q(y + r)}Q${x} ${y} ${q(x - r)} ${y}Q${x} ${y} ${x} ${q(y - r)}Z" fill="${fill}" opacity="${op}"/>`;
}

function stars(n, seed, y0 = 20, y1 = 400, x0 = 30, x1 = 1570) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = q(x0 + r() * (x1 - x0)), y = q(y0 + r() * (y1 - y0)), k = r();
    s += k < 0.28 ? sparkle(x, y, q(7 + r() * 8))
      : `<circle cx="${x}" cy="${y}" r="${q(1.8 + r() * 2.4)}" fill="#fff" opacity="${q(0.55 + r() * 0.45)}"/>`;
  }
  return s;
}

function cloud(x, y, s = 1, fill = '#fff', op = 0.95) {
  const k = v => q(v * s);
  return `<g fill="${fill}" opacity="${op}"><ellipse cx="${x}" cy="${q(y + k(22))}" rx="${k(125)}" ry="${k(34)}"/><circle cx="${q(x - k(58))}" cy="${q(y + k(6))}" r="${k(42)}"/><circle cx="${x}" cy="${q(y - k(16))}" r="${k(58)}"/><circle cx="${q(x + k(62))}" cy="${q(y + k(8))}" r="${k(40)}"/></g>`;
}

const sun = (x, y) => `<circle cx="${x}" cy="${y}" r="120" fill="#fff6c0" opacity=".3"/><circle cx="${x}" cy="${y}" r="92" fill="#fff3b0" opacity=".45"/><circle cx="${x}" cy="${y}" r="66" fill="#ffd84d"/><circle cx="${x - 20}" cy="${y - 20}" r="22" fill="#fff" opacity=".25"/>`;

const moon = (x, y) => `<circle cx="${x}" cy="${y}" r="110" fill="#fff7d0" opacity=".07"/><circle cx="${x}" cy="${y}" r="78" fill="#fff7d0" opacity=".1"/><circle cx="${x}" cy="${y}" r="52" fill="#fff4c8"/><circle cx="${x - 16}" cy="${y - 10}" r="10" fill="#eadfae" opacity=".8"/><circle cx="${x + 18}" cy="${y + 14}" r="7" fill="#eadfae" opacity=".8"/><circle cx="${x + 12}" cy="${y - 22}" r="5" fill="#eadfae" opacity=".8"/>`;

// ---------- landscape bits ----------
function hills(y, peaks, fill, op = 1, outline = false) {
  let x = -60, d = `M-60 900V${y}`;
  for (const [w, h] of peaks) {
    d += `C${q(x + w * 0.25)} ${y} ${q(x + w * 0.25)} ${y - h} ${q(x + w * 0.5)} ${y - h}C${q(x + w * 0.75)} ${y - h} ${q(x + w * 0.75)} ${y} ${x + w} ${y}`;
    x += w;
  }
  return `<path d="${d}V900Z" fill="${fill}" opacity="${op}"${outline ? ' ' + ol(4) : ''}/>`;
}

function ground(y, fill, amp = 12) {
  let d = `M-20 900V${y}`;
  for (let x = -20; x < 1620; x += 220) d += `Q${x + 110} ${y - amp} ${x + 220} ${y}`;
  return `<path d="${d}V900Z" fill="${fill}"/>`;
}

function blob(circles, fill, outline = true, w = 4) {
  let s = '';
  if (outline) s += `<g fill="${BR}" opacity=".35">${circles.map(([x, y, r]) => `<circle cx="${q(x)}" cy="${q(y)}" r="${q(r + w)}"/>`).join('')}</g>`;
  return s + `<g fill="${fill}">${circles.map(([x, y, r]) => `<circle cx="${q(x)}" cy="${q(y)}" r="${q(r)}"/>`).join('')}</g>`;
}

function tree(x, y, s = 1, leaf = '#6cc77a', outline = true) {
  const k = v => v * s;
  return `<rect x="${q(x - k(16))}" y="${q(y - k(130))}" width="${q(k(32))}" height="${q(k(130))}" rx="${q(k(12))}" fill="#b98157"${outline ? ' ' + ol(3) : ''}/>` +
    blob([[x, y - k(205), k(82)], [x - k(72), y - k(150), k(58)], [x + k(72), y - k(152), k(60)], [x - k(40), y - k(262), k(55)], [x + k(42), y - k(255), k(58)], [x, y - k(140), k(55)]], leaf, outline) +
    `<circle cx="${q(x - k(34))}" cy="${q(y - k(240))}" r="${q(k(30))}" fill="#fff" opacity=".18"/>`;
}

function pine(x, y, s = 1, col = '#4fae7a', snow = false, outline = true) {
  const k = v => q(v * s);
  let out = `<rect x="${q(x - k(13))}" y="${q(y - k(70))}" width="${k(26)}" height="${k(70)}" rx="${k(8)}" fill="#a8744d"${outline ? ' ' + ol(3) : ''}/>`;
  const tiers = [[k(105), y - k(55), y - k(185)], [k(85), y - k(135), y - k(255)], [k(62), y - k(205), y - k(320)]];
  for (const [w, bot, top] of tiers) {
    out += `<path d="M${x} ${q(top)}L${q(x + w)} ${q(bot)}Q${x} ${q(bot + k(22))} ${q(x - w)} ${q(bot)}Z" fill="${col}"${outline ? ' ' + ol(4) : ''}/>`;
    if (snow) {
      const h = bot - top;
      out += `<path d="M${x} ${q(top + 2)}L${q(x + w * 0.42)} ${q(top + h * 0.42)}Q${q(x + w * 0.2)} ${q(top + h * 0.5)} ${x} ${q(top + h * 0.4)}Q${q(x - w * 0.2)} ${q(top + h * 0.52)} ${q(x - w * 0.42)} ${q(top + h * 0.42)}Z" fill="#fff"/>`;
    }
  }
  return out;
}

function bush(x, y, s = 1, fill = '#6cc77a', outline = true) {
  const k = v => v * s;
  return blob([[x - k(48), y - k(30), k(40)], [x, y - k(52), k(50)], [x + k(50), y - k(28), k(40)]], fill, outline) +
    `<circle cx="${q(x - k(14))}" cy="${q(y - k(70))}" r="${q(k(16))}" fill="#fff" opacity=".18"/>`;
}

function flower(x, y, c = '#ff8fb1', s = 1) {
  const k = v => q(v * s);
  let out = `<path d="M${x} ${y}V${q(y - k(40))}" stroke="#5aa84a" stroke-width="${k(5)}" stroke-linecap="round"/>`;
  for (let a = 0; a < 360; a += 72) {
    const t = a * Math.PI / 180;
    out += `<circle cx="${q(x + Math.cos(t) * k(11))}" cy="${q(y - k(40) + Math.sin(t) * k(11))}" r="${k(9)}" fill="${c}"/>`;
  }
  return out + `<circle cx="${x}" cy="${q(y - k(40))}" r="${k(7)}" fill="#ffd94a"/>`;
}

function picket(y0, y1, fill = '#fffaf0', x0 = -30, x1 = 1630, step = 64) {
  let s = `<rect x="${x0}" y="${y0 + 45}" width="${x1 - x0}" height="18" rx="6" fill="${fill}" ${ol(3)}/><rect x="${x0}" y="${y1 - 55}" width="${x1 - x0}" height="18" rx="6" fill="${fill}" ${ol(3)}/>`;
  for (let x = x0; x < x1; x += step) s += `<path d="M${x} ${y1}V${y0 + 20}L${x + 20} ${y0}L${x + 40} ${y0 + 20}V${y1}Z" fill="${fill}" ${ol(3)}/>`;
  return s;
}

function woodFence(y0, y1, x0, x1, step = 150, fill = '#d9a36a') {
  let s = `<rect x="${x0}" y="${y0 + 22}" width="${x1 - x0}" height="20" rx="8" fill="${fill}" ${ol(3)}/><rect x="${x0}" y="${y0 + 70}" width="${x1 - x0}" height="20" rx="8" fill="${fill}" ${ol(3)}/>`;
  for (let x = x0 + 10; x < x1; x += step) s += `<rect x="${x}" y="${y0}" width="26" height="${y1 - y0}" rx="10" fill="${fill}" ${ol(3)}/>`;
  return s;
}

// house window (day glass, lit glass pushed to the light layer at night)
function win(x, y, w, h, n, L, frame = '#ffffff') {
  const bars = `M${x + w / 2} ${y + 7}V${y + h - 7}M${x + 7} ${y + h / 2}H${x + w - 7}`;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${frame}" ${ol(3)}/><rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="6" fill="${n ? '#3d4f8f' : '#bfe6ff'}"/><path d="${bars}" stroke="${frame}" stroke-width="6"/>`;
  if (n) L.push(`<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="18" fill="#ffe27a" opacity=".2"/><rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="6" fill="#ffe08a"/><path d="${bars}" stroke="#e9c06a" stroke-width="6"/>`);
  return s;
}

const glow = (x, y, r = 60) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe9a0" opacity=".14"/><circle cx="${x}" cy="${y}" r="${q(r * 0.6)}" fill="#ffe9a0" opacity=".2"/>`;

// Composes an outdoor scene: sky, sun/moon, clouds, world, night tint, lights.
function outdoor(o, worldFn, { sky = '#9fdcff', sunAt = [1330, 135], clouds = [[300, 150, 1], [820, 95, 0.75], [1120, 240, 0.55]], nightSky = '#2f4392' } = {}) {
  const n = isNight(o);
  const L = [];
  const world = worldFn(n, L);
  let s = `<rect width="1600" height="900" fill="${n ? nightSky : sky}"/>`;
  for (let y = 200; y < 560; y += 60) s += `<rect y="${y}" width="1600" height="${700 - y}" fill="${n ? '#6070c0' : '#fff'}" opacity="${n ? 0.06 : 0.07}"/>`;
  if (n) s += stars(60, 7) + clouds.map(c => cloud(c[0], c[1], c[2], '#a6b2ea', 0.22)).join('');
  else s += sun(...sunAt) + clouds.map(c => cloud(...c)).join('');
  s += world;
  if (n) s += `<rect width="1600" height="900" fill="#18205e" opacity=".34"/>` + moon(...sunAt) + L.join('');
  return s;
}

// ---------- indoor bits ----------
function room(wall, floor, { pattern = 'stripes', accent = '#ffffff', planks = true, base = '#fffaf2' } = {}) {
  let s = `<rect width="1600" height="640" fill="${wall}"/>`;
  if (pattern === 'stripes') for (let x = 0; x < 1600; x += 90) s += `<rect x="${x}" width="45" height="600" fill="${accent}" opacity=".22"/>`;
  if (pattern === 'dots') for (let y = 50, row = 0; y < 600; y += 90, row++) for (let x = row % 2 ? 90 : 45; x < 1600; x += 90) s += `<circle cx="${x}" cy="${y}" r="7" fill="${accent}" opacity=".45"/>`;
  s += `<rect y="620" width="1600" height="280" fill="${floor}"/>`;
  if (planks) {
    const r = rng(11);
    for (const y of [690, 770, 850]) {
      s += `<path d="M0 ${y}H1600" stroke="${BR}" stroke-opacity=".09" stroke-width="3"/>`;
      for (let x = r() * 200; x < 1600; x += 240 + r() * 160) s += `<path d="M${q(x)} ${y}v${y === 690 ? -66 : -76}" stroke="${BR}" stroke-opacity=".07" stroke-width="3"/>`;
    }
  }
  s += `<rect x="-10" y="594" width="1620" height="32" fill="${base}" ${ol(3)}/><rect y="628" width="1600" height="24" fill="${BR}" opacity=".06"/>`;
  return s;
}

// window in an interior wall, showing day or night outside
function iwin(x, y, w, h, o, curtain = null, arch = false) {
  const n = isNight(o);
  const glass = n ? '#2f4392' : '#bfe8ff';
  let s = '';
  if (arch) {
    const r = w / 2;
    const p = (pad) => `M${x - pad} ${y + h + pad}V${y + r}A${r + pad} ${r + pad} 0 0 1 ${x + w + pad} ${y + r}V${y + h + pad}Z`;
    s += `<path d="${p(16)}" fill="#fffaf2" ${ol(4)}/><path d="${p(0)}" fill="${glass}"/>`;
  } else {
    s += `<rect x="${x - 16}" y="${y - 16}" width="${w + 32}" height="${h + 32}" rx="20" fill="#fffaf2" ${ol(4)}/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${glass}"/>`;
  }
  if (n) s += moon(x + w * 0.7, y + h * 0.3).replace(/r="110"|r="78"/g, 'r="0"') + sparkle(x + w * 0.25, y + h * 0.3, 10) + sparkle(x + w * 0.4, y + h * 0.65, 7) + `<circle cx="${x + w * 0.15}" cy="${y + h * 0.6}" r="3" fill="#fff"/>`;
  else s += cloud(x + w * 0.35, y + h * 0.55, w / 420) + `<rect x="${x}" y="${y + h * 0.82}" width="${w}" height="${h * 0.18}" fill="#9be07a" opacity=".8"/>`;
  s += `<path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.5}H${x + w}" stroke="#fffaf2" stroke-width="12"/>`;
  s += `<rect x="${x - 34}" y="${y + h + 10}" width="${w + 68}" height="20" rx="10" fill="#fffaf2" ${ol(3)}/>`;
  if (curtain) {
    const top = y - 46, bot = y + h + 30;
    s += `<rect x="${x - 80}" y="${top - 8}" width="${w + 160}" height="14" rx="7" fill="#c9905f" ${ol(3)}/>`;
    s += `<path d="M${x - 70} ${top}H${x + 30}Q${x - 10} ${y + h * 0.45} ${x + 20} ${bot}H${x - 70}Z" fill="${curtain}" ${ol(3)}/>`;
    s += `<path d="M${x + w + 70} ${top}H${x + w - 30}Q${x + w + 10} ${y + h * 0.45} ${x + w - 20} ${bot}H${x + w + 70}Z" fill="${curtain}" ${ol(3)}/>`;
    s += `<path d="M${x - 40} ${top + 10}V${bot - 10}M${x + w + 40} ${top + 10}V${bot - 10}" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".25"/>`;
  }
  return s;
}

function frame(x, y, w, h, fill = '#ffd36e') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" ${ol(3)}/><rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" rx="6" fill="#dff3ff"/>` +
    `<path d="M${x + 12} ${y + h - 12}L${x + w * 0.38} ${y + h * 0.5}L${x + w * 0.58} ${y + h * 0.72}L${x + w * 0.72} ${y + h * 0.58}L${x + w - 12} ${y + h - 12}Z" fill="#8fd47a"/><circle cx="${x + w * 0.7}" cy="${y + h * 0.32}" r="${Math.min(w, h) * 0.1}" fill="#ffd84d"/>`;
}

function plant(x, y, s = 1) {
  const k = v => q(v * s);
  return blob([[x - k(30), y - k(110), k(30)], [x + k(28), y - k(115), k(30)], [x, y - k(145), k(34)], [x, y - k(95), k(28)]], '#6cc77a') +
    `<path d="M${q(x - k(40))} ${q(y - k(80))}H${q(x + k(40))}L${q(x + k(30))} ${y}H${q(x - k(30))}Z" fill="#ff9f7a" ${ol(3)}/><rect x="${q(x - k(46))}" y="${q(y - k(90))}" width="${k(92)}" height="${k(20)}" rx="${k(8)}" fill="#ffb492" ${ol(3)}/>`;
}

function bunting(x0, x1, y, sag, colors = ['#ff8fb1', '#ffd36e', '#8fd0ff', '#9be07a', '#c9a8ff']) {
  let s = `<path d="M${x0} ${y}Q${(x0 + x1) / 2} ${y + sag * 2} ${x1} ${y}" fill="none" stroke="${BR}" stroke-opacity=".3" stroke-width="3"/>`;
  const n = Math.round((x1 - x0) / 80);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, yy = y + sag * 4 * t * (1 - t);
    s += `<path d="M${q(x - 26)} ${q(yy)}L${q(x + 26)} ${q(yy)}L${q(x)} ${q(yy + 50)}Z" fill="${colors[i % colors.length]}" stroke-linejoin="round" stroke="${colors[i % colors.length]}" stroke-width="6"/>`;
  }
  return s;
}

function books(x0, x1, yBase, seed, hMin = 70, hMax = 100) {
  const r = rng(seed);
  const pal = ['#ff8fa3', '#8fd0ff', '#ffd36e', '#9be07a', '#c9a8ff', '#ffb37a', '#7fd8c4', '#f7a8d0'];
  let s = '', x = x0 + 6;
  while (x < x1 - 30) {
    const w = q(22 + r() * 18), h = q(hMin + r() * (hMax - hMin));
    if (x + w > x1 - 6) break;
    s += `<rect x="${q(x)}" y="${q(yBase - h)}" width="${w}" height="${h}" rx="5" fill="${pal[Math.floor(r() * pal.length)]}" ${ol(2)}/><rect x="${q(x + 4)}" y="${q(yBase - h * 0.75)}" width="${q(w - 8)}" height="6" rx="3" fill="#fff" opacity=".5"/>`;
    x += w + 3;
    if (r() < 0.12) x += 24;
  }
  return s;
}

// ================= SCENES =================
export const scenes = {
  // ---------------- indoor ----------------
  kitchen: (o = {}) => {
    let s = room('#fff1c9', '#f4d6ad', { accent: '#fff' });
    // backsplash tiles
    s += `<rect x="0" y="360" width="1080" height="100" fill="#e6f6f0"/>`;
    for (let x = 60; x < 1080; x += 60) s += `<path d="M${x} 360V460" stroke="#a8d8c8" stroke-width="2" opacity=".6"/>`;
    s += `<path d="M0 410H1080" stroke="#a8d8c8" stroke-width="2" opacity=".6"/>`;
    // upper cabinets
    s += `<rect x="70" y="120" width="480" height="180" rx="18" fill="#9fd8c4" ${ol()}/><path d="M230 132V288M390 132V288" stroke="${BR}" stroke-opacity=".25" stroke-width="3"/>`;
    for (const x of [205, 255, 365, 415]) s += `<circle cx="${x}" cy="270" r="7" fill="#fff4d6" ${ol(2)}/>`;
    // window over the sink
    s += iwin(660, 140, 270, 180, o, '#ff9fb0');
    // counter
    s += `<rect x="40" y="470" width="1030" height="160" rx="14" fill="#9fd8c4" ${ol()}/>`;
    for (const x of [70, 300, 820]) s += `<rect x="${x}" y="500" width="200" height="105" rx="12" fill="#b6e4d4" ${ol(2)}/><circle cx="${x + 100}" cy="520" r="7" fill="#fff4d6" ${ol(2)}/>`;
    // oven
    s += `<rect x="535" y="495" width="260" height="115" rx="14" fill="#fff8ee" ${ol(3)}/><rect x="565" y="525" width="200" height="65" rx="10" fill="#4a3428" opacity=".18"/><rect x="580" y="505" width="170" height="10" rx="5" fill="#d8c6b0"/>`;
    s += `<rect x="20" y="448" width="1070" height="32" rx="14" fill="#fff8ee" ${ol()}/>`;
    // burners and faucet
    s += `<ellipse cx="600" cy="447" rx="44" ry="7" fill="#4a3428" opacity=".25"/><ellipse cx="730" cy="447" rx="44" ry="7" fill="#4a3428" opacity=".25"/>`;
    s += `<path d="M900 448V405Q900 380 925 380H945" fill="none" stroke="#c9ccd6" stroke-width="14" stroke-linecap="round"/><rect x="860" y="442" width="160" height="10" rx="5" fill="#c9d8e0"/>`;
    // clock
    s += `<circle cx="1075" cy="200" r="48" fill="#ffd36e" ${ol()}/><circle cx="1075" cy="200" r="36" fill="#fffaf0"/><path d="M1075 200V176M1075 200H1094" stroke="${BR}" stroke-width="6" stroke-linecap="round" opacity=".6"/>`;
    // fridge
    s += shadow(1300, 632, 150);
    s += `<rect x="1180" y="210" width="240" height="420" rx="34" fill="#ffc2cf" ${ol()}/><path d="M1182 360H1418" stroke="${BR}" stroke-opacity=".3" stroke-width="4"/><rect x="1205" y="250" width="14" height="80" rx="7" fill="#fff4f0"/><rect x="1205" y="390" width="14" height="120" rx="7" fill="#fff4f0"/><rect x="1300" y="240" width="90" height="12" rx="6" fill="#fff" opacity=".45"/>`;
    return s;
  },

  livingroom: (o = {}) => {
    const n = isNight(o);
    let s = room('#ffe2d2', '#e8b588', { accent: '#fff' });
    s += iwin(230, 150, 300, 250, o, '#8fcfe8');
    s += frame(1030, 160, 160, 120, '#ffd36e') + frame(1240, 140, 130, 160, '#c9a8ff');
    // rug
    s += `<ellipse cx="800" cy="770" rx="440" ry="72" fill="#f7c6d9" opacity=".75"/><ellipse cx="800" cy="770" rx="380" ry="52" fill="none" stroke="#fff" stroke-width="6" opacity=".6"/>`;
    // floor lamp
    s += shadow(120, 632, 60) + `<rect x="114" y="300" width="12" height="330" rx="6" fill="#c9905f"/><ellipse cx="120" cy="628" rx="50" ry="12" fill="#c9905f" ${ol(3)}/><path d="M70 300L90 220H150L170 300Z" fill="#ffd36e" ${ol(3)}/>`;
    if (n) s += glow(120, 290, 120);
    // plant
    s += shadow(700, 632, 60) + plant(700, 630);
    // sofa
    s += shadow(1190, 640, 320);
    s += `<rect x="955" y="380" width="470" height="170" rx="60" fill="#7ec8d8" ${ol()}/>`;
    s += `<rect x="930" y="500" width="520" height="110" rx="36" fill="#7ec8d8" ${ol()}/><path d="M1190 505V560" stroke="${BR}" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>`;
    s += `<rect x="895" y="450" width="95" height="170" rx="44" fill="#6db8c9" ${ol()}/><rect x="1390" y="450" width="95" height="170" rx="44" fill="#6db8c9" ${ol()}/>`;
    s += `<rect x="1035" y="440" width="90" height="80" rx="28" fill="#ffd36e" ${ol(3)} transform="rotate(-10 1080 480)"/><rect x="1265" y="440" width="90" height="80" rx="28" fill="#ff9fb8" ${ol(3)} transform="rotate(8 1310 480)"/>`;
    s += `<rect x="950" y="612" width="24" height="22" rx="6" fill="#a87048"/><rect x="1410" y="612" width="24" height="22" rx="6" fill="#a87048"/>`;
    return s;
  },

  bedroom: (o = {}) => {
    const n = isNight(o);
    let s = room('#d9ecff', '#d4c2ee', { pattern: 'dots', accent: '#fff', planks: false });
    for (const [x, y, r] of [[140, 180, 14], [560, 110, 10], [1040, 120, 12], [1500, 200, 10], [1000, 330, 8], [420, 320, 9]]) s += sparkle(x, y, r, '#ffe58a', 0.8);
    s += bunting(60, 1540, 40, 30);
    s += iwin(660, 160, 280, 210, o, '#ffd36e');
    // rug
    s += `<ellipse cx="840" cy="770" rx="320" ry="62" fill="#fff" opacity=".55"/><ellipse cx="840" cy="770" rx="250" ry="44" fill="#ffd36e" opacity=".35"/>`;
    // bed
    s += shadow(340, 640, 300);
    s += `<rect x="60" y="330" width="80" height="305" rx="36" fill="#ffb3c7" ${ol()}/><circle cx="100" cy="370" r="14" fill="#fff" opacity=".5"/>`;
    s += `<rect x="560" y="440" width="66" height="195" rx="30" fill="#ffb3c7" ${ol()}/>`;
    s += `<rect x="110" y="480" width="480" height="100" rx="26" fill="#fffaf2" ${ol()}/>`;
    s += `<ellipse cx="200" cy="470" rx="72" ry="34" fill="#fff" ${ol(3)}/>`;
    s += `<path d="M260 455H560Q590 455 590 485V560Q590 590 560 590H260Q235 590 240 560L250 470Q252 455 260 455Z" fill="#8fd0ff" ${ol()}/><rect x="248" y="452" width="40" height="125" rx="16" fill="#fff" opacity=".8"/>`;
    for (const [x, y] of [[340, 500], [430, 545], [510, 490], [380, 565], [530, 560]]) s += `<circle cx="${x}" cy="${y}" r="12" fill="#fff" opacity=".7"/>`;
    // toy shelf
    s += shadow(1290, 640, 190);
    s += `<rect x="1110" y="290" width="360" height="345" rx="22" fill="#ffd9a0" ${ol()}/>`;
    for (const y of [300, 410, 520]) s += `<rect x="1128" y="${y}" width="324" height="98" rx="10" fill="#f2c084"/>`;
    s += `<path d="M1120 408H1460M1120 518H1460" stroke="${BR}" stroke-opacity=".3" stroke-width="4"/>`;
    // shelf 1: blocks + ball
    s += `<rect x="1150" y="350" width="46" height="46" rx="8" fill="#ff8fa3" ${ol(2)}/><rect x="1200" y="350" width="46" height="46" rx="8" fill="#8fd0ff" ${ol(2)}/><rect x="1175" y="306" width="46" height="46" rx="8" fill="#ffe27a" ${ol(2)}/>`;
    s += `<circle cx="1370" cy="366" r="32" fill="#9be07a" ${ol(2)}/><path d="M1340 360Q1370 380 1400 360" fill="none" stroke="#fff" stroke-width="6" opacity=".7"/>`;
    // shelf 2: teddy + stacking rings
    s += blob([[1210, 480, 30], [1210, 445, 22], [1192, 427, 9], [1228, 427, 9]], '#d7a06c', true, 2) + `<circle cx="1210" cy="482" r="14" fill="#f2cfa4"/>`;
    s += `<rect x="1335" y="490" width="80" height="16" rx="8" fill="#ff8fa3" ${ol(2)}/><rect x="1343" y="474" width="64" height="16" rx="8" fill="#ffd36e" ${ol(2)}/><rect x="1352" y="458" width="46" height="16" rx="8" fill="#8fd0ff" ${ol(2)}/><rect x="1370" y="435" width="10" height="24" rx="5" fill="#c9905f"/>`;
    // shelf 3: books
    s += books(1135, 1445, 616, 3, 60, 88);
    if (n) s += `<circle cx="1490" cy="580" r="16" fill="#ffe58a"/>` + glow(1490, 580, 70);
    return s;
  },

  bathroom: (o = {}) => {
    let s = room('#d4f3ea', '#cfe3f0', { pattern: 'none', planks: false, base: '#ffffff' });
    s += `<rect y="320" width="1600" height="280" fill="#ffffff" opacity=".55"/>`;
    for (let x = 0; x < 1600; x += 64) s += `<path d="M${x} 320V600" stroke="#9fcfc0" stroke-width="2" opacity=".5"/>`;
    for (let y = 384; y < 600; y += 64) s += `<path d="M0 ${y}H1600" stroke="#9fcfc0" stroke-width="2" opacity=".5"/>`;
    s += `<rect y="310" width="1600" height="16" fill="#9fdcc8"/>`;
    for (let x = 0; x < 1600; x += 110) s += `<path d="M${x} 640L${x + 150} 900" stroke="#9fbfd8" stroke-width="2" opacity=".5"/>`;
    // round window
    s += `<circle cx="800" cy="190" r="96" fill="#fffaf2" ${ol(4)}/><circle cx="800" cy="190" r="78" fill="${isNight(o) ? '#2f4392' : '#bfe8ff'}"/>` + (isNight(o) ? sparkle(770, 170, 10) + `<circle cx="830" cy="200" r="20" fill="#fff4c8"/>` : cloud(790, 200, 0.4)) + `<path d="M800 112V268M722 190H878" stroke="#fffaf2" stroke-width="10"/>`;
    // bathtub
    s += shadow(350, 640, 300);
    s += `<path d="M90 440H610Q620 600 470 610H230Q80 600 90 440Z" fill="#ffffff" ${ol()}/><rect x="60" y="420" width="580" height="34" rx="17" fill="#f4fbff" ${ol()}/>`;
    s += `<circle cx="160" cy="618" r="16" fill="#ffd36e" ${ol(3)}/><circle cx="540" cy="618" r="16" fill="#ffd36e" ${ol(3)}/>`;
    s += `<path d="M110 420V360Q110 335 140 335H170" fill="none" stroke="#c9ccd6" stroke-width="14" stroke-linecap="round"/>`;
    s += blob([[180, 410, 30], [235, 395, 38], [300, 405, 34], [360, 392, 40], [425, 405, 32], [485, 398, 36], [545, 410, 26]], '#ffffff', true, 3);
    for (const [x, y, r] of [[300, 330, 14], [360, 290, 10], [250, 300, 8], [450, 320, 11]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".7" stroke="#8fd0ff" stroke-width="2"/>`;
    // towel rack
    s += `<rect x="880" y="372" width="200" height="12" rx="6" fill="#c9ccd6"/><rect x="905" y="378" width="150" height="190" rx="18" fill="#ff9fb8" ${ol(3)}/><path d="M905 520H1055M905 540H1055" stroke="#fff" stroke-width="8" opacity=".6"/>`;
    // sink + mirror
    s += `<ellipse cx="1300" cy="250" rx="100" ry="122" fill="#ffd36e" ${ol()}/><ellipse cx="1300" cy="250" rx="80" ry="102" fill="#e6f7ff"/><path d="M1255 210Q1270 180 1300 172" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>`;
    s += shadow(1300, 636, 70) + `<path d="M1270 480H1330L1320 632H1280Z" fill="#fff" ${ol()}/><path d="M1180 440H1420Q1410 500 1300 505Q1190 500 1180 440Z" fill="#fff" ${ol()}/><path d="M1300 440V410Q1300 395 1318 395" fill="none" stroke="#c9ccd6" stroke-width="12" stroke-linecap="round"/>`;
    return s;
  },

  bakery: (o = {}) => {
    let s = room('#ffe3e8', '#fbe9d6', { accent: '#fff', planks: false });
    for (let y = 640, r = 0; y < 900; y += 70, r++) for (let x = r % 2 ? 0 : 70; x < 1600; x += 140) s += `<rect x="${x}" y="${y}" width="70" height="70" fill="#f3c9cf" opacity=".5"/>`;
    // awning stripe along top
    for (let x = 0; x < 1600; x += 100) s += `<path d="M${x} 0H${x + 100}V60Q${x + 50} 100 ${x} 60Z" fill="${(x / 100) % 2 ? '#fff' : '#ff9fb0'}"/>`;
    // bread shelves (left)
    s += `<rect x="70" y="170" width="460" height="420" rx="18" fill="#e8b47e" ${ol()}/>`;
    for (const y of [290, 420, 550]) s += `<rect x="82" y="${y}" width="436" height="16" rx="6" fill="#c98b55"/>`;
    for (const x of [130, 250, 370]) s += `<ellipse cx="${x + 20}" cy="262" rx="50" ry="30" fill="#e0a05e" ${ol(3)}/><path d="M${x} 252l14 14M${x + 20} 246l14 14M${x + 40} 252l10 10" stroke="#fff4d6" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
    for (const x of [110, 220]) s += `<rect x="${x}" y="368" width="100" height="52" rx="22" fill="#d99a58" ${ol(3)}/>`;
    s += `<rect x="330" y="380" width="170" height="40" rx="20" fill="#eab06e" ${ol(3)}/>`;
    for (const x of [130, 230, 330, 430]) s += `<path d="M${x - 35} 548Q${x} 490 ${x + 35} 548Z" fill="#f2b766" ${ol(3)}/>`;
    // chalkboard
    s += `<rect x="1150" y="100" width="320" height="210" rx="16" fill="#c9905f" ${ol()}/><rect x="1166" y="116" width="288" height="178" rx="8" fill="#4f7f6a"/>`;
    s += `<path d="M1230 240H1300L1290 280H1240Z M1225 240Q1225 195 1265 195Q1305 195 1305 240" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" opacity=".75"/><path d="M1350 170h70M1350 210h55M1350 250h65" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>`;
    // pendant lamps
    for (const x of [640, 960]) s += `<path d="M${x} 60V150" stroke="${BR}" stroke-opacity=".4" stroke-width="4"/><path d="M${x - 45} 200Q${x} 130 ${x + 45} 200Z" fill="#ffd36e" ${ol(3)}/><circle cx="${x}" cy="205" r="10" fill="#fff4c0"/>`;
    // counter with display case
    s += shadow(1100, 640, 400, 0.08);
    s += `<rect x="690" y="330" width="440" height="140" rx="18" fill="#dff4ff" opacity=".7" ${ol()}/><path d="M700 400H1120" stroke="#fff" stroke-width="6"/>`;
    // goodies in case
    for (const x of [740, 820, 900]) s += `<path d="M${x - 24} 392L${x - 18} 366H${x + 18}L${x + 24} 392Z" fill="#ff9fb8"/><circle cx="${x}" cy="356" r="22" fill="#fff4f6"/><circle cx="${x}" cy="338" r="7" fill="#ff5a6e"/>`;
    s += `<path d="M970 395L1080 395L1080 345Z" fill="#ffe0a8"/><path d="M970 395L1080 345V360L970 400Z" fill="#ff9fb8"/>`;
    for (const x of [760, 860, 960, 1060]) s += `<circle cx="${x}" cy="445" r="20" fill="#e0a05e"/><circle cx="${x}" cy="445" r="7" fill="#dff4ff"/><path d="M${x - 16} 438Q${x} 425 ${x + 16} 438" fill="none" stroke="#ff9fb8" stroke-width="8" stroke-linecap="round"/>`;
    s += `<rect x="670" y="470" width="860" height="170" rx="16" fill="#9fdcc8" ${ol()}/><rect x="650" y="456" width="900" height="28" rx="14" fill="#fff8ee" ${ol()}/>`;
    for (const x of [710, 920, 1130, 1340]) s += `<rect x="${x}" y="505" width="170" height="105" rx="14" fill="#b8e8d8"/>`;
    // register
    s += `<rect x="1280" y="380" width="160" height="78" rx="14" fill="#ffd36e" ${ol(3)}/><rect x="1300" y="350" width="80" height="40" rx="8" fill="#fff4d6" ${ol(3)}/>`;
    return s;
  },

  library: (o = {}) => {
    let s = room('#eef3dc', '#d8a978', { accent: '#fff' });
    const shelf = (x0) => {
      let t = `<rect x="${x0}" y="110" width="480" height="525" rx="20" fill="#b97f50" ${ol()}/>`;
      for (const y of [130, 250, 370, 490]) t += `<rect x="${x0 + 18}" y="${y}" width="444" height="106" rx="8" fill="#8f5f3a" opacity=".55"/>`;
      return t;
    };
    s += shelf(50) + shelf(1070);
    let seed = 21;
    for (const x0 of [50, 1070]) for (const y of [236, 356, 476, 596]) s += books(x0 + 20, x0 + 460, y, seed++, 66, 98);
    s += iwin(660, 140, 280, 290, o, null, true);
    // hanging lamp + plant + rug
    s += `<path d="M800 0V60" stroke="${BR}" stroke-opacity=".4" stroke-width="4"/><path d="M760 100Q800 50 840 100Z" fill="#9be07a" ${ol(3)}/>`;
    s += `<ellipse cx="800" cy="770" rx="380" ry="66" fill="#c9a8ff" opacity=".45"/>`;
    s += shadow(620, 632, 50) + plant(620, 630, 0.9);
    s += shadow(985, 632, 50) + `<rect x="955" y="520" width="60" height="110" rx="12" fill="#ffd36e" ${ol(3)}/><rect x="940" y="505" width="90" height="22" rx="10" fill="#ffe08a" ${ol(3)}/>`;
    s += books(950, 1030, 506, 99, 40, 52);
    return s;
  },

  classroom: (o = {}) => {
    let s = room('#fff5d6', '#e9dcc4', { accent: '#fff', planks: false });
    s += bunting(40, 1560, 30, 26);
    // chalkboard
    s += `<rect x="380" y="130" width="680" height="270" rx="18" fill="#c9905f" ${ol()}/><rect x="398" y="148" width="644" height="234" rx="8" fill="#4f8f6a"/>`;
    s += `<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".75">` +
      `<circle cx="480" cy="220" r="28"/><path d="M480 178v-10M480 262v10M438 220h-10M522 220h10M450 190l-7-7M510 190l7-7M450 250l-7 7M510 250l7 7"/>` +
      `<path d="M590 340V280L640 240L690 280V340Z M625 340V305H655V340"/>` +
      `<path d="M800 200l12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3Z"/>` +
      `<circle cx="950" cy="280" r="50"/><path d="M928 295Q950 318 972 295"/><circle cx="932" cy="268" r="3"/><circle cx="968" cy="268" r="3"/></g>`;
    s += `<rect x="400" y="398" width="640" height="16" rx="8" fill="#b07a4f"/><rect x="460" y="390" width="40" height="10" rx="5" fill="#fff"/><rect x="520" y="390" width="30" height="10" rx="5" fill="#ffd36e"/>`;
    // clock
    s += `<circle cx="1220" cy="170" r="50" fill="#8fd0ff" ${ol()}/><circle cx="1220" cy="170" r="38" fill="#fffaf0"/><path d="M1220 170V146M1220 170H1240" stroke="${BR}" stroke-width="6" stroke-linecap="round" opacity=".6"/>`;
    // window
    s += iwin(1190, 290, 260, 170, o);
    // cubbies left
    s += shadow(190, 634, 150) + `<rect x="50" y="380" width="290" height="255" rx="18" fill="#ffd9a0" ${ol()}/>`;
    const bins = ['#ff8fa3', '#8fd0ff', '#9be07a', '#ffd36e', '#c9a8ff', '#ffb37a'];
    for (let i = 0; i < 6; i++) {
      const x = 68 + (i % 3) * 90, y = 398 + Math.floor(i / 3) * 115;
      s += `<rect x="${x}" y="${y}" width="78" height="100" rx="10" fill="#f2c084"/><rect x="${x + 4}" y="${y + 40}" width="70" height="58" rx="10" fill="${bins[i]}" ${ol(2)}/>`;
    }
    // teacher desk right
    s += shadow(1320, 640, 200) + `<rect x="1140" y="500" width="360" height="30" rx="12" fill="#c9905f" ${ol()}/><rect x="1160" y="528" width="110" height="108" rx="10" fill="#b07a4f" ${ol(3)}/><rect x="1440" y="528" width="40" height="108" rx="10" fill="#b07a4f" ${ol(3)}/>`;
    s += `<rect x="1360" y="450" width="44" height="52" rx="8" fill="#8fd0ff" ${ol(2)}/><path d="M1372 452l-6-34M1384 452v-38M1396 452l8-30" stroke="#ffd36e" stroke-width="7" stroke-linecap="round"/>`;
    // alphabet-square rug
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) s += `<rect x="${560 + i * 80}" y="${700 + j * 70}" width="80" height="70" fill="${bins[(i + j * 2) % 6]}" opacity=".35"/>`;
    return s;
  },

  attic: (o = {}) => {
    let s = room('#f3d2a2', '#d9a46e', { pattern: 'none', base: '#c98f5f' });
    for (let x = 30; x < 1600; x += 110) s += `<path d="M${x} 0V600" stroke="${BR}" stroke-opacity=".07" stroke-width="4"/>`;
    // sloped ceilings
    s += `<path d="M-10 -10H640L-10 470Z" fill="#c98f5f" ${ol()}/><path d="M1610 -10H960L1610 470Z" fill="#c98f5f" ${ol()}/>`;
    for (const t of [0.25, 0.5, 0.75]) s += `<path d="M-10 ${q(470 * t)}L${q(650 * t)} -10" stroke="${BR}" stroke-opacity=".18" stroke-width="10" stroke-linecap="round"/><path d="M1610 ${q(470 * t)}L${q(1600 - 650 * t)} -10" stroke="${BR}" stroke-opacity=".18" stroke-width="10" stroke-linecap="round"/>`;
    // round window
    const n = isNight(o);
    s += `<circle cx="800" cy="220" r="118" fill="#fffaf2" ${ol()}/><circle cx="800" cy="220" r="98" fill="${n ? '#2f4392' : '#bfe8ff'}"/>` + (n ? sparkle(760, 190, 12) + sparkle(840, 270, 8) + `<circle cx="835" cy="190" r="22" fill="#fff4c8"/>` : cloud(790, 235, 0.5)) + `<path d="M800 122V318M702 220H898" stroke="#fffaf2" stroke-width="12"/>`;
    // string lights
    s += `<path d="M240 120Q800 420 1360 120" fill="none" stroke="${BR}" stroke-opacity=".4" stroke-width="3"/>`;
    const bulbs = ['#ffe58a', '#ff9fb8', '#8fe0d0', '#ffd36e', '#c9a8ff'];
    for (let i = 1; i < 14; i++) {
      const t = i / 14, x = q(240 + 1120 * t), y = q(120 + 600 * t * (1 - t) * 1.0);
      s += `<circle cx="${x}" cy="${y + 14}" r="22" fill="${bulbs[i % 5]}" opacity=".25"/><ellipse cx="${x}" cy="${y + 14}" rx="9" ry="12" fill="${bulbs[i % 5]}"/>`;
    }
    // boxes left
    s += shadow(260, 636, 200);
    const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#e6b47a" ${ol()}/><rect x="${x + w / 2 - 14}" y="${y}" width="28" height="${h}" fill="#f6dcae" opacity=".8"/>`;
    s += box(90, 470, 220, 160) + box(320, 510, 150, 120) + box(130, 340, 160, 130);
    // trunk right
    s += shadow(1300, 636, 170);
    s += `<path d="M1150 630V500Q1150 440 1300 440Q1450 440 1450 500V630Z" fill="#7ec8d8" ${ol()}/><path d="M1150 510H1450" stroke="${BR}" stroke-opacity=".3" stroke-width="4"/>`;
    for (const x of [1200, 1400]) s += `<rect x="${x - 12}" y="446" width="24" height="184" rx="6" fill="#ffd36e" opacity=".9"/>`;
    s += `<rect x="1284" y="500" width="32" height="40" rx="8" fill="#ffd36e" ${ol(2)}/>`;
    // rug
    s += `<ellipse cx="800" cy="770" rx="360" ry="62" fill="#ff9fb8" opacity=".4"/><ellipse cx="800" cy="770" rx="300" ry="46" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="20 14" opacity=".5"/>`;
    return s;
  },

  stage: (o = {}) => {
    let s = `<rect width="1600" height="900" fill="#3d2f80"/>`;
    for (const [x, y, r] of [[420, 200, 14], [620, 320, 10], [800, 180, 16], [980, 300, 11], [1180, 210, 13], [520, 450, 8], [1090, 460, 9], [700, 520, 7], [900, 420, 8]]) s += sparkle(x, y, r, '#ffe58a', 0.7);
    // spotlights
    s += `<path d="M560 0L380 700H900L700 0Z" fill="#fff6c8" opacity=".08"/><path d="M1040 0L700 700H1220L1120 0Z" fill="#fff6c8" opacity=".08"/>`;
    // stage floor
    s += `<rect y="610" width="1600" height="250" fill="#e0a466"/>`;
    for (const y of [670, 740, 810]) s += `<path d="M0 ${y}H1600" stroke="${BR}" stroke-opacity=".12" stroke-width="3"/>`;
    s += `<ellipse cx="800" cy="720" rx="420" ry="80" fill="#fff6c8" opacity=".22"/>`;
    s += `<rect y="600" width="1600" height="18" fill="#c98a50"/>`;
    s += `<rect y="852" width="1600" height="60" fill="#a8603a"/><rect y="846" width="1600" height="14" rx="6" fill="#ffd36e"/>`;
    for (let x = 100; x < 1600; x += 160) s += `<ellipse cx="${x}" cy="852" rx="22" ry="12" fill="#fff4b0"/>` + `<circle cx="${x}" cy="852" r="30" fill="#ffe9a0" opacity=".25"/>`;
    // curtains
    const curtain = (side) => {
      const m = side < 0 ? (x) => x : (x) => 1600 - x;
      const p = `M${m(-10)} -10H${m(330)}Q${m(250)} 250 ${m(170)} 440Q${m(260)} 600 ${m(300)} 880H${m(-10)}Z`;
      let t = `<path d="${p}" fill="#e2445e" ${ol()}/>`;
      for (const x of [60, 140, 220]) t += `<path d="M${m(x)} 0Q${m(x - 20)} 250 ${m(x * 0.5)} 440Q${m(x * 0.6 + 40)} 640 ${m(x * 0.7 + 60)} 880" fill="none" stroke="#b02a44" stroke-width="10" opacity=".35"/>`;
      t += `<ellipse cx="${m(175)}" cy="445" rx="34" ry="18" fill="#ffd36e" ${ol(3)}/>`;
      return t;
    };
    s += curtain(-1) + curtain(1);
    // valance
    let v = 'M-10 -10H1610V110';
    for (let x = 1600; x > 0; x -= 160) v += `Q${x - 80} 190 ${x - 160} 110`;
    s += `<path d="${v}Z" fill="#e2445e" ${ol()}/>`;
    for (let x = 80; x < 1600; x += 160) s += `<circle cx="${x}" cy="152" r="10" fill="#ffd36e"/>`;
    s += `<rect y="0" width="1600" height="26" fill="#ffd36e" opacity=".9"/>`;
    s += bunting(350, 1250, 200, 20);
    return s;
  },

  // ---------------- outdoor ----------------
  park: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(560, [[420, 120], [380, 80], [460, 140], [520, 100]], '#c6edb4');
    s += tree(260, 560, 0.6, '#a7dd95', false) + tree(1250, 545, 0.55, '#a7dd95', false);
    s += hills(640, [[520, 90], [600, 60], [600, 100]], '#aee69a');
    s += ground(615, '#93db6f');
    s += `<path d="M720 900Q760 760 820 690Q880 640 980 615H1060Q930 650 900 700Q860 780 900 900Z" fill="#f6e3b4" opacity=".75"/>`;
    s += tree(90, 640, 1.05) + tree(1510, 650, 1.1, '#5fbf72');
    // slide
    s += shadow(420, 630, 200);
    s += `<path d="M270 630L300 330M330 630L360 330" stroke="#8fd0ff" stroke-width="14" stroke-linecap="round"/>`;
    for (let y = 380; y < 620; y += 50) s += `<path d="M${q(296 - (y - 330) * 0.1)} ${y}H${q(356 - (y - 330) * 0.1)}" stroke="#8fd0ff" stroke-width="10" stroke-linecap="round"/>`;
    s += `<rect x="280" y="316" width="130" height="22" rx="10" fill="#ffd36e" ${ol(3)}/>`;
    s += `<path d="M400 320C500 330 500 590 620 600L630 626C470 626 460 370 395 345Z" fill="#ff8fa3" ${ol()}/>`;
    s += `<path d="M560 596V630" stroke="#8fd0ff" stroke-width="12" stroke-linecap="round"/>`;
    // swings
    s += shadow(1250, 632, 210);
    s += `<path d="M1060 630L1105 330L1150 630M1350 630L1395 330L1440 630" fill="none" stroke="#ffb37a" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<rect x="1090" y="318" width="320" height="24" rx="12" fill="#ff8fa3" ${ol(3)}/>`;
    s += `<path d="M1180 342V530M1240 342V530M1290 342V505M1340 342V505" stroke="${BR}" stroke-opacity=".45" stroke-width="4"/>`;
    s += `<rect x="1165" y="524" width="90" height="18" rx="9" fill="#8fd0ff" ${ol(3)}/><rect x="1275" y="499" width="80" height="18" rx="9" fill="#ffd36e" ${ol(3)}/>`;
    s += bush(640, 640, 0.6, '#79cf6e') + bush(960, 632, 0.5, '#79cf6e');
    s += flower(180, 800, '#ff8fb1', 0.9) + flower(1420, 820, '#ffd36e', 0.9) + flower(220, 840, '#c9a8ff', 0.8);
    if (n) { s += `<rect x="732" y="440" width="12" height="190" rx="6" fill="#6b6f80"/><circle cx="738" cy="430" r="18" fill="#6b6f80"/>`; L.push(`<circle cx="738" cy="432" r="13" fill="#fff4c0"/>` + glow(738, 432, 80)); }
    return s;
  }),

  garden: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(560, [[460, 100], [420, 130], [500, 90], [400, 120]], '#c6edb4');
    s += ground(600, '#93db6f', 8);
    s += tree(1420, 500, 0.95, '#6cc77a');
    // birdhouse
    s += `<rect x="1150" y="360" width="14" height="150" fill="#b98157"/><path d="M1120 365L1157 320L1194 365Z" fill="#ff8fa3" ${ol(3)}/><rect x="1128" y="362" width="58" height="56" rx="8" fill="#ffd36e" ${ol(3)}/><circle cx="1157" cy="388" r="10" fill="#4a3428" opacity=".5"/>`;
    // sunflowers behind fence
    for (const [x, h] of [[120, 300], [200, 340], [280, 290]]) s += `<path d="M${x} 620V${620 - h}" stroke="#5aa84a" stroke-width="10" stroke-linecap="round"/><ellipse cx="${x - 22}" cy="${560 - h / 3}" rx="22" ry="10" fill="#6cc77a" transform="rotate(-25 ${x - 22} ${560 - h / 3})"/>` + blob([[x, 620 - h, 38]], '#ffd84d', true, 3) + `<circle cx="${x}" cy="${620 - h}" r="18" fill="#b07a4f"/>`;
    s += picket(450, 620);
    // flower bed along fence
    s += `<rect x="-10" y="612" width="1620" height="26" rx="12" fill="#a8714a" opacity=".55"/>`;
    const fc = ['#ff8fb1', '#ffd36e', '#c9a8ff', '#ff9f7a', '#8fd0ff'];
    for (let i = 0, x = 380; x < 1580; x += 85, i++) s += flower(x, 628, fc[i % 5], 0.85);
    // vegetable patch
    s += shadow(330, 800, 300, 0.1);
    s += `<rect x="70" y="680" width="520" height="125" rx="24" fill="#c98f5f" ${ol()}/><rect x="90" y="696" width="480" height="92" rx="16" fill="#8a5a3a"/>`;
    for (let x = 130; x < 560; x += 70) {
      if ((x / 70) % 2 < 1) s += blob([[x - 12, 722, 18], [x + 12, 722, 18], [x, 708, 18]], '#7fd06a', true, 2) + `<circle cx="${x}" cy="716" r="8" fill="#b6ec9a"/>`;
      else s += `<path d="M${x - 10} 730L${x} 760L${x + 10} 730Z" fill="#ff9a3c"/><path d="M${x} 730l-12-24M${x} 730v-28M${x} 730l12-24" stroke="#5aa84a" stroke-width="6" stroke-linecap="round"/>`;
    }
    for (let x = 140; x < 560; x += 90) s += blob([[x, 772, 12], [x + 16, 768, 12]], '#6cc77a', false);
    s += bush(1380, 690, 0.7, '#79cf6e');
    return s;
  }),

  street: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(520, [[500, 80], [600, 120], [600, 70]], '#c6edb4');
    s += ground(600, '#93db6f', 4);
    const house = (x, w, h, body, roof, door) => {
      const top = 600 - h;
      let t = `<rect x="${x + w * 0.66}" y="${top - h * 0.4}" width="34" height="${h * 0.3}" rx="6" fill="#d98a6a" ${ol(3)}/>`;
      t += `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="12" fill="${body}" ${ol()}/>`;
      t += `<path d="M${x - 24} ${top + 8}L${x + w / 2} ${top - h * 0.5}L${x + w + 24} ${top + 8}Z" fill="${roof}" ${ol()}/>`;
      t += `<circle cx="${x + w / 2}" cy="${top - h * 0.18}" r="22" fill="#fff" ${ol(3)}/><circle cx="${x + w / 2}" cy="${top - h * 0.18}" r="15" fill="${n ? '#3d4f8f' : '#bfe6ff'}"/>`;
      if (n) L.push(`<circle cx="${x + w / 2}" cy="${top - h * 0.18}" r="15" fill="#ffe08a"/>`);
      t += win(x + 26, top + 34, 64, 64, n, L) + win(x + w - 90, top + 34, 64, 64, n, L);
      t += `<path d="M${x + w / 2 - 34} 600V${600 - 80}A34 34 0 0 1 ${x + w / 2 + 34} ${600 - 80}V600Z" fill="${door}" ${ol(3)}/><circle cx="${x + w / 2 + 18}" cy="560" r="5" fill="#fff4c0"/>`;
      t += `<rect x="${x + w / 2 - 50}" y="596" width="100" height="12" rx="5" fill="#e6dccd"/>`;
      return t;
    };
    s += house(90, 250, 230, '#ffc2cf', '#ff7f95', '#8fd0ff');
    s += house(450, 230, 270, '#fff0a8', '#ffa45c', '#ff8fa3');
    s += tree(770, 600, 0.55, '#6cc77a');
    s += house(890, 250, 235, '#c4e8ff', '#6fa8e8', '#ffd36e');
    s += house(1250, 240, 260, '#d9f2c4', '#8fcf6a', '#c9a8ff');
    // sidewalk + road
    s += `<rect y="606" width="1600" height="100" fill="#efe7da"/>`;
    for (let x = 0; x < 1600; x += 140) s += `<path d="M${x} 606V706" stroke="${BR}" stroke-opacity=".08" stroke-width="3"/>`;
    s += `<rect y="700" width="1600" height="18" fill="#d6ccbe"/><rect y="718" width="1600" height="190" fill="#b9bfcc"/>`;
    for (let x = 40; x < 1600; x += 200) s += `<rect x="${x}" y="805" width="110" height="14" rx="7" fill="#fff" opacity=".7"/>`;
    // lamp posts
    for (const x of [400, 1200]) {
      s += `<rect x="${x - 6}" y="420" width="12" height="205" rx="6" fill="#6b6f80"/><path d="M${x - 22} 430L${x - 16} 400H${x + 16}L${x + 22} 430Z" fill="#6b6f80"/>`;
      s += `<ellipse cx="${x}" cy="425" rx="12" ry="9" fill="${n ? '#3d4f8f' : '#fff4c0'}"/>`;
      if (n) L.push(`<ellipse cx="${x}" cy="425" rx="12" ry="9" fill="#fff4c0"/>` + glow(x, 430, 90));
    }
    return s;
  }, { sunAt: [1150, 100], clouds: [[260, 120, 0.9], [760, 80, 0.7], [1440, 130, 0.5]] }),

  beach: (o = {}) => outdoor(o, (n, L) => {
    let s = `<rect y="440" width="1600" height="200" fill="#58c4e6"/><rect y="440" width="1600" height="40" fill="#8fe0f2"/>`;
    for (const [y, op] of [[500, 0.5], [550, 0.45], [590, 0.4]]) {
      let d = `M-20 ${y}`;
      for (let x = -20; x < 1620; x += 120) d += `q30 -12 60 0t60 0`;
      s += `<path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="${op}"/>`;
    }
    // sailboat
    s += `<path d="M1010 455H1110L1095 475H1025Z" fill="#ff8fa3"/><path d="M1060 452V380L1100 448Z" fill="#fff"/><path d="M1056 452V392L1025 448Z" fill="#ffe58a"/>`;
    if (n) L.push(`<path d="M820 470h120M840 500h80M810 530h140M850 560h60" stroke="#fff4c8" stroke-width="6" stroke-linecap="round" opacity=".45"/>`);
    // sand
    let d = 'M-20 900V615';
    for (let x = -20; x < 1620; x += 200) d += `Q${x + 100} 595 ${x + 200} 615`;
    s += `<path d="${d}V900Z" fill="#fff" opacity=".7" transform="translate(0 -8)"/><path d="${d}V900Z" fill="#ffe3a3"/>`;
    for (const [x, y] of [[600, 780], [1000, 840], [300, 870], [1180, 720]]) s += `<ellipse cx="${x}" cy="${y}" rx="28" ry="6" fill="#e8c27a" opacity=".5"/>`;
    // palm tree
    s += shadow(190, 640, 120);
    s += `<path d="M170 640Q150 480 230 330" fill="none" stroke="#c98f5f" stroke-width="40" stroke-linecap="round"/><path d="M170 640Q150 480 230 330" fill="none" stroke="${BR}" stroke-opacity=".12" stroke-width="40" stroke-dasharray="6 28"/>`;
    const leaf = (a) => `<path d="M230 330Q${q(230 + Math.cos(a) * 90)} ${q(330 + Math.sin(a) * 90 - 70)} ${q(230 + Math.cos(a) * 190)} ${q(330 + Math.sin(a) * 190)}Q${q(230 + Math.cos(a) * 80)} ${q(330 + Math.sin(a) * 80 + 34)} 230 330Z" fill="#5fbf72" ${ol(3)}/>`;
    for (const a of [-2.9, -2.2, -1.4, -0.7, 0.1, 0.7, 2.5]) s += leaf(a);
    s += `<circle cx="218" cy="345" r="16" fill="#a8744d"/><circle cx="244" cy="350" r="16" fill="#a8744d"/>`;
    // umbrella + towel
    s += `<rect x="1180" y="690" width="260" height="120" rx="16" fill="#8fd0ff" opacity=".85" transform="rotate(-6 1310 750)"/><path d="M1190 730l250 -26M1195 770l250 -26" stroke="#fff" stroke-width="12" opacity=".6"/>`;
    const canopy = 'M1130 420Q1150 300 1300 300Q1450 300 1470 420Q1428 395 1385 420Q1342 395 1300 420Q1257 395 1215 420Q1172 395 1130 420Z';
    s += `<path d="M1330 720L1300 300" stroke="#fffaf2" stroke-width="12" stroke-linecap="round"/>`;
    s += `<path d="${canopy}" fill="#ff8fa3"/><path d="M1300 300Q1235 330 1215 420Q1257 395 1300 420Z" fill="#fff" opacity=".75"/><path d="M1300 300Q1430 310 1470 420Q1428 395 1385 420Q1370 340 1300 300Z" fill="#fff" opacity=".75"/><path d="${canopy}" fill="none" ${ol()}/><circle cx="1300" cy="296" r="10" fill="#ffd36e" ${ol(2)}/>`;
    return s;
  }, { sky: '#a3e0ff', sunAt: [880, 130], clouds: [[420, 140, 0.9], [1250, 110, 0.7]] }),

  farm: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(560, [[460, 120], [520, 90], [440, 140], [400, 100]], '#c6edb4');
    s += `<path d="M700 545Q1100 470 1660 520V620H700Z" fill="#e8e08a" opacity=".8"/>`;
    for (let i = 0; i < 6; i++) s += `<path d="M${720 + i * 10} ${560 + i * 10}Q1100 ${490 + i * 12} 1660 ${535 + i * 14}" fill="none" stroke="#c9b85a" stroke-width="4" opacity=".5"/>`;
    s += ground(615, '#93db6f', 8);
    s += tree(1480, 560, 0.8, '#6cc77a');
    // silo
    s += shadow(600, 630, 80);
    s += `<rect x="540" y="250" width="120" height="380" rx="14" fill="#d8dde8" ${ol()}/><path d="M540 260Q540 190 600 190Q660 190 660 260Z" fill="#8fb7e8" ${ol()}/>`;
    for (const y of [330, 410, 490, 570]) s += `<path d="M544 ${y}H656" stroke="${BR}" stroke-opacity=".18" stroke-width="4"/>`;
    // barn
    s += shadow(320, 632, 240);
    s += `<path d="M110 632V380L170 300L320 230L470 300L530 380V632Z" fill="#e8574f" ${ol()}/>`;
    s += `<path d="M90 392L170 292L320 214L470 292L550 392" fill="none" stroke="#fffaf2" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<rect x="220" y="440" width="200" height="192" rx="8" fill="#c94440" stroke="#fffaf2" stroke-width="14"/><path d="M227 447L413 625M413 447L227 625M320 440V632" stroke="#fffaf2" stroke-width="12"/>`;
    s += `<rect x="285" y="300" width="70" height="80" rx="10" fill="#fffaf2"/><rect x="295" y="310" width="50" height="60" rx="6" fill="${n ? '#3d4f8f' : '#a8603a'}"/>`;
    if (n) L.push(`<rect x="285" y="300" width="70" height="80" rx="10" fill="#ffe27a" opacity=".25"/><rect x="295" y="310" width="50" height="60" rx="6" fill="#ffe08a"/>`);
    // fence + hay
    s += woodFence(520, 640, 700, 1620);
    s += shadow(1240, 650, 90);
    s += `<rect x="1150" y="560" width="180" height="90" rx="30" fill="#f2cf63" ${ol()}/><ellipse cx="1150" cy="605" rx="26" ry="45" fill="#e8b84a" ${ol(3)}/><path d="M1200 580h100M1190 615h120" stroke="#d9a63a" stroke-width="5" stroke-linecap="round"/>`;
    s += bush(760, 650, 0.6, '#79cf6e');
    s += flower(1450, 820, '#ff8fb1', 0.9) + flower(120, 830, '#ffd36e', 0.9);
    return s;
  }),

  forest: (o = {}) => outdoor(o, (n, L) => {
    let s = '';
    for (const [x, sc] of [[120, 0.7], [330, 0.85], [560, 0.7], [790, 0.8], [1020, 0.72], [1250, 0.85], [1470, 0.75]]) s += tree(x, 590, sc, '#bfe6b0', false);
    s += hills(620, [[560, 60], [560, 40], [600, 70]], '#a9e195');
    s += ground(620, '#93db6f', 8);
    s += `<path d="M640 900Q700 780 760 700Q800 650 790 618H850Q860 650 840 700Q820 780 960 900Z" fill="#f2deb0" opacity=".85"/>`;
    s += tree(130, 660, 1.35, '#5fbf72') + tree(420, 640, 1.0, '#7fd06a');
    s += tree(1180, 640, 1.0, '#7fd06a') + tree(1470, 660, 1.4, '#5fbf72');
    const shroom = (x, y, k) => `<rect x="${x - 10 * k}" y="${y - 34 * k}" width="${20 * k}" height="${34 * k}" rx="${8 * k}" fill="#fff4e0" ${ol(2)}/><path d="M${x - 34 * k} ${y - 30 * k}Q${x} ${y - 80 * k} ${x + 34 * k} ${y - 30 * k}Z" fill="#ff6f6f" ${ol(3)}/><circle cx="${x - 12 * k}" cy="${y - 46 * k}" r="${6 * k}" fill="#fff"/><circle cx="${x + 12 * k}" cy="${y - 42 * k}" r="${5 * k}" fill="#fff"/>`;
    s += shroom(560, 668, 1) + shroom(600, 676, 0.7) + shroom(1010, 672, 0.9);
    s += bush(300, 690, 0.7, '#79cf6e') + bush(1320, 700, 0.75, '#79cf6e');
    s += flower(230, 820, '#ff8fb1', 0.9) + flower(1380, 840, '#ffd36e', 0.9);
    if (n) {
      const r = rng(5);
      for (let i = 0; i < 14; i++) { const x = q(150 + r() * 1300), y = q(300 + r() * 500); L.push(`<circle cx="${x}" cy="${y}" r="14" fill="#fff59a" opacity=".25"/><circle cx="${x}" cy="${y}" r="5" fill="#fffbc8"/>`); }
    }
    return s;
  }, { sky: '#b5e6ff', clouds: [[700, 120, 0.8], [1050, 70, 0.5]] }),

  snow: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(520, [[500, 140], [420, 200], [520, 120], [400, 160]], '#e3eefc');
    for (const [x, y] of [[420, 400], [480, 420], [1500, 440]]) s += pine(x, y, 0.35, '#9fcfb4', true, false);
    // cabin on far hill
    s += `<rect x="1110" y="400" width="120" height="80" rx="8" fill="#c98f5f"/><path d="M1095 405L1170 350L1245 405Z" fill="#fff"/><rect x="1195" y="355" width="20" height="40" fill="#a8744d"/><rect x="1130" y="425" width="34" height="30" rx="4" fill="${n ? '#3d4f8f' : '#bfe6ff'}"/>`;
    s += `<path d="M1205 345q-15 -25 5 -45t0 -50" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".7"/>`;
    if (n) L.push(`<rect x="1130" y="425" width="34" height="30" rx="4" fill="#ffe08a"/>` + glow(1147, 440, 40));
    s += hills(640, [[640, 160], [520, 70], [580, 110]], '#f4f8ff', 1, true);
    s += ground(625, '#fbfdff', 10);
    for (const [x, y, rx] of [[400, 700, 220], [1100, 790, 260], [760, 860, 200]]) s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${q(rx * 0.12)}" fill="#bcd4f0" opacity=".35"/>`;
    s += pine(110, 660, 1.1, '#4fae7a', true) + pine(280, 640, 0.8, '#5fbf8a', true);
    s += pine(1330, 640, 0.85, '#5fbf8a', true) + pine(1500, 670, 1.15, '#4fae7a', true);
    const r = rng(9);
    for (let i = 0; i < 70; i++) s += `<circle cx="${q(r() * 1600)}" cy="${q(r() * 620)}" r="${q(3 + r() * 5)}" fill="#fff" opacity=".85"/>`;
    return s;
  }, { sky: '#a9dcff', clouds: [[300, 140, 0.9], [900, 90, 0.7]] }),

  castle: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(520, [[500, 90], [600, 120], [600, 80]], '#c6edb4');
    const stone = '#ece0f6', stone2 = '#ddcdee';
    const merlons = (x0, x1, y) => { let t = ''; for (let x = x0; x < x1 - 20; x += 70) t += `<rect x="${x}" y="${y - 40}" width="44" height="50" rx="8" fill="${stone}" ${ol(3)}/>`; return t; };
    // back wall
    s += merlons(300, 1300, 370) + `<rect x="280" y="360" width="1040" height="270" rx="10" fill="${stone}" ${ol()}/>`;
    const r = rng(17);
    for (let i = 0; i < 22; i++) s += `<rect x="${q(300 + r() * 980)}" y="${q(380 + r() * 220)}" width="60" height="26" rx="10" fill="${stone2}" opacity=".6"/>`;
    // banners
    for (const [x, c] of [[420, '#ff8fb1'], [1120, '#8fd0ff']]) s += `<path d="M${x} 400H${x + 70}V510L${x + 35} 485L${x} 510Z" fill="${c}" ${ol(3)}/><path d="M${x + 35} 425l14 18-14 18-14-18Z" fill="#ffd36e"/>`;
    // towers
    const tower = (x) => {
      let t = `<rect x="${x}" y="210" width="190" height="420" rx="14" fill="${stone}" ${ol()}/>`;
      t += `<path d="M${x - 20} 222L${x + 95} 60L${x + 210} 222Z" fill="#ff8fb1" ${ol()}/><path d="M${x + 95} 62V20" stroke="${BR}" stroke-opacity=".5" stroke-width="5"/><path d="M${x + 97} 20L${x + 150} 34L${x + 97} 48Z" fill="#ffd36e" ${ol(2)}/>`;
      t += `<path d="M${x + 70} 360V320A25 25 0 0 1 ${x + 120} 320V360Z" fill="${n ? '#3d4f8f' : '#6a5a8a'}" ${ol(3)}/>`;
      if (n) L.push(`<path d="M${x + 70} 360V320A25 25 0 0 1 ${x + 120} 320V360Z" fill="#ffe08a"/>` + glow(x + 95, 335, 50));
      return t;
    };
    s += tower(130) + tower(1280);
    // gatehouse
    s += merlons(640, 960, 270) + `<rect x="630" y="260" width="340" height="370" rx="14" fill="${stone}" ${ol()}/>`;
    s += `<circle cx="800" cy="330" r="30" fill="#fff" ${ol(3)}/><circle cx="800" cy="330" r="20" fill="${n ? '#3d4f8f' : '#bfe6ff'}"/>`;
    if (n) L.push(`<circle cx="800" cy="330" r="20" fill="#ffe08a"/>`);
    s += `<path d="M710 632V470A90 90 0 0 1 890 470V632Z" fill="#c98b5b" ${ol()}/><path d="M755 400V632M800 382V632M845 400V632" stroke="${BR}" stroke-opacity=".2" stroke-width="5"/><circle cx="830" cy="550" r="8" fill="#ffd36e"/>`;
    // courtyard
    s += `<rect y="626" width="1600" height="280" fill="#f2dfb8"/>`;
    for (let i = 0; i < 26; i++) s += `<ellipse cx="${q(r() * 1600)}" cy="${q(660 + r() * 220)}" rx="${q(24 + r() * 20)}" ry="10" fill="#e2c996" opacity=".55"/>`;
    s += bush(560, 640, 0.6, '#79cf6e') + bush(1050, 640, 0.6, '#79cf6e');
    return s;
  }, { sunAt: [1110, 120], clouds: [[480, 130, 0.8], [1000, 200, 0.5]] }),

  zoo: (o = {}) => outdoor(o, (n, L) => {
    let s = hills(560, [[460, 110], [520, 140], [480, 90], [400, 120]], '#c6edb4');
    s += ground(610, '#9bd86f', 8);
    // rocky enclosure left
    s += blob([[300, 540, 110], [250, 470, 60]], '#cfc0a6') + blob([[150, 580, 80]], '#ddd0b8') + blob([[440, 590, 64]], '#e4d8c2') + `<circle cx="270" cy="470" r="26" fill="#fff" opacity=".22"/><circle cx="130" cy="545" r="20" fill="#fff" opacity=".22"/><path d="M300 520l20 26-12 24" fill="none" stroke="${BR}" stroke-opacity=".2" stroke-width="4" stroke-linecap="round"/>`;
    // hut right
    s += shadow(1300, 632, 160) + `<rect x="1180" y="440" width="240" height="192" rx="16" fill="#f2cf9a" ${ol()}/><path d="M1262 632V560A38 38 0 0 1 1338 560V632Z" fill="#a8744d" ${ol(3)}/>`;
    s += `<path d="M1140 460L1300 320L1460 460Q1300 490 1140 460Z" fill="#e6b84a" ${ol()}/>`;
    for (let x = 1180; x < 1440; x += 40) s += `<path d="M${x} 466L${x + 6} 482" stroke="#c9952a" stroke-width="5" stroke-linecap="round"/>`;
    // sign with paw print
    s += `<rect x="776" y="420" width="14" height="210" fill="#b98157"/><rect x="900" y="420" width="14" height="210" fill="#b98157"/><rect x="740" y="330" width="210" height="110" rx="24" fill="#ffd36e" ${ol()}/>`;
    for (let x = 750; x < 950; x += 40) s += `<rect x="${x}" y="334" width="16" height="102" fill="#4a3428" opacity=".12"/>`;
    s += `<ellipse cx="845" cy="398" rx="24" ry="20" fill="#a8744d"/><circle cx="815" cy="365" r="10" fill="#a8744d"/><circle cx="835" cy="352" r="10" fill="#a8744d"/><circle cx="857" cy="352" r="10" fill="#a8744d"/><circle cx="877" cy="365" r="10" fill="#a8744d"/>`;
    s += tree(620, 600, 0.65, '#6cc77a') + tree(1530, 640, 1.0, '#5fbf72');
    s += woodFence(540, 640, -20, 1620, 160);
    // pond
    s += `<ellipse cx="290" cy="740" rx="230" ry="50" fill="#7fd0ef" ${ol(3)}/><path d="M200 735q20-8 40 0M330 750q20-8 40 0" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>`;
    s += bush(1150, 720, 0.6, '#79cf6e') + flower(1420, 830, '#ff8fb1', 0.9);
    return s;
  }),

  // ---------------- fantasy ----------------
  space: (o = {}) => {
    let s = `<rect width="1600" height="900" fill="#26225e"/>`;
    s += `<circle cx="1100" cy="250" r="260" fill="#6a4fb0" opacity=".2"/><circle cx="400" cy="420" r="200" fill="#4f6fc0" opacity=".18"/>`;
    s += stars(110, 3, 20, 600);
    // ringed planet
    s += `<ellipse cx="300" cy="210" rx="150" ry="36" fill="none" stroke="#ffd6a0" stroke-width="16" transform="rotate(-14 300 210)"/>`;
    s += `<circle cx="300" cy="210" r="88" fill="#ffb36b" ${ol()}/><path d="M220 180Q300 165 380 190M215 230Q300 215 385 238" fill="none" stroke="#ff9a52" stroke-width="12" stroke-linecap="round" opacity=".7"/><circle cx="270" cy="175" r="22" fill="#fff" opacity=".2"/>`;
    s += `<path d="M150 210A150 36 0 0 0 450 210" fill="none" stroke="#ffd6a0" stroke-width="16" stroke-linecap="round" transform="rotate(-14 300 210)"/>`;
    // blue planet
    s += `<circle cx="1300" cy="170" r="62" fill="#7fd0ff" ${ol()}/><circle cx="1280" cy="150" r="14" fill="#5fb0e8"/><circle cx="1320" cy="195" r="10" fill="#5fb0e8"/><circle cx="1285" cy="148" r="18" fill="#fff" opacity=".18"/>`;
    s += `<circle cx="880" cy="110" r="26" fill="#ff9fc8"/><circle cx="1040" cy="380" r="14" fill="#9be07a" opacity=".8"/>`;
    // shooting star
    s += `<path d="M560 120L700 70" stroke="#fff4c0" stroke-width="6" stroke-linecap="round" opacity=".6"/>` + sparkle(705, 68, 16, '#fff4c0');
    // moon surface
    s += hills(610, [[500, 60], [600, 40], [600, 70]], '#a39cc8');
    s += ground(620, '#d8d3ec', 14);
    for (const [x, y, rx] of [[260, 700, 90], [700, 820, 120], [1150, 690, 70], [1380, 820, 100], [520, 660, 40], [960, 760, 50]]) s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${q(rx * 0.3)}" fill="#bdb6db"/><ellipse cx="${x}" cy="${q(y + rx * 0.06)}" rx="${q(rx * 0.82)}" ry="${q(rx * 0.22)}" fill="#c8c2e2"/>`;
    s += blob([[120, 640, 40], [170, 650, 28]], '#bdb6db') + blob([[1500, 650, 36], [1460, 660, 22]], '#bdb6db');
    return s;
  },

  underwater: (o = {}) => {
    let s = `<rect width="1600" height="900" fill="#3fb6e0"/>`;
    for (let y = 60; y <= 420; y += 60) s += `<rect width="1600" height="${y}" fill="#a8e8f8" opacity=".09"/>`;
    for (const [x, w] of [[200, 120], [600, 160], [1050, 130], [1380, 100]]) s += `<path d="M${x} 0H${x + w}L${x + w * 2.2} 900H${x + w * 0.8}Z" fill="#fff" opacity=".07"/>`;
    s += hills(600, [[500, 120], [600, 80], [600, 140]], '#5fa8d8', 0.6);
    let d = 'M-20 900V625';
    for (let x = -20; x < 1620; x += 260) d += `Q${x + 130} 600 ${x + 260} 625`;
    s += `<path d="${d}V900Z" fill="#f5dca0"/>`;
    for (const [x, y] of [[500, 760], [900, 840], [1200, 740], [300, 860]]) s += `<path d="M${x - 30} ${y}q15-8 30 0t30 0" stroke="#e0c07a" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    // seaweed
    const weed = (x, h, c) => `<path d="M${x} 640q-25 ${-h / 4} 0 ${-h / 2}t0 ${-h / 2}" fill="none" stroke="${c}" stroke-width="18" stroke-linecap="round"/>`;
    s += weed(80, 360, '#4fbf7a') + weed(130, 280, '#6fd08a') + weed(1480, 380, '#4fbf7a') + weed(1530, 300, '#6fd08a') + weed(640, 160, '#6fd08a') + weed(1000, 140, '#4fbf7a');
    // corals
    const branch = (x, c) => `<g fill="none" stroke="${c}" stroke-width="28" stroke-linecap="round"><path d="M${x} 650V500M${x} 600Q${x - 55} 585 ${x - 62} 500M${x} 565Q${x + 55} 550 ${x + 60} 470M${x - 40} 590Q${x - 100} 585 ${x - 108} 545M${x + 40} 545Q${x + 95} 540 ${x + 102} 505"/></g>`;
    s += branch(300, '#ff8fb1') + branch(1250, '#ff9f7a');
    s += `<rect x="462" y="560" width="16" height="90" rx="8" fill="#ff9a2a"/>` + blob([[470, 520, 56], [420, 548, 38], [520, 548, 38]], '#ffb84d') + `<path d="M470 600V475M470 560L420 520M470 560L520 520M470 530L440 490M470 530L500 490" stroke="#ff9a2a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += blob([[1100, 630, 50], [1060, 640, 34], [1140, 640, 34]], '#c9a8ff') + `<path d="M1070 620q30-20 60 0M1065 640q35-20 70 0" fill="none" stroke="#a888e8" stroke-width="5" stroke-linecap="round"/>`;
    s += blob([[200, 650, 46], [250, 660, 30]], '#8fa0b8') + blob([[1380, 655, 40], [1420, 662, 26]], '#8fa0b8');
    // bubbles
    for (const [x, y, r] of [[520, 360, 14], [540, 300, 9], [510, 250, 6], [1160, 420, 12], [1180, 360, 8], [1150, 310, 5], [820, 160, 10], [840, 110, 6]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".2" stroke="#fff" stroke-width="3" stroke-opacity=".7"/>`;
    return s;
  },
};
