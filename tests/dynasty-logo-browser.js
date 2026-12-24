'use strict';

// Catches missing/failed brand assets, clipped small-screen branding, and branding
// changes that accidentally break setup cancellation or mobile navigation.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright-core');
const {chromiumPath}=require('./helpers/chromium-path');
const {testPageURL}=require('./helpers/browser-url');
const {startNewDynasty}=require('./helpers/start-new-dynasty');

(async()=>{
 const browser=await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
 const screenshots=process.env.DYNASTY_LOGO_SCREENSHOTS;
 if(screenshots)fs.mkdirSync(screenshots,{recursive:true});
 try{
  for(const [name,viewport] of [['desktop',{width:1440,height:900}],['phone',{width:390,height:844}],['small-phone',{width:320,height:740}]]){
   const page=await browser.newPage({viewport,reducedMotion:'reduce'}),errors=[];
   page.on('pageerror',error=>errors.push(String(error)));
   page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
   const checkLogo=async(selector)=>{
    assert.equal(await page.locator(selector).count(),1,`${name}: one logo at ${selector}`);
    await page.locator(selector).waitFor({state:'visible'});
    const image=await page.$eval(selector,async img=>{
     await img.decode();
     const box=img.getBoundingClientRect();
     return {loaded:img.naturalWidth>0,alt:img.alt,width:box.width,height:box.height,ratio:img.naturalWidth/img.naturalHeight,left:box.left,right:box.right};
    });
    assert.ok(image.loaded,`${name}: image loads at ${selector}`);
    assert.equal(image.alt,'Call Sheet',`${name}: accessible brand name`);
    assert.ok(Math.abs(image.width/image.height-image.ratio)<.02,`${name}: the full logo fits its original aspect ratio (${image.width} × ${image.height})`);
    assert.ok(image.width>50&&image.left>=0&&image.right<=viewport.width+1,`${name}: logo fits screen`);
   };
   const checkTitle=async()=>{
    assert.equal((await page.locator('#titleGameName').textContent()).trim(),'Call Sheet');
    assert.equal(await page.$eval('.title-screen-art img',async img=>{await img.decode();return img.naturalWidth>0}),true,`${name}: tunnel artwork loads`);
   };
   const capture=async(label)=>{if(screenshots)await page.screenshot({path:path.join(screenshots,`${name}-${label}.png`),fullPage:true})};
   await page.goto(testPageURL());
   await page.waitForFunction(()=>document.querySelector('#titleTeam')?.options.length===120,null,{timeout:60000});
   await checkTitle();
   await capture('title');
   await page.click('#titleAbout');
   assert.equal(await page.locator('#titleAboutHeading').textContent(),'About Call Sheet');
   await capture('about');
   await page.click('#titleAboutPanel [data-title-back]');
   await page.click('#titleNew');
   assert.equal(await page.locator('.setup-call-sheet').textContent(),'Call Sheet');
   const layout=await page.evaluate(()=>{
    const logo=document.querySelector('.setup-call-sheet').getBoundingClientRect();
    const progress=document.querySelector('.setup-progress').getBoundingClientRect();
    const exit=document.querySelector('#setupExit').getBoundingClientRect();
    return {logoRight:logo.right,logoBottom:logo.bottom,progressTop:progress.top,exitLeft:exit.left};
   });
   assert.ok(layout.logoRight<=layout.exitLeft,`${name}: branding does not overlap Exit Setup`);
   if(viewport.width<=700)assert.ok(layout.logoBottom<=layout.progressTop,`${name}: progress has its own phone row`);
   await capture('setup');
   await page.click('#setupExit');
   assert.ok(await page.locator('#titleMainMenu').isVisible(),`${name}: setup returns to title`);
   await checkTitle();
   await startNewDynasty(page,{beginSeason:false});
   if(viewport.width<=860)await page.click('.client-mobile-nav [data-client-more]');
   await checkLogo('.client-rail-logo');
   const title=await page.locator('.client-rail-brand .rail-sub-brand').evaluate(el=>({
    text:el.textContent,size:parseFloat(getComputedStyle(el).fontSize),fits:el.scrollWidth<=el.clientWidth+1,
   }));
   assert.equal(title.text,'Call Sheet');
   assert.ok(title.size>=18&&title.fits,`${name}: readable, unclipped navigation title`);
   await capture('navigation');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name}: no horizontal overflow`);
   assert.deepEqual(errors,[],`${name}: no console or page errors`);
   await page.close();
   console.log(`PASS ${name}: title art, setup and navigation branding fit; re-entry works`);
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
