// Read-only presentation adapter for the premium recruiting workspace.
// This file is injected inside app.js' closure, where the canonical recruiting/scouting
// state lives. It intentionally exports only staff-facing/known information and never
// exposes hidden true ratings, potential, volatility, or mutable simulation objects.
(()=>{
 'use strict';
 function momentumLabel(r){const n=Math.round(Number(r?.trend)||0);return n>=6?`Heating up +${n}`:n>=2?`Gaining +${n}`:n<=-6?`Sliding ${n}`:n<=-2?`Cooling ${n}`:'Steady'}
 function safeBattle(r){
  try{const s=globalThis.DynastyLabRecruitingBattles?.summary?.(r);return s?{rank:s.rank??null,gap:s.gap??null,leader:s.leader||null,label:s.label||'No race'}:null}catch{return null}
 }
 function snapshot(id){
  const t=typeof selected==='function'?selected():null,r=universe?.recruits?.find(x=>String(x.id)===String(id));if(!t||!r)return null;
  let staff=null,stage='Preliminary';
  try{if(typeof recruitStaffVerdict==='function'){const v=recruitStaffVerdict(r,t);staff={label:v.label||'Preliminary',conviction:v.conviction||'Preliminary',confidence:Number.isFinite(v.confidence)?Math.round(v.confidence):null,risk:v.risk||null,summary:v.summary||''}}}catch{}
  try{if(typeof recruitScoutingRecord==='function'){const rec=recruitScoutingRecord(r,t,false);stage=rec?.full?'Full evaluation':rec?.quick?'Film reviewed':'Preliminary'}}catch{}
  return{staff,stage,battle:safeBattle(r),momentum:momentumLabel(r),interest:Math.round(Number(r.interest)||0),targeted:!!r.targeted,committed:r.committed||null};
 }
 // Priorities are computed from the whole class, independently of the 220-row
 // table cap. Use only public board facts for ranking, never a true grade.
 function priorities(){
  const t=selected(),a=globalThis.DynastyRecruitingActions,needs=globalThis.DynastyRecruitingNeeds;
  if(!t||!a||!needs||typeof rosterOutlook!=='function')return null;
  const gaps=rosterOutlook(needs.snapshot(),needs.posCounts).filter(x=>x.gap).sort((x,y)=>y.gap-x.gap);
  const open=(universe.recruits||[]).filter(r=>!r.committed&&!a.funnelState(r)?.cut&&!recruitBlocked(t,r));
  const facts=r=>({id:r.id,pos:r.pos,name:r.name,stars:r.stars,interest:Math.round(r.interest||0)});
  const openings=gaps.map(g=>{
    const pool=open.filter(r=>r.pos===g.pos&&!r.targeted).sort((x,y)=>y.interest-x.interest||y.stars-x.stars);
    return{...g,option:pool[0]?facts(pool[0]):null};
  });
  const targets=open.filter(r=>r.targeted).map(r=>{
   const offer=a.hasOffer(r,t),follow=a.followUp(r,t),f=a.funnelStatus(r,t);
   const race=safeBattle(r),close=race?.rank>1&&race.gap!=null&&race.gap>=-9;
   const need=gaps.some(g=>g.pos===r.pos);
   return {...facts(r),offer,need,close,race,soon:f.soon,clue:f.clue,follow};
  });
  const priority=x=>8*Number(x.soon)+4*Number(x.close)+2*Number(x.follow.ok)+Number(x.need);
  targets.sort((x,y)=>priority(y)-priority(x)||y.interest-x.interest);
  return{openings,targets,active:a.isActive(),hours:a.hoursLeft(t)};
 }
 globalThis.DynastyRecruitingWorkspaceIntel=Object.freeze({forId:snapshot,priorities});
})();