'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url'),{clickShellUtility,openBlock}=require('./helpers/client-shell');

async function frame(page,name,selector){
 await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'center'}));
 const extra=await page.evaluate(()=>Math.max(...[document.documentElement,document.querySelector('#dynastySetup')].map(el=>el.scrollWidth-el.clientWidth)));
 assert.ok(extra<2,name+' extends '+extra+'px beyond viewport');
 if(process.env.CARD_SHOTS)await page.screenshot({path:path.join(process.env.CARD_SHOTS,`${page.viewportSize().width}-${name}.jpg`),quality:90});
}
async function workshop(page,custom){
 await page.click('[data-league-enable]');
 await page.selectOption('#leagueConferenceCount','12');
 await page.selectOption('#leagueConferenceGames','7');
 await page.fill('#leagueSeed','RUN-2027');assert.ok(await page.isDisabled('#setupContinue'));
 await page.click('[data-league-generate]');
 assert.ok(await page.isEnabled('#setupContinue'));
 if(!custom){await frame(page,'seed','#leagueSeed');return}
 const school=page.locator('[data-league-school-row="1"]');
 const field=k=>school.locator(`[data-league-field="${k}"]`);
 const name=await field('name').inputValue();
 await page.fill('#leagueFind',name);
 assert.equal(await page.innerText('#leagueMatches'),'1 school');
 await frame(page,'league', '[data-league-school-row="1"]');
 const original=await field('conference').inputValue();
 const alternative=await field('conference').evaluate(el=>[...el.options].find(o=>!o.selected).value);
 await field('conference').selectOption(alternative);
 assert.ok(await page.isDisabled('#setupContinue'));
 assert.match(await page.innerText('.league-errors'),/schools|conference|rival/i);
 await field('conference').selectOption(original);
 assert.ok(await page.isEnabled('#setupContinue'));
 const rival=await field('rivalId').evaluate(el=>[...el.options].find(o=>!o.selected&&!o.disabled).value);
 await field('rivalId').selectOption(rival);
 await field('primary').evaluate(el=>{el.value='#296432';el.dispatchEvent(new Event('change',{bubbles:true}))});
 assert.equal(await field('primary').inputValue(),'#296432');
 await field('name').fill('Copper Bay');await field('name').press('Enter');
 await page.fill('#leagueFind','Copper Bay');
 assert.equal(await field('name').inputValue(),'Copper Bay');
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('[data-league-export]')]);
 const buffer=fs.readFileSync(await download.path()),copy=JSON.parse(buffer),row=copy.schools.find(s=>s.id===1);
 assert.equal(row.name,'Copper Bay');assert.equal(row.rivalId,Number(rival));
 assert.equal(copy.schools.find(s=>s.id===Number(rival)).rivalId,1);
 await page.click('.league-template-io summary');
 copy.schools.pop();
 await page.fill('#leagueTemplateJSON',JSON.stringify(copy));await page.click('[data-league-import]');
 assert.match(await page.textContent('#setupStatus'),/exactly 120/);
 assert.equal(await field('name').inputValue(),'Copper Bay');
 await page.click('[data-league-generate]');
 assert.equal(await field('name').inputValue(),name);
 await page.setInputFiles('#leagueImportFile',{name:'league.json',mimeType:'application/json',buffer});
 await page.waitForFunction(()=>document.querySelector('[data-league-school="1"][data-league-field=name]')?.value==='Copper Bay');
 assert.ok(await page.isEnabled('#setupContinue'));
}
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),at=html.lastIndexOf('loadSchools().then(');
 assert.ok(at>0);
 const patched=html.slice(0,at)+'window.__career={get u(){return universe},selected,archiveSeason,makeOffseasonState,advanceOffseasonPhase,autoTarget,render};'+html.slice(at);
 try{
  for(const [width,id,world] of [[320,'death-penalty','custom'],[390,'fallen-giant','seed'],[1280,'mercenary'],[390,'underdog']]){
   const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,420))});
   await page.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:patched}));
   await page.goto(testPageURL());await page.waitForFunction(()=>document.querySelector('#titleTeam')?.options.length===120);
   await page.click('#titleNew');await page.click('#setupContinue');await page.fill('#setupCoachName','Jordan Rivers');
   for(let i=0;i<3;i++)await page.click('#setupContinue');
   await page.click(`label:has([name=scenario][value="${id}"])`);
   await frame(page,'setup-'+id,'.setup-long-careers');
   if(world)await workshop(page,world==='custom');
   await page.click('#setupContinue');
   await page.locator('#setupContinue:enabled').waitFor({timeout:90000});
   await frame(page,'briefing-'+id,`#setupContent [data-career-challenge="${id}"]`);
   await page.click('#setupContinue');await page.click('#setupContinue');
   await page.waitForSelector('#app:not([hidden])',{timeout:120000});
   const state=()=>page.evaluate(()=>{
    const {u,selected}=window.__career,t=selected(),w=u.leagueTemplate;
    return {id:t.id,coach:t.staff.HC.id,name:t.staff.HC.name,challenge:u.careerChallenge,prestige:t.prestige,
      week:u.week,mode:u.mode,plan:window.DynastyFacilities.operation(t)?.id,phase:u.phase,roster:t.roster.length,
      seed:w?.seed,school:u.teams.find(s=>s.id===1).name,conf:t.schedule.filter(g=>g.conf).length,
      targets:u.recruits.filter(r=>r.targeted).map(r=>r.stars).sort()};
   });
   const start=await state();assert.equal(start.mode,'dynasty');assert.equal(start.challenge.id,id);
   if(world){assert.equal(start.seed,'RUN-2027');assert.equal(start.conf,7)}
   if(world==='custom')assert.equal(start.school,'Copper Bay');
   if(id==='fallen-giant')assert.equal(start.prestige,55);
   if(id==='death-penalty')assert.ok(start.challenge.departed>=20);
   await page.evaluate(()=>window.__DL_TEST__.setAutosave(false));
   await page.click('#hubAdvance');await page.waitForFunction(()=>window.__career.u.phase==='regular');
   await frame(page,id,'#careerChallenge [data-career-challenge]');
   if(id==='mercenary'){
    // Supply only the title result. Let real history, job offers and the hiring UI handle the move.
    await page.evaluate(()=>{
     const {u,selected,archiveSeason,makeOffseasonState,advanceOffseasonPhase,render}=window.__career,t=selected();
     u.champion=t.name;t.w=14;t.l=1;u.awards[u.year]=[];u.phase='complete';u.week=12;
     u.offseason=makeOffseasonState(u.year,'review');archiveSeason();
     if(!advanceOffseasonPhase())throw Error('No season review');render();
     window.__DL_TEST__.goToTab('program');
    });
    await page.locator('#careerPost [data-post]').first().click();
    await page.waitForSelector('#dashboard.active');
   }else{
    await page.evaluate(()=>window.__DL_TEST__.goToTab('program'));
    await openBlock(page,'[data-fb-operate=support]');await page.locator('[data-fb-operate=support]').tap();
    if(id==='underdog')await page.evaluate(()=>window.__career.autoTarget());
   }
   const result=await state();
   if(id==='mercenary'){
    assert.notEqual(result.id,start.id);assert.equal(result.coach,start.coach);assert.equal(result.name,'Jordan Rivers');
    assert.deepEqual(result.challenge.titles.map(t=>t.schoolId),[start.id]);
   }else assert.equal(result.plan,'support');
   if(id==='underdog'){assert.equal(result.targets.length,20);assert.ok(result.targets.every(x=>x>=1&&x<=3))}
   await clickShellUtility(page,'#saveBrowser');
   await page.waitForFunction(()=>/^Saved/.test(document.querySelector('#saveStatus').textContent),null,{timeout:120000});
   await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');await page.waitForSelector('#app:not([hidden])');
   assert.deepEqual(await state(),result);assert.deepEqual(errors,[]);await page.close();
   console.log('PASS',width,id,world||'standard','setup, decision, reload');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
