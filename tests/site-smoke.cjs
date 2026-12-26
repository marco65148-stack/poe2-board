/* Local-only regression test. Run against static checkout staged as GitHub Pages:
 * POE2_TEST_SITE=/path/to/parent-of-poe2-board CHROMIUM_PATH=/path/to/chromium node tests/site-smoke.cjs
 * Install playwright locally or use an existing runtime. No production network or user data.
 */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('child_process');
(async()=>{
  let server,browser;
  try {
    assert.ok(process.env.POE2_TEST_SITE,'set POE2_TEST_SITE to parent of staged poe2-board');
    const port=process.env.POE2_TEST_PORT || '18762';
    // stdio 要忽略：沒人讀的話，伺服器的紀錄塞滿管線（64 KB）就會卡住，後面的頁面全部逾時
    server=spawn('python',['-m','http.server',port,'--bind','127.0.0.1'],{cwd:process.env.POE2_TEST_SITE,stdio:'ignore'});
    const base='http://127.0.0.1:'+port+'/poe2-board/';
    for(let attempt=0;attempt<40;attempt++){
      try{if((await fetch(base)).ok)break}catch{}
      await new Promise(r=>setTimeout(r,100));
    }
    let options={headless:true};
    if(process.env.CHROMIUM_PATH)options.executablePath=process.env.CHROMIUM_PATH;
    if(process.env.CHROMIUM_ARGS)options.args=JSON.parse(process.env.CHROMIUM_ARGS);
    browser=await chromium.launch(options);
    const errors=[];
    // 手機首屏：主視覺裡就要看得到「現在先做什麼」和抗性缺口，按鈕不用捲動就按得到
    for(const height of [640,780,844]){
      const page=await browser.newPage({viewport:{width:360,height}});page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(base);
      const f=page.frameLocator('#shell-frame-poison-bow');
      await f.locator('.poe-res-panel').waitFor();await f.locator('#hero-kpi .kpi-c').first().waitFor();
      const result=await f.locator('body').evaluate(el=>{
        const rec=s=>{const r=el.querySelector(s).getBoundingClientRect();return{y:r.y,bottom:r.bottom,height:r.height}};
        return{next:rec('#hero-next'),button:rec('#hero-next-go'),gaps:el.querySelectorAll('#hero-gaps>*').length,res:rec('.poe-res-panel'),step:rec('.poe-step:first-child'),screen:innerHeight,nav:rec('.bottom-nav').height,rows:el.querySelectorAll('.poe-res-row').length,scrollWidth:document.documentElement.scrollWidth}
      });
      assert.equal(result.nav,0,'內嵌時應隱藏頁內導覽');
      assert.equal(await page.locator('.shell-cat').count(),5);
      assert.equal(result.rows,4);
      assert.ok(result.gaps>=1);
      assert.ok(result.next.bottom<=result.screen,'下一步要在首屏');
      assert.ok(result.button.bottom<=result.screen&&result.button.height>=43.5);
      assert.ok(result.res.y<result.step.y,'手機先看抗性缺口再看行動');
      assert.equal(result.scrollWidth,360);
      console.log('mobile 360x'+height,JSON.stringify(result));
      await page.close();
    }
    // 每個流派一致：同一份樣式、同樣的開頭結構、同樣的分類牌；主色各自不同。新流派加在這裡
    const BUILDS=[['poison-bow','poison'],['ice-shot','ice'],['eviscerate','chaos'],['frostflame','flame']];
    assert.deepEqual((await (await fetch(base+'data/builds.json')).json()).builds.map(b=>[b.id,b.theme]),BUILDS,'data/builds.json 有新流派，這裡也要加');
    for(const [width,height] of [[390,844],[1280,900]]){
      const seen=[];
      for(const [id,theme] of BUILDS){
        const page=await browser.newPage({viewport:{width,height}});page.on('pageerror',e=>errors.push(id+' '+e));
        page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
        await page.goto(base+'?build='+id);
        const f=page.frameLocator('#shell-frame-'+id);
        await f.locator('#hero-kpi .kpi-c').first().waitFor();await f.locator('.bcard').first().waitFor({state:'attached'});await f.locator('#hero-next-go').waitFor();
        seen.push(await f.locator('html').evaluate(async(h,theme)=>{
          await document.fonts.ready;const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],css=(s,k)=>getComputedStyle(q(s))[k];
          const pic=q('.hero-pic img');if(!pic.complete)await new Promise(r=>{pic.onload=pic.onerror=r});
          if(h.dataset.theme!==theme)throw new Error('theme '+h.dataset.theme);
          return{accent:getComputedStyle(h).getPropertyValue('--acc').trim(),same:{sheet:all('link[rel=stylesheet]').filter(l=>/assets\/theme\.css/.test(l.href)).length,art:pic.naturalWidth>=1100,title:css('.hero h1','fontSize')+css('.hero h1','fontFamily'),heroTop:Math.round(q('.hero').getBoundingClientRect().top),titleTop:Math.round(q('.hero h1').getBoundingClientRect().top)*(innerWidth<768),kpi:all('.hero .kpi-c span').map(e=>e.textContent).join(),warn:all('.warn-list>li').length+q('.warn-h').textContent,folds:all('.folds>.fold>summary').map(e=>e.textContent.trim()).join(),cats:all('.cat-h').map(e=>e.textContent.trim()).join(),catSize:css('.cat-h','fontSize'),cards:all('.bcard').length,over:h.scrollWidth-innerWidth}};
        },theme));
        await page.close();
      }
      seen.forEach((x,i)=>assert.deepEqual(x.same,seen[0].same,BUILDS[i][0]+' 和毒爆頁不一致'));
      assert.equal(seen[0].same.sheet,1);assert.ok(seen[0].same.art);assert.equal(seen[0].same.cats,'進度,技能,裝備,天賦');assert.equal(seen[0].same.cards,BUILDS.length);assert.equal(seen[0].same.over,0);
      assert.equal(new Set(seen.map(x=>x.accent)).size,BUILDS.length);
      console.log(BUILDS.length+' builds '+width,JSON.stringify(seen[0].same));
    }
    // 最上面那排流派按鈕：手機上一排看得完、不用左右滑，字也不能被切掉
    for(const width of [360,375,390,430,768,1280]){
      const page=await browser.newPage({viewport:{width,height:800}});page.on('pageerror',e=>errors.push(String(e)));await page.goto(base);await page.locator('.shell-tab').nth(BUILDS.length-1).waitFor();await page.evaluate(()=>document.fonts.ready);
      const bar=await page.evaluate(()=>{const t=document.getElementById('shell-tabs');return{over:t.scrollWidth-t.clientWidth,cut:[...t.children].filter(b=>b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().height<38).map(b=>b.textContent)}});
      assert.deepEqual(bar,{over:0,cut:[]},width+' 寬的流派列放不下');await page.close();
    }
    console.log('build tabs fit in one row from 360 to 1280');
    // 毒爆頁重畫：主視覺留著、捲動不跳、星盤照樣畫得出來、彈窗按得到
    {
      const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(base+'?build=poison-bow');const f=page.frameLocator('#shell-frame-poison-bow'),body=f.locator('body');
      const row=f.locator('.reward-row[aria-checked],.reward-row').nth(2);await row.waitFor();await f.locator('#hero-kpi .kpi-c').first().waitFor();
      await body.evaluate(()=>{window.__pic=document.querySelector('.hero-pic img')});
      await row.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
      const top=()=>row.evaluate(r=>r.getBoundingClientRect().top),y0=await top(),c0=await f.locator('#total-count').textContent();
      await row.click();await page.waitForTimeout(300);
      const y1=await top(),after=await body.evaluate(()=>({same:window.__pic===document.querySelector('.hero-pic img'),heroes:document.querySelectorAll('.hero').length,plaques:document.querySelectorAll('.cat-h').length}));
      assert.ok(Math.abs(y1-y0)<3,'勾選後按的那一列在畫面上移動了 '+y0+'→'+y1);assert.deepEqual([after.same,after.heroes,after.plaques],[true,1,4]);
      assert.notEqual(await f.locator('#total-count').textContent(),c0);
      await page.locator('#shell-cat-passives').click();await page.waitForTimeout(2200);
      assert.ok(await f.locator('#tree-canvas').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>120)n++;return c.hasAttribute('width')&&n>1000}),'星盤空白');
      await f.locator('#more-btn').click();await f.locator('#close-modal').click({timeout:3000});assert.equal(await f.locator('.modal').count(),0);
      // 比較卡直接切流派，網址跟著變
      await f.locator('#compare>summary').click();await f.locator('[data-build="eviscerate"]').click();
      await page.frameLocator('#shell-frame-eviscerate').locator('#hero-next-go').waitFor();
      assert.match(page.url(),/build=eviscerate/);assert.equal(await page.locator('#shell-tab-eviscerate').getAttribute('aria-selected'),'true');
      // 單獨開 board.html 會導回外殼，同步連結的 # 內容要帶著走
      await page.goto(base+'board.html#rewards');await page.waitForURL(/\?build=poison-bow#rewards$/);
      await page.close();console.log('board re-render, tree, dialog, compare switch and redirect passed');
    }
    // 來過的人手機裡存著舊的示範角色：開頁要換成新的，自己勾過的獎勵不能動（就算是一載入就勾）
    for(const who of ['自己勾過','沒動過','12 月 25 日版沒動過']){
      const ctx=await browser.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
      const state=()=>page.evaluate(()=>[document.querySelector('.poe-tree-detail__count').textContent,document.querySelector('#total-count').textContent]);
      await page.goto(base+'board.html?embed=1');await page.locator('.poe-res-panel').waitFor();await page.waitForTimeout(300);
      const fresh=await state();
      if(who==='自己勾過'){await page.locator('[data-reward]').first().evaluate(b=>b.click());await page.waitForTimeout(400);}
      const mine=await state();assert.equal(mine[1]===fresh[1],who!=='自己勾過');
      // 那一版只附 3 項已拿的獎勵，也沒有記數量
      await page.evaluate(first=>new Promise((ok,no)=>{const r=indexedDB.open('poe2-board');r.onerror=no;r.onsuccess=()=>{const t=r.result.transaction(['snapshots','character_progress'],'readwrite'),o=t.objectStore('snapshots'),c=t.objectStore('character_progress'),q=o.getAll(),g=c.getAll();
        q.onsuccess=()=>q.result.forEach(x=>{x.data.demoVersion='old';if(first){delete x.data.demoVersion;delete x.data.demoTicks}x.data.passiveTree.allocatedNodeIds=x.data.passiveTree.allocatedNodeIds.slice(0,9);o.put(x)});
        g.onsuccess=()=>first&&g.result.forEach(x=>{x.campaign.rewards=Object.fromEntries(Object.entries(x.campaign.rewards).slice(0,3));c.put(x)});t.oncomplete=()=>{r.result.close();ok()}}}),who.startsWith('12 月'));
      await page.reload();await page.locator('.poe-res-panel').waitFor();await page.waitForTimeout(300);
      assert.deepEqual(await state(),mine,who+'：舊的示範角色沒有換新，或勾過的獎勵被動到');await ctx.close();
    }
    console.log('old demo character is refreshed, ticks are kept');
    // 章節獎勵：28 筆都要有地點和拿法；打勾、整章完成、用過篩選之後，每一章都還打得開
    {
      const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(base+'board.html?embed=1');await page.locator('#hero-kpi .kpi-c').first().waitFor();
      const ALL=[5,4,5,8,4,2],act=n=>page.locator(`[data-act="${n}"]`),sum=page.locator('.reward-sum');
      const rows=()=>page.evaluate(()=>[...document.querySelectorAll('#rewards .acc')].map(a=>a.querySelectorAll('.poe-reward-card').length));
      const tick=async(id,on)=>{const r=page.locator('[data-reward]').and(page.locator(`[data-reward=${JSON.stringify(id)}]`)),is=async()=>/\bdone\b/.test(await r.getAttribute('class'));if(await is()!==on){await r.click();for(let i=0;i<40&&await is()!==on;i++)await page.waitForTimeout(25);assert.equal(await is(),on,id)}};
      for(let n=1;n<=6;n++)if(await act(n).getAttribute('aria-expanded')!=='true')await act(n).click();
      assert.deepEqual(await rows(),ALL);
      const list=await page.evaluate(()=>[...document.querySelectorAll('.poe-reward-card')].map(c=>({id:c.querySelector('[data-reward]').dataset.reward,t:['.name','.reward-place','.reward-how'].map(q=>(c.querySelector(q)||{textContent:''}).textContent.trim())})));
      for(const x of list){assert.ok(x.t.every(Boolean),'缺名稱、地點或拿法 '+x.id);assert.ok(!/待確認|天賦點數/.test(x.t.join()),x.t.join('｜'))}
      for(const x of list)await tick(x.id,true);
      assert.deepEqual(await rows(),ALL,'打勾後章節不可以自己收起來');
      assert.match(await sum.textContent(),/天賦點 ＋24・精魂 ＋100・生命 ＋20・生命 ＋5%/);
      await act(1).click();assert.equal((await rows())[0],0);await act(1).click();assert.equal((await rows())[0],5,'完成的章節要能再打開');
      await tick(list.find(x=>/^quest:13:/.test(x.id)).id,false);
      const chip=page.locator('[data-miss]');assert.equal(await chip.textContent(),'＋10% 火抗');
      await chip.click();assert.deepEqual(await rows(),[0,0,1,0,0,0]);assert.match(await chip.getAttribute('class'),/\bon\b/);
      await chip.click();assert.deepEqual(await rows(),ALL,'再按一次要恢復');
      await chip.click();await page.locator('[data-rfilter="all"]').click();assert.deepEqual(await rows(),ALL,'按全部要清掉篩選');
      const opts=await page.evaluate(()=>[...document.querySelectorAll('.poe-reward-option')].map(o=>o.innerText.trim().split('\n').filter(Boolean)));
      assert.ok(opts.length>=15&&opts.every(o=>o.length<2||o[0]!==o[1]),'選項名稱和說明重複');
      await page.close();console.log('28 rewards: places, how-to, ticking, finished chapters, filters and totals passed');
    }
    // 冰霜頁剛打開、下面的內容還沒載入時就按「天賦」，停的位置要對
    {
      const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>errors.push(String(e)));
      await page.route('**/extras.json*',async r=>{await new Promise(d=>setTimeout(d,900));await r.continue()});
      await page.goto(base+'?build=ice-shot');const f=page.frameLocator('#shell-frame-ice-shot');await f.locator('#hero-next-go').waitFor();
      const top=()=>f.locator('body').evaluate(()=>Math.round([...document.querySelectorAll('.cat-h')].find(h=>h.innerText.trim()==='天賦').getBoundingClientRect().top));
      await page.locator('#shell-cat-passives').click();await page.waitForTimeout(300);assert.ok(Math.abs(await top()-26)<30,'剛按下 '+await top());
      await page.waitForTimeout(2200);assert.ok(Math.abs(await top()-26)<30,'載入後 '+await top());
      assert.equal(await page.locator('#shell-cat-passives').getAttribute('aria-current'),'true');
      await page.close();console.log('category jump survives late content');
    }
    // 天賦星盤：冰霜、剔骨、冰炎每個階段都要亮、點數和路線檔一致；點節點、搜尋、全螢幕、兩個階段選單都要能用
    {
      const routes=(await (await fetch(base+'data/routes.json')).json()).builds;
      const lit=c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=16)if(d[i]>170&&d[i+1]>130)n++;return n};
      for(const [id,first,near,far] of [['ice-shot',1,['騰雲踏霧','移動速度'],['野性之心','狂怒球']],['eviscerate',0,['騰雲踏霧','移動速度'],['野性之心','狂怒球']],['frostflame',0,['如履薄冰','冰凍累積'],['野性之心','狂怒球']]]){
        const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});page.on('pageerror',e=>errors.push(String(e)));
        await page.goto(base+'?build='+id);const f=page.frameLocator('#shell-frame-'+id),host=f.locator('#stage-star'),canvas=host.locator('canvas');
        await f.locator('#hero-next-go').waitFor();await page.locator('#shell-cat-passives').click();
        await host.locator('.star-load').waitFor({state:'detached'});
        const pick=host.locator('[data-pick]'),n=await pick.locator('option').count();assert.equal(n+first,routes[id].length);
        for(let i=0;i<n;i++){
          const r=routes[id][i+first];await pick.selectOption({index:i});await page.waitForTimeout(120);
          const got=await host.evaluate(h=>({nodes:h.starMap.allocated.size,sum:h.querySelector('.star-sum b').textContent,big:h.querySelectorAll('.star-list li').length,diff:h.querySelectorAll('.star-row').length}));
          assert.equal(got.nodes,(r.from||[1]).length+r.g.length+r.a.length+r.b.length+r.ascNodes.length,id+' 階段 '+(i+1)+' 亮的節點數不對');
          assert.equal(+got.sum,r.g.length+r.a.length);assert.ok(got.big>=4&&got.diff>=1);assert.ok(await canvas.evaluate(lit)>250,id+' 階段 '+(i+1)+' 星盤是空的');
        }
        const spot=async name=>{const at=await host.evaluate((h,name)=>{const v=h.starMap,q=v.tree.nodes.find(x=>x.n===name&&v.allocated.has(x.i)),r=v.worldToScreen(q.x,q.y);return {x:r.x,y:r.y}},name);await canvas.click({position:at})};
        await spot(near[0]);assert.match(await host.locator('.star-node').textContent(),new RegExp(near[0]+'.*已點.*'+near[1],'s'));
        await host.locator('.star-q').fill(far[0]);await host.locator('.star-hits button').first().click();assert.match(await host.locator('.star-node').textContent(),new RegExp(far[0]+'.*這一檔沒點.*'+far[1],'s'));
        await host.locator('[data-zoom="full"]').click();
        const full=await host.evaluate(h=>{const b=h.querySelector('.star-box').getBoundingClientRect(),d=h.querySelector('.star-node').getBoundingClientRect();return {fill:b.top<=0&&b.left<=0&&Math.abs(b.bottom-innerHeight)<2,detail:d.height>40&&d.bottom<=innerHeight+1}});assert.deepEqual(full,{fill:true,detail:true},'全螢幕要鋪滿，說明要看得到');
        await host.locator('[data-zoom="full"]').click();
        await host.locator('[data-mode="asc"]').click();assert.match(await host.locator('.star-sum').textContent(),/夏烏拉侍僧：已點 8 點/);assert.ok(await canvas.evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=16)if(d[i+2]>150)n++;return n})>250,'昇華盤是空的');
        await host.locator('[data-mode="tree"]').click();
        const low=f.locator('#stage-passive [data-pick]');await low.scrollIntoViewIfNeeded();const y=()=>low.evaluate(e=>e.getBoundingClientRect().top),y0=await y();
        await low.selectOption({index:1});await page.waitForTimeout(250);assert.ok(Math.abs(await y()-y0)<4,'換階段後畫面跳走 '+y0+'→'+await y());assert.equal(await pick.evaluate(e=>e.selectedIndex),1,'星盤要跟著換');
        await page.close();
      }
      // 毒爆用同一個元件；全螢幕時點節點也要看得到說明
      const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(base+'board.html?embed=1');await page.locator('#tree-canvas').scrollIntoViewIfNeeded();await page.waitForTimeout(1500);
      assert.ok(await page.locator('#tree-canvas').evaluate(lit)>250);assert.equal(await page.evaluate(()=>typeof StarMap),'function');
      await page.locator('[data-zoom="full"]').click();await page.waitForTimeout(400);assert.equal(await page.locator('[data-zoom="full"]').textContent(),'離開全螢幕');
      const seen=await page.evaluate(()=>{const s=document.querySelector('.tree-stage').getBoundingClientRect(),d=document.querySelector('.tree-inspect').getBoundingClientRect();return [s.top<=0,Math.abs(d.bottom-innerHeight)<2,d.top>=s.bottom-1]});assert.deepEqual(seen,[true,true,true]);
      await page.locator('[data-zoom="full"]').click();await page.close();
      console.log('star maps: every stage lit on all three builds, tap, search, full screen, plate and both pickers passed');
    }
    // 版面：字不能跑出框、不能被按鈕蓋住、不用左右滑；四塊大標固定一行。每頁每個階段、摺疊全開都檢查
    for(const width of [360,430,820,1280]){
      for(const [name,url] of [['毒爆','board.html'],['冰霜','ice-shot/index.html'],['剔骨','builds/eviscerate/index.html'],['冰炎','builds/frostflame/index.html']]){
        const page=await browser.newPage({viewport:{width,height:860}});page.on('pageerror',e=>errors.push(String(e)));
        await page.goto(base+url+'?embed=1');await page.locator('.cat-h').first().waitFor();await page.waitForTimeout(700);
        await page.evaluate(()=>{window.guideLoadRest&&guideLoadRest();for(let i=1;i<7;i++){const h=document.querySelector(`[data-act="${i}"]`);if(h&&h.getAttribute('aria-expanded')!=='true')h.click()}});await page.waitForTimeout(500);
        await page.addScriptTag({path:require('path').join(__dirname,'layout-audit.js')});
        const tabs=page.locator('.stab'),n=await tabs.count()||1;
        for(let i=0;i<n;i++){
          if(await tabs.count())await tabs.nth(i).click();
          const bad=await page.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);const wrap=[...document.querySelectorAll('.cat-h span')].filter(s=>s.scrollHeight>60||getComputedStyle(s).whiteSpace!=='nowrap').map(s=>'大標換行 '+s.textContent);return wrap.concat(layoutAudit(),document.documentElement.scrollWidth>innerWidth?['整頁可以左右滑']:[])});
          assert.deepEqual(bad,[],`${name} ${width}px 階段 ${i+1}`);
        }
        await page.close();
      }
    }
    console.log('layout audit: no clipped, covered or overflowing text at 360, 430, 820 and 1280');
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(base);
    const poison=p.frameLocator('#shell-frame-poison-bow');
    await poison.locator('.poe-res-panel').waitFor();
    const desktop=await poison.locator('body').evaluate(el=>({next:el.querySelector('.poe-next-steps').getBoundingClientRect().y,res:el.querySelector('.poe-res-panel').getBoundingClientRect().y}));
    assert.ok(desktop.next<desktop.res);console.log('desktop preserved',desktop);
    await p.getByRole('tab',{name:/冰霜射擊/}).click();
    let ice=p.frameLocator('#shell-frame-ice-shot');
    await ice.locator('#hero-next-text').waitFor();await ice.locator('#ll-remain').waitFor();
    assert.match(await ice.locator('#hero-meta').textContent(),/固定攻略・可以貼角色來比/);
    assert.equal(await ice.locator('#ll-remain').textContent(),'31.25%');
    await ice.locator('#ll-warm').uncheck();
    assert.equal(await ice.locator('#ll-remain').textContent(),'39.5%');assert.equal(await ice.locator('#ll-status').getAttribute('data-ok'),'false');
    await ice.locator('#ll-quality').fill('11');assert.equal(await ice.locator('#ll-status').getAttribute('data-ok'),'true');
    await ice.locator('#ll-quality').fill('12');assert.equal(await ice.locator('#ll-status').getAttribute('data-ok'),'false');
    await ice.locator('#ll-quality').fill('');assert.equal(await ice.locator('#ll-remain').textContent(),'—');assert.equal(await ice.locator('#ll-status').getAttribute('data-ok'),'invalid');
    await ice.locator('#sc-dex').fill('56');assert.match(await ice.locator('#sc-result').textContent(),/敏捷差 1 點/);
    await ice.locator('#sc-str').fill('-1');assert.match(await ice.locator('#sc-result').textContent(),/請輸入 0～999/);assert.match(await ice.locator('#sc-result').textContent(),/敏捷差 1 點/);
    const before=await ice.locator('#hero-next-text').textContent();
    await ice.locator('#tab-stage-2').click();assert.notEqual(await ice.locator('#hero-next-text').textContent(),before);assert.equal(await ice.locator('#hero-next-go').textContent(),'前往階段二');
    const check=ice.locator('#stage-view [data-ck]').first();
    await check.click();assert.equal(await check.getAttribute('aria-checked'),'true');
    const progress=await ice.locator('#total-count').textContent();assert.match(progress,/1／50/);
    await p.getByRole('tab',{name:/毒爆箭矢/}).click();assert.ok(await poison.locator('.poe-demo-badge').isVisible());
    await p.getByRole('tab',{name:/冰霜射擊/}).click();assert.equal(await ice.locator('#total-count').textContent(),progress);
    await p.reload();ice=p.frameLocator('#shell-frame-ice-shot');
    await ice.locator('#stage-view [data-ck]').first().waitFor();assert.equal(await ice.locator('#total-count').textContent(),progress);assert.equal(await ice.locator('#stage-view [data-ck]').first().getAttribute('aria-checked'),'true');
    await ice.locator('#hero-source a').click();await ice.locator('#prices').getByText('歷史快照・非即時',{exact:true}).waitFor();
    assert.equal(errors.length,0,errors.join('\n'));console.log('Calculator, partial field validation, provenance link, prices, stage and checklist isolation/reload passed; no page errors.');
  }finally {if(browser)await browser.close();if(server)server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
