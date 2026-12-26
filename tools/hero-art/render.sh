#!/bin/bash
# 重新產生某個流派的主視覺（手機版、桌機版、比較卡縮圖）
#   tools/hero-art/render.sh poison|ice|chaos|flame 輸出資料夾 [draft]
# draft 只算小圖，用來看構圖；完整版兩張共約 5 到 10 分鐘（2 核心）。
# 需要：gcc、python3，pip install numpy opencv-python-headless cairocffi
set -e
case "$1" in poison) T=0;; ice) T=1;; chaos) T=2;; flame) T=3;; *) echo "用法：$0 poison|ice|chaos|flame 輸出資料夾 [draft]"; exit 1;; esac
HERE="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$2"; OUT="$(cd "$2" && pwd)"; W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
gcc -O3 -march=native -ffast-math -fopenmp "$HERE/hero.c" -o "$W/hero" -lm
gcc -O3 -march=native -ffast-math -fopenmp "$HERE/kuwa.c" -o "$W/kuwa" -lm
export KUWA="$W/kuwa"
if [ "$3" = draft ]; then MW=550 MH=338 DW=880 DH=396 S=1; else MW=1100 MH=676 DW=1760 DH=792 S=4; fi
shot(){ # 名稱 寬 高 鏡頭(1 手機 0 桌機) 後製模式
  "$W/hero" $T $2 $3 $4 $S "$W/$1.raw" > "$W/$1.txt"
  python3 "$HERE/post.py" $T $2 $3 "$W/$1.raw" "$W/$1.txt" "$W/$1.png" $5
}
shot m $MW $MH 1 m; shot d $DW $DH 0 d
python3 - "$W" "$OUT" "$1" <<'PY'
import cv2, sys
w, out, name = sys.argv[1:]
m, d = cv2.imread(w + '/m.png'), cv2.imread(w + '/d.png')
q = cv2.IMWRITE_WEBP_QUALITY
cv2.imwrite(f'{out}/{name}-m.webp', m, [q, 82])
cv2.imwrite(f'{out}/{name}-d.webp', d, [q, 84])
h, x = m.shape[:2]; y = int(h * .05)
cv2.imwrite(f'{out}/{name}-t.webp', cv2.resize(m[y:y + int(x * 7 / 16)], (640, 280), interpolation=cv2.INTER_AREA), [q, 80])
PY
ls -la "$OUT/$1"-*.webp
