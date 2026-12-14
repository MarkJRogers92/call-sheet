'use strict';
// New-game storage soak. Uses a temporary native store or in-process fake IndexedDB.
// Disk by default. BACKEND=memory is for short tests only because the mock retains transactions.
// SAVE_OUT optionally keeps the last .json.gz, and refuses to overwrite an existing file.
// Run from the project root. SEASONS=35 EVERY=5 SEED=211 node tools/career-checkpoints.js
const assert=require('node:assert/strict'),{createRequire}=require('node:module'),path=require('node:path');
const fromRoot=createRequire(path.join(process.cwd(),'package.json'));
const {loadEngine}=fromRoot('./tools/harness.js'),{create}=fromRoot('./storage.js'),{IDBFactory}=fromRoot('fake-indexeddb');
const {createGzip}=require('node:zlib'),{pipeline}=require('node:stream/promises');
const fs=require('node:fs'),os=require('node:os');
const {createDesktopStorage}=fromRoot('./desktop/storage.js'),{createStagingArea,routeSave}=fromRoot('./desktop/staging.js');
const backend=process.env.BACKEND??'desktop';
assert.ok(['desktop','memory'].includes(backend),'BACKEND must be desktop or memory');
const desktop=backend==='desktop';
const memory=()=>Math.round(process.memoryUsage().heapUsed/1048576);
function phase(season,step){console.error(JSON.stringify({season,step,heapMiB:memory()}))}
function nativeProfile(){
 const rootDir=fs.mkdtempSync(path.join(os.tmpdir(),'call-sheet-soak-'));
 const store=createDesktopStorage({rootDir}),stage=createStagingArea({makeToken:()=>require('node:crypto').randomUUID().replaceAll('-','')});
 global.DynastyDesktopStorage={...store,save:p=>routeSave(store,stage,p)};
 return rootDir;
}
const seasons=Number(process.env.SEASONS||35),every=Number(process.env.EVERY||5),seed=Number(process.env.SEED||211);
assert.ok([seasons,every,seed].every(n=>Number.isSafeInteger(n)&&n>0));
const elapsed=start=>Math.round(performance.now()-start);
async function backup(e,team,output){
 const started=performance.now();
 const parts=e.saveJsonParts({version:e.APP_VERSION,userTeam:team,universe:e.packUniverse(e.universe)});
 const packMs=elapsed(started),jsonBytes=parts.reduce((n,part)=>n+Buffer.byteLength(part),0);
 const gzip=createGzip({level:6});let gzipBytes=0;
 const out=output?fs.createWriteStream(output,{flags:'wx'}):new (require('node:stream').Writable)({write(data,enc,done){done()}});
 gzip.on('data',chunk=>{gzipBytes+=chunk.length});
 await pipeline(parts,gzip,out);
 return {jsonBytes,gzipBytes,packMs,gzipMs:elapsed(started)-packMs};
}
async function measure(e,store,season,team){
 const year=e.universe.year,gameCount=e.universe.gameArchive.length,playerCount=e.universe.playerArchive.length;
 const gameIds=e.universe.gameArchive.map(g=>g.id),careerIds=e.universe.playerArchive.map(p=>p.id);
 assert.equal(new Set(gameIds).size,gameCount,'duplicate archived game');
 phase(season,'save');const t=performance.now();assert.equal(await e.saveBrowser(),true,e.$el('#saveStatus').textContent);const saveMs=elapsed(t);
 const {archiveBytes,gameBytes,coreBytes}=(await store.listSlots()).find(x=>x.slot==='main');
 phase(season,'restart');const t2=performance.now();assert.equal(await e.loadBrowser(),true,e.$el('#saveStatus').textContent);const loadMs=elapsed(t2);
 assert.equal(e.$el('#userTeam').value,team);assert.equal(e.universe.year,year);
 assert.ok(e.archiveIsDeferred()&&e.gamesAreDeferred());
 const t3=performance.now();assert.equal(await e.saveBrowser(),true,e.$el('#saveStatus').textContent);
 const lazySaveMs=elapsed(t3),t4=performance.now();
 phase(season,'open history');await e.ensureGamesLoaded();await e.ensureArchiveLoaded();
 const hydrateMs=elapsed(t4);
 assert.deepEqual(e.universe.gameArchive.map(g=>g.id),gameIds);assert.deepEqual(e.universe.playerArchive.map(p=>p.id),careerIds);
 phase(season,'export');const payload=await backup(e,team,season===seasons?process.env.SAVE_OUT:null);
 phase(season,'verified');
 console.log(JSON.stringify({type:'checkpoint',season,team,year,gameCount,playerCount,coreBytes,gameBytes,archiveBytes,saveMs,loadMs,lazySaveMs,hydrateMs,...payload}));
}
(async()=>{
 const dir=desktop?nativeProfile():null;
 try{
 const indexedDB=new IDBFactory(),e=loadEngine({indexedDB,seed}),store=create();
 assert.equal(fromRoot('./storage.js').kind,desktop?'desktop':'browser');
 let team='Chicago Metropolitan',jobs=0;
 await e.loadSchools();e.setUserTeam(team);e.initUniverse();
 const startYear=e.universe.year;
 phase(0,desktop?'native':'fake-indexeddb');
 for(let season=1;season<=seasons;season++){
  e.simSeason();assert.equal(e.universe.phase,'confReady');e.simConferenceChampionships();e.simPlayoff();
  e.runSpringCamp();e.runFallCamp();e.runOffseason();
  let moves=0;
  while(e.hasPendingCareerChoice()){
   assert.ok(++moves<=3,'career loop');
   const move=e.acceptPost(e.universe.jobOffers[0].schoolId);assert.ok(move.ok,move.reason);
   team=move.team.name;e.setUserTeam(team);jobs++;
   e.runSpringCamp();e.runFallCamp();e.runOffseason();
  }
  assert.equal(e.universe.year,startYear+season);
  if(season===1||season%every===0||season===seasons)await measure(e,store,season,team);
 }
 console.log(JSON.stringify({type:'summary',seasons,seed,jobs,backend:desktop?'native':'fake-indexeddb',measurement:'Node, disposable storage, no rendering; after each checkpoint reload, save again before reading history and verify every game and player ID in order.'}));
 }finally{if(dir)fs.rmSync(dir,{recursive:true,force:true})}
})().catch(error=>{console.error(error);process.exitCode=1});
