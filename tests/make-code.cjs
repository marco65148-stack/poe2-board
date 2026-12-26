/* 測試用：做出假的 Path of Building 2 匯出碼。repo 裡不放任何真人的角色代碼。
 *   const M = require('./make-code.cjs');
 *   M.make({ level, asc, stats, nodes, items, skills }) → 代碼
 *   M.follow('eviscerate', 2) → 完全照剔骨第三階段做出來的角色（每一條都剛好達標）
 *   node tests/make-code.cjs → 印出 tests/char-smoke.py 要用的全部代碼（JSON）
 */
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const ROOT = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const names = read('data/names-1_0.json'), tree = read('data/tree-1_0.min.json'), routes = read('data/routes.json');

/* 繁中 → 英文 */
const flip = (o, zh) => { const m = new Map(); for (const [en, v] of Object.entries(o)) { const k = zh(v, en); if (k && !m.has(k)) m.set(k, en); } return m; };
const isSup = v => v.split('|')[3].includes('s');
const EN = {
  skill: flip(names.gems, v => !isSup(v) && v.split('|')[0]), sup: flip(names.gems, v => isSup(v) && v.split('|')[0]),
  uniq: flip(names.uniques, v => v), base: flip(names.bases, v => v), node: flip(names.nodes, v => v)
};
const need = (kind, zh) => { const en = EN[kind].get(zh) || kind === 'sup' && EN.skill.get(zh); // 元素解放：技能和輔助同名，靠 skillId 分
  if (!en) throw new Error('名稱表沒有：' + kind + ' ' + zh); return en; };

/* ---------- 組 XML ---------- */
const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STAT = { life: 'Life', es: 'EnergyShield', mana: 'Mana', spirit: 'Spirit', free: 'SpiritUnreserved', str: 'Str', dex: 'Dex', int: 'Int', fire: 'FireResist', cold: 'ColdResist', lightning: 'LightningResist', chaos: 'ChaosResist', evade: 'EvadeChance', frenzy: 'FrenzyChargesMax', lifeLeft: 'LifeUnreservedPercent', ehp: 'TotalEHP', dps: 'TotalDPS' };
function xml(o) {
  const items = o.items || [], tag = (n, a, body) => `<${n}${Object.entries(a).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${x(v)}"`).join('')}${body === undefined ? '/>' : `>${body}</${n}>`}`;
  const cls = tree.classes.find(c => c.en === (o.cls || 'Monk'));
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + tag(o.root || 'PathOfBuilding2', {}, [
    tag('Build', { level: o.level, className: cls.en, ascendClassName: o.asc ? 'x' : 'None', mainSocketGroup: o.main || 1 }, Object.entries(o.stats || {}).map(([k, v]) => tag('PlayerStat', { stat: STAT[k], value: v })).join('\n')),
    tag('Skills', { activeSkillSet: 1 }, tag('SkillSet', { id: 1 }, (o.skills || []).map(s => tag('Skill', { enabled: 'true', set1: s.set === 2 ? 'false' : 'true', set2: s.set === 1 ? 'false' : 'true', source: s.source },
      s.act.map(n => tag('Gem', { nameSpec: need('skill', n), level: s.lv || 10, quality: s.q || 0, enabled: 'true' })).join('') + (s.sup || []).map(n => tag('Gem', { nameSpec: need('sup', n), level: 1, quality: 0, enabled: 'true', skillId: 'SupportX' })).join(''))).join('\n'))),
    tag('Tree', { activeSpec: 1 }, tag('Spec', { treeVersion: '0_5', classInternalId: cls.id, ascendancyInternalId: o.asc, nodes: [...(o.nodes || []), ...(o.set1 || []), ...(o.set2 || [])].join(',') }, [
      o.set1 ? tag('WeaponSet1', { nodes: o.set1.join(',') }) : '', o.set2 ? tag('WeaponSet2', { nodes: o.set2.join(',') }) : '',
      tag('Sockets', {}, items.map((it, i) => /^Jewel/.test(it.slot) ? tag('Socket', { nodeId: o.nodes[0], itemId: i + 1 }) : '').join('')),
      tag('Overrides', {}, (o.pick || []).map(([n, e]) => tag('VariantOverride', { nodeId: n, effectId: e })).join(''))].join(''))),
    tag('Items', { activeItemSet: 1 }, items.map((it, i) => tag('Item', { id: i + 1 }, '\n' + x([`Rarity: ${it.uniq ? 'UNIQUE' : it.magic ? 'MAGIC' : 'RARE'}`, ...(it.magic ? [it.base] : [it.uniq || 'Doom Song', it.base || 'Gold Ring']), 'Item Level: 80', 'Implicits: 0', ...(it.mods || [])].join('\n')) + '\n')).join('')
      + tag('ItemSet', { id: 1, weaponSet: o.active || 1 }, items.map((it, i) => /^Jewel/.test(it.slot) ? '' : tag('Slot', { name: it.slot, itemId: i + 1 })).join(''))),
    o.penalty === undefined ? '' : tag('Config', { activeConfigSet: 1 }, tag('ConfigSet', { id: 1 }, tag('Input', { name: 'resistancePenalty', number: o.penalty })))
  ].join('\n'));
}
const pack = s => zlib.deflateSync(Buffer.from(s, 'utf8')).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
const make = o => pack(xml(o));

/* ---------- 完全照攻略做的角色 ---------- */
const DATA = { 'ice-shot': 'ice-shot/assets/build_data.json', eviscerate: 'builds/eviscerate/assets/build_data.json', frostflame: 'builds/frostflame/assets/build_data.json' };
/* 各頁的階段整理成 CharPanel 收的格式（和每頁 app.js 的 character() 一樣） */
function stages(build) {
  const D = read(DATA[build]);
  return build === 'ice-shot'
    ? D.stages.map((s, i) => ({ short: s.shortTitle, skills: s.skills.map(k => ({ name: k.name, sup: k.supports })), gear: s.gearFocus.map(g => ({ slot: g.slot, name: g.target, uniq: g.isUnique })), wear: s.wear, checks: s.checklist, route: i + 1 }))
    : D.stages.map((s, i) => ({ short: s.short, skills: s.skills, gear: s.gear, wear: s.wear, more: s.more, checks: s.checks.map((text, k) => ({ text, auto: s.auto[k] })), route: i }));
}
function route(build, i) {
  const all = routes.builds[build], me = all[i], pts = [...me.g, ...me.a, ...me.b], seen = new Set(), big = [];
  for (const n of [...all.slice(0, i + 1).flatMap(r => [...r.g, ...r.a, ...r.b]), ...me.ascNodes]) if (!seen.has(n) && routes.names[n] && (pts.includes(n) || me.ascNodes.includes(n))) { seen.add(n); big.push([n, routes.names[n]]); }
  return { points: pts, big, me };
}
const FREE = ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2', 'Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Charm 1', 'Charm 2', 'Charm 3'];
const WHERE = [[/珠寶/, ['Jewel 1', 'Jewel 2', 'Jewel 3']], [/武器組二/, ['Weapon 1 Swap']], [/副手|箭袋/, ['Weapon 2']], [/弓|主手|武器/, ['Weapon 1', 'Weapon 2']], [/頭盔/, ['Helmet']], [/胸甲/, ['Body Armour']], [/手套/, ['Gloves']], [/鞋/, ['Boots']], [/腰帶/, ['Belt']], [/項鍊/, ['Amulet']], [/戒指/, ['Ring 1', 'Ring 2']], [/護符/, ['Charm 1', 'Charm 2', 'Charm 3']]];
const MOD = { '額外.*傷害': 'Gain 12% of Damage as Extra Cold Damage' };
function follow(build, i, level) {
  const s = stages(build)[i], { me } = route(build, s.route);
  const o = { level: level || 90, asc: me.asc || undefined, stats: { life: 1500, es: 800, mana: 300, spirit: 60, str: 30, dex: 30, int: 30, fire: 40, cold: 40, lightning: 40, chaos: 0, evade: 20, frenzy: 3, lifeLeft: 100, ehp: 9000, dps: 12345 },
    nodes: [...me.g, ...me.ascNodes], set1: me.a, set2: me.b, pick: [], items: [], skills: s.skills.map(k => ({ act: [k.name], sup: [...k.sup] })) };
  const group = n => { let g = o.skills.find(k => k.act.includes(n)); if (!g) o.skills.push(g = { act: [n], sup: [] }); return g; };
  const open = list => list.find(f => !o.items.some(y => y.slot === f));
  const put = it => {
    const w = it.uniq && stages(build).flatMap(t => t.gear).filter(y => y.uniq && y.name.includes(names.uniques[it.uniq])).map(y => WHERE.find(v => v[0].test(y.slot))).find(Boolean);
    it.slot = it.slot && open([it.slot]) || w && open(w[1]) || open(it.magic ? ['Charm 1', 'Charm 2', 'Charm 3'] : FREE); o.items.push(it); return it;
  };
  const worn = n => o.items.find(it => it.uniq === need('uniq', n));
  const obey = r => {
    const [k, ...a] = r;
    if (k === 'res') for (const e of ['fire', 'cold', 'lightning']) o.stats[e] = Math.max(o.stats[e], a[0]);
    else if (k === 'lowlife') o.stats.lifeLeft = a[0];
    else if (k === 'cdr') put({ slot: 'Boots', base: 'Gold Ring', mods: [`${a[0]}% increased Cooldown Recovery Rate`] });
    else if (k === 'uniq') a.forEach(n => worn(n) || put({ uniq: need('uniq', n) }));
    else if (k === 'base') a.forEach(n => put({ magic: true, base: need('base', n) }));
    else if (k === 'gem') a.forEach(group);
    else if (k === 'any') group(a[0]);
    else if (k === 'sup') { const g = group(a[0]); a.slice(1).forEach(n => g.sup.includes(n) || g.sup.push(n)); }
    else if (k === 'count') { const g = group(a[0]); while (g.sup.length < a[1]) g.sup.push('精準 I'); }
    else if (k === 'anysup') { if (!o.skills.some(g => g.sup.includes(a[0]))) o.skills[0].sup.push(a[0]); }
    else if (k === 'both') { const g = group(a[1]); if (!g.act.includes(a[0])) g.act.unshift(a[0]); }
    else if (k === 'quality') group(a[0]).q = a[1];
    else if (k === 'set') group(a[0]).set = a[1];
    else if (k === 'anoint') put({ slot: 'Amulet', base: 'Gold Ring', mods: ['Allocates ' + need('node', a[0])] });
    else if (k === 'line') put({ base: 'Gold Ring', mods: [a[0]] });
    else if (k === 'mod') (worn(a[0]) || put({ uniq: need('uniq', a[0]) })).mods = [MOD[a[1]]];
    else if (k === 'cold') { const worn = () => o.items.filter(it => !/^Jewel/.test(it.slot)); while (worn().length < a[0]) put({ base: 'Gold Ring' }); worn().slice(0, a[0]).forEach(it => { it.mods = [...(it.mods || []), '+30% to Cold Resistance']; }); }
    else if (k === 'asc') o.asc = a[0];
    else if (k === 'node') a.forEach(n => {
      const big = tree.nodes.find(t => t.n === n && [2, 3, 7].includes(t.t)), from = tree.nodes.find(t => (t.opt || []).some(p => p.n === n));
      if (big) { if (!o.nodes.concat(o.set1, o.set2).includes(big.i)) o.nodes.push(big.i); } else if (from) { if (!o.nodes.includes(from.i)) o.nodes.push(from.i); o.pick.push([from.i, from.opt.find(p => p.n === n).i]); } else throw new Error('星盤沒有這個點：' + n);
    });
    else if (k === 'or') obey(a[0][0]);
    else if (k in o.stats) o.stats[k] = Math.max(o.stats[k], a[0]);
    else if (k !== 'own' && k !== 'not') throw new Error('make-code.cjs 還不會做這種判斷：' + k);
  };
  (s.wear || []).forEach(n => worn(n) || put({ uniq: need('uniq', n) }));
  s.checks.flatMap(c => c.auto || []).concat(s.more || []).forEach(obey);
  return o;
}

/* 毒爆頁的示範角色（38 級）：同一套設定做成代碼 */
function poison(level = 38) {
  const d = read('data/poison-demo.json');
  return { level, asc: 'Monk3', stats: { life: 612, es: 0, mana: 240, spirit: 60, free: 0, str: 21, dex: 74, int: 33, fire: 51, cold: 50, lightning: 41, chaos: 8, evade: 40, ehp: 2100, dps: 1286 }, penalty: -20,
    nodes: [...new Set([...d.points, ...d.big.map(b => b[0])])], skills: d.skills.map(k => ({ act: [k.name], sup: k.sup })), items: [{ slot: 'Weapon 1', base: need('base', '教徒之弓'), mods: ['+12 to Dexterity'] }, { slot: 'Gloves', base: need('base', '盤繞裹手'), mods: ['+18% to Fire Resistance'] }] };
}
/* 指定領過哪些任務獎勵：給獎勵清單的 id，有選項的拿第一個 */
function claim(o, ids) { for (const r of tree.campaign) if (ids.includes(r.id)) o.nodes = [...o.nodes, ...(r.opt ? r.opt[0].nodes.slice(0, 1) : r.nodes || [])]; return o; }

module.exports = { make, pack, xml, follow, poison, claim, stages, route, names, tree, routes, need, EN };
if (require.main === module) {
  const out = { follow: {} };
  for (const b of Object.keys(DATA)) out.follow[b] = stages(b).map((s, i) => make(follow(b, i)));
  out.poison = make(poison());
  out.poison2 = make(claim({ ...poison(45), stats: { ...poison().stats, fire: 75, cold: 75, lightning: 75 } }, tree.campaign.filter(r => !r.points).slice(-3).map(r => r.id))); // 最後三個獎勵，示範角色沒勾過
  out.newbie = make({ level: 12, stats: { life: 210, es: 20, mana: 90, spirit: 0, str: 12, dex: 24, int: 18, fire: 5, cold: 0, lightning: -3, chaos: 0 }, penalty: 0, nodes: [], skills: [{ act: ['毒爆箭矢'] }], items: [] });
  out.witch = make({ level: 55, cls: 'Witch', nodes: [], skills: [{ act: ['絕望'] }], items: [] });
  out.poe1 = pack('<?xml version="1.0"?><PathOfBuilding><Build level="90" className="Witch"/><Tree activeSpec="1"><Spec treeVersion="3_25" nodes="1,2,3"/></Tree></PathOfBuilding>' + ' '.repeat(400));
  console.log(JSON.stringify(out));
}
