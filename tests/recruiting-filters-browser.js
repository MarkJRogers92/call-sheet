const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const path=require('path');
const TAB_GROUP={recruiting:'recruiting'};
const goTab=async(page,id)=>page.evaluate(({id,group})=>{const g=document.querySelector(`.tab-groups button[data-group="${group}"]`);if(g&&!g.classList.contains("active"))g.click();document.querySelector(`.tabs button[data-tab="${id}"]`)?.click()},{id,group:TAB_GROUP[id]});
const useTableView=async page=>{await page.waitForSelector('#rwSwitch');await page.click('#rwSwitch [data-rwm="table"]');await page.waitForFunction(()=>!document.querySelector('#recruiting > .table-wrap')?.classList.contains('recruit-table-hidden'))};
const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const startNewDynasty=page=>sharedStartNewDynasty(page);
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('file://'+path.join(__dirname,'..','index.html'));await startNewDynasty(page);await goTab(page,'recruiting');await useTableView(page);
 await page.waitForSelector('[data-recruiting-board-view]');await page.waitForSelector('[data-recruiting-filters]');
 const views=await page.locator('[data-recruit-view]').count();if(views!==2)throw new Error(`expected All Recruits/My Board controls, found ${views}`);
 const controls=await page.locator('[data-recruiting-filters] [data-recruit-filter]').count();if(controls!==6)throw new Error(`expected 6 recruiting filters (position, state, evaluation, verdict, search, targeted), found ${controls}`);
 const pos=(await page.locator('#recruitBody tr').first().locator('td[data-label="Pos"]').innerText()).trim();
 await page.selectOption('[data-recruit-filter="pos"]',pos);await page.waitForFunction(p=>[...document.querySelectorAll('#recruitBody tr td[data-label="Pos"]')].every(td=>td.textContent.trim()===p),pos);
 const afterPos=await page.locator('#recruitBody tr').count();if(!afterPos)throw new Error('position filter returned no rows');
 await page.click('[data-recruit-filter-reset]');await page.waitForFunction(()=>document.querySelector('[data-recruit-filter="pos"]')?.value==='ALL');
 // v0.12.30: state and search reach the whole pool, not just the 220 rows on screen.
 const poolTotal=Number(await page.locator('[data-recruit-pool]').getAttribute('data-total'));if(poolTotal<2000)throw new Error('pool total attribute missing: '+poolTotal);
 const defaultNames=new Set(await page.locator('#recruitBody tr [data-recruit]').allInnerTexts());
 await page.selectOption('[data-recruit-filter="pos"]','P');await page.waitForFunction(()=>{const t=[...document.querySelectorAll('#recruitBody tr td[data-label="Pos"]')];return t.length>0&&t.every(td=>td.textContent.trim()==='P')});
 const hidden=(await page.locator('#recruitBody tr [data-recruit]').allInnerTexts()).find(n=>!defaultNames.has(n));
 if(!hidden)throw new Error('expected a punter outside the default 220 rows');
 await page.click('[data-recruit-filter-reset]');await page.waitForFunction(()=>document.querySelector('[data-recruit-filter="pos"]')?.value==='ALL');
 await page.fill('[data-recruit-filter="query"]',hidden);await page.press('[data-recruit-filter="query"]','Enter');
 try{
  // Names repeat in a 2,800-player pool (about 6% of fresh dynasties have a name six or more
  // times), so assert that the table shows exactly the pool's matches rather than a fixed cap.
  await page.waitForFunction(n=>{const a=[...document.querySelectorAll('#recruitBody tr [data-recruit]')],m=Number(document.querySelector('[data-recruit-pool]')?.getAttribute('data-matching'));return a.length>=1&&a.length===Math.min(m,220)&&m<200&&a.some(x=>x.textContent.trim()===n)},hidden);
 }catch(error){
  console.error('Full-pool search diagnostic',JSON.stringify({hidden,errors,state:await page.evaluate(()=>({filters:window.DynastyLabRecruitingFilters?.getState(),query:document.querySelector('[data-recruit-filter="query"]')?.value,pool:document.querySelector('[data-recruit-pool]')?.dataset,names:[...document.querySelectorAll('#recruitBody tr [data-recruit]')].map(a=>a.textContent.trim())}))}));
  throw error;
 }
 await page.click('[data-recruit-filter-reset]');await page.waitForFunction(()=>document.querySelector('[data-recruit-filter="query"]')?.value==='');
 await page.selectOption('[data-recruit-filter="state"]',{index:1});
 await page.waitForFunction(t=>{const m=Number(document.querySelector('[data-recruit-pool]')?.getAttribute('data-matching'));return m>0&&m<t},poolTotal);
 if(Number(await page.locator('[data-recruit-pool]').getAttribute('data-total'))!==poolTotal)throw new Error('the pool total changed when a state filter was applied');
 await page.click('[data-recruit-filter-reset]');await page.waitForFunction(()=>document.querySelector('[data-recruit-filter="state"]')?.value==='ALL');
 // The Workspace speaks in pool terms, not the 220-row display cap.
 await page.click('#rwSwitch [data-rwm="workspace"]');await page.click('.recruit-workspace-nav [data-rwf="all"]');
 await page.waitForFunction(()=>/^Showing \d+ of [\d,]+ prospects$/.test(document.querySelector('.rw-list-head strong')?.textContent||''));
 const allCount=(await page.locator('.recruit-workspace-nav [data-rwf="all"] b').innerText()).replace(/,/g,'');if(Number(allCount)!==poolTotal)throw new Error(`All Recruits says ${allCount}, pool is ${poolTotal}`);
 if(await page.locator('.recruiting-filter-count').isVisible())throw new Error('workspace must not show the hidden table count alongside its own result count');
 const cards=await page.locator('.rw-card-list [data-rwid]').count();if(cards>12)throw new Error(`workspace rendered ${cards} cards before Show more`);
 await page.click('[data-rw-more]');await page.waitForFunction(c=>document.querySelectorAll('.rw-card-list [data-rwid]').length>c,cards);
 // Search the full pool through Workspace, including a prospect outside the table cap.
 await page.fill('#rwSearch',hidden);
 await page.waitForFunction(n=>{const cards=[...document.querySelectorAll('.recruit-workspace-card')];return cards.length>0&&cards.length<=12&&cards.some(c=>c.querySelector('.rw-main strong')?.textContent===n)&&document.querySelector('.rw-list-head strong')?.textContent===`${cards.length} prospects`},hidden);
 const queryMatches=await page.locator('.recruit-workspace-card').count();
 await page.click('#rwSwitch [data-rwm="table"]');
 if(!await page.locator('.recruiting-filter-count').isVisible())throw new Error('Table must restore its own visible row count');
 if(await page.locator('.recruiting-filter-count strong').innerText()!==String(queryMatches))throw new Error('Table count must follow full-pool search');
 await page.click('[data-recruit-filter-reset]');
 await page.click('#rwSwitch [data-rwm="workspace"]');
 await page.waitForFunction(()=>document.querySelector('#rwSearch')?.value==='');
 await page.waitForFunction(()=>document.querySelectorAll('.recruit-workspace-card').length===12);
 await page.fill('#rwSearch','__no_matching_prospect__');
 await page.waitForFunction(()=>document.querySelector('.rw-list-head strong')?.textContent==='0 prospects');
 if(await page.locator('.recruit-workspace-card').count())throw new Error('empty search must not leave stale cards');
 await useTableView(page);
 if(await page.locator('.recruiting-filter-count strong').innerText()!=='0')throw new Error('Table count must show zero for empty search');
 await page.click('[data-recruit-filter-reset]');
 await page.waitForFunction(()=>document.querySelectorAll('#recruitBody tr').length===220);
 if(await page.locator('.recruiting-filter-count strong').innerText()!=='220')throw new Error('Table count must reflect its 220-row cap after reset');
 await page.locator('#recruitBody [data-target]').first().click();await page.waitForSelector('#recruitBody tr.target');
 await page.click('[data-recruit-view="board"]');
 await page.waitForFunction(()=>{const rows=[...document.querySelectorAll('#recruitBody tr')],box=document.querySelector('[data-recruit-filter="targetedOnly"]'),btn=document.querySelector('[data-recruit-view="board"]');return rows.length>0&&rows.every(r=>r.classList.contains('target'))&&box?.checked&&btn?.classList.contains('active')});
 const boardCount=(await page.locator('.recruiting-board-count').innerText()).trim();if(Number(boardCount)<1)throw new Error('My Board count did not reflect the targeted recruit');
 await page.click('[data-recruit-view="all"]');await page.waitForFunction(()=>!document.querySelector('[data-recruit-filter="targetedOnly"]')?.checked&&document.querySelector('[data-recruit-view="all"]')?.classList.contains('active'));
 await page.check('[data-recruit-filter="targetedOnly"]');await page.waitForFunction(()=>document.querySelector('[data-recruit-view="board"]')?.classList.contains('active'));
 const countText=await page.locator('.recruiting-filter-count').innerText();if(!/matching/.test(countText))throw new Error('matching-count summary missing');
 const poolText=await page.locator('[data-recruit-pool]').innerText();if(!/^Pool [\d,]+ · [\d,]+ committed · [\d,]+ (uncommitted|unsigned)$/.test(poolText))throw new Error('pool summary missing or malformed: '+poolText);
 if(errors.length)throw new Error(errors.slice(0,3).join(' | '));
 await browser.close();console.log('recruiting My Board browser lifecycle passed');
})().catch(e=>{console.error(e);process.exit(1)});