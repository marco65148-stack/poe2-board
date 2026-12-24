const test = require('node:test');
const assert = require('node:assert/strict');
const {boundedInteger, lowLife} = require('../ice-shot/assets/ice-math.js');
const guide = require('../ice-shot/assets/build_data.json');
const c = guide.bossCombo.lowLifeToggle.lowLifeCalc;
const full = ['dire','vitality','warm'];
const partial = ['dire','vitality'];

function near(a,b) { assert.ok(Math.abs(a-b)<1e-8, a+' != '+b); }

test('independent hand-calculated fixtures from documented assumptions', () => {
  // 125*0.66/1.20=68.75% reserved; 110*0.66/1.20=60.5%.
  const fixtures = [
    [20, full, 68.75, 31.25, true],
    [20, partial, 60.5, 39.5, false],
    [0, full, 82.5, 17.5, true],
    [0, [], 19.8, 80.2, false],
    [11, partial, 65.4054054054054, 34.5945945945946, true],
    [12, partial, 64.82142857142857, 35.17857142857143, false],
  ];
  for (const [quality, ids, reserve, remain, ok] of fixtures) {
    const actual = lowLife(c, quality, ids);
    near(actual.reserved,reserve);near(actual.remain,remain);
    assert.equal(actual.ok,ok);
  }
});
test('inclusive low-life boundary includes exactly 35% per public tooltip mirror', () => {
  const exact={baseReservation:100,supports:[],lifeFactor:0.65,threshold:35,qualityMax:20};
  assert.equal(lowLife(exact,0,[]).remain,35);
  assert.equal(lowLife(exact,0,[]).ok,true);
  assert.equal(lowLife({...exact,lifeFactor:0.65,threshold:34.99},0,[]).ok,false);
});
test('reservation cannot exceed 100 percent and duplicated support IDs are not double counted', () => {
  assert.equal(lowLife({...c,baseReservation:200},0,[]).remain,0);
  assert.deepEqual(lowLife(c,20,['dire','dire','vitality','warm']),lowLife(c,20,full));
});
test('invalid or empty numbers never become false successes', () => {
  for (const value of ['',null,undefined,'NaN','Infinity',-1,21,'20.5','1.1','abc']) {
    assert.equal(boundedInteger(value,0,20),null);
    assert.throws(()=>lowLife(c,value,full),RangeError);
  }
  assert.equal(boundedInteger('0',0,20),0);
  assert.equal(boundedInteger('20',0,20),20);
  assert.equal(boundedInteger('1000',0,999),null);
});
test('every published life table cell agrees with independently evaluated arithmetic', () => {
  const table=guide.bossCombo.lowLifeToggle.lifeTable;
  const ids=[full,partial,['dire','warm'],['vitality','warm'],[]];
  table.rows.forEach((row,i)=>row.values.forEach((value,j)=>{
    const q=[0,5,10,15,20][j];
    const expected=Math.round((100-(row.base*0.66)/(1+q/100))*100)/100;
    assert.equal(Number.parseFloat(value),expected);
    const actual=lowLife(c,q,ids[i]);
    near(Math.round(actual.remain*100)/100,expected);
    assert.equal(actual.ok,row.ok[j]);
  }));
});
test('all stage and ascendancy checklist IDs are stable and non-duplicated', () => {
  const ids = guide.stages.flatMap(s=>s.checklist.map(x=>x.id));
  assert.equal(guide.stages.length,9);assert.equal(ids.length,50);
  assert.equal(new Set(ids).size,ids.length);
  const both=[...ids,...guide.ascendancySwitchGuide.steps.map(x=>x.id)];
  assert.equal(new Set(both).size,both.length);
  assert.equal(new Set(guide.stages.map(s=>s.id)).size,9);
});
