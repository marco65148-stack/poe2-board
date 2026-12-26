#!/usr/bin/env python3
"""產生 data/names-1_0.json：角色代碼裡的英文名稱和詞綴 → 官方繁中。遊戲改版後跑一次。

    git clone --depth 1 --filter=blob:none https://github.com/repoe-fork/poe2 /tmp/poe2
    python3 tools/update-names.py /tmp/poe2

只有「貼上角色代碼」那一刻才會下載這個檔（assets/char-code.js 用），平常開頁不會。格式：

    gems     英文名 → "繁中|顏色|保留精魂|旗標"。顏色 r/g/b；旗標 s 輔助、r 常駐保留、h 有擊中、H 之捷、A 光環、B 增益
    gemIds   同一個英文名對到兩個繁中時，改用寶石代號分辨
    uniques  傳奇名稱    bases  底材名稱    nodes  天賦大點名稱（項鍊塗油那一行會用到）
    mods     詞綴範本。數字換成 #；中文數字順序和英文不同時寫 {第幾個}，例如 "#% increased X per # Y"
"""
import collections
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'names-1_0.json'
ZH = 'Traditional Chinese/'
# 會出現在裝備、珠寶、藥劑、護符上的詞綴；怪物、地圖、寶箱的不要
DOMAINS = {'item', 'desecrated', 'flask', 'misc', 'crafted', 'veiled', 'reforged', 'conquerors', 'synthesis_a', 'synthesis_globals', 'synthesis_bonus'}
EQUIP = re.compile(r'^Metadata/items/(Armours|Weapons|Rings|Amulets|Belts|Quivers|Flasks|Charms|Jewels)', re.I)
NUM = re.compile(r'[+-]?\(-?\d+(?:\.\d+)?[-–—]-?\d+(?:\.\d+)?\)|(?<![A-Za-z0-9_.])[+-]?\d+(?:\.\d+)?')
plain = lambda s: re.sub(r'\[(?:[^\[\]|]*\|)?([^\[\]|]*)\]', r'\1', s).replace('\r', '')


def template(line):
    """把數字換成 #，順便記下是哪些數字"""
    found = []
    return NUM.sub(lambda m: found.append(m.group(0)) or '#', line.strip()), found


def pair(en, zh):
    """一行英文、一行中文 → 範本。中文多出來的數字（一支箭寫成 1 支）是寫死的，照抄"""
    a, have = template(en)
    b, want = template(zh)
    clean, used, slots = [x.lstrip('+') for x in have], set(), []
    for w in want:
        w0 = w.lstrip('+')
        k = next((i for i, x in enumerate(clean) if i not in used and x == w0), None)
        if k is None:
            k = next((i for i, x in enumerate(clean) if i not in used and x.lstrip('-') == w0.lstrip('-')), None)
        if k is not None:
            used.add(k)
        slots.append((k, w))
    if len(used) != len(have):
        return a, None
    if [k for k, _ in slots] == list(range(len(slots))):
        return a, b
    it = iter(slots)
    return a, re.sub('#', lambda m: (lambda k, w: w if k is None else '{%d}' % k)(*next(it)), b)


def main(repo):
    show = lambda p: json.loads(subprocess.check_output(['git', '-C', repo, 'show', 'HEAD:data/' + p]))
    both = lambda p: (show(p), show(ZH + p))
    out = {'version': re.search(r'[\d.]{5,}', subprocess.check_output(['git', '-C', repo, 'log', '-1', '--format=%s'], text=True)).group(0)}
    info = json.loads((ROOT / 'tools' / 'gems-1_0.json').read_text(encoding='utf-8'))['gems']

    # 寶石
    en, zh = both('skill_gems.json')
    seen, ids = collections.defaultdict(dict), {}
    for k, v in en.items():
        a, b = v['base_item']['display_name'], (zh.get(k) or {}).get('base_item', {}).get('display_name')
        if not a or not b or v['base_item']['release_state'] == 'unreleased' and not info.get(b):
            continue
        kind = 'support' if v['gem_type'] == 'support' else 'active'
        rows = [r for r in info.get(b) or [] if r.get('kind') == kind] or [{}]
        one = max(rows, key=lambda r: (r.get('tier', 0) > 0, r.get('spirit', 0)))
        does, flags = set(one.get('types') or []), ''
        if v['gem_type'] == 'support':
            flags = 's'
        else:
            flags = ''.join(f for f, on in (('r', 'HasReservation' in does), ('h', 'Hit' in does), ('H', 'Herald' in does), ('A', 'Aura' in does), ('B', 'Buff' in does)) if on)
        seen[a].setdefault(f"{b}|{v.get('color') or ''}|{one.get('spirit') or 0}|{flags}", []).append(k)
    out['gems'] = {}
    for a, rows in sorted(seen.items()):
        names = {r.split('|')[0] for r in rows}
        best = max(rows, key=lambda r: (len(r.split('|')[3]), len(rows[r])))
        out['gems'][a] = best
        if len(names) > 1:
            for r, keys in rows.items():
                if r != best:
                    ids.update({k: r for k in keys})
    out['gemIds'] = ids

    en, zh = both('uniques.json')
    out['uniques'] = {v['name']: zh[k]['name'] for k, v in sorted(en.items(), key=lambda x: x[1]['name'] or '') if v['name'] and k in zh and zh[k]['name']}
    en, zh = both('base_items.json')
    out['bases'] = {v['name']: zh[k]['name'] for k, v in sorted(en.items(), key=lambda x: x[1]['name'] or '') if EQUIP.match(k) and v['name'] and v.get('release_state') == 'released' and zh.get(k, {}).get('name') and not zh[k]['name'].isascii()}
    en, zh = both('passive_skill_trees/Default.json')
    out['nodes'] = {v['name']: zh['passives'][k]['name'] for k, v in sorted(en['passives'].items(), key=lambda x: x[1]['name'] or '') if (v['is_notable'] or v['is_keystone']) and v['name'] and k in zh['passives']}

    # 詞綴
    en, zh = both('mods.json')
    votes, missed = collections.defaultdict(collections.Counter), 0
    def add(x, y):
        nonlocal missed
        x, y = plain(x).split('\n'), plain(y).split('\n')
        if len(x) != len(y):
            missed += 1
            return
        for a, b in zip(x, y):
            t, z = pair(a, b)
            if z and not z.isascii() and 'DNT' not in t:
                votes[t][z] += 1
    for k, v in en.items():
        if v['domain'] in DOMAINS and v.get('text') and (zh.get(k) or {}).get('text'):
            add(v['text'], zh[k]['text'])
    # 符文、魂核鑲上去以後給的詞綴
    en, zh = both('augments.json')
    for k, v in en.items():
        x, y = list(v['categories'].values()), list((zh.get(k) or {}).get('categories', {}).values())
        for a, b in zip(x, y) if len(x) == len(y) else ():
            for s, z in zip(a.get('stat_text') or [], b.get('stat_text') or []):
                add(s, z)
    out['mods'] = {t: c.most_common(1)[0][0] for t, c in sorted(votes.items())}

    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print({k: len(v) for k, v in out.items() if k != 'version'}, f'{OUT.stat().st_size / 1024:.0f} KB，行數對不上略過 {missed} 筆')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
