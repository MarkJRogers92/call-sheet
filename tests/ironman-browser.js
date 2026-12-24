'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url'),{startNewDynasty}=require('./helpers/start-new-dynasty');
const {clickShellUtility,openBlock}=require('./helpers/client-shell');
const shot=async(page,name,selector)=>{
 if(selector)await page.locator(selector).evaluate(el=>el.scrollIntoView({block:'center'}));
 assert.ok(await page.evaluate(()=>[document.documentElement,document.querySelector('#dynastySetup')].every(el=>el.scrollWidth<=el.clientWidth+1)));
 if(process.env.CARD_SHOTS)await page.screenshot({path:path.join(process.env.CARD_SHOTS,`${page.viewportSize().width}-iron-${name}.jpg`),quality:88});
};
const disk=(page,slot='ironman')=>page.evaluate(async slot=>{
 const d=await window.DynastyStorage.create({slot}).load();
 return d?{program:d.userTeam,revision:d.revision,stamp:d.universe.ironman,phase:d.universe.phase,active:!!d.universe.callSheet?.activeBattle}:null;
},slot);
async function prepare(page){
 await page.click('#titleNew');await page.click('#setupContinue');await page.fill('#setupCoachName','Mae Jordan');
 for(let i=0;i<3;i++)await page.click('#setupContinue');
 assert.equal(await page.isChecked('#setupIronman'),false);
 await page.click('label:has([name=mode][value=commissioner])');
 await page.check('#setupIronman');
 assert.ok(await page.isChecked('[name=mode][value=dynasty]'));
 await shot(page,'rules','.setup-ironman');
 await page.click('#setupContinue');await page.waitForSelector('#setupContinue:enabled');await page.click('#setupContinue');
 await page.waitForFunction(()=>document.querySelector('#setupStatus')?.textContent.includes('Accept the Contract'));
}
async function latest(page,min=0){
 await page.waitForFunction(min=>{
  const {state,slot,autosaveEnabled}=window.DynastySessionStatus.read();
  return state==='saved'&&slot==='ironman'&&autosaveEnabled&&window.__iron.u?.ironman?.step>min;
 },min);
 const stored=await disk(page);
 assert.deepEqual(stored.stamp,await page.evaluate(()=>window.__iron.u.ironman));
 return stored;
}
async function resume(page){
 await page.click('#titleIronman');await page.waitForSelector('#app:not([hidden])');
 assert.ok(await page.evaluate(()=>['loadBrowser','importSave','exportSave','saveSlot'].every(id=>{
  const el=document.getElementById(id);return el.hidden&&el.disabled;
 })));
}
async function coach(page){
 await openBlock(page,'#broadcastFeature [data-coach-cards]');await page.locator('#broadcastFeature [data-coach-cards]').click();
 const frame=await (await page.waitForSelector('#cardGameDay iframe')).contentFrame();
 await frame.waitForFunction(()=>window.__slice&&(document.querySelector('#gotIt')||window.__slice.req));
 if(await frame.$('#gotIt'))await frame.click('#gotIt',{force:true});
 await frame.waitForFunction(()=>window.__slice.req&&!window.__slice.busy);
 return frame;
}
const battleState=()=>{
 const {b,req}=window.__slice;
 return JSON.stringify({seed:b.seed,clock:b.game.clock,score:b.game.score,hand:b.hands[b.user],piles:b.piles[b.user],
  look:b.snap?.look,def:b.snap?.def,rng:b.rng,kind:req.kind,choices:req.alternatives,events:b.log.length});
};
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),at=html.lastIndexOf('loadSchools().then(');
 assert.ok(at>0);
 const patched=html.slice(0,at)+'window.__iron={get u(){return universe},loadBrowser,exportSave,importSave,chooseSaveSlot,autosaveAfter};'+html.slice(at);
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];
 const open=async()=>{
  const p=await context.newPage();p.setDefaultTimeout(45000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,480))});
  await p.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:patched}));
  await p.goto(testPageURL());await p.waitForFunction(()=>document.querySelector('#titleTeam')?.options.length===120);
  return p;
 };
 try{
  const page=await open();
  await startNewDynasty(page,{beginSeason:false,cardGame:true,staffRecruiting:true});
  const ordinary=await disk(page,'main');assert.ok(ordinary&&!ordinary.stamp);
  await clickShellUtility(page,'#newUniverse');
  page.once('dialog',d=>d.accept());await prepare(page);
  await page.click('#setupContinue');await page.waitForSelector('#app:not([hidden])');
  const first=await latest(page);assert.equal(first.stamp.step,1);assert.equal(first.phase,'preseason');
  assert.deepEqual(await disk(page,'main'),ordinary);
  assert.deepEqual(await page.evaluate(async()=>await Promise.all([window.__iron.loadBrowser(),window.__iron.exportSave(),window.__iron.importSave('{}'),window.__iron.chooseSaveSlot('main')])),[false,false,false,false]);
  await page.click('#hubAdvance');await page.waitForFunction(()=>window.__iron.u.phase==='regular');
  const second=await latest(page,first.stamp.step);assert.equal(second.phase,'regular');
  console.log('PASS new Ironman keeps the other slots intact, enforces controls and saves the season start');
  const rival=await open();await resume(rival);
  while(await page.locator('#weeklyDecisions [data-decision]').count())await page.locator('#weeklyDecisions [data-decision]').first().click();
  await page.evaluate(()=>{
   const cg=window.DynastyCardGameDay,host=window.__callSheetDynasty;cg.enable();
   const cfg=host.launch();host.save({settings:{...cfg.settings,mode:'snap',control:'offense',fast:true,motion:'instant',sheetView:'quick'}});
   window.__DL_TEST__.goToTab('dashboard');
  });
  const prior=await latest(page,second.stamp.step);
  // A second tab cannot replace the first tab's later decision or advance its own counter.
  await rival.evaluate(()=>window.__iron.autosaveAfter('management'));
  await rival.waitForFunction(()=>window.DynastySessionStatus.read().state==='failed');
  assert.match(await rival.evaluate(()=>window.DynastySessionStatus.read().message),/another session/i);
  assert.deepEqual(await disk(page),prior);assert.deepEqual(await rival.evaluate(()=>window.__iron.u.ironman),second.stamp);await rival.close();
  console.log('PASS rejected a stale tab without advancing the live or committed timeline');
  let f=await coach(page);
  for(const card of await f.locator('[data-quick-call]:not([disabled])').all()){
   const play=await card.getAttribute('data-quick-call');
   if(await f.evaluate(play=>window.CallSheet.battle.audibleOptions(window.__slice.b,window.__slice.req.side,{play,tactics:[]}).length>0,play)){
    if(await card.getAttribute('aria-pressed')!=='true')await card.click();break;
   }
  }
  const preHold=await page.evaluate(()=>window.__iron.u.ironman.step);
  await f.click('#holdCallBtn');await f.waitForFunction(()=>window.__slice.req?.kind==='audible'&&!window.__slice.busy);
  const pending=await f.evaluate(battleState);
  const during=await latest(page,preHold);assert.equal(during.active,true);
  await shot(page,'interrupted');
  // Interrupt the page with no Save & Leave. Resume must not reroll the defensive look.
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#titleIronman');
  await shot(page,'resume');await resume(page);assert.deepEqual((await disk(page)).stamp,during.stamp);
  f=await coach(page);assert.equal(await f.evaluate(battleState),pending);
  console.log('PASS interrupted audible restores clock, hand, piles, defensive read, RNG and next options');
  await f.click('#battleSettings');await f.click('#saveAndLeave');await page.waitForSelector('#cardGameDay',{state:'detached'});
  await clickShellUtility(page,'#newUniverse');await page.waitForSelector('#titleIronman');
  const left=await disk(page);assert.ok(left.stamp.step>during.stamp.step);
  await page.setViewportSize({width:1280,height:820});
  await prepare(page);assert.ok(await page.isDisabled('#setupContinue'));
  await page.fill('#confirmIronman','WRONG');assert.ok(await page.isDisabled('#setupContinue'));
  await shot(page,'replace','.ironman-replace');await page.fill('#confirmIronman','REPLACE');
  // Fail exactly at the opening write. Canceling setup must restore the previous title and store.
  await page.evaluate(()=>{
   const original=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args){
    if(this.name==='saves'&&args[1]==='ironman'){IDBObjectStore.prototype.put=original;throw new Error('Checkpoint interrupted')}
    return original.apply(this,args);
   };
  });
  await page.click('#setupContinue');await page.waitForFunction(()=>/Checkpoint interrupted/.test(document.querySelector('#setupStatus').textContent));
  assert.deepEqual(await disk(page),left);assert.deepEqual(await disk(page,'main'),ordinary);
  await page.click('#setupExit');await page.waitForSelector('#titleIronman');
  await page.click('#titleNew');await page.waitForSelector('#confirmIronman');
  assert.equal(await page.inputValue('#confirmIronman'),'');await page.fill('#confirmIronman','REPLACE');
  await page.click('#setupContinue');await page.waitForSelector('#app:not([hidden])');
  const fresh=await latest(page);assert.notEqual(fresh.stamp.id,first.stamp.id);assert.equal(fresh.stamp.step,1);assert.equal(fresh.active,false);
  await clickShellUtility(page,'#newUniverse');await page.waitForSelector('#titleContinue');await page.click('#titleContinue');
  await page.waitForSelector('#app:not([hidden])');
  assert.equal(await page.evaluate(()=>window.DynastySessionStatus.read().slot),'main');
  assert.ok(await page.isEnabled('#saveSlot'));assert.deepEqual(await disk(page,'main'),ordinary);
  assert.deepEqual(await disk(page),fresh);assert.deepEqual(errors,[]);
  console.log('PASS replacement needs fresh confirmation, interrupted creation preserves both runs, ordinary controls work again');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
