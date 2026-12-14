const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');

async function setup(seed=4901){
 const e=loadEngine({seed});
 e.setUserTeam('Chicago Metropolitan');
 await e.loadSchools();
 e.initUniverse();
 if(e.universe.phase==='preseason')e.beginSeason();
 return e;
}
function hotSeatProgram(e){
 const me=e.T('Chicago Metropolitan');
 const t=e.universe.teams.find(x=>x!==me&&x.prestige>=80&&x.staff.OC&&x.staff.DC);
 e.universe.phase='regular';e.universe.week=7;
 t.w=1;t.l=6;t.admin_patience=18;t.staff.HC.recruiting=10;t.staff.OC.recruiting=96;t.staff.OC.playCall=99;t.staff.OC.development=95;
 return t;
}
function finishInterimRecord(t,wins=5){
 const weeks=[8,9,10,11,12];
 t.schedule=(t.schedule||[]).filter(g=>g.week<8||g.week>12);
 weeks.forEach((week,index)=>{
  const won=index<wins;
  t.schedule.push({week,played:true,home:t.name,away:`Opponent ${week}`,winner:won?t.name:`Opponent ${week}`,score:won?[24,10]:[10,24]});
 });
 t.w=1+wins;t.l=12-(1+wins);
}

test('a hot-seat CPU program promotes its actual coordinator with one identity and covers the vacancy',async()=>{
 const e=await setup(4901),u=e.universe,t=hotSeatProgram(e);
 const oldHeadCoach=t.staff.HC,coordinator=t.staff.OC,oldId=oldHeadCoach.id,coachId=coordinator.id;
 const recruit=u.recruits.find(r=>!r.committed),pitchBefore=e.recruitPitch(t,recruit);
 const changes=e.leagueMidseasonTick({week:7,schoolId:t.id});
 assert.equal(changes.length,1);
 const succession=changes[0];
 assert.equal(succession.firedCoachId,oldId);
 assert.equal(succession.coordinatorCoachId,coachId);
 assert.equal(succession.fromSlot,'OC');
 assert.equal(t.staff.HC.id,coachId,'the coordinator keeps his coach ID as interim head coach');
 assert.equal(t.staff.HC.name,coordinator.name);
 assert.equal(t.staff.HC.interim,true);
 assert.notEqual(t.staff.OC.id,coachId,'the coordinator seat is covered by a different actual coach');
 assert.equal(t.staff.OC.interim,true);
 const headOpening=u.openings.find(o=>o.id===succession.openingId),deputyOpening=u.openings.find(o=>o.id===succession.deputyOpeningId);
 assert.equal(headOpening.managedBy,'league');assert.equal(deputyOpening.managedBy,'league');
 assert.equal(headOpening.interimCoachId,coachId);assert.equal(deputyOpening.interimCoachId,t.staff.OC.id);
 assert.equal(t.staff.HC.careerHistory.filter(s=>s.endSeason==null).length,1);
 assert.deepEqual(t.staff.HC.careerHistory.filter(s=>s.endSeason==null).map(s=>s.role),['Head Coach']);
 assert.ok(e.programCoachingLineage(t).some(s=>s.coachId===coachId&&s.role==='Head Coach'));
 assert.equal(e.coachById(coachId).active,true);
 assert.ok(e.recruitPitch(t,recruit)>pitchBefore,'the new head coach changes the live recruiting pitch through existing staff ratings');
 const promotion=e.leaguePromotionsFor({coachId,schoolId:t.id,season:u.year}).find(x=>x.kind==='interim_head_coach');
 assert.ok(promotion);assert.equal(promotion.fromRole,'Offensive Coordinator');
 assert.ok(u.events.some(x=>x.type==='MIDSEASON_COACH_CHANGE'&&x.coachIds.includes(oldId)&&x.coachIds.includes(coachId)));
});

test('the controlled program is evaluated but never changed automatically',async()=>{
 const e=await setup(4902),u=e.universe,me=e.T('Chicago Metropolitan'),oldId=me.staff.HC.id;
 u.phase='regular';u.week=7;me.w=0;me.l=7;me.admin_patience=1;
 const outlook=e.leagueTurnoverOutlook(me);
 assert.equal(outlook.controlled,true);
 assert.equal(outlook.vulnerable,true);
 assert.deepEqual(e.leagueMidseasonTick({week:7,schoolId:me.id}),[]);
 assert.equal(me.staff.HC.id,oldId);
 assert.equal(me.staff.HC.interim,undefined);
});

test('the interim is retained at season end and the coordinator vacancy resolves through real staff and scheme state',async()=>{
 const e=await setup(4903),u=e.universe,t=hotSeatProgram(e),coordinatorId=t.staff.OC.id,coordinatorName=t.staff.OC.name,interimId=t.staff.OC.id;
 const succession=e.leagueMidseasonTick({week:7,schoolId:t.id})[0];
 finishInterimRecord(t,5);u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'departures',['review'],{review:{carouselLog:[]}});
 const result=e.leagueOffseasonTransition(),resolved=result.successions.find(x=>x.id===succession.id);
 assert.equal(resolved.status,'permanent');
 assert.equal(t.staff.HC.id,interimId);assert.equal(t.staff.HC.name,coordinatorName);assert.equal(t.staff.HC.interim,false);
 assert.equal(t.staff.HC.contractYears>=3,true);
 const headOpening=u.openings.find(o=>o.id===succession.openingId),deputyOpening=u.openings.find(o=>o.id===succession.deputyOpeningId);
 assert.equal(headOpening.status,'FILLED');assert.equal(headOpening.hiredCoachId,interimId);
 assert.equal(deputyOpening.status,'FILLED');assert.notEqual(t.staff.OC.id,coordinatorId);assert.equal(t.staff.OC.interim,undefined);
 assert.ok(deputyOpening.resolution.scheme);assert.equal(deputyOpening.resolution.scheme.side,'off');
 assert.equal(deputyOpening.resolution.scheme.after.off,t.offScheme);
 assert.equal(deputyOpening.resolution.scheme.changed,deputyOpening.resolution.scheme.before.off!==t.offScheme);
 assert.equal(e.leaguePromotionsFor({coachId:coordinatorId,schoolId:t.id,season:u.year}).filter(x=>x.kind==='permanent_head_coach').length,1);
});

test('an unsuccessful interim is replaced at settlement and leaves readable history',async()=>{
 const e=await setup(4904),u=e.universe,t=hotSeatProgram(e),interimId=t.staff.OC.id;
 const succession=e.leagueMidseasonTick({week:7,schoolId:t.id})[0];
 finishInterimRecord(t,0);u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'departures',['review'],{review:{carouselLog:[]}});
 e.leagueOffseasonTransition();
 const resolved=e.leagueSuccessionsForSeason(u.year).find(x=>x.id===succession.id);
 assert.equal(resolved.status,'replaced');
 assert.notEqual(t.staff.HC.id,interimId);
 assert.equal(t.staff.HC.interim,undefined);
 assert.equal(resolved.resolution.previousCoachId,interimId);
 assert.equal(resolved.resolution.record.games,5);
 assert.ok(u.events.some(x=>x.schoolIds.includes(t.id)&&['COACH_FIRED','COACH_DEPARTED'].includes(x.type)&&x.type));
});

test('program power is bounded, explained, recoverable and records coaching-tree gains',async()=>{
 const e=await setup(4905),u=e.universe,t=u.teams.find(x=>x!==e.T('Chicago Metropolitan'));
 const s=e.leagueEnsureState(),p=s.programs[String(t.id)];
 p.power=20;p.lastSeason=null;
 t.prestige=92;t.resources=95;t.facilities=94;t.nil=90;t.w=12;t.l=0;
 const rise=e.leagueProgramPower(t.id),riseRow=e.leagueRecordPowerSeason(t,u.year);
 assert.equal(rise.snapshot.target>=rise.snapshot.bounds.performance[0],true);
 assert.ok(riseRow.delta>0&&riseRow.delta<=4);
 assert.match(riseRow.why,/resources and prestige/);
 assert.equal(e.leagueProgramPower(t.id).power,riseRow.after);
 p.power=80;p.lastSeason=null;t.w=0;t.l=12;
 const fallRow=e.leagueRecordPowerSeason(t,u.year+1);
 assert.ok(fallRow.delta<0&&fallRow.delta>=-4);
 p.lastSeason=null;t.w=12;t.l=0;
 const recovery=e.leagueRecordPowerSeason(t,u.year+2);
 assert.ok(recovery.after>fallRow.after,'a poor season does not make recovery impossible');
 assert.ok(Array.isArray(e.leaguePowerHistory(t.id))&&e.leaguePowerHistory(t.id).every(x=>x.why&&x.bounds.seasonChange[0]===-4));
 const me=e.T('Chicago Metropolitan'),other=u.teams.find(x=>x!==me);
 me.prestige=70;me.program_ceiling=100;me.coachTreeCredited=[];
 me.staff.OC.careerHistory=[{schoolId:me.id,schoolName:me.name,role:'Offensive Coordinator',startSeason:u.year-2,endSeason:u.year-1},
  {schoolId:other.id,schoolName:other.name,role:'Head Coach',startSeason:u.year,endSeason:null}];
 e.creditCoachingTree(me);
 assert.ok(e.leagueProgramPower(me.id).adjustments.some(x=>x.source==='coaching_tree'&&x.delta>0));
});

test('missing league state migrates without invented history and season counters reset by year',async()=>{
 const e=await setup(4906),u=e.universe,t=hotSeatProgram(e);
 e.leagueMidseasonTick({week:7,schoolId:t.id});
 const portable=JSON.parse(JSON.stringify(e.packUniverse(u)));delete portable.league;
 e.installSave({version:'0.48.0',userTeam:'Chicago Metropolitan',universe:portable});
 const migrated=e.universe,s=e.leagueEnsureState();
 assert.equal(migrated.teams.length,120);assert.equal(Object.keys(s.programs).length,120);
 assert.ok(Object.values(s.programs).every(x=>x.power==null&&x.history.length===0),'old saves receive no fabricated prior power history');
 assert.equal(e.leagueSuccessionsForSeason(migrated.year).length,0,'legacy save does not invent a succession ledger');
 assert.ok(Object.values(e.leagueEnsureState().programs).every(x=>x.power==null&&x.lastSeason==null),'repeated lazy normalization does not turn missing power into a fake score');
 migrated.year++;migrated.week=0;migrated.phase='regular';
 assert.equal(e.leagueSuccessionsForSeason(migrated.year).length,0);
 e.leagueRecordPowerSeason(migrated.teams[0],migrated.year);
 assert.equal(e.leaguePowerHistory(migrated.teams[0].id).length,1);
 assert.equal(e.leaguePowerHistory(migrated.teams[0].id)[0].year,migrated.year);
});

test('the weekly simulation invokes the midseason gate once at week seven without touching the user',async()=>{
 const e=await setup(4907),u=e.universe,me=e.T('Chicago Metropolitan');
 for(let i=0;i<7;i++)e.simWeek(true);
 assert.equal(u.week,7);
 assert.equal(e.leagueEnsureState().lastMidseasonTick?.season,u.year);
 assert.equal(e.leagueEnsureState().lastMidseasonTick?.week,7);
 const changes=e.leagueSuccessionsForSeason(u.year);
 assert.ok(changes.length>=1&&changes.length<=3,'the real week-seven field produces a small, bounded turnover class');
 assert.ok(changes.every(x=>x.schoolId!==me.id));
 assert.notEqual(me.staff.HC.interim,true);
});
test('the split season belongs to the coaches who were on the sideline',async()=>{
 const e=await setup(4908),u=e.universe,t=hotSeatProgram(e),predecessor=t.staff.HC;
 const change=e.leagueMidseasonTick({week:7,schoolId:t.id})[0];
 assert.ok(change);
 const last=predecessor.seasons.find(s=>s.year===u.year&&s.role==='Head Coach');
 assert.deepEqual([last.wins,last.losses],[1,6]);
 finishInterimRecord(t,5);
 assert.deepEqual(e.coachSeasonRecord(t),{w:5,l:0});
 e.recordCoachSeason(t);e.recordCoachSeason(t);
 const rows=t.staff.HC.seasons.filter(s=>s.year===u.year);
 assert.deepEqual(rows.map(s=>[s.role,s.wins,s.losses]),[['Offensive Coordinator',1,6],['Head Coach',5,0]]);
 assert.deepEqual(e.coachSeasonRecord(t,t.staff.OC),{w:5,l:0});
 assert.equal(e.coachCareerTotals(t.staff.HC).seasons,1);
});

test('a coordinator can bring an actual system to a rival, teach it, and keep the same identity',async()=>{
 const e=await setup(4941),u=e.universe,home=e.T('Chicago Metropolitan'),c=home.staff.OC;
 const source=c.careerHistory.at(-1),rival=u.teams.find(t=>t.id!==home.id&&t.offScheme!==source.scheme);
 const before=rival.offScheme;
 rival.staff.OC.ambition=60;rival.staff.OC.playCallAuthority='shared';
 const coach=e.moveCoach(c,home,rival,'HC');
 assert.equal(coach.id,c.id);
 assert.equal(coach.schemeLineage.schoolId,home.id);
 assert.equal(coach.schemeLineage.scheme,source.scheme);
 assert.equal(rival.staff.OC.preferredScheme,source.scheme);
 assert.equal(rival.staff.OC.schemeMentor.id,c.id);
 assert.equal(rival.offScheme,source.scheme);
 assert.equal(e.schemeTransition(rival,'off').from,before);
 assert.equal(e.treeHeadCoaches(home).some(x=>x.coachId===c.id),true);
 const alum=e.generateCoach('Offensive Coordinator',rival);
 alum.formerPlayer={school:rival.name,id:'returning-graduate'};alum.ambition=95;
 e.openCoachStint(alum,rival,'OC',u.year+1);
 assert.equal(alum.schemeMentor.id,c.id);
 assert.equal(alum.preferredScheme,source.scheme);
 const next=u.teams.find(t=>t!==home&&t!==rival&&t.offScheme!==source.scheme),independent=next.offScheme;
 next.staff.OC.playCallAuthority='full';
 e.moveCoach(c,rival,next,'HC');
 assert.equal(next.offScheme,independent,'a coordinator holding play-calling authority keeps the system');
 assert.equal(next.staff.HC.schemeLineage.schoolId,home.id);
});

test('a commissioner cannot hire into an active interim stint and CPU control settles an orphaned search',async()=>{
 const e=await setup(4943),u=e.universe,t=hotSeatProgram(e);
 const change=e.leagueMidseasonTick({week:7,schoolId:t.id})[0],id=change.openingId;
 e.setUserTeam(t.name);
 const cand=u.candidateMarket[id][0],interim=t.staff.HC;
 assert.equal(e.interviewCandidate(id,cand.candidateId),null);
 assert.match(e.extendOffer(id,cand.candidateId,{salary:7,years:3}).reason,/finish the season/);
 assert.equal(t.staff.HC,interim);
 e.setUserTeam('Chicago Metropolitan');delete u.league;
 u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'departures',['review'],{review:{}});
 e.leagueOffseasonTransition();
 assert.equal(t.staff.HC.interim,false);
 assert.ok(u.openings.filter(o=>o.schoolId===t.id&&o.managedBy==='league').every(o=>o.status==='FILLED'));
 assert.equal(t.staff.OC.interim,undefined);
});
