/* 角色代碼 → 角色資料 → 和流派階段比對。每個流派共用，只算不畫（畫面在 char-panel.js）；瀏覽器和 node 都能跑。
   代碼是 Path of Building 2 的匯出碼：base64 包著 zlib 壓縮的 XML。全程在使用者的瀏覽器裡解開，不會送出去。
     CharCode.read(貼上的文字, { names, tree }) → Promise<角色>
     CharCode.compare(角色, 階段) → 每一類還缺什麼
     CharCode.snapshot(角色, 獎勵清單) → 毒爆頁認得的同步資料
   names 是 data/names-1_0.json（英文 → 官方繁中，tools/update-names.py 產生），tree 是 data/tree-1_0.min.json。
   角色資料只留畫面用得到的，會存進 localStorage；改了欄位要把 VERSION 加一，舊的會請使用者重貼。 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.CharCode = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VERSION = 1, MAX_TEXT = 3e6, MAX_XML = 8e6;
  var ELEMENTS = [['fire', '火焰'], ['cold', '冰冷'], ['lightning', '閃電']];

  /* ---------- 錯誤：每一種都要說得出該怎麼辦 ---------- */
  var SAY = {
    empty: '還沒有貼到東西。先回去按「複製」，再回來貼上。',
    link: '這是網址，不是代碼。打開那個網址，按「複製」拿到一長串英文數字，再回來貼上。',
    share: '這是分享網址，不是代碼。按下面打開它，把那一長串全選、複製，再回來貼上。',
    bad: '這不是角色代碼。代碼是一長串英文和數字，中間沒有空格。',
    cut: '代碼不完整，可能只複製到一半。回去按「複製」按鈕，不要用手選。',
    poe1: '這是流亡黯道一代的代碼。這裡只看得懂二代的角色。',
    old: '這個瀏覽器太舊，解不開代碼。更新系統，或換另一支手機、電腦開。',
    none: '代碼裡沒有角色。先在 Path of Building 匯入角色，再重新產生代碼。'
  };
  function fail(why) { var e = new Error(SAY[why]); e.why = why; return e; }
  /* 分享網址 → 只放代碼的那一頁。位址照 Path of Building 2 自己用的（src/Modules/BuildSiteTools.lua，2026-12-26 核對） */
  var SITES = [[/https:\/\/pobb\.in\/([\w-]+)/, 'https://pobb.in/pob/'], [/https:\/\/poe2db\.tw\/(?:\w\w\/)?pob\/([\w-]+)/, 'https://poe2db.tw/pob/', '/raw'],
    [/https:\/\/pob\.codes\/b\/([\w-]+)/, 'https://api.pob.codes/', '/raw'], [/https:\/\/pastebin\.com\/(?:raw\/)?(\w+)/, 'https://pastebin.com/raw/'], [/https:\/\/rentry\.co\/([\w-]+)/, 'https://rentry.co/paste/', '/raw']];
  function linkError(text) {
    for (var i = 0, m, e; i < SITES.length; i++) if ((m = SITES[i][0].exec(text))) { e = fail('share'); e.open = SITES[i][1] + m[1] + (SITES[i][2] || ''); return e; }
    return fail('link');
  }

  /* ---------- 從貼上的文字裡找出代碼 ---------- */
  function candidates(text) {
    text = String(text == null ? '' : text).slice(0, MAX_TEXT);
    if (!text.trim()) throw fail('empty');
    var out = [];
    [text, text.replace(/\s+/g, '')].forEach(function (t) {
      (t.match(/[A-Za-z0-9_\-+\/]{120,}/g) || []).forEach(function (run) {
        // zlib 開頭換成 base64 一定是這幾種；前面黏著別的字（PoBeNrt…）也找得到
        for (var at = run.search(/e[NJABF]/), n = 0; at >= 0 && n < 6; n++) {
          if (run.length - at >= 120 && out.indexOf(run.slice(at)) < 0) out.push(run.slice(at));
          var next = run.slice(at + 1).search(/e[NJABF]/); at = next < 0 ? -1 : at + 1 + next;
        }
      });
    });
    if (out.length) return out.sort(function (a, b) { return b.length - a.length; }).slice(0, 12);
    throw /https?:\/\/|www\.|pobb\.in|poe\.ninja|maxroll\.gg|poe2db\.tw/i.test(text) ? linkError(text) : fail('bad');
  }

  function bytes(code) {
    var s = atob(code.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '') + '==='.slice((code.length + 3) % 4)), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  /* 邊解邊數，超過上限就停，避免有人放一個會膨脹的代碼把手機塞爆 */
  function inflate(code) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(fail('old'));
    var reader;
    try { reader = new Blob([bytes(code)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(); } catch (e) { return Promise.reject(fail('cut')); }
    var parts = [], size = 0, text = new TextDecoder();
    return (function pull() {
      return reader.read().then(function (r) {
        if (r.done) return parts.join('') + text.decode();
        size += r.value.length;
        if (size > MAX_XML) { reader.cancel().catch(function () {}); throw fail('bad'); }
        parts.push(text.decode(r.value, { stream: true }));
        return pull();
      });
    })().catch(function (e) { throw e.why ? e : fail('cut'); });
  }

  /* ---------- 小型 XML 解析：只要標籤、屬性和文字 ---------- */
  var ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  function unescape(s) {
    return s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, function (all, k) {
      if (k.charAt(0) !== '#') return ENT[k] || all;
      var n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    });
  }
  function xml(s) {
    var top = { n: '', a: {}, c: [], t: '' }, stack = [top], at = 0;
    while (at < s.length) {
      var lt = s.indexOf('<', at), now = stack[stack.length - 1];
      if (lt < 0) break;
      if (lt > at) now.t += unescape(s.slice(at, lt));
      if (s.substr(lt, 4) === '<!--') { at = s.indexOf('-->', lt); if (at < 0) throw fail('cut'); at += 3; continue; }
      if (s.substr(lt, 9) === '<![CDATA[') { var end = s.indexOf(']]>', lt); if (end < 0) throw fail('cut'); now.t += s.slice(lt + 9, end); at = end + 3; continue; }
      // 屬性值裡可以有 >，要跳過引號
      var i = lt + 1, quote = '';
      for (; i < s.length; i++) { var ch = s.charAt(i); if (quote) { if (ch === quote) quote = ''; } else if (ch === '"' || ch === "'") quote = ch; else if (ch === '>') break; }
      if (i >= s.length) throw fail('cut');
      var body = s.slice(lt + 1, i); at = i + 1;
      if (/^[?!]/.test(body)) continue;
      if (body.charAt(0) === '/') { if (stack.length < 2 || now.n !== body.slice(1).trim()) throw fail('cut'); stack.pop(); continue; }
      var shut = /\/\s*$/.test(body), name = (/^[^\s\/]+/.exec(body) || [''])[0], node = { n: name, a: {}, c: [], t: '' }, re = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, m;
      while ((m = re.exec(body))) node.a[m[1]] = unescape(m[2] !== undefined ? m[2] : m[3]);
      now.c.push(node); if (!shut) { if (stack.length > 60) throw fail('bad'); stack.push(node); }
    }
    if (stack.length > 1) throw fail('cut');
    return top;
  }
  function all(node, name) { return node ? node.c.filter(function (x) { return x.n === name; }) : []; }
  function one(node, name) { return all(node, name)[0]; }
  function ints(s) { return (String(s || '').match(/\d+/g) || []).map(Number); }

  /* ---------- 物品 ---------- */
  var RANGE = /\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g;
  var digits = function (s) { return (s.split('.')[1] || '').length; };
  function settle(line, ranges) {
    var k = 0;
    return line.replace(RANGE, function (all, a, b) {
      var r = ranges.length ? ranges[Math.min(k++, ranges.length - 1)] : .5, p = Math.pow(10, Math.max(digits(a), digits(b)));
      return String(Math.floor((+a + r * (b - a)) * p + .5) / p);
    }).replace(/\+-/g, '-');
  }
  function readItem(text) {
    var rows = text.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), m = /^Rarity:\s*(\w+)/i.exec(rows[0] || '');
    if (!m) return null;
    var rar = m[1].toLowerCase(), named = rar === 'rare' || rar === 'unique' || rar === 'relic', it = { rar: rar === 'relic' ? 'unique' : rar, en: rows[1] || '', base: named ? rows[2] || '' : '', imp: [], mods: [], runes: [], cold: false };
    var i = named ? 3 : 2, left = 0, variant = 0, inMods = false;
    for (; i < rows.length; i++) {
      var row = rows[i], kv = /^([A-Z][A-Za-z ]+): (.+)$/.exec(row);
      if (!inMods) {
        if (kv && kv[1] === 'Implicits') { left = +kv[2] || 0; inMods = true; }
        else if (kv && kv[1] === 'Item Level') it.ilvl = +kv[2] || null;
        else if (kv && kv[1] === 'Quality') it.q = parseInt(kv[2], 10) || 0;
        else if (kv && kv[1] === 'Rune' && kv[2] !== 'None') it.runes.push(kv[2]);
        else if (kv && kv[1] === 'Selected Variant') variant = +kv[2] || 0;
        else if (kv && /^(Physical Damage|Elemental Damage|Critical Hit Chance|Attacks per Second)$/.test(kv[1])) (it.wells = it.wells || {})[kv[1]] = kv[2];
        continue;
      }
      var tags = '', ranges = [], skip = false, line = row.replace(/^(?:\{[^{}]*\})+/, function (head) {
        (head.match(/\{[^{}]*\}/g) || []).forEach(function (h) {
          var p = /^\{(\w+):?(.*)\}$/.exec(h); if (!p) return;
          if (p[1] === 'range') ranges = p[2].split(',').map(Number).filter(isFinite);
          else if (p[1] === 'tags') tags = p[2];
          else if (p[1] === 'variant' && variant) skip = p[2].split(',').map(Number).indexOf(variant) < 0;
        });
        return '';
      });
      var implicit = left-- > 0;
      if (skip || !line) continue;
      if (/^(Corrupted|Mirrored|Sanctified|Split|Unidentified|Crafted)$/.test(line)) { if (line === 'Corrupted') it.corrupt = true; continue; }
      line = settle(line, ranges);
      // 有標籤就看標籤；沒有就看字面（蒼白君主的親和只數「有幾件裝備帶冰冷詞綴」）
      if (tags ? /(^|,)cold(,|$)/.test(tags) : /\bCold\b|all Elemental Resistances/.test(line)) it.cold = true;
      (implicit ? it.imp : it.mods).push(line);
    }
    return it;
  }

  /* ---------- 翻成官方繁中 ---------- */
  var NUM = /(^|[^A-Za-z0-9_.])([+-]?\d+(?:\.\d+)?)/g, TIER = { Lesser: '低階', Moderate: '中階', Greater: '高階' };
  var own = function (s) { return /[\u4e00-\u9fff]/.test(s) ? s : null; }; // 台服角色轉出來的代碼，名稱可能本來就是中文
  function gemOf(names, en, id) {
    var row = names.gemIds[id] || names.gems[en];
    if (!row) return { zh: own(en), en: en, c: '', sp: 0, f: /^Metadata.*SupportGem/.test(id || '') ? 's' : '' };
    row = row.split('|');
    return { zh: row[0], en: en, c: row[1], sp: +row[2] || 0, f: row[3] };
  }
  function lineZh(line, names) {
    var m;
    if (/^Bonded: /.test(line)) return null; // 命定詞綴只有狂徒薩滿有用
    if ((m = /^Grants Skill: (?:Level (\d+) )?(.+)$/.exec(line))) return '賦予技能: ' + (m[1] ? '等級 ' + m[1] + ' ' : '') + (gemOf(names, m[2]).zh || m[2]);
    if ((m = /^Allocates (.+)$/.exec(line))) return '配置「' + (names.nodes[m[1]] || m[1]) + '」';
    if ((m = /^Grants (Lesser|Moderate|Greater) Glacial Affinity$/.exec(line))) return TIER[m[1]] + '冰川親和';
    var got = [], key = line.replace(NUM, function (x, before, n) { got.push(n); return before + '#'; }), z = names.mods[key];
    if (!z && /\breduced\b/.test(key)) { z = names.mods[key.replace('reduced', 'increased')]; z = z && /增加/.test(z) ? z.replace('增加', '減少') : null; }
    if (!z && /\bless\b/.test(key)) { z = names.mods[key.replace('less', 'more')]; z = z && /更多/.test(z) ? z.replace('更多', '更少') : null; }
    if (!z) return line;
    var k = 0;
    return z.replace(/\{(\d+)\}|#/g, function (x, i) { return got[i === undefined ? k++ : +i]; });
  }
  function baseIn(names, title) { // 魔法物品只有一行名字，底材夾在前後綴中間
    title = title.replace(/^Superior /, '');
    if (names.bases[title]) return title;
    var w = title.split(' '), best = '';
    for (var i = 0; i < w.length; i++) for (var j = w.length; j > i; j--) { var s = w.slice(i, j).join(' '); if (s.length > best.length && names.bases[s]) best = s; }
    return best;
  }

  /* ---------- 組成一份角色資料 ---------- */
  var CDR = /^(\d+(?:\.\d+)?)% (increased|reduced) Cooldown Recovery Rate$/;
  function hash(s) { // 只用來分辨「是不是同一份代碼」，不是加密
    var h = 0x811c9dc5, g = 5381;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h = Math.imul(h ^ c, 16777619); g = Math.imul(g, 33) ^ c; }
    return (h >>> 0).toString(16).padStart(8, '0') + (g >>> 0).toString(16).padStart(8, '0');
  }
  function build(doc, names, tree) {
    var pob = one(doc, 'PathOfBuilding2') || one(doc, 'PathOfBuilding');
    if (!pob) throw fail('bad');
    var b = one(pob, 'Build'), specs = all(one(pob, 'Tree'), 'Spec'), spec = specs[(+(one(pob, 'Tree') || { a: {} }).a.activeSpec || 1) - 1] || specs[0];
    if (!b || !spec) throw fail('none');
    if (pob.n === 'PathOfBuilding' && !/^[01]_/.test(spec.a.treeVersion || '')) throw fail('poe1');
    var byId = {}; tree.nodes.forEach(function (n) { byId[n.i] = n; });
    var ch = { v: VERSION, level: Math.max(1, Math.min(100, parseInt(b.a.level, 10) || 1)) };

    /* 職業和昇華 */
    var cls = tree.classes.filter(function (c) { return c.en === b.a.className; })[0] || tree.classes.filter(function (c) { return c.id === +spec.a.classInternalId; })[0];
    if (!cls) throw fail('none');
    ch.cls = { id: cls.id, zh: cls.zh, en: cls.en };
    var asc = spec.a.ascendancyInternalId, A = tree.ascendancies[asc];
    ch.asc = A ? { key: asc, zh: A.zh, id: +/\d+/.exec(asc)[0] } : null;

    /* 面板數字：Path of Building 算好的，沒有就留空，不猜 */
    var st = {}; all(b, 'PlayerStat').forEach(function (s) { var x = parseFloat(s.a.value); if (isFinite(x)) st[s.a.stat] = x; });
    var pick = function (k) { return k in st ? Math.round(st[k]) : null; };
    ch.stats = 'FireResist' in st || 'Life' in st ? {
      life: pick('Life'), es: pick('EnergyShield'), mana: pick('Mana'), spirit: pick('Spirit'), free: pick('SpiritUnreserved'), str: pick('Str'), dex: pick('Dex'), int: pick('Int'),
      fire: pick('FireResist'), cold: pick('ColdResist'), lightning: pick('LightningResist'), chaos: pick('ChaosResist'), evade: pick('EvadeChance'), block: pick('EffectiveBlockChance'), deflect: pick('DeflectChance'),
      ehp: pick('TotalEHP'), dps: Math.round(st.FullDPS || st.CombinedDPS || st.TotalDPS || 0), frenzy: pick('FrenzyChargesMax'), lifeLeft: pick('LifeUnreservedPercent')
    } : null;
    // 抗性扣多少看章節；代碼沒寫就是照異界的 -60% 算
    var cfg = one(pob, 'Config'), sets = all(cfg, 'ConfigSet'), box = sets.filter(function (x) { return x.a.id === cfg.a.activeConfigSet; })[0] || sets[0] || cfg;
    var pen = all(box, 'Input').filter(function (x) { return x.a.name === 'resistancePenalty'; })[0];
    ch.penalty = pen ? +pen.a.number || 0 : -60;

    /* 天賦：分成一般、武器組一二、昇華、任務獎勵 */
    var ids = ints(spec.a.nodes), set = {}, sum = 0; all(spec, 'WeaponSet1').forEach(function (w) { ints(w.a.nodes).forEach(function (i) { set[i] = 1; }); }); all(spec, 'WeaponSet2').forEach(function (w) { ints(w.a.nodes).forEach(function (i) { set[i] = 2; }); });
    var pickOf = {}, over = one(spec, 'Overrides'), attr = one(over, 'AttributeOverride');
    all(over, 'VariantOverride').forEach(function (v) { pickOf[+v.a.nodeId] = +v.a.effectId; });
    ch.nodes = []; ch.set1 = []; ch.set2 = []; ch.ascNodes = []; ch.quest = []; ch.big = [];
    ch.attr = { str: ints(attr && attr.a.strNodes), dex: ints(attr && attr.a.dexNodes), int: ints(attr && attr.a.intNodes) };
    var optOf = {}; tree.nodes.forEach(function (n) { (n.opt || []).forEach(function (o) { optOf[o.i] = [n, o]; }); });
    ids.forEach(function (i) {
      if (tree.questNodes[i]) { ch.quest.push(i); if (pickOf[i]) ch.quest.push(pickOf[i]); return; }
      if (optOf[i]) { ch.big.push(optOf[i][1].n); return; } // 有些匯出碼把選項也列成一個點
      var n = byId[i]; if (!n || n.t === 0 || n.t === 5) return;
      if (n.a) ch.ascNodes.push(i); else if (set[i]) ch['set' + set[i]].push(i); else ch.nodes.push(i);
      if (n.t === 2 || n.t === 3 || n.t === 7) ch.big.push(n.n);
      if (n.opt && n.opt.length && pickOf[i]) { var o = n.opt.filter(function (x) { return x.i === pickOf[i]; })[0]; if (o && n.t !== 1) ch.big.push(o.n); }
      (n.s || []).forEach(function (s) { var m = /^增加(\d+(?:\.\d+)?)%冷卻時間恢復率$/.exec(s); if (m && !set[i]) sum += +m[1]; });
    });

    /* 裝備：身上的，加上已經點亮的珠寶孔 */
    var items = one(pob, 'Items'), raw = {}, isets = all(items, 'ItemSet'), iset = isets.filter(function (x) { return x.a.id === items.a.activeItemSet; })[0] || isets[0], where = [];
    all(items, 'Item').forEach(function (x) { raw[x.a.id] = x.t; });
    (iset ? all(iset, 'Slot') : all(items, 'Slot')).forEach(function (s) { if (+s.a.itemId && raw[s.a.itemId]) where.push([s.a.name, s.a.itemId]); });
    all(one(spec, 'Sockets'), 'Socket').forEach(function (s) { if (+s.a.itemId && raw[s.a.itemId] && ids.indexOf(+s.a.nodeId) >= 0) where.push(['Jewel ' + s.a.nodeId, s.a.itemId]); });
    ch.items = []; ch.anoint = []; ch.second = !!iset && iset.a.weaponSet === '2';
    where.forEach(function (w) {
      var it = readItem(raw[w[1]]); if (!it) return;
      if (!it.base) it.base = baseIn(names, it.en) || it.en;
      it.slot = w[0]; it.zh = it.rar === 'unique' ? names.uniques[it.en] || own(it.en) : null; it.baseZh = names.bases[it.base] || names.bases[it.base.replace(/^Superior /, '')] || own(it.base);
      it.imp.concat(it.mods).forEach(function (l) { var m = CDR.exec(l); if (m && !/Swap/.test(w[0])) sum += m[2] === 'reduced' ? -m[1] : +m[1]; if ((m = /^Allocates (.+)$/.exec(l))) ch.anoint.push(names.nodes[m[1]] || m[1]); });
      it.impZh = it.imp.map(function (l) { return lineZh(l, names); }).filter(Boolean); it.modsZh = it.mods.map(function (l) { return lineZh(l, names); }).filter(Boolean);
      it.has = it.mods.filter(function (l) { return !/\d/.test(l); }); // 比對要找特定一句時用（觸發元素解放）
      delete it.imp; delete it.mods; delete it.runes; if (!it.cold) delete it.cold;
      ch.items.push(it);
    });
    // 塗油送的大點也算進冷卻恢復
    tree.nodes.forEach(function (n) { if (n.t === 2 && ch.anoint.indexOf(n.n) >= 0) (n.s || []).forEach(function (s) { var m = /^增加(\d+(?:\.\d+)?)%冷卻時間恢復率$/.exec(s); if (m) sum += +m[1]; }); });
    ch.cdr = Math.round(sum);

    /* 技能 */
    var sk = one(pob, 'Skills'), ssets = all(sk, 'SkillSet'), sset = ssets.filter(function (x) { return x.a.id === sk.a.activeSkillSet; })[0] || ssets[0] || sk, main = +b.a.mainSocketGroup || 0, at = 0;
    ch.skills = [];
    all(sset, 'Skill').forEach(function (g) {
      if (g.a.removed === 'true') return;
      at++;
      var gems = all(g, 'Gem').filter(function (x) { return x.a.nameSpec && x.a.enabled !== 'false'; }).map(function (x) { var o = gemOf(names, x.a.nameSpec, x.a.gemId); o.lv = parseInt(x.a.level, 10) || 1; o.q = parseInt(x.a.quality, 10) || 0; if (/^Support/.test(x.a.skillId || '') || /\/SupportGem/.test(x.a.gemId || '')) { if (o.f.indexOf('s') < 0) o.f += 's'; } return o; });
      var act = gems.filter(function (x) { return x.f.indexOf('s') < 0; }), sup = gems.filter(function (x) { return x.f.indexOf('s') >= 0; });
      if (!act.length || g.a.enabled === 'false') return;
      var src = /^(Item|Tree):(\d+):?(.*)$/.exec(g.a.source || ''), one1 = g.a.set1 !== 'false', two = g.a.set2 !== 'false';
      ch.skills.push({ act: act, sup: sup.map(function (x) { return { zh: x.zh, en: x.en, c: x.c, sp: x.sp }; }), set: one1 && two ? 0 : two ? 2 : 1, main: at === main, basic: g.a.source === 'Default Attack',
        from: src ? src[1] === 'Tree' ? (byId[+src[2]] || {}).n || '' : names.uniques[src[3].split(', ')[0]] || names.bases[src[3].split(', ').pop()] || '' : '', kind: src ? src[1].toLowerCase() : '' });
    });
    var list = quests(ch, tree.campaign);
    // [領了幾項, 這個等級看得出來的有幾項, 沒領的, 全部幾項]。天賦書看不出是哪一本，不算進「看得出來的」
    var left = (list || []).map(function (q, i) { var r = tree.campaign[i]; return q.done === false && r.lvl <= ch.level ? [r.act, r.areaZh || '', r.title || (r.opt ? r.opt.map(function (o) { return o.s.join('、'); }).join('／') : (r.s || []).join('、')), r.how || ''] : null; }).filter(Boolean), got = (list || []).filter(function (q) { return q.done; }).length;
    ch.quests = list && [got, got + left.length, left, list.length];
    return ch;
  }

  function read(text, data, now) {
    var list;
    try { list = candidates(text); } catch (e) { return Promise.reject(e); }
    var worst = null;
    return list.reduce(function (p, code) {
      return p.then(function (done) {
        if (done) return done;
        return inflate(code).then(function (s) { var ch = build(xml(s), data.names, data.tree); ch.key = hash(code); ch.at = now || Date.now(); return ch; })
          .catch(function (e) { if (!e.why) throw e; if (!worst || worst.why === 'cut') worst = e; return null; });
      });
    }, Promise.resolve(null)).then(function (ch) { if (ch) return ch; throw worst || fail('bad'); });
  }

  /* ---------- 比對 ---------- */
  var ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
  function tier(name) { var m = /^(.+?) (I{1,3}|IV|V)$/.exec(name); return m ? [m[1], ROMAN[m[2]]] : [name, 0]; }
  /* 輔助：同名才算；等級比要求高也算有，比較低就說「從 I 升到 II」 */
  function support(group, want) {
    var w = tier(want), best = 0, hit = false;
    group.sup.forEach(function (s) { var h = tier(s.zh || ''); if (h[0] === w[0]) { hit = hit || h[1] >= w[1]; best = Math.max(best, h[1]); } });
    return { name: want, have: hit, low: hit || !best ? '' : w[0] + ' ' + Object.keys(ROMAN)[best - 1] };
  }
  function find(ch, name, sup) { // 同一招掛了兩組時，拿輔助最像的那組來比
    var best = null, top = -1;
    ch.skills.forEach(function (g) {
      if (!g.act.some(function (a) { return a.zh === name; })) return;
      var n = (sup || []).filter(function (s) { return support(g, s).have; }).length;
      if (n > top) { top = n; best = g; }
    });
    return best;
  }
  var SLOTS = [[/武器組二/, ['Weapon 1 Swap', 'Weapon 2 Swap']], [/主手＋副手/, ['Weapon 1', 'Weapon 2']], [/^弓|主手|武器組一/, ['Weapon 1']], [/副手|箭袋/, ['Weapon 2']], [/手套/, ['Gloves']], [/頭盔/, ['Helmet']], [/胸甲/, ['Body Armour']], [/鞋/, ['Boots']], [/腰帶/, ['Belt']], [/項鍊/, ['Amulet']],
    [/第二枚戒指/, ['Ring 2']], [/第一枚戒指/, ['Ring 1']], [/戒指/, ['Ring 1', 'Ring 2']], [/護符/, ['Charm 1', 'Charm 2', 'Charm 3']], [/藥劑/, ['Flask 1', 'Flask 2']]];
  function wearing(ch, slotText) {
    var want = [], used = '';
    SLOTS.forEach(function (s) { if (s[0].test(slotText) && !(/戒指/.test(used) && /戒指/.test(s[0].source)) && !(/武器組二|主手＋副手/.test(slotText) && /主手|副手/.test(s[0].source) && want.length)) { want = want.concat(s[1]); used += s[0].source; } });
    var jewels = /珠寶/.test(slotText);
    return ch.items.filter(function (it) { return want.indexOf(it.slot) >= 0 || jewels && /^Jewel/.test(it.slot); });
  }
  function itemName(it) { return it.zh || (it.rar === 'unique' ? it.en : it.baseZh || it.en); }
  function equipped(ch, name) { return ch.items.filter(function (it) { return it.rar === 'unique' && (it.en === name || it.zh && it.zh === name); }); }

  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); };
  var NAMES = { str: ['力量', ''], dex: ['敏捷', ''], int: ['智慧', ''], es: ['能量護盾', ''], life: ['生命', ''], evade: ['閃避機率', '%'], chaos: ['混沌抗性', '%'], spirit: ['精魂', ''], frenzy: ['狂怒球上限', ' 顆'], cdr: ['冷卻恢復', '%'] };
  function short(names) { return names.map(function (n) { return '「' + n + '」'; }).join('、'); }
  /* 一條判斷 → { ok: true｜false｜null（看不出來）, text: 還差什麼 }。寫法見 builds/README.md 的「自動判斷」 */
  function judge(ch, c) {
    var k = c[0], a = c.slice(1), s = ch.stats, no = function (t) { return { ok: false, text: t }; }, yes = { ok: true, text: '' }, dunno = { ok: null, text: '' }, miss;
    if (k === 'res') {
      if (!s || s.fire === null) return dunno;
      miss = ELEMENTS.filter(function (e) { return s[e[0]] < a[0]; });
      return miss.length ? no(miss.map(function (e) { return e[1] + '抗性差 ' + (a[0] - s[e[0]]) + '%'; }).join('、')) : yes;
    }
    if (NAMES[k]) {
      var v = k === 'cdr' ? ch.cdr : s ? s[k] : null; if (v === null || v === undefined) return dunno;
      if (v >= a[0]) return yes;
      if (a[1] && v >= a[1]) return { ok: true, text: NAMES[k][0] + ' ' + fmt(v) + '，基礎版夠了，升級版還差 ' + fmt(a[0] - v) };
      return no(NAMES[k][0] + '差 ' + fmt((a[1] || a[0]) - v) + NAMES[k][1]);
    }
    if (k === 'lowlife') return !s || s.lifeLeft === null ? dunno : s.lifeLeft <= a[0] ? yes : no('生命剩 ' + s.lifeLeft + '%，要壓到 ' + a[0] + '% 以下');
    if (k === 'uniq') { miss = a.filter(function (n) { return !equipped(ch, n).length; }); return miss.length ? no('還沒戴' + short(miss)) : yes; }
    if (k === 'own') return a.every(function (n) { return equipped(ch, n).length; }) ? yes : dunno; // 放在倉庫也算數，看不到就不亂說
    if (k === 'base') { miss = a.filter(function (n) { return !ch.items.some(function (it) { return it.baseZh === n; }); }); return miss.length ? no('還沒裝' + short(miss)) : yes; }
    if (k === 'gem') { miss = a.filter(function (n) { return !find(ch, n); }); return miss.length ? no('還沒有' + short(miss)) : yes; }
    if (k === 'any') return a.some(function (n) { return find(ch, n); }) ? yes : no(short(a) + '至少要有一個');
    if (k === 'sup') {
      var g = find(ch, a[0], a.slice(1)); if (!g) return no('還沒有' + short([a[0]]));
      miss = a.slice(1).map(function (n) { return support(g, n); }).filter(function (x) { return !x.have; });
      return miss.length ? no(short([a[0]]) + '還缺' + short(miss.map(function (x) { return x.name; }))) : yes;
    }
    if (k === 'count') { var h = find(ch, a[0]); return !h ? no('還沒有' + short([a[0]])) : h.sup.length >= a[1] ? yes : no(short([a[0]]) + '只有 ' + h.sup.length + ' 顆輔助'); }
    if (k === 'anysup') return ch.skills.some(function (x) { return a.some(function (n) { return support(x, n).have; }); }) ? yes : no('一顆都還沒裝');
    if (k === 'both') return ch.skills.some(function (x) { return a.every(function (n) { return x.act.some(function (y) { return y.zh === n; }); }); }) ? yes : no(short(a) + '還沒放在一起');
    if (k === 'quality') { var q = find(ch, a[0]); return !q ? no('還沒有' + short([a[0]])) : q.act[0].q >= a[1] ? yes : no(short([a[0]]) + '品質差 ' + (a[1] - q.act[0].q)); }
    if (k === 'node') { miss = a.filter(function (n) { return ch.big.indexOf(n) < 0; }); return miss.length ? no('還沒點' + short(miss)) : yes; }
    if (k === 'anoint') return ch.anoint.indexOf(a[0]) >= 0 ? yes : no('項鍊還沒塗' + short(a));
    if (k === 'line') return ch.items.some(function (it) { return it.has.indexOf(a[0]) >= 0; }) ? yes : no('還沒有「' + a[1] + '」');
    if (k === 'asc') return ch.asc && ch.asc.key === a[0] ? yes : no('還沒轉' + a[1]);
    if (k === 'mod') { var on = equipped(ch, a[0]); return !on.length ? no('還沒戴' + short([a[0]])) : on.some(function (it) { return it.modsZh.some(function (l) { return new RegExp(a[1]).test(l); }); }) ? yes : no(short([a[0]]) + '沒有' + a[2]); }
    if (k === 'set') { var w = find(ch, a[0]); return w && w.set === a[1] ? yes : dunno; } // 代碼不一定帶武器組設定，對得上才算
    if (k === 'not') return ch.big.indexOf(a[0]) < 0 ? yes : no('點了' + short([a[0]]) + '，' + a[1]);
    if (k === 'from') return ch.level < a[0] ? dunno : judge(ch, a[1]); // 到了這個等級才看
    if (k === 'or') { var each = a[0].map(function (x) { return judge(ch, x); }); return each.some(function (x) { return x.ok; }) ? yes : each.some(function (x) { return x.ok === null; }) ? dunno : no(a[1] || each[0].text); }
    if (k === 'cold') { var n = ch.items.filter(function (it) { return it.cold && !/^Jewel|Swap|^Flask/.test(it.slot); }).length; return n >= a[0] ? yes : no('有冰冷詞綴的裝備 ' + n + ' 件，還差 ' + (a[0] - n) + ' 件'); }
    return dunno;
  }
  function check(ch, rules) {
    if (!rules || !rules.length) return { ok: null, text: '' };
    var r = rules.map(function (c) { return judge(ch, c); }), bad = r.filter(function (x) { return x.ok === false; });
    return bad.length ? { ok: false, text: bad.map(function (x) { return x.text; }).join('；') } : r.some(function (x) { return x.ok === null; }) ? { ok: null, text: '' } : { ok: true, text: r.map(function (x) { return x.text; }).filter(Boolean).join('；') };
  }

  /* 目標怎麼唸，列「已經做到」時用 */
  function aim(c) {
    var k = c[0], a = c.slice(1);
    if (k === 'res') return '火、冰、電抗性 ' + a[0] + '%';
    if (NAMES[k]) return NAMES[k][0] + ' ' + fmt(a[1] || a[0]) + NAMES[k][1];
    if (k === 'lowlife') return '生命壓到 ' + a[0] + '% 以下';
    if (k === 'cold') return a[0] + ' 件裝備有冰冷詞綴';
    if (k === 'anoint') return '項鍊塗' + short(a);
    if (k === 'line') return '「' + a[1] + '」';
    if (k === 'mod') return short([a[0]]) + '有' + a[2];
    if (k === 'quality') return short([a[0]]) + '品質 ' + a[1];
    if (k === 'both') return short(a) + '放在一起';
    if (k === 'anysup') return '至少一顆：' + a.join('、');
    if (k === 'asc') return a[1];
    if (k === 'or') return aim(a[0][0]);
    if (k === 'from') return aim(a[1]);
    if (k === 'not') return '沒點' + short([a[0]]);
    return short(a.filter(function (x) { return typeof x === 'string'; }));
  }
  var KIND = { res: 'num', str: 'num', dex: 'num', int: 'num', es: 'num', life: 'num', evade: 'num', chaos: 'num', spirit: 'num', frenzy: 'num', cdr: 'num', lowlife: 'num', cold: 'num', quality: 'skill', both: 'skill', anysup: 'skill', anoint: 'gear', line: 'gear', mod: 'gear', base: 'gear', node: 'tree', asc: 'tree', not: 'tree' };
  function kind(c) { return c[0] === 'or' ? KIND[c[1][0][0]] : c[0] === 'from' ? kind(c[2]) : KIND[c[0]]; }

  /* stage = { skills:[{name,sup}], gear:[{slot,name,en,uniq}], wear:[傳奇名稱…], checks:[{text,auto}], more:[判斷…], points:[節點…], big:[[節點,名稱]…] }
     groups 是整理過的四組，每一列 { ok, text }；marks 給技能卡、裝備牌、清單上的小標記用 */
  function compare(ch, stage) {
    var mine = {}, rules = [], seen = {}, G = { num: [], gear: [], skill: [], tree: [] }, sum = { num: [0, 0], gear: [0, 0], skill: [0, 0], tree: [0, 0] };
    ch.nodes.concat(ch.set1, ch.set2, ch.ascNodes).forEach(function (i) { mine[i] = 1; });
    function row(g, ok, text, n, of) { if (ok === null) return; G[g].push({ ok: ok, text: text }); sum[g][0] += n === undefined ? +ok : n; sum[g][1] += of || 1; }

    var skills = (stage.skills || []).map(function (k) {
      var g = find(ch, k.name, k.sup), rows = k.sup.map(function (s) { return g ? support(g, s) : { name: s, have: false, low: '' }; });
      // 已經換上後面階段才要的輔助：前面那顆就不算缺
      var later = (stage.next || {})[k.name] || [], spare = g ? g.sup.filter(function (s) { return later.indexOf(s.zh) >= 0 && k.sup.indexOf(s.zh) < 0; }).length : 0;
      rows.forEach(function (r) { if (!r.have && !r.low && spare > 0) { r.have = r.ahead = true; spare--; } });
      return { name: k.name, have: !!g, sup: rows, miss: rows.filter(function (r) { return !r.have; }), lv: g ? g.act.filter(function (a) { return a.zh === k.name; })[0].lv : 0 };
    });
    skills.forEach(function (k) {
      var n = (k.have ? 1 : 0) + k.sup.length - k.miss.length, of = 1 + k.sup.length;
      row('skill', k.have && !k.miss.length, !k.have ? '還沒有' + short([k.name]) : k.miss.length ? short([k.name]) + '缺 ' + k.miss.map(function (m) { return m.name + (m.low ? '（現在是 ' + m.low.split(' ').pop() + '）' : ''); }).join('、') : short([k.name]) + (k.sup.length ? k.sup.length + ' 顆輔助到齊' : '有了'), n, of);
    });
    (stage.wear || []).forEach(function (n) { var on = equipped(ch, n).length > 0; row('gear', on, on ? short([n]) : '還沒戴' + short([n])); });
    var big = (stage.big || []), miss = big.filter(function (b) { return !mine[b[0]]; }), pts = stage.points || [], have = pts.filter(function (i) { return mine[i]; }).length;
    if (big.length) row('tree', !miss.length, miss.length ? '大點還差 ' + miss.length + ' 個：' + miss.slice(0, 6).map(function (b) { return b[1]; }).join('、') + (miss.length > 6 ? '…' : '') : big.length + ' 個大點都點了', big.length - miss.length, big.length);
    (stage.checks || []).forEach(function (c) { rules = rules.concat(c.auto || []); });
    rules.concat(stage.more || []).forEach(function (c) {
      var g = kind(c), id = JSON.stringify(c), r; if (!g || seen[id]) return; seen[id] = 1;
      // 路線上的大點已經算過，只留選項（力量之選、編織火焰）
      if (c[0] === 'node') { c = ['node'].concat(c.slice(1).filter(function (n) { return !big.some(function (b) { return b[1] === n; }); })); if (c.length < 2) return; }
      r = judge(ch, c); row(g, r.ok, r.ok ? aim(c) + (r.text ? '（' + r.text + '）' : '') : r.text);
    });
    var gear = (stage.gear || []).map(function (g) {
      var now = wearing(ch, g.slot), need = /×\s*2/.test(g.name) ? 2 : 1, own = g.uniq ? ch.items.filter(function (it) { return it.rar === 'unique' && (it.en === g.en || it.zh && g.name.indexOf(it.zh) >= 0); }) : [];
      return { uniq: !!g.uniq, have: g.uniq ? own.length >= need : null, half: g.uniq && own.length > 0 && own.length < need, now: now.filter(function (it) { return own.indexOf(it) < 0; }).map(itemName) };
    });
    var done = 0, total = 0; Object.keys(sum).forEach(function (k) { done += sum[k][0]; total += sum[k][1]; });
    /* 先補哪幾樣：抗性最要命，再來每一組各挑第一個 */
    var bad = {}, first = []; Object.keys(G).forEach(function (k) { bad[k] = G[k].filter(function (r) { return !r.ok; }).map(function (r) { return { group: k, text: r.text }; }); });
    bad.num.sort(function (a, b) { return /抗性/.test(b.text) - /抗性/.test(a.text); });
    if (bad.num.length && /抗性/.test(bad.num[0].text)) first.push(bad.num.shift());
    for (var i = 0; i < 9 && first.length < 3; i++) ['gear', 'skill', 'num', 'tree'].forEach(function (k) { if (bad[k][i] && first.length < 3) first.push(bad[k][i]); });
    return { groups: G, sum: sum, done: done, total: total, first: first, skills: skills, gear: gear, checks: (stage.checks || []).map(function (c) { return check(ch, c.auto); }), points: [have, pts.length], miss: miss };
  }

  /* 任務獎勵：沒領到的常駐加成。代碼裡一個任務點都沒有時不下結論（不是每種匯出都會帶） */
  function quests(ch, campaign) {
    if (!ch.quest.length) return null;
    var got = {}, points = ch.nodes.length + Math.max(ch.set1.length, ch.set2.length), book = 0;
    ch.quest.forEach(function (i) { got[i] = 1; });
    campaign.forEach(function (r) { book += r.points || 0; });
    return campaign.map(function (r) {
      var choice = r.opt ? r.opt.map(function (o) { return (o.nodes || []).some(function (i) { return got[i]; }); }).indexOf(true) : -1;
      // 天賦書看不到是哪一本，只有全部拿滿時才確定（點數 = 等級 − 1 + 全部的書）
      var done = r.kind === 'skill_points' ? points >= ch.level - 1 + book || null : r.opt ? choice >= 0 : (r.nodes || []).some(function (i) { return got[i]; });
      return { id: r.id, done: done, choice: choice >= 0 ? choice : undefined, node: choice >= 0 ? r.opt[choice].nodes[0] : undefined };
    });
  }

  /* ---------- 毒爆頁認得的同步資料（格式照那一頁的編譯檔） ---------- */
  var COLOR = { r: 'str', g: 'dex', b: 'int' };
  function snapshot(ch) {
    var s = ch.stats || {}, reserved = s.spirit === null || s.spirit === undefined ? 0 : s.spirit - (s.free || 0), res = function (k) { return s[k] === null || s[k] === undefined ? 0 : s[k]; };
    var tags = function (f) { return f.indexOf('H') >= 0 ? ['herald'] : f.indexOf('A') >= 0 ? ['aura'] : f.indexOf('B') >= 0 && f.indexOf('h') < 0 ? ['buff'] : ['attack']; };
    var groups = ch.skills.filter(function (g) { return !g.basic; }).map(function (g, i) {
      var a = g.act[g.act.length - 1], keep = g.act.some(function (x) { return x.f.indexOf('r') >= 0 && x.sp; }), cost = g.act.concat(g.sup).reduce(function (n, x) { return n + (x.sp || 0); }, 0);
      var role = g.main ? 'main' : keep ? 'spirit' : a.f.indexOf('h') >= 0 && a.f.indexOf('r') < 0 && g.sup.length > 2 ? 'main' : 'utility';
      return { id: String(i + 1), label: a.zh || a.en, role: role, isMain: g.main, dps: g.main && s.dps ? s.dps : null, spiritReserved: role === 'spirit' ? cost : null, supportCount: g.sup.length, weaponSet: g.set || undefined,
        source: g.kind && g.from ? { kind: g.kind, nameZh: g.from } : undefined,
        gems: g.act.slice().reverse().concat(g.sup.map(function (x) { return { zh: x.zh, en: x.en, c: x.c, f: 's', q: 0, lv: null }; })).map(function (x) { var sup = x.f.indexOf('s') >= 0; return { nameZh: x.zh || x.en, name: x.en, isSupport: sup, color: COLOR[x.c] || 'generic', level: sup ? null : x.lv, quality: x.q || 0, enabled: true, tags: tags(x.f) }; }) };
    });
    groups.sort(function (a, b) { var o = { main: 0, spirit: 1, utility: 2 }; return o[a.role] - o[b.role] || b.isMain - a.isMain; });
    var two = ch.items.some(function (it) { return /Swap/.test(it.slot); }), main = groups[0] || { label: '主技能', gems: [{ name: '' }] };
    return {
      v: 2, kind: 'snapshot', characterId: 'pasted-code', displayName: '我的角色', generatedAt: new Date(ch.at).toISOString(), xmlHash: ch.key, league: 'Conquerors of Wraeclast', leagueZh: '瓦爾克拉斯征服者',
      dataSource: { kind: 'live', via: 'code' }, class: { id: ch.cls.id, zh: ch.cls.zh }, ascendancy: ch.asc ? { key: ch.asc.key, id: ch.asc.id, zh: ch.asc.zh } : null, level: ch.level, mainSkill: { en: main.gems[0].name, zh: main.label, source: 'xml', confirmed: true }, weaponSet: { active: ch.second ? 2 : 1 },
      coreStats: { dps: s.dps || 0, dpsKind: 'player', life: res('life'), es: res('es'), mana: res('mana'), spirit: { total: s.spirit || 0, reserved: Math.max(0, reserved) }, ehp: res('ehp'), res: { fire: res('fire'), cold: res('cold'), lightning: res('lightning'), chaos: res('chaos') },
        resMissing: { fire: Math.max(0, 75 - res('fire')), cold: Math.max(0, 75 - res('cold')), lightning: Math.max(0, 75 - res('lightning')) }, evade: res('evade'), block: res('block'), deflect: res('deflect') },
      attributes: { str: s.str, dex: s.dex, int: s.int, spiritMax: s.spirit, spiritReserved: Math.max(0, reserved), life: s.life, es: s.es, mana: s.mana }, bottlenecks: [], warnings: [], market: null, marketUpgrades: [],
      passiveTree: { treeVersion: '1_0', classId: ch.cls.id, ascendClassId: ch.asc ? ch.asc.id : 0, ascendancy: ch.asc ? ch.asc.key : null, allocatedNodeIds: ch.nodes.concat(ch.set1, ch.set2, ch.ascNodes, ch.quest), weaponSetNodes: { 1: ch.set1, 2: ch.set2 }, attrChoice: ch.attr },
      equipped: ch.items.filter(function (it) { return !/^Jewel/.test(it.slot); }).map(function (it) { return { slotKey: it.slot, slotZh: slotName(it, two), nameZh: it.rar === 'unique' ? it.zh || it.en : null, baseNameZh: it.baseZh || it.base, rarity: it.rar, itemLevel: it.ilvl || null, implicits: it.impZh, explicits: it.modsZh.concat(it.corrupt ? ['已汙染'] : []), keyStats: wells(it.wells) }; }),
      skillGroups: groups
    };
  }
  function slotName(it, two) { // 有兩組武器才寫是哪一組
    var m = /^Weapon ([12])( Swap)?$/.exec(it.slot); if (!m) return undefined;
    return (two ? m[2] ? '武器組二・' : '武器組一・' : '') + (m[1] === '1' ? '主手' : '副手');
  }
  function wells(w) { return w ? { phys: w['Physical Damage'], ele: w['Elemental Damage'], aps: w['Attacks per Second'], crit: w['Critical Hit Chance'] } : {}; }

  return { VERSION: VERSION, SAY: SAY, read: read, compare: compare, aim: aim, check: check, judge: judge, find: find, quests: quests, snapshot: snapshot, itemName: itemName, wearing: wearing, equipped: equipped, xml: xml, lineZh: lineZh };
});
