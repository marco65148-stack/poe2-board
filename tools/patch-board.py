#!/usr/bin/env python3
"""修補毒爆頁的編譯檔 assets/index-BwgK_J6M.js（原始碼不在這個 repo）。

    python3 tools/patch-board.py          套用全部修補，已套用的會跳過
    python3 tools/patch-board.py --check  只檢查是不是都套用了

要改這個編譯檔，就在 PATCHES 加一筆（說明, 原本的字串, 換成的字串），同一串有好幾處要一起換，
就在後面加上處數。不要直接手改，
這樣拿到新的編譯檔時可以整批重套。找不到原字串會直接報錯，不會改到一半。
沒有同步角色時顯示的示範角色在 tools/demo-character.json，改完同樣跑這支（會一起更新 data/poison-demo.json）。
"""
import hashlib
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
FILE = HERE.parent / 'assets' / 'index-BwgK_J6M.js'
SPEC = HERE.parent / 'data' / 'poison-demo.json'
DEMO = json.loads((HERE / 'demo-character.json').read_text(encoding='utf-8'))
ROWS = 'forEach(e=>e.addEventListener("click",()=>'

PATCHES = [
    ('天賦樹和獎勵資料每次都確認有沒有新版，不再永遠用手機裡的舊檔',
     '{cache:"force-cache"}', '{cache:"no-cache"}'),

    ('整章完成後仍然可以打開（原本永遠打不開）',
     'o=this.openActs.has(e)&&!r;return`<div class="acc">',
     'o=this.openActs.has(e);return`<div class="acc">'),
    ('章節標題標明目前是開還是關',
     '<button class="acc-h" data-act="${e}">', '<button class="acc-h" data-act="${e}" aria-expanded="${o}">'),
    ('打開的章節在篩選下沒有東西時，說明原因',
     '${o?t.map(l=>this.renderRewardRow(l)).join(""):""}\n    </div>`}passReward(e){',
     '${o?t.map(l=>this.renderRewardRow(l)).join("")||\'<p class="reward-none">這一章沒有符合篩選的獎勵。</p>\':""}\n    </div>`}passReward(e){'),

    ('打勾或復原後，已經打開的章節不要收起來（原本會全部收掉、跳回第一章）',
     'pickDefaultAct(){if(this.openActs.clear(),!!this.tree){',
     'pickDefaultAct(){if(this.actsFor===this.currentId&&this.openActs.size)return;this.actsFor=this.currentId;if(this.openActs.clear(),!!this.tree){'),

    ('「還差」篩選：種類代號',
     'function Ut(s,e){const t=[];',
     'function rewardKind(s){return s.replace(/[＋\\d.]/g,"")}function Ut(s,e){const t=[];'),
    ('「還差」篩選：清除，並恢復原本打開的章節；那一類都拿完時自動清除',
     'renderRewards(){if(!this.tree)return"";const e=this.tree.campaign,t=e.filter(r=>this.progress?.campaign.rewards[r.id]?.checked).length,i=Ut(this.progress,e),a=Gt(this.progress,e);return',
     'clearMissing(){this.missingFilter="",this.filterReward="all",this.actsKept&&(this.openActs=this.actsKept,this.actsKept=null)}renderRewards(){if(!this.tree)return"";const e=this.tree.campaign,t=e.filter(r=>this.progress?.campaign.rewards[r.id]?.checked).length,i=Ut(this.progress,e),a=Gt(this.progress,e);this.missingFilter&&!i.some(r=>rewardKind(r)===rewardKind(this.missingFilter))&&this.clearMissing();return'),
    ('「還差」篩選：按下去看得出來有選到',
     '<button class="chip" data-miss="${m(r)}">${m(r)}</button>',
     '<button class="chip ${this.missingFilter&&rewardKind(r)===rewardKind(this.missingFilter)?"on":""}" data-miss="${m(r)}">${m(r)}</button>'),
    ('「還差」篩選：再按一次取消，並直接打開有符合的章節（原本要重新整理才清得掉）',
     '"[data-miss]").' + ROWS + '{this.missingFilter=e.dataset.miss,this.filterReward="todo",this.render(),this.mountTree()}))',
     '"[data-miss]").' + ROWS + '{const t=e.dataset.miss;this.missingFilter&&rewardKind(t)===rewardKind(this.missingFilter)?this.clearMissing():(this.missingFilter||(this.actsKept=new Set(this.openActs)),this.missingFilter=t,this.filterReward="todo",this.openActs=new Set((this.tree?.campaign??[]).filter(i=>this.passReward(i)).map(i=>i.act))),this.render(),this.mountTree()}))'),
    ('按「全部／未拿／高價值」時，一併取消「還差」篩選',
     '"[data-rfilter]").' + ROWS + '{this.filterReward=e.dataset.rfilter,',
     '"[data-rfilter]").' + ROWS + '{this.missingFilter&&this.clearMissing(),this.filterReward=e.dataset.rfilter,'),
    ('「還差」篩選：固定生命和百分比生命分開',
     'this.missingFilter.includes("生命")&&e.cat!=="life"',
     'this.missingFilter.includes("生命")&&!(this.missingFilter.includes("%")?e.val?.lifePct:e.val?.life)'),

    ('提示訊息消失時只拿掉提示，不用整頁重畫',
     'this.toast===e&&(this.toast="",this.render(),this.mountTree())},2400)',
     'this.toast===e&&(this.toast="",this.root.querySelector(".toast")?.remove())},2400)'),
    ('「復原」提示消失時同樣只拿掉提示',
     'window.setTimeout(()=>{this.undo=null,this.toast="",this.render(),this.mountTree()},5e3)',
     'window.setTimeout(()=>{this.undo=null,this.toast="",this.root.querySelector(".toast")?.remove()},5e3)'),
    ('舊版同步資料不能打勾時要說，不要按了沒反應',
     'async toggleReward(e){if(!this.currentId||this.view?.legacy)return;',
     'async toggleReward(e){if(this.view?.legacy)return void this.toastMsg("舊版同步資料不能打勾，請重新同步角色");if(!this.currentId)return;'),
    ('舊版同步資料選加成時同樣要說，也不會記到別的角色',
     'async chooseReward(e,t){if(!this.currentId)return;',
     'async chooseReward(e,t){if(this.view?.legacy)return void this.toastMsg("舊版同步資料不能打勾，請重新同步角色");if(!this.currentId)return;'),

    ('封存後要有提示（原本畫面沒有任何變化）',
     'await Ce("characters",e),this.modal=null,await this.refresh())}',
     'await Ce("characters",e),this.modal=null,await this.refresh(),this.toastMsg(e.archived?"已封存，在角色選單最下面找得到":"已取消封存"))}'),
    ('已經封存的角色，按鈕要寫取消封存',
     'id="archive-btn">封存目前角色</button>',
     'id="archive-btn">${this.characters.find(e=>e.characterId===this.currentId)?.archived?"取消封存目前角色":"封存目前角色"}</button>'),
    ('天賦點用資料裡的標題，不要每筆都叫「+2 天賦點數」',
     'function oe(s,e){const t=s.nodes??', 'function oe(s,e){if(s.title)return s.title;const t=s.nodes??'),
    ('二選一的選項顯示官方名稱，說明不要重複一次',
     'function Ht(s){return[',
     'function rewardOption(s,e,t){const i=o=>t.questNodes[String(o.nodes?.[0])]?.n,a=i(e),r=e.s.join("、");return a&&s.opt.filter(o=>i(o)===a).length===1?{name:a,desc:r}:{name:r,desc:""}}function Ht(s){return['),
    ('二選一的選項套用上面的名稱',
     'const u=l?Ht(h):null,p=t?.choice===h;', 'const u=l?Ht(h):rewardOption(e,d,this.tree),p=t?.choice===h;'),
    ('每筆獎勵加上拿法',
     '<span class="muted reward-place">${m(Te(e))}</span>',
     '<span class="muted reward-place">${m(Te(e))}</span>${e.how?`<span class="reward-how">${m(e.how)}</span>`:""}'),
    ('同一句提醒每筆都出現，改成清單上方講一次',
     '${c}\n      ${i?\'<p class="poe-reward-snapshot-note">此獎勵已計入目前紀錄，面板數字不需再手動加算。</p>\':\'<p class="poe-reward-snapshot-note">此獎勵尚未計入。領取後請勾選，避免重複計算。</p>\'}\n      ${r&&!i?',
     '${c}\n      ${r&&!i?'),
    ('天賦點合計被算兩次（勾 1 筆 2 點，卻顯示 ＋4）',
     '?.val:i.val;i.kind==="skill_points"&&(t.points+=i.points??0),r&&(', '?.val:i.val;r&&('),
    ('合計只列有拿到的，補上百分比生命、魔力、屬性和護符欄位',
     '<p class="muted">常駐合計：天賦點 ＋${g(a.points)}・精魂 ＋${g(a.spirit)}・生命 ＋${g(a.life)}・冰抗 ＋${g(a.res.cold)}・火抗 ＋${g(a.res.fire)}・電抗 ＋${g(a.res.lightning)}</p>',
     '<p class="muted reward-sum">已拿到：${[["天賦點",a.points],["精魂",a.spirit],["生命",a.life],["生命",a.lifePct,"%"],["魔力",a.manaPct,"%"],["火抗",a.res.fire,"%"],["冰抗",a.res.cold,"%"],["電抗",a.res.lightning,"%"],["力量",a.str],["敏捷",a.dex],["智慧",a.int],["護符欄位",a.charmSlots]].filter(r=>r[1]).map(r=>`<span class="poe-nowrap">${r[0]} ＋${g(r[1])}${r[2]??""}</span>`).join("・")||"還沒有記錄"}</p>'),
    ('清單上方的提醒',
     '.join("・")||"還沒有記錄"}</p>\n      ${[1,2,3,4,5,6]',
     '.join("・")||"還沒有記錄"}</p>\n      <p class="reward-hint">撿到的書、顱骨、精髓要右鍵使用才會生效。拿到就點一下打勾。</p>\n      ${[1,2,3,4,5,6]'),
    ('清單下方的資料來源',
     '.map(r=>this.renderAct(r)).join("")}\n    </article>`}renderAct(e){',
     '.map(r=>this.renderAct(r)).join("")}\n      <p class="reward-src">名稱依遊戲 1.0.1 繁中版，拿法 2026-12-25 核對。同步角色的面板數字已經包含這些獎勵，不用再加。</p>\n    </article>`}renderAct(e){'),

    ('「現在最該做」：同步角色一律先核對，章節不再寫死第一章',
     'r=e.live&&!!i&&a.includes("待確認"),', 'r=e.live&&!!i,'),
    ('「現在最該做」：標題',
     'title:r?"先核對第一章獎勵":', 'title:r?`先核對${Bt[i.act]}獎勵`:'),
    ('「現在最該做」：說明帶出地點和拿法',
     'sub:r?"第一章獎勵是否已拿，請在遊戲內確認":i?a:',
     'sub:r?`${oe(i,this.tree)}（${a}）拿過就打勾，沒拿過先去拿。`:i?`${a}：${i.how??""}`:'),

    ('獎勵：選項文字照遊戲寫法，數字旁邊不空格', '增加 25% 暈眩門檻', '增加25%暈眩門檻'),
    ('獎勵：選項文字照遊戲寫法，數字旁邊不空格', '增加 30% 元素異常狀態門檻', '增加30%元素異常狀態門檻'),
    ('獎勵：選項文字照遊戲寫法，數字旁邊不空格', '增加 25% 魔力回復率', '增加25%魔力回復率'),
    ('星盤：「顯示全樹」按下去才亮，和另外兩頁一樣', '<button class="chip ${this.pathOnly?"on":""}" id="path-only" type="button">${this.pathOnly?"顯示全樹":"清爽聚焦模式"}</button>', '<button class="chip ${this.pathOnly?"":"on"}" id="path-only" type="button">${this.pathOnly?"顯示全樹":"只看路線"}</button>'),
    ('星盤：「顯示全樹」按下去以後', 't.classList.toggle("on",this.pathOnly),t.textContent=this.pathOnly?"顯示全樹":"清爽聚焦模式"', 't.classList.toggle("on",!this.pathOnly),t.textContent=this.pathOnly?"顯示全樹":"只看路線"'),
    ('星盤：篩選拿掉「昇華」，已經有獨立的昇華盤', '["unallocated","未點"],["asc","昇華"]]', '["unallocated","未點"]]'),
    ('星盤改用三頁共用的元件 assets/star-map.js', 'this.treeView=new oi(e,this.tree);', 'this.treeView=new(window.StarMap||oi)(e,this.tree);'),
    ('星盤：放大縮小一次多一點，和另外兩頁一樣', 'i==="in"&&this.treeView?.zoomBy(1.15),i==="out"&&this.treeView?.zoomBy(1/1.15)', 'i==="in"&&this.treeView?.zoomBy(1.35),i==="out"&&this.treeView?.zoomBy(1/1.35)'),
    ('星盤：進了全螢幕，按鈕要寫怎麼離開', '<button data-zoom="full" title="全螢幕" aria-label="全螢幕">全螢幕</button>', '<button data-zoom="full">${this.fullscreen?"離開全螢幕":"全螢幕"}</button>'),
    ('星盤：進出全螢幕後重新對準整條路線', 'toggleFullscreen(e){this.fullscreen=e??!this.fullscreen;', 'toggleFullscreen(e){this.treeFocusKey="",this.fullscreen=e??!this.fullscreen;'),
    ('星盤：有分武器組時說明顏色', '<div class="tree-layout${this.treeMode==="asc"?" poe-asc-layout":""}">',
     '${this.treeMode!=="asc"&&["1","2"].some(r=>this.view?.passiveTree?.weaponSetNodes[r]?.length)?\'<p class="star-key"><span class="g">公用</span><span class="a">武器組一</span><span class="b">武器組二</span></p>\':""}<div class="tree-layout ${this.treeMode==="asc"?"poe-asc-layout":""}">'),
    ('輔助寶石沒有等級，不要寫「等級 1」（同步進來的角色）', 'level:typeof y.level=="number"?y.level:0,quality', 'level:C?null:typeof y.level=="number"?y.level:0,quality'),
    ('同步角色展開後，品質不要寫兩次', 'effect:y.effect,req:"",cost:y.quality>0?`品質 ${y.quality}%`:""', 'effect:y.effect,req:"",cost:""'),
    ('輔助寶石沒有等級，展開的說明也不要寫', '<strong>${m(V(p.name))}</strong>　等級 ${g(p.level)}${p.quality>0?', '<strong>${m(V(p.name))}</strong>${p.level==null?"":`　等級 ${g(p.level)}`}${p.quality>0?'),
    ('星盤：點數只算真的花掉的（起點不算、昇華分開、兩個武器組共用的點只算一次）',
     'function rewardKind(s){', 'function treePoints(s,e){const t=Z(s,e).allocated,i=[1,2].map(l=>new Set(e.weaponSetNodes?.[l]??[])),a=s.nodes.filter(l=>t.has(l.i)&&!l.a&&l.t>0&&l.t<5),r=a.filter(l=>!i[0].has(l.i)&&!i[1].has(l.i)).length,o=i.map(l=>a.filter(n=>l.has(n.i)).length);return{core:r+Math.max(...o),asc:s.nodes.filter(l=>l.a&&t.has(l.i)&&(l.t===6||l.t===7)).length}}function rewardKind(s){'),
    ('星盤：點數的寫法', '${this.treeMode==="asc"?"天賦已點":"已點"} <b>${g(e.allocatedCount)}</b> 點${e.unknownNodes?',
     '${this.tree&&e.passiveTree?(r=>`天賦 <b>${g(r.core)}</b> 點・昇華 <b>${g(r.asc)}</b> 點`)(treePoints(this.tree,e.passiveTree)):`已點 <b>${g(e.allocatedCount)}</b> 點`}${e.unknownNodes?'),

    # 示範角色的市集建議：底材和詞綴要是 38 級真的能用的（官方底材需求、詞綴等級，2026-12-26 核對）
    ('示範：手套原本要 54 級才能裝', 'baseZh:"刺繡手套"', 'baseZh:"盤繞裹手"', 2),
    ('示範：手套的名稱', 'name:"稀有刺繡手套（候選 1）"', 'name:"稀有盤繞裹手（候選 1）"'),
    ('示範：38 級的手套抗性最高到 25%', '[{label:"火抗",value:"+28%",positive:!0},{label:"冰抗",value:"+31%",positive:!0}', '[{label:"火抗",value:"+24%",positive:!0},{label:"冰抗",value:"+25%",positive:!0}'),
    ('示範：手套的抗性目標', '{text:"火焰抗性",target:"≥ 28%",met:!1},{text:"冰冷抗性",target:"≥ 28%",met:!1}', '{text:"火焰抗性",target:"≥ 21%",met:!1},{text:"冰冷抗性",target:"≥ 21%",met:!1}'),
    ('示範：手套候選的加成', 'gain:"火抗 +28%｜冰抗 +31%"', 'gain:"火抗 +24%｜冰抗 +25%"'),
    ('示範：弓沒有附加混沌的詞綴，是教徒之弓底材自帶', '{text:"混沌傷害",target:"附加混沌",met:!1}', '{text:"混沌傷害",target:"底材自帶 7–19",met:!0}'),
    ('示範：胸甲原本要 51 級才能裝', 'baseZh:"走私者外套"', 'baseZh:"蛇鱗外套"', 2),
    ('示範：胸甲的名稱', 'name:"稀有走私者外套（候選 1）"', 'name:"稀有蛇鱗外套（候選 1）"'),
    ('示範：38 級最多 60 精魂（第一、第三章各 30）', 'spirit:{total:100,reserved:60}', 'spirit:{total:60,reserved:60}'),
    ('示範：來過的人手機裡存的是舊的示範角色，開頁時換成新的（自己勾過的獎勵不動：數量和示範附的一樣、時間也都沒變，才算沒動過）',
     'async seedIfEmpty(){if((await H()).length)return;',
     'async refreshDemo(){const e=(await ot(Kt)).find(o=>o.source==="demo"),t=Re();if(!e||e.data?.demoVersion===t.demoVersion)return;await Ce("snapshots",{...e,generatedAt:t.generatedAt,receivedAt:T(),data:{...t,xmlHash:e.xmlHash}});const i=await ve(Kt),a=Object.values(i?.campaign.rewards??{});if(a.length===(e.data?.demoTicks??3)&&a.every(r=>r.checked&&r.updatedAt===i.updatedAt)){i.campaign.rewards={},i.suggestions={};for(const r of ts)i.campaign.rewards[r]={checked:!0,updatedAt:i.updatedAt,source:"user"};await be(i)}}async seedIfEmpty(){if((await H()).length)return void await this.refreshDemo();'),
    # 貼角色代碼（assets/char-code.js、char-panel.js）：整頁換成那隻角色
    ('把主程式和存檔功能交給 board-hero.js 用', 'await new ci(s).start(),Ct("lastBackupAt")',
     'const e=window.PoeBoard=new ci(s);e.db={progress:ve,save:be,blank:Ee,remove:qt,characters:H,snapshots:ot,demo:Kt},await e.start(),window.dispatchEvent(new Event("poe-board")),Ct("lastBackupAt")'),
    ('同步資料可以直接給整理好的，不一定要是網址', 'async applyHash(e){try{const t=await St(e);', 'async applyHash(e){try{const t=typeof e=="string"?await St(e):e;'),
    ('貼代碼換角色時的提示', 'this.toastMsg("已同步角色資料，章節獎勵勾選保持不變")', 'this.toastMsg(t.dataSource?.via==="code"?"整頁都換成你的角色了":"已同步角色資料，章節獎勵勾選保持不變")'),
    ('代碼裡沒有市集價格，不要說成「沒有換裝建議」', '\'<article class="card" style="padding:20px">目前沒有換裝建議。</article>\'',
     '(e.live?\'<article class="card" style="padding:20px">代碼裡沒有市集價格，所以這裡不列換裝建議。還缺什麼，看最上面的「跟你的角色比」。</article>\':\'<article class="card" style="padding:20px">目前沒有換裝建議。</article>\')'),
    ('沒有查過市集時，不要說「暫無掛單」', 'sub:u+"。暫無同時補"+a+"的掛單，建議到市集放寬條件。",chips:[],button:{label:"放寬條件"',
     'sub:p?u+"。暫無同時補"+a+"的掛單，建議到市集放寬條件。":u+"。先換能補這幾項的手套、鞋子、戒指。",chips:[],button:{label:p?"放寬條件":"看裝備"'),
    ('示範：說怎麼換成自己的技能', '此頁為示範，等同步後顯示你的寶石。', '這是示範角色。在最上面貼上角色代碼，就會換成你的技能。'),
    ('示範：說怎麼換成自己的裝備', '尚未收到真實裝備。示範資料不會當成你身上的裝備。', '示範角色沒有裝備資料。在最上面貼上角色代碼，就會列出你身上的裝備。'),
    ('全身裝備：副手、第二枚戒指、護符有戴就列出來，備用武器沒放就不列', '${Rs.map(t=>{const i=e.get(t),a=Bs(',
     '${["Weapon 1","Weapon 2","Weapon 1 Swap","Weapon 2 Swap","Helmet","Body Armour","Gloves","Boots","Belt","Amulet","Ring 1","Ring 2","Charm 1","Charm 2","Charm 3"].filter(t=>e.has(t)||Rs.includes(t)&&t!=="Weapon 1 Swap").map(t=>{const i=e.get(t),a=Bs('),
    ('武器沒有附數值時，不要列四格「未記錄」', 'crit:e.crit??e.critChance};return`<div class="poe-weapon__wells">',
     'crit:e.crit??e.critChance};if(Object.values(t).every(i=>i==null||i===""))return"";return`<div class="poe-weapon__wells">'),
    ('沒有詞綴的裝備（普通裝）不要掛「沒有可比較的關鍵數值」', '||"沒有可比較的關鍵數值"', '||""'),
    ('同上：沒有數值就整塊不畫', '${c||`<div class="poe-gear-slot__stats"><span class="poe-stat-chip">${m(ls(i))}</span></div>`}',
     '${c||(ls(i)?`<div class="poe-gear-slot__stats"><span class="poe-stat-chip">${m(ls(i))}</span></div>`:"")}'),
    ('每秒傷害算不出來時寫「—」，不要寫 0', '${we(s.coreStats.dps)}</p>', '${we(s.coreStats.dps||NaN)}</p>'),
]

# 示範角色整段換掉（說明, 開頭, 結尾, 中間換成什麼），內容在 tools/demo-character.json
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
filled = lambda s: [{k: v for k, v in g.items() if k != 'state'} for g in s['gems'] if g['state'] == 'filled']
SWAPS = [
    ('示範：技能', 'function es(){return', '}function Re(s=T()){', js([{**s, 'details': filled(s)} for s in DEMO['skills']])),
    ('示範：點了哪些天賦', 'Qt=[', '],le="https://', js(DEMO['nodes'])[1:-1]),
    ('示範：武器組天賦和能力值小點', 'allocatedNodeIds:Qt,', '},generator:{', 'weaponSetNodes:' + js(DEMO['weaponSetNodes']) + ',attrChoice:' + js(DEMO['attrChoice'])),
    ('示範：已經拿過的獎勵', 'const ts=[', '],je={', js(DEMO['rewards'])[1:-1]),
    # 版本是內容算出來的，內容一改就跟著變，舊的示範角色才會被換掉
    ('示範：版本', 'function Re(s=T()){return{', 'v:2,kind:"snapshot"', 'demoVersion:"' + hashlib.sha1((js(DEMO) + js([p[2] for p in PATCHES if p[0].startswith('示範')])).encode()).hexdigest()[:8] + '",demoTicks:ts.length,'),
]


def spec():
    """「跟你的角色比」在毒爆頁比的是示範角色：技能、輔助、星盤上的點和大點名稱"""
    tree = {n['i']: n for n in json.loads((HERE.parent / 'data' / 'tree-1_0.min.json').read_text(encoding='utf-8'))['nodes']}
    nodes = [i for i in DEMO['nodes'] if tree[i]['t'] not in (0, 5)]
    return js({'level': 38, 'skills': [{'name': s['name'], 'sup': [g['name'] for g in s['gems'][1:]]} for s in DEMO['skills']],
               'points': [i for i in nodes if not tree[i].get('a')], 'big': [[i, tree[i]['n']] for i in nodes if tree[i]['t'] in (2, 3, 7)]}) + '\n'


def swap(text, name, start, end, new):
    if text.count(start) != 1:
        raise SystemExit(f'開頭應該只有 1 處，實際 {text.count(start)} 處：{name}')
    a = text.index(start) + len(start)
    b = text.find(end, a)
    if b < 0:
        raise SystemExit(f'找不到結尾：{name}')
    return text[:a] + new + text[b:], text[a:b] != new


def main():
    text = FILE.read_text(encoding='utf-8')
    check, done, todo = '--check' in sys.argv, 0, []
    for one in SWAPS:
        text, changed = swap(text, *one)
        if changed:
            todo.append(one[0])
        else:
            done += 1
    for name, old, new, *times in PATCHES:
        times = times[0] if times else 1
        if not new or new in old:
            raise SystemExit(f'新字串不能是空的，也不能是原字串的一部分，多帶幾個字：{name}')
        # 先把新字串拿掉再找原字串：有些新字串裡面就包含原字串，別的地方也可能剛好有同樣的新字串
        rest = text.replace(new, '')
        if old not in rest:
            if new not in text:
                raise SystemExit(f'找不到要換的地方：{name}')
            done += 1
        elif rest.count(old) == times and not (new in text and old in new):
            todo.append(name)
            text = text.replace(old, new)
        else:
            raise SystemExit(f'應該有 {times} 處，實際 {rest.count(old)} 處：{name}')
    if check:
        if not SPEC.exists() or SPEC.read_text(encoding='utf-8') != spec():
            todo.append('data/poison-demo.json')
        if todo:
            raise SystemExit('還沒套用：' + '、'.join(todo))
        print(f'{done} 筆修補都在')
        return
    FILE.write_text(text, encoding='utf-8')
    SPEC.write_text(spec(), encoding='utf-8')
    print(f'套用 {len(todo)} 筆，原本就有 {done} 筆')


if __name__ == '__main__':
    main()
