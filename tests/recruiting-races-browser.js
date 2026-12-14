'use strict';
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {clickShellUtility}=require('./helpers/client-shell');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:chromiumPath()});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shot=async label=>{if(process.env.CARD_SHOTS)await page.screenshot({path:process.env.CARD_SHOTS+'/390-'+label+'.jpg'})};
  const desk=async id=>{
    await page.evaluate(()=>document.querySelector('.tabs [data-tab="recruiting"]').click());
    const row=id?page.locator('[data-rwid="'+id+'"]').first():page.locator('.recruit-workspace-card').first();
    await row.waitFor({state:'visible',timeout:45000});
    const key=await row.getAttribute('data-rwid');await row.tap();return key;
  };
  const terms=page.locator('.recruit-workspace-dossier [data-ra-terms]').first();
  const panel=page.locator('#recruitDialog .recruit-nil-offer');
  const state=()=>page.evaluate(()=>{
    const t=window.__DL_TEST__.selected();
    return [t.nilReserved||0,t.nilSpent||0,t.recruitingPolicy,t.nilAllocation];
  });
  try{
    await page.goto(testPageURL());await startNewDynasty(page);
    await page.evaluate(()=>window.__DL_TEST__.setAutosave(false));
    const id=await desk();
    await page.locator('[data-ra-policy]:visible').first().selectOption('regional');
    await page.locator('[data-ra-nil]:visible').first().selectOption('recruits');
    await terms.tap();
    const offer=n=>panel.locator('[data-amount="'+n+'"]');
    await offer(1).tap();await offer(2).tap();
    await panel.locator('[data-bid-role]').selectOption({label:'Early Role'});
    assert.match(await panel.locator('[data-bid-rules]').innerText(),/Eight appearances/);
    assert.deepEqual(await state(),[2,0,'regional','recruits']);
    assert.match(await panel.innerText(),/2 reserved/);await panel.scrollIntoViewIfNeeded();
    await shot('nil-terms');
    assert.ok(await panel.evaluate(x=>x.scrollWidth<=x.clientWidth+1));
    await page.evaluate(()=>document.querySelector('#recruitDialog').close());
    await clickShellUtility(page,'#saveBrowser');
    await page.waitForFunction(()=>/^Saved/.test(document.querySelector('#saveStatus').textContent),null,{timeout:90000});
    await page.reload();await page.click('#titleContinue',{timeout:60000});await page.waitForSelector('#app:not([hidden])',{timeout:90000});
    assert.deepEqual(await state(),[2,0,'regional','recruits']);
    await desk(id);await terms.tap();assert.equal(await offer(2).getAttribute('aria-pressed'),'true');
    assert.equal(await panel.locator('[data-bid-role]').inputValue(),'Early Role');
    await panel.locator('[data-recruit-nil-release]').tap();
    assert.equal((await state())[0],0);assert.equal(await panel.locator('[data-recruit-nil-release]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS phone staff policy, negotiated hold, change, saved resume and full refund');
  }catch(error){await shot('nil-error');console.error(errors);throw error}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
