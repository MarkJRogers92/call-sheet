'use strict';
// A disposable dynasty exercises the real display and save paths. Only the
// signing queue and the championship are fixtures. No season result is edited.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url'),{startNewDynasty}=require('./helpers/start-new-dynasty');
const {clickShellUtility}=require('./helpers/client-shell');

(async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),at=html.lastIndexOf('loadSchools().then(');
 assert.ok(at>0);
 const patched=html.slice(0,at)+'window.__showCheck={get universe(){return universe},renderSigningDay};'+html.slice(at);
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:patched}));
  const snap=async key=>{
   const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   if(process.env.CARD_SHOTS)await page.screenshot({path:path.join(process.env.CARD_SHOTS,page.viewportSize().width+'-'+key+'.jpg'),quality:90});
   assert.ok(extra<=1,key+' is wider than the screen by '+extra+'px at '+page.viewportSize().width);
  };
  const go=async id=>{
   await page.evaluate(id=>document.querySelector('#clientRail [data-client-tab="'+id+'"]').click(),id);
   await page.waitForSelector('#'+id+'.active');await page.evaluate(()=>window.scrollTo(0,0));
  };
  await page.goto(testPageURL());
  await startNewDynasty(page,{cardGame:true,staffRecruiting:true});
  await page.evaluate(()=>window.__DL_TEST__.setAutosave(false));
  await page.waitForSelector('#dashboard .broadcast-stands svg');
  const rng=()=>page.evaluate(()=>window.__DL_TEST__.preseasonDebug().rng);
  const before=await rng();
  for(const [width,height] of [[390,844],[768,1024],[1536,864],[1280,800],[320,740]]){
   await page.setViewportSize({width,height});await go('dashboard');
   await snap('home');
   await go('roster');
   await page.selectOption('[data-roster-group]','starter');
   const faces=page.locator('#rosterCards .cs-mini:not([hidden]) .roster-likeness canvas');
   const visible=faces.first();await visible.waitFor();
   assert.ok(await faces.count()>10,'expected a starting lineup');
   assert.ok(await faces.evaluateAll(rows=>rows.every(c=>c.dataset.portraitPainted==='1'&&c.getBoundingClientRect().width>0)),'each displayed starter has a painted face');
   await snap('portraits');
   assert.equal(await visible.evaluate(c=>c.parentElement.querySelector('svg')?.getBoundingClientRect().width),0,'a painted face needs no second jersey number');
   if(width===390){
    await page.locator('#rosterCards [data-card-player]:visible').first().tap();await page.waitForSelector('#playerDialog[open]');await snap('player');
    await page.locator('#playerDialog .dialog-close').tap();
   }
   console.log('PASS weekly hub and starters at '+width);
  }
  assert.equal(await rng(),before,'browsing players and venues consumes no game RNG');
  await page.setViewportSize({width:390,height:844});await go('dashboard');
  const normal=await page.evaluate(()=>{
   const mast=document.querySelector('#dashboard .program-masthead');
   const normal={name:mast.querySelector('#teamName').textContent,venue:mast.querySelector('.broadcast-stands').innerHTML};
   mast.querySelector('#teamName').textContent='Northwestern Metropolitan University of the Lakes';
   mast.querySelector('.broadcast-stands').innerHTML=window.DynastyVenue.render({id:95,colors:['#ffff00','#22ffaa'],prefix:'highContrast',night:false});
   document.documentElement.style.fontSize='125%';return normal;
  });
  await snap('large-text');
  const focus=page.locator('#programDetails summary').first();
  await focus.focus();await page.keyboard.press('Enter');await page.waitForSelector('#programDetails[open]');
  await page.keyboard.press('Enter');await page.waitForSelector('#programDetails:not([open])');
  await page.evaluate(()=>{
   const team={...window.__DL_TEST__.selected(),w:15,l:0,name:'Northwestern Metropolitan University of the Lakes',primary:'#ffea00',secondary:'#00ff88'};
   window.DynastyCeremonies.show({kind:'national',year:2038,key:'2038-national',team});
  });
  await page.waitForSelector('.ceremony .cer-stands svg');await snap('champions');
  assert.equal(await page.locator('.ceremony .cer-card').evaluate(el=>el.scrollHeight<=el.clientHeight+1||getComputedStyle(el).overflowY==='auto'),true);
  await page.keyboard.press('Escape');await page.waitForSelector('.ceremony',{state:'detached'});
  assert.equal(await page.locator('.hud-pause.is-open').count(),0,'dismissing a trophy must not open Pause');
  assert.ok(await focus.evaluate(el=>el===document.activeElement),'focus returns to the original control');
  await page.evaluate(()=>{
   const team=window.__DL_TEST__.selected();
   for(const [i,kind] of ['conference','bowl','rivalry'].entries()){
    window.DynastyCeremonies.show({kind,year:2039,key:'2039-'+i,team,label:'Lakeside Bowl',score:[20,17]});
   }
  });
  const ceremony=page.getByRole('dialog',{name:'Conference Champions'});
  await ceremony.waitFor();
  await page.keyboard.press('Tab');
  assert.ok(await ceremony.locator('[data-ceremony-skip]').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Enter');await page.waitForSelector('.ceremony',{state:'detached'});
  assert.ok(await focus.evaluate(el=>el===document.activeElement));
  assert.equal(await rng(),before);await page.evaluate(original=>{
   document.documentElement.style.removeProperty('font-size');
   document.querySelector('#teamName').textContent=original.name;
   document.querySelector('#dashboard .broadcast-stands').innerHTML=original.venue;
  },normal);
  await go('recruiting');
  const queue=await page.evaluate(()=>{
   const q=window.__showCheck,u=q.universe,home=window.__DL_TEST__.selected();
   const opponent=u.teams.find(t=>t.id!==home.id);
   u.signingDay={year:u.year,revealed:0,board:u.recruits.slice(0,4).map((r,i)=>({recruitId:r.id,name:r.name,stars:r.stars,pos:r.pos,from:home.name,challenger:opponent.name,flipped:i===2}))};
   q.renderSigningDay();return u.signingDay.board;
  });
  const desk=page.locator('#announcementDesk');await desk.tap();
  const next=page.locator('[data-signing="next"]');await next.tap();await next.tap();
  const rows=page.locator('.signing-row');
  assert.equal(await rows.count(),2);assert.ok(!(await page.innerText('.signing-board')).includes(queue[2].name));
  await page.locator('#signingDay').evaluate(el=>el.scrollIntoView({block:'center'}));
  await snap('signing');
  await clickShellUtility(page,'#saveBrowser');
  await page.waitForFunction(()=>/^Saved/.test(document.querySelector('#saveStatus').textContent),null,{timeout:120000});
  await page.reload();await page.click('#titleContinue');await page.waitForSelector('#app:not([hidden])');
  await go('recruiting');
  await page.waitForFunction(()=>document.querySelector('#announcementDesk')?.offsetWidth||document.querySelector('[data-signing="next"]')?.offsetWidth);
  if(await desk.isVisible())await desk.tap();
  await next.waitFor();
  const resumed=await page.evaluate(()=>window.__showCheck.universe.signingDay);
  assert.equal(resumed.revealed,2);assert.deepEqual(resumed.board,queue);
  await page.locator('[data-signing="all"]').tap();assert.equal(await rows.count(),4);
  assert.match(await page.innerText('.signing-board'),/flips to/);
  assert.equal(await page.locator('[data-signing]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS keyboard, touch, 125% root size, long name, bright colors, championship, signing checkpoint and skip');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
