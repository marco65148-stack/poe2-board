"""裝備比較頁：手機與桌機、每個流派至少三件樣本。python tests/compare-smoke.py http://127.0.0.1:8791/poe2-board/ [chrome]"""
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1]
exe = sys.argv[2] if len(sys.argv) > 2 else None
errs = []

SAMPLES = {
    'ice-shot': [
        ('rare-bow', '''Item Class: Bows
Rarity: Rare
Storm Needle
Expert Dualstring Bow
--------
Physical Damage: 42-78
Cold Damage: 18-36
Critical Hit Chance: 8.10%
Attacks per Second: 1.35
--------
Requires: Level 45, 89 Dex
--------
Item Level: 72
--------
Adds 12 to 24 Cold Damage
18% increased Attack Speed
+2 to Level of all Projectile Skills
32% increased Cold Damage
''', '''Item Class: Bows
Rarity: Rare
Dust String
Dualstring Bow
--------
Physical Damage: 28-51
Critical Hit Chance: 7.00%
Attacks per Second: 1.20
--------
Requires: Level 22, 41 Dex
--------
Item Level: 40
--------
8% increased Attack Speed
+18% to Cold Resistance
+22% to Fire Resistance
'''),
        ('unique-quiver', '''Item Class: Quivers
Rarity: Unique
Cadiro's Gambit
Broadhead Quiver
--------
Requires: Level 51
--------
Item Level: 68
--------
+25% to Fire Resistance
''', '''Item Class: Quivers
Rarity: Rare
Plain Quiver
Broadhead Quiver
--------
Requires: Level 22
--------
Item Level: 40
--------
+12% to Fire Resistance
+20 to maximum Life
'''),
        ('resist-drop', '''Item Class: Helmets
Rarity: Rare
Thin Veil
Soldier Helmet
--------
Evasion Rating: 90
--------
Requires: Level 33, 24 Dex
--------
Item Level: 50
--------
+40 to maximum Life
+8% to Fire Resistance
12% increased Attack Speed
''', '''Item Class: Helmets
Rarity: Rare
Gale Crest
Expert Soldier Helmet
--------
Armour: 120
Evasion Rating: 140
--------
Requires: Level 45, 32 Str, 32 Dex
--------
Item Level: 70
--------
+72 to maximum Life
+38% to Fire Resistance
+36% to Cold Resistance
+34% to Lightning Resistance
'''),
    ],
    'eviscerate': [
        ('rare-sword', '''Item Class: Two Hand Swords
Rarity: Rare
Doom Edge
Expert Vampiric Longsword
--------
Physical Damage: 80-140
Critical Hit Chance: 6.50%
Attacks per Second: 1.25
--------
Requires: Level 65, 94 Str, 52 Dex
--------
Item Level: 78
--------
+3 to Level of all Melee Skills
Adds 20 to 36 Cold Damage
+28 to Strength
''', '''Item Class: Two Hand Swords
Rarity: Rare
Worn Blade
Vampiric Longsword
--------
Physical Damage: 40-70
Critical Hit Chance: 5.00%
Attacks per Second: 1.15
--------
Requires: Level 33, 42 Str, 22 Dex
--------
Item Level: 40
--------
+12 to Strength
+18% to Fire Resistance
'''),
        ('unique-sword', '''Item Class: Two Hand Swords
Rarity: Unique
Agnar
Vampiric Longsword
--------
Physical Damage: 56-138
--------
Requires: Level 9, 14 Str, 11 Dex
--------
Item Level: 20
--------
Adds 2 to 4 Cold Damage
''', '''Item Class: Two Hand Swords
Rarity: Rare
Worn Blade
Vampiric Longsword
--------
Physical Damage: 40-70
Attacks per Second: 1.15
--------
Requires: Level 33, 42 Str
--------
Item Level: 40
--------
+12 to Strength
'''),
        ('resist-drop', '''Item Class: Gloves
Rarity: Rare
Thin Wraps
Sombre Gloves
--------
Energy Shield: 40
--------
Requires: Level 33, 24 Dex
--------
Item Level: 50
--------
+20 to maximum Energy Shield
+6% to Cold Resistance
''', '''Item Class: Gloves
Rarity: Rare
Ward Mitts
Sombre Gloves
--------
Energy Shield: 88
Evasion Rating: 70
--------
Requires: Level 45, 32 Dex
--------
Item Level: 70
--------
+60 to maximum Energy Shield
+32% to Fire Resistance
+30% to Cold Resistance
+28% to Lightning Resistance
'''),
    ],
    'frostflame': [
        ('rare-staff', '''Item Class: Staves
Rarity: Rare
Pale Branch
Siphoning Staff
--------
Critical Hit Chance: 7.20%
--------
Requires: Level 65, 80 Int
--------
Item Level: 80
--------
Trigger Elemental Discharge when you Consume Ignite
+3 to Level of all Spell Skills
22% increased Cooldown Recovery Rate
Gain 18% of Damage as Extra Cold Damage
''', '''Item Class: Staves
Rarity: Rare
Oak Rod
Long Staff
--------
Critical Hit Chance: 6.00%
--------
Requires: Level 22, 30 Int
--------
Item Level: 35
--------
+1 to Level of all Spell Skills
8% increased Spell Damage
'''),
        ('unique-belt', '''Item Class: Belts
Rarity: Unique
Byrnabas
Wide Belt
--------
Requires: Level 14
--------
Item Level: 20
--------
+32% to Cold Resistance
''', '''Item Class: Belts
Rarity: Rare
Plain Belt
Wide Belt
--------
Requires: Level 16
--------
Item Level: 20
--------
+40 to maximum Life
+18% to Fire Resistance
'''),
        ('resist-drop', '''Item Class: Body Armours
Rarity: Rare
Thin Robe
Silk Robe
--------
Energy Shield: 80
--------
Requires: Level 33, 40 Int
--------
Item Level: 45
--------
+30 to maximum Energy Shield
+5% to Cold Resistance
''', '''Item Class: Body Armours
Rarity: Rare
Ward Robe
Silk Robe
--------
Energy Shield: 220
--------
Requires: Level 50, 80 Int
--------
Item Level: 72
--------
+90 to maximum Energy Shield
+34% to Fire Resistance
+36% to Cold Resistance
+30% to Lightning Resistance
'''),
    ],
    'decay': [
        ('rare-dagger', '''Item Class: Daggers
Rarity: Rare
Night Fang
Storm Dagger
--------
Physical Damage: 22-48
Critical Hit Chance: 9.00%
Attacks per Second: 1.55
--------
Requires: Level 45, 41 Dex, 41 Int
--------
Item Level: 70
--------
16% increased Attack Speed
+2 to Level of all Attack Skills
Adds 8 to 16 Chaos Damage
''', '''Item Class: Daggers
Rarity: Rare
Dull Knife
Glass Shank
--------
Physical Damage: 12-24
Critical Hit Chance: 8.00%
Attacks per Second: 1.40
--------
Requires: Level 16, 18 Dex
--------
Item Level: 22
--------
6% increased Attack Speed
+10% to Fire Resistance
'''),
        ('unique-dagger', '''Item Class: Daggers
Rarity: Unique
Winter's Bite
Glass Shank
--------
Physical Damage: 20-40
--------
Requires: Level 16
--------
Item Level: 22
--------
Adds 8 to 16 Cold Damage
''', '''Item Class: Daggers
Rarity: Rare
Dull Knife
Glass Shank
--------
Physical Damage: 12-24
Attacks per Second: 1.40
--------
Requires: Level 16
--------
Item Level: 22
--------
6% increased Attack Speed
'''),
        ('resist-drop', '''Item Class: Boots
Rarity: Rare
Thin Shoes
Slink Boots
--------
Evasion Rating: 50
--------
Requires: Level 22, 18 Dex
--------
Item Level: 30
--------
10% increased Movement Speed
+4% to Fire Resistance
''', '''Item Class: Boots
Rarity: Rare
Ward Boots
Slink Boots
--------
Evasion Rating: 140
Energy Shield: 40
--------
Requires: Level 45, 40 Dex
--------
Item Level: 68
--------
25% increased Movement Speed
+30% to Fire Resistance
+28% to Cold Resistance
+26% to Lightning Resistance
+50 to maximum Life
'''),
    ],
}

GARBAGE = 'asdf not an item\n??? 123'


def run(page, build, width):
    page.goto(base + 'compare.html?build=' + build)
    page.locator('#cmp-new').wait_for()
    page.locator('[data-build="' + build + '"]').wait_for()
    assert page.locator('[data-build="' + build + '"].gold').count() == 1
    over = page.evaluate('document.documentElement.scrollWidth - innerWidth')
    assert over <= 0, (build, width, over)
    page.locator('#cmp-new').fill(GARBAGE)
    page.locator('.cmp-verdict').wait_for()
    assert '資料不足' in page.locator('.cmp-verdict').inner_text()
    assert '未辨識' in page.locator('#cmp-result').inner_text()
    for name, new, old in SAMPLES[build]:
        if page.locator('#cmp-reset').count():
            page.locator('#cmp-reset').click()
        page.locator('#cmp-new').fill(new)
        page.locator('.cmp-verdict').wait_for()
        if page.locator('#cmp-old-wrap').is_visible():
            page.locator('#cmp-old').fill(old)
            page.locator('.cmp-verdict').wait_for()
        text = page.locator('.cmp-verdict').inner_text()
        assert any(x in text for x in ['換這件比較好', '不用換，身上的比較好', '差不多，看價格', '資料不足']), (build, name, text)
        if name == 'resist-drop':
            body = page.locator('#cmp-result').inner_text()
            assert '抗性會掉' in body, (build, body)
        if 'unique' in name:
            assert page.locator('a[href*="poe.ninja"]').count() == 1
        if name.startswith('rare'):
            assert page.locator('a[href*="pathofexile.com/trade2"]').count() == 1
        page.locator('#cmp-table summary').click()
        assert page.locator('.cmp-tbl').count() == 1
        small = page.evaluate("()=>[...document.querySelectorAll('button,.btn')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<43.5).map(x=>x.textContent)")
        assert not small, small
        over = page.evaluate('document.documentElement.scrollWidth - innerWidth')
        assert over <= 0, (build, name, width, over)
    page.locator('#cmp-wear').click()
    page.locator('#cmp-reset').click()
    assert page.locator('#cmp-new').input_value() == ''


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    for width, height in [(390, 844), (1280, 900)]:
        page = b.new_page(viewport={'width': width, 'height': height})
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: errs.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        page.goto(base + 'compare.html')
        page.evaluate('localStorage.clear()')
        page.goto(base + 'compare.html?build=ice-shot')
        page.locator('#cmp-new').wait_for()
        assert '到流派頁貼上角色代碼' in page.locator('#cmp-equipped').inner_text()
        page.evaluate('''localStorage.setItem('poe2-board.myChar', JSON.stringify({items:[
          {slot:'Boots',rar:'magic',baseZh:'測試鞋子',ilvl:82,impZh:['+10%火焰抗性'],modsZh:['增加30%移動速度']},
          {slot:'Weapon 1',rar:'rare',baseZh:'教徒之弓',modsZh:['+12敏捷']},
          {slot:'Weapon 1 Swap',rar:'unique',zh:'希望之火'},
          ...['Ring 1','Amulet','Helmet','Charm 1'].map(slot=>({slot,rar:'rare',baseZh:'測試裝備'}))
        ]}))''')
        page.reload()
        equipped = page.locator('#cmp-equipped')
        assert equipped.locator('details[open]').count() == 0
        for label in ['戒指 1','項鍊','頭盔','護符 1','武器組二・主手・希望之火','資料不足：角色資料裡沒有這件的詞綴。']:
            assert label in equipped.inner_text(), label
        for note in ['物品等級只供參考','到市集找裝備時','這裡是照原則判斷','依太刀遊戲社']:
            assert equipped.text_content().count(note) == 1
        page.locator('#cmp-equipped summary').first.click()
        gear = page.locator('#cmp-equipped').inner_text()
        assert '測試鞋子' in gear and '藍裝還能改造' in gear and '資料不足' in gear
        page.locator('#cmp-new').fill('Item Class: Bows\nRarity: Rare\nTest\n--------\n{ Prefix Modifier (Tier: 2) }\nAdds 4 to 10 Physical Damage')
        page.locator('#cmp-result .cmp-advice summary').click()
        result = page.locator('#cmp-result').inner_text()
        assert '附加物理傷害 3 階以上' in result and '2 階' in result and '加在裝備本身' in result and 'Tier' not in result and 'Prefix' not in result
        page.locator('#cmp-reset').click()
        page.evaluate('localStorage.clear()')
        ice_new, ice_old = SAMPLES['ice-shot'][0][1], SAMPLES['ice-shot'][0][2]
        page.locator('#cmp-new').fill(ice_new)
        page.locator('.cmp-verdict').wait_for()
        assert '這個部位還沒記下你身上穿的' in page.locator('#cmp-result').inner_text()
        result = page.locator('#cmp-result').inner_text()
        assert 'Storm Needle' in result and 'Expert Dualstring Bow' in result and '自己用：' in result, result
        page.locator('#cmp-old').fill(ice_old)
        page.locator('.cmp-verdict').wait_for()
        assert '換這件比較好' in page.locator('.cmp-verdict').inner_text() or '不用換' in page.locator('.cmp-verdict').inner_text() or '差不多' in page.locator('.cmp-verdict').inner_text()
        saved = page.evaluate('JSON.parse(localStorage.getItem("poe2-board.compare.gear")||"{}")')
        assert 'ice-shot' in saved and 'bow' in saved['ice-shot']
        page.locator('[data-build="eviscerate"]').click()
        page.locator('.cmp-verdict').wait_for()
        body = page.locator('#cmp-result').inner_text()
        assert 'Dust String' not in body, body
        assert '這個部位還沒記下你身上穿的' in body, body
        saved = page.evaluate('JSON.parse(localStorage.getItem("poe2-board.compare.gear")||"{}")')
        assert 'ice-shot' in saved and 'bow' in saved['ice-shot']
        assert 'eviscerate' not in saved or 'bow' not in saved.get('eviscerate', {})
        page.locator('[data-build="ice-shot"]').click()
        page.locator('#cmp-reset').click()
        page.evaluate('localStorage.clear()')
        page.locator('#cmp-new').fill(ice_new)
        page.locator('#cmp-old-wrap').wait_for()
        helm = SAMPLES['ice-shot'][2][2]
        page.locator('#cmp-old').fill(helm)
        page.locator('.cmp-verdict').wait_for()
        body = page.locator('#cmp-result').inner_text()
        assert '兩件裝備的部位不同' in body, body
        saved = page.evaluate('JSON.parse(localStorage.getItem("poe2-board.compare.gear")||"{}")')
        assert not saved.get('ice-shot', {}).get('bow'), saved
        page.reload()
        page.locator('#cmp-new').fill(ice_new.split('+2 to Level')[0])
        page.locator('#cmp-old').fill(ice_new)
        result = page.locator('#cmp-result').inner_text()
        assert all(t in result for t in ['不用換，身上的比較好', '留著改造：', '所以建議可能不同']), result
        page.evaluate('localStorage.clear()')
        for build in SAMPLES:
            run(page, build, width)
        page.close()
    # 首頁入口、流派頁入口、進度與同步連結
    page = b.new_page(viewport={'width': 390, 'height': 844})
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(base)
    page.locator('#shell-compare').wait_for()
    page.locator('#shell-frame-ice-shot').wait_for()
    ice = page.frame_locator('#shell-frame-ice-shot')
    ice.locator('#hero-next-go').wait_for()
    ice.locator('#stage-view [data-ck]').first.click()
    progress = ice.locator('#total-count').inner_text()
    ice.locator('.cmp-entry a').click()
    page.wait_for_url('**/compare.html?build=ice-shot')
    page.locator('#cmp-back').click()
    page.wait_for_url('**/?build=ice-shot')
    ice = page.frame_locator('#shell-frame-ice-shot')
    ice.locator('#total-count').wait_for()
    assert ice.locator('#total-count').inner_text() == progress
    page.goto(base + 'board.html#r=test%2B1')
    page.wait_for_url(base + '#r=test%2B1')
    page.locator('#shell-frame-poison-bow').wait_for()
    page.close()
    b.close()

assert not errs, errs
print('compare-smoke passed')
