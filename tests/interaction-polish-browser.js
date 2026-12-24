const {openView}=require('./helpers/client-shell');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const path=require('path');
const goTab=(page,id,group='program')=>page.evaluate(({id,group})=>{const g=document.querySelector(`.tab-groups button[data-group="${group}"]`);if(g&&!g.classList.contains('active'))g.click();document.querySelector(`.tabs button[data-tab="${id}"]`)?.click()},{id,group});
const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const start=page=>sharedStartNewDynasty(page);
(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});let pass=0,fail=0;
 for(const [label,viewport] of [['desktop',{width:1280,height:900}],['iphone',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,reducedMotion:'no-preference'}),errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));const check=(name,ok,detail='')=>{ok?pass++:fail++;console.log(`${ok?'PASS':'FAIL'} [${label}] ${name}${detail?` — ${detail}`:''}`)};
  await page.goto('file://'+path.join(__dirname,'..','index.html'));await start(page);
  check('motion system identifies full-motion preference',await page.evaluate(()=>document.documentElement.dataset.dlMotion==='full'));
  const animation=await page.evaluate(()=>{const p=document.createElement('div');p.className='dl-motion-surface';document.body.append(p);const v=getComputedStyle(p).animationName;p.remove();return v});check('routine navigation stays still even when motion is allowed',animation==='none',animation);

  await goTab(page,'recruiting','recruiting');await page.waitForSelector('#recruitWorkspace',{state:'visible',timeout:10000});
  const allButton=page.locator('#recruitWorkspace [data-rwf="all"]');if(await allButton.count())await allButton.click();await page.waitForFunction(()=>document.querySelectorAll('.recruit-workspace-card').length>1,{timeout:10000});
  const cards=page.locator('.recruit-workspace-card');const before=(await page.locator('.recruit-workspace-dossier').innerText()).trim();await cards.nth(1).click();
  // The reveal class lives for ~360ms. Seeing it in the wait is the proof; asking again in a second round trip loses the race on a busy machine.
  const dossierRevealed=await page.waitForFunction(()=>document.querySelector('.recruit-workspace-dossier')?.classList.contains('dl-motion-detail'),null,{timeout:3000}).then(()=>true,()=>false);const after=(await page.locator('.recruit-workspace-dossier').innerText()).trim();check('recruit dossier change receives restrained detail reveal',dossierRevealed&&before!==after);

  await goTab(page,'development','program');await openView(page,'development','files');await page.waitForSelector('#developmentVisualLab',{state:'visible',timeout:10000});
  const devPlayers=page.locator('#developmentVisualLab [data-dev-player]');if(await devPlayers.count()>1){await devPlayers.nth(1).click();const playerRevealed=await page.waitForFunction(()=>document.querySelector('#developmentVisualLab .dev-player-detail')?.classList.contains('dl-motion-detail'),null,{timeout:3000}).then(()=>true,()=>false);check('development player file receives state-change reveal',playerRevealed)}else check('development player file remains available with sparse roster data',await page.locator('#developmentVisualLab .dev-player-detail').count()===1);

  await goTab(page,'history','world');await page.waitForSelector('#dynastyMuseum',{state:'visible',timeout:10000});check('history presentation remains reachable after motion layer',await page.locator('#dynastyMuseum').isVisible());

  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.documentElement.dataset.dlMotion==='reduced',{timeout:3000});const reduced=await page.evaluate(()=>{const p=document.createElement('div');p.className='dl-motion-surface';document.body.append(p);const s=getComputedStyle(p),out={name:s.animationName,transform:s.transform};p.remove();return out});check('reduced-motion preference disables animation',reduced.name==='none',JSON.stringify(reduced));
  check('reduced-motion preference avoids transforms',reduced.transform==='none',reduced.transform);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);check('no page-level horizontal overflow',overflow<=1,`${overflow}px`);check('no console errors',errors.length===0,errors.slice(0,5).join(' | '));await page.close();
 }
 await browser.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
