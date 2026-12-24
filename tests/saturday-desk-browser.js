'use strict';
const {openBlock}=require('./helpers/client-shell');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath()});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const shot=async label=>{if(process.env.CARD_SHOTS)await page.screenshot({path:process.env.CARD_SHOTS+'/'+page.viewportSize().width+'-'+label+'.jpg'})};
 const root=page.locator('#saturdayDesk'),open=page.locator('#saturdayDeskLink button');
 try{
  await page.goto(testPageURL());
  await startNewDynasty(page,{staffRecruiting:true});
  await page.evaluate(()=>window.__DL_TEST__.setAutosave(false));
  await openBlock(page,'#saturdayDeskLink button');
  await open.tap({timeout:18000});await root.waitFor();await shot('picks');
  const picks=await root.locator('.air-pick').allInnerTexts();
  assert.equal(picks.length,3);assert.match(await root.innerText(),/Preseason title pick/i);
  await root.locator('[data-air-tab="programs"]').tap();
  const select=root.locator('[data-desk-school]');
  assert.equal(await select.locator('option').count(),120);
  await select.selectOption({index:8});
  assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await shot('programs');
  await root.locator('[data-air-skip]').tap();
  assert.equal(await root.isVisible(),false);
  await page.evaluate(()=>{
   for(let i=0;i<8;i++){
    const button=document.querySelector('#weeklyDecisions [data-decision]');if(!button)break;
    button.click();
   }
   document.querySelector('#simWeek').click();
  });
  await page.waitForFunction(()=>window.__DL_TEST__.preseasonDebug().week===1,null,{timeout:120000});
  await open.tap();await root.locator('[data-desk-game]').first().waitFor();await shot('final');
  assert.equal(await root.locator('[data-desk-replay] option').count(),1);
  await root.locator('details summary').tap();
  const verdicts=await root.locator('.air-pick').allInnerTexts();
  for(const [i,p] of verdicts.entries()){
   assert.match(p,/Called it|Missed/i);
   assert.ok(p.includes(picks[i].split('Desk pick · ').at(-1).split(' · ')[0]));
  }
  await page.setViewportSize({width:1280,height:800});
  await shot('final');
  const winner=await root.locator('.air-result strong').first().innerText();
  await root.locator('[data-desk-game]').first().click();
  await page.waitForSelector('#gameDialog[open]');
  assert.ok((await page.locator('#gameDialogName').textContent()).includes(winner));
  assert.deepEqual(errors,[]);console.log('PASS Saturday Desk predictions, programs, skip, weekly result, graded picks and linked box');
 }catch(error){await shot('desk-error');console.error(errors);throw error}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
