// Real IndexedDB and real UI, in a fresh disposable browser context.
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
// Tabs live inside groups since v0.9.26; selecting the group is part of navigating to a tab.
const TAB_GROUP={"dashboard": "home", "program": "program", "history": "world", "roster": "program", "depth": "program", "development": "program", "recruiting": "recruiting", "gamelab": "season", "season": "season", "stats": "season", "newsletter": "home", "staff": "program", "offseason": "program", "records": "world"};
const goTab=async(page,id)=>page.evaluate(({id,group})=>{const g=document.querySelector(`.tab-groups button[data-group="${group}"]`);if(g&&!g.classList.contains("active"))g.click();document.querySelector(`.tabs button[data-tab="${id}"]`)?.click()},{id,group:TAB_GROUP[id]});
// v0.9.34 added a title screen in front of the app; every browser test now has to click through
// it (New Dynasty -> Start Dynasty, which defaults to Chicago Metropolitan) before #userTeam exists.
const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const startNewDynasty=page=>sharedStartNewDynasty(page);
const {clickShellUtility,openView}=require('./helpers/client-shell');

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto('file://'+path.join(__dirname,'..','index.html'));
  await startNewDynasty(page);
  await page.waitForFunction(()=>document.querySelector('#userTeam').options.length===120);
  const tab=id=>goTab(page, id);
  const status=pattern=>page.waitForFunction(source=>new RegExp(source).test(document.querySelector('#saveStatus').textContent),pattern,{timeout:30000});
  const replaceSavedSlot=async()=>{page.once('dialog',dialog=>dialog.accept());await clickShellUtility(page,'#saveBrowser');await status('^Saved')};
  if(!await page.locator('#simSeason').isVisible())await page.click('#programDetails > summary');
  await page.click('#simSeason');await tab('season');await page.click('#simConf');await page.click('#simBowls');await page.click('#simPlayoff');
  // The ordered offseason calendar introduced before v0.9.52 requires review, departures,
  // signing and portal resolution before Spring Development becomes actionable.
  await tab('offseason');for(let i=0;i<4;i++)await page.click('#runOffseason');
  await tab('development');await page.click('#runSpringCamp');await page.click('#runFallCamp');
  await tab('offseason');await page.click('#runOffseason');
  await page.waitForFunction(()=>document.querySelector('#weekLine').textContent.includes('2028'));
  await clickShellUtility(page,'#saveBrowser');await status('^Saved');
  const record=await page.evaluate(()=>new Promise((resolve,reject)=>{
   // Open the app-created database at its current schema version. This check
   // validates stored data, not an obsolete historical version number.
   const r=indexedDB.open('CallSheetDB');r.onerror=()=>reject(r.error);r.onsuccess=()=>{
    const db=r.result,tx=db.transaction(['saves','archives','games'],'readonly');let main,first,gameChunks=[];
    const a=tx.objectStore('saves').get('main');a.onsuccess=()=>{main=a.result};
    const b=tx.objectStore('archives').get('main:0');b.onsuccess=()=>{first=b.result};
    const c=tx.objectStore('games').getAll();c.onsuccess=()=>{gameChunks=c.result};
    tx.oncomplete=async()=>{db.close();try{const decode=window.DynastyStorage.decodeArchiveChunk;resolve({coreHasArchive:'playerArchive' in main.universe,coreHasGames:'gameArchive' in main.universe,ref:main.archiveRef,gameRef:main.gameRef,first:(await decode(first))[0],games:(await Promise.all(gameChunks.map(decode))).flat()})}catch(e){reject(e)}};tx.onabort=()=>{db.close();reject(tx.error)};
   };
  }));
  assert.equal(record.coreHasArchive,false);assert.ok(record.ref.count>128);
  console.log('PASS real browser save stores archived careers separately');
  assert.equal(record.coreHasGames,false);
  // The object store is append-only and may legally retain unreferenced tail chunks. The save
  // reference is authoritative, so compare it to the in-memory archive that was actually saved
  // and trim raw getAll() output to the referenced count before testing export/load behavior.
  assert.ok(record.gameRef.count>=745);
  assert.ok(record.games.length>=record.gameRef.count);
  record.games=record.games.slice(0,record.gameRef.count);
  assert.equal(record.games.length,record.gameRef.count);
  // 720 regular-season + 10 conference championships + 15 playoff games are fixed.
  // Bowl season (v0.9.23+) adds a variable number of eligible-team games.
  const bowlGames=record.games.filter(g=>g.phase==='bowlReady'||/ Bowl$/.test(g.label||''));
  assert.equal(record.games.length,745+bowlGames.length);
  const historical=record.games.find(g=>g.home.name==='Chicago Metropolitan'||g.away.name==='Chicago Metropolitan');
  // Loading and saving before any archive access must preserve stored careers.
  await clickShellUtility(page,'#loadBrowser');await status('^Loaded');await clickShellUtility(page,'#saveBrowser');await status('^Saved');
  await tab('history');await openView(page,'history','archive');await page.fill('#archiveSearch',record.first.name);
  await page.click(`#archiveResults [data-player="${record.first.id}"]`);
  assert.equal(await page.textContent('#playerDialogName'),record.first.name);
  assert.equal(await page.textContent('#playerDialogKicker'),'PLAYER ARCHIVE');
  await page.locator('#playerDialog button').filter({hasText:'Close'}).click();
  console.log('PASS deferred archive search and historical player profile');
  // Force a fresh load before export so export must load the archive itself.
  await tab('dashboard');await clickShellUtility(page,'#loadBrowser');await status('^Loaded');
  const downloadEvent=page.waitForEvent('download');await clickShellUtility(page,'#exportSave');const download=await downloadEvent;
  await status('^Save exported');
  // v0.18: the backup is gzipped portable JSON; the content contract is unchanged.
  assert.match(download.suggestedFilename(),/\.json\.gz$/,'the backup downloads compressed');
  const exportedBytes=await readFile(await download.path());
  assert.ok(exportedBytes[0]===0x1f&&exportedBytes[1]===0x8b,'the backup is gzip');
  const exported=JSON.parse(require('node:zlib').gunzipSync(exportedBytes).toString('utf8'));
  assert.equal(exported.universe.playerArchive.length,record.ref.count);
  assert.deepEqual(exported.universe.playerArchive[0],record.first);
  assert.deepEqual(exported.universe.gameArchive,record.games);assert.equal(exported.universe.year,2028);assert.equal(exported.storageVersion,undefined);
  console.log('PASS complete portable JSON export hydrates deferred history');
  // Import the actual downloaded JSON through the app's file input.
  await page.locator('#importFile').setInputFiles(await download.path());await status('^Imported');
  await replaceSavedSlot();await clickShellUtility(page,'#loadBrowser');await status('^Loaded');
  await tab('history');await openView(page,'history','archive');await page.fill('#archiveSearch',record.first.name);
  await page.click(`#archiveResults [data-player="${record.first.id}"]`);
  assert.equal(await page.textContent('#playerDialogName'),record.first.name);
  assert.deepEqual(errors,[]);
  console.log('PASS exported save imports and re-saves with historical identity intact');
  // Imported historical promises must survive the archive store and render safely.
  const promise={id:'PR_browser',type:'EARLY_ROLE',status:'BROKEN',expectedGames:8,firstSeason:2027,resolvedSeason:2027,result:'0 appearances; 8 required.',coachName:'Coach Test'};
  exported.universe.playerArchive[0].promises=[promise];
  exported.universe.playerArchive[0].transferHistory=[{season:2027,fromSchool:'Chicago Metropolitan',toSchool:'Wisconsin Commonwealth',reason:'BROKEN_PROMISE'}];
  await page.locator('#playerDialog button').filter({hasText:'Close'}).click();
  await tab('dashboard');
  await page.locator('#importFile').setInputFiles({name:'promise-save.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});await status('^Imported');
  await replaceSavedSlot();await clickShellUtility(page,'#loadBrowser');await status('^Loaded');
  await tab('history');await openView(page,'history','archive');await page.fill('#archiveSearch',record.first.name);await page.click(`#archiveResults [data-player="${record.first.id}"]`);
  assert.match(await page.textContent('#playerDialogBody'),/Early Role · BROKEN/);
  assert.match(await page.textContent('#playerDialogBody'),/Coach Test/);
  assert.match(await page.textContent('#playerDialogBody'),/0 appearances; 8 required/);
  assert.match(await page.textContent('#playerDialogBody'),/Chicago Metropolitan → Wisconsin Commonwealth/);
  assert.match(await page.textContent('#playerDialogBody'),/Broken promise/);
  assert.deepEqual(errors,[]);
  console.log('PASS historical promise and transfer survive browser Save/Load and render in profile');
  await page.locator('#playerDialog button').filter({hasText:'Close'}).click();
  await page.locator(`#gameHistoryList [data-game="${historical.id}"]`).click();
  assert.equal((await page.textContent('#gameDialogName')).replace(/\s+/g,' ').trim(),`${historical.away.name} ${historical.score.away} — ${historical.score.home} ${historical.home.name}`);
  assert.match(await page.textContent('#gamePregame'),/0-0/);
  await page.locator('#gameTabs button[data-game-tab="Box Score"]').click();assert.match(await page.textContent('#gameDialogBody'),/Passing/);
  assert.deepEqual(errors,[]);
  console.log('PASS permanent game reopens after rollover, real IndexedDB save/load and JSON export/import');
  console.log('6 browser persistence scenarios passed; no console errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
