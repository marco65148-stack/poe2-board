/* 僧侶・夏烏拉侍僧 冰霜射擊攻略頁：首屏資料來自 ./assets/build_data.json，下方區塊資料（比較表、價格、版本、裝備總表、影片章節）捲到附近或閒置時才載入 ./assets/extras.json */
(() => {
  'use strict';
  // 單獨開啟時 index.html 已導向外殼，不必再讀資料
  if (document.documentElement.classList.contains('redirecting')) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ph = Guide.phrase; // 標題用：換行時不把詞切開
  const NUM = '一二三四五六七八九';
  const KS = 'chayulaIceShot.stage', KC = 'chayulaIceShot.checks', KF = 'chayulaIceShot.finder', KT = 'chayulaIceShot.stats';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無痕模式等情況無法保存，忽略 */ } }
  };
  let D, cur, star, me, step = 0, mapFilter = 'all', extrasP = null, extrasDone = false;
  const savedChecks = store.get(KC, {});
  const checks = Object.create(null);
  if (savedChecks && typeof savedChecks === 'object' && !Array.isArray(savedChecks)) {
    Object.keys(savedChecks).forEach(k => { if (savedChecks[k] === true) checks[k] = true; });
  }
  const EXTRA_IDS = ['compare', 'compare-view', 'gear', 'gear-view', 'prices', 'stat-view', 'patch', 'sources'];

  /* ---------- 小工具 ---------- */
  const list = (a, tag = 'ul', cls = '') => a && a.length ? `<${tag}${cls ? ` class="${cls}"` : ''}>${a.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>` : '';
  const link = (url, label, cls = 'btn sm mk') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const tag = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;
  const card = (title, body, cls = '') => `<div class="card ${cls}">${title ? `<h3>${ph(title)}</h3>` : ''}${body}</div>`;
  const ck = (id, text) => `<li><button type="button" class="ck" role="checkbox" aria-checked="${!!checks[id]}" data-ck="${esc(id)}"><span>${esc(text)}</span></button></li>`;
  const stageLabel = s => `階段${NUM[s.index - 1]}`;
  const hlNum = t => esc(t).replace(/(\d+(?:\.\d+)?\s?(?:敏捷|點|級|項|%))/g, '<b class="hl">$1</b>');
  const fmt = n => String(Math.round(n * 100) / 100);

  // cols: [標題, 欄位名或取值函式]；cellCls 可回傳儲存格類別
  function table(cols, rows, opt = {}) {
    const head = cols.map(c => `<th scope="col">${esc(c[0])}</th>`).join('');
    const body = rows.map((r, i) => `<tr>${cols.map((c, j) => {
      const v = typeof c[1] === 'function' ? c[1](r, i) : r[c[1]];
      const cls = opt.cellCls ? opt.cellCls(r, j) : '';
      return `<td data-label="${esc(c[0])}"${cls ? ` class="${cls}"` : ''}>${esc(v)}</td>`;
    }).join('')}</tr>`).join('');
    const tcls = [opt.plain ? '' : 'rsp', opt.cls || ''].join(' ').trim();
    // 手機版變卡片時，左欄寬度跟著最長的欄名走
    const lw = Math.max(...cols.slice(1).map(c => c[0].length)) * 0.92 + 0.3;
    return `<div class="tbl-wrap"><table${tcls ? ` class="${tcls}" style="--lw:${lw.toFixed(2)}em"` : ''}><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  /* ---------- 進度 ---------- */
  const stageDone = s => s.checklist.filter(c => checks[c.id]).length;
  function updateProgress() {
    const all = D.stages.flatMap(s => s.checklist);
    const done = all.filter(c => checks[c.id]).length;
    const pct = all.length ? Math.round(done / all.length * 100) : 0;
    $('#total-count').textContent = `${done}／${all.length}　${pct}%`;
    const bar = $('#total-bar');
    bar.setAttribute('aria-valuenow', pct);
    bar.firstElementChild.style.width = pct + '%';
    D.stages.forEach(s => {
      const b = document.getElementById('tab-' + s.id);
      if (!b) return;
      const n = stageDone(s), t = s.checklist.length;
      b.querySelector('small').textContent = n === t ? `完成 ${n}／${t}` : `${n}／${t}`;
      b.style.setProperty('--p', n / t * 100 + '%');
      b.classList.toggle('done', n === t);
    });
    const sc = $('#stage-count');
    if (sc) { const s = getStage(); sc.textContent = `已完成 ${stageDone(s)}／${s.checklist.length}`; }
  }

  /* ---------- 頁首與置頂防雷 ---------- */
  function renderHero() {
    const m = D.meta;
    document.title = `${m.title}｜流亡黯道 2`;
    $('#hero-class').innerHTML = Guide.icon('iceshot') + esc(m.classAscendancy);
    Guide.kpis($('#hero-kpi'), 'ice-shot');
    Guide.compare($('#compare-cards'), 'ice-shot');
    $('#hero-sub').textContent = m.subtitle;
    $('#hero-meta').innerHTML = tag(m.version, 'gold') + tag('資料更新 ' + m.dataDate, 'ice') + tag(`${D.stages.length} 個階段`) + '<span class="tag amber" data-me-tag>固定攻略・可以貼角色來比</span>';
    $('#hero-source').innerHTML = '攻略來源：<a href="#sources">查看資料出處</a>';
    updateHeroNext();
    $('#warn-list').innerHTML = (D.topWarnings || []).map((w, i) => `<li class="wcard"><span class="wnum" aria-hidden="true">${i + 1}</span><div><b>${ph(w.title)}</b><p>${esc(w.text)}</p></div></li>`).join('');
    $('#quick-body').innerHTML = `<ol class="qs">${D.quickSummary.map(q => `<li>${esc(q.text)}</li>`).join('')}</ol>`;

    const a = D.ascendancySwitchGuide, sk = a.skipOption;
    $('#asc-body').innerHTML = `
      <p class="warn">先準備金幣：${esc(a.goldNeeded)}</p>
      <dl class="kv"><div><dt>地點</dt><dd>${esc(a.where)}</dd></div></dl>
      <h4>為什麼先點武聖</h4><p>${esc(a.whyMartialFirst)}</p>
      <h4>換昇華步驟</h4><ol class="checks">${a.steps.map(s => ck(s.id, s.text)).join('')}</ol>
      <h4>四次昇華順序</h4>${table([['次序', 'order'], ['選擇', 'pick'], ['時機', 'when']], a.ascendancyOrder)}
      <h4>紫炎與激怒</h4>${list(a.purpleFlameAndEmbitter)}
      <h4>${ph(sk.title)}</h4>${table([['比較', 'aspect'], ['先點武聖', 'martialFirst'], ['直接夏烏拉', 'chayulaFirst']], sk.rows)}
      <p class="note">${esc(sk.note)}</p>
      <p class="tiny">${esc(a.ruleNote)}</p>`;
  }

  function updateHeroNext() {
    const s = getStage();
    if (!s) { $('#hero-next').hidden = true; return; }
    $('#hero-next').hidden = false;
    $('#hero-next-text').textContent = (D.stageFinder.next || {})[s.id] || s.top3Actions[0] || '';
    $('#hero-next-go').dataset.goto = s.id;
    $('#hero-next-go').textContent = '前往' + stageLabel(s);
  }

  /* ---------- 懶人工具：現在階段判斷器 ---------- */
  function renderFinder() {
    const f = D.stageFinder, saved = store.get(KF, {}) || {};
    $('#stage-finder').innerHTML = `<h3>${ph(f.title)}</h3><p class="tiny">${esc(f.intro)}</p>
      <div class="fq">${f.questions.map(q => `<label class="field"><span>${esc(q.label)}</span><select id="finder-${q.id}">${q.options.map((o, i) => `<option value="${i}"${+saved[q.id] === i ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`).join('')}</div>
      <button type="button" class="btn gold" id="finder-go">看我現在該看哪一階段</button>
      <div id="finder-result" class="finder-result" aria-live="polite"></div>`;
  }
  function runFinder(quiet) { // quiet：貼角色代碼時自動算，畫面不要跳走
    const f = D.stageFinder, ans = {};
    f.questions.forEach(q => { ans[q.id] = +$('#finder-' + q.id).value; });
    store.set(KF, ans);
    const r = f.rules.find(x => Object.keys(x).filter(k => Array.isArray(x[k])).every(k => x[k].includes(ans[k]))) || { stage: D.stages[0].id };
    const s = D.stages.find(x => x.id === r.stage) || D.stages[0];
    $('#finder-result').innerHTML = `<p><b>你現在適合看：</b>${tag(stageLabel(s), 'gold')}<b>${esc(s.title)}</b></p>
      ${r.tip ? `<p class="note">${esc(r.tip)}</p>` : ''}<p>${esc((f.next || {})[s.id] || '')}</p>
      <p class="tiny">已幫你切到下方「九階段養成」的${stageLabel(s)}。</p>`;
    setStage(s.id);
    if (quiet) return;
    $('#stages').scrollIntoView();
    $('#stage-view').focus({ preventScroll: true });
  }

  /* ---------- 懶人工具：屬性／精魂缺口檢查 ---------- */
  const SC = [['力量', 'str'], ['敏捷', 'dex'], ['智慧', 'int'], ['精魂', 'spirit']];
  function renderStatCheck() {
    const c = D.statCheck, saved = store.get(KT, {}) || {};
    $('#stat-check').innerHTML = `<h3>${ph(c.title)}</h3><p class="tiny">${esc(c.intro)}</p>
      <div class="sc-in">${SC.map(([n, k]) => `<label class="field"><span>${n}</span><input type="number" id="sc-${k}" data-sc="${k}" inputmode="numeric" min="0" max="999" placeholder="數字" value="${esc(saved[k] ?? '')}"></label>`).join('')}</div>
      <div id="sc-result" class="sc-result" aria-live="polite"></div>
      <details class="fold"><summary>魔力不夠怎麼辦</summary><div class="fold-body">${list(c.manaTips)}</div></details>`;
    updateStatCheck();
  }
  function updateStatCheck() {
    const c = D.statCheck, vals = {}, saved = {}, invalid = [];
    SC.forEach(([n, k]) => {
      const el = $('#sc-' + k), v = el.value.trim();
      const nValue = Poe2IceMath.boundedInteger(v, 0, 999);
      const bad = el.validity.badInput || (v !== '' && nValue === null);
      el.setAttribute('aria-invalid', String(bad));
      if (bad) invalid.push(n);
      else if (nValue !== null) { vals[n] = nValue; saved[k] = v; }
    });
    store.set(KT, saved);
    const out = $('#sc-result');
    const alert = invalid.length ? '<p class="sc-sum bad">' + esc(invalid.join('、')) + '請輸入 0～999 的整數；其他有效欄位仍依輸入對照。</p>' : '';
    if (!Object.keys(vals).length) {
      out.innerHTML = alert || '<p class="tiny">填入任一數字，就會立刻對照門檻。</p>';
      return;
    }
    const rows = c.items.filter(it => it.stat in vals).map(it => ({ ...it, gap: Math.ceil(it.need - vals[it.stat]) }));
    const short = rows.filter(r => r.gap > 0).sort((a, b) => (!!a.ref - !!b.ref) || a.need - b.need);
    const fine = rows.filter(r => r.gap <= 0);
    out.innerHTML = alert + (short.length
      ? `<p class="sc-sum bad">有 ${short.length} 項不夠，從最上面先處理：</p>`
      : '<p class="sc-sum good">你填的數字目前都達標。</p>') +
      `<ul class="sc-list">${short.map(r => `<li class="bad"><b>${esc(r.stat)}差 ${r.gap} 點</b>　${esc(r.label)}（要 ${r.need}）${r.ref ? tag('參考', 'acc') : ''}<br><span class="tiny">${esc(r.fix)}</span></li>`).join('')}${fine.map(r => `<li class="good">✔ ${esc(r.stat)} ${r.need}：${esc(r.label)}，夠了</li>`).join('')}</ul>`;
  }

  /* ---------- 階段 ---------- */
  const getStage = () => D.stages.find(s => s.id === cur) || D.stages[0];
  function renderTabs() {
    $('#stage-tabs').style.setProperty('--n', D.stages.length);
    $('#stage-tabs').innerHTML = D.stages.map(s => `<button type="button" role="tab" class="stab" id="tab-${s.id}" data-stage="${s.id}" aria-controls="stage-view" aria-selected="${s.id === cur}" tabindex="${s.id === cur ? 0 : -1}"><b>${stageLabel(s)}</b>${esc(s.shortTitle)}<small></small></button>`).join('');
  }

  const ROLES = [['清圖', '清圖'], ['打王', '打王'], ['武器組二', '武器組二'], ['光環', '光環（精魂技能）'], ['輔助', '位移與功能技能']];
  const skillCard = k => Guide.skillCard({ name: k.name, tags: [[k.weaponSet, k.weaponSet === '通用' ? '' : 'acc']], sup: k.supports, note: k.socketNote });
  const gearCard = g => Guide.itemCard({
    slot: g.slot, name: g.target, rarity: g.isUnique ? 'unique' : /稀有/.test(g.target) ? 'rare' : 'base', mods: g.priorityMods,
    actions: `<button type="button" class="btn sm" data-copy="${esc(g.tradeSearchKeyword)}">複製名稱</button>${link(g.tradeUrl || D.meta.tradeBaseUrl, '開市集', 'btn sm mk')}`
  });

  // 技能、裝備、天賦三區共用的階段選單，和「進度」的階段按鈕同步
  const picker = title => `<div class="stage-pick"><h3>${esc(title)}</h3><label>看哪個階段<select data-pick aria-label="${esc(title)}：選擇階段">${D.stages.map(x => `<option value="${x.id}"${x.id === cur ? ' selected' : ''}>${esc(stageLabel(x) + "・" + x.shortTitle)}</option>`).join('')}</select></label></div>`;
  const STAR_NOTE = '<b>路線怎麼來的：</b>老E遊戲手記（2026-12-21）只給圖片，沒有可以匯入的天賦碼。這裡照他每一檔列的大點和小點數量，在官方天賦樹上還原，他寫的換點步驟也逐條對過。有 3 個小點（滿溢箭矢、閃避、閃避和能量護盾各 1）左右兩邊效果一樣，走哪邊都行。';
  function renderStage() {
    const s = getStage(), p = s.passiveAdjustment;
    const groups = ROLES.map(([r, label]) => {
      const ks = s.skills.filter(k => k.role === r);
      return ks.length ? `<h4 class="role-h">${esc(label)}</h4><div class="grid skills">${ks.map(skillCard).join('')}</div>` : '';
    }).join('');
    const extras = [
      s.gemCutOrder ? `<h4>寶石切割順序</h4>${table([['寶石', 'tier'], ['切什麼', 'cut']], s.gemCutOrder)}` : '',
      s.supportOrder ? `<h4>輔助加入順序</h4>${list(s.supportOrder, 'ol')}` : '',
      s.gemUpgradeOrder ? `<p><b>寶石升級順序：</b>${s.gemUpgradeOrder.map(esc).join(' → ')}</p>` : '',
      s.weaponSetSplit ? `<h4>武器組分配</h4><dl class="kv"><div><dt>組一</dt><dd>${esc(s.weaponSetSplit.set1.skills)}（天賦：${esc(s.weaponSetSplit.set1.passives)}）</dd></div><div><dt>組二</dt><dd>${esc(s.weaponSetSplit.set2.skills)}（天賦：${esc(s.weaponSetSplit.set2.passives)}）</dd></div><div><dt>精魂</dt><dd>${esc(s.weaponSetSplit.spirit)}</dd></div></dl>` : '',
      s.extraTips ? `<h4>小提醒</h4>${list(s.extraTips)}` : ''
    ].join('');

    $('#stage-view').innerHTML = `
    <div class="panel stage-panel">
      <div class="stage-head">${tag(stageLabel(s), 'gold')}<h3>${ph(s.title)}</h3><span class="muted">${esc(s.levelRange)}</span></div>
      <p class="muted">這階段先做這 3 件事</p>
      <ol class="top3">${s.top3Actions.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    </div>
    <div class="grid g2">
      ${card('能力值、精魂與門檻', `<dl class="kv">${s.thresholds.map(t => `<div><dt>${esc(t.type)}</dt><dd>${hlNum(t.text)}</dd></div>`).join('')}</dl>`)}
      ${card('過關清單', `<p class="muted" id="stage-count"></p><ul class="checks">${s.checklist.map(c => ck(c.id, c.text)).join('')}</ul>
        <button type="button" class="btn sm" data-reset="${s.id}" style="margin-top:8px">重設本階段</button>`)}
    </div>`;
    $('#stage-skills').innerHTML = `<div class="panel">
      ${picker('技能與輔助')}<p class="tiny">點技能名稱或輔助寶石即可複製繁中名稱。</p>
      ${groups}${extras}
      <details class="fold" style="margin-top:12px"><summary>插槽與品質提醒</summary><div class="fold-body">${list(D.gearUpgradeOrder.socketAndQuality)}</div></details>
    </div>`;
    $('#stage-gear').innerHTML = `<div class="panel">
      ${picker('裝備重點')}<p class="tiny">${esc(D.meta.tradeNotice)}</p>
      <div class="grid g3">${s.gearFocus.map(gearCard).join('')}</div>
    </div>`;
    // 每個階段對應 data/routes.json 裡的第幾條路線；第一階段分 1–14 級、15–26 級兩張圖
    star = star || TreePanel($('#stage-star'), { build: 'ice-shot', routes: [[0, 1], [2], [3], [4], [5], [6], [7], [8], [9]], note: STAR_NOTE });
    star.stage(D.stages.indexOf(s), picker('天賦星盤'));
    $('#stage-passive').innerHTML = `<div class="panel">${picker('天賦怎麼點')}
      <div class="grid g2"><div><h4>昇華</h4><p>${tag(s.ascendancy, 'acc')}</p>${s.ascendancyPoints.map(a => `<p><b>${esc(a.name)}</b>：${esc(a.note)}</p>`).join('')}
        <h4>核心大點</h4><dl class="kv">${p.keyNodes.map(n => `<div><dt>${esc(n.name)}</dt><dd>${esc(n.effect)}</dd></div>`).join('')}</dl></div>
      <div><h4>換到這檔怎麼改</h4><p>${p.needRespec ? tag('需要洗點', 'red') : tag('不用洗點', 'ok')}${tag(`洗點數 ${p.respecPoints}`, 'gold')}</p>
        <p class="muted">${esc(p.totalPoints)}</p>${list(p.steps, 'ol')}</div></div></div>`;
    updateProgress();
    if (me) me.update();
  }

  /* ---------- 跟你的角色比（共用元件 char-panel.js）---------- */
  function character() {
    me = CharPanel($('#me'), {
      build: 'ice-shot', label: i => stageLabel(D.stages[i]), stage: () => D.stages.indexOf(getStage()), go: i => setStage(D.stages[i].id), star: () => star,
      stages: D.stages.map((s, i) => ({ short: s.shortTitle, skills: s.skills.map(k => ({ name: k.name, sup: k.supports })), gear: s.gearFocus.map(g => ({ slot: g.slot, name: g.target, uniq: g.isUnique })), wear: s.wear, checks: s.checklist, route: i + 1 })),
      tick: list => { list.forEach(i => { checks[getStage().checklist[i].id] = true; }); store.set(KC, checks); renderStage(); },
      fill: ch => {
        const ok = (...rule) => CharCode.judge(ch, rule).ok, set = (id, v) => { $(id).value = v; };
        // 判斷器的等級選項：26、31、38、43 級各一檔，60 級算初入異界，80 級以上算後期
        set('#finder-lv', [26, 31, 38, 43, 60, 80].filter(n => ch.level >= n).length);
        set('#finder-asc', ch.asc && ch.asc.key === 'Monk3' ? 1 : 0);
        set('#finder-belt', ok('anysup', '阿茲里的共融') ? 3 : ok('uniq', '獵首') ? 2 : ok('uniq', '懦夫的遺產') ? 1 : 0);
        if (ch.stats) { SC.forEach(([, k]) => set('#sc-' + k, ch.stats[k] ?? '')); updateStatCheck(); }
        runFinder(true);
      }
    });
  }

  function setStage(id, focus) {
    if (!D.stages.some(s => s.id === id)) return;
    cur = id; store.set(KS, id);
    document.querySelectorAll('.stab').forEach(b => { const on = b.dataset.stage === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    renderStage(); renderBossVariants(); updateHeroNext();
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

  /* ---------- 打王與壓血計算器 ---------- */
  function renderBossVariants() {
    const el = $('#variants');
    if (!el) return;
    el.innerHTML = D.bossCombo.stageVariants.map(v => {
      const s = D.stages.find(x => x.id === v.stageId);
      return `<li${v.stageId === cur ? ' class="hl"' : ''}>${tag(s ? stageLabel(s) + ' ' + s.shortTitle : '', 'gold')}${esc(v.text)}</li>`;
    }).join('');
  }
  function renderSteps() {
    $('#steps4').innerHTML = D.bossCombo.steps.map((s, i) => `<button type="button" class="step${i === step ? ' on' : ''}" data-step="${i}" aria-pressed="${i === step}"><span class="num">${s.step}</span><span><strong>${esc(s.title)}</strong>${esc(s.text)}</span></button>`).join('');
  }
  function calcHtml(l) {
    const c = l.lowLifeCalc, qm = c.qualityMax || 20;
    return `<div class="calc">
      <div class="calc-in">
        <label for="ll-quality"><b>鬼魂之舞品質（0–${qm}）</b></label>
        <div class="q-row"><input type="range" id="ll-quality-range" min="0" max="${qm}" step="1" value="${qm}" aria-label="鬼魂之舞品質滑桿"><input type="number" id="ll-quality" min="0" max="${qm}" step="1" value="${qm}" inputmode="numeric"></div>
        ${c.supports.map(s => `<label class="tick"><input type="checkbox" id="ll-${esc(s.id)}" checked><span>${esc(s.name)}（+${s.extra}）</span></label>`).join('')}
        <p class="tiny">鬼魂之舞本身的 ${c.baseReservation} 固定算進去，不用勾。</p>
      </div>
      <div class="calc-out">
        <div class="nums"><div><span>保留生命</span><strong id="ll-reserved"></strong></div><div><span>剩餘生命</span><strong id="ll-remain"></strong></div></div>
        <div id="ll-status" class="lamp-box" data-ok="invalid" role="status" aria-live="polite"></div>
        <p class="tiny" id="ll-sum"></p>
        <p class="note">${esc(c.note)}</p>
      </div>
    </div>`;
  }
  function updateCalc() {
    const c = D.bossCombo.lowLifeToggle.lowLifeCalc, qm = c.qualityMax || 20;
    const input = $('#ll-quality');
    const q = Poe2IceMath.boundedInteger(input.value, 0, qm);
    const st = $('#ll-status');
    input.setAttribute('aria-invalid', String(q === null));
    if (q === null) {
      $('#ll-reserved').textContent = '—';
      $('#ll-remain').textContent = '—';
      st.dataset.ok = 'invalid';
      st.innerHTML = '<b>請輸入有效品質</b><small>品質必須是 0～' + qm + ' 的整數；暫不判定壓血。</small>';
      $('#ll-sum').textContent = '';
      return;
    }
    $('#ll-quality-range').value = q;
    const on = c.supports.filter(x => $('#ll-' + x.id).checked);
    const result = Poe2IceMath.lowLife(c, q, on.map(x => x.id));
    const { base, reserved, remain, ok } = result;
    $('#ll-reserved').textContent = fmt(reserved) + '%';
    $('#ll-remain').textContent = fmt(remain) + '%';
    st.dataset.ok = String(ok);
    st.innerHTML = '<span class="lamp" aria-hidden="true"></span><b>' + (ok ? '估算成功：貧血成立' : '估算失敗：壓不住') + '</b><small>剩餘 ' + fmt(remain) + '%，' + (ok ? '不高於' : '高於') + c.threshold + '%' + (ok ? '' : '，補齊輔助或降低品質再算一次') + '。請以實際遊戲面板確認。</small>';
    $('#ll-sum').textContent = '基礎保留總和 ' + base + ' ＝ 鬼魂之舞 ' + c.baseReservation + on.map(x => ' ＋ ' + x.name + ' ' + x.extra).join('') + '；品質 ' + q;
  }
  function renderBoss() {
    const b = D.bossCombo, w = b.weaponSet2Fire, m = b.mappingLoop, l = b.lowLifeToggle, t = l.lifeTable;
    const flow = b.steps.map(s => s.title).join(' → ');
    $('#boss-view').innerHTML = `
    <div class="panel">
      <h3>${ph('打王三連技：' + flow)}</h3>
      <p>${esc(b.principle)}</p><p class="tiny">點任一步驟可放大強調，四步一次看完。</p>
      <div class="steps4" id="steps4"></div>
      <div class="grid g2">
        <div><h4>凍住可以消耗幾次</h4>${table([['敵人', 'enemy'], ['次數', 'times']], b.freezeConsumeTable, { plain: true })}<p class="tiny">${esc(b.freezeConsumeNote)}</p></div>
        <div><h4>各階段開打順序</h4><ul class="req" id="variants"></ul></div>
      </div>
    </div>
    <div class="grid g2">
      ${card(m.title, list(m.steps, 'ol'))}
      ${card(w.title, `<p class="note">${esc(w.unlock)}</p>${list(w.howItWorks)}<h4>什麼時候切</h4>${list(w.whenToSwap)}<p class="tiny">${esc(w.caution)}</p>`)}
    </div>
    <div class="panel" id="lowlife">
      <h3>${ph(l.title + '：互動壓血計算器')}</h3>
      <p class="warn">${esc(l.warning)}</p><p>${esc(l.principle)}</p>
      ${calcHtml(l)}
      <div class="formula"><p class="tiny">估算依據：${esc(D.meta.version)} 攻略整理 ${esc(D.meta.dataDate)}；<a href="#sources">查看原始攻略與資料版本</a>。未計入其他裝備或天賦的保留效率、實際生命整數取整；不能取代遊戲面板。35% 門檻依遊戲 1.0.1 的繁中關鍵字說明，另見 <a href="https://poe2db.tw/us/Low_life" target="_blank" rel="noopener noreferrer">PoE2DB</a>。</p><p><b>公式：</b>${esc(l.formula)}</p><p>${esc(l.formulaBase)}</p>
        <ul class="fx">${l.formulaExamples.map(x => `<li class="${x.ok ? 'good' : 'bad'}">${esc(x.label)}：保留 ${esc(x.reserved)}，剩 ${esc(x.remain)}（${x.ok ? '過關' : '失敗'}）</li>`).join('')}</ul></div>
      <h4>壓血前確認</h4>
      <ul class="req">${l.requirements.map(r => `<li class="${r.critical ? 'crit' : ''}">${r.critical ? tag('缺一不可', 'red') : tag('確認', '')}${esc(r.text)}</li>`).join('')}</ul>
      <h4>剩餘生命 %（35 或以下才算壓住）</h4>
      <div class="tbl-wrap"><table class="fit"><thead><tr><th scope="col">鬼魂之舞<br>品質</th>${t.columns.map(c => `<th scope="col">${esc(c.replace('品質 ', ''))}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr><th scope="row">${ph(r.label)}<small>基礎保留 ${esc(r.base)}</small></th>${r.values.map((v, i) => `<td class="${r.ok[i] ? 'good' : 'bad'}">${esc(String(v).replace('%', ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="tiny">${esc(t.note)}</p>
      <h4>${ph(l.armourBreak.title)}</h4><p>${esc(l.armourBreak.text)}</p>
      <details class="fold"><summary>實機畫面算式核對</summary><div class="fold-body">${table([['畫面', 'screen'], ['算式', 'formula'], ['遊戲顯示', 'shown']], l.verification)}<p class="tiny">${esc(l.verificationNote)}</p></div></details>
    </div>`;
    renderSteps(); renderBossVariants(); updateCalc();
  }

  /* ---------- 轉職比較與版本（延後載入） ---------- */
  function renderCompare() {
    const c = D.comparisonWithPoison, p = D.patchNotes;
    $('#compare-view').innerHTML = `
    <div class="panel">
      <h3>${ph(c.title)}</h3><p>${esc(c.scenario)}</p><p class="tiny">${esc(c.sourceNote)}</p>
      ${table([['比較項目', 'aspect'], ['冰霜射擊', 'iceShot'], ['毒爆箭矢', 'poison']], c.dimensions, { cls: 'cmp' })}
      <div class="verdict"><h4>結論</h4><p>${esc(c.conclusion)}</p><p class="tiny">${esc(c.trialTip)}</p></div>
    </div>
    <div class="grid g3">
      ${card('什麼時候適合轉', list(c.bestTimeToSwitch))}
      ${card('可以直接沿用', list(c.reusable))}
      ${card('必須重買或重洗', list(c.mustRebuyOrReset))}
    </div>
    <div class="panel"><h3>轉職前 3 件必做檢查</h3><ul class="checks">${c.preSwitchChecks.map(x => ck(x.id, x.text)).join('')}</ul></div>
    ${p ? `<div class="panel" id="patch"><h3>${ph(p.title)}</h3><ul class="req">${p.items.map(i => `<li>${tag(i.tag, 'ice')}${i.text ? esc(i.text) : ''}${list(i.points)}</li>`).join('')}</ul></div>` : ''}`;
  }

  /* ---------- 裝備、價格與能力值（延後載入） ---------- */
  function renderGear() {
    const g = D.gearUpgradeOrder, cols = g.slotTableColumns;
    $('#gear-view').innerHTML = `
    <div class="panel">
      <h3>採購順序：從補抗性到畢業壓血</h3><p class="muted">${esc(g.note)}</p>
      <ol class="top3 col">${g.steps.map(u => {
        const st = D.stages.find(x => x.id === u.stageId);
        return `<li><div>${tag(u.budget, u.order === 1 ? 'red' : 'gold')}<b>${esc(u.item)}</b><br><span class="tiny">${esc(u.reason)}</span>${st ? `<br><button type="button" class="btn sm" data-goto="${st.id}" style="margin-top:6px">看${stageLabel(st)}：${esc(st.shortTitle)}</button>` : ''}</div></li>`;
      }).join('')}</ol>
      ${g.swapWarnings ? `<div class="swap"><h4>換裝防雷</h4>${list(g.swapWarnings)}</div>` : ''}
      <p class="note" style="margin-top:12px">${esc(g.bowPhysRule)}</p>
      <h4>各部位詞綴優先順序</h4>
      ${table([['部位', 'slot'], [cols.early, 'early'], [cols.t15, 't15'], [cols.late, 'late']], g.slotTable)}
    </div>`;
    const s = D.statAndManaGuide;
    $('#stat-view').innerHTML = `
    <div class="panel">
      <h3>能力值、精魂與魔力總表</h3>
      <p class="warn">${hlNum(s.headline)}</p><p class="tiny">${esc(s.dexNote)}</p>
      <h4>敏捷需求</h4>${table([['階段', 'stage'], ['需要', 'need'], ['自帶', 'have'], ['怎麼補', 'fix']], s.dexTable)}
      <h4>畢業 157 敏捷怎麼湊</h4>${list(s.final157, 'ol')}
      <h4>力量與智慧</h4>${table([['階段', 'stage'], ['力量', 'str'], ['智慧', 'int']], s.strIntTable)}
      <p class="tiny">${esc(s.strIntTableNote)}</p>${list(s.strIntTips)}
      <div class="grid g2">
        <div><h4>精魂</h4><p>${esc(s.spiritTotal)}</p>${table([['階段', 'stage'], ['開哪些', 'use'], ['合計', 'total']], s.spiritTable)}<p class="note">${esc(s.spiritNote)}</p></div>
        <div><h4>魔力</h4>${list(s.mana)}</div>
      </div>
    </div>`;
  }
  function renderPrices() {
    const p = D.priceSnapshot;
    const vc = v => /大坑/.test(v) ? 'red' : /壓血/.test(v) ? 'acc' : 'ok';
    $('#prices').innerHTML = `
      <h3>${ph(p.title)}</h3><p class="tag-row">${tag('歷史快照・非即時', 'amber')}${tag(p.dateRange, 'ice')}</p><p class="tiny">攻略整理時保留的價格區間，未附逐筆原始市集紀錄；不能視為即時行情或成交保證。<a href="#sources">查看來源與整理日期</a>。</p>
      <div class="grid g2">${p.items.map(i => `<div class="price">
        <div class="price-top"><b>${esc(i.name)}</b>${tag(i.verdict, vc(i.verdict))}</div>
        <span class="price-v">${esc(i.price)}</span><p class="tiny">${esc(i.note)}</p>
        <div><button type="button" class="btn sm" data-copy="${esc(i.name.replace(/（.*?）/g, ''))}">複製名稱</button></div></div>`).join('')}</div>
      <h4>省事購買順序</h4><ol class="buy">${p.buyOrder.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <p class="note">${esc(p.notice)}</p>`;
  }

  /* ---------- 地圖 ---------- */
  function renderMaps() {
    const m = D.mapModsAvoid;
    const items = [...m.danger.map(x => ({ ...x, lv: 'red' })), ...m.caution.map(x => ({ ...x, lv: 'amber' }))]
      .filter(x => mapFilter === 'all' || x.lv === mapFilter);
    const btn = (k, t) => `<button type="button" class="btn sm" data-filter="${k}" aria-pressed="${mapFilter === k}">${t}</button>`;
    $('#maps-view').innerHTML = `<div class="panel">
      <div class="filters" role="group" aria-label="篩選燈號">${btn('all', '全部')}${btn('red', '紅燈：絕對避開')}${btn('amber', '黃燈：盡量少打')}</div>
      <ul class="req">${items.map(x => `<li class="mod"><span class="light ${x.lv}" aria-hidden="true"></span><span>${tag(x.lv === 'red' ? '紅燈' : '黃燈', x.lv)}<b>${esc(x.mod)}</b><br><span class="tiny">${esc(x.reason)}</span></span></li>`).join('') || '<li>這個燈號目前沒有項目。</li>'}</ul>
      <p class="note">${esc(m.note)}</p></div>`;
  }

  /* ---------- 頁尾 ---------- */
  function renderFoot() {
    const m = D.meta, v = D.videoChapters;
    $('#foot-view').innerHTML = `
      <h2 class="sec-h">出處與影片章節</h2>
      <div class="grid g2 src">${m.sources.map(s => card('', `<b>${esc(s.label)}</b><p class="tiny">${esc(s.detail)}・更新 ${esc(s.updated)}</p>${link(s.url, s.id === 'laoe-video' ? '觀看影片' : s.id === 'laoe-doc' ? '看文字攻略' : '看配置頁')}`)).join('')}</div>
      <div class="panel">
        <h3>資料庫核對說明</h3><p>${hlNum(m.translationNotice)}</p>
        <p class="tiny">${esc(m.dataDateNote)}</p><p class="tiny">${esc(m.priceNotice)}</p>
      </div>
      ${v ? `<details class="fold"><summary>影片章節時間軸（共 ${v.length} 段）</summary><div class="fold-body">
        <ul class="chap">${v.map(c => `<li><a href="${esc(c.videoUrl)}" target="_blank" rel="noopener noreferrer" aria-label="在新分頁從 ${esc(c.time)} 播放：${esc(c.title)}"><time>${esc(c.time)}</time><span>${esc(c.title)}<br><span class="tiny">${esc(c.relatedLabel)}</span></span></a></li>`).join('')}</ul>
      </div></details>` : '<p class="tiny">影片章節時間軸載入中…</p>'}
      <p class="tiny" style="margin-top:16px">標題字型依開放字型授權條款使用：<a href="./assets/OFL.txt" target="_blank" rel="noopener">字型授權條款全文</a>。本站為玩家整理的非官方攻略，勾選進度只存在你自己的瀏覽器。</p>`;
  }

  /* ---------- 延後載入下方區塊資料 ---------- */
  function loadExtras() {
    if (extrasDone) return Promise.resolve();
    if (extrasP) return extrasP;
    extrasP = fetch('./assets/extras.json', { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(x => {
        Object.keys(x).forEach(k => {
          const a = D[k], b = x[k];
          D[k] = a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) ? Object.assign(a, b) : b;
        });
        extrasDone = true;
        renderCompare(); renderGear(); renderPrices(); renderFoot();
      })
      .catch(() => {
        extrasP = null;
        const err = '<p>這一區的資料暫時讀不到，請檢查網路連線。</p><button type="button" class="btn sm" data-retry="1">重新載入這一區</button>';
        $('#compare-view').innerHTML = `<div class="panel error">${err}</div>`;
        $('#gear-view').innerHTML = `<div class="panel error">${err}</div>`;
        $('#prices').innerHTML = err;
      });
    return extrasP;
  }
  window.guideLoadRest = loadExtras; // 外殼跳到下面的分類時，先叫它把剩下的內容載入
  function watchExtras() {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        if (es.some(e => e.isIntersecting)) { io.disconnect(); loadExtras(); }
      }, { rootMargin: '0px 0px 700px 0px' });
      ['#compare', '#gear', '#sources'].forEach(s => io.observe($(s)));
    }
    // 頁面載入完成後再等 3 秒、瀏覽器閒置時才補載，避免算進首屏
    const idle = () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => loadExtras(), { timeout: 4000 }) : loadExtras()), 3000);
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
  }
  const needsExtras = el => !extrasDone && EXTRA_IDS.some(id => { const s = document.getElementById(id); return s && (s === el || s.contains(el)); });
  function jumpTo(id) {
    const t = document.getElementById(id);
    if (!t) return;
    if (t.tagName === 'DETAILS') t.open = true;
    if (needsExtras(t)) loadExtras().then(() => { const n = document.getElementById(id); if (n) n.scrollIntoView(); });
    else t.scrollIntoView();
  }

  /* ---------- 互動 ---------- */
  let toastTimer;
  function toast(t) {
    const el = $('#toast');
    el.textContent = t; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) {
      const a = document.createElement('textarea');
      a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(a); a.select();
      try { document.execCommand('copy'); } catch (_) { toast('無法自動複製，請手動選取文字'); a.remove(); return; }
      a.remove();
    }
    toast(`已複製：${t}`);
  }

  document.addEventListener('click', e => {
    if (!D) return;
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href').length > 1) {
      const id = a.getAttribute('href').slice(1), t = document.getElementById(id);
      if (t && needsExtras(t)) {
        e.preventDefault();
        history.replaceState(null, '', '#' + id);
        jumpTo(id);
      }
      return;
    }
    if (e.target.closest('#finder-go')) { runFinder(); return; }
    const el = e.target.closest('[data-copy],[data-ck],[data-stage],[data-step],[data-filter],[data-goto],[data-reset],[data-retry]');
    if (!el) return;
    const d = el.dataset;
    if (d.copy) copy(d.copy);
    else if (d.ck) {
      checks[d.ck] = !checks[d.ck];
      if (!checks[d.ck]) delete checks[d.ck];
      store.set(KC, checks);
      el.setAttribute('aria-checked', !!checks[d.ck]);
      updateProgress();
    } else if (d.stage) setStage(d.stage);
    else if (d.step) { step = +d.step; renderSteps(); document.querySelector(`[data-step="${step}"]`).focus(); }
    else if (d.filter) { mapFilter = d.filter; renderMaps(); document.querySelector(`[data-filter="${mapFilter}"]`).focus(); }
    else if (d.goto) { setStage(d.goto); $('#stages').scrollIntoView(); $('#stage-view').focus({ preventScroll: true }); }
    else if (d.retry) loadExtras();
    else if (d.reset) {
      const s = D.stages.find(x => x.id === d.reset);
      if (!s || !confirm(`確定要清除「${s.title}」的所有勾選嗎？`)) return;
      s.checklist.forEach(c => delete checks[c.id]);
      store.set(KC, checks); renderStage(); toast('本階段勾選已重設');
    }
  });
  function onField(e) {
    if (!D) return;
    const t = e.target;
    if (t.matches && t.matches('[data-pick]')) { if (e.type === 'change') pickStage(t); return; }
    if (t.id === 'll-quality-range') { $('#ll-quality').value = t.value; updateCalc(); }
    else if (t.id === 'll-quality') {
      updateCalc();
    } else if (t.id && t.id.startsWith('ll-')) updateCalc();
    else if (t.dataset && t.dataset.sc) updateStatCheck();
  }
  document.addEventListener('input', onField);
  document.addEventListener('change', onField);
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (!D || !t.classList || !t.classList.contains('stab')) return;
    const ids = D.stages.map(s => s.id), i = ids.indexOf(t.dataset.stage);
    const map = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 };
    if (!(e.key in map)) return;
    e.preventDefault();
    setStage(ids[(map[e.key] + ids.length) % ids.length], true);
  });

  /* ---------- 載入 ---------- */
  function fail() {
    $('#hero-class').textContent = '資料載入失敗';
    const el = $('#load-error');
    el.hidden = false;
    el.innerHTML = '<h2>攻略資料載入失敗</h2><p>暫時讀不到攻略資料，所以下方內容無法顯示。請檢查網路連線後重新整理頁面。</p><p class="tiny">如果你是直接用檔案總管雙擊開啟本頁，瀏覽器會擋下資料讀取，請改用網頁伺服器或線上網址開啟。</p><button type="button" class="btn" onclick="location.reload()">重新整理</button>';
  }
  fetch('./assets/build_data.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      D = data;
      const saved = store.get(KS, null);
      cur = D.stages.some(s => s.id === saved) ? saved : D.stages[0].id;
      renderHero(); renderFinder(); renderStatCheck(); renderTabs(); renderBoss(); renderStage(); renderMaps(); renderFoot();
    try { character(); } catch (e) { console.error(e); $('#me').hidden = true; } // 舊瀏覽器不支援時只收起這一塊
      watchExtras();
      if (location.hash.length > 1) jumpTo(decodeURIComponent(location.hash.slice(1)));
    })
    .catch(fail);
})();
