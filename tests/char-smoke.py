"""本機回歸測試：python tests/char-smoke.py http://localhost:8099/poe2-board/ [chrome 路徑]
「跟你的角色比」：四頁各貼一次代碼、每個階段都比、貼錯的每一種情況、重新整理、跨頁同步、移除、毒爆整頁換角色。
代碼全部由 tests/make-code.cjs 產生，沒有真人的角色。"""
import json, pathlib, re, subprocess, sys
from playwright.sync_api import sync_playwright, expect
base = sys.argv[1]; exe = sys.argv[2] if len(sys.argv) > 2 else None
ROOT = pathlib.Path(__file__).resolve().parent.parent
CODE = json.loads(subprocess.run(['node', str(ROOT / 'tests/make-code.cjs')], check=True, capture_output=True, text=True).stdout)
PAGE = {'poison-bow': 'board.html', 'ice-shot': 'ice-shot/index.html', 'eviscerate': 'builds/eviscerate/index.html', 'frostflame': 'builds/frostflame/index.html'}
AUDIT = (ROOT / 'tests/layout-audit.js').read_text(encoding='utf-8')
errs = []
def watch(g):
    g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); return g
def put(t, code):
    t('.me-in').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", code)  # 一貼上就會讀，框會整個換掉，fill() 會以為沒填成功
def paste(t, code, ok=True):
    """按「貼上角色代碼／更新」，把代碼貼進框裡"""
    t('#me [data-me="paste"]').click(); expect(t('.me-in')).to_be_editable(); put(t, code)
    if ok: expect(t('.me-in')).to_be_hidden(timeout=15000); expect(t('.me-err')).to_have_text('')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    # 一、完全照攻略做的角色：每個流派每個階段都是 100%，畫面上沒有任何「缺」
    for id, codes in CODE['follow'].items():
        c = b.new_context(viewport={'width': 390, 'height': 844}); g = watch(c.new_page()); t = g.locator
        g.goto(base + PAGE[id] + '?embed=1'); expect(t('#me .me-lead')).to_be_visible(); expect(t('[data-me-tag]')).to_have_text('固定攻略・可以貼角色來比')
        for i, code in enumerate(codes):
            paste(t, code); t('[data-me-stage]').select_option(str(i)); at = f'{id} 階段 {i + 1}'
            assert t('.me-box .bar').get_attribute('aria-valuenow') == '100', (at, t('#me').inner_text())
            expect(t('.me-all')).to_contain_text('都到齊了'); expect(t(f'.stab >> nth={i}')).to_have_attribute('aria-selected', 'true')
            assert t('#stage-skills .me-mark.no, #stage-skills .lk.me-no, #stage-view .me-mark.no').count() == 0, at
            assert t('#stage-skills .sk .sk-tags .me-mark.ok').count() == t('#stage-skills .sk').count(), at
            t('#stage-star').scroll_into_view_if_needed(); t('.star-load').wait_for(state='detached')
            have, of = re.search(r'你點了 (\d+)／(\d+) 個', t('.star-sum').inner_text()).groups(); assert have == of, (at, have, of)
        expect(t('[data-me-tag]')).to_have_text('已跟你的 90 級角色比對'); c.close()

    # 二、剪貼簿、貼錯、讀不到對照表、太舊的瀏覽器、重新整理
    c = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['clipboard-read', 'clipboard-write']); g = watch(c.new_page()); t = g.locator
    g.goto(base + PAGE['eviscerate'] + '?embed=1'); clip = lambda s: g.evaluate('s=>navigator.clipboard.writeText(s)', s); go = t('#me [data-me="paste"]')
    for text, say in [('https://poe.ninja/poe2/builds', '這是網址，不是代碼'), ('https://poe2db.tw/pob/4I0W4NXQBV', '這是分享網址，不是代碼'), ('今天吃什麼', '剪貼簿裡的東西不是角色代碼'), (CODE['poison'][:900], '代碼不完整'), (CODE['poe1'], '一代的代碼')]:
        clip(text); go.click(); expect(t('.me-err')).to_contain_text(say); expect(t('.me-in')).to_be_visible(); expect(go).to_have_text('貼上角色代碼')
    clip('https://pobb.in/Ab-9_x'); go.click(); expect(t('.me-err a')).to_have_attribute('href', 'https://pobb.in/pob/Ab-9_x'); expect(t('.me-err a')).to_have_attribute('rel', 'noopener noreferrer')
    t('.me-in').fill('abc'); t('[data-me="read"]').click(); expect(t('.me-err')).to_contain_text('這不是角色代碼'); assert t('.me-err a').count() == 0
    t('.me-in').fill(''); t('[data-me="read"]').click(); expect(t('.me-err')).to_contain_text('還沒有貼到東西')
    t('[data-me="close"]').click(); expect(t('.me-in')).to_be_hidden(); expect(t('.me-err')).to_have_text('')
    t('[data-me="how"]').click(); expect(t('.me-how')).to_be_visible(); t('[data-me="how"]').click(); expect(t('.me-how')).to_be_hidden()
    clip(CODE['follow']['eviscerate'][3]); go.click(); expect(t('.me-top')).to_be_visible(timeout=15000); expect(t('.me-in')).to_be_hidden()
    expect(t('.me-top')).to_contain_text('90 級'); expect(t('#a-str')).to_have_value('30'); expect(t('.stab[aria-selected="true"]')).to_contain_text('階段四')
    # 清單：一鍵把做到的打勾，再按就沒有這顆了；重新整理後角色和勾選都在，小工具不會又被改掉
    n = int(re.search(r'\d+', t('.me-tick button').inner_text()).group()); assert n >= 4, n; t('.me-tick button').click()
    assert t('#stage-view .ck[aria-checked="true"]').count() == n; assert t('.me-tick').count() == 0
    t('#a-str').fill('77'); t('#tab-s1').click(); g.reload(); expect(t('.me-top')).to_contain_text('90 級'); expect(t('#tab-s1')).to_have_attribute('aria-selected', 'true'); expect(t('#a-str')).to_have_value('77')
    # 展開的分類，換階段之後還是開著；「看裝備」會捲過去
    t('.me-g[data-g="skill"] summary').click(); t('[data-me-stage]').select_option('5'); assert t('.me-g[data-g="skill"]').evaluate('e=>e.open'); assert t('.me-g[data-g="skill"] .me-rows li').count() > 0
    t('[data-me-go="skills"]').click(); assert abs(t('#skills').evaluate('e=>e.getBoundingClientRect().top')) < 90
    # 移除要按兩次，中途放著會取消
    t('[data-me="drop"]').click(); expect(t('[data-me="drop"]')).to_have_text('確定移除'); expect(t('.me-end')).to_contain_text('章節獎勵也會清掉'); expect(t('[data-me="drop"]')).to_have_text('移除角色', timeout=9000)
    t('[data-me="drop"]').click(); t('[data-me="drop"]').click(); expect(t('.me-lead')).to_be_visible(); assert t('.me-mark, .me-now, .me-no').count() == 0; expect(t('[data-me-tag]')).to_have_text('固定攻略・可以貼角色來比')
    assert g.evaluate('localStorage.getItem("poe2-board.myChar")') is None and t('#stage-view .ck[aria-checked="true"]').count() == 0; t('#tab-s4').click(); assert t('#stage-view .ck[aria-checked="true"]').count() == n
    # 名稱裡塞網頁碼：只能當文字顯示
    evil = subprocess.run(['node', '-e', "const M=require(process.argv[1]);process.stdout.write(M.pack(M.xml(M.poison()).replace(/nameSpec=\"[^\"]*\"/g,'nameSpec=\"&lt;img src=x onerror=window.hit=1&gt;\"').replace(/Cultist Bow/g,'&lt;img src=x onerror=window.hit=1&gt;')))", str(ROOT / 'tests/make-code.cjs')], check=True, capture_output=True, text=True).stdout
    paste(t, evil); g.wait_for_timeout(300); assert g.evaluate('window.hit') is None and t('#me img, #stage-gear .me-now img').count() == 0
    # 沒有面板數字、別的職業：要說明白，不要亂報抗性不夠
    paste(t, CODE['witch']); expect(t('.me-box')).to_contain_text('你的角色是女巫'); expect(t('.me-box')).to_contain_text('沒有附面板數字'); assert t('.me-res').count() == 0 and '抗性差' not in t('#me').inner_text()
    paste(t, CODE['newbie']); expect(t('.me-top')).to_contain_text('12 級'); expect(t('.me-top')).to_contain_text('還沒昇華'); expect(t('.me-res li[data-el="lightning"]')).to_contain_text('缺 78'); c.close()
    # 存壞的、舊版的角色資料：當作沒貼過
    c = b.new_context(viewport={'width': 390, 'height': 844}); g = watch(c.new_page()); t = g.locator; g.goto(base + PAGE['frostflame'] + '?embed=1')
    for bad in ('{壞掉', '{"v":0,"key":"x"}', 'null', '[]'): g.evaluate('s=>localStorage.setItem("poe2-board.myChar",s)', bad); g.reload(); expect(t('#me .me-lead')).to_be_visible(); expect(t('#stage-skills .sk').first).to_be_visible()
    # 網路斷掉：說得出來，再按一次就好
    g.route('**/names-1_0.json', lambda r: r.abort()); keep = len(errs); t('#me [data-me="paste"]').click(); put(t, CODE['poison']); expect(t('.me-err')).to_contain_text('對照表讀不到'); g.unroute('**/names-1_0.json'); del errs[keep:]
    paste(t, CODE['poison']); expect(t('.me-top')).to_contain_text('38 級')
    # 瀏覽器不給存：這次還是看得到
    g.evaluate('localStorage.clear()'); g.add_init_script('const s=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="poe2-board.myChar")throw new Error("full");return s.call(this,k,v)}'); g.reload(); paste(t, CODE['poison']); expect(t('.me-top')).to_contain_text('38 級'); c.close()
    c = b.new_context(viewport={'width': 390, 'height': 844}); g = watch(c.new_page()); t = g.locator; g.add_init_script('delete window.DecompressionStream'); g.goto(base + PAGE['frostflame'] + '?embed=1'); paste(t, CODE['poison'], False); expect(t('.me-err')).to_contain_text('這個瀏覽器太舊'); c.close()

    # 三、毒爆頁：整頁換成自己的角色；原本勾過的獎勵帶過去，代碼看得出來的幫忙勾，移除後回到示範
    c = b.new_context(viewport={'width': 390, 'height': 844}); g = watch(c.new_page()); t = g.locator; g.goto(base + PAGE['poison-bow'] + '?embed=1'); expect(t('#me .me-lead')).to_be_visible(timeout=15000)
    total = lambda: t('#total-count').inner_text().split('／')[0]; before = int(total()); expect(t('#hero-meta')).to_contain_text('示範資料')
    act = t('[data-act="4"]'); act.click(); t('[data-act="4"][aria-expanded="true"]').wait_for(); t('#rewards [data-reward]:not([disabled])').last.click(); expect(t('#total-count')).to_contain_text(f'{before + 1}／')
    paste(t, CODE['poison']); expect(t('#hero-meta')).to_contain_text('角色同步', timeout=15000); expect(t('#total-count')).to_contain_text(f'{before + 1}／'); expect(t('#resync-btn')).to_have_text('更新角色'); expect(t('.poe-sync-state')).to_have_text('貼上的角色')
    assert t('.me-box .bar').get_attribute('aria-valuenow') == '100', t('#me').inner_text(); assert t('.poe-demo-badge').count() == 0
    assert '毒爆箭矢' in t('#skills .skill-name').first.inner_text(); expect(t('#hero-gaps')).to_contain_text('缺 24'); expect(t('#gear')).to_contain_text('教徒之弓')
    paste(t, CODE['poison2']); expect(t('.me-top')).to_contain_text('45 級'); expect(t('#hero-gaps')).to_contain_text('已滿 75%', timeout=15000); after = int(total()); assert after > before + 1, after
    paste(t, CODE['poison']); expect(t('#hero-gaps')).to_contain_text('缺 24', timeout=15000); assert int(total()) == after, '換一份看不出來的代碼，不能把勾掉的取消'
    g.reload(); expect(t('.me-top')).to_contain_text('38 級', timeout=15000); expect(t('#total-count')).to_contain_text(f'{after}／'); expect(t('#hero-gaps')).to_contain_text('缺 24')
    t('#resync-btn').click(); expect(t('.me-in')).to_be_visible(); t('[data-me="close"]').click(); assert t('.modal').count() == 0
    t('[data-me-go="passives"]').evaluate('e=>e.closest("details").open=true'); t('[data-me-go="passives"]').click(); assert abs(t('#tree').evaluate('e=>e.getBoundingClientRect().top')) < 90
    t('[data-me="drop"]').click(); t('[data-me="drop"]').click(); expect(t('#hero-meta')).to_contain_text('示範資料', timeout=15000); expect(t('.me-lead')).to_be_visible(); expect(t('#total-count')).to_contain_text(f'{before + 1}／')
    # 從「更多」刪掉角色，上面的卡片也要一起清；頁面資料被清掉時會自己補回來
    paste(t, CODE['poison']); expect(t('#hero-meta')).to_contain_text('角色同步', timeout=15000); g.on('dialog', lambda d: d.accept()); t('#more-btn').click(); t('#delete-btn').click(); expect(t('.me-lead')).to_be_visible(timeout=15000); expect(t('#hero-meta')).to_contain_text('示範資料'); assert g.evaluate('localStorage.getItem("poe2-board.myChar")') is None
    paste(t, CODE['poison']); expect(t('#hero-meta')).to_contain_text('角色同步', timeout=15000)
    g.evaluate('()=>PoeBoard.db.remove("pasted-code")'); g.reload(); expect(t('#hero-meta')).to_contain_text('角色同步', timeout=15000); expect(t('.me-top')).to_contain_text('38 級'); c.close()

    # 四、在外殼裡：一頁貼，每頁都跟著換；移除也是；「看章節獎勵」會跳到毒爆的進度
    c = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['clipboard-read', 'clipboard-write']); g = watch(c.new_page()); g.goto(base + '?build=frostflame'); F = lambda id: g.frame_locator('#shell-frame-' + id).locator
    names = {'poison-bow': '毒爆箭矢', 'ice-shot': '冰霜射擊', 'eviscerate': '剔骨雙劍', 'frostflame': '冰炎龍捲'}; show = lambda id: g.get_by_role('tab', name=names[id]).click()
    for id in ('poison-bow', 'ice-shot', 'eviscerate', 'frostflame'): show(id); expect(F(id)('#me .me-lead')).to_be_visible(timeout=15000)
    g.evaluate('s=>navigator.clipboard.writeText(s)', CODE['poison2']); show('frostflame'); F('frostflame')('#me [data-me="paste"]').click()  # 內嵌頁裡也讀得到剪貼簿，按一下就好
    for id in names: show(id); expect(F(id)('.me-top')).to_contain_text('45 級', timeout=15000)
    show('poison-bow'); expect(F('poison-bow')('#hero-meta')).to_contain_text('角色同步', timeout=15000)
    show('ice-shot'); f = F('ice-shot'); f('.me-g[data-g="quest"] summary').click(); f('[data-me-go="quest"]').click(); expect(g.get_by_role('tab', name='毒爆箭矢')).to_have_attribute('aria-selected', 'true'); g.wait_for_timeout(600); assert abs(F('poison-bow')('#rewards').evaluate('e=>e.getBoundingClientRect().top')) < 120
    paste(F('poison-bow'), CODE['newbie']); show('ice-shot'); expect(f('.me-top')).to_contain_text('12 級', timeout=15000)
    f('[data-me="drop"]').click(); f('[data-me="drop"]').click()
    for id in names: show(id); expect(F(id)('#me .me-lead')).to_be_visible(timeout=15000)
    expect(F('poison-bow')('#hero-meta')).to_contain_text('示範資料', timeout=15000); c.close()

    # 五、版面：有角色時每頁每個階段都不能左右捲、字不能出框、按鈕夠高
    for w, h in [(360, 740), (390, 844), (820, 1180), (1280, 900)]:
        c = b.new_context(viewport={'width': w, 'height': h}); g = watch(c.new_page()); t = g.locator
        for k, id in enumerate(PAGE):
            g.goto(base + PAGE[id] + '?embed=1'); expect(t('#me .sec-h')).to_be_visible(timeout=15000); g.evaluate(AUDIT)
            if k == 0: t('#me [data-me="paste"]').click(); t('#me [data-me="how"]').click(); assert not g.evaluate('layoutAudit()'), (w, '貼代碼', g.evaluate('layoutAudit()')); paste(t, CODE['witch' if w == 820 else 'poison2'])
            expect(t('.me-top')).to_be_visible(timeout=15000); g.wait_for_timeout(500)
            for i in range(max(1, t('.stab').count())):
                if t('.stab').count(): t('.stab').nth(i).click()
                g.evaluate("document.querySelectorAll('details').forEach(e=>e.open=true)"); found = g.evaluate('layoutAudit()'); assert not found, (w, id, i + 1, found)
                assert g.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 0, (w, id, i + 1)
            small = t('#me').evaluate("e=>[...e.querySelectorAll('button,select,summary,a.btn')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<43.5).map(x=>x.outerHTML.slice(0,80))"); assert not small, (w, id, small)
        c.close()
    b.close()
assert not errs, errs
print('char smoke passed')
