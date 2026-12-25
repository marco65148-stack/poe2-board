"""本機回歸測試：python tests/eviscerate-smoke.py http://localhost:8099/poe2-board/ [chrome 路徑]
需先把網站照 pages.yml 的方式組好並用網頁伺服器開啟；需要 playwright。"""
import sys
from playwright.sync_api import sync_playwright, expect
base = sys.argv[1]; exe = sys.argv[2] if len(sys.argv) > 2 else None
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    for w, h in [(360, 640), (390, 844), (768, 1024), (1440, 900)]:
        g = b.new_page(viewport={'width': w, 'height': h})
        g.on('pageerror', lambda e: errs.append(str(e)))
        g.on('response', lambda r: errs.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        g.goto(base + '?build=eviscerate')
        f = g.frame_locator('#shell-frame-eviscerate'); f.locator('.stab').first.wait_for()
        for i in range(1, 7):
            f.locator(f'#tab-s{i}').click()
            over = f.locator('html').evaluate('e=>e.scrollWidth-e.clientWidth'); assert over <= 0, (w, i, over)
            small = f.locator('body').evaluate("e=>[...e.querySelectorAll('button,select,.btn')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<39.5).map(x=>x.className+x.textContent)"); assert not small, small
        assert f.locator('.hero-art').evaluate('e=>e.complete&&e.naturalWidth>0')
        g.close()
    c = b.new_context(viewport={'width': 1280, 'height': 900}); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(base + 'builds/eviscerate/index.html'); g.wait_for_url('**/?build=eviscerate')  # 單獨開啟會導回外殼
    f = g.frame_locator('#shell-frame-eviscerate'); t = lambda s: f.locator(s)
    expect(t('#k-count')).to_have_text('12'); t('[data-orb="6"]').click(); expect(t('#k-count')).to_have_text('18')
    t('#k-q').check(); expect(t('#k-count')).to_have_text('24'); t('#k-dual').check(); expect(t('#k-note')).to_contain_text('48 次')
    t('#a-str').fill('286'); t('#a-dex').fill('156'); expect(t('#attr-out')).to_contain_text('全部裝得上')
    t('#a-giant').check(); expect(t('#attr-out')).to_contain_text('艾格納（符鑄版）（282／156）'); expect(t('#attr-out')).to_contain_text('敏捷差 18')  # 符鑄綠獠牙 174
    t('#a-str').fill('-1'); expect(t('#attr-out')).to_contain_text('0～999'); t('#a-str').fill('280'); expect(t('#attr-out')).to_contain_text('力量差 2')
    for (lv, sw, rg), want in {(0,0,0):'階段一',(1,1,0):'階段二',(2,2,1):'階段三',(4,1,0):'階段三',(3,2,1):'階段四',(4,2,1):'階段四',(4,3,1):'階段六'}.items():
        t('#f-lv').select_option(str(lv)); t('#f-sword').select_option(str(sw)); t('#f-ring').select_option(str(rg)); t('#finder-go').click()
        expect(t('#finder-result .tag')).to_have_text(want)
    t('#tab-s1').click(); t('[data-ck="s1-0"]').click(); expect(t('#total-count')).to_contain_text('1／27')
    g.get_by_role('tab', name='冰霜射擊').click(); g.frame_locator('#shell-frame-ice-shot').locator('#hero-next-text').wait_for()
    g.get_by_role('tab', name='毒爆箭矢').click(); g.frame_locator('#shell-frame-poison-bow').locator('.poe-res-panel').wait_for()
    g.reload(); g.get_by_role('tab', name='剔骨雙劍').click(); expect(t('#total-count')).to_contain_text('1／27')
    b.close()
assert not errs, errs
print('eviscerate smoke passed')
