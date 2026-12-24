'use strict';

// The sidebar holds 14 items and each opens a short row of pages (subpages.js). This walks every page the way a
// player would, on a computer and on a phone, and checks that nothing got lost between them.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');
const {openShellTab,openView}=require('./helpers/client-shell');

async function walk(browser,label,viewport){
 const page=await browser.newPage({viewport}),errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 await page.goto(testPageURL());await startNewDynasty(page);
 const nav=await page.evaluate(()=>window.DynastySubpages.NAV.map(item=>({key:item.key,label:item.label,pages:item.pages.map(([tab,view])=>[tab,view])})));
 assert.ok(nav.length<=14,`[${label}] the sidebar stays short`);
 assert.deepEqual(nav.filter(item=>item.pages.length>7).map(item=>item.key),[],`[${label}] no item holds a long row of pages`);
 let walked=0;
 for(const item of nav)for(const [tab,view] of item.pages){
  await openShellTab(page,tab);
  if(!await page.evaluate(([t,v])=>window.DynastySubpages.available(t,v),[tab,view]))continue;
  if(await page.evaluate(t=>window.DynastySubpages.view(t),tab)!==view)await openView(page,tab,view);
  const state=await page.evaluate(([t,v])=>{
   const host=document.getElementById(t),shown=[...host.querySelectorAll('*')].filter(el=>el.checkVisibility()&&el.textContent.trim());
   const active=document.querySelector('#clientHubSubnav .active');
   return{view:host.dataset.view,filled:shown.length,overflow:document.documentElement.scrollWidth-innerWidth,active:active?active.dataset.clientTab+'/'+active.dataset.clientView:null};
  },[tab,view]);
  assert.equal(state.view,view,`[${label}] ${tab}/${view} opens`);
  assert.equal(state.active,`${tab}/${view}`,`[${label}] ${tab}/${view} is the marked page`);
  assert.ok(state.filled>3,`[${label}] ${tab}/${view} is not an empty page`);
  assert.ok(state.overflow<=1,`[${label}] ${tab}/${view} scrolls sideways by ${state.overflow}px`);
  walked++;
 }
 assert.ok(walked>=35,`[${label}] only ${walked} pages opened`);

 // Every block sits on at least one page, and asking for a block opens a page that shows it.
 const lost=await page.evaluate(()=>{
  const out=[];
  for(const tab of window.DynastySubpages.tabs()){
   const host=document.getElementById(tab);window.DynastySubpages.open(tab);
   for(const el of host.querySelectorAll('[id]')){
    if(!el.closest('[data-view-off]')||el.closest('[hidden]'))continue;
    window.DynastySubpages.reveal(el);
    if(el.closest('[data-view-off]'))out.push(tab+' #'+el.id);
   }
  }
  return out;
 });
 assert.deepEqual(lost,[],`[${label}] blocks no page can show`);
 assert.deepEqual(errors,[],`[${label}] page errors`);
 console.log(`PASS [${label}] ${walked} pages open, each marked, filled and inside the window`);
 await page.close();
}

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 try{
  await walk(browser,'computer',{width:1280,height:800});
  await walk(browser,'phone',{width:390,height:844});
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
