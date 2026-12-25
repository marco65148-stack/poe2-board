/* 版面檢查：找出「文字跑出自己的框」「文字被按鈕或標籤蓋住」「文字被切掉」。
   在頁面裡執行，回傳有問題的清單；沒問題就是空陣列。Chrome 和 Safari 引擎共用
   （tests/site-smoke.cjs、tools/check-safari.py）。 */
window.layoutAudit = function () {
  var out = [], seen = {}, solids = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
  function say(kind, e, text, px) {
    var where = e.closest('[id]'), key = kind + e.className + text.slice(0, 12);
    if (!seen[key]) { seen[key] = 1; out.push(kind + '｜' + (where ? '#' + where.id + ' ' : '') + e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0] + '｜' + text.trim().slice(0, 28) + (px ? '｜' + Math.round(px) + 'px' : '')); }
  }
  // 收起來的摺疊裡也量得到座標，要用 checkVisibility 排除
  function shown(e) { return e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && (!e.checkVisibility || e.checkVisibility()); }
  document.querySelectorAll('button,select,input:not([type=range]),.tag,.src-tag,.badge,.btn').forEach(function (e) {
    if (!shown(e) || getComputedStyle(e).position === 'fixed') return;
    // 放在捲動框裡的，只算看得到的那一塊
    var r = e.getBoundingClientRect(), q = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (var s = e.parentElement; s && s !== document.body; s = s.parentElement) if (getComputedStyle(s).overflowY !== 'visible') { var c = s.getBoundingClientRect(); q = { left: Math.max(q.left, c.left), right: Math.min(q.right, c.right), top: Math.max(q.top, c.top), bottom: Math.min(q.bottom, c.bottom) }; }
    if (q.right > q.left && q.bottom > q.top) solids.push([e, q]);
  });
  while ((n = walk.nextNode())) {
    if (!n.data.trim()) continue;
    var e = n.parentElement; if (/^(SCRIPT|STYLE|OPTION|CANVAS|TITLE)$/i.test(e.tagName) || e.closest('svg') || !shown(e)) continue;
    var box = e; while (box !== document.body && /^(inline|contents)$/.test(getComputedStyle(box).display)) box = box.parentElement;
    var scroll = null; for (var s = box; s && s !== document.body; s = s.parentElement) { var o = getComputedStyle(s).overflowX; if (o === 'auto' || o === 'scroll') { scroll = s; break; } }
    var b = box.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(n);
    var rects = [].slice.call(r.getClientRects()).filter(function (q) { return q.width > 1 && q.height > 1; });
    for (var i = 0; i < rects.length; i++) {
      var q = rects[i], over = Math.max(q.right - b.right, b.left - q.left);
      if (over > 2) {
        if (getComputedStyle(box).overflowX === 'visible') { if (!scroll) say('跑出框', box, n.data, over); }
        else say('被切掉', box, n.data, over);
        break;
      }
      if (scroll && scroll.scrollWidth > scroll.clientWidth + 2 && !scroll.closest('[data-scrolls]')) { say('要左右滑', scroll, scroll.innerText, scroll.scrollWidth - scroll.clientWidth); break; }
      var hit = solids.find(function (x) {
        if (x[0].contains(e) || e.contains(x[0]) && x[0].contains(n)) return false;
        var w = Math.min(q.right, x[1].right) - Math.max(q.left, x[1].left), h = Math.min(q.bottom, x[1].bottom) - Math.max(q.top, x[1].top);
        return w > 2 && h > 5;
      });
      if (hit) { say('被蓋住', e, n.data + '⟵' + (hit[0].innerText || hit[0].tagName)); break; }
    }
  }
  return out;
};
