const {testPageURL}=require('./helpers/browser-url');
const {startLiveGame}=require('./helpers/start-live-game');
const assert=require('node:assert/strict');
const path=require('path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {clickShellUtility}=require('./helpers/client-shell');
const TAB_GROUP={dashboard:'home',program:'program',history:'world',roster:'program',depth:'program',development:'program',recruiting:'recruiting',gamelab:'season',season:'season',stats:'season',newsletter:'home',staff:'program',offseason:'program',records:'world'};
const goTab=async(page,id)=>page.evaluate(({id,group})=>{const g=document.querySelector(`.tab-groups button[data-group="${group}"]`);if(g&&!g.classList.contains("active"))g.click();document.querySelector(`.tabs button[data-tab="${id}"]`)?.click()},{id,group:TAB_GROUP[id]});
const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const startNewDynasty=page=>sharedStartNewDynasty(page);
const waitStatus=(page,pattern)=>page.waitForFunction(src=>new RegExp(src).test(document.querySelector('#saveStatus')?.textContent||''),pattern,{timeout:30000});
(async()=>{
  const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  try{
    await page.goto(testPageURL());await startNewDynasty(page);
    // Coach's Desk decisions block official records (added after this test); let staff settle them first.
    const ready=await page.evaluate(()=>window.__DL_TEST__.v2PrepareDetailedGame());assert.equal(ready.ready,true,`Game Day fixture should be ready to record: ${JSON.stringify(ready)}`);
    await goTab(page,'gamelab');
    await startLiveGame(page);await page.waitForSelector('.v2-gameday-scoreboard',{timeout:10000});
    await page.click('[data-v2-gameday-delegate]');/* the live game records itself at the final whistle */
    await page.waitForFunction(()=>window.__DL_TEST__.v2GameDayLastArchiveDebug()?.gameDayVersion===2,{timeout:30000});
    const archive=await page.evaluate(()=>window.__DL_TEST__.v2GameDayLastArchiveDebug());assert.ok(archive.id);assert.ok(archive.coachingDecisions.length>0);assert.equal(archive.playByPlayHasCoachDecision,true);
    await clickShellUtility(page,'#saveBrowser');await waitStatus(page,'^Saved');
    const stored=await page.evaluate(id=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('CallSheetDB');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction(['saves','games'],'readonly');let main,games=[];const a=tx.objectStore('saves').get('main');a.onsuccess=()=>{main=a.result};const b=tx.objectStore('games').getAll();b.onsuccess=()=>{games=b.result};tx.oncomplete=async()=>{db.close();try{const rows=(await Promise.all(games.map(window.DynastyStorage.decodeArchiveChunk))).flat();resolve({coreHasGames:'gameArchive' in main.universe,ref:main.gameRef,game:rows.find(g=>g.id===id)||null})}catch(e){reject(e)}};tx.onabort=()=>{db.close();reject(tx.error)}};
    }),archive.id);
    assert.equal(stored.coreHasGames,false,'browser save should keep permanent games in the separate game store');assert.ok(stored.ref?.count>0);assert.ok(stored.game,'Interactive Game Day archive should be stored in IndexedDB game chunks');
    assert.equal(stored.game.engine,'v2');assert.equal(stored.game.gameDayVersion,2);assert.ok(stored.game.coachingDecisions?.length>0);assert.ok((stored.game.drives||[]).flatMap(d=>d.playByPlay||[]).some(line=>/coach|decision/i.test(String(line))));
    await clickShellUtility(page,'#loadBrowser');await waitStatus(page,'^Loaded');await goTab(page,'season');
    const link=page.locator(`[data-game="${archive.id}"]:visible`).first();assert.ok(await link.count()>0,'saved Interactive Game Day should remain linked after browser Load');await link.click();await page.waitForSelector('#gameDialog[open]',{timeout:10000});
    await page.locator('#gameTabs button').filter({hasText:/^Play-by-Play$/}).click();assert.match(await page.locator('#gameDialogBody').textContent(),/coach/i,'loaded Game Center should retain coaching-decision play-by-play');
    assert.deepEqual(errors,[],`Game Day IndexedDB regression emitted errors: ${errors.join('\n')}`);
    console.log('PASS v0.10.1 Interactive Game Day survives separate IndexedDB storage and browser Save/Load');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
