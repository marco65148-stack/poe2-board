#!/bin/bash
# 一次跑完所有測試；全部通過最後會印「全部通過」
#   tools/test.sh [chrome 或 chromium 的路徑]
# 需要：node 與 playwright（npm i -g playwright）、python 的 playwright（pip install playwright）
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; SITE="$(mktemp -d)"; PORT="${PORT:-8791}"
"$ROOT/tools/stage.sh" "$SITE" > /dev/null
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$SITE" > /dev/null 2>&1 & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$SITE"' EXIT
export NODE_PATH="${NODE_PATH:-$(npm root -g)}" POE2_TEST_SITE="$SITE" CHROMIUM_ARGS='["--no-sandbox"]'
[ -n "$1" ] && export CHROMIUM_PATH="$1"
cd "$ROOT"
python3 tools/patch-board.py --check
python3 tools/check-data.py
if grep -rnE '待確認|需遊戲內核對|譯名待' data ice-shot/assets/*.json builds/*/assets/*.json; then echo '還有沒查完的內容'; exit 1; fi
node tests/routes.test.cjs
node tests/evis-math.test.cjs
node tests/loop-math.test.cjs
node --test tests/ice-math.test.cjs > /dev/null && echo "ice-math passed"
node tests/site-smoke.cjs
python3 tests/eviscerate-smoke.py "http://127.0.0.1:$PORT/poe2-board/" $1
python3 tests/frostflame-smoke.py "http://127.0.0.1:$PORT/poe2-board/" $1
if python3 -c 'import fontTools' 2> /dev/null; then python3 tools/update-fonts.py --check ${1:+--chrome "$1"}; else echo '沒有 fonttools，略過標題缺字檢查'; fi
if command -v WebKitWebDriver > /dev/null && command -v Xvfb > /dev/null; then python3 tools/check-safari.py 390; else echo '沒有 WebKit，略過 Safari 版面檢查（iPhone 用的引擎，裝法寫在 tools/check-safari.py）'; fi
echo "全部通過"
