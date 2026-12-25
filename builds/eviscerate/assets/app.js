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
  let D, cur, charges = 4, step = 0;
  const checks = Object.assign(Object.create(null), store.get('checks', {}));

  /* ---------- 原創線條圖示（32×32） ---------- */
  const I = {
    sword: '<path d="M25 4 12 17l3 3L28 7l1-4z"/><path class="p" d="M24 8 14 18"/><path d="m9 15 8 8M12 20l-6 6M4 25l3 3"/>',
    sword1: '<path d="M26 4c-3 9-7 13-12 16l-2-2C15 13 19 8 26 4z"/><path class="p" d="M23 8c-2 5-5 7-9 10"/><path d="m9 16 7 7M11 21l-6 6"/>',
    dual: '<path d="M4 3l3 1 14 16-3 2zM28 3l-3 1L11 20l3 2z"/><path class="p" d="M7 6l12 14M25 6 13 20"/><path d="M15 25l8-5M17 25l-8-5M22 23l4 5M10 23l-4 5"/>',
    slash: '<path class="p" d="M3 22C12 24 23 17 29 4 25 19 15 28 3 22z"/><path d="M4 13C10 15 18 11 22 3M12 29c8 0 14-5 17-12"/>',
    thrust: '<path d="M3 29 19 13"/><path class="p" d="M15 11 29 3l-8 14z"/><path d="M5 20l7 7M22 24l5 3M24 20l5 0"/>',
    ring: '<circle cx="16" cy="20" r="8.5"/><circle cx="16" cy="20" r="5.5"/><path class="p" d="M16 3l5 5-5 5-5-5z"/>',
    wither: '<path class="p" d="M16 3c1 6 8 8 8 15a8 8 0 0 1-16 0C8 12 14 10 16 3z"/><path d="M12 18h.1M20 18h.1M13 24c2-2 4-2 6 0M5 28h22"/>',
    flame: '<path class="p" d="M16 3c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 3-5 4-9 2 1 3-3 4-7z"/><path d="M16 17c1 3 3 3 3 6a3 3 0 0 1-6 0c0-3 3-3 3-6z"/>',
    wind: '<path d="M3 11h15a4 4 0 1 0-4-4M3 21h20a4 4 0 1 1-4 4"/><path class="p" d="M3 16h22a3 3 0 0 0 0-6"/>',
    ghost: '<path d="M7 28V14a9 9 0 0 1 18 0v14l-4-3-5 3-5-3z"/><path class="p" d="M12 14v2M20 14v2M13 20c2 1 4 1 6 0"/>',
    rage: '<path d="M16 3l3 8 8-3-4 8 6 5-8 1-1 7-4-5-4 5-1-7-8-1 6-5-4-8 8 3z"/><circle class="p" cx="16" cy="17" r="3"/>',
    orb: '<circle cx="16" cy="16" r="11"/><circle class="p" cx="16" cy="16" r="6"/><circle class="f" cx="14" cy="14" r="1.8"/><path d="M16 2v3M16 27v3M2 16h3M27 16h3"/>',
    quake: '<path d="M3 24h7l3 4 4-8 3 4h9"/><path class="p" d="M16 3v11M11 9l5 5 5-5M6 17l3-3M26 17l-3-3"/>',
    banner: '<path d="M8 3v26"/><path class="p" d="M8 5h18l-5 6 5 6H8z"/><path d="M5 29h6"/>',
    belt: '<path d="M2 12h28v8H2z"/><path class="p" d="M11 9h10v14H11z"/><path d="M16 13v6"/>',
    armour: '<path d="M10 4 4 9l3 7 2-1v13h14V15l2 1 3-7-6-5c-2 4-10 4-12 0z"/><path class="p" d="M16 11l4 5-4 6-4-6z"/>',
    jewel: '<path d="M9 5h14l6 8-13 15L3 13z"/><path class="p" d="M3 13h26M9 5l7 23 7-23"/>',
    amulet: '<path d="M6 3c0 9 4 13 10 14 6-1 10-5 10-14"/><path class="p" d="M16 15l6 6-6 8-6-8z"/>',
    glove: '<path d="M9 29V17l-4-5 3-2 3 4V5h3v8-10h3v10-8h3v9-6h3v14l-2 5v5z"/><path class="p" d="M9 25h12"/>'
  };
  const ico = n => `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">${I[n] || I.jewel}</svg>`;
  const SRC = { data: '數據', guide: '攻略', infer: '推論' };
  const srcTag = s => s ? `<span class="src-tag ${s}">${SRC[s]}</span>` : '';
  const tag = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;
  const list = (a, t = 'ul') => `<${t}>${a.map(x => `<li>${esc(x)}</li>`).join('')}</${t}>`;
  const link = (u, t, c = 'btn sm') => `<a class="${c}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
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
      b.classList.toggle('done', n === t);
    });
    $('#stage-count').textContent = `已完成 ${doneOf(stage())}／${stage().checks.length}`;
  }

  /* ---------- 頁首 ---------- */
  function hero() {
    const m = D.meta;
    $('#hero-sub').textContent = m.subtitle;
    $('#hero-kpi').innerHTML = m.kpi.map(k => `<div class="kpi"><b>${esc(k[0])}</b><span>${esc(k[1])}</span></div>`).join('');
    $('#hero-meta').innerHTML = tag(m.version, 'gold') + tag('資料更新 ' + m.date, 'ice') + tag('固定攻略・非角色同步', 'amber');
    $('#warn-list').innerHTML = D.warnings.map((w, i) => `<li class="wcard"><span class="wnum" aria-hidden="true">${i + 1}</span><div><b>${esc(w.title)}</b><p>${esc(w.text)}</p></div></li>`).join('');
    $('#how-view').innerHTML = `<div class="flow">${D.flow.map(f => `<div class="flow-n">${ico(f.icon)}<div><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div></div>`).join('<div class="flow-a" aria-hidden="true"></div>')}</div><p class="note">${esc(D.flowNote)}</p>`;
    $('#legend').innerHTML = `<span>${srcTag('data')}poe.ninja 真實角色統計</span><span>${srcTag('guide')}公開攻略或影片</span><span>${srcTag('infer')}本站整理者判斷</span>`;
  }

  /* ---------- 現在階段判斷器 ---------- */
  function finder() {
    const sv = store.get('finder', {}) || {};
    $('#finder').innerHTML = `<h3>現在階段判斷器</h3><p class="tiny">回答 3 題，直接跳到該看的階段。</p><div class="fq">${D.finder.questions.map(q => `<label class="field"><span>${esc(q.label)}</span><select id="f-${q.id}">${q.options.map((o, i) => `<option value="${i}"${+sv[q.id] === i ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`).join('')}</div>
      <button type="button" class="btn ice" id="finder-go">看我該從哪開始</button><div id="finder-result" class="finder-result" aria-live="polite"></div>`;
  }
  function runFinder() {
    const a = {};
    D.finder.questions.forEach(q => { a[q.id] = +$('#f-' + q.id).value; });
    store.set('finder', a);
    // 等級先決定上限，裝備沒到位就往前退
    let i = [0, 1, 2, 3, 4][a.lv], tip = '';
    if (i >= 3 && (a.sword < 2 || !a.ring)) { i = 2; tip = '等級夠了，但艾格納或原罪還沒到位，先把這兩件補齊再往後看。'; }
    else if (i === 4 && a.sword < 3) { i = 3; tip = '單手一把艾格納就很能打。屬性湊到 282／156，再進雙巨劍。'; }
    else if (i === 4) { i = 5; tip = '雙劍都裝上了，直接看畢業取捨。'; }
    const s = D.stages[i];
    $('#finder-result').innerHTML = `<p><b>你適合看：</b>${tag(label(s), 'gold')}<b>${esc(s.title)}</b></p>${tip ? `<p class="note">${esc(tip)}</p>` : ''}<button type="button" class="btn sm ice" data-goto="${s.id}">前往${label(s)}</button>`;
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
      return `<li class="${g ? 'bad' : 'good'}">${g ? `<b>${g}</b>　` : '✔ '}${esc(r.it.name)}（${r.n.str}／${r.n.dex}）</li>`;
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
      <p class="note" id="k-note"></p><p class="tiny">估算方式：每顆球 3 次打擊，之後每次比第一次多 5%，以線性累加計算；沒算擊殺送的額外打擊、暴擊和攻速。</p>`;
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
    let h = '<defs><linearGradient id="sg" x1="0" x2="1"><stop offset="0" stop-color="#8d45b8" stop-opacity=".1"/><stop offset=".6" stop-color="#dc8bff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>';
    for (let i = 0; i < r.count; i++) {
      const t = r.count > 1 ? i / (r.count - 1) : 1, L = 48 + 62 * t, a = i * 137.5 % 180 - 90, x = 200 + Math.cos(i * 2.4) * (16 + i * 3.6), y = 95 + Math.sin(i * 2.4) * (9 + i * 1.35), w = 5 + 7 * t;
      h += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a * .45).toFixed(1)})"><path style="animation-delay:${i * 28}ms" d="M${-L} 0Q0 ${-26 - w} ${L} 0Q0 ${-26 + w} ${-L} 0z"/></g>`;
    }
    $('#slashes').innerHTML = h;
  }

  /* ---------- 階段 ---------- */
  function tabs() {
    $('#stage-tabs').innerHTML = D.stages.map(s => `<button type="button" role="tab" class="stab" id="tab-${s.id}" data-stage="${s.id}" aria-controls="stage-view" aria-selected="${s.id === cur}" tabindex="${s.id === cur ? 0 : -1}"><b>${label(s)}</b>${esc(s.short)}<small></small></button>`).join('');
  }
  const skillCard = k => `<div class="skill"><div class="skill-top">${ico(k.icon)}<div><button type="button" class="skill-name" data-copy="${esc(k.name)}" aria-label="複製技能「${esc(k.name)}」">${esc(k.name)}</button><span class="en">${esc(k.en)}</span></div></div><p class="tiny">${esc(k.role)}</p><div class="sup">${k.sup.map(x => `<button type="button" class="chip vio" data-copy="${esc(x)}" aria-label="複製「${esc(x)}」">${esc(x)}</button>`).join('')}</div></div>`;
  const gearCard = g => `<div class="card gear${g.uniq ? ' uniq' : ''}"><div class="gear-head">${ico(g.icon)}<div><span class="slot">${esc(g.slot)}${srcTag(g.src)}</span><br><span class="tgt">${esc(g.name)}</span><span class="en">${esc(g.en)}</span></div></div>${list(g.mods)}${g.uniq ? `<div class="acts"><button type="button" class="btn sm ghost" data-copy="${esc(g.en)}">複製英文名</button>${link(D.meta.tradeBase, '開市集', 'btn sm ice')}</div>` : ''}</div>`;
  // 技能、裝備、天賦三區共用的階段選單，和「進度」的階段按鈕同步
  const picker = title => `<div class="stage-pick"><h3>${esc(title)}</h3><label>看哪個階段<select data-pick aria-label="${esc(title)}：選擇階段">${D.stages.map(x => `<option value="${x.id}"${x.id === cur ? ' selected' : ''}>${esc(label(x) + "・" + x.short)}</option>`).join('')}</select></label></div>`;
  function renderStage() {
    const s = stage();
    $('#stage-view').innerHTML = `<div class="panel stage-panel"><div class="stage-head">${tag(label(s), 'gold')}<h3>${esc(s.title)}</h3></div>
      <p class="muted" style="margin-top:10px">這階段先做這 3 件事</p>
      <ol class="top3">${s.top3.map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="note" style="margin-top:12px">${srcTag(s.note[0]).replace('src-tag', 'src-tag n0')} ${esc(s.note[1])}</p></div>
      <div class="card"><h3>過關清單</h3><p class="muted" id="stage-count"></p><ul class="checks two">${s.checks.map((c, i) => `<li><button type="button" class="ck" role="checkbox" aria-checked="${!!checks[cid(s, i)]}" data-ck="${cid(s, i)}"><span>${esc(c)}</span></button></li>`).join('')}</ul></div>`;
    $('#stage-skills').innerHTML = `<div class="panel">${picker('技能與輔助')}<p class="tiny">點名稱可以複製繁中名稱。</p><div class="grid skills">${s.skills.map(skillCard).join('')}</div></div>`;
    $('#stage-gear').innerHTML = `<div class="panel">${picker('裝備重點')}<p class="tiny">國際服市集請用英文名搜尋。</p><div class="grid ${s.gear.length > 2 ? 'g3' : 'g2'}">${s.gear.map(gearCard).join('')}</div></div>`;
    $('#stage-passive').innerHTML = `<div class="panel">${picker('天賦怎麼點')}${list(s.passive)}</div>`;
    $('#hero-next-text').textContent = s.next;
    $('#hero-next-go').textContent = '前往' + label(s); $('#hero-next-go').dataset.goto = s.id;
    progress();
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
    const host = sel.closest('section').id, y = sel.getBoundingClientRect().top;
    setStage(sel.value);
    const now = document.querySelector('#' + host + ' [data-pick]');
    window.scrollBy({ top: now.getBoundingClientRect().top - y, behavior: 'instant' });
    now.focus({ preventScroll: true });
  }

  /* ---------- 連招、裝備、比較、數據、出處 ---------- */
  function steps() {
    $('#steps4').innerHTML = D.combo.boss.map((s, i) => `<button type="button" class="step${i === step ? ' on' : ''}" data-step="${i}" aria-pressed="${i === step}"><span class="num">${i + 1}</span><span><strong>${esc(s.title)}</strong>${esc(s.text)}</span></button>`).join('');
  }
  function rest() {
    const c = D.combo, g = D.gear, u = D.usage;
    $('#combo-view').innerHTML = `<div class="panel"><h3>${esc(c.map.title)}</h3><ol class="top3">${c.map.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div><div class="panel"><h3>打王：四步一輪</h3><div class="steps4" id="steps4"></div>${list(c.tips)}</div>`;
    steps();
    $('#gear-view').innerHTML = `<div class="panel"><p class="muted">匯率：${esc(g.rate)}</p><div class="grid g2">${g.steps.map((x, i) => {
      const s = D.stages.find(y => y.id === x.stage);
      return `<div class="price"><div class="price-top"><b>${i + 1}．${esc(x.item)}</b>${tag(label(s), 'gold')}</div><span class="price-v">${esc(x.price)}</span><p class="tiny">${esc(x.why)}</p><div><button type="button" class="btn sm ghost" data-copy="${esc(x.en)}">複製英文名</button></div></div>`;
    }).join('')}</div><div class="verdict"><h4>預算抓多少</h4><p>${esc(g.sum)}</p></div><p class="tiny" style="margin-top:10px">${esc(g.note)}</p></div>`;
    const h = ['流派', '距離', '造價', '操作量', '適合'];
    $('#compare-view').innerHTML = `<div><div class="tbl-wrap"><table class="rsp"><thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${D.compare.map(r => `<tr>${r.map((v, i) => `<td data-label="${h[i]}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:12px">三套都是夏烏拉侍僧。毒爆箭矢開荒，存到幾顆神聖石再轉剔骨，最省事。</p></div>`;
    $('#data-view').innerHTML = `<div class="panel"><p class="muted">${esc(u.base)}</p><div class="grid g2">${u.groups.map(x => `<div><h4>${esc(x.title)}</h4><div class="usage">${x.rows.map(r => `<div class="u-row"><span>${esc(r[0])}</span><strong>${r[1]}%</strong><div class="u-bar"><i style="width:${r[1]}%"></i></div></div>`).join('')}</div></div>`).join('')}</div></div>
      <h3>三隻範例角色</h3><div class="grid g3">${D.samples.map(x => `<div class="card sample"><h3>${esc(x.name)}</h3>${tag(x.tag, 'ice')}${x.lv ? tag(x.lv + ' 級', 'gold') : ''}<dl>${x.stats.map(y => `<div><dt>${esc(y[0])}</dt><dd>${esc(y[1])}</dd></div>`).join('')}</dl><p class="tiny">${esc(x.text)}</p>${link(x.url, /youtube/.test(x.url) ? '看影片' : '看完整配置')}</div>`).join('')}</div>`;
    $('#foot-view').innerHTML = `<h2 class="sec-h">資料出處</h2><div class="grid g2 src">${D.sources.map(x => `<div class="card"><b>${esc(x.label)}</b><p class="tiny">${esc(x.text)}</p>${link(x.url, '開啟來源')}</div>`).join('')}</div><p class="tiny" style="margin-top:14px">${esc(D.sourceNote)}</p><p class="tiny">主視覺與圖示為本站自製。標題字型依<a href="../../assets/OFL.txt" target="_blank" rel="noopener">開放字型授權</a>使用。非官方玩家整理，勾選進度只存在你的瀏覽器。</p>`;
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
    if (location.hash.length > 1) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView(); } }
  }).catch(() => {
    const el = $('#load-error'); el.hidden = false;
    el.innerHTML = '<h2>攻略資料載入失敗</h2><p>請檢查網路連線後重新整理。</p><button type="button" class="btn" onclick="location.reload()">重新整理</button>';
  });
})();
