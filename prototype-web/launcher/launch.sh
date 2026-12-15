#!/usr/bin/env bash
# Steam entry point: start the local server, open the game full-screen in Chrome, check for new
# content in the background, and clean up when the game or Chrome exits.
set -uo pipefail
BASE="${MRM_HOME:-$HOME/.local/share/mr-reid-mysteries}"
PORT="${MRM_PORT:-8787}"
BIN="$BASE/bin"
PROFILE="$HOME/.var/app/com.google.Chrome/data/mr-reid-profile"
LOG="$BASE/launch.log"
# shellcheck disable=SC1091
[ -f "$BASE/config" ] && . "$BASE/config"
EXTRA=()
# Optional: DEBUG_PORT=9222 in config exposes Chrome DevTools on localhost (for remote testing over ssh)
[ -n "${DEBUG_PORT:-}" ] && EXTRA+=(--remote-debugging-port="$DEBUG_PORT" --remote-allow-origins=http://127.0.0.1:"$DEBUG_PORT")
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
  --password-store=basic "${EXTRA[@]}" \
  --app="http://127.0.0.1:$PORT/game/" &
CHROME=$!

cleanup() {
  trap - TERM INT HUP EXIT
  kill "$SERVER" 2>/dev/null
kill "$CHROME" 2>/dev/null
# Chrome runs inside the flatpak sandbox, so killing `flatpak run` doesn't always reach it.
# Match only our dedicated profile so a normal Chrome window is never touched.
PAT='user-data-dir=[^ ]*/mr-reid-profile'
for _ in 1 2 3 4 5 6; do
  pgrep -f -- "$PAT" >/dev/null || break
  pkill -TERM -f -- "$PAT"
  sleep 0.5
done
pkill -KILL -f -- "$PAT" 2>/dev/null
echo "=== $(date '+%F %T') exit"
}
# Steam "Exit game" signals us; the Bye-bye button stops the server; closing Chrome ends it too.
trap cleanup TERM INT HUP EXIT
wait -n "$SERVER" "$CHROME"
cleanup
