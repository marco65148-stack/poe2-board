/* Pure Ice Shot calculator helpers. Parameters come from the guide data,
   not from a live character; this estimates reservation arithmetic. */
(function (root, make) {
  'use strict';
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Poe2IceMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function boundedInteger(value, min, max) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    if (String(value).trim() === '') return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
  }
  function lowLife(config, quality, ids) {
    const q = boundedInteger(quality, 0, config.qualityMax || 20);
    if (q === null) throw new RangeError('Quality must be a supported integer');
    const selected = new Set(ids);
    const base = config.baseReservation + config.supports
      .filter(s => selected.has(s.id)).reduce((sum, s) => sum + s.extra, 0);
    // Express the 66% factor as a rational number to avoid floating point
    // boundary errors at exactly 35%; do not round the UI value to determine status.
    const denominator = 100 + q;
    const numerator = Math.min(100 * denominator, base * Math.round(config.lifeFactor * 100));
    const reserved = numerator / denominator, remain = 100 - reserved;
    const ok = (100 - config.threshold) * denominator <= numerator;
    return { base, reserved, remain, ok };
  }
  return { boundedInteger, lowLife };
});
