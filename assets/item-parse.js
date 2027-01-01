/* 讀遊戲 Ctrl+C 的物品文字。只認得出來的欄位，認不得的整行標「未辨識」，不猜。
   瀏覽器與 node 都能跑。 */
(function (root) {
  'use strict';

  var CLASS_SLOT = {
    bow: 'bow', bows: 'bow', quiver: 'quiver', quivers: 'quiver',
    'two hand sword': 'twohand-sword', 'two hand swords': 'twohand-sword',
    sword: 'sword', swords: 'sword', 'one hand sword': 'sword', 'one hand swords': 'sword',
    dagger: 'dagger', daggers: 'dagger', claw: 'claw', claws: 'claw',
    staff: 'staff', staves: 'staff', warstaff: 'staff', warstaves: 'staff',
    wand: 'wand', wands: 'wand', sceptre: 'sceptre', sceptres: 'sceptre',
    shield: 'shield', shields: 'shield', buckler: 'shield', bucklers: 'shield',
    focus: 'focus', foci: 'focus',
    helmet: 'helmet', helmets: 'helmet',
    'body armour': 'body', 'body armours': 'body',
    gloves: 'gloves', glove: 'gloves',
    boots: 'boots', boot: 'boots',
    belt: 'belt', belts: 'belt',
    ring: 'ring', rings: 'ring',
    amulet: 'amulet', amulets: 'amulet',
    jewel: 'jewel', jewels: 'jewel',
    charm: 'charm', charms: 'charm',
    flask: 'flask', flasks: 'flask', 'life flask': 'flask', 'life flasks': 'flask', 'mana flask': 'flask', 'mana flasks': 'flask',
    spear: 'spear', spears: 'spear',
    'quarterstaff': 'quarterstaff', quarterstaves: 'quarterstaff',
    crossbow: 'crossbow', crossbows: 'crossbow',
    mace: 'mace', maces: 'mace', 'two hand mace': 'mace', 'two hand maces': 'mace',
    axe: 'axe', axes: 'axe', 'two hand axe': 'axe', 'two hand axes': 'axe',
    弓: 'bow', 箭袋: 'quiver', 雙手劍: 'twohand-sword', 單手劍: 'sword', 劍: 'sword',
    匕首: 'dagger', 爪: 'claw', 長杖: 'staff', 細杖: 'quarterstaff', 法杖: 'wand', 權杖: 'sceptre',
    盾: 'shield', 輕盾: 'shield', 法器: 'focus',
    頭部: 'helmet', 頭盔: 'helmet', 胸甲: 'body', 手套: 'gloves', 鞋子: 'boots',
    腰帶: 'belt', 戒指: 'ring', 項鍊: 'amulet', 護身符: 'amulet',
    珠寶: 'jewel', 護符: 'charm', 藥劑: 'flask', 生命藥劑: 'flask', 魔力藥劑: 'flask',
    長矛: 'spear', 十字弓: 'crossbow', 錘: 'mace', 斧: 'axe'
  };

  var RARITY = {
    normal: '普通', magic: '魔法', rare: '稀有', unique: '傳奇',
    普通: '普通', 魔法: '魔法', 稀有: '稀有', 傳奇: '傳奇', 传说: '傳奇', 稀有物品: '稀有'
  };

  var SLOT_ZH = {
    bow: '弓', quiver: '箭袋', 'twohand-sword': '雙手劍', sword: '劍', dagger: '匕首', claw: '爪',
    staff: '長杖', wand: '法杖', sceptre: '權杖', shield: '盾', focus: '法器',
    helmet: '頭盔', body: '胸甲', gloves: '手套', boots: '鞋子', belt: '腰帶',
    ring: '戒指', amulet: '項鍊', jewel: '珠寶', charm: '護符', flask: '藥劑',
    spear: '長矛', quarterstaff: '細杖', crossbow: '十字弓', mace: '錘', axe: '斧'
  };

  function trim(s) { return String(s == null ? '' : s).replace(/\u00a0/g, ' ').trim(); }
  function num(s) { var n = parseFloat(String(s).replace(/,/g, '')); return isFinite(n) ? n : null; }
  function avgRange(a, b) { return (a + b) / 2; }

  function classKey(raw) {
    var s = trim(raw).toLowerCase().replace(/[_-]+/g, ' ');
    if (CLASS_SLOT[s]) return s;
    var zh = trim(raw);
    if (CLASS_SLOT[zh]) return zh;
    return s;
  }

  function slotOf(itemClass) {
    var k = classKey(itemClass);
    return CLASS_SLOT[k] || CLASS_SLOT[trim(itemClass)] || null;
  }

  function rarityOf(raw) {
    var s = trim(raw);
    return RARITY[s.toLowerCase()] || RARITY[s] || null;
  }

  var PROP = [
    [/^(Quality|品質)\s*[:：]\s*\+?(-?[\d.]+)\s*%/i, 'quality'],
    [/^(Physical Damage|物理傷害)\s*[:：]\s*([\d.]+)\s*[-–]\s*([\d.]+)/i, 'phys'],
    [/^(Cold Damage|冰冷傷害)\s*[:：]\s*([\d.]+)\s*[-–]\s*([\d.]+)/i, 'coldFlat'],
    [/^(Fire Damage|火焰傷害)\s*[:：]\s*([\d.]+)\s*[-–]\s*([\d.]+)/i, 'fireFlat'],
    [/^(Lightning Damage|閃電傷害)\s*[:：]\s*([\d.]+)\s*[-–]\s*([\d.]+)/i, 'lightFlat'],
    [/^(Chaos Damage|混沌傷害)\s*[:：]\s*([\d.]+)\s*[-–]\s*([\d.]+)/i, 'chaosFlat'],
    [/^(Critical Hit Chance|Critical Strike Chance|暴擊率|致命一擊率)\s*[:：]\s*([\d.]+)\s*%/i, 'critChance'],
    [/^(Attacks per Second|每秒攻擊次數)\s*[:：]\s*([\d.]+)/i, 'aps'],
    [/^(Reload Time|裝填時間)\s*[:：]\s*([\d.]+)/i, 'reload'],
    [/^(Armour|護甲值?|護甲)\s*[:：]\s*([\d.]+)/i, 'armour'],
    [/^(Evasion Rating|閃避值)\s*[:：]\s*([\d.]+)/i, 'evasion'],
    [/^(Energy Shield|能量護盾)\s*[:：]\s*([\d.]+)/i, 'energyShield'],
    [/^(Runic Ward|符文保護)\s*[:：]\s*([\d.]+)/i, 'ward'],
    [/^(Chance to Block|格擋率)\s*[:：]\s*([\d.]+)\s*%/i, 'block'],
    [/^(Spirit|精魂)\s*[:：]\s*([\d.]+)/i, 'spiritProp']
  ];

  var SKIP = /^(Requirements?:|需求\s*[:：]?|Requires?:|Item Level|物品等級|Sockets?:|插槽|Rune|符文|--------|Unidentified|未鑑定|Corrupted|已汙染|Mirrored|已鏡像|Fractured Item|已分裂|Twice Corrupted|Sanctified|已聖化|Note:|備註)/i;

  function stripTags(line) {
    return trim(line)
      .replace(/\s*\((implicit|enchant|rune|crafted|fractured|desecrated|mutated|scourge|crucible|veiled)\)\s*$/i, '')
      .replace(/\s*（(固定|附魔|符文|工藝|分裂|褻瀆)）\s*$/g, '');
  }

  function addStat(stats, id, value, group) {
    if (value == null || !isFinite(value)) return;
    stats[id] = (stats[id] || 0) + value;
    if (group) stats._g = stats._g || {};
  }

  function parseMod(line, stats, mods) {
    var raw = trim(line), text = stripTags(raw), m, hit = true;
    if (!text) return;

    function take(id, value) { addStat(stats, id, value); mods.push({ text: raw, id: id, value: value, known: true }); }

    if ((m = text.match(/^\+?(-?[\d.]+)\s*to maximum Life$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*最大生命$/)) || (m = text.match(/^最大生命\s*\+?(-?[\d.]+)$/))) return take('life', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to maximum Mana$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*最大魔力$/))) return take('mana', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to maximum Energy Shield$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*最大能量護盾$/))) return take('energyShieldFlat', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*%?\s*to Fire Resistance$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*%\s*火焰抗性$/)) || (m = text.match(/^火焰抗性\s*\+?(-?[\d.]+)\s*%$/))) return take('fireRes', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*%?\s*to Cold Resistance$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*%\s*冰冷抗性$/)) || (m = text.match(/^冰冷抗性\s*\+?(-?[\d.]+)\s*%$/))) return take('coldRes', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*%?\s*to Lightning Resistance$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*%\s*閃電抗性$/)) || (m = text.match(/^閃電抗性\s*\+?(-?[\d.]+)\s*%$/))) return take('lightRes', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*%?\s*to Chaos Resistance$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*%\s*混沌抗性$/)) || (m = text.match(/^混沌抗性\s*\+?(-?[\d.]+)\s*%$/))) return take('chaosRes', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*%?\s*to all Elemental Resistances$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*%\s*全部元素抗性$/)) || (m = text.match(/^全部元素抗性\s*\+?(-?[\d.]+)\s*%$/))) return take('allRes', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Strength$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*力量$/)) || (m = text.match(/^力量\s*\+?(-?[\d.]+)$/))) return take('strength', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Dexterity$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*敏捷$/)) || (m = text.match(/^敏捷\s*\+?(-?[\d.]+)$/))) return take('dexterity', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Intelligence$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*智慧$/)) || (m = text.match(/^智慧\s*\+?(-?[\d.]+)$/))) return take('intelligence', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to all Attributes$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部能力值$/))) { take('strength', num(m[1])); take('dexterity', num(m[1])); return take('intelligence', num(m[1])); }
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Spirit$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*精魂$/)) || (m = text.match(/^精魂\s*\+?(-?[\d.]+)$/))) return take('spirit', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Attack Speed$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*攻擊速度$/)) || (m = text.match(/^攻擊速度增加\s*(-?[\d.]+)\s*%$/))) return take('attackSpeed', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Cast Speed$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*施放速度$/))) return take('castSpeed', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Movement Speed$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*移動速度$/))) return take('moveSpeed', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Cooldown Recovery(?: Rate)?$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*冷卻恢復$/)) || (m = text.match(/^冷卻恢復(?:速度)?增加\s*(-?[\d.]+)\s*%$/))) return take('cooldown', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Critical Hit Chance$/i)) || (m = text.match(/^(-?[\d.]+)\s*% increased Critical Strike Chance$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*暴擊率$/))) return take('crit', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*% to Critical Damage Bonus$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*%\s*暴擊傷害加成$/))) return take('critMulti', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Cold Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*冰冷傷害$/))) return take('cold', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Fire Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*火焰傷害$/))) return take('fire', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Lightning Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*閃電傷害$/))) return take('lightning', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Chaos Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*混沌傷害$/))) return take('chaos', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Physical Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*物理傷害$/))) return take('physPct', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Spell Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*法術傷害$/))) return take('spellDamage', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Projectile Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*投射物傷害$/))) return take('projectile', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Bow Damage$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*弓的傷害$/)) || (m = text.match(/^弓技能傷害增加\s*(-?[\d.]+)\s*%$/))) return take('bowDamage', num(m[1]));
    if ((m = text.match(/^Adds (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) Physical Damage$/i)) || (m = text.match(/^附加\s*(\d+(?:\.\d+)?)\s*至\s*(\d+(?:\.\d+)?)\s*物理傷害$/))) return take('flatPhys', avgRange(num(m[1]), num(m[2])));
    if ((m = text.match(/^Adds (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) Cold Damage$/i)) || (m = text.match(/^附加\s*(\d+(?:\.\d+)?)\s*至\s*(\d+(?:\.\d+)?)\s*冰冷傷害$/))) return take('flatCold', avgRange(num(m[1]), num(m[2])));
    if ((m = text.match(/^Adds (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) Fire Damage$/i)) || (m = text.match(/^附加\s*(\d+(?:\.\d+)?)\s*至\s*(\d+(?:\.\d+)?)\s*火焰傷害$/))) return take('flatFire', avgRange(num(m[1]), num(m[2])));
    if ((m = text.match(/^Adds (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) Lightning Damage$/i)) || (m = text.match(/^附加\s*(\d+(?:\.\d+)?)\s*至\s*(\d+(?:\.\d+)?)\s*閃電傷害$/))) return take('flatLight', avgRange(num(m[1]), num(m[2])));
    if ((m = text.match(/^Adds (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) Chaos Damage$/i)) || (m = text.match(/^附加\s*(\d+(?:\.\d+)?)\s*至\s*(\d+(?:\.\d+)?)\s*混沌傷害$/))) return take('flatChaos', avgRange(num(m[1]), num(m[2])));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Level of all Projectile Skills$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部投射物技能等級$/))) return take('projLevel', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Level of all Skills$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部技能等級$/))) return take('skillLevel', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Level of all Spell Skills$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部法術技能等級$/))) return take('spellLevel', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Level of all Cold Spell Skills$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部冰冷法術技能等級$/))) return take('coldSpellLevel', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Level of all Melee Skills$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部近戰技能等級$/))) return take('meleeLevel', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Level of all Attack Skills$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*全部攻擊技能等級$/))) return take('attackLevel', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Accuracy Rating$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*命中值?$/))) return take('accuracy', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Rarity of Items found$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*找到的物品稀有度$/))) return take('rarity', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Energy Shield$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*能量護盾$/))) return take('esPct', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Evasion Rating$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*閃避值?$/))) return take('evasionPct', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Armour$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*護甲值?$/))) return take('armourFlat', num(m[1]));
    if ((m = text.match(/^\+?(-?[\d.]+)\s*to Evasion Rating$/i)) || (m = text.match(/^\+?(-?[\d.]+)\s*閃避值$/))) return take('evasionFlat', num(m[1]));
    if ((m = text.match(/^(-?[\d.]+)\s*% increased Armour$/i)) || (m = text.match(/^增加\s*(-?[\d.]+)\s*%\s*護甲$/))) return take('armourPct', num(m[1]));
    if ((m = text.match(/^Leech(?:es)? ([\d.]+)% of Physical Attack Damage as Life$/i)) || (m = text.match(/^偷取物理攻擊傷害\s*([\d.]+)\s*%\s*的生命$/))) return take('leech', num(m[1]));
    if ((m = text.match(/^Leech(?:es)? ([\d.]+)% of Physical Attack Damage as Mana$/i))) return take('manaLeech', num(m[1]));
    if (/extra (?:arrow|projectile)|額外(?:一)?(?:支)?箭|額外投射/i.test(text) && (m = text.match(/(-?[\d.]+)\s*%/))) return take('extraArrow', num(m[1]));
    if (/Trigger Elemental Discharge when you Consume Ignite|消耗點燃時[，,]?\s*觸發元素解放/i.test(text)) return take('trigger', 1);
    if (/Hits with Cold Damage can Ignite|冰冷傷害也能點燃|擊中的冰冷傷害也能點燃/i.test(text)) return take('coldIgnite', 1);
    if (/Gain[s]? (\d+(?:\.\d+)?)% of Damage as Extra Cold/i.test(text) && (m = text.match(/(\d+(?:\.\d+)?)%/))) return take('extraCold', num(m[1]));
    if (/獲得等同(?:於)?傷害\s*(\d+(?:\.\d+)?)%\s*的額外冰冷傷害/.test(text) && (m = text.match(/(\d+(?:\.\d+)?)%/))) return take('extraCold', num(m[1]));

    hit = false;
    if (!hit) mods.push({ text: raw, id: null, value: null, known: false });
  }

  function parseReq(line, req) {
    var s = trim(line), m, reqLine = /^(Requires?:|需求|Level:|Str:|Dex:|Int:|等級\s*[:：]|力量\s*[:：]|敏捷\s*[:：]|智慧\s*[:：])/i.test(s);
    if (!reqLine) return false;
    if ((m = s.match(/Level\s*[:：]?\s*(\d+)/i)) || (m = s.match(/等級\s*[:：]?\s*(\d+)/))) req.level = num(m[1]);
    if ((m = s.match(/(\d+)\s*Str(?:ength)?/i)) || (m = s.match(/(\d+)\s*力量/)) || (m = s.match(/力量\s*[:：]\s*(\d+)/))) req.str = num(m[1]);
    if ((m = s.match(/(\d+)\s*Dex(?:terity)?/i)) || (m = s.match(/(\d+)\s*敏捷/)) || (m = s.match(/敏捷\s*[:：]\s*(\d+)/))) req.dex = num(m[1]);
    if ((m = s.match(/(\d+)\s*Int(?:elligence)?/i)) || (m = s.match(/(\d+)\s*智慧/)) || (m = s.match(/智慧\s*[:：]\s*(\d+)/))) req.int = num(m[1]);
    return true;
  }

  function parseProp(line, props, stats) {
    var s = stripTags(line), i, m;
    for (i = 0; i < PROP.length; i++) {
      m = s.match(PROP[i][0]);
      if (!m) continue;
      var id = PROP[i][1];
      if (id === 'phys' || id === 'coldFlat' || id === 'fireFlat' || id === 'lightFlat' || id === 'chaosFlat') {
        props[id] = avgRange(num(m[2]), num(m[3]));
        stats[id] = props[id];
      } else {
        props[id] = num(m[2]);
        if (id === 'aps') stats.aps = props[id];
        if (id === 'critChance') stats.critChance = props[id];
        if (id === 'armour') stats.armour = props[id];
        if (id === 'evasion') stats.evasion = props[id];
        if (id === 'energyShield') stats.energyShield = props[id];
        if (id === 'spiritProp') stats.spirit = (stats.spirit || 0) + props[id];
      }
      return true;
    }
    return false;
  }

  function parseItem(text) {
    var src = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = src.split('\n').map(trim);
    var out = {
      ok: false, itemClass: '', slot: null, slotZh: '', rarity: '', rarityKey: '',
      name: '', base: '', itemLevel: null, quality: null,
      req: { level: null, str: null, dex: null, int: null },
      props: {}, stats: {}, mods: [], unknown: [], notes: [], raw: src
    };
    if (!trim(src)) return out;

    var i = 0, header = [];
    while (i < lines.length && lines[i] !== '--------') { if (lines[i]) header.push(lines[i]); i++; }
    header.forEach(function (line) {
      var m;
      if ((m = line.match(/^(?:Item Class|物品種類|物品类别)\s*[:：]\s*(.+)$/i))) out.itemClass = trim(m[1]);
      else if ((m = line.match(/^(?:Rarity|稀有度)\s*[:：]\s*(.+)$/i))) { out.rarityKey = trim(m[1]); out.rarity = rarityOf(m[1]) || ''; }
      else if (!out.name) out.name = line;
      else if (!out.base) out.base = line;
    });
    if (!out.base && out.name) out.base = out.name;
    out.slot = slotOf(out.itemClass);
    out.slotZh = SLOT_ZH[out.slot] || out.itemClass || '';
    if (out.itemClass && out.rarity) out.ok = true;

    var section = 0;
    for (; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      if (line === '--------') { section++; continue; }
      var m;
      if ((m = line.match(/^(?:Item Level|物品等級)\s*[:：]\s*(\d+)/i))) { out.itemLevel = num(m[1]); continue; }
      if (/^(Sockets?:|插槽)/i.test(line)) continue;
      if (/^(Unidentified|未鑑定)$/i.test(line)) { out.notes.push('未鑑定'); continue; }
      if (/^(Corrupted|已汙染)$/i.test(line)) { out.notes.push('已汙染'); continue; }
      if (/^(Mirrored|已鏡像)$/i.test(line)) { out.notes.push('已鏡像'); continue; }
      if (parseReq(line, out.req)) continue;
      if (parseProp(line, out.props, out.stats)) { if (out.props.quality != null) out.quality = out.props.quality; continue; }
      if (SKIP.test(line) && !/\d/.test(line)) continue;
      if (/^(Requirements?:|需求)$/i.test(line)) continue;
      parseMod(line, out.stats, out.mods);
    }

    out.mods.forEach(function (mod) { if (!mod.known) out.unknown.push(mod.text); });
    if (!out.ok && !out.itemClass && !out.rarity) {
      lines.filter(Boolean).forEach(function (line) {
        if (line !== '--------' && out.unknown.indexOf(line) < 0) out.unknown.push(line);
      });
    }
    return out;
  }

  var api = { parseMod: parseMod, parseItem: parseItem, slotOf: slotOf, SLOT_ZH: SLOT_ZH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ItemParse = api;
})(typeof window !== 'undefined' ? window : global);
