'use strict';
// A real dynasty in a temporary browser profile, followed by a recorded title
// game and a dated season fixture so we can check the older museum links.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core'),{chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url'),{startNewDynasty}=require('./helpers/start-new-dynasty');
const {clickShellUtility,openBlock}=require('./helpers/client-shell');

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(65000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const snap=async name=>{
  if(process.env.CARD_SHOTS)await page.screenshot({path:path.join(process.env.CARD_SHOTS,page.viewportSize().width+'-'+name+'.jpg'),quality:90});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.ok(overflow<=1,name+' overflowed by '+overflow);
 };
 const go=async id=>{
  await page.evaluate(id=>window.__DL_TEST__.goToTab(id),id);
  await page.waitForSelector('#'+id+'.active');
 };
 const pin=async selector=>{await openBlock(page,selector);await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'center'}))};
 const save=async()=>{
  await clickShellUtility(page,'#saveBrowser');
  await page.waitForFunction(()=>/^Saved/.test(document.querySelector('#saveStatus').textContent),null,{timeout:120000});
  await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');
  await page.waitForSelector('#app:not([hidden])');
 };
 try{
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),at=html.lastIndexOf('loadSchools().then(');
  assert.ok(at>0);
  const patched=html.slice(0,at)+'window.__campus={get u(){return universe},selected,render,gameSim,T,nilRemaining,refreshTeamOptions};'+html.slice(at);
  await page.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:patched}));
  await page.goto(testPageURL());await startNewDynasty(page,{cardGame:true,staffRecruiting:true});
  await page.evaluate(()=>window.__DL_TEST__.setAutosave(false));
  await go('program');await openBlock(page,'.ph-kit');
  const original=await page.evaluate(()=>{
   const t=window.__campus.selected();return {id:t.id,colors:[t.primary,t.secondary],nil:window.__campus.nilRemaining(t),rng:window.__DL_TEST__.preseasonDebug().rng};
  });
  const editor=page.locator('#programHeritage details');
  await editor.locator('summary').tap();
  for(const [key,val] of Object.entries({stadium:'The Copper Bowl',code:'OWL',primary:'#73273c',secondary:'#ffc850'}))await editor.locator('[name="'+key+'"]').fill(val);
  for(const [key,val] of Object.entries({helmet:'trim',stripe:'double',crowd:'whiteout'}))await editor.locator('[name="'+key+'"]').selectOption(val);
  assert.deepEqual(await page.evaluate(()=>[window.__campus.selected().primary,window.__campus.selected().secondary]),original.colors);
  await pin('#programHeritage');await snap('kit');
  await editor.locator('button[type=submit]').tap();
  assert.equal(await page.locator('.ph-plaque h3').textContent(),'The Copper Bowl');
  assert.equal(await page.evaluate(()=>window.DynastyProgramBranding.brandFor(window.__campus.selected().id).primary),'#73273c');
  await openBlock(page,'[data-fb-pledge=capital]');
  await page.locator('[data-fb-pledge=capital]').tap();
  assert.equal(await page.locator('[data-fb-pledge]').count(),0);
  await page.locator('[data-fb-divert="2"]').tap();await page.locator('[data-fb-start=stadium]').tap();
  await page.locator('[data-fb-fund]:not([data-fb-units])').first().tap();
  await page.locator('[data-fb-operate=support]').tap();
  const info=()=>page.evaluate(()=>{
   const t=window.__campus.selected(),F=window.DynastyFacilities;
   return {identity:t.identity,program:t.id,plan:F.operation(t)?.id,project:F.projectFor(t,'stadium'),pledge:t.facilityPlan.pledge,nil:window.__campus.nilRemaining(t)};
  });
  const before=await info();assert.equal(before.project.paid,4);assert.equal(before.pledge.funded,true);assert.equal(before.plan,'support');
  assert.equal(before.nil,original.nil-4);assert.equal(before.identity.helmet,'trim');
  assert.equal(await page.evaluate(()=>window.__DL_TEST__.preseasonDebug().rng),original.rng);
  await pin('.fb-tracks');await snap('construction');
  await save();await go('program');assert.deepEqual(await info(),before);
  for(const width of [320,1280]){
   await page.setViewportSize({width,height:width>600?800:740});
   await pin('#programHeritage');await snap('kit');
   await pin('.fb-factions');await snap('boosters');
  }
  console.log('PASS uniform preview, limited gift, facilities, NIL and exact reload at 320, 390 and 1280');
  await go('dashboard');
  while(await page.locator('#weeklyDecisions [data-decision]').count())await page.locator('#weeklyDecisions [data-decision]').first().click();
  await page.evaluate(()=>{
   const h=window.__callSheetDynasty,launch=h.launch;
   h.launch=()=>{const c=launch();return {...c,seenHelp:true,settings:{...c.settings,mode:'snap',control:'both',guidedDrivePending:false,fast:true,motion:'instant',sheetView:'quick'}}};
  });
  await openBlock(page,'#broadcastFeature [data-coach-cards]');await page.click('#broadcastFeature [data-coach-cards]');
  const f=await(await page.waitForSelector('#cardGameDay iframe')).contentFrame();
  await f.waitForSelector('#gotIt, #skipWalkout, [data-snap-hint]');
  if(await f.$('#gotIt'))await f.click('#gotIt');
  await f.waitForSelector('#skipWalkout, [data-snap-hint]');
  if(await f.$('#skipWalkout'))await f.click('#skipWalkout');
  await f.waitForFunction(()=>window.__slice.req&&!window.__slice.busy);
  const worn=await f.evaluate(()=>{
   const {b}=window.__slice,card=document.querySelector('.pl[data-side="'+b.user+'"] .pc');
   return [b.teams[b.user].short,card.dataset.stripe,card.style.getPropertyValue('--helmet')];
  });
  assert.deepEqual(worn,['OWL','double','#ffc850']);
  await snap('home-uniform');
  console.log('PASS scoreboard, helmet and sleeve treatment reached the embedded field');
  await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');await page.waitForSelector('#app:not([hidden])');
  await page.evaluate(()=>window.__DL_TEST__.setAutosave(false));
  const final=await page.evaluate(()=>{
   const {u,selected,gameSim,T,render}=window.__campus,a=selected(),b=u.teams.find(t=>t.id!==a.id);
   const game=gameSim(a,b,true,false,{week:17,label:'National Championship'});
   const winner=T(game.winner),other=winner===a?b:a,coach=winner.staff.HC,star=winner.roster[0],year=u.year-8;
   const record=u.gameArchive.find(x=>x.id===game.gameId);record.season=year;
   u.history.unshift({type:'season',year,championId:winner.id,champion:winner.name,runnerUp:other.name,runnerUpId:other.id,
    records:[winner,other].map(t=>({schoolId:t.id,name:t.name,w:t===winner?15:13,l:t===winner?0:2}))});
   coach.seasons??=[];coach.seasons.push({year,role:'Head Coach',schoolName:winner.name,schoolId:winner.id,wins:15,losses:0,nationalTitle:true});
   u.awards[year]=[{name:'National Player of the Year',team:winner.name,pos:star.pos,playerId:star.id,playerName:star.name}];
   u.mode='commissioner';window.__campus.refreshTeamOptions(winner.name);render();
   return{school:winner.name,id:winner.id,game:game.gameId,other:other.name,coach:coach.name,player:star.name,year};
  });
  await go('program');
  await openBlock(page,'#editName');
  await page.fill('#editName','Lakefront College');await page.click('#applyProgramEdit');
  await save();await go('program');
  await page.setViewportSize({width:390,height:844});
  const museum=page.locator('#trophyCase');
  await openBlock(page,'#trophyCase');
  await museum.locator('[data-tc=national]').tap();
  const details=museum.locator('[data-tc-detail]');
  const text=await details.innerText();
  assert.ok(text.includes(final.school)&&text.includes(final.other)&&text.includes('15-0')&&text.includes(final.player)&&text.includes(final.coach),text);
  assert.ok((await museum.locator('[data-tc-team]').innerText()).includes('Lakefront College'));
  if(await details.locator('[data-tc-load]').count()){
   await details.locator('[data-tc-load]').tap();
   await details.locator('[data-tc-load]').waitFor({state:'detached'});
   console.log('PASS deferred game archive fetched after reload');
  }
  assert.ok(await details.locator('[data-tc-game]').count(),await details.innerText());
  assert.equal(await details.locator('[data-tc-game]').first().getAttribute('data-tc-game'),final.game);
  const book=museum.locator('.tc-book');
  await book.locator('summary').tap();
  const record=book.locator('[data-tc-record]').first();
  assert((await record.innerText()).includes(final.school));
  await pin('#trophyCase .tc-book');await snap('records');
  await record.tap();await page.waitForSelector('#gameDialog[open]');
  assert((await page.locator('#gameDialog').innerText()).includes(final.school));
  await page.keyboard.press('Escape');await page.waitForSelector('#gameDialog[open]',{state:'detached'});
  await book.locator('summary').tap();
  await pin('#trophyCase');await snap('museum');
  for(const [link,dialog,name] of [['coach','#coachDialog',final.coach],['opponent','#programPeek',final.other],['player','#playerDialog',final.player],['game','#gameDialog',final.school]]){
   console.log('Checking museum link',link);await details.locator('[data-tc-'+link+']').first().tap({timeout:8000});
   const modal=page.locator(dialog+'[open]');await modal.waitFor({timeout:8000});
   const content=await modal.innerText();assert.ok(content.includes(name),link+' '+content.slice(0,180));
   await page.keyboard.press('Escape');await modal.waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>window.__campus.selected().id),final.id);
  }
  await page.setViewportSize({width:1280,height:800});await pin('#trophyCase');await snap('museum');
  assert.deepEqual(errors,[]);
  console.log('PASS eight-year title after commissioner rename, original score, season, opponent, coach, player and box score');
 }catch(e){console.error('Page errors',errors.slice(0,3));await snap('campus-failure').catch(()=>{});throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
