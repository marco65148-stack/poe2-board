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
    server=spawn('python',['-m','http.server',port,'--bind','127.0.0.1'],{cwd:process.env.POE2_TEST_SITE});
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
    // 三流派一致：同一份樣式、同樣的開頭結構、同樣的分類牌；主色各自不同
    const BUILDS=[['poison-bow','poison'],['ice-shot','ice'],['eviscerate','chaos']];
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
      assert.deepEqual(seen[1].same,seen[0].same);assert.deepEqual(seen[2].same,seen[0].same);
      assert.equal(seen[0].same.sheet,1);assert.ok(seen[0].same.art);assert.equal(seen[0].same.cats,'進度,技能,裝備,天賦');assert.equal(seen[0].same.cards,3);assert.equal(seen[0].same.over,0);
      assert.equal(new Set(seen.map(x=>x.accent)).size,3);
      console.log('trio '+width,JSON.stringify(seen[0].same));
    }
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
    assert.match(await ice.locator('#hero-meta').textContent(),/固定攻略・非角色同步/);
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
