#!/usr/bin/env python3
"""標題字型只收「頁面真的用到的字」，手機才載得快。加了新標題、新技能名稱之後跑一次，
不然新字會退回系統字型，看起來粗細不一。只會增加字，不會刪掉原本就有的字。

  python3 tools/update-fonts.py --font NotoSerifCJK-Bold.ttc --chrome /usr/bin/google-chrome

字型：Noto Serif CJK Bold（ttc，預設取第 3 個＝繁體）或 Noto Serif TC Bold（otf，加 --index 0）。
需要：pip install playwright fonttools brotli"""
import argparse, functools, http.server, json, os, pathlib, subprocess, tempfile, threading
from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
a.add_argument('--font', required=True); a.add_argument('--index', type=int, default=3); a.add_argument('--chrome')
a = a.parse_args()

# 展開所有摺疊，收集標題字型實際顯示的字（含 ::before 之類的字）
JS = """()=>{document.querySelectorAll('details').forEach(d=>d.open=true);const o=new Set(),w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while(w.nextNode()){const e=w.currentNode.parentElement;if(e&&getComputedStyle(e).fontFamily.startsWith('BoardSerif'))for(const c of w.currentNode.data)o.add(c)}
for(const e of document.querySelectorAll('*'))for(const p of ['::before','::after']){const s=getComputedStyle(e,p);if(s.fontFamily.startsWith('BoardSerif')&&/^"/.test(s.content))for(const c of s.content)o.add(c)}return [...o].join('')}"""
BASE = set('0123456789.,%／+－-×→・：（）「」、。，？！階段一二三四五六七八九十完成資料載入失敗攻略重新整理前往看我該去獎勵市集更多匯入預覽備份')
PAGES = [('ice-shot/index.html', 'ice-shot/assets/ice-serif.woff2'), ('builds/eviscerate/index.html', 'builds/eviscerate/assets/evis-serif.woff2'), ('board.html', 'assets/board-serif.woff2')]

def write(chars, out):
    out = ROOT / out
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
        g = b.new_page(); g.goto(f'http://127.0.0.1:{srv.server_port}/poe2-board/{url}?embed=1'); g.wait_for_timeout(2500); s = set(BASE) | set(g.evaluate(JS))
        for i in range(g.locator('.stab').count()): g.locator('.stab').nth(i).click(); s |= set(g.evaluate(JS))
        if url == 'board.html':
            for sel in ['[data-treemode="asc"]', '#char-btn', '#more-btn']:
                g.locator(sel).click(force=True); g.wait_for_timeout(300); s |= set(g.evaluate(JS))
        write(s, out); g.close()
    b.close()
