#!/usr/bin/env python3
"""章節永久獎勵的地點、名稱、拿法。改文字就改下面的 TABLE，再跑一次：

    python3 tools/rewards.py

會把內容寫進 data/tree-1_0.min.json 的 campaign（那個檔壓成一行，不要手改）。

每一列：(id 開頭, 地點, 標題或 None, 拿法)
- 標題只給「天賦點」用；其他獎勵的名字來自遊戲的天賦節點，填 None。
- id 不能改，使用者的勾選進度是用 id 存的。第四章有兩筆 id 裡的英文地名是舊版的，
  以這張表的地點為準。

名稱：遊戲 1.0.1 匯出的官方繁中字串（github.com/repoe-fork/poe2，2026-12-24 版）。
拿法：2026-12-25 用 1.0 版的多份攻略互相核對。
"""
import json
import pathlib

FILE = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'tree-1_0.min.json'

TABLE = [
    # 第一章
    ('quest:1:', '皆伐', None, '擊敗貝伊拉。'),
    ('quest:2:', '獵場', '鴉鈴的專精之書', '擊敗鴉鈴。'),
    ('quest:3:', '弗雷索恩', None, '點完所有祭壇，擊敗迷霧之王。'),
    ('quest:4:', '奧格姆農地', '烏娜的專精之書', '在農舍箱子找到烏娜的魯特琴，回營地交給她。'),
    ('quest:5:', '奧格姆宅第', None, '擊敗燭光。'),
    # 第二章
    ('quest:6:', '凱斯城', '卡巴拉的專精之書', '擊敗蟒蛇女王卡巴拉。'),
    ('quest:7:', '泰坦之谷', None, '骨坑拿太陽部落聖物，凱斯城拿卡巴拉部落聖物，放上祭壇後二選一。'),
    ('quest:8:', '戴斯哈', '夏布林的專精之書', '找到遺書，回車隊交給夏布林。'),
    ('quest:9:', '戴斯哈尖塔', None, '找到卡洛翰的姐妹神殿，點神像。'),
    # 第三章
    ('quest:10:', '叢林遺跡', '神威銀拳的專精之書', '擊敗神威銀拳。'),
    ('quest:12:', '劇毒墓穴', None, '找到屍蛇毒液，回營地交給瑟維，三種藥水選一種。'),
    ('quest:11:', '阿札克泥沼', None, '擊敗沼澤女巫尹娜杜克。'),
    ('quest:13:', '吉卡尼的機械迷城', None, '收集小型靈魂核心開門，擊敗黑顎。'),
    ('quest:14:', '阿戈拉', '犧牲之心', '打怪拿到犧牲之心，放上獻祭台，用獻祭匕首刺下去。'),
    # 第四章
    ('quest:15:', '旅程之末', '纏繞迷霧之書', '擊敗哈特林統帥，回營地換道具，再回來清完迷霧，找圖貞領。'),
    ('quest:16:', '悉妮蔻拉之眼', None, '通過試煉，進沉默之廳向娜瓦莉致敬。'),
    ('quest:17:', '瓦卡帕努島', None, '擊敗大白鯊，把鯊魚鰭交給凱馬拿，二選一。'),
    ('quest:21:', '亡者之殿', '悉妮蔻拉的刺青', '擊敗白之亞瑪，走進後面的祖靈的試煉，見過悉妮蔻拉後找娜瓦莉領。'),
    ('quest:22:', '廢棄監獄', None, '打怪拿教堂鑰匙，開教堂的門，點正義女神像，二選一。'),
    ('quest:18:', '亡者之殿', None, '通過塔赫亞的考驗，撿空白刺青，再點悉妮蔻拉圖騰二選一。'),
    ('quest:19:', '亡者之殿', None, '通過塔薩里奧的考驗，撿空白刺青，再點悉妮蔻拉圖騰二選一。'),
    ('quest:20:', '亡者之殿', None, '通過拿瑪乎的考驗，撿空白刺青，再點悉妮蔻拉圖騰二選一。'),
    # 第五章
    ('quest:G5_3_1:', '蓄水池', None, '清掉卡住水車的蟲巢，回藏匿處找艾爾維尼領。'),
    ('quest:G5_6:', '衛士角鬥場', '維洛妮卡的專精之書', '召喚瑟卓斯，擊敗獨眼巨人薩克斯，撿起維洛妮卡，回藏匿處交任務。'),
    ('quest:G5_8_2:', '凋落陵墓', None, '從神聖陵墓進去，擊敗最深處的王。'),
    ('quest:G5_4:', '逸樂之窟', '歐爾曼多的專精之書', '擊敗墮落邪豬歐爾曼多。'),
    # 第六章
    ('quest:G6_5:', '歐莉雅娜之夢', '歐莉雅娜的專精之書', '擊敗歐莉雅娜。'),
    ('quest:G6_6_2:', '夢魘核心', '多里亞尼的專精之書', '打倒巨獸，回高地神塔庇護所找多里亞尼領。'),
]

# 兩顆 +30 精魂的顱骨：第一章是寶石花顱骨，第三章是傑洛特顱骨（遊戲節點 SpiritDraught1／2）
SKULLS = {'quest:3:': 46213, 'quest:11:': 14354}


def main():
    tree = json.loads(FILE.read_text(encoding='utf-8'))
    left = {r['id']: r for r in tree['campaign']}
    for prefix, area, title, how in TABLE:
        hit = [i for i in left if i.startswith(prefix)]
        if len(hit) != 1:
            raise SystemExit(f'找不到或重複：{prefix} {hit}')
        row = left.pop(hit[0])
        row['areaZh'], row['how'] = area, how
        if title:
            row['title'] = title
        elif row['kind'] == 'skill_points':
            raise SystemExit(f'天賦點要有標題：{prefix}')
        if prefix in SKULLS:
            node = SKULLS[prefix]
            row['nodes'] = [node]
            row.pop('ambiguous', None)
            tree['questNodes'][str(node)]['q'] = [row['id']]
    if left:
        raise SystemExit('還有獎勵沒填：' + '、'.join(left))
    FILE.write_text(json.dumps(tree, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'已寫入 {len(TABLE)} 筆')


if __name__ == '__main__':
    main()
