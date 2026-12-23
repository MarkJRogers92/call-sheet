// Facilities and boosters (V52). Facilities used to be a single number that only moved by +1 when the board
// was happy. This makes it something you build: raise money from a booster coalition, decide whether it goes
// to the facilities fund or this season's NIL budget, and spend the fund on multi-season campus projects.
//
//   Booster goodwill (0-100)  moves with wins against expectation and titles, and sets how generous gifts are.
//   Booster factions          put distinct expectations on stadium growth, results and continuity, player
//                             promises and recruiting. Their moods feed the gifts and survive reloads.
//   Booster fund (units)      banked money. Gifts arrive each offseason and from campaigns you run in a season.
//   Three build tracks        Stadium & Game Day (fan support = home field), Training & Performance (development)
//                             and Football Operations (recruiting hours), five levels each. A project is paid
//                             for out of the fund, then takes one to three seasons to build.
//   The NIL trade-off         a campaign's gift goes to the fund or to NIL, and unspent NIL can be redirected
//                             into the fund. Holding the starter and finishing the stadium are the same money.
//   Operating priority        once a season, NIL can fund coordinator continuity, player support or a
//                             recruiting push. It is a genuine alternative: the same available pool pays for
//                             one of them, with a bounded effect for the current season.
//
// Every program owns its own plan on its school record, so projects and reviews remain with that school when
// the coach changes jobs. The controlled program's choices are the player's; the others use the same income,
// costs and staff recommendations on a fixed rule at season rollover (see aiSeason). Nothing here draws
// gameplay randomness: outcomes come from hashes and recorded receipts, so reloading cannot duplicate money.
// A save without these fields is migrated lazily and behaves like the old plan until a choice is made.
function makeFacilitySystem(env){
 'use strict';
 const universe=()=>env.getUniverse(),clamp=env.clamp;
 const TRACKS={
  stadium:{label:'Stadium & Game Day',short:'Stadium',blurb:'Seats, sightlines and a louder crowd.',perLevel:'+2 fan support (a bigger home-field edge), gifts grow'},
  training:{label:'Training & Performance Center',short:'Training',blurb:'Weight room, recovery and sports science.',perLevel:'+1 development at levels 2 & 4, a better chance of early injury recovery, faster play mastery'},
  football_ops:{label:'Football Operations Building',short:'Football Ops',blurb:'Film rooms, a recruiting lounge and staff space.',perLevel:'+2 recruiting hours a week'}
 };
 const TRACK_IDS=Object.keys(TRACKS);
 const MAX_LEVEL=5,LEVEL_COST=[4,7,11,16,22],BUILD_SEASONS=[1,1,2,2,3];
 const FACILITY_POINTS=2,UPKEEP_PER_LEVEL=.9,FUND_CAP=40,MAX_PROJECTS=2,CAMPAIGNS_PER_SEASON=3,LOG_LIMIT=14;
 const STADIUM_FAN=2,TRAINING_DEV_LEVELS=[2,4],OPS_HOURS=2;
 const STADIUM_LEVEL_NAMES=['South Concourse','East Stand','North Deck','Club Level','Championship Bowl'];
 const STADIUM_SEATS_PER_LEVEL=2500;
 const BOOSTER_GROUPS={
  capital:{label:'Stadium Society',priority:'Stadium growth',blurb:'Wants visible campus progress and a bigger home field.'},
  performance:{label:'Championship Trust',priority:'Results and continuity',blurb:'Judges the record and whether the coordinators stay.'},
  players:{label:'Players’ Circle',priority:'Player support and promises',blurb:'Remembers broken promises and how the roster is treated.'},
  talent:{label:'Talent Network',priority:'Recruiting',blurb:'Measures the class and the resources behind the chase.'}
 };
 const BOOSTER_IDS=Object.keys(BOOSTER_GROUPS);
 const OPERATING_PLANS={
  retention:{label:'Coordinator continuity',cost:2,effect:'Coordinators will stay for up to $0.3M less per year. Their camp support also improves slightly.',faction:'performance'},
  support:{label:'Player support',cost:2,effect:'Up to 8 points of transfer-risk relief for the current season.',faction:'players'},
  recruiting:{label:'Recruiting push',cost:2,effect:'+2 recruiting hours every week for the current season.',faction:'talent'}
 };
 const OPERATING_IDS=Object.keys(OPERATING_PLANS),OPERATIONS_MODE_STAFF='staff',OPERATIONS_MODE_COACH='coach';
 const CAMPAIGNS={
  dinner:{label:'Booster Dinner',blurb:'A steady evening with the people who write the checks.'},
  ask:{label:'Major Gift Ask',blurb:'A big request. It lands with a happy donor base and costs goodwill when it does not.'}
 };
 const DESTINATIONS={facilities:'the facilities fund',nil:'this season’s NIL budget'};

 // FNV-1a over the parts: a stable roll that never touches the gameplay random stream.
 function hash(...parts){let h=2166136261;for(const ch of parts.join('|')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
 const int=(v,fallback=0)=>Number.isFinite(Number(v))?Math.round(Number(v)):fallback;

 function startingGoodwill(t){return clamp(Math.round(34+(t?.fan_support??60)*.3+((t?.prestige??60)-60)*.22),20,85)}
 function startingFactionMood(t,id){
  const base=startingGoodwill(t);
  const offsets={capital:2,performance:Math.round(((t?.prestige??60)-60)*.12),players:Math.round(((t?.resources??60)-60)*.08),talent:Math.round(((t?.nil??60)-60)*.1)};
  return clamp(base+(offsets[id]||0),15,90);
 }
 function normalizeProject(project,p){
  if(!project||!TRACK_IDS.includes(project.track))return null;
  const level=clamp(int(project.level,1),1,MAX_LEVEL),fallbackCost=LEVEL_COST[level-1];
  const cost=clamp(int(project.cost,fallbackCost),1,fallbackCost*3),paid=clamp(int(project.paid,0),0,cost);
  const startedYear=project.startedYear!=null&&Number.isFinite(Number(project.startedYear))?int(project.startedYear):universe().year;
  const fundedYear=project.fundedYear!=null&&Number.isFinite(Number(project.fundedYear))?int(project.fundedYear):paid>=cost?startedYear:null;
  const completeYear=project.completeYear!=null&&Number.isFinite(Number(project.completeYear))?int(project.completeYear):fundedYear==null?null:fundedYear+BUILD_SEASONS[level-1];
  const id=project.id!=null&&project.id!==''?String(project.id):`FP${p.nextId++}`;
  return Object.assign(project,{id,track:project.track,level,cost,paid,startedYear,fundedYear,completeYear});
 }
 const normalized=new WeakSet();
 function state(t,create=true){
  if(!t)return null;
  if(t.facilityPlan!=null&&(typeof t.facilityPlan!=='object'||Array.isArray(t.facilityPlan))){if(!create)return null;t.facilityPlan=null}
  if(!t.facilityPlan&&!create)return null;
  const p=t.facilityPlan??={version:2};
  if(!create&&normalized.has(p))return p;
  p.version=Math.max(2,int(p.version,1));
  p.nextId=Math.max(1,int(p.nextId,1));
  p.originalSeats=clamp(int(p.originalSeats,originalSeats(t)),15000,97500);
  p.fund=clamp(int(p.fund,2),0,FUND_CAP);
  p.goodwill=clamp(int(p.goodwill,startingGoodwill(t)),0,100);
  p.levels={...(p.levels||{})};for(const id of TRACK_IDS)p.levels[id]=clamp(int(p.levels[id],0),0,MAX_LEVEL);
  p.projects=Array.isArray(p.projects)?p.projects.map(x=>normalizeProject(x,p)).filter(Boolean):[];
  for(const project of p.projects){const match=/^FP(\d+)$/.exec(project.id);if(match)p.nextId=Math.max(p.nextId,Number(match[1])+1)}
  p.campaigns=p.campaigns&&typeof p.campaigns==='object'?p.campaigns:{year:null,used:0};
  p.log=Array.isArray(p.log)?p.log.slice(-LOG_LIMIT):[];
  p.factions=p.factions&&typeof p.factions==='object'?p.factions:{};
  for(const id of BOOSTER_IDS)p.factions[id]=clamp(int(p.factions[id],startingFactionMood(t,id)),0,100);
  p.operationsMode=[OPERATIONS_MODE_STAFF,OPERATIONS_MODE_COACH].includes(p.operationsMode)?p.operationsMode:OPERATIONS_MODE_STAFF;
  p.operations=p.operations&&typeof p.operations==='object'?p.operations:null;
  p.receipts=p.receipts&&typeof p.receipts==='object'?p.receipts:{};
  p.completed=Array.isArray(p.completed)?p.completed.filter(x=>x&&TRACKS[x.track]).slice(-24):[];
  p.completedIds=p.completedIds&&typeof p.completedIds==='object'?p.completedIds:{};
  p.payoffs=Array.isArray(p.payoffs)?p.payoffs.slice(-10):[];
  p.lastAdvanceYear=p.lastAdvanceYear!=null&&Number.isFinite(Number(p.lastAdvanceYear))?int(p.lastAdvanceYear):null;
  p.lastReview=p.lastReview&&typeof p.lastReview==='object'?p.lastReview:null;
  normalized.add(p);
  return p;
 }
 const level=(t,track)=>state(t,false)?.levels?.[track]??0;
 const fundOf=t=>state(t,false)?.fund??2;
 const goodwillOf=t=>state(t,false)?.goodwill??startingGoodwill(t);
 const totalLevels=t=>TRACK_IDS.reduce((n,id)=>n+level(t,id),0);
 const goodwillLabel=g=>g>=80?'Devoted':g>=62?'Supportive':g>=45?'Steady':g>=28?'Restless':'Angry';
 function campaignsUsed(t){const p=state(t,false),y=universe().year;return p&&p.campaigns.year===y?p.campaigns.used:0}
 function campaignsLeft(t){return Math.max(0,CAMPAIGNS_PER_SEASON-campaignsUsed(t))}
 function factionMood(t,id){return state(t,false)?.factions?.[id]??startingFactionMood(t,id)}
 function boosterConfidence(t){return Math.round(BOOSTER_IDS.reduce((sum,id)=>sum+factionMood(t,id),0)/BOOSTER_IDS.length)}
 function factionMoodLabel(v){return goodwillLabel(v)}
 // Attendance can change with form. The size of an existing stand cannot.
 function originalSeats(t){
  if(Number.isFinite(t?.stadiumCapacity))return clamp(t.stadiumCapacity,15000,97500);
  return clamp(Math.round((12000+(t?.resources??60)*500+hash(t?.id,'home')%15000)/500)*500,15000,97500);
 }
 function stadiumCapacity(t){
  const plan=state(t,false);
  return (plan?.originalSeats??originalSeats(t))+(plan?.levels.stadium??0)*STADIUM_SEATS_PER_LEVEL;
 }
 function stadiumGrowth(t){
  const current=level(t,'stadium'),next=current>=MAX_LEVEL?null:current+1;
  return{level:current,levelName:current?STADIUM_LEVEL_NAMES[current-1]:'Original stadium',capacity:stadiumCapacity(t),fanSupport:(t?.fan_support??60),
   nextLevel:next,nextName:next?STADIUM_LEVEL_NAMES[next-1]:null,nextCapacity:next?stadiumCapacity(t)+STADIUM_SEATS_PER_LEVEL:null,nextFanSupport:next?clamp((t?.fan_support??60)+STADIUM_FAN,0,99):null};
 }
 // A departed player still counts. Read the season ledger once for the whole
 // league and supplement old saves from the players still on campus.
 let promiseLedger;
 function promiseReview(t,season=universe().year-1){
  const events=universe().events;
  if(!promiseLedger||promiseLedger.events!==events||promiseLedger.count!==events?.length||promiseLedger.season!==season){
   const bySchool=new Map();
   for(const e of events||[]){
    if(e?.season!==season||!['PROMISE_FULFILLED','PROMISE_PARTIAL','PROMISE_BROKEN'].includes(e.type)||!e.metadata?.promiseId)continue;
    const key=String(e.schoolIds?.[0]);
    if(!bySchool.has(key))bySchool.set(key,new Map());
    bySchool.get(key).set(e.metadata.promiseId,e.type.slice(8));
   }
   promiseLedger={events,count:events?.length,season,bySchool};
  }
  const statuses=new Map(promiseLedger.bySchool.get(String(t?.id)));
  for(const p of t?.roster||[])for(const q of p.promises||[]){
   if(q.resolvedSeason!==season||(q.schoolId!=null&&String(q.schoolId)!==String(t.id)))continue;
   statuses.set(q.id??q,q.status);
  }
  const counts={fulfilled:0,broken:0,partial:0};
  for(const status of statuses.values())if(['BROKEN','FULFILLED','PARTIAL'].includes(status))counts[status.toLowerCase()]++;
  return counts;
 }
 function pledgeOffers(t){
  const u=universe(),p=state(t,false);
  if(!['regular','preseason'].includes(u.phase)||u.week>4||p?.pledge?.year===u.year||campaignsLeft(t)<1)return[];
  const target=clamp(Math.round((t?.prestige??60)/12)+2,5,11);
  const options=[
   {id:'capital',goal:'Finish funding a building project',destination:'facilities'},
   {id:'performance',goal:`Win ${target} games`,target,destination:'nil'},
   {id:'players',goal:'Keep at least one player promise with none broken or partial',destination:'nil'},
   {id:'talent',goal:'Sign at least 15 recruits',destination:'facilities'}
  ];
  return options.filter(o=>o.id!=='capital'||totalLevels(t)<MAX_LEVEL*TRACK_IDS.length)
   .map(o=>({...o,units:factionMood(t,o.id)>=65?3:2}));
 }
 function acceptPledge(t,id){
  const offer=pledgeOffers(t).find(o=>o.id===id);
  if(!offer)return{ok:false,reason:'No open pledge from this group. Choose once through Week 4 with a campaign remaining.'};
  const p=state(t),year=universe().year;
  p.campaigns={year,used:campaignsUsed(t)+1};
  p.pledge={...offer,year};
  note(t,`${BOOSTER_GROUPS[id].label} pledged ${offer.units} units. ${offer.goal}.`);
  return{ok:true,pledge:p.pledge};
 }
 function settlePledge(t,last,report,quiet){
  const p=state(t),q=p.pledge;
  if(!q||q.year!==universe().year-1||!BOOSTER_IDS.includes(q.id))return;
  const {fulfilled,broken,partial}=report.factions.promises;
  const met=q.id==='capital'?q.funded===true:q.id==='performance'?last.wins>=q.target:
   q.id==='talent'?(last.commits??t.commits?.length??0)>=15:fulfilled>0&&!broken&&!partial;
  const destination=['players','performance'].includes(q.id)?'nil':'facilities';
  const paid=met?Math.min(clamp(int(q.units),0,3),destination==='nil'?3:FUND_CAP-p.fund):0;
  if(paid)deposit(t,paid,destination);
  const before=p.factions[q.id];
  p.factions[q.id]=clamp(before+(met?4:-5),0,100);
  p.goodwill=clamp(p.goodwill+(met?2:-3),0,100);
  p.lastReview.deltas[q.id]+=p.factions[q.id]-before;
  const result=met?`Pledge met. ${paid} units paid into ${DESTINATIONS[destination]}.`:'Pledge missed. Goodwill fell by 3.';
  p.lastReview.notes[q.id]+=' '+result;
  report.pledge=p.lastReview.pledge={id:q.id,year:q.year,met,paid,destination,goal:q.goal};
  if(!quiet)note(t,`${BOOSTER_GROUPS[q.id].label} · ${result}`);
  delete p.pledge;
 }
 function pendingRetentionOffers(t){
  if(typeof coordinatorRetentionOffers!=='function')return 0;
  try{return coordinatorRetentionOffers(t).filter(o=>o.status==='pending').length}catch{return 0}
 }
 function scholarshipsOpen(t){
  if(typeof scholarshipRoom==='function'){
   try{return Math.max(0,Number(scholarshipRoom(t))||0)}catch{}
  }
  return Math.max(0,20-(t?.commits?.length||0));
 }
 function recommendedOperatingPlan(t){
  const promises=promiseReview(t),avgMorale=(t?.roster||[]).length?Math.round(t.roster.reduce((s,p)=>s+(p.morale??65),0)/t.roster.length):65;
  const recentBroken=(t?.roster||[]).some(p=>(p.promises||[]).some(q=>q.status==='BROKEN'&&(q.schoolId==null||String(q.schoolId)===String(t.id))&&q.resolvedSeason>=universe().year-2));
  if(pendingRetentionOffers(t)>0)return'retention';
  if(promises.broken>0||recentBroken||state(t,false)?.lastReview?.promises?.broken>0||avgMorale<57)return'support';
  if(['OC','DC','RC'].some(slot=>t?.staff?.[slot]?.interim||Number(t?.staff?.[slot]?.contractYears)<=1))return'retention';
  if(scholarshipsOpen(t)>=6||(t?.commits?.length||0)<12)return'recruiting';
  if(factionMood(t,'talent')>Math.max(factionMood(t,'players'),factionMood(t,'performance')))return'recruiting';
  if(factionMood(t,'players')>factionMood(t,'performance'))return'support';
  return'retention';
 }
 function operation(t){
  const p=state(t,false),u=universe();
  return p?.operations?.year===u.year&&OPERATING_IDS.includes(p.operations.id)?p.operations:null;
 }
 function operationsMode(t){return state(t,false)?.operationsMode||OPERATIONS_MODE_STAFF}
 function setOperationsMode(t,mode){
  if(![OPERATIONS_MODE_STAFF,OPERATIONS_MODE_COACH].includes(mode))return{ok:false,reason:'Unknown operating mode.'};
  state(t).operationsMode=mode;
  return{ok:true,mode};
 }
 function operationEffect(t,id=operation(t)?.id){
  const active=!!(id&&operation(t)?.id===id);
  if(id==='retention')return active?0.1:0;
  if(id==='support')return active?8:0;
  if(id==='recruiting')return active?2:0;
  return 0;
 }
 function chooseOperatingPlan(t,id,{quiet=false,selectedBy='coach'}={}){
  if(!OPERATING_IDS.includes(id))return{ok:false,reason:'Unknown operating priority.'};
  const p=state(t),u=universe(),existing=operation(t);
  if(existing)return{ok:false,duplicate:existing.id===id,reason:`${OPERATING_PLANS[existing.id].label} is already funded for ${u.year}.`};
  const receiptKey=`OPERATIONS_${u.year}`;
  if(p.receipts[receiptKey])return{ok:false,duplicate:true,reason:'This season’s operating budget has already been spent.'};
  if(!env.nilRemaining)return{ok:false,reason:'NIL is not available.'};
  const left=Math.max(0,Number(env.nilRemaining(t))||0),cost=OPERATING_PLANS[id].cost;
  if(left<cost)return{ok:false,reason:`Only ${left} NIL unit${left===1?'':'s'} remain; this priority costs ${cost}.`};
  const spentBefore=Number.isFinite(Number(t.nilSpent))?Math.max(0,Math.round(Number(t.nilSpent))):0;
  t.nilSpent=spentBefore+cost;
  p.receipts={[receiptKey]:{kind:'operations',id,cost,year:u.year,selectedBy}};
  p.operations={year:u.year,id,cost,selectedBy};
  const faction=OPERATING_PLANS[id].faction;
  if(id!=='retention')p.factions[faction]=clamp(p.factions[faction]+3,0,100);
  if(!quiet){
   note(t,`Funded ${OPERATING_PLANS[id].label} from this season’s NIL pool (${cost} units).`);
   event(t,'PROGRAM_ALLOCATION',`${t.name} committed ${cost} NIL units to ${OPERATING_PLANS[id].label.toLowerCase()}.`,46,{plan:id,cost,nilLeft:env.nilRemaining(t)});
  }
  return{ok:true,plan:p.operations,nilLeft:env.nilRemaining(t)};
 }
 function acceptRecommendedOperation(t,{quiet=false}={}){
  return chooseOperatingPlan(t,recommendedOperatingPlan(t),{quiet,selectedBy:'staff'});
 }

 function note(t,text){const p=state(t),u=universe();p.log.push({year:u.year,week:u.week,text});if(p.log.length>LOG_LIMIT)p.log.splice(0,p.log.length-LOG_LIMIT)}
 function event(t,type,summary,importance=48,metadata={}){
  const u=universe(),order=u.nextEventId++;u.events??=[];
  u.events.push({id:`EVT_${order}`,season:u.year,week:u.week,timestampOrder:order,type,importance,schoolIds:[t.id],playerIds:[],coachIds:[],recruitIds:[],gameIds:[],summary,metadata});
 }

 // What the boosters give each offseason: a base, more from a happy base, a bigger stadium and a loud crowd.
 function annualIncome(t){
  const p=state(t,false),g=p?p.goodwill:startingGoodwill(t),stadium=level(t,'stadium');
  return clamp(Math.round(1.5+g/28+stadium*.6+((t?.fan_support??60)-60)/25+(t?.resources??60)/60+(boosterConfidence(t)-50)/35),2,10);
 }
 // Buildings cost money to keep up. Upkeep comes out of each offseason's gifts, so a program with big gifts can keep a
 // lot of buildings and a poor one cannot; without it every program could afford every level.
 function upkeep(t){return Math.floor(totalLevels(t)*UPKEEP_PER_LEVEL)}
 function netIncome(t){return Math.max(0,annualIncome(t)-upkeep(t))}
 // A rating near the top has less room to improve.
 function facilityGain(rating){return(rating??60)>=90?1:FACILITY_POINTS}
 function nextCost(t,track){const l=level(t,track);return l>=MAX_LEVEL?null:LEVEL_COST[l]}
 function activeProjects(t){return state(t,false)?.projects||[]}
 function projectFor(t,track){return activeProjects(t).find(x=>x.track===track)||null}
 function status(project){
  if(project.paid<project.cost)return'funding';
  return'building';
 }
 // Seasons until a fully funded project opens, counting the season it was paid in.
 function opensIn(project){return project.completeYear==null?null:Math.max(0,project.completeYear-universe().year)}

 function startProject(t,track){
  if(!TRACK_IDS.includes(track))return{ok:false,reason:'Unknown project.'};
  const p=state(t),l=level(t,track);
  if(l>=MAX_LEVEL)return{ok:false,reason:`${TRACKS[track].label} is already as good as it gets.`};
  if(projectFor(t,track))return{ok:false,reason:`${TRACKS[track].label} already has a project underway.`};
  if(p.projects.length>=MAX_PROJECTS)return{ok:false,reason:`Only ${MAX_PROJECTS} projects can be underway at once.`};
  const project={id:`FP${p.nextId++}`,track,level:l+1,cost:LEVEL_COST[l],paid:0,startedYear:universe().year,fundedYear:null,completeYear:null};
  p.projects.push(project);
  note(t,`Broke ground on ${TRACKS[track].label}, level ${project.level} (${project.cost} units).`);
  return{ok:true,project};
 }
 function fundProject(t,id,units){
  const p=state(t),project=p.projects.find(x=>x.id===id);
  if(!project)return{ok:false,reason:'That project is no longer underway.'};
  if(project.paid>=project.cost)return{ok:false,reason:'This project is already fully funded.'};
  const want=Math.max(0,int(units===undefined?project.cost-project.paid:units));
  if(!want)return{ok:false,reason:'Nothing to put in.'};
  const amount=Math.min(want,project.cost-project.paid,p.fund);
  if(amount<=0)return{ok:false,reason:'The booster fund is empty.'};
  p.fund-=amount;project.paid+=amount;
  let funded=false;
  if(project.paid>=project.cost){
   if(p.pledge?.id==='capital'&&p.pledge.year===universe().year)p.pledge.funded=true;
   funded=true;project.fundedYear=universe().year;project.completeYear=project.fundedYear+BUILD_SEASONS[project.level-1];
   note(t,`Fully funded ${TRACKS[project.track].label}, level ${project.level}. It opens in ${BUILD_SEASONS[project.level-1]} season${BUILD_SEASONS[project.level-1]===1?'':'s'}.`);
  }
  return{ok:true,amount,funded,project};
 }
 // Reversible until it is fully funded: a misallocated pledge comes back, a signed contractor does not.
 function cancelProject(t,id){
  const p=state(t),i=p.projects.findIndex(x=>x.id===id);
  if(i<0)return{ok:false,reason:'That project is no longer underway.'};
  const project=p.projects[i];
  if(project.paid>=project.cost)return{ok:false,reason:'Construction has been contracted; it cannot be stopped.'};
  p.fund=clamp(p.fund+project.paid,0,FUND_CAP);p.projects.splice(i,1);
  note(t,`Shelved ${TRACKS[project.track].label}, level ${project.level}; ${project.paid} units returned.`);
  return{ok:true,refund:project.paid};
 }

 // The odds that a major ask lands, in percent: a happy base says yes, an unhappy one almost never does.
 function askChance(t){return clamp(Math.round(goodwillOf(t)*.85-10),15,90)}
 // Gifts. A dinner is steady; an ask is large when the base is happy and costs goodwill when it is not.
 function campaign(t,kind,destination='facilities'){
  if(!Object.hasOwn(CAMPAIGNS,kind))return{ok:false,reason:'Unknown campaign.'};
  if(!Object.hasOwn(DESTINATIONS,destination))return{ok:false,reason:'Unknown destination.'};
  const p=state(t),u=universe();
  if(campaignsLeft(t)<=0)return{ok:false,reason:`You have run all ${CAMPAIGNS_PER_SEASON} campaigns for ${u.year}.`};
  if(destination==='nil'&&env.nilAvailable&&!env.nilAvailable(t))return{ok:false,reason:'NIL is not available to this program.'};
  const used=campaignsUsed(t),roll=hash(t.id,u.year,used,kind)%100,g=p.goodwill;
  let units=0,success=true,goodwillDelta=0;
  if(kind==='dinner'){units=clamp(Math.round(1+g/40),1,3);goodwillDelta=1}
  else{
   const chance=askChance(t);
   success=roll<chance;units=success?clamp(3+Math.round(g/25),4,7):0;goodwillDelta=success?0:-4;
  }
  p.campaigns={year:u.year,used:used+1};
  p.goodwill=clamp(p.goodwill+goodwillDelta,0,100);
  if(units>0)deposit(t,units,destination);
  const focus=destination==='nil'?'talent':'capital';
  const factionBefore={[focus]:p.factions[focus],performance:p.factions.performance};
  p.factions[focus]=clamp(p.factions[focus]+(units>0?(kind==='ask'?4:2):-3),0,100);
  p.factions.performance=clamp(p.factions.performance+(units>0?1:-1),0,100);
  const label=CAMPAIGNS[kind].label;
  const text=units>0?`${label} raised ${units} unit${units===1?'':'s'} for ${DESTINATIONS[destination]}.`:`${label} fell flat. The boosters felt pressed and goodwill slipped.`;
  note(t,text);
  event(t,'BOOSTER_CAMPAIGN',`${t.name} ${text.replace(/^[A-Z]/,c=>c.toLowerCase())}`,units>=5?56:44,{kind,destination,units,success});
  return{ok:true,kind,label,units,success,destination,text,left:campaignsLeft(t),
   factionChanges:{[focus]:p.factions[focus]-factionBefore[focus],performance:p.factions.performance-factionBefore.performance}};
 }
 function deposit(t,units,destination){
  const p=state(t);
  if(destination==='nil'){
   const y=universe().year;
   p.nilBonus={year:y,amount:(p.nilBonus&&p.nilBonus.year===y?p.nilBonus.amount:0)+units};
  }else p.fund=clamp(p.fund+units,0,FUND_CAP);
 }
 // The NIL budget gets whatever the boosters sent it this season. It is read by nilBudgetFor.
 function nilBonus(t){const bonus=t?.facilityPlan?.nilBonus;return bonus?.year===universe().year?clamp(int(bonus.amount),0,7*CAMPAIGNS_PER_SEASON+3):0}
 // Money already earmarked for NIL deals can be moved into the fund. It is gone from NIL for the season.
 function divertNil(t,units=1){
  const n=Math.max(0,int(units));if(!n)return{ok:false,reason:'Nothing to move.'};
  if(!env.nilRemaining)return{ok:false,reason:'NIL is not available.'};
  const left=env.nilRemaining(t);
  if(left<n)return{ok:false,reason:`Only ${left} NIL unit${left===1?'':'s'} left this season.`};
  const p=state(t);
  if(p.fund>=FUND_CAP)return{ok:false,reason:'The facilities fund is full.'};
  const moved=Math.min(n,FUND_CAP-p.fund);
  const spentBefore=Number.isFinite(Number(t.nilSpent))?Math.max(0,Math.round(Number(t.nilSpent))):0;
  t.nilSpent=spentBefore+moved;p.fund+=moved;
  note(t,`Redirected ${moved} NIL unit${moved===1?'':'s'} into the facilities fund.`);
  event(t,'FACILITY_DIVERSION',`${t.name} moved ${moved} NIL unit${moved===1?'':'s'} into facilities.`,42,{units:moved});
  return{ok:true,moved,nilLeft:env.nilRemaining(t)};
 }

 function complete(t,project,quiet=false){
  const p=state(t),track=TRACKS[project.track];
  const receipt=`${project.id||project.track}-${project.level}`;
  if(p.completedIds[receipt]||p.completed.some(x=>x.track===project.track&&x.level===project.level))return false;
  if(p.levels[project.track]>=project.level){p.completedIds[receipt]={year:universe().year,track:project.track,level:project.level};return false}
  p.levels[project.track]=Math.max(p.levels[project.track],project.level);
  t.facilities=clamp((t.facilities||60)+facilityGain(t.facilities),0,99);
  if(project.track==='stadium')t.fan_support=clamp((t.fan_support||60)+STADIUM_FAN,0,99);
  if(project.track==='training'&&TRAINING_DEV_LEVELS.includes(project.level))t.development=clamp((t.development||60)+1,0,99);
  p.goodwill=clamp(p.goodwill+3,0,100);
  p.completedIds[receipt]={year:universe().year,track:project.track,level:project.level};
  p.completed=[...(p.completed||[]).filter(x=>x.year===universe().year),{year:universe().year,track:project.track,level:project.level}];
  if(quiet)return true;
  note(t,`${track.label} level ${project.level} opened.`);
  event(t,'FACILITY_OPENED',`${t.name} opened ${track.label}, level ${project.level}.`,project.level>=4?62:52,{track:project.track,level:project.level});
  return true;
 }
 // How the boosters felt about the season that just ended.
 function goodwillShift(t,{wins,expected,champion,confChampion,bowlWin}){
  const delta=(wins-expected)*2.5+(champion?12:0)+(confChampion?4:0)+(bowlWin?2:0)-(wins<expected-2?4:0);
  return Math.round(delta);
 }
// Each faction remembers the part of the season it values. Notes are saved with the school so the
// Program page can explain why a donor group gained or lost confidence, including promise outcomes.
 function reviewBoosterFactions(t,last,opened){
  const p=state(t),u=universe(),expected=Number.isFinite(Number(last.expected))?Number(last.expected):6;
  const wins=Number.isFinite(Number(last.wins))?Number(last.wins):0,recordDelta=wins-expected;
  const promises=promiseReview(t,u.year-1);
  const commits=Number.isFinite(Number(last.commits))?Number(last.commits):t?.commits?.length;
  const capitalDelta=clamp(opened.some(x=>x.track==='stadium')?5:opened.length?3:p.projects.some(x=>x.paid>=x.cost)?1:-1,-3,6);
  const offers=last.coordinators||[];
  const stayed=offers.filter(o=>o.status==='retained').length,lost=offers.filter(o=>o.status==='declined'||o.status==='departed').length;
  const performanceDelta=clamp(Math.round(recordDelta*1.5)+(last.champion?7:0)+(last.confChampion?3:0)+(last.bowlWin?2:0)+2*(stayed-lost),-9,10);
  const playerDelta=clamp(promises.fulfilled*2-promises.broken*4-promises.partial,-10,8);
  const talentDelta=commits==null?0:commits>=18?5:commits>=12?2:commits<8?-3:0;
  const deltas={capital:capitalDelta,performance:performanceDelta,players:playerDelta,talent:talentDelta};
  const notes={
   capital:opened.length?`${opened.length} project${opened.length===1?'':'s'} opened this review.`:`${p.projects.some(x=>x.paid>=x.cost)?'A project is under construction.':'No campus project opened this review.'}`,
   performance:`${wins} wins against ${expected} expected${last.champion?', national champion':last.confChampion?', conference champion':''}.${stayed+lost?` Coordinator offers · ${stayed} stayed, ${lost} left.`:''}`,
   players:promises.fulfilled||promises.broken||promises.partial?`${promises.fulfilled} promise${promises.fulfilled===1?'':'s'} fulfilled, ${promises.broken} broken, ${promises.partial} partial.`:'No promises needed review this season.',
   talent:commits==null?'No signed-class count was available.':`${commits} signed commitment${commits===1?'':'s'} this cycle.`
  };
  const before={};
  for(const id of BOOSTER_IDS){
   before[id]=p.factions[id];
   p.factions[id]=clamp(Math.round(p.factions[id]*.9+50*.1+deltas[id]),0,100);
   deltas[id]=p.factions[id]-before[id];
  }
  p.lastReview={year:u.year,priorYear:u.year-1,wins,expected,recordDelta,promises,deltas,notes};
  return{before,after:{...p.factions},deltas,promises,notes};
 }
 // Shared by every program: judge the season just played, open what has finished building, bank the gifts.
 function advance(t,last,quiet){
  const p=state(t),u=universe(),report={year:u.year,income:0,opened:[],goodwill:{before:p.goodwill,after:p.goodwill}};
  if(p.lastAdvanceYear===u.year)return{year:u.year,income:0,opened:[],duplicate:true,goodwill:{before:p.goodwill,after:p.goodwill},factions:{...p.factions}};
  const before=p.goodwill,delta=goodwillShift(t,{wins:last.wins??0,expected:last.expected??6,champion:!!last.champion,confChampion:!!last.confChampion,bowlWin:!!last.bowlWin});
  p.goodwill=clamp(Math.round(before*.9+55*.1+delta),5,100);
  const done=p.projects.filter(x=>x.completeYear!=null&&u.year>=x.completeYear);
  for(const project of done)if(complete(t,project,quiet))report.opened.push({track:project.track,level:project.level});
  p.projects=p.projects.filter(x=>!done.includes(x));
  report.goodwill={before,after:p.goodwill};
  report.factions=reviewBoosterFactions(t,last,report.opened);
  settlePledge(t,last,report,quiet);
  report.goodwill.after=p.goodwill;
  if(!quiet){
   const promises=report.factions.promises;
   if(promises.broken>0)note(t,`Booster review: ${promises.fulfilled} fulfilled, ${promises.broken} broken promise${promises.broken===1?'':'s'}. The Players’ Circle noticed.`);
  }
  let operationResult=null;
  const staffWillRun=quiet?last.manageOperations===true:universe().recruitingActions?.auto===true;
  if(staffWillRun&&p.operationsMode===OPERATIONS_MODE_STAFF){
   // The NIL ledger alone resets prior-year spending. Building activity never refunds deals.
   operationResult=acceptRecommendedOperation(t,{quiet});
   if(operationResult.ok){
    report.operations={...operationResult.plan};
    const faction=OPERATING_PLANS[operationResult.plan.id].faction;
    p.lastReview.deltas[faction]=p.factions[faction]-report.factions.before[faction];
    p.lastReview.notes[faction]+=` Staff funded ${OPERATING_PLANS[operationResult.plan.id].label.toLowerCase()}.`;
   }
  }
  const gross=annualIncome(t),keep=upkeep(t),income=Math.max(0,gross-keep);
  p.fund=clamp(p.fund+income,0,FUND_CAP);report.income=income;report.upkeep=Math.min(gross,keep);
  p.campaigns={year:u.year,used:0};
  if(!quiet){
   note(t,`Booster gifts for ${u.year}: ${gross} units${keep?`, ${Math.min(gross,keep)} to upkeep`:''}. Goodwill ${before} → ${p.goodwill}.`);
   event(t,'BOOSTER_GIFTS',`${t.name} boosters gave ${gross} units for ${u.year}${keep?` (${Math.min(gross,keep)} went to upkeep)`:''}; goodwill is ${goodwillLabel(p.goodwill).toLowerCase()}.`,40,{income,gross,upkeep:keep,goodwill:p.goodwill});
  }
  p.lastAdvanceYear=u.year;
  report.factions.after={...p.factions};
  report.operations=report.operations||null;
  return report;
 }
 // Called once as a new season begins, for the controlled program. `last` describes the season just played.
 function newSeason(t,last={}){
  if(!t)return null;
  return advance(t,last,false);
 }
 // The other programs. They have the same gifts and the same prices, and spend by a fixed rule: finish what is
 // underway, then break ground on the weakest track (ties go to a stable hash of the program and the year), one
 // project at a time. No campaigns, no NIL trade, and nothing is written to the news.
 function aiSeason(t,last={}){
  if(!t)return null;
  const report=advance(t,last,true);
  if(report.duplicate)return report;
  const p=state(t);
  for(const project of p.projects){
   if(project.paid>=project.cost)continue;
   const put=Math.min(project.cost-project.paid,p.fund);
   if(put<=0)break;
   p.fund-=put;project.paid+=put;
   if(project.paid>=project.cost){project.fundedYear=universe().year;project.completeYear=project.fundedYear+BUILD_SEASONS[project.level-1]}
  }
  if(!p.projects.length){
   const open=TRACK_IDS.filter(id=>level(t,id)<MAX_LEVEL);
   if(open.length){
    const low=Math.min(...open.map(id=>level(t,id))),ties=open.filter(id=>level(t,id)===low);
    const track=ties[hash(t.id,universe().year,'track')%ties.length];
    const started=startProject(t,track);
    if(started.ok){
     // startProject is the player's action and writes to the log; keep the other programs' plans small.
     p.log.length=0;
     const project=started.project,put=Math.min(project.cost,p.fund);
     p.fund-=put;project.paid+=put;
     if(project.paid>=project.cost){project.fundedYear=universe().year;project.completeYear=project.fundedYear+BUILD_SEASONS[project.level-1]}
    }
   }
  }
  return report;
 }

 // Effects the rest of the game reads.
const RECOVERY_CHANCE=[0,18,28,38,48,58];
function recoveryChance(t){return RECOVERY_CHANCE[level(t,'training')]||0}
// Heals the roster in place without touching saved state, so the pregame preview can run it on cloned teams.
function healRoster(t){
 const u=universe(),chance=recoveryChance(t),healed=[];
 if(!chance)return healed;
 for(const pl of t.roster||[]){
  if((pl.injuryWeeks||0)<1||hash('recovery',t.id,pl.id,u.year,u.week)%100>=chance)continue;
  pl.injuryWeeks=Math.max(0,pl.injuryWeeks-1);
  if(pl.injuryWeeks===0){pl.injury=null;pl.health=clamp((pl.health??75)+4,40,100)}
  healed.push(pl);
 }
 return healed;
}
function applyWeeklyRecovery(t){
 if(!t||level(t,'training')<1)return[];
 const pState=state(t),u=universe(),stamp=`${u.year}:${u.week}`,helped=[];
 if(pState.receipts.lastRecovery===stamp)return helped;
 pState.receipts.lastRecovery=stamp;
 for(const pl of healRoster(t)){
   // u.week counts completed weeks. Like injuries, the receipt names the week being played, which is
   // also the value u.week holds when that week's news is built.
   const item={year:u.year,week:u.week+1,kind:'recovery',playerId:pl.id,playerName:pl.name,pos:pl.pos,text:`Training Center shaved 1 week off ${pl.pos} ${pl.name}'s recovery${pl.injuryWeeks===0?' — cleared to play':''}.`};
   pState.payoffs.push(item);if(pState.payoffs.length>10)pState.payoffs.splice(0,pState.payoffs.length-10);
   helped.push(item);
 }
 return helped;
}
function recordCampPayoff(t,phase,report){
 if(!t||level(t,'training')<1||!Array.isArray(report)||!report.length)return null;
 const pState=state(t),u=universe(),key=`camp:${u.year}:${phase}`;
 if(pState.receipts[key])return null;
 const top=report.slice().sort((a,b)=>(b.overallDelta??b.delta??0)-(a.overallDelta??a.delta??0))[0];
 const delta=top?(top.overallDelta??top.delta??0):0;
 if(!top||delta<=0)return null;
 pState.receipts[key]=true;
 const playerId=top.id||top.playerId||null,playerName=top.name||top.playerName||'A starter',pos=top.pos||'';
 const item={year:u.year,week:u.week,kind:'development',playerId,playerName,pos,delta,text:`Training Center helped ${pos?pos+' ':''}${playerName} gain +${delta} in ${phase} camp.`};
 pState.payoffs.push(item);if(pState.payoffs.length>10)pState.payoffs.splice(0,pState.payoffs.length-10);
 return item;
}
function hoursBonus(t){return level(t,'football_ops')*OPS_HOURS+operationEffect(t,'recruiting')}
 function effectsText(t){
  const s=level(t,'stadium'),tr=level(t,'training'),o=level(t,'football_ops'),out=[];
  if(s)out.push(`Stadium level ${s}: +${s*STADIUM_FAN} fan support, ${stadiumCapacity(t).toLocaleString()} seats`);
  if(tr)out.push(`Training level ${tr}: +${TRAINING_DEV_LEVELS.filter(x=>x<=tr).length} development, ${recoveryChance(t)}% weekly chance an injured player returns a week sooner, +${Math.min(10,tr*2)}% play mastery`);
  if(o)out.push(`Football Ops level ${o}: +${o*OPS_HOURS} recruiting hours a week`);
  const op=operation(t);if(op)out.push(`${OPERATING_PLANS[op.id].label}: ${OPERATING_PLANS[op.id].effect}`);
  return out;
 }
function projectTimeline(project){
  return{
   started:project.startedYear??null,
   funded:project.fundedYear??null,
   opens:project.completeYear??null,
   label:`Started ${project.startedYear??'—'} · ${project.fundedYear==null?'awaiting funding':`funded ${project.fundedYear}`} · ${project.completeYear==null?'opening pending':`opens ${project.completeYear}`}`
  };
}
 function trackRows(t){
  return TRACK_IDS.map(id=>{
   const project=projectFor(t,id),l=level(t,id);
   return{id,...TRACKS[id],level:l,max:MAX_LEVEL,nextCost:nextCost(t,id),buildSeasons:l<MAX_LEVEL?BUILD_SEASONS[l]:null,
    levelName:id==='stadium'&&l?STADIUM_LEVEL_NAMES[l-1]:null,
    nextName:id==='stadium'&&l<MAX_LEVEL?STADIUM_LEVEL_NAMES[l]:null,
    annualOperatingCost:UPKEEP_PER_LEVEL,
    project:project?{...project,status:status(project),opensIn:opensIn(project),timeline:projectTimeline(project)}:null};
  });
 }
 function summary(t){
  const p=state(t,false);
  return{fund:p?p.fund:2,goodwill:goodwillOf(t),goodwillLabel:goodwillLabel(goodwillOf(t)),income:netIncome(t),gross:annualIncome(t),upkeep:upkeep(t),campaignsLeft:campaignsLeft(t),
   totalLevels:totalLevels(t),projects:activeProjects(t).length,facilities:t?.facilities??null,nilBonus:nilBonus(t),log:p?p.log.slice(-6):[],
   boosterConfidence:boosterConfidence(t),factions:Object.fromEntries(BOOSTER_IDS.map(id=>[id,factionMood(t,id)])),stadium:stadiumGrowth(t),
   operations:operation(t),operationsMode:operationsMode(t),recommendation:recommendedOperatingPlan(t),lastReview:p?.lastReview||null};
 }
 // Items for the weekly hub: a building that opened, and money sitting unused in the offseason.
 function payoffNews(x){
  if(x.kind==='recovery')return{type:'good-news',tab:'roster',player:x.playerId,kicker:'MEDICAL',importance:54,main:`${x.pos} ${x.playerName} ahead of schedule`,sub:x.text};
  if(x.kind==='development')return{type:'good-news',tab:'development',player:x.playerId,kicker:'FACILITIES',importance:50,main:`Training Center payoff: ${x.playerName}`,sub:x.text};
  return null;
 }
 function newsItems(t){
  const p=state(t,false),u=universe();if(!p)return[];
  const out=[];
  for(const c of (p.completed||[]).filter(x=>x.year===u.year)){
   out.push({type:'good-news',tab:'program',kicker:'FACILITIES',importance:58,main:`${TRACKS[c.track].label} level ${c.level} is open`,sub:effectsText(t)[0]||'Boosters are pleased.'});
  }
  for(const x of (p.payoffs||[]).filter(x=>x.year===u.year&&x.week===u.week)){
   const item=payoffNews(x);if(item)out.push(item);
  }
  const cheapest=TRACK_IDS.map(id=>projectFor(t,id)?null:nextCost(t,id)).filter(x=>x!=null).sort((a,b)=>a-b)[0];
  if((u.phase==='preseason'||u.phase==='complete')&&cheapest!=null&&p.fund>=cheapest&&p.projects.length<MAX_PROJECTS&&!(p.noticedYear===u.year)){
   p.noticedYear=u.year;
   out.push({type:'alert',tab:'program',kicker:'BOOSTERS',importance:46,main:`${p.fund} units are banked in the facilities fund`,sub:'Open Program to start construction or finish an existing project.'});
  }
  if(p.goodwill<=28&&(u.phase==='preseason')&&!(p.angryYear===u.year)){
   p.angryYear=u.year;
   out.push({type:'bad-news',tab:'program',kicker:'BOOSTERS',importance:54,main:'Boosters are restless',sub:'Goodwill is low, so gifts will be small and a big ask is likely to fail. Winning is the fix.'});
  }
  if(boosterConfidence(t)<=36&&u.phase==='preseason'&&p.factionWarningYear!==u.year){
   p.factionWarningYear=u.year;
   out.push({type:'alert',tab:'program',kicker:'BOOSTER COUNCIL',importance:49,main:'The donor coalition is split',
    sub:'Results, promises and unfinished campus work are pulling the factions apart. Review the council before the next campaign.'});
  }
  return out;
 }

 return{TRACKS,TRACK_IDS,CAMPAIGNS,DESTINATIONS,BOOSTER_GROUPS,BOOSTER_IDS,OPERATING_PLANS,OPERATING_IDS,OPERATIONS_MODE_STAFF,OPERATIONS_MODE_COACH,MAX_LEVEL,LEVEL_COST,BUILD_SEASONS,FACILITY_POINTS,FUND_CAP,MAX_PROJECTS,CAMPAIGNS_PER_SEASON,
  state,level,fundOf,goodwillOf,askChance,goodwillLabel,totalLevels,annualIncome,upkeep,netIncome,facilityGain,UPKEEP_PER_LEVEL,nextCost,activeProjects,projectFor,status,opensIn,startProject,fundProject,cancelProject,
  boosterConfidence,factionMood,factionMoodLabel,stadiumCapacity,stadiumGrowth,promiseReview,pledgeOffers,acceptPledge,recommendedOperatingPlan,operation,operationsMode,setOperationsMode,operationEffect,chooseOperatingPlan,acceptRecommendedOperation,
  aiSeason,campaign,campaignsLeft,campaignsUsed,nilBonus,divertNil,newSeason,goodwillShift,hoursBonus,recoveryChance,healRoster,applyWeeklyRecovery,recordCampPayoff,effectsText,projectTimeline,trackRows,summary,payoffNews,newsItems};
}

if(typeof module==='object'&&module.exports){
 module.exports={makeFacilitySystem};
}else{
 const facilities=makeFacilitySystem({getUniverse:()=>universe,clamp,nilRemaining:t=>nilRemaining(t),nilAvailable:t=>nilBudgetFor(t)>0});
 globalThis.DynastyFacilities=facilities;
 const fbEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const isMine=t=>t&&t.name===$('#userTeam')?.value;

 // NIL and facilities are the same pool of booster money: a campaign sent to NIL raises this season's budget.
 const nilBudgetBeforeFacilities=nilBudgetFor;
 nilBudgetFor=function nilBudgetForWithBoosters(t){return nilBudgetBeforeFacilities(t)+(t?facilities.nilBonus(t):0)};

 // A new season: judge the one just played, open what was finished, and bank the gifts. Every program does this;
 // yours is the only one with the news and the choices.
 const resetNilSeasonBeforeFacilities=resetNilSeason;
 resetNilSeason=function resetNilSeasonWithFacilities(){
  const me=selected(),champs=conferenceChampionIdsFor(),seasonYear=universe.year-1;
  // The calendar has already moved to the new year; the record on each team is still last season's.
  const reports=universe.offseason?.year===seasonYear?universe.offseason.reports:null;
  const lastOf=t=>({manageOperations:true,wins:t.w||0,expected:seasonExpectation(t),champion:wonNationalTitle(t,seasonYear),
   confChampion:champs.includes(t.id),bowlWin:t.bowlResult?.won===true&&t.bowlResult?.year===seasonYear,
   commits:reports?.signing?.[t.id]?.signed??(t.commits||[]).length,
   coordinators:(reports?.coordinatorOffers||[]).filter(o=>o?.fromId===t.id)});
  const out=resetNilSeasonBeforeFacilities.apply(this,arguments);
  if(out?.duplicate)return out;
  for(const t of universe.teams||[]){
   if(me&&t===me)facilities.newSeason(t,lastOf(t));
   else if(!globalThis.__FACILITIES_AI_OFF)facilities.aiSeason(t,lastOf(t));   // the switch is for soak comparisons
  }
  return out;
 };

 // Operating priorities modify existing systems rather than creating a parallel rating. Both wrappers are
 // season-scoped and read-only until the player or staff actually funds a plan.
 const resolveDevelopmentCoachingBeforeCampus=resolveDevelopmentCoaching;
 resolveDevelopmentCoaching=function resolveDevelopmentCoachingWithCampus(t,p){
  const out=resolveDevelopmentCoachingBeforeCampus(t,p),bonus=facilities.operationEffect(t,'retention');
  if(!bonus)return out;
  return{...out,modifier:Math.round(Math.min(1,out.modifier+bonus)*1000)/1000,
   campusSupport:{plan:'retention',modifier:bonus},
   summary:`${out.summary} Coordinator continuity support adds ${bonus.toFixed(2)} to this camp-growth outlook.`};
 };
 const transferRiskBeforeCampus=transferRisk;
 transferRisk=function transferRiskWithCampus(p){
  const base=transferRiskBeforeCampus(p);
  const t=p?.currentSchoolId!=null?teamById(p.currentSchoolId):(universe.teams||[]).find(team=>team.roster?.includes(p));
  if(!t)return base;
  const relief=facilities.operationEffect(t,'support');
  return clamp(base-relief,0,100);
 };

 const CTL=(label,attrs,{disabled=false,title='',cls=''}={})=>`<button type="button" class="fb-button ${cls}" ${attrs} ${disabled?'disabled':''} title="${fbEsc(title)}">${label}</button>`;
 function factionHTML(t){
  const plan=facilities.state(t,false),review=plan?.lastReview,offers=facilities.pledgeOffers(t);
  const pending=plan?.pledge?.year===universe.year?plan.pledge:null;
  return`<div class="fb-council"><div class="fb-council-head"><div><strong>Booster council</strong><div class="small muted">${pending?`${fbEsc(pending.goal)} for ${fbEsc(pending.units)} units next year.`:offers.length?'Through Week 4, trade one campaign for a pledge. Pick one goal. A miss costs 3 goodwill and 5 points with that group.':'Confidence shapes next season’s gifts. New pledges open at the start of each season.'}</div></div><div class="fb-confidence"><span>${facilities.boosterConfidence(t)}</span><small>${fbEsc(facilities.factionMoodLabel(facilities.boosterConfidence(t)))}</small></div></div>
   <div class="fb-factions">${facilities.BOOSTER_IDS.map(id=>{
    const offer=offers.find(x=>x.id===id),g=facilities.BOOSTER_GROUPS[id],mood=facilities.factionMood(t,id),delta=review?.deltas?.[id],note=review?.notes?.[id]||g.blurb;
    return`<article class="fb-faction" data-fb-faction="${id}"><div class="fb-faction-head"><strong>${fbEsc(g.label)}</strong><span class="fb-mood">${mood}<small>${fbEsc(facilities.factionMoodLabel(mood))}</small></span></div><div class="fb-priority">${fbEsc(g.priority)}${delta?` · <span class="${delta>0?'is-up':'is-down'}">${delta>0?'+':''}${delta} review</span>`:''}</div><div class="fb-meter" role="img" aria-label="${fbEsc(g.label)} confidence ${mood} of 100"><i style="width:${mood}%"></i></div><div class="small muted">${fbEsc(note)}</div>${offer?`<p class="small">${fbEsc(offer.goal)}. Next season · +${offer.units} ${offer.destination==='nil'?'NIL':'to the fund'}.</p>${CTL('Take pledge',`data-fb-pledge="${id}"`)}`:pending?.id===id?'<strong class="fb-active-note">Pledge accepted</strong>':''}</article>`;
   }).join('')}</div></div>`;
 }
 function operationsHTML(t,nilLeft){
  const s=facilities.summary(t),active=s.operations,recommendation=facilities.OPERATING_PLANS[s.recommendation];
  const modeStaff=s.operationsMode===facilities.OPERATIONS_MODE_STAFF;
  const choices=facilities.OPERATING_IDS.map(id=>{
   const plan=facilities.OPERATING_PLANS[id],isActive=active?.id===id,afford=nilLeft>=plan.cost;
   return`<article class="fb-operation${isActive?' is-active':''}" data-fb-operation-choice="${id}"><div class="fb-operation-head"><strong>${fbEsc(plan.label)}</strong><span>${plan.cost} NIL</span></div><div class="small muted">${fbEsc(plan.effect)}</div>${isActive?`<div class="fb-active-note">Funded for ${universe.year}</div>`:CTL(`Fund · ${plan.cost} NIL`,`data-fb-operate="${id}"`,{disabled:!afford||!!active,title:active?'This season’s NIL priority is already funded.':afford?plan.effect:`Needs ${plan.cost} NIL; ${nilLeft} remain`})}</article>`;
  }).join('');
  return`<section class="fb-operations-card" aria-labelledby="fbOperationsTitle"><div class="fb-operations-head"><div><strong id="fbOperationsTitle">Season operations</strong><div class="small muted">Choose one priority this season. It costs two units from the same pool as player and recruit deals.</div></div><div class="fb-pool"><strong>${nilLeft}</strong><small>NIL available</small></div></div>
   <div class="fb-mode-row"><span class="small">Decision maker</span><div class="fb-mode" role="group" aria-label="Season operations decision maker">${CTL('Staff plan','data-fb-operations-mode="staff"',{cls:modeStaff?'is-selected':'',title:'Staff recommend a priority from roster and staff needs'})}${CTL('Coach choice','data-fb-operations-mode="coach"',{cls:modeStaff?'':'is-selected',title:'Choose the season priority yourself'})}</div></div>
   <div class="fb-operations">${choices}</div>
   ${active?`<div class="fb-operation-status is-active">Active: ${fbEsc(facilities.OPERATING_PLANS[active.id].label)}. ${fbEsc(facilities.OPERATING_PLANS[active.id].effect)}</div>`:`<div class="fb-operation-status"><strong>Staff recommend ${fbEsc(recommendation.label)}.</strong> ${modeStaff?'If staff run recruiting they will fund a priority at the start of next season.':'The staff recommendation is ready when you want it.'} ${CTL(`Use staff plan · ${recommendation.cost} NIL`,'data-fb-operations-accept',{disabled:nilLeft<recommendation.cost,title:`${recommendation.effect}`})}</div>`}</section>`;
 }
 function trackHTML(t,row){
  const pips=Array.from({length:row.max},(_,i)=>`<i class="fb-pip${i<row.level?' is-on':''}" aria-hidden="true"></i>`).join('');
  const p=row.project;let action='';
  if(p){
   const pct=Math.round(100*p.paid/p.cost);
   if(p.status==='funding'){
    const fund=facilities.fundOf(t);
    action=`<div class="fb-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${p.cost}" aria-valuenow="${p.paid}"><i style="width:${pct}%"></i></div><div class="small muted">Level ${p.level} · ${p.paid} of ${p.cost} units paid</div><div class="fb-timeline">${fbEsc(p.timeline.label)}</div><div class="fb-actions">${CTL('Put in 1',`data-fb-fund="${fbEsc(p.id)}" data-fb-units="1"`,{disabled:fund<1})}${CTL(`Fund the rest · ${p.cost-p.paid}`,`data-fb-fund="${fbEsc(p.id)}"`,{disabled:fund<1,title:fund<p.cost-p.paid?`Puts in all ${fund} available`:''})}${CTL('Shelve',`data-fb-cancel="${fbEsc(p.id)}"`,{cls:'fb-quiet',title:'Gets back everything paid so far'})}</div>`;
   }else{
    const left=p.opensIn;
    action=`<div class="fb-progress is-built" role="progressbar" aria-valuemin="0" aria-valuemax="${p.cost}" aria-valuenow="${p.cost}"><i style="width:100%"></i></div><div class="small">Under construction · level ${p.level} opens ${left>0?`in ${left} season${left===1?'':'s'} (${p.completeYear})`:'this offseason'}</div><div class="fb-timeline">${fbEsc(p.timeline.label)}</div>`;
   }
  }else if(row.nextCost!=null){
   const l=row.level+1,fits=facilities.activeProjects(t).length<facilities.MAX_PROJECTS;
   const phase=row.id==='stadium'?`${row.nextName}: `:'';
   action=`<div class="small muted">${fbEsc(phase)}Level ${l} costs ${row.nextCost} units, takes ${row.buildSeasons} season${row.buildSeasons===1?'':'s'} to build, then adds about ${row.annualOperatingCost} unit a year in upkeep.</div><div class="fb-actions">${CTL(`Start level ${l}`,`data-fb-start="${row.id}"`,{disabled:!fits,title:fits?'':`Only ${facilities.MAX_PROJECTS} projects at a time`})}</div>`;
  }else action='<div class="small muted">Finished. This is as good as it gets.</div>';
  const stadium=row.id==='stadium'?`<div class="fb-stadium-growth"><span><strong>${facilities.stadiumCapacity(t).toLocaleString()}</strong> seats</span><span><strong>${row.level}</strong> of ${row.max} growth phases</span><span><strong>+${row.level*2}</strong> fan support</span></div>`:'';
  return`<div class="fb-track" data-fb-track="${row.id}"><div class="fb-track-head">${globalThis.DynastyArt?.img(globalThis.DynastyArt.facilityKey(row.id),'dl-art dl-art-track')||''}<strong>${fbEsc(row.label)}</strong><span class="fb-pips" role="img" aria-label="Level ${row.level} of ${row.max}">${pips}</span></div><div class="small muted">${fbEsc(row.blurb)} Each level: ${fbEsc(row.perLevel)}.</div>${stadium}${action}</div>`;
 }
 function cardHTML(t){
  const s=facilities.summary(t),rows=facilities.trackRows(t),nilLeft=nilRemaining(t),nilTotal=nilBudgetFor(t),left=s.campaignsLeft;
  const effects=facilities.effectsText(t);
  const odds=facilities.askChance(t),risky=odds<40;
  const camp=(kind,dest)=>CTL(`${facilities.CAMPAIGNS[kind].label} → ${dest==='nil'?'NIL':'Facilities'}${kind==='ask'?` · ${odds}%`:''}`,`data-fb-campaign="${kind}" data-fb-dest="${dest}"`,{disabled:left<=0,cls:kind==='ask'&&risky?'fb-risky':'',title:kind==='ask'?`${odds}% chance. ${risky?'A refusal costs 4 goodwill, and goodwill is low. Winning brings it back.':'A refusal costs 4 goodwill.'}`:facilities.CAMPAIGNS[kind].blurb});
  const payoffs=(facilities.state(t,false)?.payoffs||[]).slice(-3).reverse();
  const payoffHTML=payoffs.length?`<div class="fb-payoffs"><strong>Recent roster payoffs</strong><ul class="stop-rows">${payoffs.map(x=>`<li><span class="muted">${fbEsc(x.year)}${x.kind==='recovery'?` Wk ${fbEsc(x.week)}`:''}</span> ${fbEsc(x.text)}</li>`).join('')}</ul></div>`:'';
  const log=s.log.length?`<details class="fb-log"><summary>Recent activity</summary><ul>${s.log.slice().reverse().map(x=>`<li><span class="muted">${fbEsc(x.year)}</span> ${fbEsc(x.text)}</li>`).join('')}</ul></details>`:'';
  return`<div class="section-head has-art">${globalThis.DynastyArt?.img('money-bag','dl-art dl-art-head')||''}<div><div class="eyebrow">CAMPUS PROJECTS &amp; BOOSTERS</div><h3>Build the program</h3><div class="muted">Plan multi-season projects, manage the donor coalition and spend one NIL pool on this season’s priority.</div></div></div>
  <div class="fb-summary"><div><span class="small muted">Facilities rating</span><strong>${s.facilities??'—'}</strong></div><div><span class="small muted">Booster fund</span><strong>${s.fund}<small> units</small></strong></div><div><span class="small muted">Goodwill</span><strong>${s.goodwill}<small> ${fbEsc(s.goodwillLabel)}</small></strong></div><div><span class="small muted">Gifts next offseason</span><strong>+${s.income}<small>${s.upkeep?` (${s.gross} − ${Math.min(s.gross,s.upkeep)} upkeep)`:''}</small></strong></div><div><span class="small muted">Campus upkeep</span><strong>${s.upkeep}<small> units / year</small></strong></div><div><span class="small muted">Stadium</span><strong>${s.stadium.capacity.toLocaleString()}<small> seats</small></strong></div><div><span class="small muted">NIL this season</span><strong>${nilLeft}<small> of ${nilTotal}</small></strong></div></div>
  ${effects.length?`<div class="small fb-effects">${effects.map(fbEsc).join(' · ')}</div>`:''}
  ${factionHTML(t)}
  ${operationsHTML(t,nilLeft)}
  <div class="fb-section-label"><strong>Campus project timeline</strong><span class="small muted">Projects stay with the school through a coaching change.</span></div>
  <div class="fb-tracks">${rows.map(r=>trackHTML(t,r)).join('')}</div>
  <div class="fb-money"><div><strong>Raise money</strong><div class="small muted">${left} of ${facilities.CAMPAIGNS_PER_SEASON} campaigns left in ${universe.year}. Choose where the gift goes before you ask.${risky?' Boosters are not in a giving mood, so a major ask is a long shot.':''}</div></div><div class="fb-actions">${camp('dinner','facilities')}${camp('dinner','nil')}${camp('ask','facilities')}${camp('ask','nil')}</div></div>
  <div class="fb-money"><div><strong>Redirect NIL</strong><div class="small muted">Move unspent NIL into the fund. It cannot be moved back this season.</div></div><div class="fb-actions">${CTL('Move 1 NIL to facilities','data-fb-divert="1"',{disabled:nilLeft<1})}${CTL('Move 2','data-fb-divert="2"',{disabled:nilLeft<2})}${CTL('Move 3','data-fb-divert="3"',{disabled:nilLeft<3})}</div></div>${payoffHTML}${log}`;
 }
 function bind(root,t){
  const done=(r,msg)=>{setStatus(r.ok?msg(r):r.reason);if(r.ok)autosaveAfter('management');render()};
  root.querySelectorAll('[data-fb-start]').forEach(b=>b.onclick=()=>done(facilities.startProject(t,b.dataset.fbStart),r=>`Broke ground on ${facilities.TRACKS[r.project.track].label}, level ${r.project.level}.`));
  root.querySelectorAll('[data-fb-fund]').forEach(b=>b.onclick=()=>done(facilities.fundProject(t,b.dataset.fbFund,b.dataset.fbUnits?Number(b.dataset.fbUnits):undefined),r=>r.funded?`Fully funded. ${facilities.TRACKS[r.project.track].label} will open in ${facilities.BUILD_SEASONS[r.project.level-1]} season${facilities.BUILD_SEASONS[r.project.level-1]===1?'':'s'}.`:`Put ${r.amount} unit${r.amount===1?'':'s'} into ${facilities.TRACKS[r.project.track].label}.`));
  root.querySelectorAll('[data-fb-cancel]').forEach(b=>b.onclick=()=>done(facilities.cancelProject(t,b.dataset.fbCancel),r=>`Shelved the project; ${r.refund} unit${r.refund===1?'':'s'} back in the fund.`));
  root.querySelectorAll('[data-fb-campaign]').forEach(b=>b.onclick=()=>done(facilities.campaign(t,b.dataset.fbCampaign,b.dataset.fbDest),r=>r.text));
  root.querySelectorAll('[data-fb-divert]').forEach(b=>b.onclick=()=>done(facilities.divertNil(t,Number(b.dataset.fbDivert)),r=>`Moved ${r.moved} NIL unit${r.moved===1?'':'s'} into the facilities fund.`));
  root.querySelectorAll('[data-fb-pledge]').forEach(b=>b.onclick=()=>done(facilities.acceptPledge(t,b.dataset.fbPledge),r=>`Pledge accepted. ${r.pledge.goal} before the offseason review.`));
  root.querySelectorAll('[data-fb-operate]').forEach(b=>b.onclick=()=>done(facilities.chooseOperatingPlan(t,b.dataset.fbOperate),r=>`Funded ${facilities.OPERATING_PLANS[r.plan.id].label}. ${facilities.OPERATING_PLANS[r.plan.id].effect}`));
  root.querySelectorAll('[data-fb-operations-accept]').forEach(b=>b.onclick=()=>done(facilities.acceptRecommendedOperation(t),r=>`Staff funded ${facilities.OPERATING_PLANS[r.plan.id].label}. ${facilities.OPERATING_PLANS[r.plan.id].effect}`));
  root.querySelectorAll('[data-fb-operations-mode]').forEach(b=>b.onclick=()=>done(facilities.setOperationsMode(t,b.dataset.fbOperationsMode),r=>r.mode===facilities.OPERATIONS_MODE_STAFF?'Staff will recommend the season priority.':'You will make the season priority decision.'));
 }
 function renderFacilities(){
  const host=$('#facilitiesBoosters'),t=selected();
  if(!host||!universe||!t)return;
  facilities.state(t);
  host.innerHTML=cardHTML(t);bind(host,t);
 }
 const renderProgramBeforeFacilities=TAB_RENDERERS.program;
 TAB_RENDERERS.program=()=>{renderProgramBeforeFacilities();renderFacilities()};
 const recoverWeekBeforeFacilities=typeof recoverWeek==='function'?recoverWeek:null;
 if(recoverWeekBeforeFacilities){
  recoverWeek=function recoverWeekWithFacilities(){
   recoverWeekBeforeFacilities.apply(this,arguments);
   for(const team of universe.teams||[])facilities.applyWeeklyRecovery(team);
  };
 }
 // The camp itself calls this before it saves and renders. A camp that first has to load the archive finishes
 // later, so wrapping runSpringCamp/runFallCamp missed its report. The Wire is not rebuilt after a camp, so add the item.
 globalThis.DynastyFacilityCampPayoff=(t,phase,report)=>{
  const item=facilities.recordCampPayoff(t,phase,report);
  if(!item||!isMine(t))return item;
  universe.weeklyHub=[facilities.payoffNews(item),...(universe.weeklyHub||[])];
  return item;
 };
 globalThis.DynastyFacilityNews=t=>t&&isMine(t)?facilities.newsItems(t):[];
}
