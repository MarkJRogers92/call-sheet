// app/25-coaching-duties.js: weekly staff assignments for the selected coach.
// These settings never advance the clock, promise a role or pick a call.
const COACHING_STYLES={
 head:{label:'Head Coach',routine:true,requests:false,prep:false,recruiting:true},
 play:{label:'Play Caller',routine:true,requests:true,prep:true,recruiting:true},
 total:{label:'Total Control',routine:false,requests:false,prep:false,recruiting:false}
};
const COACHING_DUTIES={
 routine:'Health and academics',
 requests:'Lineup, player requests and recruit priorities',
 prep:'Opponent prep before kickoff',
 recruiting:'Unused recruiting hours'
};
function coachingDuties(t=selected()){
 const recruiting=!!globalThis.DynastyRecruitingActions?.isAuto(universe);
 const saved=t?.coachingDuties,coachId=t?.staff?.HC?.id;
 const current=coachId!=null&&saved?.coachId===coachId&&saved?.teamId===t.id&&
  ['routine','requests','prep'].every(key=>typeof saved[key]==='boolean');
 const source=current?saved:recruiting?COACHING_STYLES.head:COACHING_STYLES.total;
 const flags={routine:source.routine,requests:source.requests,prep:source.prep,recruiting};
 const style=Object.keys(COACHING_STYLES).find(k=>Object.keys(flags).every(key=>COACHING_STYLES[k][key]===flags[key]))||'custom';
 return {...flags,style,label:COACHING_STYLES[style]?.label||'Custom'};
}
function coachingDutyGame(t=selected()){
 if(!t||!universe||t!==selected())return null;
 if(universe.phase==='regular')return findUserGame()||null;
 if(!['confReady','bowlReady','playoffReady'].includes(universe.phase))return null;
 const g=globalThis.__callSheetPostseason?.game();
 return g?.postseason&&!g.played&&(g.homeId===t.id||g.awayId===t.id)?g:null;
}
function canAssignCoach(t){
 if(!t||!universe||t!==selected()||!t.staff?.HC?.id||commissionerMode()||
    universe.liveGameDay||universe.callSheet?.activeBattle||v2InteractiveGameDay||hasPendingCareerChoice())return false;
 return universe.phase==='regular'?universe.week<12:!!coachingDutyGame(t);
}
// A postseason round has its own opponent and week, while universe.week stays
// at the end of the regular season. Store the actual game identity with prep.
function postseasonCoachingPrepFor(t,opponentName){
 const p=t?.postseasonCoachingPrep;
 return p&&p.year===universe.year&&p.phase===universe.phase&&p.opponent===opponentName?p:null;
}
function setPostseasonCoachingPrep(t,opponent,focuses){
 const g=coachingDutyGame(t);
 return canAssignCoach(t)&&!!g?.postseason&&savePostseasonCoachingPrep(t,opponent,focuses,g);
}
// The stage simulator also supplies its actual pair here before kickoff.
function savePostseasonCoachingPrep(t,opponent,focuses,g){
 const api=globalThis.DynastyWeeklyCoaching;
 if(!t||t!==selected()||!opponent||!api||!['confReady','bowlReady','playoffReady'].includes(universe.phase)||
    !((g?.homeId===t.id&&g.awayId===opponent.id)||(g?.awayId===t.id&&g.homeId===opponent.id)))return false;
 t.postseasonCoachingPrep={year:universe.year,phase:universe.phase,week:g.week,label:g.label,
  opponent:opponent.name,homeId:g.homeId,awayId:g.awayId,delegated:true,source:'staff',focuses:api.normalizeFocuses(focuses)};
 return true;
}
function preparePostseasonOpponent(home,away,options){
 const me=selected(),opp=me===home?away:me===away?home:null;
 if(!opp||!coachingDuties(me).prep||postseasonCoachingPrepFor(me,opp.name)||
    commissionerMode()||universe.liveGameDay||universe.callSheet?.activeBattle||v2InteractiveGameDay||hasPendingCareerChoice()||
    typeof v0102WeeklyOpponentReport!=='function')return;
 const report=v0102WeeklyOpponentReport(me,opp);
 if(report)savePostseasonCoachingPrep(me,opp,report.recommendedFocuses,
   {homeId:home.id,awayId:away.id,week:options?.week,label:options?.label});
}
function changeCoachingDuties(t,choice,on){
 if(!canAssignCoach(t))return false;
 const ra=globalThis.DynastyRecruitingActions;
 if(!ra?.setAuto)return false;
 let plan;
 if(Object.hasOwn(COACHING_STYLES,choice))plan=COACHING_STYLES[choice];
 else if(Object.hasOwn(COACHING_DUTIES,choice)&&typeof on==='boolean')plan={...coachingDuties(t),[choice]:on};
 else return false;
 // The recruiting board already owns its toggle. Always reflect a later
 // change made on that board instead of storing a second copy here.
 if(ra.isAuto(universe)!==plan.recruiting)ra.setAuto(universe,plan.recruiting);
 const {routine,requests,prep}=plan;
 t.coachingDuties={teamId:t.id,coachId:t.staff.HC.id,routine,requests,prep};
 autosaveAfter('management');
 return true;
}
function weeklyStaffPlan(t=selected()){
 const duties=coachingDuties(t),enabled=canAssignCoach(t);
 const pending=universe.phase==='regular'?guidanceStoredDecisions(t).filter(d=>d.type!=='WEEKLY_GAMEPLAN'):[];
 const assigned=[],manual=[];
 for(const d of pending){
  const routine=d.type==='INJURED_STARTER'||d.type==='ACADEMIC_WATCH';
  const option=enabled&&(routine?duties.routine:duties.requests)&&delegatedWeeklyOption(d,t);
  if(option)assigned.push({id:d.id,title:d.title,optionId:option.id,label:option.label});
  else manual.push(d.id);
 }
 return {enabled,duties,assigned,manual,pending};
}
// Resolve just the decisions offered on the current screen. Use the same
// conservative policy and fallback rules as the staff's full-season sim.
function assignWeeklyWork(t,ids){
 if(universe?.phase!=='regular'||!canAssignCoach(t)||!Array.isArray(ids)||!ids.length)return null;
 const pending=guidanceStoredDecisions(t).filter(d=>d.type!=='WEEKLY_GAMEPLAN'&&ids.includes(d.id));
 if(pending.length!==new Set(ids).size)return null;
 delegateWeeklyDecisions(t,new Set(ids));
 const done=pending.filter(d=>d.resolved&&d.selectedBy==='staff');
 if(done.length)autosaveAfter('management');
 return {done:done.map(d=>({id:d.id,title:d.title,label:d.options.find(x=>x.id===d.resolvedOptionId)?.label})),
  remaining:pending.filter(d=>!d.resolved).map(d=>d.id)};
}
