#!/usr/bin/env python3
"""核對三個流派的寶石、輔助、需求、精魂和天賦數字，和遊戲官方資料對不上就報錯。改完攻略內容後跑一次。

    python3 tools/check-data.py                      用 tools/gems-1_0.json 核對（test.sh 會自動跑）

遊戲改版後，先更新那份對照表，再跑上面那行，看哪些地方要跟著改：
    git clone --depth 1 --filter=blob:none https://github.com/repoe-fork/poe2 /tmp/poe2
    python3 tools/check-data.py --update /tmp/poe2

查的是：名稱存不存在、輔助能不能掛在那顆技能上、輔助寶石在那個等級掉不掉得到、輔助要的力量和智慧加起來對不對、
精魂總和、寶石和底材的需求、冰霜的天賦效果、毒爆示範角色是不是一個真的做得出來的 38 級角色。
查不到的（價格、使用率、玩法建議）還是要自己看來源和日期。
"""
import collections
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILE = ROOT / 'tools' / 'gems-1_0.json'
load = lambda p: json.loads((ROOT / p).read_text(encoding='utf-8'))
BASES = ['部落弓', '教徒之弓', '聖域之劍', '符鍛聖域之劍', '吸血長劍', '符鍛吸血長劍', '符煉吸血長劍', '盤繞裹手', '蛇鱗外套']
ATTR = {'strength': '力量', 'dexterity': '敏捷', 'intelligence': '智慧'}
# 寶石等級 → 角色等級（官方的寶石升級需求）
LEVEL = [0, 1, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90]
need = lambda gem, share=100: round(1.7 * LEVEL[gem] * (share / 100) ** .9 + 4)


def update(repo):
    show = lambda p: json.loads(subprocess.check_output(['git', '-C', repo, 'show', 'HEAD:data/Traditional Chinese/' + p]))
    skills, gems, out = show('skills.json'), {}, {}
    for g in show('skill_gems.json').values():
        if g['base_item']['release_state'] != 'released' or g['base_item']['display_name'].isascii():
            continue
        one = {'tier': g['crafting_level'], 'need': {ATTR[k]: v for k, v in g['requirement_weights'].items() if v}}
        info = [skills[k] for k in g['grants_skills'] if k in skills]
        one['spirit'] = sum((x['static'].get('reservations') or {}).get('spirit', 0) for x in info)
        if g['gem_type'] == 'support':
            s = [x['support_gem'] for x in info if x.get('support_gem')]
            one.update(kind='support', add=sorted({t for x in s for t in x.get('added_types') or [] if t not in ('AND', 'OR', 'NOT')}),
                       allow=[x['allowed_types'] for x in s if x.get('allowed_types')], deny=[x['excluded_types'] for x in s if x.get('excluded_types')])
        else:
            one.update(kind='active', types=sorted({t for x in info if x.get('active_skill') for t in x['active_skill']['types'] or []}))
            cost = [[(x['per_level'].get(str(i)) or {}).get('costs', {}).get('Mana') for i in range(1, 21)] for x in info[:1]]
            if cost and any(cost[0]):
                one['mana'] = cost[0]
        gems.setdefault(g['base_item']['display_name'], []).append(one)
    bases = subprocess.check_output(['git', '-C', repo, 'ls-tree', '-r', '--name-only', '-z', 'HEAD', 'data/Traditional Chinese/base_items/']).decode().split('\0')
    for p in filter(None, bases):
        for b in show(p.split('Traditional Chinese/')[1]).values():
            if b['name'] in BASES and b['release_state'] == 'released':
                r = b['requirements'] or {}
                row = [r.get('level', 0), r.get('strength', 0), r.get('dexterity', 0), r.get('intelligence', 0)]
                if row not in out.setdefault(b['name'], []):
                    out[b['name']].append(row)
            m = re.match(r'未切割的輔助寶石（等級 (\d)）', b['name'] or '')
            if m:
                out.setdefault('輔助掉落', {})[m[1]] = b['drop_level']
    msg = subprocess.check_output(['git', '-C', repo, 'log', '-1', '--format=%s', '--grep=Export']).decode()
    drops = out.pop('輔助掉落')
    data = {'version': re.search(r'[\d.]+$', msg.strip())[0], 'drops': dict(sorted(drops.items())), 'bases': out, 'gems': dict(sorted(gems.items()))}
    FILE.write_text('{\n' + ',\n'.join(f'"{k}": ' + ('{\n' + ',\n'.join(json.dumps(a, ensure_ascii=False) + ':' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) for a, b in v.items()) + '\n}'
                    if isinstance(v, dict) else json.dumps(v)) for k, v in data.items()) + '\n}\n', encoding='utf-8')
    print(f'已更新到 {data["version"]}：{len(gems)} 個寶石名稱')


def rpn(rule, types):
    st = []
    for t in rule:
        if t in ('AND', 'OR'):
            b, a = st.pop(), st.pop()
            st.append((a and b) if t == 'AND' else (a or b))
        elif t == 'NOT':
            st.append(not st.pop())
        else:
            st.append(t in types)
    return any(st)


def main():
    if '--update' in sys.argv:
        update(sys.argv[sys.argv.index('--update') + 1])
    ref, bad, count = json.loads(FILE.read_text(encoding='utf-8')), [], collections.Counter()
    gem = lambda n, kind: next((g for g in ref['gems'].get(n, []) if g['kind'] == kind), None)
    drop = {int(k): v for k, v in ref['drops'].items()}

    def same(where, got, want):
        count['數字'] += 1
        if got != want:
            bad.append(f'{where}：頁面寫 {got}，官方是 {want}')

    def skills(where, items, cap):
        """items：[(技能, [輔助…], 說明)]。回傳輔助要的屬性總和、精魂總和"""
        attr, spirit = collections.Counter(), 0
        for name, sups, note in items:
            count['技能'] += 1
            main_gem = gem(name, 'active')
            if not main_gem:
                bad.append(f'{where}：官方資料沒有「{name}」這個技能')
                continue
            spirit += main_gem['spirit']
            found = {s: gem(s, 'support') for s in sups}
            types = set(main_gem['types'])
            more = types | {t for g in found.values() if g for t in g['add']}
            family = [re.sub(r'\s*[IVX]+$', '', s) for s in sups]
            if len(set(family)) != len(family):
                bad.append(f'{where}・{name}：同一系列的輔助放了兩顆')
            for s, g in found.items():
                count['輔助'] += 1
                if not g:
                    bad.append(f'{where}・{name}：官方資料沒有「{s}」這顆輔助')
                    continue
                spirit += g['spirit']
                attr.update({k: 5 * v // 100 for k, v in g['need'].items()})
                if any(not rpn(r, more) for r in g['allow']) or any(rpn(r, types) for r in g['deny']):
                    bad.append(f'{where}・{name}：「{s}」掛不上去')
                if g['tier'] and drop[g['tier']] > cap and s not in note:
                    bad.append(f'{where}・{name}：「{s}」是 {g["tier"]} 階，{drop[g["tier"]]} 級區域才開始掉，要在說明裡提醒')
        return attr, spirit

    # ---------- 冰霜 ----------
    ice, extra = load('ice-shot/assets/build_data.json'), load('ice-shot/assets/extras.json')
    tree = load('data/tree-1_0.min.json')
    texts = collections.defaultdict(list)
    for n in tree['nodes']:
        if n['t'] in (2, 3, 7):
            for one in [n] + list((n.get('sw') or {}).values()):
                texts[n['n']].append(' '.join(one.get('s') or []))
    digits = lambda t: sorted(re.findall(r'\d+(?:\.\d+)?', t))
    table = {r['stage']: r for r in extra['statAndManaGuide']['strIntTable']}
    names = {4: '43–59 級', 5: '初入異界', 6: '十五階地圖', 7: '懦夫的遺產', 8: '獵首', 9: '畢業'}
    for s in ice['stages']:
        i, where = s['index'], '冰霜・' + s['shortTitle']
        attr, spirit = skills(where, [(k['name'], k['supports'], k['socketNote']) for k in s['skills']], {1: 25, 2: 30, 3: 42, 4: 59}.get(i, 100))
        for t in s['thresholds']:
            m = re.match(r'輔助要 (\d+)', t['text'])
            if m:
                same(f'{where} 輔助要的{t["type"]}', int(m[1]), attr[t['type']])
            if t['type'] == '精魂' and i < 9 and str(spirit) not in digits(t['text']):  # 畢業檔的鬼魂之舞改成保留生命，不算精魂
                bad.append(f'{where} 精魂：官方加起來是 {spirit}，頁面寫「{t["text"]}」')
        if i in names:
            for k, n in (('str', '力量'), ('int', '智慧')):
                same(f'{where} 總表的{n}', int(re.match(r'\d+', table[names[i]][k])[0]), attr[n])
        for k in s['passiveAdjustment']['keyNodes']:
            count['天賦'] += 1
            if not any(set(digits(k['effect'])) <= set(digits(t)) for t in texts[k['name']]):
                bad.append(f'{where} 天賦「{k["name"]}」：頁面寫「{k["effect"]}」，官方是 {texts[k["name"]]}')
    for k, level in (('31 級弓技能寶石', 9), ('龍捲射擊（41 級寶石）', 11), ('20 級弓技能（畢業）', 20)):
        same('冰霜 ' + k, next(x['need'] for x in ice['statCheck']['items'] if x['label'] == k), need(level))
    same('希望之火要的敏捷', next(x['need'] for x in ice['statCheck']['items'] if '希望之火' in x['label']), ref['bases']['部落弓'][0][2])

    # ---------- 剔骨 ----------
    evis = load('builds/eviscerate/assets/build_data.json')
    for s in evis['stages']:
        where = '剔骨・' + s['short']
        _, spirit = skills(where, [(k['name'], k['sup'], k['role']) for k in s['skills']], {'s1': 40, 's2': 64}.get(s['id'], 100))
        if spirit and s['id'] != 's6' and str(spirit) not in digits(s.get('spirit', '')):  # 最後一檔有一顆改成保留生命，分開寫
            bad.append(f'{where} 精魂：這一檔列的技能要 {spirit}，頁面沒寫')
    want = {'gt': '聖域之劍', 'gt2': '符鍛聖域之劍', 'agnar0': '吸血長劍', 'agnar': '符鍛吸血長劍'}
    for it in evis['attr']['items']:
        if it['id'] in want:
            same(it['name'], [it['lv'], it['str'], it['dex']], ref['bases'][want[it['id']]][0][:3])
        elif it['id'] in ('evis11', 'evis20', 'engage16'):
            level = int(re.search(r'\d+', it['id'])[0])
            same(it['name'], [it['lv'], it['str'], it['dex']], [LEVEL[level], need(level, 50), need(level, 50)])

    # ---------- 毒爆的示範角色 ----------
    demo, level = load('tools/demo-character.json'), 38
    _, spirit = skills('毒爆示範', [(s['name'], [g['name'] for g in s['gems'][1:]], '') for s in demo['skills']], level)
    empty = sum(gem(g['name'], 'support')['spirit'] for s in demo['skills'] for g in s['gems'][1:] if g['state'] != 'filled')
    rewards = [r for r in tree['campaign'] if r['id'] in demo['rewards']]
    same('毒爆示範 保留的精魂', spirit - empty, sum((r.get('val') or {}).get('spirit', 0) for r in rewards))
    for s in demo['skills']:
        g, info = s['gems'][0], gem(s['name'], 'active')
        line = f'需求 等級 {LEVEL[g["level"]]}、' + '、'.join(f'{k} {need(g["level"], v)}' for k, v in info['need'].items())
        same(f'毒爆示範 {s["name"]} 的需求', g['req'], line)
        same(f'毒爆示範 {s["name"]} 的消耗', g['cost'], f'精魂 {info["spirit"]}' if info['spirit'] else f'魔力消耗 {info["mana"][g["level"] - 1]}')
        if LEVEL[g['level']] > level or g['level'] < info['tier']:
            bad.append(f'毒爆示範 {s["name"]}：{level} 級用不到 {g["level"]} 級寶石')
    code = (ROOT / 'assets/index-BwgK_J6M.js').read_text(encoding='utf-8')
    for b in set(re.findall(r'baseZh:"([^"]+)"', code)):
        count['底材'] += 1
        if b not in ref['bases'] or ref['bases'][b][0][0] > level:
            bad.append(f'毒爆示範 底材「{b}」：{level} 級裝不上，或 BASES 沒列到')
    node = {n['i']: n for n in tree['nodes']}
    near = collections.defaultdict(set)
    for e in tree['edges']:
        near[e[0]].add(e[1])
        near[e[1]].add(e[0])
    main_nodes = {i for i in demo['nodes'] if 'a' not in node[i]}
    seen, q = set(), [i for i in main_nodes if node[i]['t'] == 0]
    while q:
        i = q.pop()
        if i not in seen:
            seen.add(i)
            q += near[i] & main_nodes
    same('毒爆示範 天賦點數', len(main_nodes) - 1, level - 1 + sum(r.get('points') or 0 for r in rewards))
    same('毒爆示範 和起點連著的天賦', len(seen), len(main_nodes))

    if bad:
        sys.exit('和官方資料對不上：\n  ' + '\n  '.join(bad))
    print(f'資料核對通過（遊戲 {ref["version"]}）：' + '、'.join(f'{k} {v}' for k, v in count.items()))


if __name__ == '__main__':
    main()
