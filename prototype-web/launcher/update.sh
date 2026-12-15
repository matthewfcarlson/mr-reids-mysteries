#!/usr/bin/env bash
# Download the newest content from GitHub, validate it, and atomically switch to it.
# Safe to run any time (also while the game is running). On any failure the current release stays.
set -uo pipefail
BASE="${MRM_HOME:-$HOME/.local/share/mr-reid-mysteries}"
# shellcheck disable=SC1091
[ -f "$BASE/config" ] && . "$BASE/config"
REPO_URL="${REPO_URL:-}"
BRANCH="${BRANCH:-main}"
LOG="$BASE/update.log"
exec 9>"$BASE/.update.lock"
flock -n 9 || { echo "update already running"; exit 0; }
log() { echo "$(date '+%F %T') $*" | tee -a "$LOG"; }

[ -n "$REPO_URL" ] || { log "no REPO_URL in $BASE/config; skipping update"; exit 0; }
mkdir -p "$BASE/releases"

if [ ! -d "$BASE/repo/.git" ]; then
  rm -rf "$BASE/repo"
  timeout 120 git clone --quiet --depth 1 --branch "$BRANCH" "$REPO_URL" "$BASE/repo" || { log "clone failed (offline?)"; exit 1; }
else
  git -C "$BASE/repo" remote set-url origin "$REPO_URL"
  timeout 120 git -C "$BASE/repo" fetch --quiet --depth 1 origin "$BRANCH" || { log "fetch failed (offline?)"; exit 1; }
fi
SHA=$(git -C "$BASE/repo" rev-parse --short=12 FETCH_HEAD 2>/dev/null || git -C "$BASE/repo" rev-parse --short=12 HEAD)
CUR=$(basename "$(readlink -f "$BASE/current" 2>/dev/null)" 2>/dev/null || true)
if [ "$SHA" = "$CUR" ]; then log "up to date ($SHA)"; exit 0; fi

TMP="$BASE/releases/.tmp-$SHA"
rm -rf "$TMP"; mkdir -p "$TMP"
git -C "$BASE/repo" archive "$SHA" | tar -x -C "$TMP" || { log "extract failed"; rm -rf "$TMP"; exit 1; }
if ! python3 "$TMP/tools/validate.py" --root "$TMP" --quick >>"$LOG" 2>&1; then
  log "new content $SHA failed validation; keeping $CUR"
  rm -rf "$TMP"; exit 1
fi
rm -rf "$BASE/releases/$SHA"
mv "$TMP" "$BASE/releases/$SHA"
ln -sfn "releases/$SHA" "$BASE/current.new" && mv -Tf "$BASE/current.new" "$BASE/current"
# keep the launcher scripts themselves up to date: syntax-check, then replace atomically
# (copy + mv, so a running launch.sh/update.sh keeps reading its old file safely)
mkdir -p "$BASE/bin"
for f in "$BASE/current/launcher/"*.sh "$BASE/current/launcher/server.py"; do
  n=$(basename "$f")
  case "$n" in
    *.sh) bash -n "$f" || { log "skipping $n (syntax error)"; continue; } ;;
    *.py) python3 -m py_compile "$f" 2>/dev/null || { log "skipping $n (syntax error)"; continue; } ;;
  esac
  cp -f "$f" "$BASE/bin/.$n.new" && chmod +x "$BASE/bin/.$n.new" && mv -f "$BASE/bin/.$n.new" "$BASE/bin/$n"
done
log "updated $CUR -> $SHA"
# prune: keep the 3 newest releases (never the current one)
ls -1dt "$BASE/releases/"*/ 2>/dev/null | tail -n +4 | while read -r d; do
  [ "$(readlink -f "$d")" = "$(readlink -f "$BASE/current")" ] || rm -rf "$d"
done
exit 0
