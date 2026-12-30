/* 冰炎龍捲流派頁：資料來自 build_data.json，計算在 loop-math.js。進度只存在瀏覽器，鍵名以 chayulaFrostflame 開頭。 */
(() => {
  'use strict';
  if (document.documentElement.classList.contains('redirecting')) return;
  const $ = s => document.querySelector(s);
  const M = Poe2LoopMath;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NUM = '一二三四五六', K = 'chayulaFrostflame.';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(K + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { /* 無痕模式無法保存 */ } }
  };
  let D, cur, star, me, step = 0;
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
    $('#hero-class').innerHTML = ico('twister') + '僧侶・夏烏拉侍僧';
    Guide.kpis($('#hero-kpi'), 'frostflame');
    $('#hero-meta').innerHTML = tag('核對版本 1.0.1', 'gold') + tag('價格快照 2026/12/18～26', 'ice') + tag('資料更新 ' + m.date, 'ice') + tag(D.stages.length + ' 個階段') + '<span class="tag amber" data-me-tag>固定攻略・可以貼角色來比</span>';
    $('#warn-list').innerHTML = D.warnings.map((w, i) => `<li class="wcard"><span class="wnum" aria-hidden="true">${i + 1}</span><div><b>${ph(w.title)}</b><p>${esc(w.text)}</p></div></li>`).join('');
    $('#how-view').innerHTML = `<div class="flow">${D.flow.map(f => `<div class="flow-n">${ico(f.icon)}<div><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div></div>`).join('<div class="flow-a" aria-hidden="true"></div>')}</div><p class="note">${esc(D.flowNote)}</p>`;
    $('#legend').innerHTML = `<span>${srcTag('data')}範例角色或遊戲資料</span><span>${srcTag('guide')}公開攻略或玩家回報</span><span>${srcTag('infer')}本站整理者判斷</span>`;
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
    if (i >= 2 && a.have < 1) { i = 1; tip = '等級夠了，但腰帶和手套還沒到位。兩件加起來不到 1 神聖石，先買這兩件。'; }
    else if (i >= 3 && a.have < 2) { i = 2; tip = '先補觸發法杖和倫達之風，循環才算成形，約 10 神聖石。'; }
    else if (i === 4 && a.have < 3) {
      if (a.div < 2) { i = 3; tip = '循環已經成形。先堆冷卻恢復和護盾，貴的東西等存到 50 神聖石再看。'; }
      else tip = a.div < 3 ? '下一件先買族裔輔助，挑當天最便宜的那顆。' : '預算夠了，可以開始找高階冰川親和的蒼白君主。';
    }
    else if (i === 4) { i = 5; tip = '大件都到手了，直接對照範例角色補最弱的一項。'; }
    const s = D.stages[i];
    $('#finder-result').innerHTML = `<p><b>你適合看：</b>${tag(label(s), 'gold')}<b>${esc(s.title)}</b></p>${tip ? `<p class="note">${esc(tip)}</p>` : ''}<button type="button" class="btn sm" data-goto="${s.id}">前往${label(s)}</button>`;
    setStage(s.id);
  }

  /* ---------- 屬性檢查 ---------- */
  const ATTRS = [['str', '力量'], ['dex', '敏捷'], ['int', '智慧']];
  function attr() {
    const sv = store.get('attr', {}) || {};
    $('#attr').innerHTML = `<h3>屬性檢查</h3><p class="tiny">輸入角色面板的數字，看哪些裝得上。</p>
      <div class="sc-in" style="grid-template-columns:repeat(3,minmax(0,1fr))">${ATTRS.map(([k, n]) => `<label class="field"><span>${n}</span><input type="number" id="a-${k}" inputmode="numeric" min="0" max="999" placeholder="數字" value="${esc(sv[k] ?? '')}"></label>`).join('')}</div>
      <div id="attr-out" aria-live="polite"></div>
      <details class="fold"><summary>屬性怎麼配</summary><div class="fold-body">${list(D.attr.tips)}</div></details>`;
    attrOut();
  }
  function attrOut() {
    const v = {}, bad = [];
    ATTRS.forEach(([k, n]) => {
      const el = $('#a-' + k), x = M.boundedInteger(el.value, 0, 999), err = el.validity.badInput || (el.value.trim() !== '' && x === null);
      el.setAttribute('aria-invalid', String(err)); if (err) bad.push(n); v[k] = err ? null : x;
    });
    store.set('attr', v);
    const out = $('#attr-out');
    if (bad.length) { out.innerHTML = `<p class="sc-sum bad">${bad.join('、')}請輸入 0～999 的整數。</p>`; return; }
    if (ATTRS.some(([k]) => v[k] === null)) { out.innerHTML = '<p class="tiny">三格都填，就會立刻對照。</p>'; return; }
    const rows = D.attr.items.map(it => ({ it, gap: M.short(it, v) })), lack = r => ATTRS.filter(([k]) => r.gap[k]).map(([k, n]) => `${n}差 ${r.gap[k]}`).join('、');
    const short = rows.filter(lack);
    out.innerHTML = `<p class="sc-sum ${short.length ? 'bad' : 'good'}">${short.length ? `有 ${short.length} 項還裝不上` : '全部裝得上'}</p><ul class="sc-list">${rows.map(r => {
      const g = lack(r), want = ATTRS.filter(([k]) => r.it[k]).map(([k, n]) => n + ' ' + r.it[k]).join('、');
      return `<li class="${g ? 'bad' : 'good'}">${g ? `<b>${g}</b>　` : '✔ '}${esc(r.it.name)}（${want}）</li>`;
    }).join('')}</ul>`;
  }

  /* ---------- 冷卻恢復計算器 ---------- */
  const SPAN = 10; // 時間軸畫幾秒
  let have, more;
  function cdr() {
    const known = D.cdr.items.map(x => x.id), sv = store.get('cdr', null);
    have = new Set(sv && Array.isArray(sv.on) ? sv.on.filter(x => known.includes(x)) : known.filter(x => x !== 'khatal'));
    more = sv && Number.isInteger(sv.more) ? sv.more : 0;
    $('#cdr').innerHTML = `<h3>冷卻恢復計算器</h3><p class="tiny">點一下切換有沒有這一件，看整套循環變多快。一開始是範例角色的狀態。</p>
      <div class="cdr"><div><div class="cds" role="group" aria-label="冷卻恢復來源">${D.cdr.items.map(x => `<button type="button" class="cd" data-cd="${x.id}"><span>${ph(x.name)}<small>${esc(x.sub)}</small></span><b>+${x.v}%</b></button>`).join('')}</div>
        <label class="field cd-more"><span>身上其他冷卻恢復（%）</span><input type="number" id="k-more" inputmode="numeric" min="0" max="300" placeholder="沒有就空著" value="${more || ''}"></label></div>
      <div><b class="cd-sum" id="cd-sum" aria-live="polite"></b>
        <div class="beats" id="beats" role="img"></div>
        <div class="nums n3" style="margin-top:12px"><div><span>龍捲</span><strong id="k-tornado"></strong></div><div><span>旋風一輪</span><strong id="k-gale"></strong></div><div><span>元素解放</span><strong id="k-burst"></strong></div></div></div></div>
      <p class="note" id="k-note"></p><p class="tiny">${esc(D.cdr.note)} 旋風要裝倫達之風才有。同一輪旋風對同一個目標最多每 0.66 秒命中一次。這裡的秒數是施放間隔，不是命中次數。元素解放的秒數是最快值，兩個來源各算各的，要有點燃可以吃才會炸。</p>`;
    cdrOut();
  }
  const sec = n => (n >= 1.95 ? n.toFixed(1) : n.toFixed(2)) + ' 秒';
  function cdrOut() {
    const el = $('#k-more'), extra = M.boundedInteger(el.value, 0, 300), err = el.validity.badInput || (el.value.trim() !== '' && extra === null);
    el.setAttribute('aria-invalid', String(err)); if (!err) more = extra || 0;
    store.set('cdr', { on: [...have], more });
    const sum = D.cdr.items.reduce((n, x) => n + (have.has(x.id) ? x.v : 0), 0) + more, r = M.loop(sum), n = M.loop(sum + 10);
    document.querySelectorAll('.cd').forEach(b => b.setAttribute('aria-pressed', String(have.has(b.dataset.cd))));
    $('#cd-sum').textContent = `冷卻恢復 +${sum}%`;
    $('#k-tornado').textContent = sec(r.tornado); $('#k-gale').textContent = sec(r.gale); $('#k-burst').textContent = sec(r.burst);
    const gain = +((n.speed / r.speed - 1) * 100).toFixed(1);
    $('#k-note').textContent = err ? '其他冷卻恢復請輸入 0～300 的整數。' : sum === 0 ? '現在是技能說明上的原速。先拿阿杜拉之冠，一件就能快三成到一半。'
      : `整套變 ${+r.speed.toFixed(2)} 倍快。再多 10%，會再快 ${gain}%${sum >= 100 ? '，越堆越不划算' : ''}。範例角色停在 150%，撿滿火焰到 190%。`;
    const rows = [['tornado', '龍捲', ico('twister')], ['gale', '旋風', ''], ['burst', '爆炸', '']].map(([k, name, icon]) => {
      const at = M.beats(r[k], SPAN);
      return `<div class="beat ${k}"><span>${name}</span><div>${at.map((t, i) => `<i style="left:${(t / SPAN * 100).toFixed(2)}%;animation-delay:${Math.round(t * 70)}ms">${icon}</i>`).join('')}</div><em>${at.length} 次</em></div>`;
    });
    $('#beats').innerHTML = rows.join('') + `<div class="beat axis"><span></span><div><i style="left:0">0 秒</i><i style="left:50%">5 秒</i><i style="left:100%">10 秒</i></div><em></em></div>`;
    $('#beats').setAttribute('aria-label', `十秒內：龍捲 ${M.beats(r.tornado, SPAN).length} 次、旋風 ${M.beats(r.gale, SPAN).length} 次、元素解放最多 ${M.beats(r.burst, SPAN).length} 次`);
  }

  /* ---------- 階段 ---------- */
  function tabs() {
    $('#stage-tabs').style.setProperty('--n', D.stages.length);
    $('#stage-tabs').innerHTML = D.stages.map(s => `<button type="button" role="tab" class="stab" id="tab-${s.id}" data-stage="${s.id}" aria-controls="stage-view" aria-selected="${s.id === cur}" tabindex="${s.id === cur ? 0 : -1}"><b>${label(s)}</b>${esc(s.short)}<small></small></button>`).join('');
  }
  const skillCard = k => { const short = k.role.length <= 11; return Guide.skillCard({ name: k.name, icon: k.icon, en: k.en, tags: (k.via ? [['放進' + k.via, 'gold']] : []).concat(short ? [[k.role, 'acc']] : []), sup: k.sup, note: short ? '' : k.role }); };
  const copyBtn = (t, en) => `<button type="button" class="btn sm" data-copy="${esc(en)}">${esc(t)}</button>`;
  const gearCard = g => Guide.itemCard({
    slot: g.slot, icon: g.icon, name: g.name, sub: g.en, badge: srcTag(g.src), rarity: g.uniq ? 'unique' : /稀有/.test(g.name) ? 'rare' : 'base', mods: g.mods,
    actions: g.uniq || g.copy ? copyBtn(...(g.copy || ['複製英文名', g.en])) + link(D.meta.tradeBase, '開市集', 'btn sm mk') : ''
  });
  // 技能、裝備、天賦三區共用的階段選單，和「進度」的階段按鈕同步
  const picker = title => `<div class="stage-pick"><h3>${esc(title)}</h3><label>看哪個階段<select data-pick aria-label="${esc(title)}：選擇階段">${D.stages.map(x => `<option value="${x.id}"${x.id === cur ? ' selected' : ''}>${esc(label(x) + "・" + x.short)}</option>`).join('')}</select></label></div>`;
  const STAR_NOTE = `<b>路線怎麼來的：</b>階段六是範例角色 2026-12-26 真正的點法。階段一到五是本站從僧侶起點用最短路線接到同一批大點，先後照每個等級夠用的點數排${srcTag('infer')}。項鍊塗的「一心多用」不佔點數，沒有畫進去。`;
  function renderStage() {
    const s = stage();
    $('#stage-view').innerHTML = `<div class="panel stage-panel"><div class="stage-head">${tag(label(s), 'gold')}<h3>${ph(s.title)}</h3></div>
      <p class="muted">這階段先做這 3 件事</p>
      <ol class="top3">${s.top3.map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="note" style="margin-top:12px">${srcTag(s.note[0]).replace('src-tag', 'src-tag n0')} ${esc(s.note[1])}</p></div>
      <div class="card"><h3>過關清單</h3><p class="muted" id="stage-count"></p><ul class="checks two">${s.checks.map((c, i) => `<li><button type="button" class="ck" role="checkbox" aria-checked="${!!checks[cid(s, i)]}" data-ck="${cid(s, i)}"><span>${esc(c)}</span></button></li>`).join('')}</ul></div>`;
    $('#stage-skills').innerHTML = `<div class="panel">${picker('技能與輔助')}<p class="tiny">點名稱可以複製繁中名稱。</p>${s.spirit ? `<p class="note"><b>精魂夠不夠：</b>${esc(s.spirit)}</p>` : ''}<div class="grid skills">${s.skills.map(skillCard).join('')}</div></div>`;
    $('#stage-gear').innerHTML = `<div class="panel">${picker('裝備重點')}<p class="tiny">國際服市集請用英文名搜尋。</p><div class="grid ${s.gear.length === 3 ? 'g3' : 'g2'}">${s.gear.map(gearCard).join('')}</div></div>`;
    star = star || TreePanel($('#stage-star'), { build: 'frostflame', routes: [[0], [1], [2], [3], [4], [5]], note: STAR_NOTE });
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
    const c = D.combo, g = D.gear;
    $('#combo-view').innerHTML = `<div class="panel"><h3>${ph(c.map.title)}</h3><ol class="top3">${c.map.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div><div class="panel"><h3>打王：四步一輪</h3><div class="steps4" id="steps4"></div>${list(c.tips)}</div>`;
    steps();
    $('#gear-view').innerHTML = `<div class="panel"><p class="muted">匯率：${esc(g.rate)}</p><div class="grid g2">${g.steps.map((x, i) => {
      const s = D.stages.find(y => y.id === x.stage);
      return `<div class="price"><div class="price-top"><b>${i + 1}．${esc(x.item)}</b>${tag(label(s), 'gold')}</div><span class="price-v">${esc(x.price)}</span><p class="tiny">${esc(x.why)}</p><div class="copies">${(x.copy || [['複製英文名', x.en]]).map(c => copyBtn(...c)).join('')}</div></div>`;
    }).join('')}</div><div class="verdict"><h4>預算抓多少</h4><p>${esc(g.sum)}</p></div><p class="tiny" style="margin-top:10px">${esc(g.note)}</p></div>`;
    $('#compare-view').innerHTML = '<div id="compare-cards"></div><p class="note">每一套都是夏烏拉侍僧，轉流派昇華不用重來。先用冰霜射擊開荒，想放空刷圖再轉這套；預算不多，剔骨的花費更好控制。</p>';
    Guide.compare($('#compare-cards'), 'frostflame');
    const bars = (rows, max, show) => `<div class="usage">${rows.map(r => `<div class="u-row"><span>${esc(r[0])}</span><strong>${esc(show(r))}</strong><div class="u-bar"><i style="width:${Math.max(1.5, r[1] / max * 100)}%"></i></div></div>`).join('')}</div>`, p = D.spend, f = D.flames;
    $('#data-view').innerHTML = `<div class="panel"><div class="nums n3">${D.meta.kpi.map(k => `<div><span>${esc(k[1])}</span><strong>${esc(k[0])}</strong></div>`).join('')}</div><div class="grid g2"><div><h4>${esc(p.title)}</h4>${bars(p.rows, p.max, r => r[2])}<p class="tiny">${esc(p.text)}</p></div>
      <div><h4>${esc(f.title)}</h4>${bars(f.rows, 50, r => '+' + r[1] + '%')}<p class="tiny">${esc(f.text)}</p></div></div></div>
      <h4 class="role-h">範例角色</h4><div class="grid g2">${D.samples.map(x => `<div class="card sample"><h3>${esc(x.name)}</h3>${tag(x.tag, 'ice')}${x.lv ? tag(x.lv + ' 級', 'gold') : ''}<dl>${x.stats.map(y => `<div><dt>${esc(y[0])}</dt><dd>${esc(y[1])}</dd></div>`).join('')}</dl><p class="tiny">${esc(x.text)}</p>${link(x.url, x.go)}</div>`).join('')}</div>`;
    $('#foot-view').innerHTML = `<h2 class="sec-h">資料出處</h2><div class="grid g2 src">${D.sources.map(x => `<div class="card"><b>${esc(x.label)}</b><p class="tiny">${esc(x.text)}</p>${link(x.url, '開啟來源')}</div>`).join('')}</div><p class="tiny" style="margin-top:14px">${esc(D.sourceNote)}</p><p class="tiny">主視覺與圖示為本站自製。標題字型依<a href="../../assets/OFL.txt" target="_blank" rel="noopener">開放字型授權</a>使用。非官方玩家整理，勾選進度只存在你的瀏覽器。</p>`;
  }

  /* ---------- 跟你的角色比（共用元件 char-panel.js）---------- */
  function character() {
    me = CharPanel($('#me'), {
      build: 'frostflame', label: i => label(D.stages[i]), stage: () => D.stages.indexOf(stage()), go: i => setStage(D.stages[i].id), star: () => star,
      stages: D.stages.map((s, i) => ({ short: s.short, skills: s.skills, gear: s.gear, wear: s.wear, more: s.more, checks: s.checks.map((text, k) => ({ text, auto: s.auto[k] })), route: i })),
      facts: ch => [['冷卻恢復', ch.cdr + '%']],
      tick: list => { list.forEach(i => { checks[cid(stage(), i)] = true; }); store.set('checks', checks); renderStage(); },
      fill: ch => {
        const ok = (...rule) => CharCode.judge(ch, rule).ok, set = (id, v) => { $(id).value = v; };
        const two = ok('uniq', '布萊納巴斯', '藍焰護腕'), loop = two && ok('sup', '風暴施法', '倫達之風') && ok('line', 'Trigger Elemental Discharge when you Consume Ignite', '');
        set('#f-lv', [33, 65, 75, 90].filter(n => ch.level >= n).length);
        set('#f-have', loop ? ok('uniq', '蒼白君主的號令') ? 3 : 2 : two ? 1 : 0);
        if (ch.stats) { ATTRS.forEach(([k]) => set('#a-' + k, ch.stats[k] ?? '')); attrOut(); }
        have.clear(); set('#k-more', Math.min(300, Math.max(0, ch.cdr)) || ''); cdrOut(); // 計算器直接用角色身上的總和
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
    const el = e.target.closest('[data-copy],[data-ck],[data-stage],[data-step],[data-goto],[data-cd]');
    if (!el) return;
    const d = el.dataset;
    if (d.copy) copy(d.copy);
    else if (d.ck) { if (checks[d.ck]) delete checks[d.ck]; else checks[d.ck] = true; store.set('checks', checks); el.setAttribute('aria-checked', String(!!checks[d.ck])); progress(); }
    else if (d.stage) setStage(d.stage);
    else if (d.cd) { if (have.has(d.cd)) have.delete(d.cd); else have.add(d.cd); cdrOut(); }
    else if (d.step) { step = +d.step; steps(); $(`[data-step="${step}"]`).focus(); }
    else if (d.goto) { setStage(d.goto); $('#stages').scrollIntoView(); $('#stage-view').focus({ preventScroll: true }); }
  });
  const field = e => { if (!D) return; if (e.target.matches('[data-pick]')) { if (e.type === 'change') pickStage(e.target); return; } if (!e.target.id) return; if (e.target.id.startsWith('a-')) attrOut(); else if (e.target.id === 'k-more') cdrOut(); };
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
    hero(); finder(); attr(); cdr(); tabs(); renderStage(); rest();
    try { character(); } catch (e) { console.error(e); $('#me').hidden = true; } // 舊瀏覽器不支援時只收起這一塊
    if (location.hash.length > 1) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView(); } }
  }).catch(() => {
    const el = $('#load-error'); el.hidden = false;
    el.innerHTML = '<h2>攻略資料載入失敗</h2><p>請檢查網路連線後重新整理。</p><button type="button" class="btn" onclick="location.reload()">重新整理</button>';
  });
})();
