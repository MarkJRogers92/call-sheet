'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {bundle}=require('../forks/call-sheet/tools/bundle');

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
 try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
