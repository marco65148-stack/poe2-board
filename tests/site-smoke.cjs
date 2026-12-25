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
      const y0=await body.evaluate(()=>scrollY),c0=await f.locator('#total-count').textContent();
      await row.click();await page.waitForTimeout(300);
      const after=await body.evaluate(()=>({y:scrollY,same:window.__pic===document.querySelector('.hero-pic img'),heroes:document.querySelectorAll('.hero').length,plaques:document.querySelectorAll('.cat-h').length}));
      assert.ok(Math.abs(after.y-y0)<3,'勾選後畫面跳動 '+y0+'→'+after.y);assert.deepEqual([after.same,after.heroes,after.plaques],[true,1,4]);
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
