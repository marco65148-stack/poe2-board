/* 「跟你的角色比」：每個流派共用的角色卡、貼代碼的地方，還有技能卡、裝備牌、過關清單上的小標記。
   解碼和比對在 char-code.js，樣式在 theme.css（.me 開頭）。角色只存在這個瀏覽器，貼一次四頁共用。
   用法：var me = CharPanel(容器, {
     build: 代號, label: i => '階段三', stage: () => 目前第幾階段, go: i => 換階段,
     stages: [{ short, skills:[{name,sup}], gear:[{slot,name,en,uniq}], wear:[…], more:[…], checks:[{text,auto}], route: 第幾條路線 }],
     fill: 角色 => 幫忙填這一頁的小工具（每貼一次新代碼只叫一次）, tick: [第幾項…] => 幫忙打勾, star: () => 星盤面板 });
   換階段、重畫之後叫 me.update()。 */
(function (root) {
  'use strict';
  var G = root.Guide, C = root.CharCode, esc = G.esc, KEY = 'poe2-board.myChar', SEEN = 'poe2-board.myChar.seen.';
  var RES = [['fire', '火'], ['cold', '冰'], ['lightning', '電'], ['chaos', '混']];
  var GROUPS = [['num', '數值', 'shield', ''], ['gear', '裝備', 'armour', 'gear'], ['skill', '技能', 'gem', 'skills'], ['tree', '天賦', 'nodes', 'passives']];
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var put = function (k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  var num = function (n) { return n === null || n === undefined ? '—' : String(n).replace(/\B(?=(\d{3})+$)/g, ','); };
  var files = {};
  function file(name) {
    if (!files[name]) files[name] = fetch(G.base + 'data/' + name, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(name); return r.json(); }).catch(function (e) { files[name] = null; throw e; });
    return files[name];
  }
  function saved() {
    try { var ch = JSON.parse(get(KEY)); return ch && ch.v === C.VERSION && ch.key ? ch : null; } catch (e) { return null; }
  }
  function when(t) {
    var d = new Date(t), two = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }

  /* 三種拿法選一種（步驟 2026-12-26 核對） */
  var WAYS = [
    ['國際服（手機、電腦都行）', '開 poe.ninja，登入並連結你的遊戲帳號，點自己的角色，按 Path of Building（PoB）那顆複製鈕。等級太低的角色可能查不到。', '開 poe.ninja', 'https://poe.ninja/poe2'],
    ['台服（手機、電腦都行）', '開流亡編年史，按「登入 台服 帳號」，點自己的角色，按右上角的「Copy」。', '開流亡編年史', 'https://poe2db.tw/tw/account'],
    ['國際服（用電腦程式）', '開 Path of Building 2，到「Import/Export Build」按「Authorize with Path of Exile」登入，匯入角色後按「Generate」，把那一長串複製起來。', '下載這個程式', 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/releases']
  ];
  var HOW = '<p>先拿代碼，三種選一種：</p><ul class="me-ways">' + WAYS.map(function (w) {
    return '<li><b>' + w[0] + '</b><span>' + esc(w[1]) + '</span><a class="btn sm mk" href="' + w[3] + '" target="_blank" rel="noopener noreferrer">' + w[2] + '</a></li>';
  }).join('') + '</ul><p>複製好，回到這裡按「貼上角色代碼」。升級或換裝之後，重新複製一次再貼，就會更新。</p>';

  root.CharPanel = function (host, opt) {
    var ch = saved(), routes = null, form = false, how = false, busy = false, broken = false, err = '', link = '', open = {}, sure = 0, last = null, specs = [], mine = {};

    /* ---------- 階段資料補上星盤路線 ---------- */
    function spec(i) {
      if (specs[i]) return specs[i];
      var s = opt.stages[i], out = {}, k; for (k in s) out[k] = s[k];
      // 後面階段才換上的輔助，現在就裝了也算到位，不要說人家缺
      out.next = {}; opt.stages.slice(i + 1).forEach(function (t) { t.skills.forEach(function (x) { out.next[x.name] = (out.next[x.name] || []).concat(x.sup); }); });
      if (!s.points && !routes) return out;
      specs[i] = out; if (s.points) return out;
      var all = routes.builds[opt.build], me = all[s.route], pts = me.g.concat(me.a, me.b), seen = {}, big = [];
      all.slice(0, s.route + 1).reduce(function (list, r) { return list.concat(r.g, r.a, r.b); }, []).concat(me.ascNodes).forEach(function (n) {
        if (!seen[n] && routes.names[n] && (pts.indexOf(n) >= 0 || me.ascNodes.indexOf(n) >= 0)) { seen[n] = 1; big.push([n, routes.names[n]]); }
      });
      out.points = pts; out.big = big;
      return out;
    }

    /* ---------- 畫面 ---------- */
    function formHtml() {
      return '<div class="me-form"' + (form ? '' : ' hidden') + '><label class="field"><span>把代碼貼在這裡，貼上就會自動讀取</span><textarea class="me-in" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" placeholder="eNrt…"' + (busy ? ' disabled' : '') + '></textarea></label>' +
        '<div class="me-acts"><button type="button" class="btn" data-me="read"' + (busy ? ' disabled' : '') + '>讀取</button><button type="button" class="btn" data-me="close">收起來</button></div></div>';
    }
    function errHtml() { return '<p class="me-err" role="alert">' + (err ? '<b>沒讀到角色。</b>' + esc(err) + (link ? '<a class="btn sm mk" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">打開這串代碼</a>' : '') : '') + '</p>'; }
    function howHtml() { return '<div class="me-how"' + (how ? '' : ' hidden') + '>' + HOW + '</div>'; }
    function emptyHtml() {
      return '<div class="panel me-box"><p class="me-lead">' + esc(opt.lead || '貼上角色代碼，馬上看你離這套還差什麼。貼一次，每個流派都會跟著比。') + '</p><div class="me-acts"><button type="button" class="btn gold" data-me="paste">' + (busy ? '讀取中…' : '貼上角色代碼') + '</button><button type="button" class="btn" data-me="how" aria-expanded="' + how + '">代碼哪裡拿</button></div>' +
        errHtml() + formHtml() + howHtml() + '<p class="tiny me-safe">代碼只在你的瀏覽器裡解開，不會傳出去。</p></div>';
    }
    function resHtml(s) {
      return '<ul class="me-res">' + RES.map(function (r) {
        var v = s[r[0]], gap = r[0] === 'chaos' || v === null ? 0 : Math.max(0, 75 - v);
        return '<li data-el="' + r[0] + '"' + (gap ? ' class="bad"' : '') + '><span>' + r[1] + '抗</span><b>' + (v === null ? '—' : v + '%') + '</b><small>' + (gap ? '缺 ' + gap : r[0] === 'chaos' ? '參考' : '夠了') + '</small></li>';
      }).join('') + '</ul>';
    }
    function rowHtml(r) { return '<li class="' + (r.ok ? 'good' : 'bad') + '">' + G.phrase(r.text) + '</li>'; }
    function fold(id, name, icon, have, of, body) {
      var full = have >= of;
      return '<details class="fold me-g' + (full ? ' full' : '') + '" data-g="' + id + '"' + (open[id] ? ' open' : '') + '><summary>' + G.icon(icon) + '<span>' + name + '</span><b>' + have + '／' + of + '</b></summary><div class="fold-body">' + body + '</div></details>';
    }
    function charHtml() {
      var s = ch.stats, i = opt.stage(), sp = spec(i), r = last = C.compare(ch, sp), pct = r.total ? Math.floor(r.done / r.total * 100) : 100, many = opt.stages.length > 1, notes = [], days = Math.floor((Date.now() - ch.at) / 864e5);
      if (ch.cls.id !== 10) notes.push('這套是僧侶的配置，你的角色是' + ch.cls.zh + '，天賦和昇華照不了，技能和裝備可以參考。');
      else if (ch.asc && ch.asc.key !== 'Monk3' && !(opt.build === 'ice-shot' && i < 3)) notes.push('這套走夏烏拉侍僧，你現在是' + ch.asc.zh + '。');
      if (!s) notes.push('這份代碼沒有附面板數字，抗性和屬性比不了。用 Path of Building 重新產生一次就會有。');
      else if (ch.level < 65 && ch.penalty === -60) notes.push('抗性照異界的 −60% 算，劇情中遊戲裡看到的會比較高。');
      if (days >= 3) notes.push('這是 ' + days + ' 天前貼的，升級或換裝之後記得更新。');
      var facts = s ? [['能量護盾', num(s.es)], ['生命', num(s.life)], ['精魂', num(s.spirit)], ['力量', num(s.str)], ['敏捷', num(s.dex)], ['智慧', num(s.int)]] : [];
      if (opt.facts) facts = facts.concat(opt.facts(ch));
      var quests = ch.quests, left = quests ? quests[2] : [];
      return '<div class="panel me-box"><header class="me-top"><span class="sock">' + G.icon('monk') + '</span><div><b>' + ch.level + ' 級</b><span>' + esc(ch.asc ? ch.asc.zh : ch.cls.zh + '（還沒昇華）') + '</span><small>' + when(ch.at) + ' 貼上</small></div>' +
        '<button type="button" class="btn sm" data-me="paste">' + (busy ? '讀取中…' : '更新') + '</button></header>' +
        errHtml() + formHtml() + howHtml() +
        (s ? resHtml(s) + '<dl class="me-facts">' + facts.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>'; }).join('') + '</dl>' : '') +
        notes.map(function (n) { return '<p class="note">' + esc(n) + '</p>'; }).join('') +
        '<div class="me-vs"><h3>' + (many ? '跟這個階段比' : G.phrase('跟' + opt.label(i) + '比')) + '</h3>' + (many ? '<select data-me-stage aria-label="跟哪個階段比">' + opt.stages.map(function (t, k) { var x = k === i ? r : C.compare(ch, spec(k)); return '<option value="' + k + '"' + (k === i ? ' selected' : '') + '>' + esc(opt.label(k) + '・' + t.short + '（' + (x.total ? Math.floor(x.done / x.total * 100) : 100) + '%）') + '</option>'; }).join('') + '</select>' : '') + '</div>' +
        '<div class="progress-label"><span>' + (many ? '' : esc(sp.short) + '，') + '做到</span><strong>' + r.done + '／' + r.total + '　' + pct + '%</strong></div><div class="bar" role="progressbar" aria-label="跟' + esc(opt.label(i)) + '比做到多少" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
        (r.first.length ? '<h4>先補這 ' + r.first.length + ' 樣</h4><ol class="top3 me-first">' + r.first.map(function (f) { return '<li><span><span>' + G.phrase(f.text) + '</span></span></li>'; }).join('') + '</ol>' : '<p class="me-all">這一檔要的都到齊了' + (many && i < opt.stages.length - 1 ? '，可以往下一個階段看。' : '。') + '</p>') +
        '<div class="me-groups">' + GROUPS.filter(function (g) { return r.sum[g[0]][1]; }).map(function (g) {
          var rows = r.groups[g[0]].slice().sort(function (a, b) { return a.ok - b.ok; });
          var tail = g[0] === 'tree' && r.points[1] ? '<p class="tiny">整條路線點了 ' + r.points[0] + '／' + r.points[1] + ' 點。' + (many && r.points[0] < r.points[1] ? '還沒點的，下面的星盤會圈起來。' : '') + '</p>' : '';
          return fold(g[0], g[1], g[2], r.sum[g[0]][0], r.sum[g[0]][1], '<ul class="me-rows">' + rows.map(rowHtml).join('') + '</ul>' + tail + (g[3] ? '<button type="button" class="btn sm" data-me-go="' + g[3] + '">看' + g[1] + '</button>' : ''));
        }).join('') + (quests ? fold('quest', '任務獎勵', 'banner', quests[0], quests[1], (left.length ? '<p class="tiny">這些常駐加成還沒領，回去補就有：</p><ul class="me-rows">' + left.map(function (q) { return '<li class="bad"><b>第' + '零一二三四五六'.charAt(q[0]) + '章・<span class="ph">' + esc(q[1]) + '</span></b><span class="ph">' + esc(q[2]) + '</span><small>' + esc(q[3]) + '</small></li>'; }).join('') + '</ul>' : '<p class="tiny">' + (quests[0] >= quests[3] ? '劇情的常駐加成都領到了。' : '這個等級該領的都領了。天賦書看不出是哪幾本，點數夠不夠以遊戲裡為準。') + '</p>') + '<button type="button" class="btn sm" data-me-go="quest">看章節獎勵</button>') : '') + '</div><div class="me-end"><p class="tiny">角色只存在這個瀏覽器裡，沒有傳出去。' + (sure ? '<br><b>移除之後，毒爆箭矢頁幫這隻角色勾的章節獎勵也會清掉。</b>' : '') + '</p><button type="button" class="btn sm' + (sure ? ' danger' : '') + '" data-me="drop">' + (sure ? '確定移除' : '移除角色') + '</button></div></div>';
    }
    function brokenHtml() { return '<div class="panel me-box"><p class="me-err" role="alert"><b>路線資料讀不到，</b>可能是網路斷了。你的角色還在。</p><div class="me-acts"><button type="button" class="btn" data-me="again">再試一次</button></div></div>'; }

    function render() {
      var focus = document.activeElement, back = focus && host.contains(focus) ? focus.matches('[data-me-stage]') ? '[data-me-stage]' : focus.dataset.me ? '[data-me="' + focus.dataset.me + '"]' : focus.classList.contains('me-in') ? '.me-in' : '' : '';
      host.innerHTML = '<h2 class="sec-h">跟你的角色比</h2>' + (ch ? broken ? brokenHtml() : charHtml() : emptyHtml());
      if (back) { var b = host.querySelector(back); if (b) b.focus({ preventScroll: true }); }
      document.querySelectorAll('[data-me-tag]').forEach(function (t) { t.textContent = ch ? '已跟你的 ' + ch.level + ' 級角色比對' : '固定攻略・可以貼角色來比'; t.className = 'tag ' + (ch ? 'ok' : 'amber'); });
      paint();
    }
    /* 卡片在畫面上方時，高度一變下面會跟著跳；量一次、補回來 */
    function update() {
      if (ch && !routes && !opt.stages[0].points) return; // 路線還在載入，載完會自己畫
      var low = host.getBoundingClientRect(), after = low.bottom < 0 && host.nextElementSibling, y = after ? after.getBoundingClientRect().top : 0;
      render();
      if (after) { var d = after.getBoundingClientRect().top - y; if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: 'instant' }); }
    }
    function need() {
      broken = false;
      return file('routes.json').then(function (r) { routes = r; if (ch && get(SEEN + opt.build) !== ch.key) arrive(false); else update(); }, function () { broken = true; render(); });
    }

    /* ---------- 小標記：技能卡、裝備牌、過關清單、星盤 ---------- */
    function mark(el, cls, html) { var old = el.querySelector(':scope > .me-mark'); if (old) old.remove(); if (html) el.insertAdjacentHTML('beforeend', '<span class="me-mark ' + cls + '">' + html + '</span>'); }
    function paint() {
      var r = ch && last, star = opt.star && opt.star();
      if (star && star.mine) star.mine(ch ? mine[ch.key] || (mine = {}, mine[ch.key] = new Set(ch.nodes.concat(ch.set1, ch.set2, ch.ascNodes))) : null);
      if (opt.stages[0].points) return; // 毒爆頁整頁就是自己的角色，不用再標
      document.querySelectorAll('#stage-skills .sk').forEach(function (card) {
        var name = card.querySelector('.skill-name').textContent, k = r && r.skills.filter(function (x) { return x.name === name; })[0], tags = card.querySelector('.sk-tags');
        if (!tags) { tags = document.createElement('div'); tags.className = 'sk-tags'; card.querySelector('.sk-h > div').appendChild(tags); }
        mark(tags, k && k.have && !k.miss.length ? 'ok' : 'no', k ? !k.have ? '你還沒有' : k.miss.length ? '你缺 ' + k.miss.length + ' 顆' : k.sup.length ? '你都有了' : '你有了' : '');
        card.querySelectorAll('.lk').forEach(function (b) {
          var t = b.querySelector(':scope > span:last-of-type'), s = k && k.have && k.sup.filter(function (x) { return x.name === b.dataset.copy; })[0]; // 整招都沒有就不用一顆一顆說
          b.classList.toggle('me-ok', !!(s && s.have && !s.ahead)); b.classList.toggle('me-no', !!(s && !s.have));
          if (t) mark(t, s && s.ahead ? 'ok' : 'no', !s || s.have && !s.ahead ? '' : s.ahead ? '你換成後期的了' : s.low ? '你現在是 ' + esc(s.low.split(' ').pop()) : '你缺');
        });
      });
      var gear = r ? r.gear : [];
      document.querySelectorAll('#stage-gear .item').forEach(function (card, i) {
        var g = gear[i], now = g && g.now.length ? g.now.slice(0, 3).join('、') : '', box = card.querySelector('.me-now'); if (box) box.remove();
        if (!g || g.have === null && !now) return;
        var html = g.have ? '<b>你身上有</b>' : g.half ? '<b>你有一把，還差一把</b>' : (g.uniq ? '<b>你還沒有</b>' : '') + (now ? '你現在：' + esc(now) : '');
        card.querySelector('.mods').insertAdjacentHTML('afterend', '<p class="me-now ' + (g.have ? 'ok' : g.uniq ? 'no' : '') + '">' + html + '</p>');
      });
      var hit = [];
      document.querySelectorAll('#stage-view .ck').forEach(function (b, i) {
        var c = r && r.checks[i], t = b.querySelector('span'); if (!t) return;
        mark(t, c && c.ok ? 'ok' : 'no', c && c.ok !== null ? c.ok ? '你的角色做到了' + (c.text ? '（' + G.phrase(c.text) + '）' : '') : G.phrase(c.text) : '');
        if (c && c.ok && b.getAttribute('aria-checked') !== 'true') hit.push(i);
      });
      var bar = document.querySelector('#stage-view .me-tick'), count = document.getElementById('stage-count'); if (bar) bar.remove();
      if (hit.length && count && opt.tick) {
        count.insertAdjacentHTML('afterend', '<p class="me-tick"><button type="button" class="btn sm">把做到的 ' + hit.length + ' 項打勾</button></p>');
        count.nextElementSibling.firstChild.addEventListener('click', function () { opt.tick(hit); });
      }
    }

    /* ---------- 讀代碼 ---------- */
    function read(text, quiet) {
      if (busy) return Promise.resolve(false);
      busy = true; err = link = ''; render();
      return Promise.all([file('names-1_0.json'), file('tree-1_0.min.json'), file('routes.json')]).then(function (d) {
        routes = d[2];
        return C.read(text, { names: d[0], tree: d[1] });
      }, function () { throw { why: 'net', message: '對照表讀不到，可能是網路斷了。等一下再按一次。' }; }).then(function (got) {
        busy = false; form = false; how = false; ch = got;
        if (!put(KEY, JSON.stringify(ch))) err = '';
        arrive(true);
        return true;
      }).catch(function (e) {
        busy = false; form = true; link = e.open || ''; err = quiet && (e.why === 'bad' || e.why === 'empty') ? '剪貼簿裡的東西不是角色代碼。先去複製代碼，或直接貼在下面。' : e.why ? e.message : '讀到一半出錯了。把代碼重新複製一次再試。';
        if (!e.why && root.console) console.warn(e);
        render(); return false;
      });
    }
    function arrive(fresh) { // 新的角色：小工具幫忙填好、換到適合的階段
      put(SEEN + opt.build, ch.key);
      if (opt.fill) opt.fill(ch, fresh);
      render();
      if (fresh) { var top = host.getBoundingClientRect().top; if (top < 0 || top > innerHeight * .6) host.scrollIntoView({ block: 'start', behavior: 'instant' }); }
      if (opt.arrive) opt.arrive(ch, fresh);
    }
    function paste() {
      form = true; err = ''; render();
      var box = host.querySelector('.me-in'), hand = function () { box = host.querySelector('.me-in'); if (box) box.focus({ preventScroll: true }); };
      if (!navigator.clipboard || !navigator.clipboard.readText) { hand(); return; }
      navigator.clipboard.readText().then(function (t) { if (!t.trim()) throw 0; return read(t, true); }).then(function (ok) { if (!ok) hand(); }).catch(hand);
    }
    function drop(quiet) {
      ch = null; last = null; sure = 0; put(KEY, null); put(SEEN + opt.build, null); open = {};
      render(); if (opt.drop && !quiet) opt.drop();
    }

    host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.meGo) { jump(b.dataset.meGo); return; }
      switch (b.dataset.me) {
        case 'paste': paste(); break;
        case 'read': read(host.querySelector('.me-in').value); break;
        case 'how': how = !how; render(); break;
        case 'close': form = false; err = ''; render(); break;
        case 'again': need(); break;
        case 'drop':
          if (Date.now() - sure < 6000) { drop(); break; }
          sure = Date.now(); render();
          setTimeout(function () { if (sure && Date.now() - sure >= 5900) { sure = 0; render(); } }, 6000);
      }
    });
    host.addEventListener('input', function (e) { if (e.target.classList.contains('me-in') && e.target.value.length > 120) read(e.target.value); });
    host.addEventListener('change', function (e) { if (e.target.matches('[data-me-stage]')) opt.go(+e.target.value); });
    host.addEventListener('toggle', function (e) { if (e.target.dataset && e.target.dataset.g) open[e.target.dataset.g] = e.target.open; }, true);
    function jump(to) {
      if (opt.jump && opt.jump(to)) return;
      if (to === 'quest') { try { if (root.parent !== root && root.parent.PoeShell) { root.parent.PoeShell.select('poison-bow', 'progress'); return; } } catch (e) { /* 不在外殼內 */ } to = 'rewards'; }
      var t = document.getElementById(to); if (t) t.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    // 別的流派頁貼了新代碼、或移除了，這一頁跟著換
    window.addEventListener('storage', function (e) {
      if (e.key !== KEY && e.key !== null) return;
      var now = saved(); if ((now && now.key + now.at) === (ch && ch.key + ch.at)) return;
      ch = now; err = ''; if (!ch) { last = null; render(); if (opt.drop) opt.drop(); return; }
      if (opt.stages[0].points) arrive(false); else need();
    });

    render0();
    function render0() {
      if (!ch) { render(); return; }
      host.innerHTML = '<h2 class="sec-h">跟你的角色比</h2><div class="panel me-box"><p class="tiny">角色資料載入中…</p></div>';
      if (!opt.stages[0].points) need(); else if (get(SEEN + opt.build) !== ch.key) arrive(false); else render();
    }
    return { update: update, char: function () { return ch; }, forget: function () { drop(true); }, open: function () { host.scrollIntoView({ block: 'start', behavior: 'instant' }); paste(); }, result: function () { return last; } };
  };
})(window);
