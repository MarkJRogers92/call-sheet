const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const path=require('path');

const {startNewDynasty:sharedStartNewDynasty}=require('./helpers/start-new-dynasty');
const startNewDynasty=page=>sharedStartNewDynasty(page);

(async()=>{
  const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
  let fail=0,pass=0;const lines=[];
  const check=(name,ok,detail='')=>{ok?pass++:fail++;lines.push(`${ok?'PASS':'FAIL'} ${name}${detail?' — '+detail:''}`)};

  for(const [label,viewport] of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]]){
    const page=await browser.newPage({viewport});const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto('file://'+path.join(__dirname,'..','index.html'));await startNewDynasty(page);
    await page.waitForSelector('#clientRail');await page.waitForSelector('#clientStatus');
    check(`[${label}] premium shell mounts`,await page.locator('#clientRail').count()===1&&await page.locator('#clientStatus').count()===1);
    check(`[${label}] legacy group nav is visually retired`,await page.$eval('.tab-groups',el=>getComputedStyle(el).display)==='none');

    const search=page.locator('#clientStatus .hud-playbook-trigger');
    const shortcut=await search.locator('kbd').innerText();
    const searchName=label==='desktop'?'Search '+shortcut:'Search';
    check(`[${label}] search is named for its visible label and shortcut`,
      await page.locator('#clientStatus').getByRole('button',{name:searchName,exact:true}).count()===1);
    check(`[${label}] pause has two distinct bars`,await page.locator('#clientStatus .hud-pause-trigger svg rect').count()===2);
    if(label==='mobile'){
      const gap=await page.locator('#clientStatus .hud-playbook-trigger').evaluate(b=>{
        const a=b.getBoundingClientRect(),s=b.querySelector('svg').getBoundingClientRect();
        return Math.abs(a.x+a.width/2-s.x-s.width/2);
      });
      check('[mobile] search icon is centered',gap<2);
    }
    if(label==='desktop'){
      const tab=page.locator('#clientRail [data-client-tab="program"]');
      check('[desktop] Program hub is visible',await tab.isVisible()&&await tab.innerText()==='Program');
      await tab.click();await page.waitForSelector('#program.active');
      check('[desktop] rail is consolidated to 7 hubs',await page.locator('#clientRail [data-client-tab]').count()===7);
      check('[desktop] Program hub exposes 3 sub-tabs',await page.locator('#clientHubSubnav [data-client-tab]').count()===3);
      await page.click('#clientRail [data-client-tab="season"]');
      await page.waitForSelector('#season.active');
      check('[desktop] League hub exposes 6 sub-tabs',await page.locator('#clientHubSubnav [data-client-tab]').count()===6);
      await page.click('#clientRail [data-client-tab="recruiting"]');
      await page.waitForFunction(()=>document.querySelector('#recruiting')?.classList.contains('active'));
      check('[desktop] rail routes to Recruiting',await page.locator('#recruiting.active').count()===1);
      check('[desktop] rail active state follows route',await page.locator('#clientRail [data-client-tab="recruiting"].active').count()===1);
      check('[desktop] subnav hides on standalone hub',await page.locator('#clientHubSubnav').isHidden());
      await page.click('#clientRail [data-client-tab="roster"]');
      await page.waitForSelector('#clientHubSubnav [data-client-tab="development"]');
      await page.click('#clientHubSubnav [data-client-tab="development"]');
      await page.waitForFunction(()=>document.querySelector('#development')?.classList.contains('active'));
      check('[desktop] Team hub routes to Development',await page.locator('#development.active').count()===1);
      check('[desktop] rail is persistent',await page.$eval('#clientRail',el=>getComputedStyle(el).position)==='fixed');
      check('[desktop] mobile quick nav is hidden',await page.$eval('.client-mobile-nav',el=>getComputedStyle(el).display)==='none');
    }else{
      check('[mobile] quick nav is visible',await page.$eval('.client-mobile-nav',el=>getComputedStyle(el).display)!=='none');
      await page.click('.client-mobile-nav [data-client-tab="recruiting"]');
      await page.waitForFunction(()=>document.querySelector('#recruiting')?.classList.contains('active'));
      check('[mobile] quick nav routes to Recruiting',await page.locator('#recruiting.active').count()===1);
      check('[mobile] active state follows quick route',await page.locator('.client-mobile-nav [data-client-tab="recruiting"].active').count()===1);
      await page.click('[data-client-more]');
      check('[mobile] More opens navigation drawer',await page.$eval('#app',el=>el.classList.contains('client-rail-open')));
      await page.click('#clientRail [data-client-tab="roster"]');
      await page.waitForSelector('#clientHubSubnav [data-client-tab="development"]');
      await page.click('#clientHubSubnav [data-client-tab="development"]');
      await page.waitForFunction(()=>document.querySelector('#development')?.classList.contains('active'));
      check('[mobile] drawer + subnav reaches Development',await page.locator('#development.active').count()===1);
      check('[mobile] drawer closes after route',!(await page.$eval('#app',el=>el.classList.contains('client-rail-open'))));
      await page.click('[data-client-more]');
      await page.click('#clientRail [data-client-tab="dashboard"]');
      await page.waitForFunction(()=>document.querySelector('#dashboard')?.classList.contains('active'));
      check('[mobile] drawer can return to Command Center',await page.locator('#dashboard.active').count()===1);
    }
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    check(`[${label}] shell has no page-level horizontal overflow`,overflow<=1,`${overflow}px`);
    check(`[${label}] shell throws no console errors`,errors.length===0,errors.slice(0,2).join(' | '));
    await page.close();
  }
  await browser.close();console.log(lines.join('\n'));console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
