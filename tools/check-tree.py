#!/usr/bin/env python3
"""遊戲改版後，檢查天賦星盤有哪些節點的名稱或效果變了，並可直接更新。

    git clone --depth 1 --filter=blob:none https://github.com/repoe-fork/poe2 /tmp/poe2
    python3 tools/check-tree.py /tmp/poe2            只列出不同的地方
    python3 tools/check-tree.py /tmp/poe2 --apply    寫進 data/tree-1_0.min.json

比對的是官方繁中資料（passive_skill_trees/Default.json 加 stat_translations）。只有語序不同、
數字和行數都一樣的，當作沒變。節點的位置和連線不在這裡，要另外更新。
官方匯出檔每個節點最多只有 4 個效果，滿 4 個時可能還有沒匯出的，所以不會刪掉網站上多出來的行。
上次更新：2026-12-25，遊戲 1.0.1.2.2。
"""
import argparse
import collections
import difflib
import json
import pathlib
import re
import subprocess

FILE = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'tree-1_0.min.json'
# 數字沒變、但說法有差別，要換成新寫法的：穿透改成「滿溢機率」、虛實交織的範圍、整合效率原本語句不通
REWORDED = {4534, 6505, 31918, 42781, 51728, 55060, 32905, 57819}
# 官方字串帶了額外的條件句，維持原樣
KEEP = {51546}

ROUND = {'': None, '_0dp': 0, '_1dp': 1, '_2dp': 2, '_1dp_if_required': 1, '_2dp_if_required': 2}
SCALE = {'per_minute_to_per_second': 60, 'milliseconds_to_seconds': 1000, 'deciseconds_to_seconds': 10, 'divide_by_one_hundred': 100,
         'divide_by_ten': 10, 'divide_by_one_thousand': 1000, 'divide_by_two': 2, 'divide_by_three': 3, 'divide_by_four': 4,
         'divide_by_five': 5, 'divide_by_six': 6, 'divide_by_twelve': 12, 'divide_by_twenty': 20, 'divide_by_fifty': 50}
OTHER = {'negate': lambda v: -v, 'double': lambda v: v * 2, 'negate_and_double': lambda v: -2 * v, 'times_twenty': lambda v: v * 20,
         'times_one_point_five': lambda v: v * 1.5, 'plus_two_hundred': lambda v: v + 200, 'add_one': lambda v: v + 1}


def handle(name, v):
    if name in OTHER:
        return OTHER[name](v)
    for tail, digits in sorted(ROUND.items(), key=lambda t: -len(t[0])):
        if name.endswith(tail) and name[:len(name) - len(tail)] in SCALE:
            v = v / SCALE[name[:len(name) - len(tail)]]
            return round(v, 1 if digits is None else digits)
    return v


def clean(s):
    old = None
    while s != old:
        old, s = s, re.sub(r'\[(?:[^\[\]|]*\|)?([^\[\]|]*)\]', r'\1', s)
    return s.replace('\r', '')


def number(v):
    v = round(v, 2)
    return str(int(v)) if v == int(v) else str(v)


class Texts:
    def __init__(self, *tables):
        self.rows = [e for t in tables for e in t]
        self.by = collections.defaultdict(list)
        for n, e in enumerate(self.rows):
            for i in e['ids']:
                self.by[i].append(n)

    def lines(self, stats):
        stats = {k: v for k, v in stats.items() if v}
        out, used = [], set()
        for i in stats:
            if i in used:
                continue
            for n in self.by.get(i, []):
                e = self.rows[n]
                values = [stats.get(x, 0) for x in e['ids']]
                for var in e.get('Traditional Chinese') or []:
                    if all((((c.get('min') is None or v >= c['min']) and (c.get('max') is None or v <= c['max'])) != bool(c.get('negated')))
                           for v, c in zip(values, var['condition'])):
                        break
                else:
                    continue
                shown = []
                for k, v in enumerate(values):
                    for h in var['index_handlers'][k] if k < len(var['index_handlers']) else []:
                        v = handle(h, v)
                    fmt = var['format'][k] if k < len(var['format']) else '#'
                    shown.append('' if fmt == 'ignore' else ('+' if fmt.startswith('+') and v >= 0 else '') + number(v))
                text = re.sub(r'\{(\d+)(?::[^}]*)?\}', lambda m: shown[int(m.group(1))] if int(m.group(1)) < len(shown) else '', var['string'])
                out += [x.strip() for x in clean(text).split('\n') if x.strip()]
                used |= set(e['ids']) & set(stats)
                break
        return out


def plain(s):
    return re.sub(r'[\s，,。．・:：、()（）•]+', '', s)


def shape(lines):
    return sorted(tuple(sorted(re.findall(r'\d+(?:\.\d+)?', x))) for x in lines)


def fixed(line):
    """這些行來自節點的其他欄位，不在效果清單裡"""
    return line.startswith('賦予技能') or '天賦點數' in line


def merge(old, new, full):
    """full＝官方列出的效果是完整的，對不上的舊行才可以拿掉"""
    left = list(new)
    out = []
    for line in old:
        same = next((x for x in left if plain(x) == plain(line)), None)
        if same:
            left.remove(same)
            out.append(line)
        else:
            out.append(line if fixed(line) else None)
    for n, line in enumerate(old):
        if out[n] is None and left:
            best = max(left, key=lambda x: difflib.SequenceMatcher(None, plain(x), plain(line)).ratio())
            if difflib.SequenceMatcher(None, plain(best), plain(line)).ratio() > .6:
                out[n] = best
                left.remove(best)
        if out[n] is None and not full:
            out[n] = line
    return [x for x in out if x] + left


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('repo')
    a.add_argument('--apply', action='store_true')
    a = a.parse_args()

    def load(name):
        path = 'data/Traditional Chinese/' + name
        return json.loads(subprocess.run(['git', '-C', a.repo, 'show', 'HEAD:' + path], capture_output=True, check=True).stdout)

    official = load('passive_skill_trees/Default.json')['passives']
    texts = Texts(load('stat_translations/passive_skill_stat_descriptions.json'), load('stat_translations/stat_descriptions.json'))
    tree = json.loads(FILE.read_text(encoding='utf-8'))
    same = changed = 0
    for node in tree['nodes']:
        o = official.get(str(node['i']))
        if not o or node['i'] in KEEP:
            continue
        name = clean(o.get('name') or '')
        rename = node['t'] not in (0, 5) and name and node.get('n') and plain(name) != plain(node['n'])
        new, old = texts.lines(o['stats']), node.get('s') or []
        mine = [x for x in old if not fixed(x)]
        full = len(o['stats']) < 4
        differs = bool(old) and bool(new) and shape(mine) != shape(new)
        if not rename and not differs and node['i'] not in REWORDED:
            same += 1
            continue
        lines = merge(old, new, full) if differs or node['i'] in REWORDED else old
        if not rename and lines == old:
            same += 1
            continue
        changed += 1
        print(node['i'], node['n'] + (' → ' + name if rename else ''))
        for x in old:
            if x not in lines:
                print('   －', x)
        for x in lines:
            if x not in old:
                print('   ＋', x)
        if rename:
            node['n'] = name
        node['s'] = lines
    print(f'相同 {same}，不同 {changed}')
    if a.apply and changed:
        FILE.write_text(json.dumps(tree, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print('已寫入')


if __name__ == '__main__':
    main()
