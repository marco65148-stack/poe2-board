(() => {
  const root = document.getElementById('rewards');
  const prefix = 'poe2-board.rewards.', key = prefix + 'shared';
  const legacy = new Set();
  const endgame = [
    ['medved', '梅德偉的恩惠', '增加 5% 最大生命、增加 5% 最大魔力'],
    ['vorana', '沃拉娜的恩惠', '+5% 全元素抗性'],
    ['uhtred', '烏特雷的恩惠', '+10 精魂'],
    ['olroth', '奧爾羅斯的恩惠', '+1 武器套裝天賦點']
  ].map(([id, title, effect]) => ({ id: 'endgame:' + id, title, s: [effect], how: '完成探險遺跡遭遇' }));

  function read(name) {
    try { return JSON.parse(localStorage.getItem(name)) || {}; }
    catch { return {}; }
  }
  // 毒爆頁沒同步角色時的示範角色，預先勾了 9 項獎勵，那不是使用者自己勾的，不能帶過來。
  // 示範角色上若有這 9 項以外的勾選，代表使用者自己勾過，照樣帶過來。
  const DEMO = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
  const DEMO_TICKS = new Set(["quest:1:Act 1:Clearfell:Beira","quest:2:Act 1:Hunting Grounds:Crowbell","quest:3:Act 1:Freythorn:King In The Mists","quest:4:Act 1:Ogham Farmlands:Una's Lute","quest:5:Act 1:Ogham Manor:Candlemass","quest:6:Act 2:Keth:Kabala","quest:8:Act 2:Deshar:The Final Letter","quest:9:Act 2:Spires of Deshar:Sisters of Garukhan Shrine","quest:11:Act 3:Azak Bog:Ignagduk"]);
  function inherit(rewards, characterId) {
    const checked = Object.entries(rewards || {}).filter(([, value]) => value?.checked === true).map(([id]) => id);
    if (characterId === DEMO && checked.every(id => DEMO_TICKS.has(id))) return;
    checked.forEach(id => legacy.add(id));
  }

  async function readLegacy() {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(prefix) && name !== key) inherit(read(name), name.slice(prefix.length));
    }
    if (indexedDB.databases && !(await indexedDB.databases()).some(db => db.name === 'poe2-board')) return;
    const request = indexedDB.open('poe2-board');
    // 舊瀏覽器無法列出資料庫。若不存在就中止建立。
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => {
      const db = request.result, store = 'character_progress';
      if (db.objectStoreNames.contains(store)) {
        const rows = db.transaction(store, 'readonly').objectStore(store).getAll();
        rows.onsuccess = () => {
          for (const row of rows.result) inherit(row.campaign?.rewards, row.characterId);
          update();
        };
      }
      db.close();
    };
  }

  let shared = read(key);
  function update() {
    const buttons = root.querySelectorAll('[data-reward]');
    let count = 0;
    for (const button of buttons) {
      const id = button.dataset.reward;
      const checked = shared[id] === true || legacy.has(id);
      button.setAttribute('aria-checked', checked);
      if (checked) count++;
    }
    root.querySelector('output').textContent = count + '／' + buttons.length;
  }

  function row(item) {
    const { esc, phrase } = Guide;
    const title = [item.areaZh, item.title].filter(Boolean).map(phrase).join('・');
    const effects = item.opt ? item.opt.map(o => o.s.join('、')).join(' 或 ') : item.s.join('、').replace('+2 天賦點數', '+2 武器組天賦點');
    return `<li><button type="button" class="ck" role="checkbox" data-reward="${esc(item.id)}">
      <span><strong>${title}</strong><br>${esc(effects)}<small>${esc(item.how)}</small></span>
    </button></li>`;
  }

  function render({ campaign }) {
    const groups = new Map();
    for (const item of campaign) {
      const label = '第' + '一二三四五六'[item.act - 1] + '章';
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(item);
    }
    groups.set('終局', endgame);
    root.innerHTML = `<div class="panel"><h3>永久獎勵 <output></output></h3><p class="tiny">劇情共 12 筆武器組天賦獎勵，每筆 2 點，合計 24 點。</p>
      ${Array.from(groups, ([label, items]) => `<h4>${label}</h4><ul class="checks two">${items.map(row).join('')}</ul>`).join('')}
      <p class="tiny">終局獎勵來源為 PoE2DB（poe2db.tw）。</p>
      <p class="tiny">毒爆箭矢頁以前勾過的會自動帶過來。</p></div>`;
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-reward]');
      if (!button) return;
      const id = button.dataset.reward;
      if (button.getAttribute('aria-checked') === 'true') delete shared[id];
      else shared[id] = true;
      update();
      try { localStorage.setItem(key, JSON.stringify(shared)); }
      catch { root.querySelector('output').append('（無法儲存）'); }
    });
    window.addEventListener('storage', event => {
      if (event.key === key) { shared = read(key); update(); }
    });
    shared = read(key);
    readLegacy().catch(() => {});
    update();
  }

  fetch(Guide.base + 'data/tree-1_0.min.json').then(r => r.json()).then(render)
    .catch(() => { root.textContent = '永久獎勵載入失敗，請重新整理。'; });
})();
