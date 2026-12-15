#!/usr/bin/env bash
# One-time install on the handheld (Bazzite / SteamOS-like). Nothing is installed system-wide.
#   bash install.sh https://github.com/<you>/mr-reid-mysteries.git
# Adds "Mr. Reid's Mysteries" to Steam (via steamos-add-to-steam) and an hourly update timer.
set -euo pipefail
REPO_URL="${1:-}"
BASE="${MRM_HOME:-$HOME/.local/share/mr-reid-mysteries}"
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$BASE/bin" "$BASE/releases"
cp -f "$HERE/"*.sh "$HERE/server.py" "$BASE/bin/"
chmod +x "$BASE/bin/"*.sh
if [ -n "$REPO_URL" ]; then
  printf 'REPO_URL=%q\nBRANCH=main\n' "$REPO_URL" > "$BASE/config"
fi
[ -f "$BASE/config" ] || printf 'REPO_URL=\nBRANCH=main\n' > "$BASE/config"

# Icon + desktop entry (Steam uses the Name= for the library entry)
ICON="$BASE/icon.png"
[ -f "$HERE/icon.png" ] && cp -f "$HERE/icon.png" "$ICON"
DESKTOP="$HOME/.local/share/applications/mr-reid-mysteries.desktop"
mkdir -p "$(dirname "$DESKTOP")"
cat > "$DESKTOP" <<EOF
[Desktop Entry]
Type=Application
Name=Mr. Reid's Mysteries
Comment=Cozy detective adventures for little sleuths
Exec=$BASE/bin/launch.sh
Icon=$ICON
Categories=Game;
Terminal=false
EOF

# Hourly background update so new mysteries are ready before you launch
UNIT_DIR="$HOME/.config/systemd/user"
mkdir -p "$UNIT_DIR"
cat > "$UNIT_DIR/mr-reid-update.service" <<EOF
[Unit]
Description=Mr. Reid's Mysteries content update
[Service]
Type=oneshot
ExecStart=$BASE/bin/update.sh
EOF
cat > "$UNIT_DIR/mr-reid-update.timer" <<EOF
[Unit]
Description=Check for new Mr. Reid's Mysteries hourly
[Timer]
OnBootSec=2min
OnUnitActiveSec=1h
Persistent=true
[Install]
WantedBy=timers.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now mr-reid-update.timer >/dev/null 2>&1 || true

# Fetch content now (no-op without REPO_URL)
"$BASE/bin/update.sh" || true

if [ "${SKIP_STEAM:-0}" != "1" ] && command -v steamos-add-to-steam >/dev/null; then
  steamos-add-to-steam "$DESKTOP" || echo "Could not add to Steam automatically; add $DESKTOP as a non-Steam game."
fi
echo "Installed to $BASE"
