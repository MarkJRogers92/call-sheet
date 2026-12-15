'use strict';
// Real IndexedDB longevity test in a disposable Chromium context.
// The season loop delegates decisions. It skips painting and measures the
// checkpoint API separately from the title screen and first interactive frame.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('../tests/helpers/chromium-path');
const {testPageURL}=require('../tests/helpers/browser-url');
const seasons=Number(process.env.SEASONS||35),every=Number(process.env.EVERY||5),seed=Number(process.env.SEED||211);
assert.ok([seasons,every,seed].every(n=>Number.isSafeInteger(n)&&n>0));

// This function is installed inside the application closure only for the test.
// Its bindings come from the built game. Nothing is exposed on production pages.
/* global universe, selected, render:writable, autosaveEnabled:writable,
    initUniverse, refreshTeamOptions, delegateWeeklyDecisions, simWeek,
    simConferenceChampionships, simPlayoff, v2PostseasonLastError,
    runSpringCamp, runFallCamp, runOffseason, hasPendingCareerChoice, acceptPost,
    guidanceActionEligibility,
    saveBrowser, loadBrowser, activeSlotMeta, archiveIsDeferred, gamesAreDeferred,
    ensureGamesLoaded, ensureArchiveLoaded */
function installProbe(){
 const elapsed=start=>Math.round(performance.now()-start);
 async function digest(list){
  const data=new TextEncoder().encode(JSON.stringify(list.map(row=>row.id)));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function verify(){
  return {year:universe.year,team:selected().name,players:universe.playerArchive.length,games:universe.gameArchive.length,
   alumni:await digest(universe.playerArchive),results:await digest(universe.gameArchive)};
 }
 function prepare(){
  render=()=>{};
  // This timing run places one manual checkpoint every few seasons.
  autosaveEnabled=false;
 }
 window.careerProbe={
  start(seed){
   prepare();initUniverse('dynasty',{seed});refreshTeamOptions('Chicago Metropolitan');
   return universe.year;
  },
  async season(){
   const year=universe.year,team=selected().name,started=performance.now(),weekMs=[];
   if(universe.phase!=='regular')throw new Error('Expected regular season at '+year);
   for(let i=0;i<12;i++){
    const t=performance.now();
    delegateWeeklyDecisions(selected());simWeek(true);
    weekMs.push(elapsed(t));
    if(universe.week!==i+1)throw new Error('Stalled before week '+(i+1)+' of '+year);
   }
   if(universe.phase!=='confReady')throw new Error('Missing conference games');
   const requireStage=(pass,step)=>{
    if(pass)return;
    const detail={team,year,phase:universe.phase,week:universe.week,calendar:universe.offseason?.phase,
     status:document.querySelector('#saveStatus')?.textContent,postseason:v2PostseasonLastError?.stack,
     offers:universe.jobOffers?.length,playoffRound:universe.playoffProgress?.round,
     deferred:{games:gamesAreDeferred(),players:archiveIsDeferred()},
     spring:universe.developmentState?.springRun,fall:universe.developmentState?.fallRun,
     blockers:guidanceActionEligibility('offseason-phase')?.blockers?.map(x=>x.message),
     champions:universe.confChamps?.length,field:universe.playoffFieldIds?.length};
    throw new Error(step+' did not complete: '+JSON.stringify(detail));
   };
   await simConferenceChampionships();requireStage(universe.phase==='bowlReady','Championship week');
   await simPlayoff();requireStage(universe.phase==='complete','Playoff');
   await runSpringCamp();await runFallCamp();await runOffseason();
   let jobs=0;
   while(hasPendingCareerChoice()){
    if(++jobs>3)throw new Error('Career loop');
    const post=acceptPost(universe.jobOffers[0].schoolId);
    if(!post.ok)throw new Error(post.reason);
    refreshTeamOptions(post.team.name);
    await runSpringCamp();await runFallCamp();await runOffseason();
   }
   requireStage(universe.year===year+1,'Offseason');
   return {type:'season',year,team,jobs,weekMs,ms:elapsed(started)};
  },
  async save(){
   const start=performance.now();
   if(!await saveBrowser())throw new Error(document.querySelector('#saveStatus').textContent);
   const saveMs=elapsed(start),meta=activeSlotMeta();
   return {saveMs,coreBytes:meta.coreBytes,archiveBytes:meta.archiveBytes,gameBytes:meta.gameBytes,check:await verify()};
  },
  async resume(){
   prepare();
   const start=performance.now();
   if(!await loadBrowser())throw new Error(document.querySelector('#saveStatus').textContent);
   const loadMs=elapsed(start);
   if(!archiveIsDeferred()||!gamesAreDeferred())throw new Error('Opened all archives on load');
   const t=performance.now();
   if(!await saveBrowser())throw new Error('Resaving before history failed');
   const lazySaveMs=elapsed(t),hydrate=performance.now();
   await ensureGamesLoaded();await ensureArchiveLoaded();
   return {loadMs,lazySaveMs,hydrateMs:elapsed(hydrate),check:await verify()};
  }
 };
}
(async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),at=html.lastIndexOf('loadSchools().then(');
 assert.ok(at>0);
 const patched=html.slice(0,at)+'('+installProbe.toString()+')();\n'+html.slice(at);
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{
  const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  async function open(){
   const p=await context.newPage();
   p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
   p.on('console',msg=>{
    if(msg.type()!=='error')return;
    const detail=msg.text().slice(0,2000);
    console.error(detail);errors.push(detail);
   });
   await p.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:patched}));
   await p.goto(testPageURL());
   await p.waitForFunction(()=>document.querySelector('#titleTeam')?.options.length===120,null,{timeout:90000});
   return p;
  }
  let page=await open(),jobs=0;
  const first=await page.evaluate(seed=>window.careerProbe.start(seed),seed);
  for(let i=1;i<=seasons;i++){
   const season=await page.evaluate(()=>window.careerProbe.season());
   assert.deepEqual(errors,[],`browser errors during season ${season.year} · ${season.team}`);
   assert.equal(season.year,first+i-1);jobs+=season.jobs;console.log(JSON.stringify(season));
   if(i!==1&&i%every&&i!==seasons)continue;
   const saved=await page.evaluate(()=>window.careerProbe.save());
   await page.close();page=await open();
   await page.waitForSelector('#titleContinue:enabled',{timeout:90000});
   const restored=await page.evaluate(()=>window.careerProbe.resume());
   assert.deepEqual(restored.check,saved.check);
   assert.ok(saved.check.games>=i*720&&saved.check.players>0);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({type:'checkpoint',season:i,...saved,...restored}));
  }
  console.log(JSON.stringify({type:'summary',seasons,seed,jobs,backend:'Chromium IndexedDB',rendering:false,version:browser.version()}));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
