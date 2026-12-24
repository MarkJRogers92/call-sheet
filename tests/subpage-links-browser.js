'use strict';

// Buttons that send the player to another page must land on the page that holds what they promised, with it on screen.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {openView}=require('./helpers/client-shell');
const {startLiveGame}=require('./helpers/start-live-game');

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(testPageURL());await startNewDynasty(page);
  const at=()=>page.evaluate(()=>{const tab=document.querySelector('main > .tab.active');return tab.id+'/'+tab.dataset.view});
  const seen=selector=>page.waitForFunction(s=>{const el=document.querySelector(s);if(!el?.checkVisibility())return false;const box=el.getBoundingClientRect();return box.top<innerHeight&&box.bottom>0},selector,{timeout:5000});

  await openView(page,'gamelab','matchup');
  await page.click('[data-v2-open-coachs-desk]');
  assert.equal(await at(),'dashboard/staff','Set plan opens the staff report');
  await seen('#optionalWeeklyDecisions');

  await page.click('#notebookButton, [data-open-notebook], button:has-text("Notebook")');
  const stats=page.locator('[data-nb-go="stats"]');
  if(!await stats.isVisible())await page.locator('[data-nb-view]').filter({hasText:/program|season/i}).first().click();
  await stats.click();
  assert.equal(await at(),'stats/team','Team stats opens the team page, not the leaders');
  await seen('#teamStatTable');

  await openView(page,'gamelab','prep');await startLiveGame(page);
  const toggle=page.locator('[data-v2-gameday-prep]');
  await toggle.waitFor();
  assert.equal(await at(),'gamelab/prep','a live game runs on the Prep page');
  await toggle.click();
  assert.equal(await at(),'gamelab/matchup','scouting is on the Matchup page');
  assert.match(await toggle.textContent(),/^Hide/,'the way back is on that page too');
  await seen('#v2MatchupIntelligence');
  await toggle.click();
  assert.equal(await at(),'gamelab/prep','and it goes back to the live game');
  assert.match(await toggle.textContent(),/^Show/);

  assert.deepEqual(errors,[],'page errors');
  console.log('PASS buttons that change page land on what they promised');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
