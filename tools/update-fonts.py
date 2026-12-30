#!/usr/bin/env python3
"""標題字型只收「頁面真的用到的字」，手機才載得快。加了新標題、新技能名稱之後跑一次，
不然新字會退回系統字型，看起來粗細不一。只會增加字，不會刪掉原本就有的字。

  python3 tools/update-fonts.py --font NotoSerifCJK-Bold.ttc --chrome /usr/bin/google-chrome
  python3 tools/update-fonts.py --check --chrome /usr/bin/google-chrome      只檢查有沒有缺字（tools/test.sh 會跑）

字型：Noto Serif CJK Bold（ttc，預設取第 3 個＝繁體）或 Noto Serif TC Bold（otf，加 --index 0）。
需要：pip install playwright fonttools brotli"""
import argparse, functools, http.server, json, os, pathlib, subprocess, tempfile, threading
from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
a.add_argument('--font'); a.add_argument('--index', type=int, default=3); a.add_argument('--chrome'); a.add_argument('--check', action='store_true')
a = a.parse_args()
if not (a.font or a.check): raise SystemExit('要給 --font 或 --check')
missing = []

# 展開所有摺疊，收集標題字型實際顯示的字（含 ::before 之類的字）
JS = """()=>{document.querySelectorAll('details').forEach(d=>d.open=true);const o=new Set(),w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while(w.nextNode()){const e=w.currentNode.parentElement;if(e&&getComputedStyle(e).fontFamily.startsWith('BoardSerif'))for(const c of w.currentNode.data)o.add(c)}
for(const e of document.querySelectorAll('*'))for(const p of ['::before','::after']){const s=getComputedStyle(e,p);if(s.fontFamily.startsWith('BoardSerif')&&/^"/.test(s.content))for(const c of s.content)o.add(c)}return [...o].join('')}"""
BASE = set('0123456789.,%／+－-×→・：（）「」、。，？！階段一二三四五六七八九十完成資料載入失敗攻略重新整理前往看我該去獎勵市集更多匯入預覽備份'
           '跟你的角色比這個階段開荒示範先補樣數值裝備技能天賦任務獎勵貼上代碼讀取中級—…')  # 第二行是貼了角色才會出現的字（char-panel.js）
PAGES = [('ice-shot/index.html', 'ice-shot/assets/ice-serif.woff2'), ('builds/eviscerate/index.html', 'builds/eviscerate/assets/evis-serif.woff2'), ('builds/frostflame/index.html', 'builds/frostflame/assets/loop-serif.woff2'),
         ('board.html', 'assets/board-serif.woff2'), ('compare.html', 'assets/board-serif.woff2')]

def write(chars, out):
    out = ROOT / out
    if a.check:
        lost = sorted(c for c in chars - set(map(chr, TTFont(out).getBestCmap())) if ord(c) > 0x2e7f)
        if lost: missing.append(f'{out.relative_to(ROOT)} 缺：{"".join(lost)}')
        return
    if out.exists(): chars |= set(map(chr, TTFont(out).getBestCmap()))
    with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf8') as t: t.write(''.join(sorted(c for c in chars if ord(c) >= 32)))
    subprocess.check_call(['pyftsubset', a.font, f'--font-number={a.index}', f'--text-file={t.name}', '--flavor=woff2', '--layout-features=kern', f'--output-file={out}'])
    os.unlink(t.name); print(f'{out.relative_to(ROOT)}  {len(TTFont(out).getBestCmap())} 字  {out.stat().st_size // 1024} KB')

reg = json.loads((ROOT / 'data/builds.json').read_text(encoding='utf8'))
write(set(reg['title'] + ''.join(b['label'] + b.get('subtitle', '') + b.get('school', '') for b in reg['builds']) + ''.join(c['label'] for c in reg['categories']) + '讀取失敗先顯示'), 'assets/shell-serif.woff2')

site = tempfile.mkdtemp(); subprocess.check_call([str(ROOT / 'tools/stage.sh'), site], stdout=subprocess.DEVNULL)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=site)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=a.chrome, args=['--no-sandbox'])
    for url, out in PAGES:
        s = set(BASE)
        for wide in (1280, 390):  # 手機版有些地方（表格變卡片）才會用到標題字型
            g = b.new_page(viewport={'width': wide, 'height': 900}); g.goto(f'http://127.0.0.1:{srv.server_port}/poe2-board/{url}?embed=1'); g.wait_for_timeout(1500)
            g.evaluate('window.guideLoadRest&&guideLoadRest()'); g.wait_for_timeout(1500); s |= set(g.evaluate(JS))
            for i in range(g.locator('.stab').count()): g.locator('.stab').nth(i).click(); s |= set(g.evaluate(JS))
            if url == 'board.html':
                for sel in ['[data-treemode="asc"]', '#char-btn', '#more-btn']:
                    g.locator(sel).click(force=True); g.wait_for_timeout(300); s |= set(g.evaluate(JS))
            g.close()
        write(s, out)
    b.close()
if missing: raise SystemExit('標題字型缺字，會粗細不一，跑一次 tools/update-fonts.py：\n  ' + '\n  '.join(missing))
if a.check: print('標題字型沒有缺字')
