(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{root.DynastyNextAction=api;api.install(root.document)}
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const POSTSEASON_ACTIONS=Object.freeze({
  'Play the conference championships':'#simConf',
  'Play the bowl games':'#simBowls',
  'Play the playoff':'#simPlayoff'
 });
 const GUIDANCE_ACTIONS=Object.freeze({
  'advance-week':'#simWeek','conference-championships':'#simConf',bowls:'#simBowls',playoff:'#simPlayoff',
  'offseason-phase':'#runOffseason','spring-development':'#runSpringCamp','fall-camp':'#runFallCamp'
 });
 function actionSelector(label){
  if(/^Begin season$/i.test(label||''))return '#hubAdvance';
  if(/^Play week \d+$/.test(label||''))return '#simWeek';
  return POSTSEASON_ACTIONS[label]||null;
 }
 function model({decisionCount=0,items=[]}={}){
  if(decisionCount>0)return{kind:'decision',label:decisionCount===1?'Resolve decision':`Resolve ${decisionCount} decisions`};
  const item=items.find(x=>!x.done);
  return item?{kind:'plan',label:item.label||'Next action',tab:item.tab||null,index:item.index??0}:{kind:'clear',label:'All caught up'};
 }
 function readState(doc){
  const decisions=[...(doc.querySelectorAll?.('#weeklyDecisions .decision-card')||[])];
  const nodes=[...(doc.querySelectorAll?.('#weeklyPlan .plan-item')||[])];
  const items=nodes.map((el,index)=>({index,done:el.classList?.contains('plan-done'),label:el.querySelector?.('.plan-label')?.textContent?.trim()||'',tab:el.dataset?.tab||null,node:el}));
  return{decisions,items,next:model({decisionCount:decisions.length,items})};
 }
 // Shared by the compact desk and the action controller: only the current boundary's gates count.
 function blockingItems(guidance){
  const gates=guidance?.forecast?.eligibility?.blockers||[];
  return (guidance?.items||[]).filter(item=>item.meaning==='must_resolve'&&gates.some(gate=>(gate.kind==='career_choice'&&item.category==='career')||(gate.kind==='weekly_decisions'&&item.category==='coach_desk')));
 }
 function readGuidance(root){try{return root.getDynastyGuidance?.()||null}catch{return null}}
 function install(doc){
  if(!doc?.querySelector)return false;
  const button=doc.querySelector('#hubAdvance'),plan=doc.querySelector('#weeklyPlan'),agenda=doc.querySelector('#coachingAgenda'),forecast=doc.querySelector('#advanceForecast'),decisions=doc.querySelector('#weeklyDecisions');
  if(!button||(!plan&&!agenda))return false;
  button.dataset.nextActionController='1';
  const refresh=()=>{
   const guidance=readGuidance(root);
   if(button.dataset.openingPreseason==='true'){
    button.textContent='Begin Season';button.disabled=false;button.title='Open Week 1 without simulating a game.';return {guidance};
   }
   if(guidance?.forecast){
    const f=guidance.forecast,blockers=blockingItems(guidance);
    button.dataset.guidanceAction=f.key||'none';
    if(blockers.length){button.textContent=blockers.length===1?'Resolve required decision':`Resolve ${blockers.length} required decisions`;button.disabled=false;button.title='Open the highest-priority blocking item in the Coaching Agenda.'}
    else{button.textContent=f.key==='none'?'No advance available':`Next: ${f.label}`;button.disabled=f.key==='none';button.title=f.status==='caution'?'This action is allowed, with a consequential decision still open.':f.title||f.label}
    return {guidance,blockers};
   }
   const state=readState(doc),next=state.next,action=next.kind==='plan'?actionSelector(next.label):null;
   button.textContent=next.kind==='clear'?'All caught up':`Next: ${next.label}`;
   button.disabled=next.kind==='clear';
   button.title=next.kind==='decision'?'Make this week’s decision before advancing.'
    :action?'Advance this postseason round now.':'Open the next unfinished item from the weekly plan.';
   return state;
  };
  button.addEventListener('click',e=>{
   if(button.dataset.openingPreseason==='true'){
    e.preventDefault();e.stopImmediatePropagation();button.__beginSeason?.();return;
   }
   const state=refresh();
   e.preventDefault();e.stopImmediatePropagation();
   if(state.guidance){
    if(state.blockers.length){const item=state.blockers[0];if(typeof root.openGuidanceItem==='function')root.openGuidanceItem(item.id);else{root.DynastySubpages?.reveal(decisions);decisions?.scrollIntoView?.({block:'center'})}return}
    // v0.20: three offseason stages stop once here to say what is at stake before they are processed.
    if(typeof root.DynastyOffseasonStop==='function'&&root.DynastyOffseasonStop())return;
    const key=state.guidance.forecast?.key,selector=GUIDANCE_ACTIONS[key],action=selector?doc.querySelector(selector):null;
    if(action&&!action.disabled){action.click();if(typeof root.DynastyOffseasonStopAfter==="function")root.DynastyOffseasonStopAfter();return}
    const tab=state.guidance.forecast?.destination?.tab;if(tab&&typeof root.goToTab==='function')root.goToTab(tab);
    return;
   }
   if(state.next.kind==='decision'){
    const target=state.decisions[0]?.querySelector?.('.decision-option')||state.decisions[0];
    root.DynastySubpages?.reveal(target);target?.scrollIntoView?.({block:'center'});target?.focus?.();return;
   }
   if(state.next.kind==='plan'){
    const selector=actionSelector(state.next.label),action=selector?doc.querySelector(selector):null;
    if(action&&!action.disabled){action.click();return}
    const item=state.items.find(x=>!x.done)?.node;
    item?.click?.();item?.focus?.();
   }
  },true);
  const Observer=doc.defaultView?.MutationObserver||root.MutationObserver;
  if(Observer){const observer=new Observer(refresh);if(plan)observer.observe(plan,{childList:true,subtree:true,attributes:true});if(agenda)observer.observe(agenda,{childList:true,subtree:true,attributes:true});if(forecast)observer.observe(forecast,{childList:true,subtree:true,attributes:true});if(decisions)observer.observe(decisions,{childList:true,subtree:true});button.__nextActionObserver=observer}
  refresh();
  return true;
 }
 return{model,readState,install,actionSelector,blockingItems};
});
