/* 天賦星盤的控制面板，冰霜、剔骨、冰炎共用。畫圖在 star-map.js，路線在 data/routes.json（由 tools/solve-routes.py 產生，不要手改）。
   用法：var star = TreePanel(容器, { build: 'ice-shot', routes: [[0, 1], [2], …每個階段對應第幾條路線], pick: 階段選單的 HTML, note: 說明 });
        star.stage(第幾階段, 階段選單的 HTML); */
(function () {
  var ROOT = new URL('../', document.currentScript.src).href, G = window.Guide, esc = G.esc, data = null;
  var KIND = ['起點', '小點', '大點', '基石', '珠寶插槽', '昇華起點', '昇華小點', '昇華大點'];
  var SET = { g: '公用', a: '武器組一', b: '武器組二' };
  var FILTERS = [['all', '全部'], ['keystone', '基石'], ['jewel', '珠寶插槽'], ['notable', '大點'], ['allocated', '已點'], ['unallocated', '未點']];
  function get(file) { return fetch(ROOT + 'data/' + file, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(file); return r.json(); }); }
  function load() { return data || (data = Promise.all([get('tree-1_0.min.json'), get('routes.json')]).catch(function (e) { data = null; throw e; })); }
  // 搜尋結果裡，路線上的大點會用武器組的顏色，沒在路線上的變暗
  function button(attr, text, cls) { return '<button type="button" class="chip' + (cls || '') + '" ' + attr + '>' + text + '</button>'; }

  window.TreePanel = function (host, opt) {
    host.classList.add('star');
    host.innerHTML = '<div class="star-pick"></div><p class="star-sum" aria-live="polite">星盤載入中…</p>' +
      '<div class="star-bar">' + button('data-mode="tree"', '天賦星盤', ' on') + button('data-mode="asc"', '昇華盤') + '<input class="star-q" type="search" placeholder="搜尋天賦名稱" aria-label="搜尋天賦名稱"></div>' +
      '<div class="star-hits" hidden></div><p class="star-key"></p>' +
      '<div class="star-main"><div class="star-box"><div class="star-map"><canvas role="img" aria-label="天賦星盤，同樣內容在下面有文字清單"></canvas><p class="star-load">星盤載入中…</p></div>' +
      '<div class="star-tools">' + [['in', '放大'], ['out', '縮小'], ['reset', '回到全圖'], ['focus', '聚焦已點'], ['full', '全螢幕']].map(function (z) { return '<button type="button" data-zoom="' + z[0] + '">' + z[1] + '</button>'; }).join('') + '</div>' +
      '<div class="star-node" aria-live="polite">點一下節點看效果。</div></div>' +
      '<div class="star-side"><div class="star-diff"></div><details class="fold star-list"><summary>已點大點與基石</summary><div class="fold-body"></div></details>' +
      '<details class="fold star-more"><summary>篩選</summary><div class="fold-body"><div class="chips">' + FILTERS.map(function (f) { return button('data-filter="' + f[0] + '"', f[1], f[0] === 'all' ? ' on' : ''); }).join('') + button('data-whole', '顯示全樹') + '</div></div></details></div></div>' +
      (opt.note ? '<p class="tiny star-note">' + opt.note + '</p>' : '');
    var q = function (s) { return host.querySelector(s); }, all = function (s) { return [].slice.call(host.querySelectorAll(s)); };
    var canvas = q('canvas'), box = q('.star-box'), S = { stage: 0, sub: 9, mode: 'tree', filter: 'all', whole: false, node: null, mine: null };
    var view = null, tree = null, routes = null, start0 = 0, byId = {}, near = {}, started = false;

    function index() { var r = opt.routes[S.stage]; return r[Math.min(S.sub, r.length - 1)]; }
    function name(n) { return n.f & 1 ? '能力值' : (n.sw && n.sw['10'] && n.sw['10'].n) || n.n; }
    function which(r) { var m = new Map(); ['g', 'a', 'b'].forEach(function (k) { r[k].forEach(function (i) { m.set(i, k); }); }); return m; }
    function go(i, m, cls) { return '<button type="button" class="star-go ' + (m.get(i) || '') + (S.mine && S.mine.has(i) ? ' mine' : '') + (cls || '') + '" data-go="' + i + '">' + esc(name(byId[i])) + '</button>'; }
    /* 有戴「人格分裂」的路線會從另一個職業的起點接，寫在 routes.json 的 from */
    function roots(r) { return r && r.from ? r.from : [start0]; }
    /* 從起點往外的先後：同一檔要點的東西由近排到遠 */
    function order(m, from) { var line = roots(from), d = new Map(line.map(function (i) { return [i, 0]; })); for (var k = 0; k < line.length; k++) near[line[k]].forEach(function (j) { if (m.has(j) && !d.has(j)) { d.set(j, d.get(line[k]) + 1); line.push(j); } }); return d; }

    /* 這一檔和上一檔比：新點、換武器組、退掉。大點可以按，小點只算數量 */
    function diff(r, before) {
      var now = which(r), old = before ? which(before) : new Map(), far = order(now, r), split = r.a.length > 0, rows = [];
      function line(title, list, tone, m) {
        if (!list.length) return;
        var small = {}, big = list.filter(function (i) { return byId[i].t > 1; }).sort(function (x, y) { return (far.get(x) || 0) - (far.get(y) || 0); });
        list.forEach(function (i) { if (byId[i].t === 1) { var n = name(byId[i]); small[n] = (small[n] || 0) + 1; } });
        var rest = Object.keys(small).sort(function (x, y) { return small[y] - small[x]; }).map(function (n) { return esc(n) + (small[n] > 1 ? ' ×' + small[n] : ''); });
        rows.push('<div class="star-row ' + tone + '"><b>' + title + '<i>' + list.length + ' 點</i></b>' + (big.length ? '<div class="star-gos">' + big.map(function (i) { return go(i, m); }).join('') + '</div>' : '') + (rest.length ? '<p>小點：' + rest.join('、') + '</p>' : '') + '</div>');
      }
      function pick(m, test) { return Array.from(m.keys()).filter(test); }
      ['g', 'a', 'b'].forEach(function (k) { line(split ? '新點・' + SET[k] : '新點', pick(now, function (i) { return now.get(i) === k && !old.has(i); }), 'add', now); });
      line('公用改到武器組一', pick(now, function (i) { return now.get(i) === 'a' && old.get(i) === 'g'; }), 'move', now);
      line('武器組一改回公用', pick(now, function (i) { return now.get(i) === 'g' && old.get(i) === 'a'; }), 'move', now);
      line('退掉', pick(old, function (i) { return !now.has(i); }), 'drop', old);
      return '<h4>' + (before ? '和上一檔比，要改這些' : '這一檔要點這些（由近到遠）') + '</h4>' + rows.join('');
    }

    function show() {
      if (!view) return;
      var list = routes[opt.build], at = index(), r = list[at], prev = list[at - 1], asc = S.mode === 'asc', m = which(r), p = prev ? which(prev) : null, zh = tree.ascendancies[r.asc].zh;
      var ids = Array.from(m.keys()), fresh = p ? ids.filter(function (i) { return !p.has(i); }) : [], sum = r.g.length + r.a.length;
      view.setCharacter({ allocated: new Set(roots(r).concat(ids, r.ascNodes)), weapon1: r.a, weapon2: r.b, fresh: fresh, classId: 10, ascendancy: r.asc, ascendancyZh: zh });
      view.mine = S.mine; // 貼了角色代碼：點過的打勾、沒點的圈起來
      view.freshColor = getComputedStyle(host).getPropertyValue('--acc-l').trim() || '#fff';
      view.setFilter(asc ? 'asc' : S.filter); view.setPathOnly(!asc && !S.whole); view.setViewMode(S.mode);
      if (!asc) view.focusAllocated();
      var picks = r.ascNodes.filter(function (i) { return byId[i].t === 7; }), count = function (k) { return r[k].filter(function (i) { return byId[i].f & 1; }).length; };
      q('.star-sum').innerHTML = asc ? '<b>' + esc(zh) + '</b>：' + (picks.length ? '已點 ' + (r.ascNodes.length - 1) + ' 點' : '這時候還沒昇華') :
        '共 <b>' + sum + '</b> 點' + (r.a.length ? '（公用 ' + r.g.length + '＋武器組一、二各 ' + r.a.length + '）' : '') + (sum > 60 ? '，約 ' + (sum - 23) + ' 級點得完' : '') + '。能力值小點 ' + count('g') + ' 個' + (r.attr ? '：' + esc(r.attr) : '') + (count('a') + count('b') ? '（' + [['a', count('a')], ['b', count('b')]].filter(function (x) { return x[1]; }).map(function (x) { return SET[x[0]] + '另有 ' + x[1] + ' 個'; }).join('、') + '）' : '') + '。' + (r.note ? '<br>' + esc(r.note) : '') + (S.mine && !asc ? '<br>你點了 <b>' + ids.filter(function (i) { return S.mine.has(i); }).length + '</b>／' + ids.length + ' 個。' : '');
      q('.star-key').innerHTML = asc ? '' : '<span class="g">' + (r.a.length ? '公用' : '已點') + '</span>' + (r.a.length ? '<span class="a">武器組一</span><span class="b">武器組二</span>' : '') + (S.mine ? '<span class="y">你點了</span><span class="x">你還沒點</span>' : fresh.length ? '<span class="n">這一檔新點的</span>' : '');
      q('.star-diff').innerHTML = asc ? '' : diff(r, prev);
      var big = (asc ? picks : ids.filter(function (i) { return byId[i].t === 2 || byId[i].t === 3; })).map(function (i) { return byId[i]; }).sort(function (x, y) { return y.t - x.t || name(x).localeCompare(name(y), 'zh-Hant'); });
      q('.star-list summary').textContent = (asc ? '已點昇華' : '已點大點與基石') + '（' + big.length + ' 顆）';
      q('.star-list .fold-body').innerHTML = big.length ? '<ul>' + big.map(function (n) { return '<li>' + go(n.i, m) + (n.t === 3 ? G.tag('基石', 'gold') : '') + '<p>' + StarMap.stats(n, 10, true).map(esc).join('；') + '</p></li>'; }).join('') + '</ul>' : '<p class="muted">目前沒有。</p>';
      if (asc) q('.star-list').open = true;
      q('.star-more').hidden = asc; q('.star-q').hidden = asc;
      detail(S.node && view.nodeVisible(S.node) && !!S.node.a === asc ? S.node : null);
    }
    function detail(n) {
      S.node = n; if (view) view.setSelected(n ? n.i : null);
      if (!n) { q('.star-node').textContent = '點一下節點看效果。'; return; }
      var r = routes[opt.build][index()], w = which(r).get(n.i), on = w || r.ascNodes.indexOf(n.i) >= 0;
      q('.star-node').innerHTML = '<b>' + esc(name(n)) + '</b> ' + G.tag(KIND[n.t], 'gold') + G.tag(on ? '已點' + (w && r.a.length ? '・' + SET[w] : '') : '這一檔沒點', on ? 'ok' : '') + (S.mine ? G.tag(S.mine.has(n.i) ? '你點了' : '你還沒點', S.mine.has(n.i) ? 'ok' : 'amber') : '') + '<p>' + StarMap.stats(n, 10, true).map(esc).join('<br>') + '</p>';
    }
    function subs() {
      var r = opt.routes[S.stage], at = q('.star-subs');
      at.innerHTML = r.length > 1 && routes ? r.map(function (i, k) { return button('data-sub="' + k + '"', esc(routes[opt.build][i].name), k === Math.min(S.sub, r.length - 1) ? ' on' : ''); }).join('') : '';
    }
    function pick(html) { q('.star-pick').innerHTML = html + '<div class="chips star-subs"></div>'; subs(); }

    function start() {
      if (started) return; started = true;
      load().then(function (d) {
        tree = d[0]; routes = d[1].builds; start0 = d[1].start;
        tree.nodes.forEach(function (n) { byId[n.i] = n; near[n.i] = []; });
        tree.edges.forEach(function (e) { near[e[0]].push(e[1]); near[e[1]].push(e[0]); });
        view = new StarMap(canvas, tree); host.starMap = view;
        view.onSelect = detail; view.resize();
        q('.star-load').remove(); subs(); show();
        if ('ResizeObserver' in window) {
          var last = canvas.clientWidth + 'x' + canvas.clientHeight;
          new ResizeObserver(function () { var now = canvas.clientWidth + 'x' + canvas.clientHeight; if (now === last || !canvas.clientWidth) return; last = now; view.resize(); view.focusAllocated(); }).observe(canvas);
        }
      }).catch(function () {
        started = false; var l = q('.star-load'); if (!l) return;
        l.innerHTML = '星盤讀不到，可能是網路斷了。<button type="button" class="btn sm" data-again>重新載入</button>'; q('.star-sum').textContent = '';
      });
    }
    function full(on) { box.classList.toggle('full', on); document.documentElement.classList.toggle('star-full', on); q('[data-zoom="full"]').textContent = on ? '離開全螢幕' : '全螢幕'; }
    function mode(m) { S.mode = m; all('[data-mode]').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === m); }); q('.star-hits').hidden = true; q('.star-q').value = ''; show(); }
    function fly(i) {
      var n = byId[i]; if (!n) return;
      var m = n.a ? 'asc' : 'tree'; if (S.mode !== m) mode(m);
      detail(n); if (!n.a) view.flyTo(n.i);
      var t = box.getBoundingClientRect(); if (t.top < 0 || t.top > innerHeight * .4) box.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
      if ('again' in d) { b.parentNode.textContent = '星盤載入中…'; start(); return; }
      if (!view) return;
      if (d.zoom === 'in') view.zoomBy(1.35); else if (d.zoom === 'out') view.zoomBy(1 / 1.35); else if (d.zoom === 'reset') view.resetView();
      else if (d.zoom === 'focus') view.focusAllocated(); else if (d.zoom === 'full') full(!box.classList.contains('full'));
      else if (d.mode) mode(d.mode); else if (d.sub) { S.sub = +d.sub; subs(); show(); } else if (d.go) { q('.star-hits').hidden = true; fly(+d.go); }
      else if (d.filter) { S.filter = d.filter; all('[data-filter]').forEach(function (x) { x.classList.toggle('on', x === b); }); view.setFilter(S.filter); }
      else if ('whole' in d) { S.whole = !S.whole; b.classList.toggle('on', S.whole); b.textContent = S.whole ? '只看路線' : '顯示全樹'; view.setPathOnly(!S.whole); }
    });
    q('.star-q').addEventListener('input', function () {
      var m = view && which(routes[opt.build][index()]), hit = view && this.value.trim() ? view.search(this.value).filter(function (n) { return !n.a; }) : [], o = q('.star-hits');
      o.hidden = !this.value.trim(); o.innerHTML = hit.length ? hit.map(function (n) { return go(n.i, m, m.has(n.i) ? '' : ' off'); }).join('') : '<span class="muted">找不到這個名稱</span>';
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('full')) full(false); });

    pick(opt.pick || '');
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '700px 0px' }); io.observe(box); } else start();
    return { stage: function (n, html) { S.stage = n; S.sub = 9; pick(html); show(); }, load: start, mine: function (set) { if (set === S.mine) return; S.mine = set; show(); } };
  };
})();
