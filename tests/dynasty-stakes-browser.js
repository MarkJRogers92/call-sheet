'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
 const shot=async name=>{
   if(!process.env.CARD_SHOTS)return;
   fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
   await page.screenshot({path:path.join(process.env.CARD_SHOTS,name+'.png')});
 };
 try{
  await page.goto(testPageURL());await startNewDynasty(page,{cardGame:true,staffRecruiting:true});
  await page.click('[data-coaching-controls] summary');
  await page.click('[data-coaching-style="play"]');
  const name=await page.evaluate(()=>{
    const host=window.__callSheetDynasty,launch=host.launch,config=launch(),me=window.__DL_TEST__.selected();
    const [qb,other]=me.roster.filter(p=>p.pos==='QB');
    const open={type:'EARLY_ROLE',status:'ACTIVE',firstSeason:config.season,schoolId:me.id,expectedGames:4};
    qb.promises=[open];other.promises=[{...open,status:'FULFILLED'}];
    // Guarantee a visitor on either side even when the generated schedule opens on the road.
    host.launch=()=>{
      const cfg=launch();
      const visitor=(side,plays)=>({id:'demo-'+side,name:'Will Chase',stars:4,pos:side==='off'?'RB':'LB',side,playIds:plays,playNames:['Team fit']});
      return {...cfg,settings:{...cfg.settings,control:'both',mode:'snap',motion:'instant',replays:'moments'},
        visitors:[visitor('off',Object.keys(window.CallSheet.data.PLAYS)),visitor('def',Object.keys(window.CallSheet.data.CALLS))],
        seenHelp:true};
    };
    return {open:qb.name,closed:other.name};
  });
  await page.click('#hubAdvance');
  const f=await (await page.waitForSelector('#cardGameDay iframe')).contentFrame();
  await f.waitForSelector('[data-quick-call]');
  assert.equal(await f.evaluate(()=>window.__slice.save().settings.replays),'moments');
  await f.locator('[data-quick-call]').first().click();
  assert.match(await f.innerText('.stakes-cue'),/Will Chase.+(?:Gain 5|Allow 2)/);
  const state=()=>f.evaluate(()=>JSON.stringify([window.__slice.b.rng,window.__slice.b.game,window.__slice.b.hands]));
  const before=await state();
  await f.click('#matchHubBtn');await f.click('[data-hub-tab="visitors"]');
  const text=await f.innerText('[data-hub-pane="visitors"]');
  assert(text.includes(name.open));assert(!text.includes(name.closed));assert.match(text,/0\/4 games before today/);
  assert.match(text,/Will Chase/);await shot('390-stakes');
  await f.click('#closeMatchHub');assert.equal(await state(),before);
  assert.deepEqual(errors,[]);
  console.log('A live Dynasty game tracks an open promise, ignores a fulfilled one, shows a matching visitor and keeps the replay preference');
 }catch(e){await shot('stakes-failed').catch(()=>{});console.error(errors.slice(0,3));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
