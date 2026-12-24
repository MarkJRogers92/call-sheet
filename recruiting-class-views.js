// Recruiting's pages live in subpages.js. This keeps the one jump that must follow the player across them:
// signing-day announcements still waiting to be made.
(()=>{
 'use strict';
 const tab=document.querySelector('#recruiting');if(!tab)return;
 let queued=false;
 function paint(){
  queued=false;
  const head=tab.querySelector(':scope > .section-head');if(!head)return;
  const progress=tab.querySelector('#signingDay progress');
  const remaining=progress?progress.max-progress.value:0;
  let jump=tab.querySelector('#announcementDesk');
  if(remaining>0){
   if(!jump){
    jump=document.createElement('button');jump.type='button';jump.id='announcementDesk';
    jump.onclick=()=>{
     const stage=tab.querySelector('#signingDay');
     globalThis.DynastySubpages?.reveal(stage);
     stage?.scrollIntoView({block:'center',behavior:'instant'});
     stage?.querySelector('[data-signing="next"]')?.focus({preventScroll:true});
    };
    head.after(jump);
   }
   const text='Signing Day · '+remaining+' left to announce →';if(jump.textContent!==text)jump.textContent=text;
  }else jump?.remove();
 }
 function queue(){if(queued)return;queued=true;requestAnimationFrame(paint)}
 const observer=new MutationObserver(queue);observer.observe(tab,{childList:true});
 const signing=tab.querySelector('#signingDay');if(signing)observer.observe(signing,{childList:true});
 paint();
})();
