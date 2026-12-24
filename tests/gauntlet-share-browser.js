'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {bundle}=require('../forks/call-sheet/tools/bundle');

async function playToEnd(p){
 await p.evaluate(()=>{window.SliceFX.instant=true;window.SliceFX.speed=.001});
 for(let stage=0;stage<5;stage++){
  await p.evaluate(async()=>{
   const s=window.__slice;
   for(let n=0;n<75;n++){
    if(document.querySelector('#modal.on [data-g-draft],#modal.on #gReplay'))return;
    if(!s.busy&&s.req){
     const r=s.req;
     await s.go(r.kind==='fourth'?{type:'fourth',choice:r.recommended}:{type:'auto'});
    }
    await new Promise(resolve=>setTimeout(resolve,20));
   }
   throw new Error('Stage did not finish '+JSON.stringify(s.req?.kind));
  });
  assert.equal(await p.locator('#modal.on .challenge-calls li').count(),stage+1);
  if(stage<4)await p.locator('[data-g-draft]').first().click();
 }
}

// A friend opens the copied link: same challenge, no code to type, and their result links back to it.
async function invited(browser){
 const context=await browser.newContext({viewport:{width:320,height:700},reducedMotion:'reduce',timezoneId:'America/Los_Angeles'});
 const p=await context.newPage(),home='https://callsheet.test/battle/',link=home+'?mode=gauntlet&code=CS1-FOLD21-4',errors=[];
 p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.route('https://callsheet.test/**',r=>new URL(r.request().url()).pathname==='/battle/'
   ?r.fulfill({contentType:'text/html; charset=utf-8',body:bundle({document:true})}):r.fulfill({status:404,body:''}));
  await p.goto(link);
  assert.match(await p.locator('.gauntlet-shared').innerText(),/Lockdown & Blitz/i);
  await p.click('#gStartShared');
  await p.waitForFunction(()=>window.__slice.b?.gauntlet?.stage===0);
  assert.equal(await p.evaluate(()=>window.__slice.b.gauntlet.seed),'FOLD21');
  await playToEnd(p);
  assert.equal((await p.getAttribute('#modal.on [data-g-share-result]','data-g-share-result')).split('\n').at(-1),link+'&beat=3');
  // Opening a link with &beat=N shows the friend target before play and a verdict at the end.
  await p.goto(link+'&beat=2');
  assert.match(await p.locator('.gauntlet-shared').innerText(),/Friend’s target: 2\/5 drives/);
  await p.click('#gStartShared');
  await p.waitForFunction(()=>window.__slice.b?.gauntlet?.stage===0);
  assert.match(await p.locator('.gauntlet-beat-pill').innerText(),/Beat 2\/5/);
  await playToEnd(p);
  assert.match(await p.locator('#modal.on .gauntlet-verdict').innerText(),/Beat your friend! \(3\/5 vs 2\/5\)/);
  // 8 PM on December 23 in Los Angeles is already December 24 in UTC.
  await p.clock.setFixedTime(new Date('2026-12-24T04:00:00Z'));
  for(const code of ['nonsense','CS1-20260230-1']){
   await p.goto(home+'?mode=gauntlet&code='+code);
   assert.equal(await p.locator('[data-g-share]').first().getAttribute('data-g-share'),'CS1-20261223-1','a bad code opens the local daily challenge');
   assert.equal(await p.locator('#gStartShared').count(),0);
  }
  assert.deepEqual(errors,[]);console.log('A shared Gauntlet link opens and returns the same challenge. A bad link opens the local daily challenge.');
 }finally{await context.close()}
}

async function run(browser){
 const p=await browser.newPage({viewport:{width:320,height:700},reducedMotion:'reduce'});
 const errors=[];p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
 const shot=async label=>{
  if(!process.env.CARD_SHOTS)return;
  fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
  await p.screenshot({path:path.join(process.env.CARD_SHOTS,'gauntlet-'+label+'.png')});
 };
 const opening=()=>p.evaluate(()=>{const b=window.__slice.b;return JSON.stringify([b.game,b.gauntlet,b.hands,b.rng,b.piles,b.snap])});
 try{
  await p.setContent(bundle({document:true}));await p.click('#driveChallenges');await p.click('#beginGauntlet');
  await shot('menu');
  assert.equal(await p.locator('[data-g-pb]').count(),4);
  await p.click('[data-join-code]');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'gJoinCode');
  const widths=()=>p.evaluate(()=>[...document.querySelectorAll('#modal.on,.challenge-menu,.gauntlet-book,.gauntlet-share-form')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className));
  assert.deepEqual(await widths(),[]);
  await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined})});
  await p.locator('[data-g-share]').first().click();
  const fallback=p.locator('[data-g-copy-fallback] input');
  assert.match(await fallback.inputValue(),/^CS1-\d{8}-1$/);
  assert.equal(await fallback.evaluate(e=>document.activeElement===e&&e.selectionStart===0&&e.selectionEnd===e.value.length),true);
  await p.fill('#gJoinCode','CS1-20260230-1');await p.press('#gJoinCode','Enter');
  assert.match(await p.locator('#gJoinError').innerText(),/valid/);
  assert.equal(await p.locator('#gStartShared').count(),0);
  await p.click('#gRollSeed');
  await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copiedCode=s}}})});
  const second=p.locator('[data-g-share]').nth(1);await second.click();
  const code=await p.evaluate(()=>window.copiedCode);
  assert.match(code,/^CS1-[A-Z0-9]{6}-2$/);assert.equal(code,await second.getAttribute('data-g-share'));
  await p.fill('#gJoinCode',code.toLowerCase());await p.press('#gJoinCode','Enter');
  assert.match(await p.locator('.gauntlet-shared').innerText(),/Air Raid/i);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'gStartShared');
  assert.deepEqual(await widths(),[]);await shot('join');
  // Use a fixed code for the full replay. Pasting never starts a game.
  await p.fill('#gJoinCode','cs1-fold21-4');await p.click('#gJoinForm [type=submit]');
  await p.click('#gStartShared');
  await p.waitForFunction(()=>window.__slice.b?.gauntlet?.stage===0);
  const before=await opening();
  assert.equal(JSON.parse(before)[1].seed,'FOLD21');
  await playToEnd(p);
  assert.equal(await p.getAttribute('#modal.on [data-g-share]','data-g-share'),'CS1-FOLD21-4');
  await p.click('#modal.on [data-g-share]');assert.equal(await p.evaluate(()=>window.copiedCode),'CS1-FOLD21-4');
  const resultAttr=await p.getAttribute('#modal.on [data-g-share-result]','data-g-share-result');
  assert.match(resultAttr,/^Call Sheet · Saturday Gauntlet · CS1-FOLD21-4\n/);
  assert.match(resultAttr,/[🏈✖️]{5}/);
  await p.click('#modal.on [data-g-share-result]');
  assert.equal(await p.evaluate(()=>window.copiedCode),resultAttr);
  assert.match(await p.locator('#modal.on [data-g-share-status]').innerText(),/Result summary copied/);
  assert.deepEqual(await widths(),[]);
  await shot('finish');await p.click('#gReplay');
  assert.equal(await opening(),before,'replay resets the drive, draft, matchups and draw order');
  assert.deepEqual(errors,[]);console.log('Gauntlet code validation, copy and fallback, all five stages and fresh replay passed at 320px.');
 }catch(e){await shot('failure').catch(()=>{});console.error(errors.slice(0,3));throw e}
 finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{await run(browser);await invited(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
