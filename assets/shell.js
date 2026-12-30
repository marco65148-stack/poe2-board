/* 統一外殼：依 data/builds.json 畫出流派按鈕，懶載入並保留各流派頁面狀態 */
(function () {
  'use strict';
  var STORE_KEY = 'poe2-board.shell.build';
  var FALLBACK = [{ id: 'ice-shot', label: '冰霜射擊', src: './ice-shot/index.html', embedParam: true, default: true, theme: 'ice', icon: 'ice' }];
  var SYNC = { id: 'poison-bow', label: '角色同步', src: './board.html', theme: 'poison', icon: 'poison', sections: { progress: 'rewards', gear: 'market', passives: 'tree' } };
  var tabsEl = document.getElementById('shell-tabs');
  var stageEl = document.getElementById('shell-stage');
  var noteEl = document.getElementById('shell-note');
  var catsEl = document.getElementById('shell-cats');
  var builds = [], tabs = {}, frames = {}, current = null;
  var DEFAULT_CATS = [{ id: 'overview', label: '總覽' }, { id: 'progress', label: '進度' }, { id: 'skills', label: '技能' }, { id: 'gear', label: '裝備' }, { id: 'passives', label: '天賦' }];
  var cats = DEFAULT_CATS, catBtns = {}, cat = 'overview', lockUntil = 0;
  var ICONS = {
    overview: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
    progress: '<path d="M6 21V4M6 5h11l-3 4 3 4H6"/>',
    skills: '<path d="M13 2 5 14h6l-1 8 9-13h-7z"/>',
    gear: '<path d="M8 3 3 7l2 5 2-1v10h10V11l2 1 2-5-5-4c-1 3-7 3-8 0z"/>',
    passives: '<circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="m6.5 6.5 3.3 3.3M17.5 6.5l-3.3 3.3M6.5 17.5l3.3-3.3M17.5 17.5l-3.3-3.3"/>'
  };

  /* 流派徽記：data/builds.json 的 icon 對應這裡；沒填就用菱形 */
  var EMBLEM = {
    poison: '<path d="M12 2.500c3.600 4.700 6.500 7.500 6.500 11.300a6.500 6.500 0 0 1-13 0C5.500 10 8.400 7.200 12 2.500z"/><path d="M9 14.500a3.200 3.200 0 0 0 3 3"/>',
    ice: '<path d="M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200 3.800 16.800M9.300 4.300 12 7l2.700-2.700M9.300 19.700 12 17l2.700 2.700M3.900 11l3.700-1-1-3.700M20.100 13l-3.700 1 1 3.700M20.100 11l-3.700-1 1-3.700M3.900 13l3.700 1-1 3.700"/>',
    chaos: '<path d="M4 3l2 .5L16.500 16l-2 1.800zM20 3l-2 .5L7.500 16l2 1.800zM13 20l5.500-4M11 20l-5.500-4M16.800 18.500 20 21.500M7.200 18.500 4 21.500"/>',
tornado: '<path d="M3.500 4.500h17M6 8.500h12.500M8.500 12.500h9M10 16.500h5.500M12 20.500h2.500"/><path d="M20.500 4.500c1.800 1.500.3 3.200-2 4M6 8.500c-1.800 1-.8 3.200 2.500 4M17.500 12.500c1.300 1.500-.3 3.200-2 4"/>'
  };

  function isSync(h) { return typeof h === 'string' && h.indexOf('#r=') === 0; }
  function find(id) { for (var i = 0; i < builds.length; i++) if (builds[i].id === id) return builds[i]; return null; }
  function activeBuild() { return current === SYNC.id ? SYNC : find(current); }
  function defaultBuild() { for (var i = 0; i < builds.length; i++) if (builds[i].default) return builds[i]; return builds[0]; }
  function remember(id) { try { localStorage.setItem(STORE_KEY, id); } catch (e) {} }
  function recalled() { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } }

  /* ---------- 共用分類列：每個流派都用同一組分類，切換流派時停在同一類 ---------- */
  function frameDoc(b) { try { return frames[b.id].contentWindow.document; } catch (e) { return null; } }
  function target(b, c) { var d = frameDoc(b); return d && d.getElementById((b.sections && b.sections[c]) || c); }
  function mark(c) {
    cat = c;
    for (var k in catBtns) {
      if (k === c) catBtns[k].setAttribute('aria-current', 'true'); else catBtns[k].removeAttribute('aria-current');
    }
  }
  function spy() {
    var b = activeBuild();
    if (!b || Date.now() < lockUntil) return;
    var d = frameDoc(b), w = frames[b.id].contentWindow, hit = cats[0].id;
    if (!d || !d.documentElement) return;
    cats.forEach(function (c) { var t = target(b, c.id); if (t && t.getBoundingClientRect().top <= w.innerHeight * 0.35) hit = c.id; });
    if (hit !== cat) mark(hit);
  }
  /* 冰霜頁有些內容是後來才載入，會把下面的位置推走；跳過去之後盯三秒，高度變了就補正。使用者一動就停 */
  var settleId = 0;
  function settle(b, c) {
    var id = ++settleId, w = frames[b.id].contentWindow, root = w.document.documentElement, h = root.scrollHeight, n = 0;
    function stop() { if (id === settleId) { settleId++; lockUntil = 0; } }
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (e) { w.addEventListener(e, stop, { once: true, passive: true }); });
    if (w.guideLoadRest) w.guideLoadRest();
    (function tick() {
      if (id !== settleId || current !== b.id) return;
      var t = target(b, c);
      if (t && root.scrollHeight !== h) { h = root.scrollHeight; t.scrollIntoView({ behavior: 'instant', block: 'start' }); }
      lockUntil = Math.max(lockUntil, Date.now() + 200);
      if (++n < 25) setTimeout(tick, 120);
    })();
  }
  function go(c, smooth) {
    var b = activeBuild(), t = b && target(b, c);
    mark(c);
    if (!t) return false;
    var w = frames[b.id].contentWindow, top = c === cats[0].id, far = Math.abs(top ? w.scrollY : t.getBoundingClientRect().top) > w.innerHeight * 2.5;
    var calm = !smooth || far || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches), how = calm ? 'instant' : 'smooth';
    lockUntil = Date.now() + (calm ? 150 : 900);
    if (top) { settleId++; w.scrollTo({ top: 0, behavior: how }); }
    else { t.scrollIntoView({ behavior: how, block: 'start' }); settle(b, c); }
    return true;
  }
  // 新開的頁面要等內容畫好才跳；使用者自己先捲動就不搶
  function goWhenReady(b, c) {
    var tries = 0, w = frames[b.id].contentWindow, stop = false;
    function cancel() { stop = true; }
    w.addEventListener('wheel', cancel, { once: true, passive: true });
    w.addEventListener('touchmove', cancel, { once: true, passive: true });
    (function tick() {
      if (stop || current !== b.id || cat !== c) return;
      var t = target(b, c);
      if (t && t.offsetHeight > 40) { go(c, false); if (tries > 2) return; tries = Math.max(tries, 1); }
      if (++tries < 40) setTimeout(tick, 120);
    })();
  }
  function watch(b, f, wanted) {
    f.addEventListener('load', function () {
      try { f.contentWindow.addEventListener('scroll', function () { if (current === b.id) requestAnimationFrame(spy); }, { passive: true }); } catch (e) { return; }
      if (wanted && wanted !== cats[0].id) goWhenReady(b, wanted);
    });
  }
  function renderCats() {
    cats.forEach(function (c) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'shell-cat';
      t.id = 'shell-cat-' + c.id;
      t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[c.id] || '<circle cx="12" cy="12" r="7"/>') + '</svg>';
      t.appendChild(document.createTextNode(c.label));
      t.addEventListener('click', function () { go(c.id, true); });
      catsEl.appendChild(t);
      catBtns[c.id] = t;
    });
    mark(cat);
  }

  function setUrl(id) {
    try {
      var p = new URLSearchParams(location.search);
      p.set('build', id);
      history.replaceState(null, '', location.pathname + '?' + p.toString());
    } catch (e) {}
  }

  function frameSrc(b, hash) {
    var s = b.src;
    if (b.embedParam) s += (s.indexOf('?') < 0 ? '?' : '&') + 'embed=1';
    return s + (hash || '');
  }

  function select(id, opts) {
    opts = opts || {};
    var b = isSync(opts.hash) ? SYNC : find(id) || defaultBuild();
    var f = frames[b.id];
    if (!f) {
      f = document.createElement('iframe');
      f.className = 'shell-frame';
      f.id = 'shell-frame-' + b.id;
      f.title = b.label;
      watch(b, f, opts.hash ? null : cat);
      f.src = frameSrc(b, opts.hash);
      stageEl.appendChild(f);
      frames[b.id] = f;
      if (tabs[b.id]) tabs[b.id].setAttribute('aria-controls', f.id);
    } else if (opts.hash) {
      try { f.contentWindow.location.hash = opts.hash; } catch (e) { f.src = frameSrc(b, opts.hash); }
    }
    for (var k in frames) frames[k].hidden = k !== b.id;
    for (var t in tabs) {
      var on = t === b.id;
      tabs[t].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[t].tabIndex = on || (b === SYNC && t === builds[0].id) ? 0 : -1;
    }
    if (tabs[b.id] && tabs[b.id].scrollIntoView) tabs[b.id].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    var again = current !== b.id && f.dataset.seen === '1';
    current = b.id;
    f.dataset.seen = '1';
    if (b.theme) document.documentElement.setAttribute('data-theme', b.theme); else document.documentElement.removeAttribute('data-theme');
    if (again && !opts.hash) { var keep = cat; spy(); if (cat !== keep) go(keep, false); }
    if (b !== SYNC) remember(b.id);
    if (opts.updateUrl) setUrl(b.id);
    var cmp = document.getElementById('shell-compare');
    if (cmp) cmp.href = './compare.html?build=' + encodeURIComponent(b === SYNC ? (recalled() || defaultBuild().id) : b.id);
  }

  // 內嵌頁面的「看這套」按鈕會呼叫這裡，不用整頁重載
  window.PoeShell = { select: function (id, c) { if (find(id)) { mark(catBtns[c] ? c : cats[0].id); select(id, { updateUrl: true }); } } }; // c：直接停在哪一類

  function render() {
    tabsEl.classList.toggle('many', builds.length > 3);
    builds.forEach(function (b) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'shell-tab';
      t.id = 'shell-tab-' + b.id;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', 'false');
      t.tabIndex = -1;
      if (b.theme) t.setAttribute('data-theme', b.theme);
      t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (EMBLEM[b.icon] || '<path d="m12 4 7 8-7 8-7-8z"/>') + '</svg>';
      t.appendChild(document.createTextNode(b.label));
      if (b.subtitle) {
        var s = document.createElement('small');
        s.textContent = b.subtitle;
        t.appendChild(s);
        t.title = b.subtitle;
      }
      t.addEventListener('click', function () { if (current !== b.id) select(b.id, { updateUrl: true }); });
      tabsEl.appendChild(t);
      tabs[b.id] = t;
    });
  }

  tabsEl.addEventListener('keydown', function (e) {
    var i = -1;
    for (var n = 0; n < builds.length; n++) if (builds[n].id === current) i = n;
    if (e.key === 'ArrowRight') i = (i + 1) % builds.length;
    else if (e.key === 'ArrowLeft') i = (i - 1 + builds.length) % builds.length;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = builds.length - 1;
    else return;
    e.preventDefault();
    select(builds[i].id, { updateUrl: true });
    tabs[builds[i].id].focus();
  });

  function start(list, failed) {
    builds = list;
    if (failed) { noteEl.textContent = '流派清單讀取失敗，先顯示冰霜射擊'; noteEl.hidden = false; }
    render();
    renderCats();
    var hash = location.hash;
    var param = new URLSearchParams(location.search).get('build');
    if (isSync(hash)) {
      select(SYNC.id, { hash: hash });
    } else {
      var b = param === SYNC.id ? defaultBuild() : find(param) || find(recalled()) || defaultBuild();
      select(b.id, { hash: hash.length > 1 ? hash : '' });
    }
    window.addEventListener('hashchange', function () {
      if (isSync(location.hash)) select(SYNC.id, { hash: location.hash });
      else if (current === SYNC.id) select(new URLSearchParams(location.search).get('build') || recalled());
    });
  }

  fetch('./data/builds.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      if (data && typeof data.title === 'string' && data.title) document.getElementById('shell-label').textContent = data.title;
      if (data && Array.isArray(data.categories) && data.categories.length) cats = data.categories.filter(function (c) { return c && typeof c.id === 'string' && typeof c.label === 'string'; });
      return (data && Array.isArray(data.builds) ? data.builds : []).filter(function (b) {
        return b && typeof b.id === 'string' && typeof b.label === 'string' && typeof b.src === 'string';
      });
    }, function () { return []; })
    .then(function (list) { if (list.length) start(list, false); else start(FALLBACK, true); });
})();
