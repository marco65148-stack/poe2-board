# 新增流派說明

預設流派是冰霜射擊（`ice-shot`）。毒爆箭矢已從流派列和比較卡移除。`board.html` 只接收 `#r=…` 同步連結，由外殼直接載入，不要加回 `data/builds.json`。

網站首頁（根目錄 `index.html`）是「流派切換」外殼，按鈕清單和流派比較卡都由 `data/builds.json` 決定。

## 步驟

1. **放網頁**：複製 `builds/eviscerate/` 改成 `builds/<代號>/` 最快，開頭結構、分類牌和共用元件都已經接好。要跟著改的地方：
   - `index.html`：標題、`?build=` 後面的代號、`data-theme`、主視覺檔名。
   - `assets/app.js`：進度的鍵名前綴（不改會和剔骨共用進度）、`Guide.kpis` 和 `Guide.compare` 的代號。
   - `assets/build_data.json`：全部內容。
   - 打擊計算器和巨人之血檢查是剔骨專用，用不到就拿掉。冰炎頁把這兩塊換成冷卻恢復計算器和三屬性檢查，可以參考。
   - 天賦路線寫進 `tools/solve-routes.py`，跑一次產生 `data/routes.json`；`TreePanel` 的 `build` 用同一個代號。
2. **登記流派**：在 `data/builds.json` 的 `builds` 陣列加一筆：

   ```json
   { "id": "lightning-spear", "label": "閃電之矛", "school": "閃電流", "subtitle": "副標題", "src": "./builds/lightning-spear/index.html", "embedParam": true,
     "theme": "storm", "icon": "storm", "thumb": "./assets/hero/storm-t.webp",
     "facts": { "range": "遠程", "cost": "中", "ops": "低", "fit": "適合誰" } }
   ```

   | 欄位 | 說明 |
   | --- | --- |
   | `id` | 代號，用在網址 `?build=<代號>`，不可重複 |
   | `label` | 按鈕文字，頁面大標題也用同一個名字 |
   | `school` | 屬性，顯示在名稱後面（中毒流、冰凍流、混沌流、自動流） |
   | `subtitle` | 副標題（寬螢幕顯示在按鈕旁，滑鼠停留也會顯示） |
   | `src` | 網頁路徑，相對於網站根目錄 |
   | `embedParam` | 設為 `true` 時，內嵌網址會加上 `?embed=1` |
   | `theme` | 主色：`poison` 綠、`ice` 藍、`chaos` 紫、`flame` 橘紅，不填為古銅金。新顏色要在 `assets/theme.css` 和 `assets/shell.css` 開頭各加一組 |
   | `icon` | 按鈕上的徽記，對應 `assets/shell.js` 的 `EMBLEM`；沒有就顯示菱形 |
   | `thumb` | 比較卡的小圖（640×280） |
   | `facts` | 距離、造價、操作、適合誰。主視覺的三格數字和每頁的比較卡都讀這裡，只要改一次 |
   | `sections` | 選填。分類代號對應到頁面內的區塊 `id`；頁面已用同名 `id` 就不用填 |
   | `default` | 只有一筆設為 `true`：沒有指定流派時預設開啟 |

3. **加入部署**：`builds/` 資料夾會自動複製。樣式和圖都從 `assets/` 共用，不用另外複製。
4. **做主視覺**：`assets/hero/<主色>-m.webp`（1100×676，手機）、`-d.webp`（1760×792，桌機，人物在右、左邊留暗給文字）、`-t.webp`（640×280，比較卡）。同一個人物、鏡頭和光線由 `tools/hero-art/` 算出來，新主題要在 `hero.c` 和 `post.py` 各加一組武器、顏色和背景。
5. **做字型**：把新頁加進 `tools/update-fonts.py` 的 `PAGES`，跑一次。
6. **加測試**：把新流派加進 `tests/site-smoke.cjs` 的 `BUILDS`（沒加會報錯）、版面檢查和星盤那兩段的清單，`tools/check-safari.py` 的 `PAGES`，`tools/check-data.py` 也加一段核對數字；再寫一支把每個按鈕都按過的測試（照 `tests/frostflame-smoke.py`），放進 `tools/test.sh`。
7. **流派列**：超過三個流派時，手機上的按鈕會自動縮小間距，四個剛好一排。要加到第五個，`assets/shell.css` 的 `.shell-tabs.many` 得重新排（兩排或改成選單），`tests/site-smoke.cjs` 會抓放不下的寬度。

## 跟你的角色比

貼一次 Path of Building 2 的代碼，每個流派都會跟著比。新流派要接四個地方：

1. `index.html`：主視覺後面放 `<section id="me" class="me" aria-label="跟你的角色比"></section>`，再載入 `char-code.js`、`char-panel.js`。
2. `app.js`：照剔骨頁的 `character()` 建立 `CharPanel`，畫完階段後叫 `me.update()`。`fill` 是貼上新角色時，幫忙填這一頁的判斷器和計算器。
3. `build_data.json` 每個階段加三個欄位：`wear`（這一檔要戴的傳奇，寫繁中名稱）、`auto`（和 `checks` 一樣長，每一項清單怎麼判斷，不能判斷的放 `null` 或空陣列）、`more`（清單沒寫、但也要比的）。技能、輔助、天賦大點不用寫，會自動比。
4. `tests/make-code.cjs` 的 `DATA` 加一行，`tests/char-code.test.cjs` 的 `BUILDS` 也加，`tests/char-smoke.py` 的 `PAGE` 也加。

一條判斷是一個陣列，第一格是種類：

| 寫法 | 意思 |
| --- | --- |
| `["res", 75]` | 火、冰、電抗性都到 75 |
| `["str", 94, 64]` | 力量到 94；只到 64 也算過，但會提醒升級版還差多少（第三格可省略）。`dex`、`int`、`es`、`life`、`evade`、`chaos`、`spirit`、`frenzy`、`cdr` 同樣寫法 |
| `["uniq", "原罪"]` | 身上有這件傳奇，可以寫好幾個 |
| `["own", "綠獠牙"]` | 有就算過，沒有就不說話（可能放在倉庫） |
| `["base", "解凍護符"]` | 身上有這種底材 |
| `["gem", "冰霜射擊", "狙擊"]` | 有這幾招 |
| `["any", "裂地斬", "無畏突刺"]` | 有其中一招 |
| `["sup", "冰霜射擊", "激怒"]` | 這招掛著這些輔助，等級比較高也算 |
| `["count", "彈幕", 2]`、`["quality", "鬼魂之舞", 20]` | 掛了幾顆輔助、品質多少 |
| `["both", "瀆神", "時空鎖鏈"]`、`["anysup", …]` | 放在同一組、任何一招掛著其中一顆 |
| `["set", "剔骨", 1]` | 設在武器組一（代碼不一定有寫，對得上才算） |
| `["node", "夢醒", "力量之選"]`、`["not", "凋零衰解", "後果"]` | 點了這些大點或選項、沒有點 |
| `["anoint", "一心多用"]`、`["asc", "Monk3", "夏烏拉侍僧"]` | 項鍊塗油、昇華 |
| `["mod", "水井之心", "額外.*傷害", "額外傷害"]`、`["line", "英文詞綴", "繁中"]` | 傳奇上有某種詞綴、任一件裝備有這句 |
| `["cold", 5]`、`["lowlife", 35]` | 幾件裝備帶冰冷詞綴、生命壓到多少以下 |
| `["or", [[…], […]], "都沒有時說什麼"]`、`["from", 60, […]]` | 其中一條成立、到了這個等級才看 |

看不出來的時候一律不說話，不要猜成「沒做到」。

## 外觀

每個流派共用 `assets/theme.css` 和 `assets/guide.js`，新頁也請載入這兩個檔，不要複製一份出去改。頁面自己的 CSS 只放這頁才有的東西。

常用元件：

| 元件 | 用途 |
| --- | --- |
| `.hero` | 主視覺：圖、名稱、下一步、三格數字、進度 |
| `.warns` | 置頂 3 大防雷 |
| `.folds` > `details.fold` | 30 秒看懂玩法、流派比較 |
| `h2.cat-h` > `span` | 分類牌（進度、技能、裝備、天賦） |
| `.sec-h` | 小節標題 |
| `.panel`、`.card` | 面板、小卡 |
| `.flow`、`.usage`、`.nums.n3`、`.sample` | 四格流程圖、長條圖、三格數字、範例角色 |
| `Guide.skillCard()`、`Guide.itemCard()` | 技能卡、裝備牌 |
| `Guide.kpis()`、`Guide.compare()` | 主視覺三格數字、比較卡 |
| `CharPanel()` | 跟你的角色比 |
| `.btn.gold`、`.btn`、`.btn.mk` | 主要動作、一般、外部連結 |

## 被嵌入時的建議

新流派頁面若會被外殼嵌入，建議在 `<head>` 盡早偵測 `window.self !== window.top` 或網址帶 `embed=1`，替 `<html>` 加上 `embedded` 類別，並隱藏自己的「回養成中心」之類的返回按鈕，避免和上方流派切換列重複。可參考 `ice-shot/index.html` 的寫法。

外殼與各流派同網域，存在瀏覽器的資料（localStorage、IndexedDB）是共用的，鍵名請加上流派前綴，避免互相覆蓋。

## 共用分類（每個流派都一樣）

外殼有一條固定分類列：**總覽 → 進度 → 技能 → 裝備 → 天賦**，設定在 `data/builds.json` 的 `categories`。切換流派時會停在同一分類，所以新流派請照同樣順序排版，並放上這五個 `id`：

| `id` | 放什麼 |
| --- | --- |
| `overview` | 流派介紹、防雷、懶人工具、流派比較 |
| `progress` | 養成階段、過關清單 |
| `skills` | 技能與輔助、刷圖與打王連招 |
| `gear` | 裝備重點、採購順序、價格 |
| `passives` | 天賦、昇華 |

頁面內不要再放自己的導覽列。
