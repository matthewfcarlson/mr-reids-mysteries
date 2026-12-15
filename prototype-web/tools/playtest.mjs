#!/usr/bin/env node
// Automated playtest in headless Chrome (needs Node 22+ and Google Chrome/Chromium).
//
//   node tools/playtest.mjs                    # auto-play every episode, report PASS/FAIL
//   node tools/playtest.mjs --ep <id>          # one episode
//   node tools/playtest.mjs --ep <id> --shots  # also screenshot every puzzle/scene step -> playtest-shots/<id>/
//   node tools/playtest.mjs --url "/game/index.html?..." --out shot.png   # screenshot any page
//
// Set CHROME=/path/to/chrome if it isn't found automatically.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? (args[i + 1] ?? true) : d; };
const has = k => args.includes(k);

const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ...playwrightChromes(),
].find(p => p && fs.existsSync(p));
function playwrightChromes() {
  // `npx playwright install chromium` puts a browser here (used on CI / cloud machines)
  const base = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base).sort().reverse().flatMap(d => [
    path.join(base, d, 'chrome-linux64', 'chrome'), path.join(base, d, 'chrome-linux', 'chrome'),
    path.join(base, d, 'chrome-linux64', 'headless_shell'), path.join(base, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
  ]);
}
if (!CHROME) { console.error('Chrome not found; set CHROME=...'); process.exit(2); }

const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const httpPort = await freePort();
const server = spawn('python3', ['-m', 'http.server', String(httpPort), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const dbgPort = await freePort();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mrm-chrome-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--no-first-run',
  `--remote-debugging-port=${dbgPort}`, `--user-data-dir=${profile}`, '--window-size=1600,900', 'about:blank',
], { stdio: 'ignore' });

function cleanup() { try { chrome.kill(); } catch {} try { server.kill(); } catch {} try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} }
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(130); });

// ---- minimal CDP client ----
let ws, msgId = 0;
const pending = new Map();
const consoleLines = [];
async function connect() {
  let target;
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${dbgPort}/json`)).json();
      target = list.find(t => t.type === 'page');
      if (target) break;
    } catch {}
    await sleep(100);
  }
  if (!target) throw new Error('could not connect to Chrome');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    else if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
      consoleLines.push(`[${m.params.type}] ${text}`);
    } else if (m.method === 'Runtime.exceptionThrown') {
      consoleLines.push(`[exception] ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
}
function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) => pending.set(id, { res, rej }));
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  return r.result?.value;
}
async function goto(url) { await send('Page.navigate', { url: `http://127.0.0.1:${httpPort}${url}` }); }
async function waitTitle(re, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const t = await evaluate('document.title');
    if (re.test(t || '')) return t;
    await sleep(150);
  }
  return null;
}
async function screenshot(file) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
}

await connect();
let exitCode = 0;
try {
  if (opt('--url')) {
    await goto(opt('--url'));
    await sleep(Number(opt('--wait', 2500)));
    const out = opt('--out', 'playtest-shot.png');
    await screenshot(out);
    console.log('saved', out);
  } else {
    const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'catalog.json'), 'utf8'));
    const ids = opt('--ep') ? [opt('--ep')] : catalog.episodes.map(e => e.id);
    for (const id of ids) {
      consoleLines.length = 0;
      await goto(`/game/index.html?test=1&ep=${encodeURIComponent(id)}`);
      const title = await waitTitle(/^TEST (PASS|FAIL)/, 180000);
      const bad = consoleLines.filter(l => /exception|\[error\]|missing art|no audio/.test(l));
      const ok = title && title.startsWith('TEST PASS') && !bad.length;
      console.log(`${ok ? 'PASS' : 'FAIL'} ${id}${title ? '' : ' (timed out at ' + (await evaluate('window.__step')) + ')'}`);
      if (!ok) { exitCode = 1; console.log('  ' + (title || '')); bad.slice(0, 20).forEach(l => console.log('  ' + l)); }
      if (has('--shots')) {
        const ep = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'episodes', id, 'episode.json'), 'utf8'));
        const dir = path.join(ROOT, 'playtest-shots', id);
        fs.rmSync(dir, { recursive: true, force: true });
        const want = new Set(['scene', 'choose', 'find', 'path', 'count', 'tap', 'reveal']);
        for (const ch of ep.chapters) {
          for (let i = 0; i < ch.steps.length; i++) {
            const st = ch.steps[i];
            if (!want.has(st.type)) continue;
            consoleLines.length = 0;
            await goto(`/game/index.html?test=1&ep=${encodeURIComponent(id)}&stopAt=${ch.id}:${i}`);
            const t = await waitTitle(/SHOT READY|TEST (PASS|FAIL)/, 60000);
            await sleep(st.type === 'scene' ? 200 : 900);
            const f = path.join(dir, `${ch.id}-${String(i).padStart(2, '0')}-${st.type}.png`);
            await screenshot(f);
            if (!t || !t.includes('SHOT')) console.log('  shot did not freeze:', f, t);
          }
        }
        console.log(`  screenshots in ${path.relative(ROOT, dir)}/`);
      }
    }
  }
} catch (e) {
  console.error(e); exitCode = 1;
} finally {
  cleanup();
  process.exit(exitCode);
}
