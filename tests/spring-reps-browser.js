'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openView}=require('./helpers/client-shell');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
async function play(browser){
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(45000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const shot=async label=>{
  if(!process.env.CARD_SHOTS)return;
  fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
  await page.screenshot({path:path.join(process.env.CARD_SHOTS,'spring-'+label+'.png')});
 };
 const waitSaved=()=>page.waitForFunction(()=>document.querySelector('#dynastySessionSaveStatus')?.textContent.includes('Checkpoint saved.'),null,{timeout:60000});
 try{
  await page.goto(testPageURL());await startNewDynasty(page);
  await page.evaluate(()=>window.__DL_TEST__.springBattleFixture());
  const trigger=page.locator('[data-stop-spring="QB1"]'),dlg=page.locator('#springRepsDialog');
  await trigger.scrollIntoViewIfNeeded();await shot('inbox');await trigger.click();
  assert.equal(await dlg.locator('[data-spring-choice]').count(),3);
  await shot('choice');
  const names=await dlg.locator('.spring-reps-totals strong').allTextContents();
  await dlg.locator('[data-spring-choice]').first().click();
  assert.match(await dlg.locator('h3').textContent(),/Rep 2/);
  // The dialog's close event refreshes the offseason card and removes the dialog.
  const closeBattle=async()=>{
   await dlg.locator('[data-spring-close]').click();
   await dlg.waitFor({state:'detached'});
  };
  await closeBattle();
  assert.match(await trigger.textContent(),/Resume .*\(1\/3\)/);
  await waitSaved();
  await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');
  await trigger.waitFor();await trigger.click();
  assert.match(await dlg.locator('h3').textContent(),/Rep 2/);
  assert.deepEqual(await dlg.locator('.spring-reps-totals strong').allTextContents(),names);
  await dlg.locator('[data-spring-choice]').nth(1).click();
  await page.setViewportSize({width:320,height:690});
  await shot('rep3');
  assert.equal(await dlg.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
  await dlg.locator('[data-spring-choice]').last().click();
  assert.equal(await dlg.locator('[data-spring-starter]').count(),2);
  await dlg.locator('summary').click();await shot('result');
  assert.equal(await dlg.locator('.spring-reps-result').count(),6);
  const chosen=await dlg.locator('[data-spring-starter]').last().getAttribute('data-spring-starter');
  await dlg.locator('[data-spring-starter]').last().click();
  assert.match(await dlg.locator('h3').innerText(),/Starter selected/);
  assert.equal(await page.evaluate(()=>window.__DL_TEST__.selected().roleDepth.QB1[0]),chosen);
  await closeBattle();
  assert.match(await trigger.textContent(),/Review/);
  await waitSaved();
  await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');await trigger.waitFor();
  assert.equal(await page.evaluate(()=>window.__DL_TEST__.selected().roleDepth.QB1[0]),chosen);
  await page.evaluate(()=>document.querySelector('.tabs button[data-tab="recruiting"]').click());
  await openView(page,'recruiting','needs');
  const report=page.locator('[data-succession-role="QB1"] .succession-audition');
  assert.match(await report.innerText(),/Same 3 spring reps/i);
  assert((await report.innerText()).includes(names[1]));
  assert.deepEqual(errors,[]);console.log('Resumed the same spring competition, chose a starter and verified the saved depth chart and report.');
 }catch(e){await shot('failure').catch(()=>{});console.error(errors.slice(0,3));throw e}
 finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{await play(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
