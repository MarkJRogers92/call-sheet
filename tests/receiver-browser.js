'use strict';
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {clickShellUtility}=require('./helpers/client-shell');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath()});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async label=>{if(process.env.CARD_SHOTS)await page.screenshot({path:process.env.CARD_SHOTS+'/390-'+label+'.jpg'})};
 const advance=async w=>{
  await page.evaluate(()=>{const b=document.querySelector('#simWeek');if(b.disabled)throw Error('Unresolved decision');b.click()});
  await page.waitForFunction(n=>window.__DL_TEST__.preseasonDebug().week===n,w,{timeout:90000});
 };
 const settle=async()=>{
  for(let i=0;i<5;i++){
   const choices=page.locator('#weeklyDecisions [data-decision]');
   if(!await choices.count())return;
   await choices.first().evaluate(b=>b.click());
  }
  throw Error('Weekly decisions still unresolved');
 };
 try{
  await page.goto(testPageURL());
  await startNewDynasty(page,{staffRecruiting:true});
  await page.evaluate(()=>{window.__DL_TEST__.setAutosave(false);window.DynastyCardGameDay.setIntegration('sim-with-cards',true)});
  await settle();await advance(1);
  const trial=page.locator('[data-choice="trial"]').first();
  const key=await trial.getAttribute('data-decision',{timeout:12000});
  await page.evaluate(id=>window.DynastyDecisionRoom.open(id),key);
  const room=page.locator('#decisionRoom');
  await room.waitFor();await shot('trial');
  const player=room.locator('[data-player]').nth(1),id=await player.getAttribute('data-player');
  await player.click();
  await page.locator('#playerDialog .nb-follow').click();
  await page.locator('#playerDialog .dialog-close').click();
  await page.evaluate(id=>window.DynastyDecisionRoom.open(id),key);
  await room.locator('[data-room-choice="trial"]').click();
  await settle();
  await clickShellUtility(page,'#saveBrowser');
  await page.waitForFunction(()=>/^Saved/.test(document.querySelector('#saveStatus').textContent),null,{timeout:90000});
  await page.reload();await page.click('#titleContinue',{timeout:60000});
  await page.waitForSelector('#app:not([hidden])',{timeout:90000});
  const state=()=>page.evaluate(id=>{
   const t=window.__DL_TEST__.selected(),p=t.roster.find(x=>String(x.id)===id);
   return {pinned:t.notebook?.some(x=>String(x.id)===id),trial:p.trial?.choice,slot:t.roleDepth.SLOT[0],receipt:p.lastTrial};
  },id);
  const saved=await state();assert.equal(saved.trial,'trial');assert.ok(saved.pinned);assert.equal(String(saved.slot),id);
  await advance(2);
  const result=await state();
  assert.ok(result.pinned);assert.equal(result.trial,undefined);assert.ok(result.receipt.gameId);
  assert.equal(result.receipt.status,'Promise kept');
  await page.evaluate(()=>window.DynastyNotebook.pinned());await shot('pinned');
  await page.locator('[data-nb-profile]').first().click();
  await page.locator('#playerDialog .story-file').waitFor();
  assert.match(await page.locator('#playerDialog .story-file').innerText(),/Promise kept/);
  await page.locator('#playerDialog .story-file summary').click();
  await page.locator('#playerDialog .story-file').scrollIntoViewIfNeeded();
  await shot('receipt');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.locator('#playerDialog .story-file [data-game]').first().click();
  await page.locator('#gameDialog[open] .story-file').waitFor();
  assert.match(await page.locator('#gameDialog .story-file').innerText(),/Promise kept/);
  assert.match(await page.locator('#gameDialogBody').innerText(),/Snaps/i);
  assert.deepEqual(errors,[]);
  console.log('PASS receiver, phone save and reload, delegated game, pinned receipt',result.receipt);
 }catch(error){await shot('failed');console.error(errors);throw error}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
