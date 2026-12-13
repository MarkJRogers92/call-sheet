'use strict';
// Run the same controls on a laptop and through the mobile navigation.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {testPageURL}=require('./helpers/browser-url');
async function check(width){
  const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width,height:width<600?844:800},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    async function checkWidth(key,frame=page){
      if(process.env.CARD_SHOTS)await page.screenshot({path:`${process.env.CARD_SHOTS}/${width}-${key}.jpg`});
      const extra=await frame.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(extra<=1,`${key} overflows by ${extra}px at ${width}`);
    }
    async function go(key){
      const shortcut=page.locator(`.client-mobile-nav [data-client-tab="${key}"]`);
      if(await shortcut.isVisible())await shortcut.click();
      else{
        const more=page.locator('.client-mobile-nav [data-client-more]');
        if(await more.isVisible())await more.click();
        const item=page.locator(`#clientRail [data-client-tab="${key}"]`);
        const group=page.locator('#clientRail details:not([open])').filter({has:page.locator(`[data-client-tab="${key}"]`)});
        if(await group.count())await group.locator('summary').click();
        await item.click();
      }
      await page.locator(`#${key}.active`).waitFor();
      await page.evaluate(()=>window.scrollTo(0,0));
    }
    await page.goto(testPageURL());
    await page.waitForSelector('#titlePractice');
    await checkWidth('title');
    await page.click('#titlePractice');
    const practice=page.frameLocator('#quickBattleHost iframe');
    await practice.locator('.pf-choices button').first().waitFor();
    assert.equal(await practice.locator('[data-drill]').count(),6);
    await practice.locator('.pf-choices button').first().click();
    await practice.locator('#practiceSnap').click();
    await practice.locator('#practiceRetry').click();
    await practice.locator('#back').click();
    await page.locator('#quickBattleHost').waitFor({state:'hidden'});
    await startNewDynasty(page,{cardGame:true});
    await checkWidth('desk');
    await page.click('#coachHelp');
    await page.fill('#cgFind','blitz');
    assert.match(await page.innerText('#cgTerms details[open]'),/blitz/i);
    await checkWidth('help');
    await page.click('#coachGuide [data-dismiss]');
    await go('recruiting');
    await page.click('#rwPriorities summary');
    await page.locator('#rwPriorities [data-priority-id]').first().waitFor();
    await checkWidth('priorities');
    assert.ok(await page.locator('#rwSwitch .recruit-mode-buttons').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'show both budgets without scrolling');
    await page.locator('#rwPriorities [data-priority-id]').first().click();
    await page.waitForSelector('#recruitDialog[open]');
    await page.keyboard.press('Escape');
    const pos=page.locator('#rwPriorities [data-position-pool]').first();
    const key=await pos.getAttribute('data-position-pool');
    await pos.click();
    assert.equal(await page.evaluate(()=>window.DynastyLabRecruitingFilters.getState().pos),key);
    await go('roster');
    await page.selectOption('#rosterCards [data-roster-group]','starter');
    const starters=page.locator('#rosterCards [data-card-player]:visible');
    assert.ok((await starters.count())>0&&(await starters.count())<=22);
    await checkWidth('roster');
    await page.fill('[data-roster-search]','nobody named this');
    assert.equal(await starters.count(),0);
    await page.fill('[data-roster-search]','');
    assert.ok((await starters.count())>0);
    await go('deckroom');
    await page.click('[data-card-fold="study"] summary');
    const trap=page.locator('[data-study="guard_trap"]');
    await trap.click();
    assert.equal(await trap.getAttribute('aria-pressed'),'true');
    await checkWidth('study');
    await trap.click();
    assert.equal(await trap.getAttribute('aria-pressed'),'false');
    await go('dashboard');
    const decisions=page.locator('#weeklyDecisions [data-decision]');
    for(let i=0;i<10&&await decisions.count();i++)await decisions.first().click();
    // A coachable week used to open the battle while routing to the Season group.
    for(const dest of ['season','stats']){
      await go(dest);
      assert.equal(await page.locator('#cardGameDay iframe').count(),0,'an office route must never start a game');
      await go('dashboard');
    }
    // Start on a normal down so we can compare the public recommendation to its preview.
    await page.evaluate(()=>{
      const h=window.__callSheetDynasty,launch=h.launch;
      h.launch=()=>{const c=launch();return {...c,seenHelp:true,settings:{...c.settings,mode:'snap',guidedDrivePending:false,fast:true,motion:'instant',sheetView:'quick'}}};
    });
    await page.click('#broadcastFeature [data-coach-cards]');
    const f=await(await page.waitForSelector('#cardGameDay iframe')).contentFrame();
    await f.waitForSelector('#gotIt, #skipWalkout, [data-snap-hint]');
    if(await f.$('#gotIt'))await f.click('#gotIt');
    await f.waitForSelector('#skipWalkout, [data-snap-hint]');
    if(await f.$('#skipWalkout'))await f.click('#skipWalkout');
    await f.waitForFunction(()=>window.__slice.req&&!window.__slice.busy);
    const state=()=>f.evaluate(()=>{
      const {game,log}=window.__slice.b;
      return [game.clock,game.down,game.fieldPosition,log.length];
    });
    const before=await state();
    await f.click('[data-snap-hint]');
    await f.waitForSelector('#hintPreview');
    await checkWidth('hint',f);
    await f.click('#hintPreview');
    assert.deepEqual(await state(),before);
    assert.deepEqual(errors,[]);
    console.log(`Saturday screens passed at ${width}px`);
  }finally{await browser.close()}
}
(async()=>{for(const width of [1280,390,320])await check(width)})().catch(err=>{console.error(err);process.exitCode=1});
