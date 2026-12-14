'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {bundle}=require('../forks/call-sheet/tools/bundle');

async function capture(page,label){
 if(process.env.CARD_SHOTS){
  fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
  await page.screenshot({path:path.join(process.env.CARD_SHOTS,label+'.png')});
 }
}
async function checkCalls(browser,width){
 const p=await browser.newPage({viewport:{width,height:width===320?700:868},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(14000);
 try{
  await p.setContent(bundle({document:true}));
  await p.locator('[data-team]').first().click();
  await p.click('[data-k="mode"][data-v="snap"]');await p.click('#play');await p.click('#kick');
  const guide=width===390;
  await p.click(guide?'#guideStart':'#gotIt');
  await p.waitForSelector('#skipWalkout,[data-quick-call]');
  if(await p.locator('#skipWalkout').isVisible())await p.click('#skipWalkout');
  await p.waitForSelector('[data-quick-call]');
  const cards=p.locator('[data-quick-call]');
  assert.equal(await cards.count(),3);
  assert.equal(await p.locator('[data-quick-call] .play-why').count(),3);
  assert.equal(await p.locator('[data-coach-pick]').count(),1);
  const pick=await p.locator('[data-quick-call]:has([data-coach-pick])').getAttribute('data-quick-call');
  const state=()=>p.evaluate(()=>JSON.stringify([window.__slice.b.game,window.__slice.b.rng,window.__slice.b.log]));
  const initial=await state();
  await capture(p,width+'-calls');
  assert.equal(await p.locator('.drive-lesson').count(),Number(guide));
  await p.click('[data-snap-hint]');await p.click('#hintPreview');
  assert.equal(await p.locator('[data-quick-call][aria-pressed="true"]').getAttribute('data-quick-call'),pick);
  if(guide){
   assert.equal(await p.locator('[data-pace-mode]').count(),0);
   assert.match(await p.locator('.drive-lesson').innerText(),/snap/i);
   await p.click('#finishGuide');assert.equal(await p.locator('.drive-lesson').count(),0);
  }
  await p.click('[data-pace-mode="key"]');
  assert.equal(await p.evaluate(()=>window.__slice.b.mode),'key');
  assert.equal(await p.locator('[data-quick-call][aria-pressed="true"]').getAttribute('data-quick-call'),pick);
  await p.click('#sheetToggle');await p.waitForSelector('.quick-choices',{state:'hidden'});
  await p.click('[data-pace-mode="snap"]');
  assert.equal(await p.evaluate(()=>window.__slice.b.mode),'snap');
  await p.click('#sheetToggle');await p.waitForSelector('[data-quick-call]');
  await cards.first().click();await capture(p,width+'-selected');
  const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.quick-scroll,.quick-footer,.quick-choice')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.clientWidth,n.scrollWidth]));
  assert.deepEqual(overflow,[]);
  assert(await p.locator('.quick-receipt strong').evaluate(n=>n.clientWidth>=76),'call name needs room for whole words');
  assert.equal(await state(),initial);
  await p.click('#snapBtn');await p.waitForFunction(before=>JSON.stringify([window.__slice.b.game,window.__slice.b.rng,window.__slice.b.log])!==before,initial);
  assert.deepEqual(errors,[]);console.log(width,'call reasons, hint, optional guide, full sheet, snap passed');
 }catch(e){await capture(p,width+'-failed').catch(()=>{});console.log(errors.slice(0,4));throw e}
 finally{await p.close()}
}
async function checkHandoff(browser){
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 try{
  await p.setContent(bundle({document:true}));
  await p.locator('[data-team]').first().click();
  const expected=await p.evaluate(()=>{
   const C=window.CallSheet,A=window.__slice;
   const b=C.battle.create({home:C.roster.preset('ground'),away:C.roster.preset('aerial'),mode:'key',user:'home',control:'offense',seed:'pause-test-0',headset:{openingDrive:false}});
   const req=C.battle.advance(b);b._staffFrom=0;
   A.save().activeBattle={seed:b.seed,battle:C.battle.save(b)};
   A.resumeBattle();return {reason:req.keyMomentReason,recap:C.battle.delegatedRecap(b)[0].text};
  });
  assert.equal(await p.locator('#hand .key-moment-reason').innerText(),expected.reason);
  assert.equal(await p.locator('.shared-read:visible').count(),1);
  assert.equal(await p.locator('.shared-estimates .quick-estimate small:visible').count(),0);
  const rows=await p.locator('#scorebar button:visible').evaluateAll(els=>new Set(els.map(e=>Math.round(e.getBoundingClientRect().y))).size);
  assert.equal(rows,1,'the phone scoreboard actions share one row');
  await capture(p,'390-moment');
  await p.click('#hand .quick-brief-fold > summary');
  await p.click('#hand .staff-recap > summary');
  assert((await p.locator('#hand .staff-recap').innerText()).includes(expected.recap));
  await p.click('#hand .staff-recap details > summary');
  assert((await p.locator('#hand .staff-recap ol li').count())>0);
  await p.click('[data-pace-mode="snap"]');
  assert.equal(await p.locator('.key-moment-reason').count(),0);
  assert.deepEqual(errors,[]);console.log('Key Moments reason and expandable staff recap survive resume');
 }catch(e){await capture(p,'pace-failed').catch(()=>{});console.log(errors.slice(0,4));throw e}
 finally{await p.close()}
}
async function checkPack(browser,method){
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 try{
  await p.setContent(bundle({document:true}));
  await p.locator('[data-team]').first().click();
  await p.evaluate(()=>{
   const C=window.CallSheet,A=window.__slice;
   const b=C.battle.simulate({seed:'owned-deck-postgame-8',home:C.roster.preset('ground'),away:C.roster.preset('aerial')});
   b.user='home';b._recorded=true;b._breakoutResolved=true;b.weather='clear';
   A.save().activeBattle={seed:b.seed,battle:C.battle.save(b)};
   window.SliceFX.speed=2;A.resumeBattle();
  });
  await p.click('#openPack');
  const before=await p.evaluate(()=>JSON.stringify(window.__slice.save().playbook));
  if(method==='during')await p.click('#pk');
  await p.locator('#quickOpenPack').evaluate(el=>{el.click();el.click()});
  await p.waitForSelector('.slot.pickable .front button');
  assert.equal(await p.locator('#quickOpenPack').count(),0);
  const cards=p.locator('.slot.pickable .front button');
  assert(await cards.count()>=3);await cards.first().click();
  await p.waitForSelector('#pkMsg [data-card-inventory]');
  assert.equal(await p.evaluate(()=>JSON.stringify(window.__slice.save().playbook)),before);
  if(method==='before')await capture(p,'pack-choice');
  await p.locator('[data-pack-destination]:enabled').first().evaluate(el=>{el.click();el.click()});
  await p.waitForFunction(()=>window.__slice.b._packPicked);
  assert.equal(await p.evaluate(()=>window.__slice.save().playbook.packsOpened),JSON.parse(before).packsOpened+1);
  assert.deepEqual(errors,[]);console.log('Skip '+method+' reveal, inspect, confirm one reward passed');
 }catch(e){await capture(p,'pack-failed').catch(()=>{});console.log(errors.slice(0,4));throw e}
 finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{
  await checkHandoff(browser);
  for(const method of ['before','during'])await checkPack(browser,method);
  for(const width of [390,320,1280])await checkCalls(browser,width);
 }finally{await browser.close()}
})().catch(err=>{console.error(err.stack);process.exitCode=1});
