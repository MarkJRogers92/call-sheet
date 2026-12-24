const {openView}=require('./helpers/client-shell');
const assert=require('node:assert/strict');
const path=require('path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {startLiveGame}=require('./helpers/start-live-game');
const TAB_GROUP={dashboard:'home',program:'program',history:'world',roster:'program',depth:'program',development:'program',recruiting:'recruiting',gamelab:'season',season:'season',stats:'season',newsletter:'home',staff:'program',offseason:'program',records:'world'};
const goTab=async(page,id)=>page.evaluate(({id,group})=>{const g=document.querySelector(`.tab-groups button[data-group="${group}"]`);if(g&&!g.classList.contains("active"))g.click();document.querySelector(`.tabs button[data-tab="${id}"]`)?.click()},{id,group:TAB_GROUP[id]});
const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const startNewDynasty=page=>sharedStartNewDynasty(page);
async function openGamePlayByPlay(page,id,label){const link=page.locator(`[data-game="${id}"]:visible`).first();assert.ok(await link.count()>0,`${label} should remain reachable from game history/schedule`);await link.click();await page.waitForSelector('#gameDialog[open]',{timeout:10000});await page.locator('#gameTabs button').filter({hasText:/^Play-by-Play$/}).click();assert.ok(await page.locator('#gameDialogBody .playline').count()>10,`${label} should retain durable v2 play-by-play`);await page.evaluate(()=>document.querySelector('#gameDialog')?.close())}
async function waitButtonText(page,selector,pattern){await page.waitForFunction(([sel,src,flags])=>{const el=document.querySelector(sel);return !!el&&new RegExp(src,flags).test(el.textContent||'')},[selector,pattern.source,pattern.flags],{timeout:60000})}
(async()=>{
  const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(e.stack||String(e)));
  try{
    await page.goto('file://'+path.join(__dirname,'..','index.html'));await startNewDynasty(page);const year1=Number((await page.locator('#weekLine').textContent()).match(/\d{4}/)?.[0]);assert.ok(year1>2000);
    const soak=await page.evaluate(()=>window.__DL_TEST__.v2InteractiveSeasonSoakProbe());assert.equal(soak.ok,true,`Year 1 Interactive Game Day soak failed: ${JSON.stringify(soak)}`);assert.equal(soak.phase,'confReady');assert.equal(soak.ids.length,12);const firstYear1Id=soak.ids[0],lastYear1Id=soak.ids.at(-1);

    await goTab(page,'season');await page.click('#simConf');await page.waitForFunction(()=>window.DynastyGameEngineV2LabBridge.cutoverDebug().phase==='bowlReady',{timeout:60000});await page.click('#simBowls');await page.waitForFunction(()=>window.DynastyGameEngineV2LabBridge.cutoverDebug().phase==='playoffReady',{timeout:60000});await page.click('#simPlayoff');await page.waitForFunction(()=>window.DynastyGameEngineV2LabBridge.cutoverDebug().phase==='complete',{timeout:120000});

    await goTab(page,'offseason');await page.click('#runOffseason');await waitButtonText(page,'#runOffseason',/Process Departures/);await goTab(page,'program');const stay=page.locator('[data-stay-post]'),offers=page.locator('[data-post]');if(await stay.count()){await stay.first().click();await page.waitForTimeout(50)}else if(await offers.count()){await offers.first().click();await page.waitForTimeout(50)}
    await goTab(page,'offseason');await page.click('#runOffseason');await waitButtonText(page,'#runOffseason',/Enroll Signing Class/);await page.click('#runOffseason');await waitButtonText(page,'#runOffseason',/Resolve Transfer Portal/);await page.click('#runOffseason');await page.waitForFunction(()=>!document.querySelector('#runSpringCamp')?.disabled,{timeout:60000});
    await goTab(page,'development');await page.click('#runSpringCamp');await page.waitForFunction(()=>!document.querySelector('#runFallCamp')?.disabled,{timeout:60000});assert.ok(await page.locator('#developmentResults tbody tr').count()>0);await page.click('#runFallCamp');await goTab(page,'offseason');await waitButtonText(page,'#runOffseason',/Open New Season/);await page.click('#runOffseason');await page.waitForFunction(y=>{const text=document.querySelector('#weekLine')?.textContent||'';return text.includes(String(y))&&/Week 1$|Week 0|Opening week|Preseason/.test(text)},year1+1,{timeout:120000});
    const year2=Number((await page.locator('#weekLine').textContent()).match(/\d{4}/)?.[0]);assert.equal(year2,year1+1);

    await goTab(page,'history');await openView(page,'history','archive');if(await page.locator('#gameHistoryYear').count()){await page.selectOption('#gameHistoryYear',String(year1));await page.waitForTimeout(50)}await openGamePlayByPlay(page,firstYear1Id,'Year 1 opening Interactive Game Day');await openGamePlayByPlay(page,lastYear1Id,'Year 1 closing Interactive Game Day');

    await goTab(page,'gamelab');const prep=await page.evaluate(()=>window.__DL_TEST__.v2PrepareDetailedGame());assert.equal(prep.career,false,`Year 2 Game Day blocked by career choice: ${JSON.stringify(prep)}`);assert.equal(prep.ready,true,`Year 2 Game Day blockers not resolved: ${JSON.stringify(prep)}`);await page.waitForSelector('[data-v2-gameday-start]',{timeout:60000});
    const before=await page.evaluate(()=>window.__DL_TEST__.v2GameDayCommitDebug().archiveLength);await startLiveGame(page);await page.click('[data-v2-gameday-delegate]');/* the live game records itself at the final whistle */await page.waitForFunction(n=>window.__DL_TEST__.v2GameDayCommitDebug().archiveLength===n+1,before,{timeout:60000});
    const y2=await page.evaluate(()=>window.__DL_TEST__.v2GameDayLastArchiveDebug());assert.equal(y2.engine,'v2');assert.equal(y2.gameDayVersion,2);assert.equal(y2.coachingDecisionVersion,1);assert.ok(Array.isArray(y2.coachingDecisions),'Year 2 archive should retain the coaching-decision receipt collection even if this seed produces no player-facing window');assert.ok(y2.drives>0);assert.ok(y2.playerLines>0);assert.ok(y2.playByPlayLines>10);
    await goTab(page,'season');await openGamePlayByPlay(page,y2.id,'Year 2 opening Interactive Game Day');assert.deepEqual(errors,[],`lifecycle browser regression emitted errors: ${errors.join('\n')}`);console.log(`PASS v0.10.1 Interactive Game Day lifecycle ${year1}->${year2}; Year 1 archives survived offseason and Year 2 recorded ${y2.id}`)
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
