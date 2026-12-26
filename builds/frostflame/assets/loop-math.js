/* 冰炎龍捲計算：冷卻恢復讓循環快多少、紫炎疊起來多少、屬性差多少。秒數取自官方技能資料，非角色面板。 */
(function (root, make) {
  'use strict';
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Poe2LoopMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function boundedInteger(value, min, max) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    if (String(value).trim() === '') return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
  }
  // 沒有任何冷卻恢復時：風暴施法 6 秒一道、倫達之風 2.5 秒一輪、元素解放冷卻 1 秒
  const BASE = { tornado: 6, gale: 2.5, burst: 1 };
  // 增加 X% 冷卻恢復率＝速度變 (1 + X%) 倍，間隔除以它
  function loop(percent) {
    const p = boundedInteger(percent, 0, 999);
    if (p === null) throw new RangeError('percent');
    const speed = 1 + p / 100, out = { speed };
    Object.keys(BASE).forEach(k => { out[k] = BASE[k] / speed; });
    return out;
  }
  // 從第 0 秒開始放，span 秒內每一次的時間點
  function beats(every, span) {
    const out = [];
    for (let i = 0; i * every < span - 1e-9; i++) out.push(i * every);
    return out;
  }
  // 紫炎：每層 7%，各種「增加痕跡效果」相加
  function flames(effect, stacks) { return 7 * (1 + effect / 100) * Math.min(10, stacks); }
  function short(item, have) {
    const gap = {};
    ['str', 'dex', 'int'].forEach(k => { gap[k] = Math.max(0, (item[k] || 0) - have[k]); });
    return gap;
  }
  return { boundedInteger, BASE, loop, beats, flames, short };
});
