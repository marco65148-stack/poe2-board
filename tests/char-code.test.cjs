/* 角色代碼的解碼和比對（assets/char-code.js）。全部用 make-code.cjs 做的假角色。 */
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('node:zlib');
const C = require('../assets/char-code.js'), M = require('./make-code.cjs');
const data = { names: M.names, tree: M.tree }, read = t => C.read(t, data), BUILDS = ['ice-shot', 'eviscerate', 'frostflame'];
const why = async t => { try { await read(t); } catch (e) { assert.equal(e.message, C.SAY[e.why], '錯誤要說得出怎麼辦'); return e.why; } return 'ok'; };
/* 和 char-panel.js 的 spec() 同一種整理法 */
function stage(build, i) {
  const S = M.stages(build), r = M.route(build, S[i].route), next = {};
  S.slice(i + 1).forEach(t => t.skills.forEach(k => { next[k.name] = (next[k.name] || []).concat(k.sup); }));
  return { ...S[i], points: r.points, big: r.big, next };
}
const lacks = r => Object.values(r.groups).flat().filter(x => !x.ok).map(x => x.text);

test('完全照攻略做的角色，每個流派每個階段都剛好 100%', async () => {
  for (const b of BUILDS) for (let i = 0; i < M.stages(b).length; i++) {
    const r = C.compare(await read(M.make(M.follow(b, i))), stage(b, i)), at = b + ' 階段 ' + (i + 1);
    assert.deepEqual(lacks(r), [], at); assert.equal(r.done, r.total, at); assert.ok(r.total > 8, at);
    assert.deepEqual(r.points, [stage(b, i).points.length, stage(b, i).points.length], at);
    assert.equal(r.first.length, 0, at); assert.ok(r.checks.every(c => c.ok !== false), at);
    r.skills.forEach(k => assert.ok(k.have && !k.miss.length, at + ' ' + k.name));
    const S = stage(b, i); S.gear.forEach((g, k) => { if (g.uniq && S.wear.some(n => g.name.includes(n))) assert.ok(r.gear[k].have || r.gear[k].half, at + ' ' + g.name); });
  }
});

test('毒爆的開荒示範也對得上', async () => {
  const d = require('../data/poison-demo.json'), ch = await read(M.make(M.poison()));
  const st = { skills: d.skills, points: d.points, big: d.big, more: [['from', 60, ['res', 75]], ['not', '凋零衰解', '中毒會歸零']] };
  const r = C.compare(ch, st); assert.deepEqual(lacks(r), []); assert.deepEqual(r.points, [d.points.length, d.points.length]);
  assert.match(lacks(C.compare({ ...ch, level: 60 }, st)).join(), /火焰抗性差 24%、冰冷抗性差 25%、閃電抗性差 34%/, '60 級之後才看抗性');
  assert.match(lacks(C.compare({ ...ch, big: [...ch.big, '凋零衰解'] }, st)).join(), /點了「凋零衰解」，中毒會歸零/);
});

test('少一樣就只報那一樣', async () => {
  const st = stage('frostflame', 5), base = () => M.follow('frostflame', 5), run = async o => C.compare(await read(M.make(o)), st);
  let o = base(), k = o.skills.find(s => s.act.includes('風暴施法')); const cut = k.sup.pop();
  assert.deepEqual(lacks(await run(o)), ['「風暴施法」缺 ' + cut]);
  o = base(); k = o.skills.find(s => s.sup.some(n => / II$/.test(n))); const two = k.sup.find(n => / II$/.test(n)); k.sup[k.sup.indexOf(two)] = two.replace(/ II$/, ' I');
  assert.deepEqual(lacks(await run(o)), [`「${k.act.at(-1)}」缺 ${two}（現在是 I）`]);
  o = base(); o.items = o.items.filter(it => it.uniq !== M.need('uniq', '萌芽希望'));
  let r = await run(o); assert.deepEqual(lacks(r), ['還沒戴「萌芽希望」']); assert.deepEqual(r.first.map(f => f.text), ['還沒戴「萌芽希望」']);
  o = base(); o.stats.cold = 61; o.stats.es = 9000; r = await run(o);
  assert.deepEqual(lacks(r).sort(), ['冰冷抗性差 14%', '能量護盾差 1,000'].sort()); assert.equal(r.first[0].text, '冰冷抗性差 14%', '抗性排最前面');
  o = base(); const big = st.big.at(-1); o.nodes = o.nodes.filter(n => n !== big[0]); r = await run(o);
  assert.deepEqual(lacks(r), ['大點還差 1 個：' + big[1]]); assert.equal(r.miss[0][0], big[0]);
});

test('先換上後面階段才要的輔助，不算缺', async () => {
  // 冰炎階段三的角色拿階段六的輔助來比
  for (let i = 0; i < 5; i++) {
    const late = M.follow('frostflame', 5), st = stage('frostflame', i), ch = await read(M.make(late));
    C.compare(ch, st).skills.filter(k => k.have).forEach(k => assert.deepEqual(k.miss.map(m => m.name), [], `階段 ${i + 1} ${k.name}`));
  }
});

test('判斷用到的名稱都是遊戲裡有的', () => {
  const big = new Set(M.tree.nodes.flatMap(n => [n.n, ...(n.opt || []).map(o => o.n)])), zh = k => new Set(Object.values(M.names[k]).map(v => v.split('|')[0]));
  const G = zh('gems'), U = zh('uniques'), B = zh('bases'), N = zh('nodes'); Object.values(M.names.gemIds).forEach(v => G.add(v.split('|')[0]));
  const look = (r, at) => {
    const [k, ...a] = r, all = (set, list) => list.forEach(n => assert.ok(set.has(n), at + '：找不到「' + n + '」'));
    if (['gem', 'any', 'sup', 'both', 'anysup'].includes(k)) all(G, a);
    else if (['count', 'quality', 'set'].includes(k)) all(G, [a[0]]);
    else if (k === 'uniq' || k === 'own') all(U, a); else if (k === 'mod') { all(U, [a[0]]); new RegExp(a[1]); } else if (k === 'base') all(B, a);
    else if (k === 'node') all(big, a); else if (k === 'not') all(big, [a[0]]); else if (k === 'anoint') all(N, a);
    else if (k === 'or') a[0].forEach(x => look(x, at)); else if (k === 'line') assert.ok(M.names.mods[a[0]], at + '：找不到詞綴 ' + a[0]);
    else if (k === 'asc') assert.equal(M.tree.ascendancies[a[0]].zh, a[1]);
    else assert.ok(typeof a[0] === 'number', at + '：看不懂的判斷 ' + k);
  };
  for (const b of BUILDS) M.stages(b).forEach((s, i) => {
    const at = b + ' 階段 ' + (i + 1);
    s.skills.forEach(k => [k.name, ...k.sup].forEach(n => assert.ok(G.has(n), at + '：找不到「' + n + '」')));
    (s.wear || []).forEach(n => assert.ok(U.has(n), at + '：找不到「' + n + '」'));
    assert.ok(Array.isArray(s.wear), at + ' 沒有 wear');
    s.checks.forEach(c => (c.auto || []).forEach(r => look(r, at + '「' + c.text + '」'))); (s.more || []).forEach(r => look(r, at));
  });
});

test('貼錯東西時，說得出是哪一種錯', async () => {
  const good = M.make(M.poison());
  assert.equal(await why(good), 'ok');
  assert.equal(await why(''), 'empty'); assert.equal(await why('   \n '), 'empty'); assert.equal(await why(null), 'empty');
  assert.equal(await why('https://poe.ninja/poe2/profile/abc/character/def'), 'link'); assert.equal(await why('pobb.in/AbCdEf'), 'link');
  for (const [url, raw] of [['https://pobb.in/AbC-d_9', 'https://pobb.in/pob/AbC-d_9'], ['看這個 https://poe2db.tw/tw/pob/4I0W4NXQBV 謝謝', 'https://poe2db.tw/pob/4I0W4NXQBV/raw'], ['https://poe2db.tw/pob/4I0W4NXQBV"><script>', 'https://poe2db.tw/pob/4I0W4NXQBV/raw']])
    await assert.rejects(read(url), e => e.why === 'share' && e.open === raw);
  assert.equal(await why('今天天氣很好'), 'bad'); assert.equal(await why('A'.repeat(500)), 'bad');
  assert.equal(await why(good.slice(0, good.length >> 1)), 'cut'); assert.equal(await why(good.slice(0, -40)), 'cut');
  assert.equal(await why(M.pack('<PathOfBuilding><Build level="90"/><Tree activeSpec="1"><Spec treeVersion="3_25" nodes="1"/></Tree></PathOfBuilding>' + ' '.repeat(600))), 'poe1');
  assert.equal(await why(M.pack('<html><body>' + 'hello '.repeat(200) + Math.random() + '</body></html>' + Array.from({ length: 200 }, (_, i) => i * 7919 % 9973).join(','))), 'bad');
  assert.equal(await why(M.pack('<PathOfBuilding2><Items>' + Array.from({ length: 200 }, (_, i) => i * 7919 % 9973).join(',') + '</Items></PathOfBuilding2>')), 'none');
  // 會膨脹到幾十 MB 的代碼要擋下來，不能把手機塞爆
  assert.equal(await why(zlib.deflateSync(Buffer.alloc(60e6, 32)).toString('base64')), 'bad');
});

test('代碼前後黏著別的字、被斷行、兩種 base64 都讀得到', async () => {
  const good = M.make(M.poison()), want = (await read(good)).key;
  for (const t of ['  ' + good + '\n', '我的角色：' + good, good.match(/.{1,76}/g).join('\n'), good.match(/.{1,64}/g).join(' '), good.replace(/-/g, '+').replace(/_/g, '/'), 'PoB2:' + good + ' 給你'])
    { const ch = await read(t); assert.equal(ch.level, 38); assert.equal(ch.cls.zh, '僧侶'); if (!/PoB2/.test(t) && !/[+/]/.test(t)) assert.equal(ch.key, want); }
});

test('武器組的點、任務獎勵、抗性扣減、沒附面板數字', async () => {
  const o = M.follow('ice-shot', 5), ch = await read(M.make(o));
  assert.equal(ch.set1.length, o.set1.length); assert.equal(ch.set2.length, o.set2.length); assert.equal(ch.quests, null, '一個任務點都沒有時不下結論');
  assert.equal(ch.penalty, -60); assert.equal((await read(M.make(M.poison()))).penalty, -20);
  const all = M.tree.campaign.filter(r => !r.points).map(r => r.id), some = await read(M.make(M.claim(M.poison(), all.slice(0, 2)))), full = await read(M.make(M.claim(M.poison(), all)));
  const q = C.quests(some, M.tree.campaign); assert.deepEqual(q.filter(x => x.done).map(x => x.id), all.slice(0, 2)); assert.ok(q.filter(x => x.done === false).length > 0);
  assert.equal(full.quests[0], all.length); assert.equal(full.quests[1], all.length); assert.deepEqual(full.quests[2], []); assert.equal(full.quests[3], M.tree.campaign.length);
  assert.equal(some.quests[0], 2); assert.equal(some.quests[1], 2 + some.quests[2].length); assert.ok(some.quests[2].length > 2 && some.quests[2].every(q => q[0] <= 3), '38 級只提第三章以前的');
  assert.equal(some.nodes.length, ch.nodes.length ? (await read(M.make(M.poison()))).nodes.length : 0, '任務點不能算進天賦點數');
  const bare = await read(M.make({ ...M.poison(), stats: {} })); assert.equal(bare.stats, null);
  assert.ok(C.compare(bare, { ...stage('frostflame', 5) }).groups.num.every(r => !/抗性|能量護盾/.test(r.text)), '沒有面板數字就不要說抗性不夠');
});

test('裝備：範圍、版本、汙染、減少和更少的詞綴', async () => {
  const o = M.poison(); o.items = [
    { slot: 'Weapon 1', base: 'Adherent Bow', mods: ['{range:0.5}+(10-20) to Dexterity', '{variant:2}+99 to Strength', '10% reduced Attack Speed', 'Corrupted'] },
    { slot: 'Weapon 1 Swap', base: 'Glass Shank' }, { slot: 'Belt', uniq: 'Byrnabas', base: 'Wide Belt', mods: ['{tags:cold}{range:1}+(20-30)% to Cold Resistance'] }];
  const ch = await read(M.make(o)), [bow, , belt] = ch.items;
  assert.equal(belt.zh, '布萊納巴斯'); assert.equal(belt.cold, true); assert.deepEqual(belt.modsZh, ['+30%冰冷抗性']);
  assert.ok(bow.modsZh.some(l => /15/.test(l) && /敏捷/.test(l)), bow.modsZh.join('；')); assert.ok(bow.modsZh.some(l => /減少10%/.test(l)), bow.modsZh.join('；')); assert.equal(bow.corrupt, true);
  const snap = C.snapshot(ch); assert.deepEqual(snap.equipped.map(e => e.slotZh), ['武器組一・主手', '武器組二・主手', undefined]);
  assert.ok(snap.equipped[0].explicits.includes('已汙染'));
});

test('台服轉出來的代碼名稱是中文，也比得出來', async () => {
  const zh = (s, map) => s.replace(/nameSpec="([^"]+)"/g, (_, en) => 'nameSpec="' + (M.names.gems[en] || en).split('|')[0] + '"').replace(/Rarity: UNIQUE\n([^\n]+)/g, (_, en) => 'Rarity: UNIQUE\n' + (M.names.uniques[en.replace(/&apos;/g, "'")] || en));
  const st = stage('eviscerate', 3), ch = await read(M.pack(zh(M.xml(M.follow('eviscerate', 3))))), r = C.compare(ch, st);
  assert.deepEqual(lacks(r), []); assert.ok(r.skills.every(k => k.have && !k.miss.length));
});

test('同步給毒爆頁的資料：主技能是匯出碼指定的那一組，傷害也掛在它身上', async () => {
  const o = M.poison(); o.main = 3; const ch = await read(M.make(o)), s = C.snapshot(ch), main = s.skillGroups.filter(g => g.isMain);
  assert.equal(main.length, 1); assert.equal(main[0].label, o.skills[2].act[0]); assert.equal(s.skillGroups[0], main[0]); assert.equal(s.mainSkill.zh, main[0].label); assert.equal(main[0].dps, 1286);
  assert.ok(s.skillGroups.filter(g => !g.isMain).every(g => g.dps === null)); assert.equal(s.characterId, 'pasted-code'); assert.equal(s.v, 2);
  assert.deepEqual(s.coreStats.resMissing, { fire: 24, cold: 25, lightning: 34 });
});
