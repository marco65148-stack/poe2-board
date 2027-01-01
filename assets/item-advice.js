// 太刀遊戲社「判斷」與「市集」整理，2027-01-01。
// 只讀逐行詞綴，不把進階描述或新增辨識結果回寫到比較分數。
(function (root) {
  'use strict';
  const alt = '需按 Alt 確認階級';
  const weapon = /^(bow|sword|twohand-sword|dagger|claw|staff|wand|sceptre|spear|quarterstaff|crossbow|mace|axe)$/;
  const spell = /Spell|^spell|^castSpeed|^moreSpell/;
  const attack = /^(attackSpeed|attackLevel|meleeLevel|bowDamage|accuracy|leech|manaLeech|extraArrow|flat.*)$/;
  const extraNames = {
    moreSpell: '更多法術傷害', extraElement: '額外元素傷害', extraFire: '額外火焰傷害',
    extraLight: '額外閃電傷害', fireSpellLevel: '火焰法術技能等級', manaLeech: '魔力偷取',
    castSpeed: '施法速度', physPct: '增加物理傷害', attributes: '全部能力值'
  };

  function readLine(text) {
    const clean = text.replace(/\s*[（(](?:implicit|enchant|rune|固定|附魔|符文)[）)]/ig, '')
      .replace(/(\d)\([\d.]+[-–][\d.]+\)/g, '$1').trim();
    const normalized = clean.replace(/^攻擊附加/, '附加').replace(/ to Attacks$/i, '')
      .replace('施法速度', '施放速度').replace(/護甲值$/, '護甲')
      .replace(/^全部近戰技能的等級\s*(\+?\d+)$/, '$1全部近戰技能等級')
      .replace(/^(\+?\d+)\s*(投射物|近戰|攻擊|法術|冰冷法術)技能等級$/, '$1全部$2技能等級');
    const mods = [];
    ItemParse.parseMod(normalized, {}, mods);
    if (mods.length > 1) return { id: 'attributes', value: mods[0].value };
    if (mods[0]?.known) return mods[0];
    let m = clean.match(/^(\d+)%\s*(?:more Spell Damage|更多法術傷害)$/i) ||
      clean.match(/^更多\s*(\d+)%\s*法術傷害$/);
    if (m) return { id: 'moreSpell', value: +m[1] };
    m = clean.match(/^(?:獲得等同於?傷害\s*)?(\d+)%\s*的?額外(元素|冰冷|火焰|閃電)傷害$/) ||
      clean.match(/^(?:Gain )?(\d+)% (?:of Damage as )?Extra (Elemental|Cold|Fire|Lightning) Damage$/i);
    if (m) return { id: /冰冷|cold/i.test(m[2]) ? 'extraCold' : /火焰|fire/i.test(m[2]) ? 'extraFire' :
      /閃電|lightning/i.test(m[2]) ? 'extraLight' : 'extraElement', value: +m[1] };
    m = clean.match(/^\+?(\d+)\s*(?:全部火焰法術技能等級|to Level of all Fire Spell Skills)$/i);
    if (m) return { id: 'fireSpellLevel', value: +m[1] };
  }

  function lines(item) {
    const rows = [];
    let pending = {}, missing = false;
    for (const mod of item.mods) {
      const raw = mod.text;
      // 舊評分將全部能力值拆成三項，算空位時只計第一項。
      if ((mod.id === 'dexterity' || mod.id === 'intelligence') && /全部能力值|all Attributes/i.test(raw)) continue;
      const tier = raw.match(/(?:Tier|階級)\s*[:：]\s*([1-9]\d*)/i);
      const side = /Prefix|前綴/i.test(raw) ? '前綴' : /Suffix|後綴/i.test(raw) ? '後綴' : '';
      const fixed = /implicit|固定|附魔|enchant|符文|\(rune\)/i.test(raw);
      const meta = { tier: tier ? +tier[1] : null, side, fixed };
      const text = raw.replace(/[（(]?\s*(?:Tier|階級)\s*[:：]\s*\d+\s*[）)]?/ig, '')
        .replace(/^[{【(（]?\s*(Prefix|Suffix|前綴|後綴)\s*[:：】)）]?\s*/i, '').trim();
      const row = readLine(text);
      if (!row && (tier || side || fixed) && (!text || /^[{【]/.test(raw) || /Modifier/i.test(raw))) {
        pending = meta;
        continue;
      }
      if (row) rows.push({ ...row, text: row.text || text, tier: meta.tier || pending.tier, side: side || pending.side,
        fixed: fixed || pending.fixed, toAttack: /攻擊附加|to Attacks/i.test(raw) });
      else missing = true;
      pending = {};
    }
    return { rows, missing: missing || !!Object.keys(pending).length };
  }

  function usefulness(id, build) {
    const caster = build === 'frostflame', bow = build === 'ice-shot';
    if (spell.test(id)) return caster ? '有用' : '沒用';
    if (caster && (attack.test(id) || id === 'physPct')) return '沒用';
    if (/^(bowDamage|extraArrow)$/.test(id)) return bow ? '有用' : '沒用';
    if (id === 'meleeLevel') return caster || bow ? '沒用' : '有用';
    if (/^(projLevel|projectile)$/.test(id)) return bow || build === 'decay' ? '有用' : '看情況';
    if (/^(cold|extraCold)$/.test(id)) return caster || bow ? '有用' : '看情況';
    if (/^(fire|extraFire|coldIgnite|trigger|cooldown)$/.test(id)) return caster ? '有用' : '看情況';
    if (id === 'chaos') return caster || bow ? '看情況' : '有用';
    if (attack.test(id) || /Res$|Pct$|^(life|spirit|moveSpeed|skillLevel|crit|critMulti|extraElement|energyShieldFlat|armourFlat|evasionFlat)$/.test(id)) return '有用';
    return '看情況';
  }

  function standards(slot, build) {
    const caster = build === 'frostflame', bow = build === 'ice-shot';
    const life = { body: 180, helmet: 120, belt: 120, boots: 100, gloves: 100, amulet: 100, ring: 80 };
    const rules = [];
    function add(ids, label, min, unit = '%') {
      rules.push({ ids: ids.split(' '), label, min, unit });
    }
    if (slot === 'boots') add('moveSpeed', '移動速度', 25);
    if (slot === 'belt') add('armourFlat', '護甲值', 226, '');
    if (slot === 'body' || slot === 'amulet') add('spirit', '精魂', slot === 'body' ? 51 : 38, '');
    if (life[slot]) add('life', '最大生命', life[slot], '');
    if (/^(body|helmet|boots|shield|focus)$/.test(slot) || slot === 'gloves' && !caster)
      add('esPct armourPct evasionPct', '護甲、閃避或能量護盾', slot === 'body' ? 80 : 68);
    if (caster) {
      const staff = slot === 'staff';
      if (staff || slot === 'wand') {
        add('moreSpell', '更多法術傷害', staff ? 67 : 42);
        add('extraElement extraCold extraFire extraLight', '額外元素傷害', staff ? 43 : 22);
      }
      if (staff || slot === 'wand' || slot === 'amulet') {
        add('spellLevel coldSpellLevel fireSpellLevel', '法術技能等級', staff ? 3 : 2, '+');
        add('castSpeed', '施法速度', staff ? 34 : slot === 'wand' ? 22 : 17);
      }
      if (slot === 'ring') add('cold fire', '增加冰冷或火焰傷害', 24);
    } else {
      const main = bow ? slot === 'bow' : build === 'decay' ? slot === 'dagger' : /^(twohand-)?sword$/.test(slot);
      if (main) {
        add('physPct', '增加物理傷害', 135);
        add('flatPhys', '附加物理傷害', 3, '階');
        add('attackSpeed', '攻擊速度', bow ? 11 : 20);
      }
      if (main || slot === 'amulet' || !bow && slot === 'gloves')
        add(bow ? 'projLevel' : 'meleeLevel', bow ? '投射物技能等級' : '近戰技能等級', slot === 'twohand-sword' ? 3 : 2, '+');
      if (slot === 'gloves' || slot === 'ring') add('flatPhys flatCold flatFire flatLight flatChaos', '攻擊附加傷害', 3, '階');
      if (slot === 'gloves') add('attackSpeed', '攻擊速度', 8);
    }
    add('fireRes coldRes lightRes', '單條元素抗性', 31);
    add('chaosRes', '混沌抗性', 16);
    return rules;
  }

  function inspect(item, build, cmp, allowed) {
    const { rows, missing } = lines(item);
    const slot = item.slot, isWeapon = weapon.test(slot);
    for (const r of rows) {
      r.use = usefulness(r.id, build);
      if (isWeapon && !r.toAttack && /^(physPct|flatPhys)$/.test(r.id)) r.where = '加在裝備本身';
      if (/Res$|Level$|^(life|strength|dexterity|intelligence|attributes)$/.test(r.id)) r.where = '加在角色身上';
    }
    const rules = standards(slot, build);
    for (const rule of rules) {
      const matches = rows.filter(r => rule.ids.includes(r.id));
      const ranked = rule.unit === '階';
      rule.hit = matches.find(r => ranked ? r.tier && r.tier <= 3 : r.value >= rule.min);
      rule.status = rule.hit ? '達標' : !matches.length ? '未看到' :
        ranked && matches.some(r => !r.tier) ? alt : '未達標';
      rule.target = rule.unit === '+' ? '+' + rule.min : rule.min + (ranked ? ' 階以上' : rule.unit);
    }
    const explicit = rows.filter(r => !r.fixed);
    const cap = item.rarity === '魔法' ? 2 : item.rarity === '稀有' ? 6 : 0;
    const n = explicit.length, pre = explicit.filter(r => r.side === '前綴').length;
    const post = explicit.filter(r => r.side === '後綴').length;
    const uncertain = missing || item.incomplete || n > cap || pre > cap / 2 || post > cap / 2;
    const open = cap && !uncertain && n < cap && !item.notes.length;
    let space = item.rarity === '傳奇' ? '傳奇裝備不套用空位規則。' : '不適用藍裝、黃裝的空位規則。';
    if (cap) {
      space = item.rarity + '裝備已辨識 ' + n + ' 條，最多 ' + cap + ' 條，前綴、後綴各最多 ' + cap / 2 + ' 條。';
      if (uncertain) space += '資料不足，無法確定空位。';
      else space += '共剩 ' + (cap - n) + ' 個空位。';
      space += !uncertain && n && pre + post === n ? '前綴剩 ' + (cap / 2 - pre) + ' 個，後綴剩 ' + (cap / 2 - post) + ' 個。' :
        '前綴、後綴各剩幾個需按 Alt 確認。';
      if (open && cap === 2 && explicit.some(r => r.use === '有用')) space += '藍裝還能改造，先別急著賣。';
    }
    const hit = rules.find(rule => rule.hit?.use === '有用');
    const key = explicit.find(r => r.use === '有用' && r.value > 0 &&
      (/Level$|^(trigger|coldIgnite|cooldown|chaos|cold|spellDamage)$/.test(r.id) ||
       rules.some(rule => rule.ids.includes(r.id) && !/Res$|^life$/.test(r.id))));
    const wrong = (isWeapon || /^(quiver|focus|shield)$/.test(slot)) && !allowed.includes(slot);
    const lower = cmp?.oldScore && cmp.neuScore.total < cmp.oldScore.total;
    let action, reason;
    const tooLittle = !hit && (item.incomplete || (item.sparse && !key));
    if (item.rarity === '傳奇' && item.noCharacterMods) {
      action = '資料不足'; reason = '角色資料裡沒有這件的詞綴。';
    } else if (!slot || !rows.length || item.notes.includes('未鑑定') || tooLittle) {
      action = '資料不足'; reason = '部位或詞綴資料不完整，請先核對遊戲內的裝備。';
    } else if (hit && !wrong && !lower && !(open && cap === 2 && !cmp?.oldScore)) {
      action = '自己用';
      reason = hit.label + ' ' + (hit.unit === '階' ? hit.hit.tier + ' 階' : hit.hit.value + (hit.unit === '%' ? '%' : '')) +
        '，達到 ' + hit.target + ' 的保留標準。';
    } else if (!wrong && open && (hit || key)) {
      action = '留著改造'; reason = (hit ? hit.label + '達標' : '有適合這套的重點詞綴') + '，還有空位能補強。';
    } else if (hit || key || rules.some(rule => rule.hit) || rows.some(r => r.use === '沒用' && r.value > 0)) {
      action = '上市集賣'; reason = wrong ? '裝備種類不合，其他流派可能用得上。' :
        lower && hit ? hit.label + '達標，但整體分數較低。' : '有其他玩家可能需要的詞綴，先查同類裝備的價格。';
    } else if (missing || item.rarity === '傳奇' || !cap || uncertain || rules.some(rule => rule.status === alt)) {
      action = '資料不足'; reason = '現有詞綴不足以判斷價值，先別賣。';
    } else {
      action = '直接賣商人'; reason = '沒有達標，也沒看到這套值得保留的重點詞綴。';
    }
    return { rows, rules, space, action, reason, missing };
  }

  const common = '<p class="tiny">物品等級只供參考，不能推算階級。1 階增加物理傷害需要物品等級 82。單條元素抗性在物品等級 61 最高 35%、80 最高 40%、82 最高 45%。</p>' +
      '<p class="tiny">到市集找裝備時，從上面挑最缺的詞綴。國際服市集篩選要輸入英文，保持「立即購買」，需求等級上限填目前等級。</p>' +
      '<p class="tiny">這裡是照原則判斷，只能看個大概；最準的是在遊戲裡複製裝備文字，用配裝模擬器算換上後的實際差異。</p>' +
      '<p class="tiny">依太刀遊戲社裝備判斷與市集教學整理・2027 年 1 月 1 日</p>';

  function render(item, build, cmp, pack, labels, title) {
    const data = pack.builds[build];
    const a = inspect(item, build, cmp, data.weapons.concat(data.offhand || []));
    const different = cmp && (cmp.verdict === 'close' || cmp.verdict === 'better' && a.action !== '自己用' ||
      cmp.verdict === 'worse' && a.action !== '直接賣商人');
    const intro = '<b class="tag">' + a.action + '</b>：' + a.reason;
    const mods = a.rows.map(r => {
      const name = (r.toAttack ? '攻擊' : '') + (extraNames[r.id] || labels[r.id].zh.replace(/%$/, ''));
      const value = /^flat/.test(r.id) ? r.text.match(/[\d.]+/g).join(' 至 ') :
        /^(trigger|coldIgnite)$/.test(r.id) ? '' : r.value + (r.text.includes('%') ? '%' : '');
      return '<li><b>' + r.use + '</b>　' + name + ' ' + value + (r.fixed ? '（固定）' : r.side || '') +
        (r.tier ? '・' + r.tier + ' 階' : '') + (r.where ? '・' + r.where : '') + '</li>';
    }).join('');
    const rules = a.rules.map(r => '<li><b>' + r.status + '</b>　' + r.label + ' ' + r.target + '</li>').join('');
    const body = '<b>一、詞綴有沒有用</b><ul class="cmp-reasons">' + (mods || '<li>資料不足，沒有辨識出詞綴。</li>') + '</ul>' +
      (a.missing ? '<p>有詞綴未辨識，只列讀得懂的部分。</p>' : '') +
      '<b>二、詞綴第幾階</b><p>' + (item.itemLevel ? '物品等級 ' + Number(item.itemLevel) + '。' : '') +
      (a.rows.length && a.rows.every(r => r.tier) ? '各條階級已列在上方。' : '未標階級的詞綴' + alt + '。') +
      '</p>' +
      '<b>三、還有沒有空位</b><p>' + a.space + '</p><b>這個部位的保留門檻</b><ul class="cmp-reasons">' + rules + '</ul>' +
      (build === 'decay' && item.slot === 'amulet' ? '<p>也可留意攻擊技能等級。</p>' : '');
    const fold = '<details class="fold cmp-advice"><summary><span>' + (title ? title + '<br>' + intro : '展開三步檢查與保留門檻') +
      '</span></summary><div class="fold-body">' + body + (title ? '' : common) + '</div></details>';
    return title ? fold : '<section class="panel cmp-item"><b class="cmp-label">照太刀的三步看這件</b><p>' + intro + '</p>' +
      (different ? '<p>上面比兩件的整體分數，這裡看單條詞綴是否適合這套、達標或還能補強，所以建議可能不同。</p>' : '') + fold + '</section>';
  }

  function equipped(ch, build, pack, labels) {
    if (!Array.isArray(ch?.items) || !ch.items.length) return '<p>到流派頁貼上角色代碼後，這裡會列出身上裝備。</p>';
    return ch.items.filter(Boolean).map(it => {
      const base = String(it.baseZh || '');
      const hand = /^Weapon ([12])( Swap)?$/.exec(it.slot);
      const type = hand ? base.match(/雙手劍|箭袋|匕首|長杖|法杖|權杖|十字弓|弓|劍|盾|法器|爪$/)?.[0] :
        String(it.slot).replace(/ \d+$/, '');
      const imp = Array.isArray(it.impZh) ? it.impZh : [];
      const mods = Array.isArray(it.modsZh) ? it.modsZh : [];
      const item = ItemParse.parseItem(['物品種類：' + (type || '未知'), '稀有度：' + it.rar, '--------',
        ...imp.map(s => s + '（固定）'), ...mods].join('\n'));
      item.itemLevel = it.ilvl;
      item.noCharacterMods = !mods.length && !it.mods?.length;
      item.sparse = mods.length < 2;
      item.incomplete = !mods.length || it.mods?.length > mods.length || !item.rarity;
      if (it.corrupt) item.notes.push('已汙染');
      const slot = hand ? (hand[2] ? '武器組二・' : '') + (hand[1] === '1' ? '主手' : '副手') :
        (ItemParse.SLOT_ZH[item.slot] || '部位不明') + (String(it.slot).match(/ \d+$/)?.[0] || '');
      const name = [it.zh, base].find(s => typeof s === 'string' && s && !/[a-z]/i.test(s));
      return render(item, build, null, pack, labels, slot + '・' + Guide.phrase(name || '名稱不明'));
    }).join('') + common;
  }
  root.ItemAdvice = { inspect, render, equipped };
})(typeof window !== 'undefined' ? window : global);
