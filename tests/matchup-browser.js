'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {bundle}=require('../forks/call-sheet/tools/bundle');

async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:width===320?650:844},reducedMotion:width===320?'reduce':'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(20000);
 const shot=async label=>{
   if(!process.env.CARD_SHOTS)return;
   fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
   await p.screenshot({path:path.join(process.env.CARD_SHOTS,`${width}-${label}.png`)});
 };
 try{
  await p.setContent(bundle({document:true}));await p.click('#playOneDrive');
  const state=()=>p.evaluate(()=>{const b=window.__slice.b;return JSON.stringify([b.game,b.rng,b.log,b.hands])});
  const before=await state();
  assert.equal(await p.evaluate(()=>window.__slice.save().settings.replays),'all');
  await p.locator('[data-quick-call]:has([data-coach-pick])').click();
  const pick=await p.getAttribute('[data-quick-call][aria-pressed=true]','data-quick-call');
  await p.selectOption('#liveTempo','normal');
  assert.equal(await p.evaluate(()=>window.__slice.b.clockIntent),'normal');
  await p.selectOption('#liveTempo','preserve');await p.click('#liveTimeout');
  assert.equal(await p.getAttribute('#liveTimeout','aria-pressed'),'true');
  await p.click('#sidelineBtn');
  assert.equal(await p.inputValue('#clockIntent'),'preserve');assert(await p.isChecked('#clockTimeout'));
  await p.click('#sidelineCancel');
  await p.click('#liveTimeout');assert.equal(await p.getAttribute('#liveTimeout','aria-pressed'),'false');
  assert.equal(await p.getAttribute('[data-quick-call][aria-pressed=true]','data-quick-call'),pick);
  assert.deepEqual(JSON.parse(await state()),JSON.parse(before),'tempo and pending timeout leave the hand, clock, RNG and score alone');
  await shot('tempo');
  await p.evaluate(()=>{
   const clash=document.querySelector('#clash');
   window.mathFrames=[];
   new MutationObserver(()=>{
     const cols=[...clash.querySelectorAll('.dcol')].map(n=>[...n.querySelectorAll('.add.counted')].map(a=>a.dataset.subtotal).concat(n.querySelector('.dtotal b').textContent));
     const verdict=clash.querySelector('.stamp')?.textContent;
     if(cols.length)window.mathFrames.push({cols,verdict,late:!!clash.querySelector('.add:not(.counted)')});
   }).observe(clash,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});
  });
  await p.click('#snapBtn');
  await p.waitForSelector('#clash .duel-result.decided');
  await shot('duel');
  const frames=await p.evaluate(()=>window.mathFrames);
  assert(frames.length>1);
  assert(frames.some(x=>x.late&&!x.verdict),'the suspense starts with no visible result');
  assert(!frames.some(x=>x.late&&x.verdict),'verdict is never visible before the math');
  const result=frames.find(x=>x.verdict);
  assert.match(result.verdict,/^(WIN|LOSE)$/);
  for(const c of result.cols){assert(c.length>=2);assert.equal(c.at(-2),c.at(-1))}
  const sizes=await p.evaluate(()=>[...document.querySelectorAll('#clash.on,.duel-track,#clockTools:not([hidden]),.duel-result,.dcol')].filter(n=>n.scrollWidth>n.clientWidth+3).map(n=>[n.className||n.id,n.scrollWidth,n.clientWidth]));
  assert.deepEqual(sizes,[]);
  await p.click('#skip');await p.waitForFunction(()=>!window.__slice.busy);
  assert.equal(await p.locator('#clash.on').count(),0);
  const checkPoint=await p.evaluate(()=>JSON.stringify(window.__slice.b));
  await p.click('#matchHubBtn');
  await p.click('dialog[open] [data-film-room]');
  const room=p.locator('dialog.film-room[open]');
  assert((await room.locator('[data-reel-play] option').count())>1);
  await room.locator('details summary').click();
  assert.match(await room.locator('details h4').first().textContent(),/WIN|LOSE/);
  assert.equal(await room.locator('details .dtotal b').first().textContent()==='–',false);
  await shot('film');
  await room.locator('[data-reel-watch]').click();
  await p.waitForSelector('dialog.snap-film[open] .film-ball');
  await p.click('[data-film-close]');
  await room.locator('details summary').click();
  for(const index of [0,1]){
   await room.locator('[data-reel-play]').selectOption({index});
   const name=await room.locator('[data-reel-play] option:checked').textContent();
   await room.locator('[data-reel-run]').click();
   const result=await room.locator('[data-reel-result]').innerText();
   assert(result.toLowerCase().includes(name.toLowerCase())&&!result.includes('undefined'));
  }
  assert(await room.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await shot('trial');
  await room.locator('[data-reel-close]').click();
  await p.click('#closeMatchHub');
  assert.equal(await p.evaluate(()=>JSON.stringify(window.__slice.b)),checkPoint);
  assert.deepEqual(errors,[]);
  console.log(width,'clock, pending timeout, paired running totals, verdict, skip and risk-free Film Room passed');
 }catch(err){await shot('duel-failed').catch(()=>{});console.error(errors.slice(0,2));throw err}
 finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{for(const width of [390,320,1280])await check(browser,width)}
 finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
