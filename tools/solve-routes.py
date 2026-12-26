#!/usr/bin/env python3
"""把攻略的天賦點法還原成星盤上的節點編號，寫進 data/routes.json（冰霜、剔骨的天賦星盤用）。

    pip install ortools
    python3 tools/solve-routes.py          約 3 分鐘

冰霜：原攻略（老E遊戲手記，2026-12-21）每一檔都列出「加了哪些大點、哪種小點各幾個」，但只給圖片，
沒有節點編號。這裡把那張表當條件，在星盤連線上找出符合的組合：每一檔都要和起點連著、
每種節點的數量要一模一樣。結果到 43–59 級為止只有一組解；之後最多差 3 個「效果相同的小點」。
驗證：攻略另外寫了每次換點的步驟（哪 5 點不能先退、一次全退會斷 38 點、新路的順序、野貓會斷開……），
這些沒有拿來解題，還原出來的路線要每一條都對得上才會寫檔（check_ice）。

剔骨：大點來自 Nerotox 公開的 96 級配置（poebuilds.cc，2026-12-21）：25 個大點、2 個基石、3 顆珠寶。
中間的小點原作沒有列，用最短路線連（116 點，加上路線旁的 2 個珠寶孔共 118 點），六個階段的
先後是本站依等級可用點數排的。頁面上要標「推論」。

冰炎龍捲：第六階段是範例角色 Suiren_Conquerors（97 級，2026-12-26 匯出）真正的點法，121 點。那隻用「人格分裂」從
女術者起點走，用「受控的蛻變」直接點三個沒連路的大點，所以僧侶起點完全沒走。前五個階段是本站排的：同一批大點改從
僧侶起點接，最短 118 點（和成品有 104 點相同），不需要那兩顆珠寶。頁面上標「推論」。
"""
import collections
import json
import pathlib
import re
import sys

from ortools.sat.python import cp_model

ROOT = pathlib.Path(__file__).resolve().parent.parent
TREE = json.loads((ROOT / 'data' / 'tree-1_0.min.json').read_text(encoding='utf-8'))
NODE = {n['i']: n for n in TREE['nodes']}
ADJ = collections.defaultdict(set)
for e in TREE['edges']:  # [a, b] 直線，[a, b, 圓心x, 圓心y] 弧線：只有前兩個是節點
    ADJ[e[0]].add(e[1])
    ADJ[e[1]].add(e[0])
START = 44683  # 暗影刺客／僧侶
STARTS = {i for i, n in NODE.items() if n['t'] == 0}
MAIN = {i for i, n in NODE.items() if 'a' not in n and 1 <= n['t'] <= 4}

KINDS = [
    ('感電機率＋元素傷害', r'感電機率.*元素傷害|元素傷害.*感電機率'), ('冰凍累積＋元素傷害', r'冰凍累積.*元素傷害|元素傷害.*冰凍累積'),
    ('移動速度2＋攻擊傷害8', r'2%移動速度.*8%攻擊傷害|8%攻擊傷害.*2%移動速度'), ('攻擊元素傷害12', r'^增加12%攻擊(的)?元素傷害$'),
    ('攻擊冰冷傷害12', r'^增加12%攻擊(的)?冰冷傷害$'), ('閃避12＋護盾12', r'^增加12%閃避值 / 增加12%最大能量護盾$'),
    ('閃避8＋偏斜4', r'8%閃避值.*4%.*偏斜|4%.*偏斜.*8%閃避值'), ('偏斜5＋充能4', r'5%閃避值的偏斜值.*充能速度加快4%'),
    ('偏斜8', r'^獲得等同(於)?8%閃避值的偏斜值$'), ('攻擊傷害10', r'^增加10%攻擊傷害$'), ('攻擊傷害8', r'^增加8%攻擊傷害$'),
    ('技能速度3', r'^增加3%技能速度$'), ('冰凍累積15', r'^增加15%冰凍累積$'), ('攻擊速度3', r'^增加3%攻擊速度$'), ('閃避15', r'^增加15%閃避值$'),
    ('捷傷害12', r'捷.*12%.*傷害|12%.*傷害.*捷'), ('額外箭10', r'^弓攻擊擁有\+10%滿溢機率發射'), ('額外箭8', r'^弓攻擊擁有\+8%滿溢機率發射'),
    ('印記持續25', r'^印記技能增加25%'), ('感電幅度15', r'^增加15%.*感電.*幅度$'), ('印記效果10', r'^增加10%你的印記技能效果$'),
    ('印記速度10', r'^增加10%印記技能的施法速度$'), ('閃電傷害12', r'^增加12%閃電傷害$'), ('異常機率10', r'^增加10%.*異常狀態.*機率|10%.*機率.*異常'),
    ('冰冷穿透6', r'^傷害穿透6%冰冷抗性'), ('投射物傷害10', r'^增加10%投射物傷害$'), ('箭袋6', r'^增加6%從已裝備箭袋獲得的加成$'),
    ('弓傷害10', r'^持弓類武器時增加10%傷害$'), ('弓命中10', r'^使用弓類武器時增加10%命中值$'), ('投射物速度8', r'^增加8%投射物速度$'),
    ('魔力消耗8', r'^增加8%魔力消耗效用$')]


def kind(i):
    n = NODE[i]
    if n['t'] == 4:
        return '珠寶孔'
    if n['t'] in (2, 3):
        return n['n']
    if n.get('f', 0) & 1:
        return '能力值'
    text = ' / '.join(n.get('s') or [])
    return next((k for k, p in KINDS if re.search(p, text)), text)


KIND = {i: kind(i) for i in MAIN}
near = lambda i: [j for j in ADJ[i] if j in MAIN]


def C(names, **small):
    return collections.Counter({**{n: 1 for n in names.split()}, **small})


# ---------- 冰霜：原攻略的增減表 ----------
EARLY = [
    ('1–14 級', C('戰鬥節奏 連續攻擊 行雲流水', 攻擊傷害10=5, 技能速度3=2, 攻擊傷害8=2, 能力值=5)),
    ('15–26 級', C('致盲打擊 山地精華 殺手本能', 能力值=4, 攻擊傷害10=4, 冰凍累積15=1)),
    ('27–30 級', C('駕馭元素 十重打擊', **{'冰凍累積＋元素傷害': 3, '感電機率＋元素傷害': 2}, 攻擊速度3=1)),
    ('31–42 級', C('原始震擊', 攻擊傷害10=2, 攻擊元素傷害12=2, 能力值=2, **{'感電機率＋元素傷害': 1}))]
# g 公用、a 武器組一、b 武器組二：+ 新增、- 退掉、g>a 公用改到組一、a>g 組一改回公用
LATER = [
    ('43–59 級', {
        'g>a': C('致盲打擊 連續攻擊 原始震擊', 攻擊傷害10=7, 攻擊元素傷害12=2),
        '+g': C('逃逸速度 災難臨頭 迅捷手指 加速 敏捷演替', 能力值=9, 捷傷害12=2, 額外箭10=2, 技能速度3=2, 攻擊速度3=2, 額外箭8=2, 閃避15=1),
        '+a': C('深度冷凍 催化 癱瘓打擊', **{'移動速度2＋攻擊傷害8': 1}, 攻擊冰冷傷害12=2, 攻擊傷害10=1, 攻擊元素傷害12=1),
        '+b': C('通用電 力盡 和諧發電 印記靈敏 病痛印記', 印記持續25=2, 感電幅度15=5, 能力值=2, 印記效果10=2, 印記速度10=2, 閃電傷害12=2)}),
    ('初入異界', {
        '-g': C('十重打擊 殺手本能', 額外箭10=1, 攻擊速度3=1, 攻擊傷害10=2, 能力值=3, **{'感電機率＋元素傷害': 3}, 技能速度3=1),
        '+g': C('正念覺察 騰雲踏霧 敏銳本能 惡性創傷', **{'閃避12＋護盾12': 2}, 冰凍累積15=1, 能力值=4, 異常機率10=2, 珠寶孔=1),
        'a>g': C('深度冷凍 連續攻擊', 攻擊傷害10=3, 攻擊冰冷傷害12=2),
        '+a': C('高度警戒 冰雪穿透', 閃避15=2, 冰冷穿透6=3)}),
    ('十五階地圖', {
        '+g': C('十重打擊 風箏高手 箭矢大師 殺手本能 羽毛箭羽', 能力值=5, 投射物傷害10=1, 箭袋6=2, 珠寶孔=2, 弓傷害10=1, 弓命中10=1,
                投射物速度8=2, 攻擊傷害10=2, 閃避15=1, 攻擊速度3=1),
        'a>g': C('高度警戒', 閃避15=1), '-a': C('', 閃避15=1), '+a': C('野貓', 閃避15=2)}),
    ('懦夫的遺產', {
        '-g': C('敏銳本能 箭矢大師 高度警戒 惡性創傷 連續攻擊 敏捷演替', 箭袋6=2, 異常機率10=2, 攻擊傷害10=3, 閃避15=2, 攻擊速度3=2),
        'g>a': C('逃逸速度 殺手本能', 攻擊傷害10=1, 閃避15=1),
        '+g': C('謹慎施法 光譜守護 強化反應 欺詐面具 野獸皮膚', **{'閃避12＋護盾12': 5, '閃避8＋偏斜4': 2}, 魔力消耗8=2, 偏斜8=2, 閃避15=3, 珠寶孔=1, 能力值=2),
        'a>g': C('野貓 癱瘓打擊', 閃避15=1, **{'移動速度2＋攻擊傷害8': 1}, 攻擊傷害10=1),
        '-a': C('', 閃避15=1), '+a': C('閃閃發光', **{'閃避12＋護盾12': 1})}),
    ('獵首', {'-g': C('', 偏斜8=2), '+g': C('敏捷演替', 閃避15=1, 攻擊速度3=2)}),
    ('畢業壓血', {
        '-g': C('敏捷演替', 攻擊速度3=2),
        'g>a': C('深度冷凍 災難臨頭 癱瘓打擊', **{'移動速度2＋攻擊傷害8': 1}, 捷傷害12=2, 攻擊冰冷傷害12=2, 攻擊傷害10=1),
        '+g': C('守虛者 虛空的第一準則 守護者的初次教誨', **{'閃避12＋護盾12': 3, '偏斜5＋充能4': 1}, 能力值=1),
        'a>g': C('閃閃發光 冰雪穿透', 冰冷穿透6=3, **{'閃避12＋護盾12': 1}),
        '-a': C('致盲打擊', 攻擊傷害10=2)})]


def grow(base, need):
    """前四檔用：列出所有「從 base 往外長、種類和數量完全符合」的組合"""
    names = [k for k in need if any(NODE[i]['t'] in (2, 3) for i in KIND if KIND[i] == k)]
    ok = {i for i in KIND if KIND[i] in need and i not in base}
    far = {}
    for k in names:
        far[k] = {i: 0 for i in ok if KIND[i] == k}
        q = collections.deque(far[k])
        while q:
            u = q.popleft()
            for w in near(u):
                if w in ok and w not in far[k]:
                    far[k][w] = far[k][u] + 1
                    q.append(w)
    seen, out = set(), []

    def go(cur, left, front):
        if not +left:
            out.append(cur)
            return
        rest = sum(left.values())
        if any(left[k] and min((far[k].get(f, 99) for f in front), default=99) + 1 > rest for k in names):
            return
        for f in sorted(front):
            nxt = cur | {f}
            if left[KIND[f]] <= 0 or nxt in seen:
                continue
            seen.add(nxt)
            l2 = left.copy()
            l2[KIND[f]] -= 1
            go(nxt, l2, {w for w in (front - {f}) | {x for x in near(f) if x in ok and x not in nxt} if l2[KIND[w]] > 0})

    go(frozenset(), need, {w for b in base for w in near(b) if w in ok})
    return out


def pieces(chosen):
    """沒有和起點連在一起的部分"""
    left = set(chosen)
    q = [w for w in near(START) if w in left]
    left -= set(q)
    while q:
        for v in near(q.pop()):
            if v in left:
                left.remove(v)
                q.append(v)
    out = []
    while left:
        q = [left.pop()]
        c = set(q)
        while q:
            for v in near(q.pop()):
                if v in left:
                    left.remove(v)
                    c.add(v)
                    q.append(v)
        out.append(c)
    return out


def dead_ends(g, a, b):
    """沒有接到大點的末端小點，越少越合理；只用來在同效果的小點之間挑一個"""
    s = g | a | b
    return sum(1 for i in s if NODE[i]['t'] == 1 and sum(j in s or j == START for j in ADJ[i]) <= 1)


# 攻略寫「點滿後先點閃避小點旁邊的敏捷 +8，再點熟能生巧，一共兩點」：只有走這兩個閃避小點才會是兩點
PIN = {3209, 65091}


def step(G, A, B, moves, limit=60):
    m = cp_model.CpModel()
    g, a, b = ({i: m.NewBoolVar(f'{n}{i}') for i in MAIN} for n in 'gab')
    f = lambda t: moves.get(t, collections.Counter())
    for i in MAIN:
        m.Add(g[i] + a[i] <= 1)
        m.Add(g[i] + b[i] <= 1)
    for k in set(KIND.values()):
        ids = [i for i in MAIN if KIND[i] == k]
        in_g, in_a = [i for i in ids if i in G], [i for i in ids if i in A]
        out = [i for i in ids if i not in G and i not in A]
        m.Add(sum(a[i] for i in in_g) == f('g>a')[k])
        m.Add(sum(1 - g[i] - a[i] for i in in_g) == f('-g')[k])
        m.Add(sum(g[i] for i in in_a) == f('a>g')[k])
        m.Add(sum(1 - g[i] - a[i] for i in in_a) == f('-a')[k])
        m.Add(sum(g[i] for i in out) == f('+g')[k])
        m.Add(sum(a[i] for i in out) == f('+a')[k])
        m.Add(sum(b[i] for i in ids if i not in B) == f('+b')[k])
    for i in B:
        m.Add(b[i] == 1)
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 2
    found = []
    while len(found) < limit and solver.Solve(m) in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        s = [{i for i in MAIN if solver.Value(v[i])} for v in (g, a, b)]
        cut = False
        for chosen, parts in ((s[0], [g]), (s[0] | s[1], [g, a]), (s[0] | s[2], [g, b])):
            for c in pieces(chosen):
                cut = True
                border = {w for u in c for w in near(u) if w not in c}
                m.Add(sum(v[i] for v in parts for i in c) <= len(c) - 1 + sum(v[j] for v in parts for j in border))
        if cut:
            continue
        found.append(tuple(frozenset(x) for x in s))
        m.AddBoolOr([v[i].Not() if i in x else v[i] for v, x in zip((g, a, b), s) for i in MAIN])
    if len(found) == limit:
        sys.exit('解太多，條件可能抄錯了')
    return sorted(found, key=lambda s: (-len(PIN & s[0]), dead_ends(*s), [sorted(x) for x in s]))


def check_ice(out):
    """攻略寫的換點步驟，逐條對"""
    named = lambda t: next(i for i in MAIN if KIND[i] == t)
    cut = lambda ids: sum(len(c) for c in pieces(ids))
    leaves = lambda now, nxt, k: now[k] - nxt[k] - (nxt[3 - k] if k < 3 else set())
    camp, early, maps, coward, head, end = out[4:]
    gone, old = leaves(camp, early, 1), camp[1] | camp[2]
    key = {i for i in gone if any((old - gone) & c for c in pieces(old - {i}))}
    fresh = early[1] - camp[1] - camp[2]
    path, at = [], named('行雲流水')
    while at:
        at = next((i for i in near(at) if i in fresh and i not in path), None)
        path += [at] if at else []
    four = {i for i in fresh if KIND[i] == '能力值'}
    wild, two = named('野貓'), leaves(coward, head, 1)
    beside = {i for i in near(wild) if i in head[1] - coward[1]}
    skill = named('熟能生巧')
    rows = [
        ('初入異界：公用退 13 點，一次全退會斷開 38 點', (len(gone), cut(camp[1] - gone)), (13, 38)),
        ('舊路上有 5 個點退任何一個都會斷', len(key), 5),
        ('其他 8 點可以先退', cut(old - (gone - key)), 0),
        ('新路從行雲流水旁邊開始：閃避與能量護盾 → 正念覺察 → 閃避與能量護盾 → 騰雲踏霧 → 冰凍累積',
         [KIND[i] for i in path], ['閃避12＋護盾12', '正念覺察', '閃避12＋護盾12', '騰雲踏霧', '冰凍累積15']),
        ('再點 4 個能力值，把上下兩半接起來', (len(four), sum(1 for i in four if any(j in old - gone for j in near(i)))), (4, 2)),
        ('懦夫的遺產：公用退 21 點，其中 4 點改到武器組一，一次退完不會斷',
         (len(maps[1] - coward[1]), len(maps[1] & coward[2]), cut(maps[1] & coward[1])), (21, 4, 0)),
        ('獵首：先退 2 個偏斜，野貓會斷開', (len(two), wild in set().union(*pieces(coward[1] - two))), (2, True)),
        ('先補野貓旁邊那 1 個閃避就不會斷', (len(beside), cut((coward[1] | beside) - two)), (1, 0)),
        ('畢業：武器組一退致盲打擊和它前面 2 個攻擊傷害', sorted(KIND[i] for i in leaves(head, end, 2)), sorted(['致盲打擊', '攻擊傷害10', '攻擊傷害10'])),
        ('熟能生巧離畢業路線 2 點', any(j in end[1] for i in ADJ[skill] for j in ADJ[i]), True)]
    for text, got, want in rows:
        print('  ', '✓' if got == want else '✗', text)
        if got != want:
            sys.exit(f'和攻略對不上：{got}')


def ice():
    paths = [[frozenset()]]
    for name, need in EARLY:
        paths = [p + [p[-1] | x] for p in paths for x in grow(p[-1] or {START}, need)]
    final = {p[-1] for p in paths}
    if len(final) != 1:
        sys.exit('前 42 級不是唯一解')
    best = min(paths, key=lambda p: (sum(dead_ends(x, set(), set()) for x in p), [sorted(x) for x in p]))
    out = [(name, best[n + 1], frozenset(), frozenset()) for n, (name, _) in enumerate(EARLY)]
    state = (best[-1], frozenset(), frozenset())
    for name, moves in LATER:
        found = step(*state, moves)
        loose = {i for k in range(3) for s in found for i in s[k] if not all(i in t[k] for t in found)}
        state = found[0]
        out.append((name, *state))
        print(name, [len(x) for x in state], '唯一解' if len(found) == 1 else f'{len(found)} 組，只差效果相同的小點 {sorted((i, KIND[i]) for i in loose)}')
    print('攻略寫的換點步驟：')
    check_ice(out)
    return out


# ---------- 剔骨：Nerotox 的大點，用最短路線連起來 ----------
EVIS = [  # 階段、這階段結束時可用的點數（等級 - 1 ＋ 劇情給的點）、要到的節點
    ('階段一', 51, '騰雲踏霧 正念覺察 行雲流水 戰鬥節奏 十重打擊 殺手本能 無形'),
    ('階段二', 87, '狂熱 激情 持續承受 深度恍惚 靈魂經脈 欺詐面具 光譜守護 野獸皮膚'),
    ('階段三', 97, '凋零衰解 枯萎 全然混沌 事件視界'),
    ('階段四', 112, '#22613 麵條化 痕跡吸引 內在信仰 虛空的第一準則'),
    ('階段五', 115, '#36130 #47055 守護者的初次教誨'),
    ('階段六', 118, '守虛者 堅忍屏障 異靈之體')]
# 連起 25 個大點和 2 個基石的最短路線（116 點，隨機重啟搜尋的結果），加上旁邊的 2 個珠寶孔
EVIS_NODES = [
    722, 1506, 1841, 3251, 3463, 4059, 4328, 5186, 5702, 6800, 8908, 9405, 10131, 10382, 10944, 11472, 11604, 12249, 12761, 13411, 13711, 14267,
    14446, 14725, 15030, 15343, 15671, 15775, 15975, 16387, 17088, 17367, 18831, 19156, 19355, 19880, 20782, 20820, 21336, 21537, 21746, 22613, 24165,
    24647, 25557, 25971, 26034, 26556, 26598, 26762, 26885, 29517, 30562, 30808, 31765, 32399, 32438, 32701, 33366, 34233, 34324, 34473, 35380, 36130,
    37691, 39658, 40166, 40270, 41873, 42078, 42339, 42750, 42805, 43691, 44343, 44373, 44628, 44776, 46554, 47055, 47976, 48198, 48736, 48773, 49220,
    49356, 50635, 50755, 51741, 52191, 52971, 52980, 54883, 55149, 55193, 55276, 55995, 56045, 56349, 56453, 56838, 57724, 57821, 57970, 58022, 58692,
    59451, 59538, 59657, 59720, 59775, 60239, 60505, 60974, 61403, 62230, 62984, 65009]


def evis():
    return grown('剔骨', EVIS, EVIS_NODES)


# ---------- 冰炎龍捲 ----------
FROST = [  # 同上：階段、這階段結束時可用的點數、要到的節點
    ('階段一', 39, '純淨能量 抑制護盾 融合 明察秋毫'),
    ('階段二', 87, '活力 殘留恐懼 內在信仰 全然混沌 痕跡吸引'),
    ('階段三', 97, '祈願之語 幽能碎片 時光前推 堅忍屏障 保存實力 滅世之語 無盡暴雪 時間專精 靈魂經脈 強化屏障 區域控制'),
    ('階段四', 112, '異靈之體 #47055 強化痕跡 黑暗侵襲 異能之志 不可逃脫之凍寒 #32763'),
    ('階段五', 119, '虛空 #36130 #22613')]
# 從僧侶起點連起範例角色的 24 個大點、2 個基石、4 個珠寶孔的最短路線（隨機重啟搜尋，換不同種子都收斂到 118 點）
FROST_NODES = [
    116, 1506, 2254, 2335, 3215, 3251, 3492, 3688, 3894, 4059, 4203, 4925, 5186, 5314, 6715, 6800, 8540, 8569, 8908, 9642, 10131, 10364, 10382, 11672,
    12367, 12412, 12419, 13307, 13537, 13711, 13909, 14231, 14446, 14543, 14666, 15885, 17248, 17796, 18744, 18913, 19112, 19355, 19779, 19955, 21227,
    22185, 22219, 22613, 23046, 24165, 25557, 25827, 26135, 28229, 29009, 30555, 30562, 32438, 32763, 32951, 36130, 36290, 36358, 38614, 39280, 39987,
    40985, 41029, 41372, 41669, 42736, 42999, 43281, 44299, 44455, 44669, 45230, 45319, 45885, 46034, 46554, 46819, 47055, 47177, 47270, 47359, 47614,
    47759, 47976, 48030, 48736, 49046, 49455, 49512, 50485, 50755, 51934, 52799, 52971, 53960, 54521, 55149, 55241, 55342, 56063, 56349, 58022, 58789,
    59362, 60324, 60685, 61403, 62230, 62436, 62677, 62679, 63074, 63891]
# 範例角色真正點的 121 點（劇情獎勵和昇華不算）
FROST_REAL = [
    116, 517, 1506, 2254, 2335, 3215, 3251, 3492, 3688, 3894, 4059, 4925, 5186, 6006, 6715, 6800, 8540, 8569, 8616, 8908, 9642, 10131, 10382, 11672,
    12367, 12412, 12419, 13307, 13711, 13909, 14231, 14446, 14543, 14666, 15408, 15885, 17796, 18744, 18913, 19112, 19355, 19722, 19779, 19955, 21227,
    22219, 22613, 23046, 24165, 25557, 25827, 26135, 27662, 28229, 30346, 30562, 32438, 32763, 32951, 34006, 34473, 36130, 36290, 36358, 38105, 38614,
    39037, 39280, 39987, 40985, 41029, 41372, 41669, 42999, 43281, 44201, 44299, 44455, 44669, 44871, 45230, 45319, 45885, 46034, 46554, 46819, 47055,
    47168, 47177, 47270, 47359, 47614, 47759, 47976, 48030, 48736, 49512, 50485, 50755, 51934, 52191, 52799, 52971, 54521, 55149, 55241, 55412, 56063,
    56349, 57710, 58022, 58789, 59362, 60324, 61403, 62230, 62436, 62677, 62679, 63074, 63891]
SECOND_START = 54447  # 女巫／女術者：人格分裂
LOOSE = [19722, 34473, 52191]  # 如履薄冰、麵條化、事件視界：靠受控的蛻變，不用連路


def grown(title, stages, nodes):
    """把一條接好的路線，照階段的順序和點數上限切開"""
    chosen = set(nodes)
    parent, q = {START: None}, collections.deque([START])
    while q:
        u = q.popleft()
        for v in sorted(ADJ[u]):
            if v in chosen and v not in parent:
                parent[v] = u
                q.append(v)
    if len(parent) != len(chosen) + 1:
        sys.exit(title + '路線有斷')
    have, out = set(), []
    for name, budget, targets in stages:
        for t in targets.split():
            i = int(t[1:]) if t[0] == '#' else next(k for k in chosen if NODE[k]['n'] == t and NODE[k]['t'] in (2, 3))
            while i != START:
                have.add(i)
                i = parent[i]
        print(title, name, len(have), '／', budget)
        if len(have) > budget:
            sys.exit('超過這個等級能用的點數')
        out.append((name, frozenset(have), frozenset(), frozenset()))
    if have != chosen:
        sys.exit('還有節點沒排進去')
    return out


def frost():
    out = grown('冰炎', FROST, FROST_NODES)
    real, seen = set(FROST_REAL) - set(LOOSE), set()
    q = [SECOND_START]
    while q:
        for v in ADJ[q.pop()]:
            if v in real and v not in seen:
                seen.add(v)
                q.append(v)
    if seen != real:
        sys.exit('範例角色的天賦有斷')
    print('冰炎 階段六', len(FROST_REAL), '；和階段五相同', len(set(FROST_REAL) & set(FROST_NODES)))
    return out + [('階段六', frozenset(FROST_REAL), frozenset(), frozenset())]


def ascend(key, names):
    """昇華：從中心到每個大點要經過的節點"""
    ids = {i for i, n in NODE.items() if n.get('a') == key}
    start = TREE['ascendancies'][key]['start']
    parent, q = {start: None}, collections.deque([start])
    while q:
        u = q.popleft()
        for v in sorted(ADJ[u]):
            if v in ids and v not in parent:
                parent[v] = u
                q.append(v)
    out = {start}
    for name in names.split():
        i = next(k for k in ids if NODE[k]['n'] == name)
        while i is not None:
            out.add(i)
            i = parent[i]
    return sorted(out)


def main():
    row = lambda attr, name, g, a, b, key, asc: {'name': name, 'attr': attr, 'g': sorted(g), 'a': sorted(a), 'b': sorted(b),
                                                 'asc': key, 'ascNodes': ascend(key, asc) if asc else []}
    # 能力值小點選什麼：冰霜照原攻略，剔骨和冰炎原作沒寫，只照頁面上的裝備需求講
    attr = ['敏捷 3、智慧 1、力量 1', '敏捷 7、智慧 1、力量 1', '敏捷 7、智慧 1、力量 1', '敏捷 9、智慧 1、力量 1'] + ['大部分選敏捷'] * 6
    martial = next(k for k, v in TREE['ascendancies'].items() if v['zh'] == '武聖')
    chayula = next(k for k, v in TREE['ascendancies'].items() if v['zh'] == '夏烏拉侍僧')
    I = ice()
    up = {'1–14 級': (martial, ''), '15–26 級': (martial, '山巒之道'), '27–30 級': (martial, '山巒之道'),
          '31–42 級': (chayula, '夢醒 清晰夢境'), '43–59 級': (chayula, '夢醒 清晰夢境'),
          '初入異界': (chayula, '夢醒 清晰夢境 夏烏拉之禮'), '十五階地圖': (chayula, '夢醒 清晰夢境 夏烏拉之禮')}
    full = (chayula, '夢醒 清晰夢境 夏烏拉之禮 看守者教團')
    V = evis()
    asc = ['夢醒 清晰夢境', '夢醒 清晰夢境', '夢醒 清晰夢境 混沌絲線'] + ['夢醒 清晰夢境 混沌絲線 夏烏拉之禮'] * 3
    F = frost()
    asc_f = asc[:3] + ['夢醒 清晰夢境 混沌絲線'] * 3
    attr_f = ['先給智慧', '力量、智慧先到 24，其他給智慧', '力量 4 個（到 27），其他給智慧', '力量 4 個（到 27）、敏捷 2 個（到 21），其他給智慧', '力量 7 個（到 42）、敏捷 3 個（到 26），其他給智慧', '力量 4 個、敏捷 4 個、智慧 20 個']
    out = {'classId': 10, 'start': START, 'builds': {
        'ice-shot': [row(attr[n], *r, *up.get(r[0], full)) for n, r in enumerate(I)],
        'eviscerate': [row('先補到武器要的力量', *r, chayula, asc[n]) for n, r in enumerate(V)],
        'frostflame': [row(attr_f[n], *r, chayula, asc_f[n]) for n, r in enumerate(F)]}}
    last = out['builds']['frostflame']
    small = [i for i, n in NODE.items() if n.get('a') == chayula and n['n'] in ('混沌傷害', '額外混沌傷害') and i in (32771, 25885)]
    for r in last[3:]:  # 第四次昇華是兩個小點，不是大點
        r['ascNodes'] = sorted(r['ascNodes'] + small)
    # from：除了職業起點，還從哪裡開始連；loose：不用連路的點；note：寫在星盤上方的提醒
    last[-1].update({'from': [SECOND_START], 'loose': LOOSE, 'note': '起點換成女巫／女術者（人格分裂）；如履薄冰、麵條化、事件視界靠受控的蛻變直接點，不用連過去。'})
    # 大點和昇華大點的名稱：「跟你的角色比」要說還差哪幾個，不用為了名字下載整棵樹
    used = {i for rows in out['builds'].values() for r in rows for k in ('g', 'a', 'b', 'ascNodes') for i in r[k]}
    out['names'] = {str(i): NODE[i]['n'] for i in sorted(used) if NODE[i]['t'] in (2, 3, 7)}
    (ROOT / 'data' / 'routes.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print('已寫入 data/routes.json')


if __name__ == '__main__':
    main()
