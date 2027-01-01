/* 裝備比較：讀權重、算經驗分數、畫手機優先的單欄畫面。不連外、不估價。 */
(function (root) {
  'use strict';

  var STORE_GEAR = 'poe2-board.compare.gear';
  var STORE_BUILD = 'poe2-board.compare.build';
  var STAT_META = {
    life: { g: 'defense', w: 0.12, zh: '生命' },
    mana: { g: 'utility', w: 0.03, zh: '魔力' },
    energyShield: { g: 'defense', w: 0.04, zh: '能量護盾' },
    energyShieldFlat: { g: 'defense', w: 0.08, zh: '最大能量護盾' },
    esPct: { g: 'defense', w: 0.25, zh: '能量護盾%' },
    armour: { g: 'defense', w: 0.01, zh: '護甲' },
    armourFlat: { g: 'defense', w: 0.02, zh: '護甲' },
    armourPct: { g: 'defense', w: 0.12, zh: '護甲%' },
    evasion: { g: 'defense', w: 0.012, zh: '閃避' },
    evasionFlat: { g: 'defense', w: 0.02, zh: '閃避' },
    evasionPct: { g: 'defense', w: 0.12, zh: '閃避%' },
    fireRes: { g: 'defense', w: 0.45, zh: '火焰抗性' },
    coldRes: { g: 'defense', w: 0.45, zh: '冰冷抗性' },
    lightRes: { g: 'defense', w: 0.45, zh: '閃電抗性' },
    chaosRes: { g: 'defense', w: 0.4, zh: '混沌抗性' },
    allRes: { g: 'defense', w: 1.1, zh: '全部元素抗性' },
    strength: { g: 'utility', w: 0.25, zh: '力量' },
    dexterity: { g: 'utility', w: 0.25, zh: '敏捷' },
    intelligence: { g: 'utility', w: 0.25, zh: '智慧' },
    spirit: { g: 'utility', w: 0.7, zh: '精魂' },
    attackSpeed: { g: 'damage', w: 0.7, zh: '攻擊速度' },
    castSpeed: { g: 'damage', w: 0.45, zh: '施放速度' },
    moveSpeed: { g: 'utility', w: 0.55, zh: '移動速度' },
    cooldown: { g: 'damage', w: 0.85, zh: '冷卻恢復' },
    crit: { g: 'damage', w: 0.28, zh: '暴擊率' },
    critChance: { g: 'damage', w: 0.8, zh: '武器暴擊率' },
    critMulti: { g: 'damage', w: 0.22, zh: '暴擊傷害' },
    cold: { g: 'damage', w: 0.35, zh: '冰冷傷害%' },
    fire: { g: 'damage', w: 0.2, zh: '火焰傷害%' },
    lightning: { g: 'damage', w: 0.2, zh: '閃電傷害%' },
    chaos: { g: 'damage', w: 0.4, zh: '混沌傷害%' },
    physPct: { g: 'damage', w: 0.4, zh: '物理傷害%' },
    spellDamage: { g: 'damage', w: 0.4, zh: '法術傷害' },
    projectile: { g: 'damage', w: 0.4, zh: '投射物傷害' },
    bowDamage: { g: 'damage', w: 0.45, zh: '弓傷害' },
    phys: { g: 'damage', w: 0.18, zh: '武器物理傷害' },
    coldFlat: { g: 'damage', w: 0.2, zh: '武器冰冷傷害' },
    fireFlat: { g: 'damage', w: 0.12, zh: '武器火焰傷害' },
    lightFlat: { g: 'damage', w: 0.12, zh: '武器閃電傷害' },
    chaosFlat: { g: 'damage', w: 0.2, zh: '武器混沌傷害' },
    flatPhys: { g: 'damage', w: 0.22, zh: '附加物理' },
    flatCold: { g: 'damage', w: 0.28, zh: '附加冰冷' },
    flatFire: { g: 'damage', w: 0.16, zh: '附加火焰' },
    flatLight: { g: 'damage', w: 0.16, zh: '附加閃電' },
    flatChaos: { g: 'damage', w: 0.28, zh: '附加混沌' },
    projLevel: { g: 'damage', w: 8, zh: '投射物技能等級' },
    skillLevel: { g: 'damage', w: 7, zh: '全部技能等級' },
    spellLevel: { g: 'damage', w: 8, zh: '法術技能等級' },
    coldSpellLevel: { g: 'damage', w: 8, zh: '冰冷法術等級' },
    meleeLevel: { g: 'damage', w: 8, zh: '近戰技能等級' },
    attackLevel: { g: 'damage', w: 8, zh: '攻擊技能等級' },
    aps: { g: 'damage', w: 12, zh: '每秒攻擊次數' },
    accuracy: { g: 'utility', w: 0.01, zh: '命中' },
    rarity: { g: 'utility', w: 0.15, zh: '物品稀有度' },
    leech: { g: 'defense', w: 0.8, zh: '生命偷取' },
    extraArrow: { g: 'damage', w: 0.2, zh: '額外箭' },
    trigger: { g: 'damage', w: 28, zh: '觸發元素解放' },
    coldIgnite: { g: 'damage', w: 18, zh: '冰冷也能點燃' },
    extraCold: { g: 'damage', w: 0.5, zh: '額外冰冷傷害' }
  };

  var KEY_BOOST = {
    'ice-shot': { cold: 1.6, coldFlat: 1.5, flatCold: 1.6, projectile: 1.5, bowDamage: 1.5, projLevel: 1.7, attackSpeed: 1.5, crit: 1.3, extraArrow: 1.6, dexterity: 1.2 },
    eviscerate: { phys: 1.4, physPct: 1.4, flatPhys: 1.3, meleeLevel: 1.7, chaos: 1.5, flatChaos: 1.5, chaosFlat: 1.4, attackSpeed: 1.3, strength: 1.5, dexterity: 1.3, energyShield: 1.2, energyShieldFlat: 1.2, flatCold: 1.2, coldFlat: 1.2 },
    frostflame: { cooldown: 1.8, spellLevel: 1.7, coldSpellLevel: 1.7, skillLevel: 1.4, cold: 1.5, spellDamage: 1.4, energyShield: 1.3, energyShieldFlat: 1.3, coldRes: 1.3, trigger: 1.8, extraCold: 1.5, intelligence: 1.2 },
    decay: { attackSpeed: 1.7, attackLevel: 1.6, chaos: 1.4, flatChaos: 1.4, phys: 1.2, projLevel: 1.3, spirit: 1.5, energyShield: 1.3, energyShieldFlat: 1.3, leech: 1.4, dexterity: 1.2 }
  };

  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function phrase(s) { return root.Guide && Guide.phrase ? Guide.phrase(s) : esc(s); }

  function weightsFor(pack, buildId, slot) {
    var b = pack.builds[buildId] || pack.builds['ice-shot'];
    return (b.slotWeights && b.slotWeights[slot]) || b.weights || { damage: 0.5, defense: 0.3, utility: 0.2 };
  }

  function scoreItem(item, pack, buildId) {
    var b = pack.builds[buildId];
    if (!item || !item.ok || !b) return { total: 0, parts: { damage: 0, defense: 0, utility: 0 }, rows: [] };
    var w = weightsFor(pack, buildId, item.slot);
    var boost = KEY_BOOST[buildId] || {};
    var parts = { damage: 0, defense: 0, utility: 0 };
    var rows = [];
    Object.keys(item.stats || {}).forEach(function (id) {
      var meta = STAT_META[id];
      if (!meta) return;
      var val = item.stats[id];
      var pts = val * meta.w * (boost[id] || 1);
      parts[meta.g] += pts;
      rows.push({ id: id, zh: meta.zh, value: val, group: meta.g, pts: pts });
    });
    var total = parts.damage * w.damage + parts.defense * w.defense + parts.utility * w.utility;
    return { total: total, parts: parts, rows: rows, weights: w };
  }

  function resTotal(stats) {
    stats = stats || {};
    return (stats.fireRes || 0) + (stats.coldRes || 0) + (stats.lightRes || 0) + (stats.allRes || 0) * 3;
  }

  function compare(neu, old, pack, buildId) {
    var out = { verdict: 'unknown', reasons: [], warns: [], rows: [], neuScore: null, oldScore: null };
    if (!neu || !neu.ok) {
      out.reasons = ['這段文字看不出是哪一件裝備'];
      return out;
    }
    var b = pack.builds[buildId];
    if (b && neu.slot && b.weapons && b.weapons.concat(b.offhand || []).indexOf(neu.slot) < 0 && /bow|sword|dagger|staff|wand|claw|spear|mace|axe|crossbow|quarterstaff|twohand/.test(neu.slot)) {
      out.warns.push(b.weaponHint + '。這件是' + (neu.slotZh || neu.itemClass) + '，武器種類不合。');
    }
    if (!old || !old.ok) {
      out.verdict = 'need-old';
      out.reasons = ['這個部位還沒記下你身上穿的，先把現在穿的那件貼上'];
      out.neuScore = scoreItem(neu, pack, buildId);
      return out;
    }
    if (neu.slot && old.slot && neu.slot !== old.slot) {
      out.warns.push('兩件部位不同，比起來會不準。');
    }
    var ns = scoreItem(neu, pack, buildId), os = scoreItem(old, pack, buildId);
    out.neuScore = ns; out.oldScore = os;
    var diff = ns.total - os.total;
    var band = pack.band || 8;
    if (Math.abs(diff) <= band) out.verdict = 'close';
    else if (diff > 0) out.verdict = 'better';
    else out.verdict = 'worse';

    var reasons = [];
    function push(text) { if (reasons.length < 3 && reasons.indexOf(text) < 0) reasons.push(text); }

    var nAsp = neu.stats.attackSpeed || 0, oAsp = old.stats.attackSpeed || 0;
    if (nAsp - oAsp >= 8) push('攻擊速度快很多');
    else if (oAsp - nAsp >= 8) push('攻擊速度比較慢');
    var nAps = neu.stats.aps || 0, oAps = old.stats.aps || 0;
    if (nAps && oAps && nAps - oAps >= 0.12) push('武器本身打得比較快');
    if ((neu.stats.cooldown || 0) - (old.stats.cooldown || 0) >= 10) push('冷卻恢復高很多');
    if ((neu.stats.projLevel || 0) + (neu.stats.spellLevel || 0) + (neu.stats.meleeLevel || 0) + (neu.stats.attackLevel || 0) >
        (old.stats.projLevel || 0) + (old.stats.spellLevel || 0) + (old.stats.meleeLevel || 0) + (old.stats.attackLevel || 0)) push('這是本流派的重點詞綴：技能等級比較高');
    if ((neu.stats.trigger || 0) > (old.stats.trigger || 0)) push('這是本流派的重點詞綴：有觸發元素解放');

    var resDrop = resTotal(old.stats) - resTotal(neu.stats);
    if (resDrop >= 15) {
      out.warns.push('抗性會掉，要從別件補。');
      push('抗性會掉，要從別件補');
    }
    var spiritDrop = (old.stats.spirit || 0) - (neu.stats.spirit || 0);
    if (spiritDrop >= 8) {
      out.warns.push('精魂會變少，技能可能開不滿。');
      push('精魂會變少');
    }
    ['str', 'dex', 'int'].forEach(function (k) {
      var label = { str: '力量', dex: '敏捷', int: '智慧' }[k];
      if ((neu.req[k] || 0) > (old.req[k] || 0) + 8) out.warns.push('這件要更多' + label + '，換上前先確認裝得上。');
    });

    var keys = b && b.keys ? Object.keys(b.keys) : [];
    if (!reasons.length && out.verdict === 'better') push('整體比較適合這一套');
    if (!reasons.length && out.verdict === 'worse') push('身上這件比較適合這一套');
    if (!reasons.length) push('兩邊差不多，價錢比較便宜的比較好');
    if (neu.unknown.length) push('有幾行沒辨識，分數只算看得懂的部分');
    out.reasons = reasons.slice(0, 3);

    var ids = {};
    ns.rows.concat(os.rows).forEach(function (r) { ids[r.id] = r.zh; });
    Object.keys(ids).forEach(function (id) {
      var nv = neu.stats[id] || 0, ov = old.stats[id] || 0;
      out.rows.push({ id: id, zh: ids[id], neu: nv, old: ov, win: nv > ov + 0.05, lose: nv + 0.05 < ov });
    });
    neu.unknown.forEach(function (t) { out.rows.push({ id: 'unk', zh: t, neu: '未辨識', old: '—', win: false, lose: false, unk: true }); });
    old.unknown.forEach(function (t) { out.rows.push({ id: 'unk2', zh: t, neu: '—', old: '未辨識', win: false, lose: false, unk: true }); });
    return out;
  }

  function ninjaUrl(cfg, item) {
    var slot = item && item.slot;
    var page = 'unique-armours';
    if (/bow|quiver|sword|dagger|staff|wand|claw|spear|mace|axe|crossbow|quarterstaff|twohand|sceptre/.test(slot || '')) page = 'unique-weapons';
    else if (/ring|amulet|belt/.test(slot || '')) page = 'unique-accessories';
    else if (slot === 'jewel') page = 'unique-jewels';
    else if (slot === 'flask') page = 'unique-flasks';
    else if (slot === 'charm') page = 'unique-charms';
    return cfg.ninjaEconomy + '/' + page;
  }

  function verdictView(v) {
    if (v === 'better') return { cls: 'good', mark: '🟢', text: '換這件比較好' };
    if (v === 'worse') return { cls: 'bad', mark: '🔴', text: '不用換，身上的比較好' };
    if (v === 'close') return { cls: 'mid', mark: '🟡', text: '差不多，看價格' };
    return { cls: 'na', mark: '⚪', text: '資料不足' };
  }

  function mount(opt) {
    var cfg = opt.cfg, pack = opt.pack, builds = opt.builds;
    var $ = function (s) { return document.querySelector(s); };
    var state = {
      build: opt.build,
      neuText: '',
      oldText: '',
      neu: null,
      old: null
    };

    function gearMap() { return load(STORE_GEAR, {}); }
    function stored(slot) {
      var all = gearMap();
      return all[state.build] && all[state.build][slot] ? all[state.build][slot] : null;
    }
    function remember(slot, text, parsed) {
      var all = gearMap();
      if (!all[state.build]) all[state.build] = {};
      all[state.build][slot] = { text: text, name: parsed.name, slot: slot, at: Date.now() };
      save(STORE_GEAR, all);
    }

    function setBuild(id) {
      if (!pack.builds[id]) id = 'ice-shot';
      if (id !== state.build) {
        state.oldText = '';
        $('#cmp-old').value = '';
      }
      state.build = id;
      save(STORE_BUILD, id);
      document.documentElement.setAttribute('data-theme', (builds.filter(function (b) { return b.id === id; })[0] || {}).theme || 'ice');
      render();
      $('#cmp-equipped').innerHTML = ItemAdvice.equipped(load('poe2-board.myChar', null), id, pack, STAT_META);
    }

    function wrongSlot(item) {
      return state.neu && state.neu.slot && item && item.slot && item.slot !== state.neu.slot;
    }

    function parseNow() {
      state.neu = state.neuText ? ItemParse.parseItem(state.neuText) : null;
      var slot = state.neu && state.neu.slot;
      var keep = slot && stored(slot);
      if (state.oldText) state.old = ItemParse.parseItem(state.oldText);
      else if (keep) { state.oldText = keep.text; state.old = ItemParse.parseItem(keep.text); }
      else state.old = null;
    }

    // 外文原文留在輸入框，未辨識的行用行號對照。
    function lineLabel(item, text) {
      if (!/[a-z]/i.test(text)) return text;
      var index = item.raw.split('\n').findIndex(function (line) { return line.trim() === text; });
      return index < 0 ? '請對照貼上的原文' : '原文第 ' + (index + 1) + ' 行';
    }

    function itemCard(item, title) {
      if (!item) return '';
      var unk = item.unknown.length ? '<p class="tiny">未辨識：' + item.unknown.map(function (t) { return esc(lineLabel(item, t)); }).join('、') + '</p>' : '';
      return '<article class="panel cmp-item"><h3>' + esc(title) + '</h3><p><b>' + phrase(item.name || '未辨識') + '</b></p>' +
        '<p class="tiny">' + esc(item.rarity || '未辨識') + '・' + esc(ItemParse.SLOT_ZH[item.slot] || '部位未辨識') +
        (item.base && item.base !== item.name ? '・' + phrase(item.base) : '') +
        (item.itemLevel ? '・物品等級 ' + item.itemLevel : '') + '</p>' + unk + '</article>';
    }

    function render() {
      parseNow();
      var box = $('#cmp-builds');
      box.innerHTML = builds.map(function (b) {
        return '<button type="button" class="btn cmp-build' + (b.id === state.build ? ' gold' : '') + '" data-build="' + esc(b.id) + '">' + esc(b.label) + '</button>';
      }).join('');

      var result = $('#cmp-result');
      if (!state.neuText) {
        result.innerHTML = '<p class="panel">把遊戲裡複製的裝備文字貼到上面。第一次比某個部位時，還要再貼一次你現在穿的。</p>';
        $('#cmp-old-wrap').hidden = true;
        return;
      }
      if (!state.neu || !state.neu.ok) {
        var junk = (state.neu && state.neu.unknown.length ? state.neu.unknown : [state.neuText]).map(function (t) { return '<li>未辨識：' + esc(lineLabel(state.neu, t)) + '</li>'; }).join('');
        result.innerHTML = '<div class="cmp-verdict na"><b>⚪ 資料不足</b><p>這段文字看不出是裝備。讀不懂的行列在下面，沒有用猜的。</p></div><ul class="cmp-unk">' + junk + '</ul>';
        $('#cmp-old-wrap').hidden = true;
        return;
      }

      var mismatch = wrongSlot(state.old);
      if (mismatch) state.old = null;
      var needOld = !state.old || !state.old.ok;
      $('#cmp-old-wrap').hidden = !needOld && !!stored(state.neu.slot);
      if (needOld) $('#cmp-old-wrap').hidden = false;

      var cmp = compare(state.neu, state.old, pack, state.build);
      var view = verdictView(needOld ? 'unknown' : cmp.verdict);
      if (needOld) view = { cls: 'na', mark: '⚪', text: '資料不足' };

      var html = '<div class="cmp-verdict ' + view.cls + '" role="status"><b>' + view.mark + ' ' + view.text + '</b>';
      html += '<p class="tiny">評分僅供參考，精確值看配裝模擬器。權重是經驗值。</p></div>';
      html += '<ul class="cmp-reasons">' + (mismatch ? ['兩件裝備的部位不同，請重新貼上現在穿的同部位裝備。'] : needOld ? ['這個部位還沒記下你身上穿的，先把現在穿的那件貼上'] : cmp.reasons).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>';
      if (cmp.warns.length) html += '<ul class="cmp-warns">' + cmp.warns.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>';
      html += ItemAdvice.render(state.neu, state.build, cmp, pack, STAT_META);
      html += itemCard(state.neu, '撿到的／想換的');
      if (state.old && state.old.ok) html += itemCard(state.old, '你現在穿的');

      if (!needOld) {
        html += '<details class="fold" id="cmp-table"><summary>詞綴對照</summary><div class="fold-body"><div class="tbl-wrap"><table class="cmp-tbl"><thead><tr><th>項目</th><th>新的</th><th>身上</th></tr></thead><tbody>';
        cmp.rows.forEach(function (r) {
          var cls = r.unk ? 'unk' : r.win ? 'win' : r.lose ? 'lose' : '';
          html += '<tr class="' + cls + '"><td>' + esc(r.unk ? lineLabel(r.id === 'unk' ? state.neu : state.old, r.zh) : r.zh) + '</td><td>' + esc(fmt(r.neu)) + '</td><td>' + esc(fmt(r.old)) + '</td></tr>';
        });
        html += '</tbody></table></div></div></details>';
      }

      html += '<div class="cmp-acts">';
      html += '<button type="button" class="btn gold" id="cmp-wear">這件我穿上了</button>';
      html += '<button type="button" class="btn" id="cmp-reset">重來</button>';
      html += '</div>';

      if (state.neu.rarity === '傳奇') {
        html += '<p><a class="btn mk" target="_blank" rel="noopener noreferrer" href="' + esc(ninjaUrl(cfg, state.neu)) + '">去忍者網看這類傳奇</a></p>';
      } else if (state.neu.rarity === '稀有' || state.neu.rarity === '魔法') {
        html += '<p><a class="btn mk" target="_blank" rel="noopener noreferrer" href="' + esc(cfg.tradeBase) + '">去交易站看類似的</a></p>';
      }
      html += '<p class="tiny">本聯盟的價格每天會變，這裡不幫你查價。</p>';
      result.innerHTML = html;
    }

    function fmt(v) {
      if (typeof v !== 'number') return v;
      return Math.round(v * 10) / 10;
    }

    document.getElementById('cmp-builds').addEventListener('click', function (e) {
      var b = e.target.closest('[data-build]');
      if (b) setBuild(b.getAttribute('data-build'));
    });
    document.getElementById('cmp-new').addEventListener('input', function () {
      state.neuText = this.value;
      state.oldText = '';
      $('#cmp-old').value = '';
      render();
    });
    document.getElementById('cmp-old').addEventListener('input', function () {
      state.oldText = this.value;
      if (state.neu && state.neu.slot && state.oldText) {
        var parsed = ItemParse.parseItem(state.oldText);
        if (parsed.ok && !wrongSlot(parsed)) remember(state.neu.slot, state.oldText, parsed);
      }
      render();
    });
    document.getElementById('cmp-result').addEventListener('click', function (e) {
      if (e.target.id === 'cmp-wear' && state.neu && state.neu.ok && state.neu.slot) {
        remember(state.neu.slot, state.neuText, state.neu);
        state.oldText = state.neuText;
        render();
      }
      if (e.target.id === 'cmp-reset') {
        state.neuText = '';
        state.oldText = '';
        $('#cmp-new').value = '';
        $('#cmp-old').value = '';
        render();
      }
    });

    setBuild(state.build);
  }

  var api = { scoreItem: scoreItem, compare: compare, mount: mount, STORE_GEAR: STORE_GEAR, STORE_BUILD: STORE_BUILD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ItemCompare = api;
})(typeof window !== 'undefined' ? window : global);
