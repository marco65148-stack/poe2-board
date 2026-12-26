/* 執行：node tests/loop-math.test.cjs */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const M = require('../builds/frostflame/assets/loop-math.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../builds/frostflame/assets/build_data.json'), 'utf8'));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);
// 沒有冷卻恢復就是技能說明上的秒數；+100% 是一半
assert.deepEqual(M.loop(0), { speed: 1, tornado: 6, gale: 2.5, burst: 1 });
assert.deepEqual(M.loop(100), { speed: 2, tornado: 3, gale: 1.25, burst: .5 });
let r = M.loop(150); near(r.tornado, 2.4); near(r.gale, 1); near(r.burst, .4);
['', null, -1, 1.5, 'x', 1000].forEach(x => assert.throws(() => M.loop(x), RangeError));
assert.deepEqual(M.beats(2.5, 10), [0, 2.5, 5, 7.5]); assert.equal(M.beats(M.loop(150).burst, 10).length, 25); assert.equal(M.beats(3, 10).length, 4);
// 紫炎：頁面寫的 15.75% 和 157%
const effect = D.flames.rows.reduce((n, x) => n + x[1], 0); assert.equal(effect, 125); near(M.flames(effect, 1), 15.75); near(M.flames(effect, 10), 157.5); near(M.flames(effect, 14), 157.5);
assert.ok(D.flames.text.includes('15.75%') && D.flames.text.includes('157%'));
assert.deepEqual(M.short({ str: 38, int: 38 }, { str: 30, dex: 0, int: 50 }), { str: 8, dex: 0, int: 0 });
assert.equal(M.boundedInteger('', 0, 9), null); assert.equal(M.boundedInteger('7', 0, 9), 7);
// 花費：長條加起來和「照抄成品要 200 到 270」對得上
const spend = D.spend.rows.reduce((n, x) => n + x[1], 0); assert.ok(spend > 200 && spend <= 275, '花費加總 ' + spend); assert.ok(D.gear.sum.includes('200 到 270') && D.warnings[2].title.includes('200 神聖石'));
// 每個階段都有的東西
D.stages.forEach(s => { assert.equal(s.top3.length, 3); assert.ok(s.checks.length >= 4 && s.gear.length && s.skills.length && s.passive.length && s.next.startsWith('下一步')); assert.ok(['data', 'guide', 'infer'].includes(s.note[0])); });
D.gear.steps.forEach(x => { assert.ok(D.stages.some(s => s.id === x.stage), x.item); assert.ok(x.en || x.copy, x.item + ' 沒有英文名可以複製'); });
console.log('loop math passed');
