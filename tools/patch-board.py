#!/usr/bin/env python3
"""修補毒爆頁的編譯檔 assets/index-BwgK_J6M.js（原始碼不在這個 repo）。

    python3 tools/patch-board.py          套用全部修補，已套用的會跳過
    python3 tools/patch-board.py --check  只檢查是不是都套用了

要改這個編譯檔，就在 PATCHES 加一筆（說明, 原本的字串, 換成的字串），同一串有好幾處要一起換，
就在後面加上處數。不要直接手改，
這樣拿到新的編譯檔時可以整批重套。找不到原字串會直接報錯，不會改到一半。
"""
import pathlib
import sys

FILE = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'index-BwgK_J6M.js'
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

    # 示範角色：名稱和說明照遊戲 1.0.1 官方繁中（2026-12-25 核對）
    ('示範：散射 → 多重射擊 I', 'name:"散射",attr:"dex"', 'name:"多重射擊 I",attr:"dex"', 2),
    ('示範：機會之窗只給完美時機的引導技能用，改成真的能掛的輔助',
     'name:"機會之窗 I",attr:"dex",level:1,quality:0,state:"suggest",effect:"提高造成異常狀態的機率。"',
     'name:"極速苦痛 I",attr:"dex",level:1,quality:0,state:"suggest",effect:"持續傷害更高，但時間變短。"'),
    ('示範：毒爆箭矢的建議',
     'title:"還缺：機會之窗 I",reason:"第四孔仍空著，補上後中毒覆蓋會明顯變穩。",copyName:"機會之窗 I"',
     'title:"還缺：極速苦痛 I",reason:"第四孔還空著，補上後中毒傷害更高。",copyName:"極速苦痛 I"'),
    ('示範：風魔舞者的說明', 'effect:"保留精魂，提高閃避並在閃避後強化下一次攻擊。"', 'effect:"定時疊加閃避，被打中時用掉全部層數震開周圍敵人。"', 2),
    ('示範：清晰是加魔力回復', 'effect:"提高增益效果。"', 'effect:"提高魔力回復。"', 2),
    ('示範：風魔舞者的空孔',
     'name:"持續",attr:"int",level:1,quality:0,state:"empty",effect:"延長增益持續時間。",req:"需求 智慧 24"',
     'name:"活力 I",attr:"str",level:1,quality:0,state:"empty",effect:"提高生命回復。",req:"需求 力量 24"'),
    ('示範：風魔舞者的建議',
     'title:"還缺：持續",reason:"增益輔助孔還空著，補上可拉長閃避增益。",copyName:"持續"',
     'title:"還缺：活力 I",reason:"輔助孔還空著，補上可以多回一點生命。",copyName:"活力 I"'),
    ('示範：風魔舞者的替代', 'alternatives:["活力"]', 'alternatives:["精準 I"]'),
    ('示範：瘟疫之捷的說明', 'effect:"保留精魂，提高混沌傷害並讓中毒更容易擴散。"', 'effect:"擊殺中毒的敵人時，把中毒擴散給附近敵人。"', 2),
    ('示範：逃脫射擊 → 逃脫之矢', 'name:"逃脫射擊"', 'name:"逃脫之矢"', 3),
    ('示範：逃脫之矢的說明', 'effect:"向後躍開並射出箭矢。"', 'effect:"往後跳開並射出冰箭，冰緩或冰凍附近敵人。"', 2),
    ('示範：加速催化 → 冷卻時間恢復 I', 'name:"加速催化"', 'name:"冷卻時間恢復 I"', 2),
    ('示範：近身戰是敏捷寶石', 'name:"近身戰 I",attr:"str"', 'name:"近身戰 I",attr:"dex"', 2),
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
    ('示範：近身戰的需求', 'effect:"靠近敵人時提高傷害。",req:"需求 力量 26"', 'effect:"靠近敵人時提高傷害。",req:"需求 敏捷 26"', 2),
]


def main():
    text = FILE.read_text(encoding='utf-8')
    check, done, todo = '--check' in sys.argv, 0, []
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
        if todo:
            raise SystemExit('還沒套用：' + '、'.join(todo))
        print(f'{done} 筆修補都在')
        return
    FILE.write_text(text, encoding='utf-8')
    print(f'套用 {len(todo)} 筆，原本就有 {done} 筆')


if __name__ == '__main__':
    main()
