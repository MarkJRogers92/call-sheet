'use strict';
// Compare local standalone builds in alternating order, with a new browser
// context per run. The frame sample covers drawing an interactive practice
// drill. No real saves, network, extensions or main browser profile are used.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const os=require('node:os'),zlib=require('node:zlib');
const {chromium}=require('playwright-core'),{chromiumPath}=require('../tests/helpers/chromium-path');
const rounds=Number(process.env.ROUNDS||3),width=Number(process.env.WIDTH||390);
if(!Number.isInteger(rounds)||rounds<1||rounds>20||!(width>=300&&width<=3000))throw Error('Choose 1–20 rounds and a width from 300 to 3000.');
const builds=(process.argv.length>2?process.argv.slice(2):['.']).map(dir=>{
 const html=fs.readFileSync(path.join(dir,'index.html')),version=fs.readFileSync(path.join(dir,'VERSION.txt'),'utf8').trim();
 return {version,url:pathToFileURL(path.resolve(dir,'index.html')).href,bytes:html.length,gzip:zlib.gzipSync(html).length};
});
const roundMs=x=>Math.round(x*10)/10;
const pct=(arr,p)=>[...arr].sort((a,b)=>a-b)[Math.round((arr.length-1)*p)];
async function measure(browser,build,iteration){
 const page=await browser.newPage({viewport:{width,height:width>800?800:844},hasTouch:width<700,reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(120000);
 const observed=async()=>{
  const metrics=(await dev.send('Performance.getMetrics')).metrics;
  const read=name=>metrics.find(m=>m.name===name)?.value??null;
  return {heapBytes:read('JSHeapUsedSize'),nodes:read('Nodes'),layouts:read('LayoutCount')};
 };
 const dev=await page.context().newCDPSession(page);
 try{
  await dev.send('Performance.enable');
  await page.goto(build.url,{waitUntil:'load'});
  await page.locator('#titlePractice').waitFor();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  const timings=await page.evaluate(()=>{
   const nav=performance.getEntriesByType('navigation')[0];return{ready:performance.now(),dom:nav.domContentLoadedEventEnd,load:nav.loadEventEnd,firstPaint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null};
  });
  const title=await observed();
  const start=Date.now();await page.click('#titlePractice');
  const frame=await (await page.waitForSelector('#quickBattleHost iframe')).contentFrame();
  await frame.locator('.pf-choices button').first().waitFor();
  const practiceReadyMs=Date.now()-start;
  await frame.locator('.pf-choices button').first().click();
  await frame.evaluate(()=>{
   window.sampleFrames=new Promise(resolve=>{
    const deltas=[];let previous=0;
    function draw(t){
     if(previous)deltas.push(t-previous);previous=t;
     if(deltas.length>=75)resolve(deltas);else requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
   });
  });
  await frame.click('#practiceSnap');
  const gaps=await frame.evaluate(()=>window.sampleFrames);
  await frame.waitForSelector('#practiceRetry');
  const practice=await observed();
  if(errors.length)throw Error(errors.join(', '));
  const report={version:build.version,iteration,width,bytes:build.bytes,gzip:build.gzip,load1min:os.loadavg()[0],timings,practiceReadyMs,title,practice,
    frame:{sample:gaps.length,p50:roundMs(pct(gaps,.5)),p95:roundMs(pct(gaps,.95)),max:roundMs(Math.max(...gaps)),over33:gaps.filter(m=>m>33.5).length}};
  console.log(JSON.stringify(report));
 }finally{await page.context().close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{for(let r=0;r<rounds;r++)for(const build of r%2?[...builds].reverse():builds)await measure(browser,build,r+1)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
