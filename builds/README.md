# 新增流派說明

網站首頁（根目錄 `index.html`）是「流派切換」外殼，按鈕清單由 `data/builds.json` 決定，新增流派不必改程式。

## 加入第 3、第 4 套流派

1. **放網頁**：把新流派的網頁資料夾放進 `builds/<代號>/`（例如 `builds/lightning-spear/index.html`），或放在根目錄下的子資料夾（像 `ice-shot/`）。
2. **登記流派**：在 `data/builds.json` 的 `builds` 陣列加一筆：

   ```json
   { "id": "lightning-spear", "label": "閃電之矛", "subtitle": "副標題", "src": "./builds/lightning-spear/index.html", "embedParam": true, "theme": "ice" }
   ```

   | 欄位 | 說明 |
   | --- | --- |
   | `id` | 代號，用在網址 `?build=<代號>`，不可重複 |
   | `label` | 按鈕文字 |
   | `subtitle` | 副標題（寬螢幕顯示在按鈕旁，滑鼠停留也會顯示） |
   | `src` | 網頁路徑，相對於網站根目錄 |
   | `embedParam` | 設為 `true` 時，內嵌網址會加上 `?embed=1` |
   | `theme` | 選中顏色：`ice` 為冰藍紫，`chaos` 為紫炎，其他值或不填為古銅金 |
   | `sections` | 選填。分類代號對應到頁面內的區塊 `id`；頁面已用同名 `id` 就不用填 |
   | `default` | 只有一筆設為 `true`：沒有指定流派時預設開啟 |
   | `acceptSyncHash` | 只有一筆設為 `true`：接收遊戲電腦同步連結（`#r=`）的流派 |

3. **加入部署**：`builds/` 資料夾會自動複製。若放在根目錄其他子資料夾，要在 `.github/workflows/pages.yml` 的複製步驟加上它。若新流派需要共用圖檔與字型，就照 `ice-shot` 的方式，在 `.b64` 解碼迴圈之後，把 11 個共用檔從 `_site/assets/` 複製進該資料夾的 `assets/`。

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
