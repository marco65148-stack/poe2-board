# poe2-board 交接說明

預設流派是冰霜射擊（`ice-shot`）。毒爆箭矢已從流派列和比較卡移除。`board.html` 只接收 `#r=…` 同步連結，由外殼直接載入，不要加回 `data/builds.json`。

給接手的人或 AI（Codex、Claude、Grok 都適用）。動手前先看完這一頁。

- 網站：https://marco65148-stack.github.io/poe2-board/
- 純靜態網頁，沒有打包步驟，HTML、CSS、JS 直接改。
- 推到 `main` 就會自動上線（`.github/workflows/pages.yml`），通常不到一分鐘。

## 每次動手的順序

1. 先 `git pull` 拿最新版。這個 repo 會有不同的人和 AI 輪流改，拿舊檔強推（force push）會蓋掉別人的修改。
2. 改完跑 `tools/test.sh`，最後要看到「全部通過」。
3. 用手機寬度（390）和電腦寬度（1280）把每個流派**每一個畫面都用眼睛看過**，不是只看測試有沒有過。iPhone 的瀏覽器全部是 Safari 引擎，只用 Chrome 看會漏掉東西：跑 `python3 tools/check-safari.py 390 --shots 資料夾`，會把每一段畫面存成圖。
4. 推 `main`，等部署完成，再開線上網站確認。

## 想改什麼，去改哪個檔

| 想改什麼 | 檔案 |
| --- | --- |
| 每頁共用的外觀：顏色、面板、標題、按鈕、技能卡、裝備牌 | `assets/theme.css` |
| 每頁共用的元件和圖示 | `assets/guide.js` |
| 流派名稱、流派屬性、距離／造價／操作、比較卡、分類名稱 | `data/builds.json` |
| 最上面的流派列和分類列 | `index.html`、`assets/shell.js`、`assets/shell.css` |
| 毒爆：介紹、防雷、30 秒看懂的文字 | `assets/board-hero.js` 最上面的 `TEXT` |
| 毒爆：版面對應 | `assets/board-hero.js`、`assets/board-unified.css` |
| 毒爆：章節獎勵的地點和拿法 | `tools/rewards.py`（改完要跑一次） |
| 毒爆：編譯檔裡的功能和文字 | `tools/patch-board.py`（改完要跑一次） |
| 毒爆：沒同步時的示範角色（技能、天賦、已拿獎勵） | `tools/demo-character.json`（改完跑 `tools/patch-board.py`） |
| 天賦星盤的畫圖（每頁共用） | `assets/star-map.js` |
| 冰霜、剔骨、冰炎的星盤面板（選階段、搜尋、這一檔要改什麼） | `assets/tree-panel.js` |
| 冰霜、剔骨、冰炎每個階段點哪些天賦 | `tools/solve-routes.py`（產生 `data/routes.json`，不要手改） |
| 天賦節點的名稱和效果（每頁共用） | `tools/check-tree.py`（遊戲改版後跑） |
| 冰霜：攻略內容 | `ice-shot/assets/build_data.json`、`extras.json` |
| 冰霜：畫面和計算 | `ice-shot/assets/app.js`、`ice-math.js` |
| 剔骨：攻略內容 | `builds/eviscerate/assets/build_data.json` |
| 剔骨：畫面和計算 | `builds/eviscerate/assets/app.js`、`evis-math.js`、`styles.css`（只放這頁才有的東西） |
| 冰炎：攻略內容、價格、計算器每一格的數字 | `builds/frostflame/assets/build_data.json` |
| 冰炎：畫面和計算 | `builds/frostflame/assets/app.js`、`loop-math.js`、`styles.css`（只放這頁才有的東西） |
| 「跟你的角色比」：讀代碼、比對 | `assets/char-code.js`（只算不畫，node 也能跑） |
| 「跟你的角色比」：角色卡、貼代碼的說明、技能卡和裝備牌上的小標記 | `assets/char-panel.js`，樣式在 `theme.css` 的 `.me` |
| 每個階段怎麼判斷做到了沒 | 各頁 `build_data.json` 的 `auto`、`wear`、`more`，寫法看 `builds/README.md` 的「跟你的角色比」 |
| 英文對官方繁中的名稱表 `data/names-1_0.json` | `tools/update-names.py`（遊戲改版後重跑，不要手改） |
| 核對寶石、輔助、需求、精魂的數字（每個流派） | `tools/check-data.py`（`test.sh` 會自動跑，遊戲改版後加 `--update`） |
| 主視覺圖 | `assets/hero/`，產圖工具在 `tools/hero-art/` |
| 裝備比較：貼上物品、跟身上那件比 | `compare.html`、`assets/item-parse.js`、`assets/item-compare.js`、`data/compare-weights.json` |
| 裝備比較：聯盟名稱（交易站、poe.ninja 連結） | `data/compare-config.json` |
| 新增流派 | 看 `builds/README.md` |

## 毒爆頁是特例

`assets/index-BwgK_J6M.js` 和 `assets/index-D5Iys_sh.css` 是編譯後的檔案，**原始碼不在這個 repo**。不要直接手改。

- **要改編譯檔的功能或文字：** 在 `tools/patch-board.py` 的 `PATCHES` 加一筆（說明、原字串、新字串），跑 `python3 tools/patch-board.py`。已經套用的會跳過，對不上會報錯。拿到新的編譯檔時，整批重跑就好。
- **要改章節獎勵的地點、拿法、標題：** 改 `tools/rewards.py` 的表，跑 `python3 tools/rewards.py`。它會寫進 `data/tree-1_0.min.json`，那個檔壓成一行，不要手改。
- 主程式每次互動（勾獎勵、展開技能、開選單）都會把 `#app` 整個重畫。`board-hero.js` 的 `dress()` 會在每次重畫後跑一次，把共用外觀套回去。要加東西就加在 `dress()` 裡。
- 只改外觀，用上面兩個 `board-*` 檔就夠。
- 天賦星盤已經換成每頁共用的 `assets/star-map.js`（`board.html` 裡要排在編譯檔前面），編譯檔裡原本那份沒在用。
- 大改功能（角色同步、市集建議），還是先向站主要原始碼比較穩。
- 貼上角色代碼後，`board-hero.js` 的 `feed()` 會把角色存成 `pasted-code` 這隻，整頁換成它；移除時清掉、回到示範角色。獎勵勾選跟著這隻走：第一次貼會把示範角色上自己勾過的帶過來，代碼看得出來已經領的幫忙勾，不會取消任何勾選。主程式透過 `window.PoeBoard`（`patch-board.py` 開的）交出存檔功能。
- 真的角色（同步或貼代碼）的技能卡不畫「展開」、孔數和算不出來的傷害，名稱改用一般字型；示範角色維持原樣。判斷寫在 `skill()` 和 `fillHero()`。
- 「跟開荒示範比」用的是 `data/poison-demo.json`，由 `tools/patch-board.py` 從示範角色產生，不要手改。
- 同步連結是網址後面的 `#r=…`，會由外殼轉給毒爆頁。改網址或轉址時，`#` 後面的內容要保留。

## 規則

- **每頁要一致。** 外觀只改 `theme.css`，不要在某一頁另外寫一套；流派之間只差主色（`<html data-theme="poison｜ice｜chaos｜flame">`）。`tests/site-smoke.cjs` 會檢查每頁開頭的結構和尺寸相同。
- **改了 CSS 或 JS 要換版號。** 網址後面的 `?v=` 不換，手機可能還拿到舊檔。一次換完：
  `grep -rl '?v=1230e' --include=*.html . | xargs sed -i 's/?v=1230e/?v=新版號/g'`（換完記得把這行的舊版號也改掉）。JSON 不用換。
- **標題加了新字要重做字型。** 標題字型只收用到的字，缺字會粗細不一。跑 `tools/update-fonts.py`，用法寫在檔案開頭；`--check` 會告訴你缺哪些字。內容會一直變的名稱（天賦名）用一般字型，不要用標題字型。
- **手機優先。** 360 寬不能左右捲動，按鈕至少 44 高。字不能跑出框、不能被按鈕蓋住（`tests/layout-audit.js` 會抓）。不要用 `word-break:keep-all`，Safari 遇到標點也不換行，整句會衝出去。
- **標題和名稱不能斷在詞中間**（「開啟彈／幕」「冷卻時／間恢復」）。從資料帶出來的標題、裝備名、輔助名都用 `Guide.phrase()`（`app.js` 裡叫 `ph`），不要直接放 `esc()`。成對的屬性數字寫半形斜線（282/156），全形的會被拆成兩行。
- **圖一律自製。** 不放遊戲官方圖檔、截圖或現成角色。
- **數字要有來源和日期。** 查不到就去查，還是查不到就不要寫上去，也不要猜。「待確認」這種字不要留在上線的頁面，`tools/test.sh` 會擋。
- **寶石和數字用官方資料對。** 改技能、輔助、能力值、精魂之後跑 `python3 tools/check-data.py`：輔助掛不上去、那個等級還掉不到、屬性或精魂加錯都會報錯。傳奇裝備的詞綴範圍官方檔沒有整理，對照 `github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2` 的 `src/Data/Uniques/`。
- **名稱以官方繁中為準。** 技能、輔助、地名、王、道具的官方繁中字串在 `github.com/repoe-fork/poe2` 的 `data/Traditional Chinese/`（跟著遊戲版本更新）：`world_areas.json` 地名、`skill_gems.json` 寶石、`base_items/QuestItem.json` 任務道具、`audio.json` 有 NPC 和王的名字。網路攻略常把國服譯名轉成繁體，不能直接用。
- **說「檢查過了」之前，要真的每個按鈕都按過。** 包括整章完成、用過篩選、剛打開還沒載完的狀態。
- **真人的角色代碼不要放進 repo。** 測試用的代碼由 `tests/make-code.cjs` 現做。角色只存在使用者的瀏覽器，不送出去。
- **改了階段的技能、傳奇、過關清單，要一起改判斷。** `tests/char-code.test.cjs` 會照攻略做出每個階段的角色，沒有剛好 100% 就是名稱或判斷寫錯。
- 文字用繁體中文，口語、短句。
- 勾選進度存在瀏覽器（localStorage、IndexedDB），不要改既有的鍵名和清單 `id`，不然大家的進度會不見。

## 目前已知的狀況

- 「跟你的角色比」讀的是 Path of Building 2 的匯出碼，拿法有三種（poe.ninja、流亡編年史、Path of Building 2）。台服那條 2026-12-26 只確認登入頁和「登入 台服 帳號」還在，沒有台服帳號可以走完；編年史給的如果是分享網址，頁面會給一顆按鈕打開純代碼。poe.ninja 和編年史都不要用程式去抓。
- 代碼不一定附面板數字（抗性、屬性），沒有就不比那幾項。天賦書看不出是哪一本，只有十二本全拿才確定；武器組設定、放在倉庫的裝備也看不到，看不出來的一律不說「沒做到」。
- 冰霜和剔骨的輔助寶石一律畫成象牙色；毒爆的顏色來自角色資料。官方檔 `skill_gems.json` 有每顆的 `color`（r 力量、g 敏捷、b 智慧），之後可以照它上色。
- 天賦星盤的節點名稱和效果已對到 1.0.1（2026-12-25）。遊戲改版後跑 `tools/check-tree.py`，會列出哪些節點變了，加 `--apply` 直接更新。節點位置和連線還是 1.0.0 的。
- 天賦路線的來歷：冰霜是照原攻略的增減表還原的，攻略寫的 10 條換點步驟全部對得上（`tools/solve-routes.py` 每次都會驗），只有 3 個小點左右兩邊效果相同、分不出原作走哪邊。剔骨的大點是 Nerotox 公開的配置，先後順序和中間的小點是本站用最短路線排的，頁面上標「推論」，找到原作的順序要換掉。冰炎的階段六是範例角色真正點的 121 點（角色匯出碼裡有節點編號），階段一到五是本站改從僧侶起點接的最短路線，同樣標「推論」。天賦樹改版後都要重跑。
- 毒爆頁沒有同步角色時顯示示範資料，畫面上有標示。示範角色是一個真的做得出來的 38 級角色（天賦 45 點、精魂 60），內容一改，來過的人開頁時會自動換新，自己勾過的獎勵不會動。示範附的已拿獎勵幾項記在 `demoTicks`，靠它分辨有沒有自己勾過，不要拿掉。
- 剔骨頁的艾格納分基礎版（底材吸血長劍，14 力量、11 敏捷）和升級版（94/52）。升級版有四種底，英文名相同，繁中叫符鍛或符煉吸血長劍；底傷 100% 冰冷的是符鍛那種。Nerotox 用的是基礎版。
- 遊戲繁中的剔骨說明寫「先前每有一次打擊，便造成 5% 更少傷害」是翻譯錯誤，英文是 5% more，頁面照英文算。
- 第四章有兩筆獎勵的 `id` 帶著舊版地名（Isle Of Kin、Eye of Hinekora:Tribal Medicine），實際地點以 `tools/rewards.py` 為準。`id` 不要改，會弄丟使用者的進度。
- 冰霜頁的價格是 2026-12-20～23 的快照，剔骨頁是 12-24～25，冰炎頁是 12-18～26，彼此對不起來是正常的。
- 冰炎頁的來歷：站主貼了 Suiren_Conquerors（97 級夏烏拉侍僧）的 Path of Building 匯出碼，2026-12-26 解開後整理。技能、輔助、裝備、天賦照那隻角色；33 級試跑、65 級轉換、每個階段先後是本站排的，頁面標「推論」。原始貼文在 X，讀不到內容，不要寫成「貼文說」。poe.ninja 的角色和流派端點不開放給第三方用，不要用程式抓；經濟端點可以（規則在 poe.ninja/docs/api）。
- 冰炎頁不寫每秒傷害：Path of Building 只算得到龍捲本身（約 8.5 萬），算不到連鎖引爆，寫了會誤導。
- 冰炎階段六的星盤有兩個特例，寫在 `data/routes.json`：`from` 是另一個起點（人格分裂），`loose` 是不用連路的三個大點（受控的蛻變）。範例角色 97 級點了 121 點，照等級算應該是 120，多的 1 點來源不明。
- 蒼白君主的號令的親和詞綴，官方繁中檔只看得到「中階冰川親和」這種寫法，頁面的「高階冰川親和」照同一個格式，旁邊附英文名。
