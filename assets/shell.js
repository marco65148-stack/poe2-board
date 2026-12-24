/* 統一外殼：依 data/builds.json 畫出流派按鈕，懶載入並保留各流派頁面狀態 */
(function () {
  'use strict';
  var STORE_KEY = 'poe2-board.shell.build';
  var FALLBACK = [{ id: 'poison-bow', label: '毒爆箭矢', src: './board.html', default: true, acceptSyncHash: true, theme: 'gold' }];
  var tabsEl = document.getElementById('shell-tabs');
  var stageEl = document.getElementById('shell-stage');
  var noteEl = document.getElementById('shell-note');
  var builds = [], tabs = {}, frames = {}, current = null;

  function isSync(h) { return typeof h === 'string' && h.indexOf('#r=') === 0; }
  function find(id) { for (var i = 0; i < builds.length; i++) if (builds[i].id === id) return builds[i]; return null; }
  function syncBuild() { for (var i = 0; i < builds.length; i++) if (builds[i].acceptSyncHash) return builds[i]; return builds[0]; }
  function defaultBuild() { for (var i = 0; i < builds.length; i++) if (builds[i].default) return builds[i]; return builds[0]; }
  function remember(id) { try { localStorage.setItem(STORE_KEY, id); } catch (e) {} }
  function recalled() { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } }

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
    var b = find(id) || defaultBuild();
    var f = frames[b.id];
    if (!f) {
      f = document.createElement('iframe');
      f.className = 'shell-frame';
      f.id = 'shell-frame-' + b.id;
      f.title = b.label;
      f.src = frameSrc(b, opts.hash);
      stageEl.appendChild(f);
      frames[b.id] = f;
      tabs[b.id].setAttribute('aria-controls', f.id);
    } else if (opts.hash) {
      try { f.contentWindow.location.hash = opts.hash; } catch (e) { f.src = frameSrc(b, opts.hash); }
    }
    for (var k in frames) frames[k].hidden = k !== b.id;
    for (var t in tabs) {
      var on = t === b.id;
      tabs[t].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[t].tabIndex = on ? 0 : -1;
    }
    if (tabs[b.id].scrollIntoView) tabs[b.id].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    current = b.id;
    remember(b.id);
    if (opts.updateUrl) setUrl(b.id);
  }

  function render() {
    builds.forEach(function (b) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'shell-tab';
      t.id = 'shell-tab-' + b.id;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', 'false');
      t.tabIndex = -1;
      if (b.theme) t.setAttribute('data-theme', b.theme);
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
    if (failed) { noteEl.textContent = '流派清單讀取失敗，先顯示毒爆箭矢'; noteEl.hidden = false; }
    render();
    var hash = location.hash;
    var param = new URLSearchParams(location.search).get('build');
    if (isSync(hash)) {
      select(syncBuild().id, { hash: hash, updateUrl: true });
    } else {
      var b = find(param) || find(recalled()) || defaultBuild();
      select(b.id, { hash: hash.length > 1 ? hash : '' });
    }
    window.addEventListener('hashchange', function () {
      if (isSync(location.hash)) select(syncBuild().id, { hash: location.hash, updateUrl: true });
    });
  }

  fetch('./data/builds.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      if (data && typeof data.title === 'string' && data.title) document.getElementById('shell-label').textContent = data.title;
      return (data && Array.isArray(data.builds) ? data.builds : []).filter(function (b) {
        return b && typeof b.id === 'string' && typeof b.label === 'string' && typeof b.src === 'string';
      });
    }, function () { return []; })
    .then(function (list) { if (list.length) start(list, false); else start(FALLBACK, true); });
})();
