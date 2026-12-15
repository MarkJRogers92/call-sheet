// app/20-league.js: League turnover, head-coach succession and program power. Part of app.js; see tools/app-source.js.
// The league uses the existing coach identities, stints, openings, scheme transitions and recruiting relationships.
// It never changes the controlled program's head coach: the board's authority belongs to the user.
const LEAGUE_STATE_VERSION=1,LEAGUE_MIDSEASON_WEEKS=[7,10],LEAGUE_MAX_MIDSEASON_CHANGES=3;
const LEAGUE_POWER_DELTA_CAP=4,LEAGUE_POWER_HISTORY_LIMIT=20,LEAGUE_POWER_LOG_LIMIT=240;
const LEAGUE_PROMOTION_LIMIT=400,LEAGUE_SUCCESSION_LIMIT=240;

function leagueSelectedTeam(){
 try{return typeof selected==='function'?selected():null}catch{return null}
}
function leagueId(v){return v==null?'':String(v)}
function leagueAverage(values,fallback=50){
 const rows=(values||[]).map(Number).filter(Number.isFinite);
 return rows.length?rows.reduce((n,v)=>n+v,0)/rows.length:fallback;
}
const leagueInitialized=new WeakMap();
function leagueEnsureState(target=universe){
 if(!target)return null;
 let s=target.league;
 if(!s||typeof s!=='object'||Array.isArray(s))s=target.league={};
 if(leagueInitialized.get(target)===s)return s;
 s.version=LEAGUE_STATE_VERSION;
 s.startYear=s.startYear!=null&&Number.isFinite(Number(s.startYear))?Number(s.startYear):(Number(target.year)||2027);
 s.programs=s.programs&&typeof s.programs==='object'&&!Array.isArray(s.programs)?s.programs:{};
 s.promotions=Array.isArray(s.promotions)?s.promotions.slice(-LEAGUE_PROMOTION_LIMIT):[];
 s.successions=Array.isArray(s.successions)?s.successions.slice(-LEAGUE_SUCCESSION_LIMIT):[];
 s.powerLog=Array.isArray(s.powerLog)?s.powerLog.slice(-LEAGUE_POWER_LOG_LIMIT):[];
 s.lastMidseasonTick=s.lastMidseasonTick&&typeof s.lastMidseasonTick==='object'?s.lastMidseasonTick:null;
 s.lastSettledSeason=s.lastSettledSeason!=null&&Number.isFinite(Number(s.lastSettledSeason))?Number(s.lastSettledSeason):null;
 for(const t of target.teams||[]){
  const key=leagueId(t.id),prior=s.programs[key];
  const p=prior&&typeof prior==='object'&&!Array.isArray(prior)?prior:{};
  p.schoolId=t.id;p.schoolName=t.name;
  p.power=p.power!=null&&Number.isFinite(Number(p.power))?clamp(Math.round(Number(p.power)),5,100):null;
  p.history=Array.isArray(p.history)?p.history.slice(-LEAGUE_POWER_HISTORY_LIMIT):[];
  p.adjustments=Array.isArray(p.adjustments)?p.adjustments.slice(-LEAGUE_POWER_HISTORY_LIMIT):[];
  p.lastSeason=p.lastSeason!=null&&Number.isFinite(Number(p.lastSeason))?Number(p.lastSeason):null;
  s.programs[key]=p;
 }
 leagueInitialized.set(target,s);
 return s;
}
// Preserve the actual system at departure, including a midseason change.
function leagueSnapshotCoordinator(c,t,slot){
 if(!c||!t||!['OC','DC'].includes(slot))return;
 const stint=(c.careerHistory||[]).findLast(s=>s.schoolId===t.id&&s.endSeason==null);
 if(stint)stint.scheme=t[slot==='OC'?'offScheme':'defScheme'];
}
// A coach can carry a system he actually ran. An established coordinator can
// keep his own playbook. New assistants and returning alumni learn from the head.
function leagueTeachScheme(c,t,slot){
 if(slot==='HC'){
  const last=c.careerHistory.at(-1);
  const side=last?.role===COACH_SLOT_ROLES.OC?'off':last?.role===COACH_SLOT_ROLES.DC?'def':null;
  if(side&&schemeDefFor(side,last.scheme)){
   c.schemeLineage={side,scheme:last.scheme,schoolId:last.schoolId,schoolName:last.schoolName};
  }
  const seed=c.schemeLineage;
  if(!seed||c.interim||seed.schoolId===t.id||!['off','def'].includes(seed.side)||!schemeDefFor(seed.side,seed.scheme))return;
  const peer=t.staff[seed.side==='off'?'OC':'DC'];
  if(!peer||peer.ambition>=75||peer.playCallAuthority==='full')return;
  peer.preferredScheme=seed.scheme;
  peer.schemeMentor={id:c.id,name:c.name,schoolId:t.id,scheme:seed.scheme};
  if(t[seed.side+'Scheme']!==seed.scheme)setTeamScheme(t,seed.side,seed.scheme,c.name+' brings the '+seed.schoolName+' system');
  return;
 }
 const side=SCHEME_SIDE[slot],head=t.staff?.HC,seed=head?.schemeLineage;
 if(!side||!head||c.careerHistory.length||c.interim)return;
 const knowsHome=c.formerPlayer&&c.formerPlayer.school===t.name;
 const system=seed?.side===side&&schemeDefFor(side,seed.scheme)?seed.scheme:knowsHome?t[side+'Scheme']:null;
 if(!system||(!knowsHome&&c.ambition>=75))return;
 c.preferredScheme=system;
 c.schemeMentor={id:head.id,name:head.name,schoolId:t.id,scheme:system};
}
function leagueStaffRating(t){
 const staff=['HC','OC','DC'].map(slot=>t?.staff?.[slot]).filter(Boolean);
 const quality=leagueAverage(staff.map(c=>leagueAverage([c.recruiting,c.development,c.evaluation,c.playCall,c.adaptability],60)),60);
 const continuity=leagueAverage(staff.map(c=>Math.min(100,Math.max(0,(Number(c.years)||0)/5*100))),0);
 return clamp(Math.round(quality*.88+continuity*.12),5,99);
}
function leagueTalentRating(t){
 const roster=(t?.roster||[]).slice().sort((a,b)=>(Number(b.perceived)||60)-(Number(a.perceived)||60)).slice(0,50);
 const talent=leagueAverage(roster.map(p=>Number(p.perceived)||60),60);
 return clamp(Math.round(50+(talent-58)*2),5,99);
}
function leaguePowerSnapshot(t){
 const games=Math.max(0,(Number(t?.w)||0)+(Number(t?.l)||0));
 const expectation=typeof regularSeasonExpectation==='function'?regularSeasonExpectation(t):clamp(Math.round(((t?.prestige??60)-30)/8),4,10);
 const expectedToDate=expectation*Math.min(12,games)/12;
 const performance=clamp(Math.round(50+((Number(t?.w)||0)-expectedToDate)*7),5,95);
 const resource=clamp(Math.round((Number(t?.resources)||60)*.36+(Number(t?.prestige)||60)*.30+(Number(t?.facilities)||60)*.18+(Number(t?.nil)||60)*.16),5,100);
 const coaching=leagueStaffRating(t),talent=leagueTalentRating(t);
 const classSize=t.commits?.length||0;
 const classGrade=classSize?Math.round(leagueAverage(t.commits.map(r=>r.stars),2.5)*20):50;
 const target=clamp(Math.round(performance*.38+resource*.22+coaching*.18+talent*.14+classGrade*.08),5,100);
 const why=`${t?.w||0}-${t?.l||0} against ${expectation} expected wins · resources and prestige ${resource} · staff ${coaching} · roster ${talent} · recruiting ${classSize?classGrade:'pending'}`;
 return{schoolId:t?.id,schoolName:t?.name,year:universe?.year,performance,resource,coaching,talent,classGrade,target,expectation,record:`${t?.w||0}-${t?.l||0}`,why,
  bounds:{performance:[5,95],resource:[5,100],coaching:[5,99],talent:[5,99],seasonChange:[-LEAGUE_POWER_DELTA_CAP,LEAGUE_POWER_DELTA_CAP]}};
}
function leagueProgramRecord(t){
 const s=leagueEnsureState();if(!s||!t)return null;
 const key=leagueId(t.id),p=s.programs[key];
 if(!p){return null}
 p.schoolId=t.id;p.schoolName=t.name;return p;
}
function leagueProgramPower(schoolId=leagueSelectedTeam()?.id){
 const t=universe?.teams?.find(x=>leagueId(x.id)===leagueId(schoolId));
 if(!t)return null;
 const p=leagueProgramRecord(t),snapshot=leaguePowerSnapshot(t),last=p?.history?.at(-1)||null;
 return{schoolId:t.id,schoolName:t.name,power:p?.power??snapshot.target,lastSeason:p?.lastSeason??null,last,history:p?.history||[],adjustments:p?.adjustments||[],snapshot};
}
function leaguePowerHistory(schoolId=leagueSelectedTeam()?.id){
 return leagueProgramPower(schoolId)?.history||[];
}
function leagueRecordPowerSource(t,source,delta,metadata={}){
 if(!t||!source)return null;
 const p=leagueProgramRecord(t);if(!p)return null;
 const row={year:universe?.year??null,source,delta:Number(delta)||0,prestige:t.prestige??null,resources:t.resources??null,...metadata};
 p.adjustments.push(row);p.adjustments=p.adjustments.slice(-LEAGUE_POWER_HISTORY_LIMIT);
 return row;
}
function leagueRecordPowerSeason(t,year=universe?.year){
 const s=leagueEnsureState(),p=leagueProgramRecord(t);if(!s||!p||!Number.isFinite(Number(year)))return null;
 year=Number(year);
 if(p.lastSeason===year)return p.history.find(x=>x.year===year)||null;
 const snapshot=leaguePowerSnapshot(t),before=Number.isFinite(p.power)?p.power:snapshot.target;
 const raw=snapshot.target-before;
 const boundedDelta=raw===0?0:clamp(Math.round(raw*.6)||Math.sign(raw),-LEAGUE_POWER_DELTA_CAP,LEAGUE_POWER_DELTA_CAP);
 const after=clamp(before+boundedDelta,5,100);
 const row={...snapshot,year,before,after,delta:after-before,adjustments:(p.adjustments||[]).filter(x=>x.year===year)};
 p.power=after;p.lastSeason=year;p.history.push(row);p.history=p.history.slice(-LEAGUE_POWER_HISTORY_LIMIT);
 t.programPower=after;t.programPowerYear=year;
 // One season of recruiting buzz (or skepticism), never a permanent power multiplier.
 t.programMomentum=Math.abs(row.delta)>=3?Math.sign(row.delta):0;
 if(row.delta!==0){
  s.powerLog.push({year,schoolId:t.id,schoolName:t.name,before,after,delta:row.delta,why:row.why});
  if(s.powerLog.length>LEAGUE_POWER_LOG_LIMIT)s.powerLog=s.powerLog.slice(-LEAGUE_POWER_LOG_LIMIT);
 }
 return row;
}
function leaguePromotionFor(record){
 const s=leagueEnsureState();if(!s||!record)return null;
 const id=[record.season,record.week??'',record.schoolId,record.coachId,record.toSlot,record.kind].join('|');
 const existing=s.promotions.find(x=>x.id===id);
 if(existing)return existing;
 const row={id,season:Number(record.season),week:record.week==null?null:Number(record.week),schoolId:record.schoolId,schoolName:record.schoolName,
  coachId:record.coachId,coachName:record.coachName,fromSlot:record.fromSlot??null,fromRole:record.fromRole??null,
  toSlot:record.toSlot,toRole:record.toRole,kind:record.kind,openingId:record.openingId??null,source:record.source??null};
 s.promotions.push(row);s.promotions=s.promotions.slice(-LEAGUE_PROMOTION_LIMIT);return row;
}
function leaguePromotionsFor({coachId=null,schoolId=null,season=null}={}){
 const s=leagueEnsureState();if(!s)return[];
 return s.promotions.filter(x=>(coachId==null||leagueId(x.coachId)===leagueId(coachId))&&
  (schoolId==null||leagueId(x.schoolId)===leagueId(schoolId))&&(season==null||Number(x.season)===Number(season)));
}
function leagueCoordinatorChoices(t){
 if(!t?.staff)return[];
 return ['OC','DC'].filter(slot=>t.staff[slot]?.id&&!t.staff[slot].interim).map(slot=>{
  const c=t.staff[slot];
  return{slot,c,score:Math.round((Number(c.playCall)||60)*.38+(Number(c.development)||60)*.22+(Number(c.adaptability)||60)*.15+(Number(c.ambition)||60)*.15+Math.min(6,Number(c.years)||0)*2)};
 }).sort((a,b)=>b.score-a.score||leagueId(a.c.id).localeCompare(leagueId(b.c.id)));
}
function leagueUnderperformance(t,week=universe?.week){
 if(!t)return null;
 const played=Math.max(0,(Number(t.w)||0)+(Number(t.l)||0)),expectation=typeof regularSeasonExpectation==='function'?regularSeasonExpectation(t):clamp(Math.round(((t.prestige??60)-30)/8),4,10);
 const expectedToDate=expectation*Math.min(12,week)/12,shortfall=expectedToDate-(Number(t.w)||0);
 const recent=(t.schedule||[]).filter(g=>g.played&&g.week<=12&&(g.home===t.name||g.away===t.name)).sort((a,b)=>b.week-a.week).slice(0,4);
 const recentWins=recent.filter(g=>g.winner===t.name).length,recentLosses=recent.length-recentWins;
 const boardPressure=clamp((90-(Number(t.admin_patience)||60))*.025+(Number(t.prestige)||60)/600+(Number(t.resources)||60)/650+(Number(t.staff?.HC?.contractYears)||2)*-0.01,0,.35);
 const vulnerable=universe?.phase==='regular'&&week>=7&&played>=6&&shortfall>=2.6-boardPressure&&((Number(t.w)||0)/played<=.34||recentLosses>=3);
 return{schoolId:t.id,schoolName:t.name,week,played,wins:Number(t.w)||0,losses:Number(t.l)||0,expectation,expectedToDate,shortfall,recentWins,recentLosses,boardPressure,vulnerable};
}
function leagueMidseasonTick({week=universe?.week,schoolId=null}={}){
 if(!universe||universe.phase!=='regular'||!LEAGUE_MIDSEASON_WEEKS.includes(Number(week)))return[];
 const s=leagueEnsureState(),season=universe.year,tickKey=`${season}:${week}`;
 if(s.lastMidseasonTick?.key===tickKey)return[];
 s.lastMidseasonTick={key:tickKey,season,week:Number(week),changes:0};
 const used=s.successions.filter(x=>x.season===season).length;
 if(used>=LEAGUE_MAX_MIDSEASON_CHANGES)return[];
 const controlled=leagueSelectedTeam(),limit=Math.min(Number(week)===7?2:1,LEAGUE_MAX_MIDSEASON_CHANGES-used);
 const teams=(universe.teams||[]).filter(t=>leagueId(t.id)!==leagueId(controlled?.id)&&
  (schoolId==null||leagueId(t.id)===leagueId(schoolId))&&t.staff?.HC&&!t.staff.HC.interim&&
  !(universe.openings||[]).some(o=>o.schoolId===t.id&&o.slot==='HC'&&o.status==='OPEN')&&
  !s.successions.some(x=>x.season===season&&leagueId(x.schoolId)===leagueId(t.id)));
 const candidates=teams.map(t=>{
  const metrics=leagueUnderperformance(t,week),coordinators=leagueCoordinatorChoices(t),tie=gameplayRandom();
  return{t,metrics,coordinators,tie};
 }).filter(x=>x.metrics?.vulnerable&&x.coordinators.length)
  .sort((a,b)=>b.metrics.shortfall-a.metrics.shortfall||a.tie-b.tie||leagueId(a.t.id).localeCompare(leagueId(b.t.id)));
 const changes=[];
 for(const row of candidates.slice(0,limit)){
  const succession=leagueStartSuccession(row.t,row.coordinators[0],row.metrics,week);
  if(succession)changes.push(succession);
 }
 s.lastMidseasonTick.changes=changes.length;
 return changes;
}
function leagueStartSuccession(t,coordinatorChoice,metrics=leagueUnderperformance(t,universe?.week),week=universe?.week){
 const controlled=leagueSelectedTeam();
 if(!t||!coordinatorChoice?.c||leagueId(t.id)===leagueId(controlled?.id)||t.staff?.HC?.interim)return null;
 const old=t.staff.HC,coordinator=coordinatorChoice.c,fromSlot=coordinatorChoice.slot;
 recordCoachSeason(t,'HC');
 recordCoachSeason(t,fromSlot);
 const reason=`Midseason change after ${t.w}-${t.l}. The board found the program ${metrics?.shortfall?.toFixed?.(1)||'well'} wins below expectation.`;
 const opening=createOpening(t,'HC',reason,'FIRED',{interimCoach:coordinator,managedBy:'league'});
 if(t.staff.HC?.id!==coordinator.id)return null;
 const deputy=universe.openings.find(x=>x.id===opening.deputyOpeningId)||null;
 const inherited={year:universe.year,schoolId:t.id,w:t.w||0,l:t.l||0};
 for(const slot of ['HC',fromSlot])t.staff[slot].inheritedRecord={...inherited};
 const tacticalSide=SCHEME_SIDE[fromSlot];
 // The interim carries his side of the playbook. The deputy's search decides the new system in winter.
 if(tacticalSide)t.staff[fromSlot].preferredScheme=tacticalSide==='off'?t.offScheme:t.defScheme;
 const promotionRecord=leaguePromotionFor({season:universe.year,week,schoolId:t.id,schoolName:t.name,coachId:coordinator.id,coachName:coordinator.name,
  fromSlot,fromRole:COACH_SLOT_ROLES[fromSlot],toSlot:'HC',toRole:COACH_SLOT_ROLES.HC,kind:'interim_head_coach',openingId:opening.id,source:'midseason_succession'});
 if(deputy?.interimCoachId)leaguePromotionFor({season:universe.year,week,schoolId:t.id,schoolName:t.name,coachId:deputy.interimCoachId,coachName:t.staff[fromSlot]?.name,
  fromSlot:null,fromRole:null,toSlot:fromSlot,toRole:COACH_SLOT_ROLES[fromSlot],kind:'interim_coordinator',openingId:deputy.id,source:'vacancy_coverage'});
 addCoachEvent('COACH_PROMOTED',coordinator,t,t,{fromRole:COACH_SLOT_ROLES[fromSlot],toRole:COACH_SLOT_ROLES.HC,interim:true,reason,openingId:opening.id},
  `${t.name} promoted ${coordinator.name} from ${COACH_SLOT_ROLES[fromSlot]} to interim Head Coach.`);
 const order=universe.nextEventId++,succession={id:`LEAGUE_SUCCESSION_${universe.year}_${t.id}_${coordinator.id}`,season:universe.year,week:Number(week),
  schoolId:t.id,schoolName:t.name,firedCoachId:old.id,firedCoachName:old.name,coordinatorCoachId:coordinator.id,coordinatorName:coordinator.name,
  fromSlot,toSlot:'HC',appointment:'interim',status:'active',openingId:opening.id,deputyOpeningId:deputy?.id??null,
  recordAtChange:{w:Number(t.w)||0,l:Number(t.l)||0},metrics:metrics||null,promotionId:promotionRecord.id,resolution:null};
 const s=leagueEnsureState();s.successions.push(succession);s.successions=s.successions.slice(-LEAGUE_SUCCESSION_LIMIT);
 universe.events.push({id:`EVT_${order}`,season:universe.year,week:universe.week,timestampOrder:order,type:'MIDSEASON_COACH_CHANGE',
  importance:(Number(t.prestige)||60)>=80?80:70,schoolIds:[t.id],playerIds:[],coachIds:[old.id,coordinator.id],recruitIds:[],gameIds:[],
  summary:`${t.name}: ${old.name} out; ${coordinator.name} takes over as interim Head Coach.`,
  metadata:{schoolId:t.id,openingId:opening.id,deputyOpeningId:deputy?.id??null,firedCoachId:old.id,promotedCoachId:coordinator.id,
   fromSlot,reason,record:succession.recordAtChange,metrics:metrics||null,appointment:'interim',promotionId:promotionRecord.id}});
 return succession;
}
function leagueAfterChangeRecord(t,succession){
 const games=(t?.schedule||[]).filter(g=>g.played&&g.week>succession.week&&g.week<=12&&(g.home===t.name||g.away===t.name));
 if(games.length)return{w:games.filter(g=>g.winner===t.name).length,l:games.length-games.filter(g=>g.winner===t.name).length,games:games.length,source:'schedule'};
 const before=succession.recordAtChange||{},w=Math.max(0,(Number(t?.w)||0)-(Number(before.w)||0)),l=Math.max(0,(Number(t?.l)||0)-(Number(before.l)||0));
 return{w,l,games:w+l,source:'season_record'};
}
function leagueSearchPaused(o){
 return o?.managedBy==='league'&&o.seasonOpened===universe.year&&
  (universe.phase!=='complete'||!universe.offseason?.completed?.includes('review'));
}
function leagueSettleCandidateMarket(opening){
 if(!opening?.id)return;
 for(const candidate of universe?.candidateMarket?.[opening.id]||[])if(candidate.status==='AVAILABLE')candidate.status='WITHDRAWN';
}
function leagueResolveSuccession(succession){
 const t=universe?.teams?.find(x=>leagueId(x.id)===leagueId(succession.schoolId)),controlled=leagueSelectedTeam();
 if(!t||succession.status!=='active')return succession;
 const opening=leagueOpeningById(succession.openingId);
 if(leagueId(t.id)===leagueId(controlled?.id)){
  succession.status='user_controlled';succession.resolution={status:'user_controlled',season:universe.year,reason:'The controlled program keeps authority over its head coach.'};
  return succession;
 }
 const current=t.staff?.HC;
 if(!current||current.id!==succession.coordinatorCoachId){
  succession.status='ended';succession.resolution={status:'ended',season:universe.year,reason:'The interim coach was no longer leading the program at settlement.',coachId:current?.id??null};
  if(opening){opening.status=current?'FILLED':'OPEN';opening.resolvedSeason=universe.year;opening.hiredCoachId=current?.id??null;opening.resolution=succession.resolution;if(current)leagueSettleCandidateMarket(opening)}
  return succession;
 }
 const recordAfter=leagueAfterChangeRecord(t,succession),remaining=Math.max(1,12-succession.week),expected=clamp(Math.round((Number(succession.metrics?.expectation)||regularSeasonExpectation(t))*remaining/12),1,remaining);
 const improved=recordAfter.w>=expected||(recordAfter.games>=2&&recordAfter.w>=recordAfter.l&&recordAfter.w>=expected-1);
 succession.recordAfter=recordAfter;succession.expectedAfter=expected;succession.evaluation={improved,expected};
 if(improved){
  current.interim=false;current.contractYears=Math.max(3,Number(current.contractYears)||0);
  if(opening){opening.status='FILLED';opening.resolvedSeason=universe.year;opening.hiredCoachId=current.id;opening.resolution={status:'permanent',coachId:current.id,record:recordAfter,expected};leagueSettleCandidateMarket(opening)}
  succession.status='permanent';succession.resolution={status:'permanent',season:universe.year,coachId:current.id,record:recordAfter,expected};
  leaguePromotionFor({season:universe.year,week:null,schoolId:t.id,schoolName:t.name,coachId:current.id,coachName:current.name,
   fromSlot:succession.fromSlot,fromRole:COACH_SLOT_ROLES[succession.fromSlot],toSlot:'HC',toRole:COACH_SLOT_ROLES.HC,
   kind:'permanent_head_coach',openingId:opening?.id??succession.openingId,source:'interim_retained'});
  addCoachEvent('COACH_PROMOTED',current,t,t,{fromRole:COACH_SLOT_ROLES[succession.fromSlot],toRole:COACH_SLOT_ROLES.HC,interim:false,reason:'Interim appointment retained'},
   `${t.name} retained ${current.name} as Head Coach after the interim appointment.`);
 }else{
  const change=replaceStaffCoach(t,'HC','Interim appointment not retained','DEPARTED',universe.year+1);
  if(opening){opening.status='FILLED';opening.resolvedSeason=universe.year;opening.hiredCoachId=change.fresh.id;opening.resolution={status:'replaced',coachId:change.fresh.id,record:recordAfter,expected};leagueSettleCandidateMarket(opening)}
  succession.status='replaced';succession.resolution={status:'replaced',season:universe.year,coachId:change.fresh.id,previousCoachId:current.id,record:recordAfter,expected};
 }
 return succession;
}
function leagueOpeningById(id){return (universe?.openings||[]).find(x=>x.id===id)||null}
function leagueResolveVacancy(opening){
 const s=leagueEnsureState(),t=universe?.teams?.find(x=>leagueId(x.id)===leagueId(opening?.schoolId)),controlled=leagueSelectedTeam();
 if(!s||!t||!opening||opening.status!=='OPEN'||opening.managedBy!=='league'||opening.slot==='HC')return null;
 if(leagueId(t.id)===leagueId(controlled?.id)){
  opening.resolution={status:'user_controlled',season:universe.year,reason:'The controlled program keeps authority over its staff search.'};
  return opening.resolution;
 }
 const before={off:t.offScheme,def:t.defScheme},current=t.staff?.[opening.slot];
 let hired=null;
 if(current?.interim){
  hired=replaceStaffCoach(t,opening.slot,'Interim coordinator appointment resolved','DEPARTED',universe.year+1).fresh;
 }else if(current){
  hired=current;
 }else{
  hired=startGeneratedCoach(t,opening.slot,universe.year+1,'League vacancy search');
  addCoachEvent('COACH_HIRED',hired,t,t,{role:opening.slot,reason:'League vacancy search'},`${t.name} hired ${hired.name} as ${COACH_SLOT_ROLES[opening.slot]}.`);
 }
 const after={off:t.offScheme,def:t.defScheme},side=SCHEME_SIDE[opening.slot]||null,transition=side?schemeTransition(t,side):null;
 opening.status='FILLED';opening.filledSeason=universe.year;opening.hiredCoachId=hired.id;
 opening.resolution={status:'filled',season:universe.year,coachId:hired.id,interimCoachId:opening.interimCoachId??null,
  scheme:{before,after,side,changed:!!(side&&before[side]!==after[side]),transition:transition?{...transition}:null}};
 leagueSettleCandidateMarket(opening);
 return opening.resolution;
}
function leagueSuccessionsForSeason(season=universe?.year){
 const s=leagueEnsureState();return s?s.successions.filter(x=>Number(x.season)===Number(season)):[];
}
function leagueOffseasonTransition(){
 if(!universe||universe.phase!=='complete')return{successions:[],vacancies:[],power:[]};
 const os=normalizeOffseasonState();
 if(os.phase==='review'||!os.completed.includes('review'))return{successions:[],vacancies:[],power:[]};
 if(universe.league?.lastSettledSeason===universe.year)return{successions:[],vacancies:[],power:[]};
 const season=universe.year,successions=leagueSuccessionsForSeason(season).filter(x=>x.status==='active').map(leagueResolveSuccession);
 // A commissioner may have changed jobs or loaded a save without its
 // succession history. Resolve any orphaned interim under CPU control.
 for(const opening of universe.openings||[]){
  if(opening.managedBy!=='league'||opening.slot!=='HC'||opening.status!=='OPEN')continue;
  const t=teamById(opening.schoolId);
  if(!t||t===leagueSelectedTeam())continue;
  const coach=t.staff.HC;
  if(!coach)continue;
  if(coach.interim){
   coach.interim=false;coach.contractYears=Math.max(2,coach.contractYears||0);
  }
  opening.status='FILLED';opening.hiredCoachId=coach.id;opening.resolvedSeason=season;
  opening.resolution={status:'permanent',coachId:coach.id,reason:'Continuity after control returned to the board.'};
  leagueSettleCandidateMarket(opening);
  const prior=universe.league?.successions?.find(x=>x.openingId===opening.id);
  if(prior){prior.status='permanent';prior.resolution=opening.resolution}
 }
 const vacancies=[];
 for(const opening of (universe.openings||[]).filter(x=>x.managedBy==='league'&&x.status==='OPEN'&&x.slot!=='HC'))vacancies.push(leagueResolveVacancy(opening));
 const power=(universe.teams||[]).map(t=>leagueRecordPowerSeason(t,season)).filter(Boolean);
 const s=leagueEnsureState();s.lastSettledSeason=season;
 return{successions,vacancies,power};
}
function leagueTurnoverOutlook(t=leagueSelectedTeam()){
 if(!t)return null;
 const controlled=leagueSelectedTeam(),metrics=leagueUnderperformance(t,universe?.week);
 return{...metrics,controlled:leagueId(t.id)===leagueId(controlled?.id),coordinators:leagueCoordinatorChoices(t).map(x=>({slot:x.slot,coachId:x.c.id,name:x.c.name,score:x.score})),
  successions:leagueSuccessionsForSeason().filter(x=>leagueId(x.schoolId)===leagueId(t.id)),programPower:leagueProgramPower(t.id)};
}
globalThis.DynastyLeague={
 ensure:leagueEnsureState,state:()=>leagueEnsureState(),snapshot:leaguePowerSnapshot,programPower:leagueProgramPower,powerHistory:leaguePowerHistory,
 promotions:leaguePromotionsFor,successions:leagueSuccessionsForSeason,outlook:leagueTurnoverOutlook,midseason:leagueMidseasonTick,
 offseason:leagueOffseasonTransition,recordPowerSource:leagueRecordPowerSource
};
