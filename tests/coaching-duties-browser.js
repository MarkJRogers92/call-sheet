'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {playCardBattle}=require('./helpers/play-card-battle');

async function run(page){
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))});
 page.setDefaultTimeout(45000);
 const shot=async label=>{
  if(!process.env.CARD_SHOTS)return;
  fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
  await page.screenshot({path:path.join(process.env.CARD_SHOTS,label+'.png')});
 };
 const panel=page.locator('#cardDeskLink [data-coaching-controls]');
 const style=label=>panel.locator('[data-coaching-style="'+label+'"]');
 const duty=name=>panel.locator('[data-coaching-duty="'+name+'"]');
 const screen=()=>page.evaluate(()=>{
  const d=window.__DL_TEST__.preseasonDebug();
  return {week:d.week,rng:d.rng,pending:window.DynastyCardGameDay.quickWeekSummary().pendingDecisions};
 });
 const debug=()=>page.evaluate(()=>window.__DL_TEST__.weeklyCoachingDebug());
 const open=async()=>{if(!await panel.evaluate(el=>el.open))await panel.locator('summary').click()};
 const fit=async()=>{
  const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#cardDeskLink,#cardDeskLink .coach-settings,#cardDeskLink .week-player,#cardDeskLink .coach-scout')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>n.id||n.className));
  assert.deepEqual(overflow,[]);
 };
 try{
  await page.goto(testPageURL());await startNewDynasty(page,{cardGame:true,staffRecruiting:true});
  await panel.waitFor();const before=await screen();assert(before.pending>0);
  assert.equal((await panel.locator('summary b').innerText()),'Head Coach');
  assert.equal((await debug()).prep,null);
  for(const [width,height] of [[390,844],[320,700],[1280,900]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
   const button=await page.locator('#hubAdvance').boundingBox();
   assert(button&&button.y>=0&&button.y+button.height<height,'first action reachable at '+width);
   await fit();await shot(width+'-weekly');
  }
  const player=page.locator('[data-week-player]');
  const current=await page.evaluate(()=>window.__DL_TEST__.oneMorePlayerStory());
  assert.equal(await player.getAttribute('data-week-player'),String(current.playerId));
  await player.click();await page.waitForSelector('#playerDialog[open]');
  await page.keyboard.press('Escape');await page.waitForSelector('#playerDialog[open]',{state:'detached'});
  await page.setViewportSize({width:390,height:844});
  await open();await style('total').click();
  for(const id of ['routine','requests','prep','recruiting'])assert.equal(await duty(id).isChecked(),false);
  await style('play').click();
  for(const id of ['routine','requests','prep','recruiting'])assert.equal(await duty(id).isChecked(),true);
  await duty('requests').uncheck();assert.equal(await panel.locator('summary b').innerText(),'Custom');
  assert.deepEqual(await screen(),before,'editing duties spends no game actions');
  assert.equal((await debug()).prep,null);
  await fit();await panel.evaluate(el=>el.scrollIntoView({block:'start'}));await shot('390-custom');
  await page.setViewportSize({width:320,height:700});await fit();
  await panel.evaluate(el=>el.scrollIntoView({block:'start'}));await shot('320-custom');
  await page.waitForFunction(()=>document.querySelector('#dynastySessionSaveStatus')?.textContent.includes('Checkpoint saved.'),null,{timeout:60000});
  await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');
  await panel.waitFor();await open();
  assert.equal(await panel.locator('summary b').innerText(),'Custom');
  assert.equal(await duty('requests').isChecked(),false);
  assert.equal(await duty('prep').isChecked(),true);
  assert.equal((await screen()).pending,before.pending);
  console.log('PASS coaching styles, story profile, phone layout and automatic save/reload');
  await page.setViewportSize({width:390,height:844});await style('play').click();await panel.locator('[data-coaching-done]').click();
  assert.equal(await panel.evaluate(el=>el.open),false);
  await page.waitForSelector('[data-review-week]');await page.click('[data-review-week]');
  await page.waitForSelector('#decisionRoom[open]');await page.keyboard.press('Escape');
  await page.waitForSelector('#decisionRoom[open]',{state:'detached'});
  assert.equal((await screen()).pending,before.pending);
  await page.evaluate(()=>window.scrollTo(0,0));await shot('390-play-caller');
  assert.match(await page.locator('#hubAdvance').innerText(),/Delegate .*play/i);
  const recommendation=(await debug()).report.recommendedFocuses;
  await page.click('#hubAdvance');await page.waitForSelector('#cardGameDay iframe');
  assert.equal((await screen()).pending,0);
  assert.equal((await screen()).week,before.week);
  const prep=(await debug()).prep;assert(prep?.delegated);assert.deepEqual(prep.focuses,recommendation);
  assert.equal(await page.locator('#cardGameDay').count(),1);
  await playCardBattle(page);
  assert.equal((await screen()).week,before.week);
  await page.click('#hubAdvance');await page.waitForFunction(w=>window.__DL_TEST__.preseasonDebug().week>w,before.week,{timeout:90000});
  assert.equal((await screen()).week,before.week+1);
  assert.equal(await panel.locator('summary b').innerText(),'Play Caller');
  await page.evaluate(()=>window.scrollTo(0,0));await shot('390-week-two');
  console.log('PASS review without spending a choice, one-tap staff decisions and prep, actual game, pack and next week');
  await open();await style('head').click();await panel.locator('[data-coaching-done]').click();
  const nextWeek=await screen();
  await page.click('[data-quick-delegate-prep]');
  assert.equal((await debug()).prep.delegated,true);
  assert.match(await page.locator('.coach-scout').innerText(),/Prep set/);
  assert.equal(await page.locator('[data-quick-delegate-prep]').count(),0);
  assert.deepEqual(await screen(),nextWeek,'the standalone prep action must leave decisions and game time intact');
  await open();await style('play').click();await panel.locator('[data-coaching-done]').click();
  console.log('PASS standalone prep refreshes the report and removes the stale action');
  const manual=await page.evaluate(()=>window.__DL_TEST__.weeklyCoachingSet(['coverage']));
  assert.equal(manual,true);
  const chosen=(await debug()).prep;
  assert.equal(chosen.delegated,false);assert.deepEqual(chosen.focuses,['coverage']);
  await page.click('#hubAdvance');await page.waitForSelector('#cardGameDay iframe');
  assert.deepEqual((await debug()).prep,chosen,'a handoff cannot replace manual prep');
  assert.deepEqual(errors,[]);
  console.log('PASS staff handoff preserved a manual plan');
 }catch(e){
  await shot('week-failed').catch(()=>{});
  console.log('Console',errors.slice(0,5),'Desk',(await page.locator('#cardDeskLink').innerText({timeout:1500}).catch(()=>'')).slice(0,550));
  throw e;
 }
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{await run(await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}))}finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
