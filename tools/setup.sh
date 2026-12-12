#!/usr/bin/env bash
# One-time authoring setup: Python venv with Piper TTS (+ bundled ffmpeg fallback), and a headless
# Chrome for tools/playtest.mjs if none is installed. Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip >/dev/null 2>&1 || true
.venv/bin/pip install -q piper-tts imageio-ffmpeg
if ! node -e "process.exit(0)" 2>/dev/null; then echo "WARNING: node (22+) not found; playtest.mjs needs it"; fi
have_chrome=0
for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" /usr/bin/google-chrome /usr/bin/google-chrome-stable /usr/bin/chromium /usr/bin/chromium-browser; do
  [ -x "$c" ] && have_chrome=1
done
ls ~/.cache/ms-playwright/*/chrome-linux*/chrome >/dev/null 2>&1 && have_chrome=1
if [ "$have_chrome" = 0 ]; then
  echo "Installing headless Chromium via Playwright for playtests..."
  npx -y playwright@latest install chromium || echo "WARNING: could not install Chromium; playtest.mjs won't run"
fi
echo "setup done. Build with: .venv/bin/python tools/build.py"
