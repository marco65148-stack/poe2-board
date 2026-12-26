/* 所有流派共用的畫面元件：圖示、技能卡、裝備牌、流派比較卡、飄浮微粒。
   冰霜、剔骨、冰炎的 app.js 和毒爆的 board-hero.js 都呼叫這裡，樣式在 theme.css。
   圖示全部是本站自己畫的線條（32×32），class="p" 會吃流派主色。 */
(function (root) {
  'use strict';
  var BASE = (document.currentScript && document.currentScript.src || '').replace(/assets\/guide\.js.*$/, '') || './';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* 標題和名稱要換行時，整個詞一起走，不要斷成「開啟彈／幕」「冷卻時／間恢復」。
     每一段包成 inline-block：放得下就整段走，比畫面還寬的才在裡面斷 */
  var phrase = function (s) {
    var a = esc(s).replace(/([、，：；]|→ |時間(?=恢復)|持續(?=時間)|的)(?=.)/g, '$1\n').replace(/(.)(?=（|＋)/g, '$1\n').split('\n');
    return a.length < 2 ? a[0] : a.map(function (x) { var t = x.trim(); return '<span class="ph">' + t + '</span>' + (t === x ? '' : ' '); }).join('');
  };

  var WING = '<path d="M9 13C6 12.500 3.500 9.500 3 5c-1.500 6 0 13 7 16M23 13c3-.5 5.500-3.500 6-8 1.500 6 0 13-7 16"/>';
  var ARROW = '<path d="M5 27 17 15M5 27v-4.500M5 27h4.500M8.500 23.500V19M8.500 23.500H13"/>';
  var FLAKE = 'M16 9v14M9.900 12.500l12.200 7M22.100 12.500l-12.200 7';
  var I = {
    /* 技能 */
    poison: ARROW + '<path class="p" d="M22 3.500c3 4 5.500 6.300 5.500 9.500a5.500 5.500 0 0 1-11 0C16.500 9.800 19 7.500 22 3.500z"/><path class="p" d="M26.500 21c1.400 1.900 2.300 2.800 2.300 4.100a2.300 2.300 0 0 1-4.600 0c0-1.300.9-2.200 2.300-4.100zM17.500 23c1 1.400 1.600 2 1.600 2.900a1.600 1.600 0 0 1-3.200 0c0-.9.6-1.500 1.600-2.900z"/><circle class="f" cx="20" cy="13.500" r="1.300"/>',
    pods: '<path d="M3.500 28h25"/><circle cx="11" cy="20.500" r="6.500"/><circle cx="23" cy="22.500" r="4.500"/><path class="p" d="M7.500 19a4 4 0 0 1 3-2.500M20.800 21.500a2.500 2.500 0 0 1 1.800-1.400M13 9.500v-6M19 12.500l3.500-4.500M7 10.500 4.500 6.500"/><circle class="f" cx="12" cy="21.500" r="1.700"/><circle class="f" cx="23.500" cy="23" r="1.200"/>',
    larrow: ARROW + '<path class="p" d="M27 3.500 17.500 12h5l-3.500 8.500L28.500 10h-5z"/>',
    rod: '<path d="M16 29V14M11.500 29h9M13 18h6"/><path class="p" d="m17.500 3-4 5.500h4L14 14M25.500 6 22 10h3.500L23 14.500M6.500 6 10 10H6.500L9 14.500"/>',
    salvo: '<path d="M16 29V13M9.500 28 6.500 15M22.500 28l3-13"/><path class="p" d="m16 3 3.200 9h-6.400zM4.600 6.500l4.300 7.300-5.100 1.200zM27.400 6.500l-4.300 7.300 5.100 1.200z"/>',
    barrage: '<path d="M4 8h15M4 16h18M4 24h15M7 5.500 4 8l3 2.500M7 21.500 4 24l3 2.500"/><path class="p" d="m19 4.200 8 3.800-8 3.800zM21.500 12.200l8 3.800-8 3.800zM19 20.200l8 3.800-8 3.800z"/>',
    mark: '<circle cx="16" cy="16" r="11"/><path d="M16 2v5M16 25v5M2 16h5M25 16h5"/><path class="p" d="' + FLAKE + '"/>',
    frostbomb: '<circle cx="16" cy="17" r="9"/><path d="M16 3v2.500M5.500 7.500 7.300 9.300M26.500 7.500 24.700 9.300M3 29h26"/><path class="p" d="M16 11.500v11M11.200 14.200l9.600 5.600M20.800 14.200l-9.600 5.600"/>',
    cloak: '<path d="M16 3c5.500 1 8 5.500 8 10l4 15-6-2.500-6 4-6-4L4 28l4-15c0-4.500 2.500-9 8-10z"/><path class="p" d="M11.800 13c0-3 1.900-4.800 4.200-4.800s4.200 1.800 4.200 4.800-1.900 4.800-4.200 4.800-4.200-1.800-4.200-4.800z"/><path d="M12 21l-1.500 6M20 21l1.500 6"/>',
    hbolt: WING + '<path class="p" d="m18.500 3-7 13h4.500L13.500 29 21 13.500h-4.500z"/>',
    hice: WING + '<path class="p" d="' + FLAKE + 'M13.700 10.700 16 13l2.300-2.300M13.700 21.300 16 19l2.300 2.300"/>',
    hash: WING + '<path class="p" d="M16 4c1 6 6 8 6 14.500a6 6 0 0 1-12 0c0-3 2-4.500 3-7.500 1.500 1 2.500-2.500 3-7z"/><path d="M16 18c.8 2 2.200 2.500 2.200 4.500a2.200 2.200 0 0 1-4.400 0c0-2 1.400-2.500 2.200-4.500z"/>',
    hplague: WING + '<circle class="p" cx="16" cy="14" r="6"/><circle class="f" cx="14" cy="13" r="1.300"/><circle class="f" cx="18.300" cy="15.500" r="1.600"/><path class="p" d="M12.500 22v3.500M16 22.500V28M19.500 22v3.500"/>',
    iceshot: ARROW + '<path class="p" d="M27.500 4.500 24.500 15 17 7.500zM28 18l-2.500 7-2.800-5.500zM14 4 7.500 6.500 13 9.300z"/>',
    snipe: '<circle cx="16" cy="16" r="10"/><path d="M16 2v7M16 23v7M2 16h7M23 16h7"/><circle class="p" cx="16" cy="16" r="4"/><circle class="f" cx="16" cy="16" r="1.400"/>',
    tornado: '<path class="p" d="M5 6h22M8 11h17M11 16h12M13 21h8M15 26h4"/><path d="M27 6c2.500 2 .5 4-2 5M8 11c-2.500 1-1.500 4 3 5M23 16c2 2-.5 4-2 5M13 21c-1.500 2 .5 4 2 5"/>',
    frenzy: '<circle class="p" cx="16" cy="8.500" r="4.500"/><circle class="p" cx="8" cy="22.500" r="4.500"/><circle class="p" cx="24" cy="22.500" r="4.500"/><path d="M13.500 12.300 10 18.500M18.500 12.300l3.500 6.200M12.700 23.500h6.600"/>',
    icetip: '<path d="M16 30V19M11.500 30l4.500-4 4.500 4M11.500 25l4.500-4 4.500 4"/><path class="p" d="m16 2 6 9-6 8-6-8zM16 2v17M10 11h12"/>',
    vortex: '<path class="p" d="M16 16.500c0-2 3-1.800 3 .5s-3.500 3.500-5.500 1.500S11 11.500 16 10.500s9.500 3 8.500 8-7 8.500-12.500 6.500S4.500 15.500 8 10.500"/><path d="M25 3.500c0 3.500 3.500 4 3 8.500M4.500 20c-2 3 .5 7 3.500 8.500M11 5c1-1.500 3-2.500 5-2.500"/>',
    escape: '<path d="M7 25C6 14.500 12 8.500 21 8.500M7 25l-4-3.500M7 25l3.500-4"/><path class="p" d="m19 3.500 9 5-9 5z"/><path d="M14 28c0-6 3-9 8-10.500"/>',
    effigy: '<path d="M7 3c0 5 2 7.500 5 8.500M25 3c0 5-2 7.500-5 8.500"/><path d="M8 16c0-4 4-6 8-6s8 2 8 6c0 5-3 6-3 9l-5 5-5-5c0-3-3-4-3-9z"/><path class="p" d="m11.500 16.500 3.200 1.500M20.500 16.500 17.300 18M13.500 24.500h5"/>',
    curse: '<path class="p" d="M3 16c4-6 8-8.500 13-8.500S25 10 29 16c-4 6-8 8.500-13 8.500S7 22 3 16z"/><circle cx="16" cy="16" r="4.300"/><circle class="f" cx="16" cy="16" r="1.700"/><path d="M16 1.500v3M7.500 3.500 9.200 6M24.500 3.500 22.800 6M16 27.500v3"/>',
    twister: '<path class="p" d="M3.500 5h20M6.500 10h14.500M9 15h10M11 20h6.500M13 25h3.500"/><path d="M23.500 5c2.500 2 .5 4-2.500 5M6.500 10c-2.500 1.200-1.200 4 2.500 5M19 15c1.800 2-.2 4-1.500 5M11 20c-1.200 1.800.3 3.800 2 5"/><path d="M26.500 16v9M22.600 18.200l7.800 4.600M30.400 18.200l-7.800 4.600"/>',
    frostflame: '<path class="p" d="M16 2.500c1 6 9 8.500 9 17a9 9 0 0 1-18 0c0-4.500 3.500-6 4.500-10 2 1 3.500-3 4.500-7z"/><path d="M16 14v11.500M11 16.900l10 5.700M21 16.900l-10 5.700"/>',
    loop: '<path d="M26 13.500A10.500 10.500 0 0 0 7.800 9.500M6 18.500a10.500 10.500 0 0 0 18.200 4"/><path class="p" d="M7.500 3.500v6h6M24.500 28.500v-6h-6"/><circle class="f" cx="16" cy="16" r="2"/>',
    heal: '<path d="M16 3l11 4v8c0 8-5 12-11 14.500C10 27 5 23 5 15V7z"/><path class="p" d="M16 21.500V10.500M11.500 14.500 16 10l4.500 4.500"/>',
    aura: '<circle cx="16" cy="16" r="12.500"/><path class="p" d="M11 8.500h10M11 23.500h10M12.200 8.500c0 5 7.600 5 7.600 7.500s-7.600 2.500-7.600 7.500M19.800 8.500c0 5-7.600 5-7.600 7.500s7.600 2.500 7.600 7.500"/>',
    burst: '<path class="p" d="M16 2.500l2.700 8.300 7.700-4-4 7.700 8.300 2.700-8.300 2.700 4 7.700-7.700-4L16 31.500l-2.700-7.900-7.700 4 4-7.700-8.300-2.700 8.300-2.700-4-7.700 7.700 4z"/><circle cx="16" cy="17" r="4"/><circle class="f" cx="16" cy="17" r="1.500"/>',
    sword: '<path d="M25 4 12 17l3 3L28 7l1-4z"/><path class="p" d="M24 8 14 18"/><path d="m9 15 8 8M12 20l-6 6M4 25l3 3"/>',
    sword1: '<path d="M26 4c-3 9-7 13-12 16l-2-2C15 13 19 8 26 4z"/><path class="p" d="M23 8c-2 5-5 7-9 10"/><path d="m9 16 7 7M11 21l-6 6"/>',
    dual: '<path d="M4 3l3 1 14 16-3 2zM28 3l-3 1L11 20l3 2z"/><path class="p" d="M7 6l12 14M25 6 13 20"/><path d="M15 25l8-5M17 25l-8-5M22 23l4 5M10 23l-4 5"/>',
    slash: '<path class="p" d="M3 22C12 24 23 17 29 4 25 19 15 28 3 22z"/><path d="M4 13C10 15 18 11 22 3M12 29c8 0 14-5 17-12"/>',
    thrust: '<path d="M3 29 19 13"/><path class="p" d="M15 11 29 3l-8 14z"/><path d="M5 20l7 7M22 24l5 3M24 20l5 0"/>',
    wither: '<path class="p" d="M16 3c1 6 8 8 8 15a8 8 0 0 1-16 0C8 12 14 10 16 3z"/><path d="M12 18h.1M20 18h.1M13 24c2-2 4-2 6 0M5 28h22"/>',
    flame: '<path class="p" d="M16 3c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 3-5 4-9 2 1 3-3 4-7z"/><path d="M16 17c1 3 3 3 3 6a3 3 0 0 1-6 0c0-3 3-3 3-6z"/>',
    wind: '<path d="M3 11h15a4 4 0 1 0-4-4M3 21h20a4 4 0 1 1-4 4"/><path class="p" d="M3 16h22a3 3 0 0 0 0-6"/>',
    ghost: '<path d="M7 28V14a9 9 0 0 1 18 0v14l-4-3-5 3-5-3z"/><path class="p" d="M12 14v2M20 14v2M13 20c2 1 4 1 6 0"/>',
    rage: '<path d="M16 3l3 8 8-3-4 8 6 5-8 1-1 7-4-5-4 5-1-7-8-1 6-5-4-8 8 3z"/><circle class="p" cx="16" cy="17" r="3"/>',
    orb: '<circle cx="16" cy="16" r="11"/><circle class="p" cx="16" cy="16" r="6"/><circle class="f" cx="14" cy="14" r="1.800"/><path d="M16 2v3M16 27v3M2 16h3M27 16h3"/>',
    quake: '<path d="M3 24h7l3 4 4-8 3 4h9"/><path class="p" d="M16 3v11M11 9l5 5 5-5M6 17l3-3M26 17l-3-3"/>',
    banner: '<path d="M8 3v26"/><path class="p" d="M8 5h18l-5 6 5 6H8z"/><path d="M5 29h6"/>',
    arrow: ARROW + '<path class="p" d="M28 4l-3.500 11.500L16.500 7.500z"/>',
    /* 裝備 */
    bow: '<path d="M9 3c12 3 14 8 14 13S21 26 9 29M9 3v26"/><path class="p" d="M3 16h23M22 12l5 4-5 4"/>',
    quiver: '<path d="M9.500 13h13l-2 16h-9zM10 17h12"/><path class="p" d="M12.500 13V6M16 13V3.500M19.500 13V6M10.800 8l1.700-2 1.700 2M14.300 5.500 16 3.500l1.700 2M17.800 8l1.700-2 1.700 2"/>',
    dagger: '<path d="M27.500 4 13 15.500l3.800 3.800L28 5z"/><path class="p" d="M24.500 7.500 15 17.500"/><path d="m10 14 8 8M13 19l-7.500 7.500-2-2L11 17"/>',
    helm: '<path d="M5 18C5 10 10 4 16 4s11 6 11 14v8l-7 3v-8h-8v8l-7-3z"/><path class="p" d="M16 4v13M9 17h14"/>',
    armour: '<path d="M10 4 4 9l3 7 2-1v13h14V15l2 1 3-7-6-5c-2 4-10 4-12 0z"/><path class="p" d="M16 11l4 5-4 6-4-6z"/>',
    glove: '<path d="M9 29V17l-4-5 3-2 3 4V5h3v8-10h3v10-8h3v9-6h3v14l-2 5v5z"/><path class="p" d="M9 25h12"/>',
    boot: '<path d="M9.500 3h9v14l8.500 5v6.500H7.500V17z"/><path class="p" d="M9.500 8h9M7.500 24H27"/>',
    belt: '<path d="M2 12h28v8H2z"/><path class="p" d="M11 9h10v14H11z"/><path d="M16 13v6"/>',
    ring: '<circle cx="16" cy="20" r="8.500"/><circle cx="16" cy="20" r="5.500"/><path class="p" d="M16 3l5 5-5 5-5-5z"/>',
    amulet: '<path d="M6 3c0 9 4 13 10 14 6-1 10-5 10-14"/><path class="p" d="M16 15l6 6-6 8-6-8z"/>',
    jewel: '<path d="M9 5h14l6 8-13 15L3 13z"/><path class="p" d="M3 13h26M9 5l7 23 7-23"/>',
    charm: '<path d="M16 2.500v5M16 7.500l9.500 5v8L16 29.500l-9.500-9v-8z"/><path class="p" d="m16 12.500 4.500 4.500-4.500 6.500-4.500-6.500z"/>',
    flask: '<path d="M12.500 3h7M14 3v7l-6.500 9.500A7 7 0 0 0 13.500 30h5a7 7 0 0 0 6-10.500L18 10V3"/><path class="p" d="M8.500 19h15M13 24.500h.1M18 22.500h.1M17 27h.1"/>',
    gem: '<path d="M16 3l10 8-4 13-6 5-6-5-4-13z"/><path class="p" d="M6 11h20M16 3v8M11 11l5 18 5-18"/>',
    coin: '<circle cx="16" cy="16" r="12"/><path class="p" d="m16 7.500 2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500z"/>',
    shield: '<path d="M16 3l11 4v8c0 8-5 12-11 14.500C10 27 5 23 5 15V7z"/><path class="p" d="M16 8v15M10 14h12"/>',
    wand: '<path d="M4.500 29 19 12M8.500 21.500l4 3.300"/><path class="p" d="M18.500 12.500c-2.500-3-1-8 3.500-10 0 2.500 1.200 4 3.200 4.300 2 .4 3.300 1.800 3.300 4-3 3.500-7.500 4.200-10 1.700z"/><circle class="f" cx="22.800" cy="9.300" r="1.500"/>',
    focus: '<path d="M16 2.500 26 13l-10 16.500L6 13z"/><path class="p" d="M16 8.500 21 13.500l-5 8.500-5-8.500z"/><path d="M6 13h5M21 13h5M16 2.500v6M16 22v7.500"/>',
    monk: '<path d="M16 2.500c-6.500 1-9.500 6-9.500 12 0 3.500-1.500 5.500-3 8 3 4.500 7.500 7 12.500 7s9.500-2.500 12.500-7c-1.500-2.500-3-4.500-3-8 0-6-3-11-9.500-12z"/><path class="p" d="M11 15c0-4 2-6 5-6s5 2 5 6-2 7.500-5 7.500-5-3.500-5-7.500z"/><path d="M13.500 15.500h.1M18.500 15.500h.1"/>',
    nodes: '<path d="M16 12.500V8M18.700 14l4.300-2.500M18.700 18l4.300 2.500M16 19.500V24M13.300 18 9 20.500M13.300 14 9 11.500"/><circle class="p" cx="16" cy="16" r="3.500"/><circle cx="16" cy="5.500" r="2.500"/><circle cx="25" cy="10.500" r="2.500"/><circle cx="25" cy="21.500" r="2.500"/><circle cx="16" cy="26.500" r="2.500"/><circle cx="7" cy="21.500" r="2.500"/><circle cx="7" cy="10.500" r="2.500"/>',
    staff: '<path d="M7 30 21 9M10 21l4 3"/><path class="p" d="m24 2.500 4.500 5.500-6.500 4.500-3.500-5.500z"/>'
  };
  var icon = function (n, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 32 32" aria-hidden="true">' + (I[n] || I.gem) + '</svg>'; };

  /* 技能名稱 → 圖示；沒列到的依關鍵字猜，再沒有就用寶石 */
  var SK = {
    '毒爆箭矢': 'poison', '閃電箭矢': 'larrow', '雷霆之杖': 'rod', '凍結齊射': 'salvo', '彈幕': 'barrage', '冰凍印記': 'mark', '寒霜爆': 'frostbomb', '暗影斗篷': 'cloak',
    '閃電之捷': 'hbolt', '冰霜射擊': 'iceshot', '狙擊': 'snipe', '冰霜之捷': 'hice', '龍捲射擊': 'tornado', '遁入裂痕': 'flame', '戰鬥狂怒': 'frenzy', '冰鏃箭矢': 'icetip',
    '戰爭之旗': 'banner', '燃焰漩渦': 'vortex', '逃脫之矢': 'escape', '逃脫射擊': 'escape', '黯焰看守者': 'effigy', '鬼魂之舞': 'ghost', '風魔舞者': 'wind', '灰燼之捷': 'hash', '瘟疫之捷': 'hplague', '絕望': 'curse', '毒素植栽': 'pods',
    '風暴施法': 'twister', '冰炎': 'frostflame', '元素解放': 'burst', '恢復期': 'heal', '時空鎖鏈': 'aura', '瀆神': 'aura',
    '剔骨': 'slash', '無畏突刺': 'thrust', '裂地斬': 'quake', '詛亡低語': 'wither', '無盡怒火': 'rage'
  };
  var SKR = [[/印記/, 'mark'], [/之捷/, 'hash'], [/旗/, 'banner'], [/斗篷/, 'cloak'], [/詛|咒|絕望|脆弱/, 'curse'], [/毒/, 'poison'], [/箭|射|矢/, 'arrow'], [/劍|斬/, 'slash'], [/焰|火|燃/, 'flame'], [/光環|能量|充能/, 'orb']];
  var GR = [[/箭袋/, 'quiver'], [/^盾|[^護]盾/, 'shield'], [/匕首|利片/, 'dagger'], [/弓/, 'bow'], [/法杖/, 'wand'], [/長杖|細杖/, 'staff'], [/法器/, 'focus'], [/手套/, 'glove'], [/頭盔|頭部/, 'helm'], [/胸甲|防具|護甲/, 'armour'], [/鞋|靴/, 'boot'], [/腰帶/, 'belt'], [/戒指/, 'ring'], [/項鍊|護身符/, 'amulet'], [/護符/, 'charm'], [/藥劑/, 'flask'], [/珠寶/, 'jewel'], [/寶石/, 'gem'], [/通貨|工匠石/, 'coin'], [/主手|副手|武器|劍/, 'sword'], [/全身/, 'shield']];
  var pick = function (rules, s, d) { for (var i = 0; i < rules.length; i++) if (rules[i][0].test(s)) return rules[i][1]; return d; };
  var skillIcon = function (name) { return SK[name] || pick(SKR, String(name), 'gem'); };
  var gearIcon = function (slot, name) { return pick([[/希望之火/, 'bow']], String(name), '') || pick(GR, String(slot), '') || pick(GR, String(name), 'jewel'); };

  /* 切面寶石與空孔：畫一次，其他地方用 <use> 引用 */
  var FACETS = [['50.500 39.600 39.600 50.500 35.800 41.200 41.200 35.800', 4], ['39.600 50.500 24.400 50.500 28.200 41.200 35.800 41.200', 4], ['24.400 50.500 13.500 39.600 22.800 35.800 28.200 41.200', 3], ['13.500 39.600 13.500 24.400 22.800 28.200 22.800 35.800', 2], ['13.500 24.400 24.400 13.500 28.200 22.800 22.800 28.200', 1], ['24.400 13.500 39.600 13.500 35.800 22.800 28.200 22.800', 1], ['39.600 13.500 50.500 24.400 41.200 28.200 35.800 22.800', 2], ['50.500 24.400 50.500 39.600 41.200 35.800 41.200 28.200', 3], ['41.200 35.800 35.800 41.200 28.200 41.200 22.800 35.800 22.800 28.200 28.200 22.800 35.800 22.800 41.200 28.200', 2]];
  var RING = '<circle cx="32" cy="32" r="28.500" fill="#120e0a" stroke="url(#gRim)" stroke-width="3.400"/><circle cx="32" cy="32" r="23.500" fill="#0a0806" stroke="#33281a" stroke-width="1.600"/>';
  var CLAW = [0, 90, 180, 270].map(function (r) { return '<path transform="rotate(' + r + ' 32 32)" d="M14.600 18.200l6 4.200 1.800-1.800-4.200-6c-1.600-.6-4.200 2-3.600 3.600z" fill="url(#gRim)" stroke="#3a2a0e" stroke-width=".6"/>'; }).join('');
  function sprite() {
    if (document.getElementById('g-sprite')) return;
    var d = document.createElement('div');
    d.id = 'g-sprite'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0"><defs><linearGradient id="gRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4e0a8"/><stop offset=".45" stop-color="#b38a45"/><stop offset="1" stop-color="#4a3818"/></linearGradient><linearGradient id="gSheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/></linearGradient></defs>' +
      '<symbol id="g-gem" viewBox="0 0 64 64">' + RING + '<g stroke="#fff" stroke-opacity=".22" stroke-width=".6" stroke-linejoin="round">' + FACETS.map(function (f) { return '<polygon points="' + f[0] + '" style="fill:var(--g' + f[1] + ')"/>'; }).join('') + '</g><polygon points="' + FACETS[8][0] + '" fill="url(#gSheen)"/><ellipse cx="27.400" cy="25.600" rx="4.200" ry="2" transform="rotate(-38 27.400 25.600)" fill="#fff" fill-opacity=".7"/>' + CLAW + '</symbol>' +
      '<symbol id="g-empty" viewBox="0 0 64 64">' + RING + '<circle cx="32" cy="32" r="16" fill="none" stroke="#c8a45c" stroke-opacity=".7" stroke-width="2" stroke-dasharray="3.500 3.500"/><path d="M32 25v14M25 32h14" stroke="#e9ce8f" stroke-width="2.600" stroke-linecap="round"/>' + CLAW + '</symbol></svg>';
    document.body.insertBefore(d, document.body.firstChild);
  }
  function motes() {
    if (document.querySelector('.motes')) return;
    var m = document.createElement('div');
    m.className = 'motes'; m.setAttribute('aria-hidden', 'true'); m.innerHTML = '<i></i><i></i>';
    document.body.insertBefore(m, document.body.firstChild);
  }

  var gem = function (o) { return '<span class="gem' + (o.empty ? ' off' : '') + '"' + (o.color ? ' data-color="' + esc(o.color) + '"' : '') + '><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#' + (o.empty ? 'g-empty' : 'g-gem') + '"/></svg></span>'; };
  var tag = function (t, c) { return '<span class="tag' + (c ? ' ' + c : '') + '">' + esc(t) + '</span>'; };
  var sock = function (name, ic) { return '<span class="sock">' + icon(ic || skillIcon(name)) + '</span>'; };

  /* o = { name, icon, en, tags:[[字, 顏色]], sup:[名稱], none, note } */
  function skillCard(o) {
    return '<article class="sk"><header class="sk-h">' + sock(o.name, o.icon) + '<div><button type="button" class="skill-name" data-copy="' + esc(o.name) + '" aria-label="複製技能「' + esc(o.name) + '」">' + esc(o.name) + '</button>' +
      (o.en ? '<span class="en">' + esc(o.en) + '</span>' : '') + (o.tags && o.tags.length ? '<div class="sk-tags">' + o.tags.map(function (t) { return tag(t[0], t[1]); }).join('') + '</div>' : '') + '</div></header>' +
      (o.sup.length ? '<ul class="links">' + o.sup.map(function (x) { return '<li><button type="button" class="lk" data-copy="' + esc(x) + '" aria-label="複製「' + esc(x) + '」">' + gem({}) + '<span>' + phrase(x) + '</span></button></li>'; }).join('') + '</ul>' : '') +
      (o.note ? '<p class="sk-note">' + (o.sup.length || /先不掛/.test(o.note) ? '' : '<b>先不掛輔助。</b>') + esc(o.note) + '</p>' : (o.sup.length ? '' : '<p class="sk-note"><b>先不掛輔助。</b></p>')) + '</article>';
  }

  /* o = { slot, name, sub, rarity:'unique'|'rare'|'base', mods:[], actions:html, badge:html } */
  var RAR = { unique: '傳奇', rare: '稀有', base: '' }; // 一般物品不標，避免誤導
  function itemCard(o) {
    return '<article class="item" data-r="' + o.rarity + '"><header class="item-h"><span class="slot-i">' + icon(o.icon || gearIcon(o.slot, o.name)) + '</span><div><span class="item-n">' + phrase(o.name) + '</span><span class="item-s">' + esc(o.slot) + (o.sub ? '・' + esc(o.sub) : '') + (o.badge || '') + '</span></div>' + (RAR[o.rarity] ? '<span class="rar">' + RAR[o.rarity] + '</span>' : '') + '</header>' +
      '<ul class="mods">' + o.mods.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' + (o.actions ? '<div class="item-a">' + o.actions + '</div>' : '') + '</article>';
  }

  /* 流派清單：data/builds.json 是唯一來源，主視覺數字和比較卡都讀它 */
  var P = null;
  function builds() {
    if (!P) P = fetch(BASE + 'data/builds.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { return d.builds; });
    return P;
  }
  var FACTS = [['range', '距離'], ['cost', '造價'], ['ops', '操作']];
  var soft = function (s) { var m = /^(.+?)(（.+）)$/.exec(s || ''); return m ? esc(m[1]) + '<small>' + esc(m[2]) + '</small>' : esc(s || '—'); };
  function kpis(el, id) {
    return builds().then(function (list) {
      var b = list.filter(function (x) { return x.id === id; })[0];
      if (!b || !b.facts) { el.hidden = true; return; }
      el.innerHTML = FACTS.map(function (f) { return '<div class="kpi-c"><span>' + f[1] + '</span><b>' + soft(b.facts[f[0]]) + '</b></div>'; }).join('');
    }).catch(function () { el.hidden = true; });
  }
  function go(id) {
    try { if (root.parent !== root && root.parent.PoeShell) { root.parent.PoeShell.select(id); return true; } } catch (e) { /* 不在外殼內 */ }
    return false;
  }
  function compare(el, id) {
    return builds().then(function (list) {
      el.innerHTML = '<div class="builds">' + list.filter(function (b) { return b.facts; }).map(function (b) {
        return '<article class="bcard" data-theme="' + esc(b.theme || '') + '">' + (b.thumb ? '<img class="pic" src="' + esc(BASE + b.thumb.replace(/^\.\//, '')) + '" width="640" height="280" loading="lazy" alt="">' : '') + '<div class="in"><h4>' + esc(b.label) + (b.school ? '<small>' + esc(b.school) + '</small>' : '') + '</h4><dl>' +
          FACTS.map(function (f) { return '<div><dt>' + f[1] + '</dt><dd>' + soft(b.facts[f[0]]) + '</dd></div>'; }).join('') + '</dl><p>適合：' + esc(b.facts.fit) + '</p>' +
          (b.id === id ? '<span class="now">你正在看這套</span>' : '<a class="btn sm mk" target="_top" data-build="' + esc(b.id) + '" href="' + esc(BASE + '?build=' + b.id) + '">看這套</a>') + '</div></article>';
      }).join('') + '</div>';
    }).catch(function () { el.innerHTML = '<p class="tiny">比較資料暫時讀不到，請重新整理。</p>'; });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-build]');
    if (a && go(a.dataset.build)) e.preventDefault();
  });

  root.Guide = { esc: esc, phrase: phrase, icon: icon, skillIcon: skillIcon, gearIcon: gearIcon, gem: gem, sock: sock, tag: tag, skillCard: skillCard, itemCard: itemCard, kpis: kpis, compare: compare, builds: builds, base: BASE };
  function boot() { sprite(); motes(); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})(window);
