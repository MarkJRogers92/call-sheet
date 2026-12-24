const {testPageURL}=require('./helpers/browser-url');
const {startLiveGame}=require('./helpers/start-live-game');
const {openView}=require('./helpers/client-shell');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const TAB_GROUP={dashboard:'home',gamelab:'season'};
const goTab=async(page,id)=>page.evaluate(({id,group})=>{const g=document.querySelector(`.tab-groups button[data-group="${group}"]`);if(g&&!g.classList.contains("active"))g.click();document.querySelector(`.tabs button[data-tab="${id}"]`)?.click()},{id,group:TAB_GROUP[id]});
const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const startNewDynasty=page=>sharedStartNewDynasty(page);
(async()=>{
  const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  try{
    await page.goto(testPageURL());await startNewDynasty(page);
    const ready=await page.evaluate(()=>window.__DL_TEST__.v2PrepareDetailedGame());assert.equal(ready.career,false);assert.equal(ready.ready,true,`matchup fixture should resolve/delegate weekly blockers before Game Day: ${JSON.stringify(ready)}`);
    await goTab(page,'gamelab');await openView(page,'gamelab','matchup');
    await page.waitForSelector('#v2MatchupIntelligence',{state:'visible',timeout:15000});const pre=await page.evaluate(()=>window.__DL_TEST__.v2MatchupSummary());assert.equal(pre.matchup.visible,true);
    for(const phrase of ['Matchup','Where the game tilts','Opponent identity','Staff recommendation','Your key players','Players to know'])assert.match(pre.matchup.text,new RegExp(phrase,'i'));
    assert.match(pre.matchup.text,/% pass · \d+% run/i);assert.doesNotMatch(pre.matchup.text,/GAME DAY INTELLIGENCE|pass tendency|Current kickoff/i);assert.match(pre.matchup.text,/Active plan/i);
    const activePlan=(await page.locator('#v2MatchupIntelligence .v2-matchup-plan > div strong').first().innerText()).trim();assert.ok(activePlan,'the pregame plan label is present');console.log('MATCHUP FIXTURE',JSON.stringify({ready,activePlan}));
    await startLiveGame(page);await page.click('[data-v2-gameday-delegate]');
    // The final whistle archives every plan. Standard weeks intentionally have no review card.
    await page.waitForFunction(()=>window.__DL_TEST__.v2GameDayLastArchiveDebug()?.gameDayVersion===2);
    const {post,feedback}=await page.evaluate(()=>{
      const record=window.DynastyGameEngineV2LabBridge.releaseRecord();
      return {post:window.__DL_TEST__.v2MatchupSummary(),feedback:window.DynastyGameplanFeedback.forTeam(record,window.__DL_TEST__.selected().id)};
    });
    assert.equal(feedback.plan.label,activePlan,'the archived plan must match the actual pregame plan');
    if(activePlan==='Standard week'){
      assert.equal(feedback.plan.prep,'standard');
      assert.equal(feedback.verdict,'Baseline');
      assert.equal(post.receipt,'','standard weeks have no extra review card');
    }else{
      assert.match(post.receipt,/GAME PLAN REVIEW/i);
      assert.equal((await page.locator('#v2PlanReceipt h3').innerText()).trim(),activePlan,'the archived review must name the actual pregame plan');
      const verdict=(await page.locator('#v2PlanReceipt .pill').innerText()).trim();
      assert.ok(['Worked','Mixed','Missed'].includes(verdict),'a real preparation plan receives its recorded outcome');
      assert.equal(verdict,feedback.verdict,'the displayed verdict must match the archived feedback');
    }
    assert.doesNotMatch(post.receipt,/other factors also affect the outcome/i);
    assert.deepEqual(errors,[],`matchup intelligence browser emitted errors: ${errors.join('\n')}`);console.log('PASS v0.10.2 matchup intelligence: weekly blockers resolved before Game Day; pregame intelligence and archived postgame receipt remain intact');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
