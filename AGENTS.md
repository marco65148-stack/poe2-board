# poe2-board 交接說明

給接手的人或 AI（Codex、Claude、Grok 都適用）。動手前先看完這一頁。

- 網站：https://marco65148-stack.github.io/poe2-board/
- 純靜態網頁，沒有打包步驟，HTML、CSS、JS 直接改。
- 推到 `main` 就會自動上線（`.github/workflows/pages.yml`），通常不到一分鐘。

## 每次動手的順序

1. 先 `git pull` 拿最新版。這個 repo 會有不同的人和 AI 輪流改，拿舊檔強推（force push）會蓋掉別人的修改。
2. 改完跑 `tools/test.sh`，最後要看到「全部通過」。
3. 用手機寬度（390）和電腦寬度（1280）把三個流派都看過一次。
4. 推 `main`，等部署完成，再開線上網站確認。

## 想改什麼，去改哪個檔

| 想改什麼 | 檔案 |
| --- | --- |
| 三頁共用的外觀：顏色、面板、標題、按鈕、技能卡、裝備牌 | `assets/theme.css` |
| 三頁共用的元件和圖示 | `assets/guide.js` |
| 流派名稱、流派屬性、距離／造價／操作、比較卡、分類名稱 | `data/builds.json` |
| 最上面的流派列和分類列 | `index.html`、`assets/shell.js`、`assets/shell.css` |
| 毒爆：介紹、防雷、30 秒看懂的文字 | `assets/board-hero.js` 最上面的 `TEXT` |
| 毒爆：版面對應 | `assets/board-hero.js`、`assets/board-unified.css` |
| 冰霜：攻略內容 | `ice-shot/assets/build_data.json`、`extras.json` |
| 冰霜：畫面和計算 | `ice-shot/assets/app.js`、`ice-math.js` |
| 剔骨：攻略內容 | `builds/eviscerate/assets/build_data.json` |
| 剔骨：畫面和計算 | `builds/eviscerate/assets/app.js`、`evis-math.js`、`styles.css`（只放這頁才有的東西） |
| 主視覺圖 | `assets/hero/`，產圖工具在 `tools/hero-art/` |
| 新增流派 | 看 `builds/README.md` |

## 毒爆頁是特例

`assets/index-BwgK_J6M.js` 和 `assets/index-D5Iys_sh.css` 是編譯後的檔案，**原始碼不在這個 repo**。請不要手改這兩個檔。

- 主程式每次互動（勾獎勵、展開技能、開選單）都會把 `#app` 整個重畫。`board-hero.js` 的 `dress()` 會在每次重畫後跑一次，把共用外觀套回去。要加東西就加在 `dress()` 裡。
- 只改外觀和文字，用上面兩個 `board-*` 檔就夠。
- 要改功能（角色同步、市集建議、星盤），得先向站主要原始碼。
- 同步連結是網址後面的 `#r=…`，會由外殼轉給毒爆頁。改網址或轉址時，`#` 後面的內容要保留。

## 規則

- **三頁要一致。** 外觀只改 `theme.css`，不要在某一頁另外寫一套；流派之間只差主色（`<html data-theme="poison｜ice｜chaos">`）。`tests/site-smoke.cjs` 會檢查三頁開頭的結構和尺寸相同。
- **改了 CSS 或 JS 要換版號。** 網址後面的 `?v=` 不換，手機可能還拿到舊檔。一次換完：
  `grep -rl '?v=trio1' --include=*.html . | xargs sed -i 's/?v=trio1/?v=新版號/g'`（換完記得把這行的舊版號也改掉）。JSON 不用換。
- **標題加了新字要重做字型。** 標題字型只收用到的字，缺字會粗細不一。跑 `tools/update-fonts.py`，用法寫在檔案開頭。
- **手機優先。** 360 寬不能左右捲動，按鈕至少 44 高。
- **圖一律自製。** 不放遊戲官方圖檔、截圖或現成角色。
- **數字要有來源和日期。** 查不到就寫「待確認」，不要猜。
- 文字用繁體中文，口語、短句。
- 勾選進度存在瀏覽器（localStorage、IndexedDB），不要改既有的鍵名和清單 `id`，不然大家的進度會不見。

## 目前已知的狀況

- 冰霜和剔骨的輔助寶石一律畫成象牙色，因為查不到可靠的寶石屬性顏色；毒爆的顏色來自角色資料。
- 毒爆頁沒有同步角色時顯示示範資料，畫面上有標示。
