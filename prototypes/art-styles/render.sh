#!/usr/bin/env bash
# Play a style headless and save its key screenshots, a contact sheet and a video.
#   prototypes/art-styles/render.sh puppet|3d|hybrid [out-dir]
set -euo pipefail
style="${1:?style: puppet, 3d or hybrid}"
out="${2:-$(cd "$(dirname "$0")" && pwd)/shots}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
mkdir -p "$out"
rm -rf "$out/frames-$style" "$out/$style"-0*.png
cargo build --manifest-path "$root/Cargo.toml" -p art-styles --release -q
"$root/target/release/art-styles" --style "$style" --auto --record --shots "$out"
ffmpeg -loglevel error -y -pattern_type glob -i "$out/$style-0*.png" \
  -vf "scale=640:-1,tile=2x4" -frames:v 1 "$out/$style-sheet.png"
ffmpeg -loglevel error -y -framerate 30 -pattern_type glob -i "$out/frames-$style/*.png" \
  -c:v libx264 -pix_fmt yuv420p -crf 23 "$out/$style.mp4"
rm -rf "$out/frames-$style"
echo "$out/$style.mp4"
