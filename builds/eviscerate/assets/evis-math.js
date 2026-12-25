/* 剔骨計算：打擊次數、遞增傷害、巨人之血屬性需求。數值依公開技能說明估算，非角色面板。 */
(function (root, make) {
  'use strict';
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Poe2EvisMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function boundedInteger(value, min, max) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    if (String(value).trim() === '') return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
  }
  // 每顆狂怒球 3 次打擊（可加 1 次），第 n 次打擊比第 1 次多 5% ×(n-1)（以線性累加估算）
  function strikes(charges, opt) {
    const c = boundedInteger(charges, 0, 20);
    if (c === null) throw new RangeError('charges');
    const o = opt || {};
    const count = c === 0 ? 0 : c * (o.extraPerCharge ? 4 : 3) + (o.killStrikes || 0);
    const total = count + 0.05 * count * (count - 1) / 2;
    const last = count ? 1 + 0.05 * (count - 1) : 0;
    return { count, total, last, average: count ? total / count : 0, hits: count * (o.dual ? 2 : 1) };
  }
  // 巨人之血：軍用武器（劍）能力值需求 ×3；技能寶石與防具不受影響
  function need(item, giants) {
    const k = item.martial && giants ? 3 : 1;
    return { str: item.str * k, dex: item.dex * k };
  }
  return { boundedInteger, strikes, need };
});
