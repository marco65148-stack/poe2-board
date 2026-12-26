/* 毒爆頁的轉接層：編譯後的主程式（index-*.js）只用 tools/patch-board.py 修補，
   它每次重畫後，這裡把畫面換成所有流派共用的元件：主視覺、防雷、快速上手、分類牌、寶石座技能卡、裝備牌。
   文字內容取自本站原有的流派比較資料，要改字改 TEXT 就好。 */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('embedded')) return;
  var G = window.Guide, esc = G.esc;
  var TEXT = {
    sub: '一箭讓整群怪中毒，死掉的再把毒傳開，不用瞄太準。從開荒就能用，劇情和初入異界都很省錢。',
    warnings: [
      ['打王技能別太早重放', '毒素植栽一次放 4 個膿包，場上最多 12 個。膿包要先吃到中毒傷害，炸開才痛；太早重放，養好的會被新的擠掉。'],
      ['控場不靠冰凍', '被圍住先用逃脫之矢往後跳，或用暗影斗篷衝出去（要在另一個武器組放匕首）。沒辦法像冰霜射擊那樣先把整群凍住。'],
      ['別點「凋零衰解」', '點了就無法造成持續傷害，中毒會直接歸零。那是剔骨流派才要的天賦。']
    ],
    quick: [
      '清圖：一箭讓整群中毒，死掉的怪再把毒傳給旁邊的（靠瘟疫之捷）。毒要跳一下，慢半拍才死是正常的。',
      '打王：先用毒爆箭矢上毒，再放毒素植栽，膿包吃到毒會更快、更痛地炸開。大約 4 鍵，不用抓完美時機，但要顧好毒的層數和充能。',
      '練級：從頭就能用毒爆箭矢清怪，14 級解鎖毒素植栽，就有打王手段；前期打單體會慢一點。',
      '花費：劇情和初入異界很便宜，中段不逼人買特定傳奇；後期走暴擊路線一樣會貴。',
      '生存：靠閃避、能量護盾、偏斜撐；夏烏拉之禮會讓混沌抗性加倍，混抗好堆。'
    ],
    source: '玩法整理自社群實測（2026-12-24），技能數字照遊戲 1.0.1 核對（2026-12-26）。'
  };
  var CATS = [['rewards', '進度'], ['skills', '技能'], ['market', '裝備'], ['tree', '天賦']];
  var app = document.getElementById('app'), lastY = 0;
  var one = function (r, s) { return r.querySelector(s); }, all = function (r, s) { return Array.prototype.slice.call(r.querySelectorAll(s)); };
  var text = function (r, s) { var e = r && r.querySelector(s); return e ? e.textContent.trim() : ''; };
  var make = function (html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  /* 只建立一次，重畫時搬回原位，圖片不會重新載入 */
  var hero = make('<section id="top" class="hero" aria-labelledby="hero-title">' +
    '<picture class="hero-pic"><source media="(min-width:768px)" srcset="./assets/hero/poison-d.webp" width="1760" height="792"><img src="./assets/hero/poison-m.webp" width="1100" height="676" alt="披斗篷的僧侶拉滿長弓，站在爆開的毒雲前" fetchpriority="high"></picture>' +
    '<div class="hero-in"><div class="hero-t"><p class="eyebrow">' + G.icon('poison') + '僧侶・夏烏拉侍僧</p><h1 id="hero-title">毒爆箭矢<small>中毒流</small></h1></div>' +
    '<p class="sub">' + esc(TEXT.sub) + '</p><div class="hero-kpi" id="hero-kpi"></div>' +
    '<div class="progress"><div class="progress-label"><span>章節獎勵進度</span><strong id="total-count"></strong></div><div class="bar" role="progressbar" aria-label="章節獎勵完成度" aria-valuemin="0" aria-valuemax="100" id="total-bar"><i></i></div></div>' +
    '<div class="hero-next" id="hero-next"><b></b><p id="hero-next-text"></p><button id="hero-next-go" class="btn gold" type="button"></button><div class="hero-gaps" id="hero-gaps"></div></div>' +
    '<div class="meta-row" id="hero-meta"></div></div></section>');
  var intro = make('<div class="intro"><section class="warns" aria-labelledby="warn-h"><h2 id="warn-h" class="warn-h">置頂 3 大防雷</h2><ol class="warn-list">' +
    TEXT.warnings.map(function (w, i) { return '<li class="wcard"><span class="wnum" aria-hidden="true">' + (i + 1) + '</span><div><b>' + G.phrase(w[0]) + '</b><p>' + esc(w[1]) + '</p></div></li>'; }).join('') + '</ol></section>' +
    '<h2 class="sec-h">快速上手與角色狀態</h2><div class="folds"><details class="fold" id="quick"><summary>30 秒看懂玩法</summary><div class="fold-body"><ol class="qs">' + TEXT.quick.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol><p class="tiny">' + esc(TEXT.source) + '</p></div></details>' +
    '<details class="fold" id="compare"><summary><span><span class="ph">流派比較：</span><span class="ph">該選哪一套</span></span></summary><div class="fold-body"><div id="compare-cards"></div></div></details></div></div>');
  var foot = make('<p class="tiny board-foot">主視覺與圖示為本站自製。非官方玩家整理，角色資料和勾選進度只存在你的瀏覽器。</p>');
  /* 跟你的角色比（每頁共用的卡片，在 char-panel.js）。這一頁收到角色後，下面整頁都會換成那隻角色 */
  var ME = 'pasted-code', box = make('<section id="me" class="me" aria-label="跟你的角色比"></section>'), me = null, stored = false, turn = 0, feeding = false;
  var PLACE = { skills: 'skills', gear: 'gear', passives: 'tree', quest: 'rewards' };
  function ready(run) { if (window.PoeBoard && window.PoeBoard.view) run(window.PoeBoard); else window.addEventListener('poe-board', function () { run(window.PoeBoard); }, { once: true }); }
  var has = function (list) { return (list || []).some(function (c) { return c.characterId === ME; }); };
  function feed(ch) {
    var no = ++turn; feeding = true; stored = false; // 連貼兩次時，只留最後那一次
    ready(function (app) {
      var db = app.db;
      Promise.all([db.progress(ME), db.progress(db.demo), db.snapshots(db.demo)]).then(function (r) {
        var mine = r[0], demo = r[1], old = ((r[2] || []).filter(function (x) { return x.source === 'demo'; })[0] || {}).data || {}, now = new Date().toISOString();
        if (!mine) {
          mine = db.blank(ME);
          // 第一次貼：之前在示範角色上自己勾過的獎勵帶過來（數量和時間都沒變，就是沒動過）
          var rows = demo ? Object.keys(demo.campaign.rewards).map(function (k) { return demo.campaign.rewards[k]; }) : [];
          if (demo && !(rows.length === (old.demoTicks || 3) && rows.every(function (x) { return x.checked && x.updatedAt === demo.updatedAt; }))) mine.campaign.rewards = JSON.parse(JSON.stringify(demo.campaign.rewards));
        }
        // 代碼看得出來已經領過的，直接打勾；看不出來的不動
        (CharCode.quests(ch, app.tree.campaign) || []).forEach(function (q) {
          var was = mine.campaign.rewards[q.id];
          if (q.done && !(was && was.checked)) mine.campaign.rewards[q.id] = { checked: true, choice: q.choice, choiceNodeId: q.node, updatedAt: now, source: 'acceptedSuggestion' };
        });
        mine.updatedAt = now;
        return db.save(mine);
      }).then(function () { if (no === turn) return app.applyHash(CharCode.snapshot(ch)).then(function () { if (no !== turn) return; feeding = false; stored = true; return app.refresh(); }); })
        .catch(function (e) { feeding = false; console.error(e); });
    });
  }
  function leave() { // 移除角色：回到示範角色
    turn++; feeding = stored = false;
    ready(function (app) {
      app.db.characters().then(function (list) {
        if (!has(list)) return;
        return app.db.remove(ME).then(function () { try { localStorage.removeItem('poe2-board.rewards.' + ME); } catch (e) { /* 沒存 */ } return app.seedIfEmpty(); }).then(function () { return app.db.characters(); }).then(function (rest) {
          app.characters = rest;
          if (app.currentId === ME) app.currentId = (rest[0] || {}).characterId || '';
          return app.refresh();
        });
      }).catch(function (e) { console.error(e); });
    });
  }
  fetch('./data/poison-demo.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    me = window.CharPanel(box, {
      build: 'poison-bow', label: function () { return '開荒示範'; }, stage: function () { return 0; }, go: function () {}, fill: feed, drop: leave,
      lead: '貼上角色代碼，下面整頁都會換成你的角色，還會列出離這套差什麼。貼一次，每個流派都會跟著比。',
      stages: [{ short: d.level + ' 級的配置', skills: d.skills, points: d.points, big: d.big, checks: [], more: [['from', 60, ['res', 75]], ['not', '凋零衰解', '中毒會歸零']] }],
      jump: function (to) { var t = document.getElementById(PLACE[to] || to); if (t) t.scrollIntoView({ block: 'start', behavior: 'instant' }); return !!t; }
    });
    // 角色卡和下面整頁要是同一隻：卡片沒有角色就清掉，下面沒存到就再放一次
    if (!me.char()) leave();
    else ready(function (app) { if (has(app.characters)) stored = true; else if (!feeding) feed(me.char()); });
  }).catch(function (e) { console.error(e); box.hidden = true; });
  G.kpis(one(hero, '#hero-kpi'), 'poison-bow');
  G.compare(one(intro, '#compare-cards'), 'poison-bow');
  one(hero, '#hero-next-go').addEventListener('click', function () { var b = one(app, '.poe-step button[data-jump]'); if (b) b.click(); });

  function fillHero(main) {
    var demo = !!one(app, '.poe-demo-badge'), step = one(main, '.poe-step'), n = /(\d+)\D+(\d+)/.exec(text(main, '.reward-head .muted'));
    main.classList.toggle('is-live', !demo); // 真的角色：技能和裝備什麼名字都可能有，用一般字型才不會粗細不一
    if (n) {
      var pct = Math.round(n[1] / n[2] * 100), bar = one(hero, '#total-bar');
      one(hero, '#total-count').textContent = n[1] + '／' + n[2] + '　' + pct + '%';
      bar.setAttribute('aria-valuenow', pct); bar.firstChild.style.width = pct + '%';
    }
    if (step) {
      var t = one(step, '.poe-step__title').cloneNode(true), tg = one(t, '.poe-step__tag'); if (tg) tg.remove();
      one(hero, '#hero-next b').textContent = demo ? '現在先做（示範角色）' : '現在先做';
      one(hero, '#hero-next-text').innerHTML = esc(t.textContent.trim()) + (text(step, '.poe-step__sub') ? '<small>' + esc(text(step, '.poe-step__sub')) + '</small>' : '');
      one(hero, '#hero-next-go').textContent = text(step, 'button') || '去看看';
    }
    var gaps = all(main, '.poe-res-row').map(function (r) { return [r.dataset.el, text(r, '.poe-res-row__name'), /缺\s*(\d+)/.exec(text(r, '.poe-gap-badge__gap'))]; }).filter(function (g) { return g[2]; });
    one(hero, '#hero-gaps').innerHTML = gaps.length ? gaps.map(function (g) { return '<span class="poe-stat-chip poe-stat-chip--' + esc(g[0]) + '">' + esc(g[1]) + '抗性缺 ' + g[2][1] + '</span>'; }).join('') : '<span class="tag ok">三元素抗性已滿 75%</span>';
    one(hero, '#hero-meta').innerHTML = G.tag('流亡黯道 2・1.0 版', 'gold') + (demo ? G.tag('示範資料・貼上代碼就換成你的角色', 'amber') : G.tag('角色同步', 'acc'));
  }

  function skill(card) {
    var name = text(card, '.poe-sk-title'), main = one(card, '.poe-sk-gem--main'), dps = one(card, '.poe-sk-dps'), btn = one(card, '[data-expand]'), kw = one(card, '.poe-sk-kw'), group = '';
    if (!name || !main) return;
    // 真的角色：展開只會把名稱再列一次，孔數和其他招的傷害也看不出來，這些都不顯示
    if (!one(app, '.poe-demo-badge')) {
      all(card, '.details,.poe-sk-count').forEach(function (x) { x.remove(); }); btn = null;
      if (dps && text(dps, 'b') === '—') { group = (/武器組 ([一二])/.exec(dps.textContent) || [])[1] || ''; dps = null; }
    }
    var info = [text(main, '.poe-sk-socket__lv')].concat(all(main, '.poe-sk-sub').map(function (x) { return x.textContent; })).filter(Boolean).join('・');
    var head = make('<header class="sk-h">' + G.sock(name) + '<div><h3 class="skill-name' + (one(card, '.poe-sk-title.is-sys') ? ' is-sys' : '') + '">' + esc(name) + '</h3>' + (info ? '<span class="en">' + esc(info) + '</span>' : '') + '<div class="sk-tags">' + G.tag(text(card, '.poe-sk-tag'), 'acc') + (group ? G.tag('武器組' + group, 'gold') : '') + (one(card, '.zh-badge') ? G.tag('暫無官方中文', 'amber') : '') + '</div></div></header>');
    var bar = make('<div class="sk-bar"></div>');
    if (dps) {
      var n = one(dps, 'b');
      if (n && /^\d{4,}$/.test(n.textContent)) n.textContent = Number(n.textContent).toLocaleString('en-US');
      bar.appendChild(dps);
    }
    if (btn) bar.appendChild(btn);
    var links = make('<ul class="links"></ul>');
    all(card, '.poe-sk-gem').forEach(function (g) {
      if (g === main) return;
      var c = one(g, '.poe-sk-socket'), low = one(g, '.poe-sk-sub.is-low');
      var sub = [text(g, '.poe-sk-socket__lv').replace('等級 —', '')].concat(all(g, '.poe-sk-sub:not(.is-low)').map(function (x) { return x.textContent; })).filter(Boolean).join('・');
      links.appendChild(make('<li><span class="lk">' + G.gem({ color: c && c.dataset.color !== 'unknown' ? c.dataset.color : '', empty: g.classList.contains('poe-sk-gem--empty') }) + '<span>' + esc(text(g, '.poe-sk-name')) + (sub || low ? '<small>' + esc(sub) + (low ? (sub ? '・' : '') + '<span class="low">偏低</span>' : '') + '</small>' : '') + '</span></span></li>'));
    });
    var oldHead = one(card, '.poe-sk-head'), flow = one(card, '.poe-sk-flow');
    card.classList.add('sk');
    oldHead.replaceWith(head); if (bar.firstChild) head.after(bar);
    if (kw) head.lastChild.insertBefore(kw, one(head, '.sk-tags'));
    if (links.firstChild) flow.replaceWith(links); else flow.remove();
  }

  /* 裝備名牌左邊放部位圖示，和其他頁的裝備牌同一種 */
  function plate(w) {
    if (one(w, '.slot-i')) return;
    var base = text(w, '.poe-hplate__base'), title = text(w, '.poe-hplate__title'), ic = G.gearIcon(base, title);
    if (ic === 'sword') ic = G.gearIcon(title + text(w.parentNode, '.poe-gear-slot__base') + '武器', ''); // 「武器組一」看實際底材決定是弓還是劍
    w.insertBefore(make('<span class="slot-i">' + G.icon(ic) + '</span>'), w.firstChild);
  }

  /* 主程式只盯著「第一次畫出來」的天賦區。還沒捲到天賦就先勾獎勵或展開技能，畫面重畫後星盤會一直空白。
     這裡在每次重畫後補盯一次；看到天賦區時若星盤還沒畫，就請主程式畫（借用它自己的分頁按鈕，不重畫也不捲動）。 */
  var treeEye;
  function watchTree() {
    var t = document.getElementById('tree');
    if (treeEye) treeEye.disconnect();
    if (!t || !('IntersectionObserver' in window)) return;
    treeEye = new IntersectionObserver(function (seen) {
      if (!seen.some(function (x) { return x.isIntersecting; })) return;
      treeEye.disconnect();
      setTimeout(function () {
        var c = document.getElementById('tree-canvas'), b = one(app, '.bottom-nav [data-jump="tree"]'), s = document.getElementById('tree');
        if (!c || !b || c.hasAttribute('width')) return;
        s.scrollIntoView = function () {};
        b.click();
        delete s.scrollIntoView;
      }, 60);
    }, { rootMargin: '40px' });
    treeEye.observe(t);
  }

  function dress() {
    var main = one(app, 'main.app-shell'), over = main && one(main, '#overview');
    if (!main || !over || main.dataset.dressed) return;
    main.dataset.dressed = '1';
    var bar = app.querySelector(':scope > header.topbar'), drop = app.querySelector(':scope > .dropdown');
    main.insertBefore(hero, main.firstChild);
    main.insertBefore(box, over);
    main.insertBefore(intro, over);
    if (bar) { main.insertBefore(bar, over); if (drop) bar.appendChild(drop); }
    CATS.forEach(function (c) { var s = document.getElementById(c[0]); if (s) s.insertBefore(make('<h2 class="cat-h"><span>' + c[1] + '</span></h2>'), s.firstChild); });
    all(main, '.poe-sk-card').forEach(skill);
    all(main, '.poe-hplate-wrap').forEach(plate);
    all(main, '.acc-h').forEach(function (h) { h.classList.toggle('is-open', h.lastElementChild.textContent.trim() === '▾'); });
    /* 主程式的區塊順序和分類列不同；直接排成同一個順序，鍵盤和報讀軟體才會跟畫面一致 */
    ['rewards', 'skills', 'market', 'gear', 'tree'].forEach(function (id) { var x = document.getElementById(id); if (x) main.appendChild(x); });
    main.appendChild(foot);
    if (window.PoeBoard && window.PoeBoard.currentId === ME) {
      var again = one(main, '#resync-btn'), state = one(main, '.poe-sync-state');
      if (again) again.textContent = '更新角色';
      if (state) { state.dataset.level = 'fresh'; state.lastChild.textContent = '貼上的角色'; }
    }
    if (stored && me && !has(window.PoeBoard.characters)) { stored = false; me.forget(); } // 從「更多」刪掉了，上面的卡片一起清
    fillHero(main);
    watchTree();
    var y = lastY, h = held && Date.now() < held.until && one(main, held.sel);
    if (h) {
      y = window.scrollY + h.getBoundingClientRect().top - held.top;
      if (held.focus) h.focus({ preventScroll: true });
    }
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
  }
  /* 記住剛剛點的是哪一個、在畫面的哪個高度；重畫後放回原位，清單才不會在手指下跳動 */
  var held = null, HOLD = ['reward', 'choice', 'act', 'expand', 'miss', 'rfilter'];
  app.addEventListener('click', function (e) {
    // 貼代碼進來的角色，「重新同步」就是再貼一次
    if (me && window.PoeBoard && window.PoeBoard.currentId === ME && e.target.closest('#resync-btn')) { e.stopPropagation(); e.preventDefault(); me.open(); return; }
    var t = e.target.closest(HOLD.map(function (k) { return '[data-' + k + ']'; }).join()), sel = '';
    if (t) HOLD.concat('idx').forEach(function (k) { if (t.dataset[k] !== undefined) sel += '[data-' + k + '="' + t.dataset[k].replace(/["\\]/g, '\\$&') + '"]'; });
    held = t && { sel: sel, top: t.getBoundingClientRect().top, focus: document.activeElement === t, until: Date.now() + 800 };
  }, true);
  ['touchmove', 'wheel'].forEach(function (n) { window.addEventListener(n, function () { held = null; }, { passive: true }); });
  window.addEventListener('scroll', function () { lastY = window.scrollY; }, { passive: true });
  new MutationObserver(dress).observe(app, { childList: true });
  dress();
})();
