#!/usr/bin/env bash
# Steam entry point: start the local server, open the game full-screen in Chrome, check for new
# content in the background, and clean up when the game or Chrome exits.
set -uo pipefail
BASE="${MRM_HOME:-$HOME/.local/share/mr-reid-mysteries}"
PORT="${MRM_PORT:-8787}"
BIN="$BASE/bin"
PROFILE="$HOME/.var/app/com.google.Chrome/data/mr-reid-profile"
LOG="$BASE/launch.log"
exec >>"$LOG" 2>&1
echo "=== $(date '+%F %T') launch"

# First run with no release yet: fetch synchronously.
[ -e "$BASE/current" ] || "$BIN/update.sh"
[ -e "$BASE/current" ] || { echo "no content available"; exit 1; }

# Stop a stale server from an earlier crash.
pkill -f "server.py --root $BASE/current" 2>/dev/null
python3 "$BIN/server.py" --root "$BASE/current" --port "$PORT" &
SERVER=$!

# Look for new content while we play; the game picks it up when you return to the menu.
( sleep 2; "$BIN/update.sh" ) &

for _ in $(seq 1 50); do
  curl -sf "http://127.0.0.1:$PORT/api/version" >/dev/null && break
  sleep 0.1
done

mkdir -p "$PROFILE"
flatpak run --branch=stable --arch=x86_64 com.google.Chrome \
  --user-data-dir="$PROFILE" \
  --kiosk --start-fullscreen \
  --no-first-run --no-default-browser-check --disable-translate \
  --disable-features=Translate,TranslateUI,MediaRouter \
  --autoplay-policy=no-user-gesture-required \
  --disable-pinch --overscroll-history-navigation=0 \
  --password-store=basic \
  --app="http://127.0.0.1:$PORT/game/" &
CHROME=$!

# Whichever ends first (Bye-bye button stops the server; Steam "Exit game" kills Chrome), stop the other.
wait -n "$SERVER" "$CHROME"
kill "$SERVER" 2>/dev/null
if kill -0 "$CHROME" 2>/dev/null; then
  kill "$CHROME" 2>/dev/null
  sleep 1
  pgrep -f "mr-reid-profile" >/dev/null && pkill -f "mr-reid-profile"
fi
wait 2>/dev/null
echo "=== $(date '+%F %T') exit"
