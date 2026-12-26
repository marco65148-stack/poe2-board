"""本機回歸測試：python tests/frostflame-smoke.py http://localhost:8099/poe2-board/ [chrome 路徑]
每一個按鈕都按一次：六個階段、複製、勾選、判斷器的每一種組合、屬性檢查、冷卻恢復計算器、星盤。"""
import itertools, json, pathlib, re, sys
from playwright.sync_api import sync_playwright, expect
base = sys.argv[1]; exe = sys.argv[2] if len(sys.argv) > 2 else None
D = json.loads((pathlib.Path(__file__).resolve().parent.parent / 'builds/frostflame/assets/build_data.json').read_text(encoding='utf-8'))
errs = []
def watch(g):
    g.on('pageerror', lambda e: errs.append(str(e))); g.on('response', lambda r: errs.append(f'{r.status} {r.url}') if r.status >= 400 else None); return g
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    for w, h in [(360, 640), (390, 844), (768, 1024), (1440, 900)]:
        g = watch(b.new_page(viewport={'width': w, 'height': h})); g.goto(base + '?build=frostflame')
        f = g.frame_locator('#shell-frame-frostflame'); f.locator('.stab').first.wait_for()
        for i in range(1, 7):
            f.locator(f'#tab-s{i}').click()
            over = f.locator('html').evaluate('e=>e.scrollWidth-e.clientWidth'); assert over <= 0, (w, i, over)
            small = f.locator('body').evaluate("e=>[...e.querySelectorAll('button,select,.btn')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<39.5).map(x=>x.className+x.textContent)"); assert not small, small
        assert f.locator('.hero-art').evaluate('e=>e.complete&&e.naturalWidth>0'); g.close()
    c = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['clipboard-read', 'clipboard-write']); g = watch(c.new_page())
    g.goto(base + 'builds/frostflame/index.html'); g.wait_for_url('**/?build=frostflame')  # 單獨開啟會導回外殼
    f = g.frame_locator('#shell-frame-frostflame'); t = lambda s: f.locator(s); t('#hero-next-go').wait_for()
    # 每個階段的每個複製按鈕：真的複製到對的字
    copied = 0
    for i, s in enumerate(D['stages'], 1):
        t(f'#tab-s{i}').click(); expect(t('#hero-next-text')).to_have_text(s['next']); expect(t('#hero-next-go')).to_have_text('前往階段' + '一二三四五六'[i - 1])
        assert t('#stage-skills .sk').count() == len(s['skills']) and t('#stage-gear .item').count() == len(s['gear']) and t('#stage-view .ck').count() == len(s['checks'])
        box = '#stage-skills [data-copy],#stage-gear [data-copy]' + (',#gear-view [data-copy]' if i == 1 else '')
        for k in range(t(box).count()):
            btn = t(box).nth(k); want = btn.get_attribute('data-copy'); btn.click(); expect(t('#toast')).to_have_text('已複製：' + want)
            assert g.evaluate('navigator.clipboard.readText()') == want; copied += 1
    assert copied > 150, copied
    # 打王四步、摺疊、頁首的前往按鈕、清單上的來源連結
    for k in range(4): t(f'[data-step="{k}"]').click(); expect(t(f'[data-step="{k}"]')).to_have_attribute('aria-pressed', 'true')
    for k in range(t('details.fold > summary').count()):
        d = t('details.fold > summary').nth(k); d.scroll_into_view_if_needed(); was = d.evaluate('e=>e.parentNode.open'); d.click(); assert d.evaluate('e=>e.parentNode.open') != was
    links = f.locator('a[target="_blank"]').evaluate_all('a=>a.map(x=>[x.href,x.rel])'); assert links and all(u.startswith('http') and 'noopener' in r for u, r in links), links
    t('#hero-next-go').click(); g.wait_for_timeout(1500); assert abs(t('#stages').evaluate('e=>e.getBoundingClientRect().top')) < 60
    # 判斷器：全部 80 種組合都要給得出答案；挑幾種看對不對
    said = {}
    for lv, have, div in itertools.product(range(5), range(4), range(4)):
        for q, v in (('lv', lv), ('have', have), ('div', div)): t('#f-' + q).select_option(str(v))
        t('#finder-go').click(); tag = t('#finder-result .tag').text_content(); said[lv, have, div] = tag
        expect(t('.stab[aria-selected="true"] b')).to_have_text(tag); assert '—' not in t('#finder-result').text_content() and 'undefined' not in t('#finder-result').text_content()
    for key, want in {(0,0,0):'階段一',(1,0,0):'階段二',(2,0,3):'階段二',(2,1,1):'階段三',(3,1,1):'階段三',(3,2,1):'階段四',(4,1,3):'階段三',(4,2,0):'階段四',(4,2,2):'階段五',(4,2,3):'階段五',(4,3,0):'階段六'}.items(): assert said[key] == want, (key, said[key])
    t('#finder-result [data-goto]').click(); expect(t('.stab[aria-selected="true"] b')).to_have_text(said[4, 3, 3])
    # 屬性檢查：範例角色全過；少一點就要說差多少
    fill = lambda **k: [t('#a-' + n).fill(str(v)) for n, v in k.items()]
    fill(str=40, dex=44, int=222); expect(t('#attr-out')).to_contain_text('全部裝得上')
    fill(str=30); expect(t('#attr-out')).to_contain_text('力量差 8'); expect(t('#attr-out')).to_contain_text('有 3 項還裝不上')
    fill(int=100); expect(t('#attr-out')).to_contain_text('智慧差 57'); fill(dex=-1); expect(t('#attr-out')).to_contain_text('敏捷請輸入 0～999'); fill(dex=''); expect(t('#attr-out')).to_contain_text('三格都填')
    # 冷卻恢復計算器：每一格開關、手動輸入、重新整理後還記得
    expect(t('#cd-sum')).to_have_text('冷卻恢復 +150%'); expect(t('#k-tornado')).to_have_text('2.4 秒'); expect(t('#k-gale')).to_have_text('1.00 秒'); expect(t('#k-burst')).to_have_text('0.40 秒')
    assert t('.beat.tornado i').count() == 5 and t('.beat.gale i').count() == 10 and t('.beat.burst i').count() == 25
    total = 150
    for x in D['cdr']['items']:
        on = t(f'[data-cd="{x["id"]}"]').get_attribute('aria-pressed') == 'true'; t(f'[data-cd="{x["id"]}"]').click(); total += -x['v'] if on else x['v']; expect(t('#cd-sum')).to_have_text(f'冷卻恢復 +{total}%')
    expect(t('#cd-sum')).to_have_text('冷卻恢復 +40%'); t('[data-cd="khatal"]').click(); expect(t('#k-tornado')).to_have_text('6.0 秒'); expect(t('#k-note')).to_contain_text('原速')
    t('#k-more').fill('100'); expect(t('#k-tornado')).to_have_text('3.0 秒'); expect(t('#k-gale')).to_have_text('1.25 秒'); t('#k-more').fill('999'); expect(t('#k-note')).to_contain_text('0～300'); expect(t('#k-more')).to_have_attribute('aria-invalid', 'true'); t('#k-more').fill('100')
    # 勾選、階段選單、重新整理後都記得；不會動到剔骨的進度
    t('#tab-s2').click()
    for k in range(4): t(f'[data-ck="s2-{k}"]').click()
    expect(t('#total-count')).to_contain_text('4／25'); expect(t('#tab-s2 small')).to_have_text('完成 4／4'); t('[data-ck="s2-0"]').click(); expect(t('#total-count')).to_contain_text('3／25')
    for area in ('skills', 'gear', 'passives'):
        for i in range(6): t(f'#{area} [data-pick]').first.select_option(f's{i + 1}'); expect(t(f'#tab-s{i + 1}')).to_have_attribute('aria-selected', 'true')
    g.reload(); expect(t('#total-count')).to_contain_text('3／25'); expect(t('#tab-s6')).to_have_attribute('aria-selected', 'true'); expect(t('#k-tornado')).to_have_text('3.0 秒'); assert t('#a-str').input_value() == '30'
    g.get_by_role('tab', name='剔骨雙劍').click(); expect(g.frame_locator('#shell-frame-eviscerate').locator('#total-count')).to_contain_text('0／27')
    g.get_by_role('tab', name='冰炎龍捲').click()
    # 星盤：最後一檔的另一個起點和不用連路的三個大點都要亮，說明要寫出來；按鈕都按一次
    t('#stage-star').scroll_into_view_if_needed(); t('.star-load').wait_for(state='detached'); expect(t('.star-sum')).to_contain_text('起點換成女巫／女術者')
    lit = t('#stage-star').evaluate('h=>[54447,44683,19722,34473,52191].map(i=>h.starMap.allocated.has(i))'); assert lit == [True, False, True, True, True], lit
    for z in ('in', 'out', 'reset', 'focus', 'full', 'full'): t(f'[data-zoom="{z}"]').click(); g.wait_for_timeout(120)
    for m in ('asc', 'tree'): t(f'[data-mode="{m}"]').click()
    for k in range(t('.star-diff .star-go').count()): name = t('.star-diff .star-go').nth(k).text_content(); t('.star-diff .star-go').nth(k).click(); expect(t('.star-node b')).to_have_text(name)
    if not t('.star-more').evaluate('e=>e.open'): t('.star-more summary').click()
    for k in range(t('[data-filter]').count()): t('[data-filter]').nth(k).click()
    t('[data-whole]').click(); expect(t('[data-whole]')).to_have_text('只看路線'); t('[data-whole]').click()
    # 比較卡：四張都在，按了會切過去
    if not t('#compare').evaluate('e=>e.open'): t('#compare > summary').click()
    assert t('.bcard').count() == 4; expect(t('.bcard .now')).to_have_text('你正在看這套')
    t('[data-build="ice-shot"]').click(); expect(g.locator('#shell-tab-ice-shot')).to_have_attribute('aria-selected', 'true')
    b.close()
assert not errs, errs
print(f'frostflame smoke passed：複製按鈕 {copied} 個、判斷器 80 種組合、星盤和計算器都按過')
