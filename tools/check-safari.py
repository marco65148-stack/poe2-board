#!/usr/bin/env python3
"""用 Safari 的引擎（WebKit）檢查每一頁版面。iPhone 上所有瀏覽器都是這個引擎，有些排版問題 Chrome 看不出來。

    apt-get install -y webkit2gtk-driver xvfb && pip install selenium
    python3 tools/check-safari.py [寬度…，預設 360 390 430] [--shots 資料夾]

每一頁、每個階段、所有摺疊都打開，跑 tests/layout-audit.js；再貼上一份角色代碼（Safari 引擎要解得開），每一頁重跑一次。
加 --shots 會把每一段畫面存成圖，用眼睛看一遍。
"""
import functools
import http.server
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import threading
import time

from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = {'冰霜': 'ice-shot/index.html', '剔骨': 'builds/eviscerate/index.html', '冰炎': 'builds/frostflame/index.html', '衰敗': 'builds/decay/index.html', '比較': 'compare.html'}
OPEN = """document.querySelectorAll('details').forEach(e=>e.open=true);
document.querySelectorAll('[data-act]').forEach(e=>0);for(let i=1;i<7;i++){const h=document.querySelector(`[data-act="${i}"]`);if(h&&h.getAttribute('aria-expanded')!='true')h.click()}
const m=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='展開');if(m)m.click();window.guideLoadRest&&guideLoadRest()"""


# 貼代碼：和使用者在手機上長按貼上一樣，框裡一有內容就會讀
PASTE = """document.querySelector('#me [data-me="paste"]').click();setTimeout(()=>{const e=document.querySelector('.me-in');e.value=arguments[0];e.dispatchEvent(new Event('input',{bubbles:true}))},150)"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x):
        pass


def main():
    args, shots = sys.argv[1:], None
    if '--shots' in args:
        i = args.index('--shots')
        shots = pathlib.Path(args[i + 1])
        shots.mkdir(parents=True, exist_ok=True)
        del args[i:i + 2]
    widths = [int(x) for x in args] or [360, 390, 430]
    site = pathlib.Path(tempfile.mkdtemp())
    subprocess.check_call([str(ROOT / 'tools/stage.sh'), str(site)], stdout=subprocess.DEVNULL)
    (site / 'frame.html').write_text('<body style="margin:0;background:#555"><iframe id="f" style="border:0;display:block;height:860px"></iframe>')
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(site)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base, audit = f'http://127.0.0.1:{srv.server_port}/', (ROOT / 'tests/layout-audit.js').read_text(encoding='utf-8')
    code = json.loads(subprocess.run(['node', str(ROOT / 'tests/make-code.cjs')], check=True, capture_output=True, text=True).stdout)['follow']['eviscerate'][3]
    x = subprocess.Popen(['Xvfb', ':83', '-screen', '0', '480x960x24'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.environ.update(DISPLAY=':83', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS='1', LIBGL_ALWAYS_SOFTWARE='1', WEBKIT_DISABLE_COMPOSITING_MODE='1')
    time.sleep(1)
    opt = Options()
    opt.binary_location = next(str(p) for p in pathlib.Path('/usr/lib').glob('*/webkit2gtk-4.*/MiniBrowser'))
    opt.add_argument('--automation')
    bad, d = 0, None
    try:
        d = webdriver.WebKitGTK(options=opt, service=Service('/usr/bin/WebKitWebDriver'))
        d.set_window_size(470, 900)
        for w in widths:
            for mine, (name, url) in [(m, x) for m in (False, True) for x in PAGES.items()]:
                if mine and url == 'compare.html':
                    continue
                d.switch_to.default_content()
                d.get(base + 'frame.html')
                src = f'poe2-board/{url}' + ('' if url == 'compare.html' else '?embed=1')
                d.execute_script("const f=document.getElementById('f');f.style.width=arguments[0]+'px';f.src=arguments[1]", w, src)
                time.sleep(4)
                d.switch_to.frame(d.find_element('id', 'f'))
                if mine:
                    if not d.execute_script("return !!localStorage.getItem('poe2-board.myChar')"):
                        d.execute_script(PASTE, code)
                        time.sleep(4)
                    got = d.execute_script("const e=document.querySelector('.me-top');return e?e.innerText:document.querySelector('#me').innerText")
                    if '90 級' not in got:
                        raise SystemExit(f'{name}：Safari 引擎讀不到角色代碼：{got[:200]}')
                d.execute_script(OPEN)
                time.sleep(1.5)
                d.execute_script(audit)
                n = d.execute_script("return document.querySelectorAll('.stab').length") or 1
                found = {}
                for i in range(n):
                    d.execute_script("const b=document.querySelectorAll('.stab')[arguments[0]];if(b)b.click();document.querySelectorAll('details').forEach(e=>e.open=true)", i)
                    time.sleep(.5)
                    for row in d.execute_script('return layoutAudit()'):
                        found.setdefault(row, i + 1)
                    if shots:
                        full, view, y, k = d.execute_script('return document.documentElement.scrollHeight'), 860, 0, 0
                        while y < full:
                            d.execute_script("scrollTo({top:arguments[0],behavior:'instant'})", y)
                            time.sleep(.15)
                            d.save_screenshot(str(shots / f'{w}-{name}{"-有角色" if mine else ""}-{i + 1}-{k:02d}.png'))
                            y, k = y + view, k + 1
                print(f'{name}{"（有角色）" if mine else ""} {w}px：', '沒問題' if not found else f'{len(found)} 個問題')
                for row, stage in found.items():
                    print('   ', f'（階段 {stage}）' if n > 1 else '', row)
                bad += len(found)
            d.execute_script('localStorage.clear()')
    finally:
        if d:
            d.quit()
        x.terminate()
        srv.shutdown()
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
