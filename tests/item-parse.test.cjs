/* 物品文字解析與比較分數。不開瀏覽器。 */
const assert = require('node:assert/strict');
const parse = require('../assets/item-parse.js');
const cmp = require('../assets/item-compare.js');
const pack = require('../data/compare-weights.json');

const ICE_BOW_NEW = `Item Class: Bows
Rarity: Rare
Storm Needle
Expert Dualstring Bow
--------
Physical Damage: 42-78
Cold Damage: 18-36
Critical Hit Chance: 8.10%
Attacks per Second: 1.35
--------
Requires: Level 45, 89 Dex
--------
Item Level: 72
--------
Adds 12 to 24 Cold Damage
18% increased Attack Speed
+2 to Level of all Projectile Skills
32% increased Cold Damage
this line is garbage xyz
`;

const ICE_BOW_OLD = `Item Class: Bows
Rarity: Rare
Dust String
Dualstring Bow
--------
Physical Damage: 28-51
Critical Hit Chance: 7.00%
Attacks per Second: 1.20
--------
Requires: Level 22, 41 Dex
--------
Item Level: 40
--------
8% increased Attack Speed
+18% to Cold Resistance
+22% to Fire Resistance
`;

const ICE_HELM_OLD = `Item Class: Helmets
Rarity: Rare
Gale Crest
Expert Soldier Helmet
--------
Armour: 120
Evasion Rating: 140
--------
Requires: Level 45, 32 Str, 32 Dex
--------
Item Level: 70
--------
+72 to maximum Life
+38% to Fire Resistance
+36% to Cold Resistance
+34% to Lightning Resistance
`;

const ICE_HELM_NEW = `Item Class: Helmets
Rarity: Rare
Thin Veil
Soldier Helmet
--------
Evasion Rating: 90
--------
Requires: Level 33, 24 Dex
--------
Item Level: 50
--------
+40 to maximum Life
+8% to Fire Resistance
12% increased Attack Speed
`;

const UNIQUE_QUIVER = `Item Class: Quivers
Rarity: Unique
Cadiro's Gambit
Broadhead Quiver
--------
Requires: Level 51
--------
Item Level: 68
--------
+25% to Fire Resistance
`;

const EVIS_SWORD = `Item Class: Two Hand Swords
Rarity: Rare
Doom Edge
Expert Vampiric Longsword
--------
Physical Damage: 80-140
Critical Hit Chance: 6.50%
Attacks per Second: 1.25
--------
Requires: Level 65, 94 Str, 52 Dex
--------
Item Level: 78
--------
+3 to Level of all Melee Skills
Adds 20 to 36 Cold Damage
+28 to Strength
`;

const FF_STAFF = `Item Class: Staves
Rarity: Rare
Pale Branch
Siphoning Staff
--------
Critical Hit Chance: 7.20%
--------
Requires: Level 65, 80 Int
--------
Item Level: 80
--------
Trigger Elemental Discharge when you Consume Ignite
+3 to Level of all Spell Skills
22% increased Cooldown Recovery Rate
Gain 18% of Damage as Extra Cold Damage
`;

const DECAY_DAGGER = `Item Class: Daggers
Rarity: Rare
Night Fang
Storm Dagger
--------
Physical Damage: 22-48
Critical Hit Chance: 9.00%
Attacks per Second: 1.55
--------
Requires: Level 45, 41 Dex, 41 Int
--------
Item Level: 70
--------
16% increased Attack Speed
+2 to Level of all Attack Skills
Adds 8 to 16 Chaos Damage
`;

const ZH_RING = `物品種類: 戒指
稀有度: 稀有
霜語
金光戒指
--------
物品等級: 64
--------
+28% 冰冷抗性
+55 最大生命
增加 12% 攻擊速度
這行看不懂
`;

function ok(name, fn) { fn(); console.log('ok', name); }

ok('parse rare bow', () => {
  const it = parse.parseItem(ICE_BOW_NEW);
  assert.equal(it.ok, true);
  assert.equal(it.slot, 'bow');
  assert.equal(it.rarity, '稀有');
  assert.equal(it.name, 'Storm Needle');
  assert.equal(it.base, 'Expert Dualstring Bow');
  assert.equal(it.stats.attackSpeed, 18);
  assert.equal(it.stats.projLevel, 2);
  assert.ok(it.unknown.some(x => /garbage/.test(x)));
});

ok('garbage paste is unknown', () => {
  const it = parse.parseItem('hello this is not an item\nsecond line');
  assert.equal(it.ok, false);
  assert.ok(it.unknown.length >= 1);
});

ok('unique quiver', () => {
  const it = parse.parseItem(UNIQUE_QUIVER);
  assert.equal(it.rarity, '傳奇');
  assert.equal(it.slot, 'quiver');
  assert.equal(it.name, "Cadiro's Gambit");
});

ok('traditional chinese ring', () => {
  const it = parse.parseItem(ZH_RING);
  assert.equal(it.ok, true);
  assert.equal(it.slot, 'ring');
  assert.equal(it.stats.coldRes, 28);
  assert.equal(it.stats.life, 55);
  assert.ok(it.unknown.some(x => /看不懂/.test(x)));
});

ok('ice shot better bow', () => {
  const r = cmp.compare(parse.parseItem(ICE_BOW_NEW), parse.parseItem(ICE_BOW_OLD), pack, 'ice-shot');
  assert.equal(r.verdict, 'better');
});

ok('resistance drop warning', () => {
  const r = cmp.compare(parse.parseItem(ICE_HELM_NEW), parse.parseItem(ICE_HELM_OLD), pack, 'ice-shot');
  assert.ok(r.warns.some(w => /抗性會掉/.test(w)));
  assert.equal(r.verdict, 'worse');
});

ok('eviscerate sword and frostflame staff and decay dagger parse', () => {
  assert.equal(parse.parseItem(EVIS_SWORD).slot, 'twohand-sword');
  assert.equal(parse.parseItem(FF_STAFF).stats.trigger, 1);
  assert.equal(parse.parseItem(DECAY_DAGGER).stats.attackSpeed, 16);
});

ok('weapon mismatch warning', () => {
  const r = cmp.compare(parse.parseItem(EVIS_SWORD), parse.parseItem(ICE_BOW_OLD), pack, 'ice-shot');
  assert.ok(r.warns.some(w => /武器種類不合/.test(w)));
});

console.log('item-parse passed');

require('../assets/item-advice.js');
function advice(slot, mods, build = 'ice-shot', rarity = '稀有', old) {
  const item = parse.parseItem('物品種類：' + slot + '\n稀有度：' + rarity + '\n樣本（階級：1）\n--------\n物品等級：82\n' + mods);
  const before = JSON.stringify(item);
  const result = ItemAdvice.inspect(item, build, cmp.compare(item, old, pack, build), pack.builds[build].weapons);
  assert.equal(JSON.stringify(item), before);
  return result;
}
const blue = advice('鞋子', '+31% 火焰抗性（固定）\n增加30%移動速度', 'ice-shot', '魔法');
assert.match(advice('戒指', '+10全部能力值').space, /已辨識 1 條/);
assert.equal(blue.action, '留著改造');
assert.match(blue.space, /共剩 1 個空位.*藍裝還能改造/);
assert.equal(blue.rows[1].tier, undefined);
const bow = advice('弓', '{ Prefix Modifier (Tier: 2) }\nAdds 4 to 10 Physical Damage\n後綴：增加11%攻擊速度（階級：1）');
assert.equal(bow.rows[0].where, '加在裝備本身');
assert.equal(bow.rules.filter(r => r.hit).length, 2);
assert.match(bow.space, /前綴剩 2 個，後綴剩 2 個/);
assert.equal(advice('弓', '附加100至300物理傷害').rules[1].status, '需按 Alt 確認階級');
assert.equal(advice('戒指', '+20%火焰抗性\n+15%火焰抗性').action, '直接賣商人');
assert.equal(advice('戒指', '攻擊附加3至5物理傷害 (Tier: 3)').action, '自己用');
assert.equal(advice('戒指', '攻擊附加3至5物理傷害', 'frostflame').rows[0].use, '沒用');
for (const id of ['ice-shot', 'eviscerate', 'decay']) {
  const a = advice('項鍊', '增加20%施法速度\n+2全部冰冷法術技能等級', id);
  assert.ok(a.rows.every(r => r.use === '沒用'));
  assert.equal(a.action, '上市集賣');
}
assert.equal(advice('長杖', '67%更多法術傷害\n43%額外元素傷害\n+3全部法術技能等級\n增加34%施法速度', 'frostflame').rules.filter(r => r.hit).length, 4);
assert.equal(advice('雙手劍', '全部近戰技能的等級+2', 'eviscerate').rules[3].status, '未達標');
assert.equal(advice('匕首', '增加20%攻擊速度', 'decay').action, '自己用');
assert.match(advice('弓', '+2全部投射物技能等級', 'ice-shot', '傳奇').space, /不套用/);
const boots = parse.parseItem('物品種類：鞋子\n稀有度：稀有\n--------\n增加35%移動速度\n+120最大生命');
assert.equal(advice('鞋子', '增加30%移動速度', 'ice-shot', '稀有', boots).action, '留著改造');
console.log('太刀三步判斷通過');
