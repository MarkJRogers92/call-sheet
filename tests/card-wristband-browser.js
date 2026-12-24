'use strict';
const {openBlock}=require('./helpers/client-shell');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core'),{chromiumPath}=require('./helpers/chromium-path'),{startNewDynasty}=require('./helpers/start-new-dynasty');
const shots=process.env.CARD_SHOTS||'';
const shot=async(page,name)=>{
 if(shots){fs.mkdirSync(shots,{recursive:true});await page.screenshot({path:path.join(shots,name+'.jpg'),quality:87})}
};
const checkpoint=()=>{
 const {b,req}=window.__slice;
 return JSON.stringify({seed:b.seed,read:b.snap.look,def:b.snap.def,clock:b.game.clock,hand:b.hands[b.user],piles:b.piles[b.user],rng:b.rng,kind:req.kind,choices:req.alternatives});
};
async function run(page){
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
 page.setDefaultTimeout(90000);
 await page.goto('file://'+path.join(__dirname,'..','index.html'));
 await startNewDynasty(page,{cardGame:true,staffRecruiting:true});
 while(await page.locator('#weeklyDecisions [data-decision]').count())await page.locator('#weeklyDecisions [data-decision]').first().click();
 await page.evaluate(()=>{
   const cg=window.DynastyCardGameDay,host=window.__callSheetDynasty,cs=window.CallSheet;
   cg.enable();const cfg=host.launch(),pb=cfg.playbook;
   for(const [pile,id] of [['wrinkles','pa_boot'],['tactics','motion']])cs.packs.moveCard(pb,'off',pile,pb.off[pile].indexOf(id),false);
   host.save({games:4,playbook:pb,settings:{...cfg.settings,mode:'snap',control:'offense',fast:true,motion:'instant',sheetView:'quick'}});
   window.__DL_TEST__.goToTab('deckroom');
 });
 await page.locator('.cs-formations summary').first().click();
 const select=page.locator('[data-formation="12"][data-assignment="play"]');
 await select.selectOption('power');assert.equal(await select.inputValue(),'power');
 const depth=page.locator('[data-formation="12"][data-assignment="player"]');
 await depth.selectOption({index:1});const id=await depth.inputValue();assert.ok(id);
 await select.scrollIntoViewIfNeeded();await shot(page,'390-package');
 await openBlock(page,'[data-card-fold="career"] summary');
 await page.locator('[data-card-fold="career"] summary').first().click();
 await page.click('[data-card-clinic="off"]');
 await page.click('[data-card-clinic="boot"]');
 assert.match(await page.locator('[data-card-fold="career"]').innerText(),/Sell the fake/);
 await page.evaluate(()=>window.__DL_TEST__.goToTab('collection'));
 await openBlock(page,'.cpn-crafting > summary');await page.locator('.cpn-crafting > summary').click();
 const recipe=page.locator('.cpn-craft').filter({has:page.locator('[data-card-craft="pa_return"]')});
 await recipe.locator('summary').click();await shot(page,'390-recipe');await recipe.locator('[data-card-craft]').click();
 assert.equal(await page.evaluate(()=>window.__callSheetDynasty.committedPlaybook().reserve.off.wrinkles.filter(x=>x==='pa_return').length),1);
 await page.evaluate(()=>window.__DL_TEST__.goToTab('dashboard'));
 async function open(){
  await openBlock(page,'#broadcastFeature [data-coach-cards]');await page.locator('#broadcastFeature [data-coach-cards]').click();
  const frame=await (await page.waitForSelector('#cardGameDay iframe')).contentFrame();
  await frame.waitForFunction(()=>window.__slice&&(document.querySelector('#gotIt')||window.__slice.req));
  if(await frame.$('#gotIt'))await frame.click('#gotIt',{force:true});
  await frame.waitForFunction(()=>window.__slice.req&&!window.__slice.busy);
  return frame;
 }
 let f=await open();
 const plan=await f.evaluate(()=>{const {b}=window.__slice;return b.decks[b.user].off.formations['12']});
 assert.equal(plan.player,id);assert.equal(plan.play,'power');
 assert.equal(await f.evaluate(()=>{const {b}=window.__slice;return b.teams[b.user].edges.off.filter(e=>e.src.startsWith('Coach ·')).length}),2);
 const before=JSON.parse(await f.evaluate(checkpoint));
 for(const card of await f.locator('[data-quick-call]:not([disabled])').all()){
  const option=await card.getAttribute('data-quick-call');
  if(await f.evaluate(x=>window.CallSheet.battle.audibleOptions(window.__slice.b,window.__slice.req.side,{play:x,tactics:[]}).length>0,option)){
   if((await card.getAttribute('aria-pressed'))!=='true')await card.click();
   break;
  }
 }
 await f.locator('#holdCallBtn').click();
 await f.waitForFunction(()=>window.__slice.req?.kind==='audible'&&!window.__slice.busy);
 const after=await f.evaluate(checkpoint),state=JSON.parse(after);
 for(const key of ['read','def','clock','piles','rng'])assert.deepEqual(state[key],before[key],key);
 assert.equal(state.hand.command,before.hand.command-1);
 assert.ok(await f.locator('[data-audible-play]').first().isVisible());
 await shot(page,'390-audible');
 await f.click('#battleSettings');await f.click('#saveAndLeave');
 await page.waitForSelector('#cardGameDay',{state:'detached'});
 await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');f=await open();
 assert.equal(await f.evaluate(checkpoint),after);
 await page.setViewportSize({width:1280,height:800});await shot(page,'1280-audible');
 const change=f.locator('[data-audible-play]').first(),play=await change.getAttribute('data-audible-play');
 await change.click();
 await f.waitForFunction(()=>window.__slice.b.log.some(e=>e.audibleSwitch)&&!window.__slice.busy);
 const event=await f.evaluate(()=>window.__slice.b.log.find(e=>e.audibleSwitch));
 assert.equal(event.play,play);assert.equal(event.call,state.def.play);assert.deepEqual(event.look,state.read);
 assert.deepEqual(errors,[]);
 console.log('PASS formation, starter, coaching path, reserve craft, paid check, exact save and audible with the original defense');
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 try{await run(page)}catch(err){await shot(page,'wristband-failure').catch(()=>{});throw err}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
