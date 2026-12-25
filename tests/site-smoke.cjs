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
    for(const height of [640,780,844]){
      const page=await browser.newPage({viewport:{width:360,height}});page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(base);
      const f=page.frameLocator('#shell-frame-poison-bow');
      await f.locator('.poe-res-panel').waitFor();
      const result=await f.locator('body').evaluate(el=>{
        const rec=s=>{const a=el.querySelector(s),r=a.getBoundingClientRect();return{x:r.x,y:r.y,bottom:r.bottom,right:r.right,height:r.height,width:r.width}};
        return{res:rec('.poe-res-panel'),action:rec('.poe-step:first-child'),button:rec('.poe-step:first-child button'),nav:{y:innerHeight,height:rec('.bottom-nav').height},rows:[...el.querySelectorAll('.poe-res-row')].map(a=>a.innerText.trim()),scrollWidth:document.documentElement.scrollWidth}
      });
      assert.equal(result.nav.height,0,'內嵌時應隱藏頁內導覽');
      assert.equal(await page.locator('.shell-cat').count(),5);
      assert.equal(result.rows.length,4);
      assert.ok(result.res.bottom<result.nav.y);
      assert.ok(result.action.bottom<=result.nav.y);
      assert.ok(result.button.bottom<=result.nav.y);
      assert.ok(result.button.height>=44);
      assert.equal(result.scrollWidth,360);
      console.log('mobile 360x'+height,JSON.stringify(result));
      await page.close();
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
