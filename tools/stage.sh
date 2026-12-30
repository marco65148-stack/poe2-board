#!/bin/bash
# 照 GitHub Pages 的部署方式在本機組一份網站
#   tools/stage.sh [放網站的上層資料夾，預設 /tmp/poe2-site]
# 開來看：cd /tmp/poe2-site && python3 -m http.server 8099，網址 http://localhost:8099/poe2-board/
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; S="${1:-/tmp/poe2-site}/poe2-board"
rm -rf "$S"; mkdir -p "$S"; cd "$ROOT"
cp -r index.html board.html compare.html assets data builds ice-shot "$S/"
find "$S" -name '*.b64' | while read -r f; do base64 -d "$f" > "${f%.b64}"; rm "$f"; done
for f in OFL.txt board-serif.woff2 bronze_frame.webp button_plate.webp divider_gem.webp ember_vignette.webp gem_socket.webp medallion_base.webp obsidian_stone_tile.webp rare_header.webp unique_header.webp; do cp "$S/assets/$f" "$S/ice-shot/assets/"; done
echo "$S"
