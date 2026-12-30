/* 剔骨雙手劍流派頁：資料來自 build_data.json，計算在 evis-math.js。進度只存在瀏覽器，鍵名以 chayulaEviscerate 開頭。 */
(() => {
  'use strict';
  if (document.documentElement.classList.contains('redirecting')) return;
  const $ = s => document.querySelector(s);
  const M = Poe2EvisMath;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NUM = '一二三四五六', K = 'chayulaEviscerate.';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(K + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { /* 無痕模式無法保存 */ } }
  };
  let D, cur, star, me, charges = 4, step = 0;
  const checks = Object.assign(Object.create(null), store.get('checks', {}));

  const ico = Guide.icon, ph = Guide.phrase; // ph：標題換行時不把詞切開
  const SRC = { data: '數據', guide: '攻略', infer: '推論' };
  const srcTag = s => s ? `<span class="src-tag ${s}">${SRC[s]}</span>` : '';
  const tag = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;
  const list = (a, t = 'ul') => `<${t}>${a.map(x => `<li>${esc(x)}</li>`).join('')}</${t}>`;
  const link = (u, t, c = 'btn sm mk') => `<a class="${c}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
  const label = s => '階段' + NUM[D.stages.indexOf(s)];
  const stage = () => D.stages.find(s => s.id === cur) || D.stages[0];
  const cid = (s, i) => s.id + '-' + i;

  /* ---------- 進度 ---------- */
  const doneOf = s => s.checks.filter((_, i) => checks[cid(s, i)]).length;
  function progress() {
    const all = D.stages.reduce((n, s) => n + s.checks.length, 0), done = D.stages.reduce((n, s) => n + doneOf(s), 0);
    const pct = Math.round(done / all * 100), bar = $('#total-bar');
    $('#total-count').textContent = `${done}／${all}　${pct}%`;
    bar.setAttribute('aria-valuenow', pct); bar.firstElementChild.style.width = pct + '%';
    D.stages.forEach(s => {
      const b = document.getElementById('tab-' + s.id), n = doneOf(s), t = s.checks.length;
      b.querySelector('small').textContent = n === t ? `完成 ${n}／${t}` : `${n}／${t}`;
      b.style.setProperty('--p', n / t * 100 + '%');
      b.classList.toggle('done', n === t);
    });
    $('#stage-count').textContent = `已完成 ${doneOf(stage())}／${stage().checks.length}`;
  }

  /* ---------- 頁首 ---------- */
  function hero() {
    const m = D.meta;
    $('#hero-sub').textContent = m.subtitle;
    $('#hero-class').innerHTML = ico('dual') + '僧侶・夏烏拉侍僧';
    Guide.kpis($('#hero-kpi'), 'eviscerate');
    $('#hero-meta').innerHTML = tag('核對版本 1.0.1', 'gold') + tag('價格快照 2026/12/24～25', 'ice') + tag('資料更新 ' + m.date, 'ice') + tag(D.stages.length + ' 個階段') + '<span class="tag amber" data-me-tag>固定攻略・可以貼角色來比</span>';
    $('#warn-list').innerHTML = D.warnings.map((w, i) => `<li class="wcard"><span class="wnum" aria-hidden="true">${i + 1}</span><div><b>${ph(w.title)}</b><p>${esc(w.text)}</p></div></li>`).join('');
    $('#how-view').innerHTML = `<div class="flow">${D.flow.map(f => `<div class="flow-n">${ico(f.icon)}<div><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div></div>`).join('<div class="flow-a" aria-hidden="true"></div>')}</div><p class="note">${esc(D.flowNote)}</p>`;
    $('#legend').innerHTML = `<span>${srcTag('data')}poe.ninja 真實角色統計</span><span>${srcTag('guide')}公開攻略或影片</span><span>${srcTag('infer')}本站整理者判斷</span>`;
  }

  /* ---------- 現在階段判斷器 ---------- */
  function finder() {
    const sv = store.get('finder', {}) || {};
    $('#finder').innerHTML = `<h3>現在階段判斷器</h3><p class="tiny">回答 3 題，直接跳到該看的階段。</p><div class="fq">${D.finder.questions.map(q => `<label class="field"><span>${esc(q.label)}</span><select id="f-${q.id}">${q.options.map((o, i) => `<option value="${i}"${+sv[q.id] === i ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`).join('')}</div>
      <button type="button" class="btn gold" id="finder-go">看我該從哪開始</button><div id="finder-result" class="finder-result" aria-live="polite"></div>`;
  }
  function runFinder() {
    const a = {};
    D.finder.questions.forEach(q => { a[q.id] = +$('#f-' + q.id).value; });
    store.set('finder', a);
    // 等級先決定上限，裝備沒到位就往前退
    let i = [0, 1, 2, 3, 4][a.lv], tip = '';
    if (i >= 3 && (a.sword < 2 || !a.ring)) { i = 2; tip = '等級夠了，但艾格納或原罪還沒到位，先把這兩件補齊再往後看。'; }
    else if (i === 4 && a.sword < 3) { i = 3; tip = '一把艾格納就很能打。屬性湊到 282/156（基礎版 42/33），再進雙巨劍。'; }
    else if (i === 4) { i = 5; tip = '雙劍都裝上了，直接看畢業取捨。'; }
    const s = D.stages[i];
    $('#finder-result').innerHTML = `<p><b>你適合看：</b>${tag(label(s), 'gold')}<b>${esc(s.title)}</b></p>${tip ? `<p class="note">${esc(tip)}</p>` : ''}<button type="button" class="btn sm" data-goto="${s.id}">前往${label(s)}</button>`;
    setStage(s.id);
  }

  /* ---------- 屬性檢查 ---------- */
  function attr() {
    const sv = store.get('attr', {}) || {};
    $('#attr').innerHTML = `<h3>巨人之血屬性檢查</h3><p class="tiny">輸入角色面板的數字，看哪些裝得上。勾選巨人之血，劍的需求會自動乘三。</p>
      <div class="sc-in" style="grid-template-columns:1fr 1fr"><label class="field"><span>力量</span><input type="number" id="a-str" inputmode="numeric" min="0" max="999" placeholder="數字" value="${esc(sv.str ?? '')}"></label><label class="field"><span>敏捷</span><input type="number" id="a-dex" inputmode="numeric" min="0" max="999" placeholder="數字" value="${esc(sv.dex ?? '')}"></label></div>
      <label class="tick"><input type="checkbox" id="a-giant"${sv.giant ? ' checked' : ''}><span>已點巨人之血</span></label>
      <div id="attr-out" aria-live="polite"></div>
      <details class="fold"><summary>力量不夠怎麼補</summary><div class="fold-body">${list(D.attr.tips)}</div></details>`;
    attrOut();
  }
  function attrOut() {
    const v = {}, bad = [];
    [['str', '力量'], ['dex', '敏捷']].forEach(([k, n]) => {
      const el = $('#a-' + k), x = M.boundedInteger(el.value, 0, 999), err = el.validity.badInput || (el.value.trim() !== '' && x === null);
      el.setAttribute('aria-invalid', String(err)); if (err) bad.push(n); v[k] = err ? null : x;
    });
    const giant = $('#a-giant').checked;
    store.set('attr', { str: v.str, dex: v.dex, giant });
    const out = $('#attr-out');
    if (bad.length) { out.innerHTML = `<p class="sc-sum bad">${bad.join('、')}請輸入 0～999 的整數。</p>`; return; }
    if (v.str === null || v.dex === null) { out.innerHTML = '<p class="tiny">兩格都填，就會立刻對照。</p>'; return; }
    const rows = D.attr.items.map(it => { const n = M.need(it, giant); return { it, n, s: Math.max(0, n.str - v.str), d: Math.max(0, n.dex - v.dex) }; }).sort((a, b) => (a.n.str + a.n.dex) - (b.n.str + b.n.dex));
    const short = rows.filter(r => r.s || r.d);
    out.innerHTML = `<p class="sc-sum ${short.length ? 'bad' : 'good'}">${short.length ? `有 ${short.length} 項還裝不上` : '全部裝得上'}</p><ul class="sc-list">${rows.map(r => {
      const g = [r.s ? `力量差 ${r.s}` : '', r.d ? `敏捷差 ${r.d}` : ''].filter(Boolean).join('、');
      return `<li class="${g ? 'bad' : 'good'}">${g ? `<b>${g}</b>　` : '✔ '}${esc(r.it.name)}（${r.n.str}/${r.n.dex}）</li>`;
    }).join('')}</ul>`;
  }

  /* ---------- 打擊計算器 ---------- */
  function strike() {
    $('#strike').innerHTML = `<h3>剔骨打擊計算器</h3><p class="tiny">點狂怒球，看一次能砍幾下。球數是這套最直接的傷害來源。</p>
      <div class="strike"><div><b id="orb-label"></b><div class="orbs" role="group" aria-label="狂怒球數量">${Array.from({ length: 8 }, (_, i) => `<button type="button" class="orb" data-orb="${i + 1}" aria-label="${i + 1} 顆狂怒球"></button>`).join('')}</div>
        <label class="tick"><input type="checkbox" id="k-q"><span>寶石品質：每球多打 1 次<span class="sub">品質詞條範圍是 0–1 次，以遊戲內顯示為準</span></span></label>
        <label class="tick"><input type="checkbox" id="k-dual"><span>雙持<span class="sub">兩把武器各自命中</span></span></label></div>
      <div><svg class="slashes" id="slashes" viewBox="0 0 400 190" role="img" aria-label="打擊示意圖"></svg>
        <div class="nums n3" style="margin-top:10px"><div><span>打擊次數</span><strong id="k-count"></strong></div><div><span>最後一擊威力</span><strong id="k-last"></strong></div><div><span>等於幾下普通</span><strong id="k-total"></strong></div></div></div></div>
      <p class="note" id="k-note"></p><p class="tiny">估算方式：每顆球 3 次打擊，之後每次比第一次多 5%，以線性累加計算；沒算擊殺送的額外打擊、暴擊和攻速。遊戲繁中寫「先前每有一次打擊，便造成 5% 更少傷害」是翻錯，英文原文是更多。</p>`;
    strikeOut();
  }
  function strikeOut() {
    const o = { extraPerCharge: $('#k-q').checked, dual: $('#k-dual').checked };
    const r = M.strikes(charges, o), n = M.strikes(charges + 1, o);
    document.querySelectorAll('.orb').forEach((b, i) => { b.classList.toggle('on', i < charges); b.setAttribute('aria-pressed', String(i + 1 === charges)); });
    $('#orb-label').textContent = `狂怒球 ${charges} 顆`;
    $('#k-count').textContent = r.count;
    $('#k-last').textContent = Math.round(r.last * 100) + '%';
    $('#k-total').textContent = r.total.toFixed(1);
    $('#k-note').textContent = `再多 1 顆球，整套傷害多 ${Math.round((n.total / r.total - 1) * 100)}%。${o.dual ? `雙持時實際命中 ${r.hits} 次。` : ''}`;
    let h = '<defs><linearGradient id="sg" x1="0" x2="1"><stop offset="0" stop-color="#8c48b6" stop-opacity=".1"/><stop offset=".6" stop-color="#d990ff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>';
    for (let i = 0; i < r.count; i++) {
      const t = r.count > 1 ? i / (r.count - 1) : 1, L = 48 + 62 * t, a = i * 137.5 % 180 - 90, x = 200 + Math.cos(i * 2.4) * (16 + i * 3.6), y = 95 + Math.sin(i * 2.4) * (9 + i * 1.35), w = 5 + 7 * t;
      h += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a * .45).toFixed(1)})"><path style="animation-delay:${i * 28}ms" d="M${-L} 0Q0 ${-26 - w} ${L} 0Q0 ${-26 + w} ${-L} 0z"/></g>`;
    }
    $('#slashes').innerHTML = h;
  }

  /* ---------- 階段 ---------- */
  function tabs() {
    $('#stage-tabs').style.setProperty('--n', D.stages.length);
    $('#stage-tabs').innerHTML = D.stages.map(s => `<button type="button" role="tab" class="stab" id="tab-${s.id}" data-stage="${s.id}" aria-controls="stage-view" aria-selected="${s.id === cur}" tabindex="${s.id === cur ? 0 : -1}"><b>${label(s)}</b>${esc(s.short)}<small></small></button>`).join('');
  }
  const skillCard = k => { const short = k.role.length <= 11; return Guide.skillCard({ name: k.name, icon: k.icon, en: k.en, tags: short ? [[k.role, 'acc']] : [], sup: k.sup, note: short ? '' : k.role }); };
  const gearCard = g => Guide.itemCard({
    slot: g.slot, icon: g.icon, name: g.name, sub: g.en, badge: srcTag(g.src), rarity: g.uniq ? 'unique' : /稀有/.test(g.name) ? 'rare' : 'base', mods: g.mods,
    actions: g.uniq ? `<button type="button" class="btn sm" data-copy="${esc(g.en)}">複製英文名</button>${link(D.meta.tradeBase, '開市集', 'btn sm mk')}` : ''
  });
  // 技能、裝備、天賦三區共用的階段選單，和「進度」的階段按鈕同步
  const picker = title => `<div class="stage-pick"><h3>${esc(title)}</h3><label>看哪個階段<select data-pick aria-label="${esc(title)}：選擇階段">${D.stages.map(x => `<option value="${x.id}"${x.id === cur ? ' selected' : ''}>${esc(label(x) + "・" + x.short)}</option>`).join('')}</select></label></div>`;
  const STAR_NOTE = `<b>路線怎麼來的：</b>大點、基石和珠寶插槽照 Nerotox 公開的 96 級配置（2026-12-21）。他沒公開先後順序，也沒列中間的小點，所以先點哪個、走哪條路是本站用最短路線排的${srcTag('infer')}。項鍊塗的「狂暴熊」不佔點數，沒有畫進去。`;
  function renderStage() {
    const s = stage();
    $('#stage-view').innerHTML = `<div class="panel stage-panel"><div class="stage-head">${tag(label(s), 'gold')}<h3>${ph(s.title)}</h3></div>
      <p class="muted">這階段先做這 3 件事</p>
      <ol class="top3">${s.top3.map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="note" style="margin-top:12px">${srcTag(s.note[0]).replace('src-tag', 'src-tag n0')} ${esc(s.note[1])}</p></div>
      <div class="card"><h3>過關清單</h3><p class="muted" id="stage-count"></p><ul class="checks two">${s.checks.map((c, i) => `<li><button type="button" class="ck" role="checkbox" aria-checked="${!!checks[cid(s, i)]}" data-ck="${cid(s, i)}"><span>${esc(c)}</span></button></li>`).join('')}</ul></div>`;
    const index = D.stages.indexOf(s);
    $('#stage-skills').innerHTML = `<div class="panel">${picker('技能與輔助')}<p class="tiny">點名稱可以複製繁中名稱。${index >= 4 ? "沒列出的技能沿用上一階段。" : ""}</p>${s.spirit ? `<p class="note"><b>精魂夠不夠：</b>${esc(s.spirit)}</p>` : ''}<div class="grid skills">${s.skills.map(skillCard).join('')}</div></div>`;
    $('#stage-gear').innerHTML = `<div class="panel">${picker('裝備重點')}<p class="tiny">國際服市集請用英文名搜尋。</p><div class="grid ${s.gear.length > 2 ? 'g3' : 'g2'}">${s.gear.map(gearCard).join('')}</div></div>`;
    star = star || TreePanel($('#stage-star'), { build: 'eviscerate', routes: [[0], [1], [2], [3], [4], [5]], note: STAR_NOTE });
    star.stage(D.stages.indexOf(s), picker('天賦星盤'));
    $('#stage-passive').innerHTML = `<div class="panel">${picker('天賦怎麼點')}${list(s.passive)}</div>`;
    $('#hero-next-text').textContent = s.next;
    $('#hero-next-go').textContent = '前往' + label(s); $('#hero-next-go').dataset.goto = s.id;
    progress();
    if (me) me.update();
  }
  function setStage(id, focus) {
    if (!D.stages.some(s => s.id === id)) return;
    cur = id; store.set('stage', id);
    document.querySelectorAll('.stab').forEach(b => { const on = b.dataset.stage === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    renderStage();
    if (focus) document.getElementById('tab-' + id).focus();
  }

  // 換階段後重畫內容，但畫面和焦點留在原本那一區
  function pickStage(sel) {
    // 天賦區有兩個選單（星盤、文字），換完要回到剛剛按的那一個
    const all = () => [...document.querySelectorAll('#' + host + ' [data-pick]')], host = sel.closest('section').id, k = all().indexOf(sel), y = sel.getBoundingClientRect().top;
    setStage(sel.value);
    const now = all()[k];
    window.scrollBy({ top: now.getBoundingClientRect().top - y, behavior: 'instant' });
    now.focus({ preventScroll: true });
  }

  /* ---------- 連招、裝備、比較、數據、出處 ---------- */
  function steps() {
    $('#steps4').innerHTML = D.combo.boss.map((s, i) => `<button type="button" class="step${i === step ? ' on' : ''}" data-step="${i}" aria-pressed="${i === step}"><span class="num">${i + 1}</span><span><strong>${esc(s.title)}</strong>${esc(s.text)}</span></button>`).join('');
  }
  function rest() {
    const c = D.combo, g = D.gear, u = D.usage;
    $('#combo-view').innerHTML = `<div class="panel"><h3>${ph(c.map.title)}</h3><ol class="top3">${c.map.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div><div class="panel"><h3>打王：四步一輪</h3><div class="steps4" id="steps4"></div>${list(c.tips)}</div>`;
    steps();
    $('#gear-view').innerHTML = `<div class="panel"><p class="muted">匯率：${esc(g.rate)}</p><div class="grid g2">${g.steps.map((x, i) => {
      const s = D.stages.find(y => y.id === x.stage);
      return `<div class="price"><div class="price-top"><b>${i + 1}．${esc(x.item)}</b>${tag(label(s), 'gold')}</div><span class="price-v">${esc(x.price)}</span><p class="tiny">${esc(x.why)}</p><div><button type="button" class="btn sm" data-copy="${esc(x.en)}">複製英文名</button></div></div>`;
    }).join('')}</div><div class="verdict"><h4>預算抓多少</h4><p>${esc(g.sum)}</p></div><p class="tiny" style="margin-top:10px">${esc(g.note)}</p></div>`;
    $('#compare-view').innerHTML = '<div id="compare-cards"></div><p class="note">每一套都是夏烏拉侍僧。先用冰霜射擊開荒，存到幾顆神聖石再轉剔骨，最省事。</p>';
    Guide.compare($('#compare-cards'), 'eviscerate');
    $('#data-view').innerHTML = `<div class="panel"><div class="nums n3">${D.meta.kpi.map(k => `<div><span>${esc(k[1])}</span><strong>${esc(k[0])}</strong></div>`).join('')}</div><p class="muted">${esc(u.base)}</p><div class="grid g2">${u.groups.map(x => `<div><h4>${esc(x.title)}</h4><div class="usage">${x.rows.map(r => `<div class="u-row"><span>${esc(r[0])}</span><strong>${r[1]}%</strong><div class="u-bar"><i style="width:${r[1]}%"></i></div></div>`).join('')}</div></div>`).join('')}</div></div>
      <h4 class="role-h">三隻範例角色</h4><div class="grid g3">${D.samples.map(x => `<div class="card sample"><h3>${esc(x.name)}</h3>${tag(x.tag, 'ice')}${x.lv ? tag(x.lv + ' 級', 'gold') : ''}<dl>${x.stats.map(y => `<div><dt>${esc(y[0])}</dt><dd>${esc(y[1])}</dd></div>`).join('')}</dl><p class="tiny">${esc(x.text)}</p>${link(x.url, /youtube/.test(x.url) ? '看影片' : '看完整配置（即時配置可能改變）')}</div>`).join('')}</div>`;
    $('#foot-view').innerHTML = `<h2 class="sec-h">資料出處</h2><div class="grid g2 src">${D.sources.map(x => `<div class="card"><b>${esc(x.label)}</b><p class="tiny">${esc(x.text)}</p>${link(x.url, '開啟來源')}</div>`).join('')}</div><p class="tiny" style="margin-top:14px">${esc(D.sourceNote)}</p><p class="tiny">主視覺與圖示為本站自製。標題字型依<a href="../../assets/OFL.txt" target="_blank" rel="noopener">開放字型授權</a>使用。非官方玩家整理，勾選進度只存在你的瀏覽器。</p>`;
  }

  /* ---------- 跟你的角色比（共用元件 char-panel.js）---------- */
  function character() {
    me = CharPanel($('#me'), {
      build: 'eviscerate', label: i => label(D.stages[i]), stage: () => D.stages.indexOf(stage()), go: i => setStage(D.stages[i].id), star: () => star,
      stages: D.stages.map((s, i) => ({ short: s.short, skills: s.skills, gear: s.gear, wear: s.wear, more: s.more, checks: s.checks.map((text, k) => ({ text, auto: s.auto[k] })), route: i })),
      facts: ch => ch.stats && ch.stats.frenzy !== null ? [['狂怒球', ch.stats.frenzy + ' 顆']] : [],
      tick: list => { list.forEach(i => { checks[cid(stage(), i)] = true; }); store.set('checks', checks); renderStage(); },
      fill: ch => {
        const ok = (...rule) => CharCode.judge(ch, rule).ok, set = (id, v) => { $(id).value = v; };
        const giant = ok('node', '巨人之血') || ok('uniq', '血肉坩堝'), swords = CharCode.wearing(ch, '主手＋副手').filter(x => /劍/.test(x.baseZh || '')).length;
        set('#f-lv', [41, 65, 75, 90].filter(n => ch.level >= n).length);
        set('#f-sword', giant && swords > 1 ? 3 : ok('uniq', '艾格納') ? 2 : swords ? 1 : 0);
        set('#f-ring', ok('uniq', '原罪') ? 1 : 0);
        if (ch.stats) { set('#a-str', ch.stats.str ?? ''); set('#a-dex', ch.stats.dex ?? ''); $('#a-giant').checked = giant; attrOut(); }
        if (ch.stats && ch.stats.frenzy) { charges = Math.min(8, Math.max(1, ch.stats.frenzy)); strikeOut(); }
        runFinder();
      }
    });
  }

  /* ---------- 互動 ---------- */
  let timer;
  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => e.classList.remove('show'), 1600); }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) {
      const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* 不支援 */ } a.remove();
      if (!ok) { toast('無法自動複製，請手動選取'); return; }
    }
    toast('已複製：' + t);
  }
  document.addEventListener('click', e => {
    if (!D) return;
    if (e.target.closest('#finder-go')) { runFinder(); return; }
    const el = e.target.closest('[data-copy],[data-ck],[data-stage],[data-step],[data-goto],[data-orb]');
    if (!el) return;
    const d = el.dataset;
    if (d.copy) copy(d.copy);
    else if (d.ck) { if (checks[d.ck]) delete checks[d.ck]; else checks[d.ck] = true; store.set('checks', checks); el.setAttribute('aria-checked', String(!!checks[d.ck])); progress(); }
    else if (d.stage) setStage(d.stage);
    else if (d.orb) { charges = +d.orb; strikeOut(); }
    else if (d.step) { step = +d.step; steps(); $(`[data-step="${step}"]`).focus(); }
    else if (d.goto) { setStage(d.goto); $('#stages').scrollIntoView(); $('#stage-view').focus({ preventScroll: true }); }
  });
  const field = e => { if (!D) return; if (e.target.matches('[data-pick]')) { if (e.type === 'change') pickStage(e.target); return; } if (!e.target.id) return; if (e.target.id.startsWith('a-')) attrOut(); else if (e.type === 'change' && e.target.id.startsWith('k-')) strikeOut(); };
  document.addEventListener('input', field); document.addEventListener('change', field);
  document.addEventListener('keydown', e => {
    if (!D || !e.target.classList || !e.target.classList.contains('stab')) return;
    const ids = D.stages.map(s => s.id), i = ids.indexOf(e.target.dataset.stage);
    const m = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 };
    if (!(e.key in m)) return;
    e.preventDefault(); setStage(ids[(m[e.key] + ids.length) % ids.length], true);
  });

  fetch('./assets/build_data.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
    D = d; const sv = store.get('stage', null); cur = D.stages.some(s => s.id === sv) ? sv : D.stages[0].id;
    hero(); finder(); attr(); strike(); tabs(); renderStage(); rest();
    try { character(); } catch (e) { console.error(e); $('#me').hidden = true; } // 舊瀏覽器不支援時只收起這一塊
    if (location.hash.length > 1) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView(); } }
  }).catch(() => {
    const el = $('#load-error'); el.hidden = false;
    el.innerHTML = '<h2>攻略資料載入失敗</h2><p>請檢查網路連線後重新整理。</p><button type="button" class="btn" onclick="location.reload()">重新整理</button>';
  });
})();
