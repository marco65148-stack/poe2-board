/* 天賦路線檔的檢查：每個節點都存在、沒有斷路、點數和頁面寫的一致。node tests/routes.test.cjs */
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const tree = read('data/tree-1_0.min.json'), routes = read('data/routes.json'), byId = new Map(tree.nodes.map(n => [n.i, n])), near = new Map(tree.nodes.map(n => [n.i, []]));
tree.edges.forEach(([a, b]) => { near.get(a).push(b); near.get(b).push(a); });
const reach = (from, ids) => { const todo = new Set(ids), line = [from]; while (line.length) for (const j of near.get(line.pop())) if (todo.delete(j)) line.push(j); return todo; };
for (const [build, list] of Object.entries(routes.builds)) for (const r of list) {
  const at = `${build} ${r.name}`, all = [...r.g, ...r.a, ...r.b];
  assert.equal(new Set(all).size, all.length, at + '：同一個節點放了兩次');
  all.forEach(i => assert.ok(byId.has(i) && !byId.get(i).a && byId.get(i).t > 0, `${at}：天賦樹沒有節點 ${i}，改版後要重跑 tools/solve-routes.py`));
  assert.equal(r.a.length, r.b.length, at + '：兩個武器組點數不同');
  for (const [name, ids] of [['公用', r.g], ['公用＋武器組一', [...r.g, ...r.a]], ['公用＋武器組二', [...r.g, ...r.b]]]) assert.equal(reach(routes.start, ids).size, 0, `${at}：${name}有斷路`);
  if (r.ascNodes.length) { const s = tree.ascendancies[r.asc].start; assert.ok(r.ascNodes.includes(s) && r.ascNodes.every(i => byId.get(i).a === r.asc)); assert.equal(reach(s, r.ascNodes.filter(i => i !== s)).size, 0, at + '：昇華斷路'); assert.ok(r.ascNodes.length <= 9, at + '：昇華超過 8 點'); }
}
// 冰霜：和攻略寫的總點數一樣
const total = r => r.g.length + r.a.length, ice = routes.builds['ice-shot'], stages = read('ice-shot/assets/build_data.json').stages;
stages.slice(1).forEach((s, i) => assert.equal(total(ice[i + 2]), +s.passiveAdjustment.totalPoints.match(/^(\d+) 點/)[1], s.title + ' 點數對不上'));
assert.deepEqual([total(ice[0]), total(ice[1])], stages[0].passiveAdjustment.totalPoints.match(/\d+(?= 點)/g).map(Number));
// 每一檔列的核心大點，星盤上都要真的亮
const lit = r => new Set([...r.g, ...r.a, ...r.b].map(i => byId.get(i).n));
stages.forEach((s, i) => s.passiveAdjustment.keyNodes.forEach(k => assert.ok(lit(ice[i + 1]).has(k.name), `${s.title}：頁面寫「${k.name}」，星盤沒亮`)));
// 剔骨：等級上限點得完；階段數一樣
const evis = routes.builds.eviscerate, page = read('builds/eviscerate/assets/build_data.json').stages; assert.equal(evis.length, page.length);
evis.forEach((r, i) => { if (total(r) > 60) assert.ok(total(r) - 23 <= [40, 64, 74, 89, 92, 98][i], r.name + ' 這個等級點不完'); });
console.log('routes: ' + (ice.length + evis.length) + ' trees connected, totals and named notables match the pages');
