(() => {
  'use strict';
  if (document.documentElement.classList.contains('redirecting')) return;
  const $ = s => document.querySelector(s);
  const esc = Guide.esc;
  const NUM = '一二三四五', K = 'chayulaDecay.';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(K + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { /* 無痕模式無法保存 */ } }
  };
  let D, cur;
  const checks = Object.assign(Object.create(null), store.get('checks', {}));

  const ico = Guide.icon, ph = Guide.phrase; // ph：標題換行時不把詞切開
  const tag = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;
  const list = (a, t = 'ul') => `<${t}>${a.map(x => `<li>${esc(x)}</li>`).join('')}</${t}>`;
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
    $('#hero-class').innerHTML = ico('slash') + '僧侶・夏烏拉侍僧';
    Guide.kpis($('#hero-kpi'), 'decay');
    $('#hero-meta').innerHTML = tag('攻略資料 ' + m.date, 'gold') + tag('價格快照 2026-12-30');
    Guide.compare($('#compare-view'), 'decay');
    $('#warn-list').innerHTML = D.warnings.map((w, i) => `<li class="wcard"><span class="wnum" aria-hidden="true">${i + 1}</span><div><b>${ph(w.title)}</b><p>${esc(w.text)}</p></div></li>`).join('');
    $('#how-view').innerHTML = `<div class="flow">${D.flow.map(f => `<div class="flow-n">${ico(f.icon)}<div><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div></div>`).join('<div class="flow-a" aria-hidden="true"></div>')}</div><p class="note">${esc(D.flowNote)}</p>`;
  }

  function tabs() {
    $('#stage-tabs').style.setProperty('--n', D.stages.length);
    $('#stage-tabs').innerHTML = D.stages.map(s => `<button type="button" role="tab" class="stab" id="tab-${s.id}" data-stage="${s.id}" aria-controls="stage-view" aria-selected="${s.id === cur}" tabindex="${s.id === cur ? 0 : -1}"><b>${label(s)}</b>${ph(s.short)}<small></small></button>`).join('');
  }
  // 技能、裝備、天賦三區共用的階段選單，和「進度」的階段按鈕同步
  const picker = title => `<div class="stage-pick"><h3>${esc(title)}</h3><label>看哪個階段<select data-pick aria-label="${esc(title)}：選擇階段">${D.stages.map(x => `<option value="${x.id}"${x.id === cur ? ' selected' : ''}>${esc(label(x) + "・" + x.short)}</option>`).join('')}</select></label></div>`;
  function renderStage() {
    const s = stage();
    $('#stage-view').innerHTML = `<div class="panel stage-panel"><div class="stage-head">${tag(label(s), 'gold')}<h3>${ph(s.title)}</h3></div>
      <p class="muted">這階段先做這 3 件事</p>
      <ol class="top3">${s.top3.map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="note" style="margin-top:12px"><b>下一步</b>　${esc(s.next)}</p></div>
      <div class="card"><h3>過關清單</h3><p class="muted" id="stage-count"></p><ul class="checks two">${s.checks.map((c, i) => `<li><button type="button" class="ck" role="checkbox" aria-checked="${!!checks[cid(s, i)]}" data-ck="${cid(s, i)}"><span>${esc(c)}</span></button></li>`).join('')}</ul></div>`;

    $('#stage-view').setAttribute('aria-labelledby', 'tab-' + s.id);
    $('#stage-skills').innerHTML = `<div class="panel">${picker('技能與輔助')}
      <table class="spirit rsp"><thead><tr><th>階段</th><th>精魂保留</th><th>合計</th></tr></thead>
      <tbody>${s.spirit.map(row => '<tr>' + row.map((x, i) => '<td data-label="' + ['階段', '精魂保留', '合計'][i] + '"><span>' + ph(x) + '</span></td>').join('') + '</tr>').join('')}</tbody></table>
      <p class="note">表內是減免前的用量。劇情給 100 精魂，夏烏拉之捷本身不占精魂。瀆神與戰爭之旗品質升到 20%，各省 10% 保留。項鍊補精魂，不夠先不開瀆神。</p>
      <p class="tiny">點技能或輔助名稱即可複製。</p>
      ${s.skills.map(block => `<p><b>${ph(block.label)}</b></p><div class="grid skills">${block.cards.map(k =>
        Guide.skillCard({ name: k.name, tags: [[k.group, 'acc']], sup: k.sup, note: k.role })
      ).join('')}</div>`).join('')}</div>`;
    $('#stage-gear').innerHTML = `<div class="panel">${picker('裝備重點')}${list(s.gear)}</div>`;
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
    const section = sel.closest('section'), y = sel.getBoundingClientRect().top;
    setStage(sel.value);
    const now = section.querySelector('[data-pick]');
    window.scrollBy({ top: now.getBoundingClientRect().top - y, behavior: 'instant' });
    now.focus({ preventScroll: true });
  }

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
    const el = e.target.closest('[data-copy],[data-ck],[data-stage],[data-goto]');
    if (!el) return;
    const d = el.dataset;
    if (d.copy) copy(d.copy);
    else if (d.ck) { if (checks[d.ck]) delete checks[d.ck]; else checks[d.ck] = true; store.set('checks', checks); el.setAttribute('aria-checked', String(!!checks[d.ck])); progress(); }
    else if (d.stage) setStage(d.stage);
    else if (d.goto) { setStage(d.goto); $('#stages').scrollIntoView(); $('#stage-view').focus({ preventScroll: true }); }
  });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-pick]')) pickStage(e.target);
  });
  document.addEventListener('keydown', e => {
    if (!D || !e.target.classList || !e.target.classList.contains('stab')) return;
    const ids = D.stages.map(s => s.id), i = ids.indexOf(e.target.dataset.stage);
    const m = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 };
    if (!(e.key in m)) return;
    e.preventDefault(); setStage(ids[(m[e.key] + ids.length) % ids.length], true);
  });

  fetch('./assets/build_data.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
    D = d; const sv = store.get('stage', null); cur = D.stages.some(s => s.id === sv) ? sv : D.stages[0].id;
    hero(); tabs(); renderStage();
    $('#prices').innerHTML = D.prices.map(([name, slot, price], i) =>
      Guide.itemCard({ name, slot: (i + 1) + '・' + slot, rarity: 'base', mods: [price] })
    ).join('');
    if (location.hash.length > 1) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView(); } }
  }).catch(() => {
    const el = $('#load-error'); el.hidden = false;
    el.innerHTML = '<h2>攻略資料載入失敗</h2><p>請檢查網路連線後重新整理。</p><button type="button" class="btn" onclick="location.reload()">重新整理</button>';
  });
})();
