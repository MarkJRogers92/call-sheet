'use strict';
// Set up the decision point with season tools, then use only real offer buttons and saves.
const {openBlock}=require('./helpers/client-shell');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url'),{startNewDynasty}=require('./helpers/start-new-dynasty');
const {clickShellUtility}=require('./helpers/client-shell');
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),at=html.lastIndexOf('loadSchools().then(');
 assert.ok(at>0);
 const patched=html.slice(0,at)+'window.__office={get u(){return universe},selected,makeOffseasonState,advanceOffseasonPhase,postTerms,teamById,render,nilRemaining,openCoordinatorRetention};'+html.slice(at);
 try{
  for(const [width,action] of [[390,'open'],[1280,'move']]){
   const page=await browser.newPage({viewport:{width,height:845},hasTouch:true,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,620))});
   await page.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:patched}));
   await page.goto(testPageURL());await startNewDynasty(page,{cardGame:true,staffRecruiting:true});
   const fixture=await page.evaluate(()=>{
    window.__DL_TEST__.setAutosave(false);
    const {u,selected,makeOffseasonState,advanceOffseasonPhase,postTerms,teamById,render,nilRemaining}=window.__office,t=selected();
    t.prestige=40;t.w=11;t.l=1;t.adminConfidence=75;
    u.phase='complete';u.week=12;u.offseason=makeOffseasonState(u.year,'review');
    if(!advanceOffseasonPhase())throw Error('No season review');
    const next=teamById(u.careerInvitations.offers[0].schoolId),terms=postTerms(next,false);
    const F=window.DynastyFacilities;F.state(t).fund=8;F.startProject(t,'stadium');
    window.DynastyCardGameDay.enable();const cs=u.callSheet;
    cs.games=4;cs.coachPath=['off','zone'];cs.playbook.mastery={inside_zone:23};cs.rewardPacks=[{year:u.year,key:'signing:'+u.year,cards:['inside_zone']}];cs.programPackKeys=['signing:'+u.year];
    render();window.__DL_TEST__.goToTab('program');
    return {id:t.id,year:u.year,school:t.name,next:next.id,terms,funds:nilRemaining(t),project:F.projectFor(t,'stadium')};
   });
   await openBlock(page,'#careerContract [data-sign-contract=open]');
   assert.ok(fixture.project);
   const buttons=page.locator('#careerPost [data-post]');
   const quote=await buttons.first().innerText();assert.ok(quote.includes('$2M buyout')&&quote.includes(fixture.terms.confidence+'/100'),quote);
   await page.locator('#careerContract').evaluate(el=>el.scrollIntoView({block:'center'}));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(process.env.CARD_SHOTS)await page.screenshot({path:path.join(process.env.CARD_SHOTS,width+'-terms.jpg'),quality:90});
   let assistant=null;
   if(action==='open')await page.tap('#careerContract [data-sign-contract=open]');
   else{
    await openBlock(page,'#careerPost [data-post]');
    const choice=page.locator(`#careerPost [data-post-assistant="${fixture.next}"]`);
    assert.equal(await choice.count(),1,'the invitation offers an affordable coordinator');
    assert.equal(await choice.inputValue(),'','the new staff stays unless a carry is requested');
    [assistant]=await choice.selectOption({index:1});
    await buttons.first().click();
   }
   // Changing employers returns to the new dashboard. Revisit Program to check its live offers.
   if(action==='move'){
    await page.waitForSelector('#dashboard.active');
    await page.evaluate(()=>window.__DL_TEST__.goToTab('program'));
    await page.waitForSelector('#program.active');
   }
   assert.equal(await buttons.count(),0);assert.equal(await page.locator('#careerContract [data-sign-contract]').count(),0);
   const check=()=>page.evaluate(id=>{
    const {u,selected,teamById,nilRemaining}=window.__office,c=u.callSheet,t=selected(),old=teamById(id);
    return {staff:[t.staff.OC.id,t.staff.DC.id],former:[old.staff.OC.id,old.staff.DC.id],id:t.id,book:c.schoolId,mastery:c.playbook.mastery?.inside_zone||0,previous:c.ai?.[id]?.mastery?.inside_zone||0,
     project:window.DynastyFacilities.projectFor(old,'stadium'),nil:nilRemaining(old),skills:c.coachPath,packs:c.rewardPacks?.length||0,deal:u.tenure.contract,
     confidence:t.adminConfidence,moves:u.careerHistory?.length||0};
   },fixture.id);
   const after=await check();
   assert.deepEqual(after.project,fixture.project);assert.equal(after.nil,fixture.funds);
   assert.deepEqual(after.skills,['off','zone']);assert.equal(after.id,after.book);
   if(action==='open'){
    assert.equal(after.id,fixture.id);assert.equal(after.deal.kind,'open');assert.equal(after.deal.until,fixture.year+2);
    assert.equal(after.mastery,23);assert.equal(after.packs,1);assert.equal(after.moves,0);
   }else{
    assert.ok(assistant&&after.staff.includes(assistant)&&!after.former.includes(assistant),'the chosen assistant follows just once');
    assert.equal(after.id,fixture.next);assert.equal(after.confidence,fixture.terms.confidence);
    assert.equal(after.previous,23);assert.notEqual(after.mastery,23);assert.equal(after.packs,0);assert.equal(after.moves,1);
   }
   await clickShellUtility(page,'#saveBrowser');
   await page.waitForFunction(()=>/^Saved/.test(document.querySelector('#saveStatus').textContent),null,{timeout:120000});
   await page.reload({waitUntil:'domcontentloaded'});await page.click('#titleContinue');await page.waitForSelector('#app:not([hidden])');
   assert.deepEqual(await check(),after);

   // A player and a coordinator can both be at risk. Exercise both versions
   // of the same departures screen without depending on a random job offer.
   await page.evaluate(()=>{
    const {u,makeOffseasonState,render}=window.__office;
    window.__DL_TEST__.setAutosave(false);
    u.phase='complete';
    u.offseason=makeOffseasonState(u.year,'departures',['review']);
    u.offseasonStops={year:u.year,seen:{departures:true},open:'departures'};
    window.__DL_TEST__.departuresRiskFixture();
    render();window.__DL_TEST__.goToTab('dashboard');
   });
   const stop=page.locator('#offseasonStop'),actions=stop.locator(':scope > .button-row');
   await stop.locator('.retention-desk').waitFor({state:'visible'});
   assert.equal(await actions.locator('button').count(),2);
   assert.equal(await actions.locator('[data-stop-coordinator]').count(),0);
   const outside=await page.evaluate(()=>{
    const {u,selected,openCoordinatorRetention,render}=window.__office,t=selected();
    for(const slot of ['OC','DC','RC'])for(const buyer of u.teams){
     const offer=openCoordinatorRetention(t,slot,buyer);
     if(offer){render();return {id:offer.id,name:t.staff[slot].name,school:buyer.name}}
    }
    throw Error('No eligible outside offer');
   });
   assert.equal(await actions.locator('button').count(),3);
   assert.equal(await actions.locator('[data-offseason-stop-act]').count(),1);
   assert.equal(await actions.locator('[data-offseason-stop-go]').count(),1);
   const beforeReview=await check();
   await actions.getByRole('button',{name:'Review coordinator offers',exact:true}).click();
   const offer=page.locator('#staff.active #coordinatorRetention');
   await offer.waitFor({state:'visible'});
   assert.equal(await offer.locator('[data-coordinator-release]').getAttribute('data-coordinator-release'),outside.id);
   const copy=await offer.innerText();
   assert.ok(copy.includes(outside.name)&&copy.includes(outside.school),'Staff shows this coach and the offering school');
   await page.evaluate(()=>window.__DL_TEST__.goToTab('dashboard'));
   assert.ok(await stop.isVisible(),'reviewing a coordinator preserves the player decisions');
   assert.equal(await actions.locator('[data-stop-coordinator]').count(),1);
   assert.deepEqual(await check(),beforeReview,'reviewing an offer leaves the career unchanged');
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS',width,action,'buyout quote, one decision, independent school progress, coaching skills, reload and simultaneous player and coordinator decisions');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
