'use strict';

// v0.22: the web build installs and plays offline, and its security policy blocks nothing the game needs.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {stage,preview}=require('../tools/web-release');

const root=path.join(__dirname,'..');
(async()=>{
 const version=fs.readFileSync(path.join(root,'VERSION.txt'),'utf8').trim();
 assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes(`const VERSION='${version}'`),'sw.js is generated for the current version (run npm run build)');
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
 for(const icon of manifest.icons)assert.ok(fs.existsSync(path.join(root,icon.src)),`manifest icon ${icon.src} exists`);
 assert.equal(manifest.id,manifest.start_url);
 assert.ok(manifest.icons.some(icon=>icon.src==='assets/call-sheet-icon-512.png'&&icon.purpose.split(' ').includes('maskable')),
   'Android installs use the current Call Sheet mark');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'call-sheet-pwa-'));
 let server,browser;
 try{
  server=preview(stage(path.join(tmp,'site')));
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/`;
  browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
  // A shared Quick Battle link may be someone's first visit to the site.
  const first=await browser.newContext(),battle=await first.newPage();
  await battle.goto(base+'battle/');
  await battle.waitForSelector('#driveChallenges');
  await battle.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
  assert.equal(await battle.evaluate(async()=>(await navigator.serviceWorker.ready).scope),base,
    'a direct Quick Battle visit installs both games at the parent scope');
  await first.setOffline(true);
  await battle.goto(base+'battle/index.html?offline');
  assert.equal(await battle.locator('#driveChallenges').isVisible(),true);
  await battle.goto(base+'battle/?mode=drive&offline=1');
  await battle.waitForSelector('#challengeExit');
  assert.equal(await battle.evaluate(()=>window.__slice.b.challenge),'need_six','the featured drive loads on a shared offline link');
  assert.equal(await battle.inputValue('#liveTempo'),'preserve','the offline drive uses the same hurry-up start');
  await battle.click('#challengeExit');await battle.click('#challengeBack');
  assert.equal(battle.url(),base+'battle/?offline=1');
  await battle.reload();
  await battle.waitForSelector('#playOneDrive');
  assert.equal(await battle.locator('#challengeExit').count(),0,'reload after leaving a featured drive returns to the program menu');
  await battle.goto(base);
  await battle.waitForSelector('#titleNew');
  assert.equal(await battle.title(),`Call Sheet v${version}`);
  await first.close();
  const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage(),problems=[];
  await page.addInitScript(()=>{
    window.persistenceRequests=0;
    navigator.storage.persisted=async()=>false;
    navigator.storage.persist=async()=>{window.persistenceRequests++;return false};
  });
  page.on('pageerror',error=>problems.push(String(error)));
  page.on('console',message=>{if(message.type()==='error'||/Content Security Policy/i.test(message.text()))problems.push(`${message.text()} (${message.location().url})`)});
  page.on('requestfailed',request=>problems.push(`failed ${request.url()}`));
  await page.goto(base);
  assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'manifest.webmanifest');
  assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),/default-src 'self'/);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
  assert.ok(await page.evaluate(async v=>(await caches.keys()).includes(`call-sheet-${v}`),version),
    'the active worker installed this version');
  assert.equal(await page.evaluate(()=>window.persistenceRequests),0);
  // Play: a new dynasty, every piece of art, a week. Nothing may be blocked.
  await startNewDynasty(page);
  await page.evaluate(()=>window.__DL_TEST__.goToTab('gamelab'));await page.waitForTimeout(500);
  await page.evaluate(()=>window.__DL_TEST__.goToTab('dashboard'));
  assert.equal(await page.evaluate(()=>document.fonts.check('800 20px "Barlow Condensed"')),true,'the display font loaded under the policy');
  await page.waitForFunction(()=>window.DynastySessionStatus?.read().state==='saved',null,{timeout:60000});
  await page.waitForFunction(()=>window.persistenceRequests===1);
  await page.evaluate(()=>document.querySelector('#saveBrowser').click());
  await page.waitForFunction(()=>window.DynastySessionStatus.canReload());
  assert.equal(await page.evaluate(()=>window.persistenceRequests),1,'permission requested once despite repeat saves');
  // Visit Quick Battle over the same controlled origin; its route must not overwrite the Dynasty offline cache.
  await page.goto(base+'battle/');
  assert.equal(await page.title(),'Call Sheet','Quick Battle loads online on /battle/');
  assert.equal(await page.locator('#driveChallenges').isVisible(),true);
  await page.goto(base);
  await page.waitForSelector('#titleContinue:not([disabled])',{timeout:30000});
  assert.deepEqual(problems,[],'nothing was blocked or failed online');

  // Offline: reloading root serves Dynasty, and navigating to /battle/ serves Quick Battle (no cache-key collision).
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
  await context.setOffline(true);problems.length=0;
  await page.reload();await page.waitForSelector('#titleContinue:not([disabled])',{timeout:30000});
  assert.equal(await page.title(),`Call Sheet v${version}`,'offline root serves Dynasty HTML');
  assert.match(await page.locator('#titleContinueMeta').innerText(),/2027/,'the saved dynasty is offered offline');
  await page.click('#titleContinue');await page.locator('#app').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>window.persistenceRequests),0,'opening a saved dynasty does not trigger a permission request');
  // Check the mark the returning coach actually sees, including its decoded image.
  const brand=page.locator('.client-rail-logo');
  await brand.waitFor({state:'visible'});
  const rail=await brand.evaluate(async img=>{
   await img.decode();
   return {src:img.getAttribute('src'),alt:img.alt,width:img.naturalWidth,height:img.naturalHeight};
  });
  assert.deepEqual(rail,{src:'assets/call-sheet-icon-192.png',alt:'Call Sheet',width:192,height:192});
  const offlineArt=new Set(['assets/team-helmets-ink-atlas.webp',rail.src,...manifest.icons.map(icon=>icon.src)]);
  for(const src of offlineArt){
   assert.equal(await page.evaluate(async file=>!!(await caches.match(file)),src),true,`${src} was installed in the offline cache`);
   const loaded=await page.evaluate(src=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=src}),src);
   assert.equal(loaded,true,`${src} is served from the cache offline`);
  }
  await page.goto(base+'battle/');
  assert.equal(await page.title(),'Call Sheet','offline /battle/ serves Quick Battle HTML, not Dynasty');
  assert.equal(await page.locator('#driveChallenges').isVisible(),true,'Quick Battle renders offline');
  assert.deepEqual(problems,[],'nothing failed offline');
  await context.setOffline(false);
  await page.goto(base);
  await page.click('#titleOptions');
  await page.waitForFunction(()=>document.querySelector('#storageUsage')?.textContent.includes('best-effort'));
  await page.click('#titleOptionsPanel [data-title-back]');
  await page.click('#titleContinue');
  await page.waitForSelector('#app:not([hidden])');
  await page.evaluate(()=>{
    window.__DL_TEST__.setAutosave(false);
    document.querySelector('#teamTrainingFocus').dispatchEvent(new Event('change',{bubbles:true}));
  });
  await page.waitForFunction(()=>window.DynastySessionStatus.read().state==='unsaved');
  const second=await context.newPage();
  await second.setViewportSize({width:320,height:700});
  await second.goto(base);
  await second.waitForSelector('#titleContinue:not([disabled])');
  const workerPath=path.join(tmp,'site','sw.js');
  const worker=fs.readFileSync(workerPath,'utf8');
  fs.writeFileSync(workerPath,worker.replace(`const VERSION='${version}'`,"const VERSION='99.1.0'"));
  await second.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
  const banner='#pwaUpdateBanner';
  await second.waitForSelector(banner);
  await page.waitForSelector(banner,{state:'attached'});
  assert.equal(await page.locator(banner).isVisible(),false,'an update cannot cover an active dynasty');
  assert.ok(await second.locator(banner).evaluate(el=>el.getBoundingClientRect().right<=innerWidth &&
    [...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)),'phone update controls fit');
  await second.click('.pwa-update-later');
  assert.equal(await second.locator(banner).count(),0);
  await page.evaluate(()=>document.querySelector('#newUniverse').click());
  await page.click('.pwa-update-reload');
  assert.match(await page.locator(banner).innerText(),/finish saving/i);
  // Later applies only to the offered release. A superseding update must
  // replace the waiting worker in both tabs, even if one dismissed the old one.
  fs.writeFileSync(workerPath,worker.replace(`const VERSION='${version}'`,"const VERSION='99.1.1'"));
  await second.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
  await second.waitForSelector(banner);
  await Promise.all([second.waitForEvent('load'),second.click('.pwa-update-reload')]);
  await second.waitForSelector('#titleContinue:not([disabled])');
  assert.ok(await second.evaluate(async()=>(await caches.keys()).includes('call-sheet-99.1.1')));
  await page.waitForSelector(banner,{state:'detached'});
  assert.equal(await page.evaluate(()=>window.DynastySessionStatus.read().state),'unsaved','other tabs keep their progress');
  await second.close();
  assert.deepEqual(problems,[]);
  console.log(`PWA browser test passed (v${version}: installs, policy clean, plays offline, route-separated / and /battle/)`);
 }finally{await browser?.close();server?.close();fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(error=>{console.error(error);process.exit(1)});
