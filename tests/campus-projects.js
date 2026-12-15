const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
const {makeFacilitySystem}=require('../facilities-boosters.js');

const USER='Chicago Metropolitan';

function fixture({year=2030,nilLeft=12,team={}}={}){
 const u={year,week:0,events:[],nextEventId:1};
 const F=makeFacilitySystem({
  getUniverse:()=>u,
  clamp:(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),
  nilRemaining:t=>typeof nilLeft==='function'?nilLeft(t):Math.max(0,nilLeft-(t.nilSpent||0))
 });
 const t={
  id:41,name:'Test State',fan_support:62,prestige:64,resources:58,nil:61,facilities:63,
  staff:{HC:{id:'hc',contractYears:3},OC:{id:'oc',contractYears:3},DC:{id:'dc',contractYears:3},RC:{id:'rc',contractYears:3}},
  roster:[],commits:[],...team
 };
 return{u,F,t};
}

test('old facility saves migrate into school-owned campus plans with stadium capacity and timelines',()=>{
 const {u,F,t}=fixture();
 t.facilityPlan={fund:9,levels:{training:2},projects:[{track:'stadium',level:1,cost:4,paid:3}],completed:[]};
 const p=F.state(t),before=F.stadiumCapacity(t);
 assert.equal(p.version,2);
 assert.equal(F.fundOf(t),9);
 assert.equal(F.level(t,'training'),2);
 assert.equal(p.projects[0].startedYear,u.year);
 assert.equal(p.projects[0].completeYear,null);
 assert.equal(p.operationsMode,F.OPERATIONS_MODE_STAFF);
 assert.deepEqual(Object.keys(p.factions).sort(),F.BOOSTER_IDS.slice().sort());
 assert.match(F.trackRows(t).find(x=>x.id==='stadium').project.timeline.label,/Started 2030 · awaiting funding/);
 assert.ok(F.stadiumGrowth(t).nextCapacity>before,'the next stadium phase has a visible capacity target');

 p.fund=5;
 assert.equal(F.fundProject(t,p.projects[0].id).funded,true);
 F.newSeason(t,{wins:7,expected:7});
 u.year++;
 const report=F.newSeason(t,{wins:7,expected:7});
 assert.deepEqual(report.opened,[{track:'stadium',level:1}]);
 assert.equal(F.level(t,'stadium'),1);
 assert.ok(F.stadiumCapacity(t)>before);
 assert.match(F.effectsText(t).join(' '),/seats/);
 assert.equal(t.fan_support,64);
});

test('booster factions respond to the actual record, class size and promise outcomes',()=>{
 const {u,F,t}=fixture();
 t.commits=Array.from({length:17},(_,i)=>({id:`r${i}`}));
 t.roster=[
  {id:'p1',morale:70,promises:[{id:'fulfilled',status:'FULFILLED',resolvedSeason:u.year-1}]},
  {id:'p2',morale:65,promises:[{id:'broken',status:'BROKEN',resolvedSeason:u.year-1}]}
 ];
 const p=F.state(t),before={...p.factions};
 const report=F.newSeason(t,{wins:10,expected:7,champion:true,commits:t.commits.length});
 assert.equal(report.factions.promises.fulfilled,1);
 assert.equal(report.factions.promises.broken,1);
 assert.ok(p.factions.performance>before.performance,'a title season lifts the results faction');
 assert.ok(p.factions.players<before.players,'a broken promise hurts the player faction');
 assert.ok(p.factions.talent>before.talent,'a full class helps recruiting');
 assert.match(p.lastReview.notes.performance,/10 wins against 7 expected/);
 assert.match(p.lastReview.notes.players,/1 broken/);
 assert.match(p.lastReview.notes.talent,/17 signed commitments/);
 assert.ok(F.boosterConfidence(t)>=0&&F.boosterConfidence(t)<=100);
});

test('one operating pool funds one bounded alternative and cannot spend or reward twice',()=>{
 const {u,F,t}=fixture();
 const p=F.state(t),budget=12;
 assert.equal(F.operation(t),null);
 const first=F.chooseOperatingPlan(t,'recruiting');
 assert.equal(first.ok,true);
 assert.equal(t.nilSpent,2);
 assert.equal(F.operationEffect(t,'recruiting'),2);
 assert.equal(F.hoursBonus(t),2);
 const again=F.chooseOperatingPlan(t,'support');
 assert.equal(again.ok,false);
 assert.equal(again.duplicate,false);
 assert.equal(t.nilSpent,2,'picking a second priority spends nothing');
 const same=F.chooseOperatingPlan(t,'recruiting');
 assert.equal(same.ok,false);
 assert.equal(same.duplicate,true);
 assert.equal(t.nilSpent,2);
 assert.deepEqual(p.receipts[`OPERATIONS_${u.year}`],{kind:'operations',id:'recruiting',cost:2,year:u.year,selectedBy:'coach'});

 u.year++;
 t.nilSpent=0;
 assert.equal(F.chooseOperatingPlan(t,'support').ok,true);
 assert.equal(F.operationEffect(t,'support'),8);
 assert.equal(F.hoursBonus(t),0,'last season’s recruiting push does not carry over');
 assert.equal(t.nilSpent,2);
 assert.equal(budget-t.nilSpent,10);
});

test('the reservation-aware remaining balance is the only authority for operating spend',()=>{
 const {F,t}=fixture({nilLeft:()=>1});
 const result=F.chooseOperatingPlan(t,'retention');
 assert.equal(result.ok,false);
 assert.match(result.reason,/Only 1 NIL unit remain/);
 assert.equal(t.nilSpent,undefined,'a refused priority spends nothing');
 assert.equal(F.operation(t),null);
});

test('staff mode recommends from real needs and auto-spends only when staff already run recruiting',()=>{
 const {u,F,t}=fixture();
 t.roster=[{id:'p1',morale:70,promises:[{id:'broken',status:'BROKEN',resolvedSeason:u.year-1}]}];
 assert.equal(F.recommendedOperatingPlan(t),'support');
 const first=F.newSeason(t,{wins:4,expected:7,commits:10});
 assert.equal(first.operations,null,'coach-managed recruiting still leaves the operation for the coach');
 assert.equal(t.nilSpent,undefined);

 u.year++;
 u.recruitingActions={auto:true};
 const second=F.newSeason(t,{wins:5,expected:7,commits:9});
 assert.equal(second.operations.id,'support');
 assert.equal(t.nilSpent,2);
 assert.equal(F.operation(t).selectedBy,'staff');
 const before=t.nilSpent;
 const duplicate=F.newSeason(t,{wins:5,expected:7,commits:9});
 assert.equal(duplicate.duplicate,true);
 assert.equal(t.nilSpent,before);
});

test('yearly gifts and project rewards are receipted so repeated hook calls are harmless',()=>{
 const {u,F,t}=fixture();
 const p=F.state(t);
 p.fund=4;p.goodwill=60;
 const started=F.startProject(t,'training').project;
 F.fundProject(t,started.id);
 u.year++;
 const first=F.newSeason(t,{wins:8,expected:7,commits:14});
 const once={fund:p.fund,levels:JSON.stringify(p.levels),events:u.events.length,review:JSON.stringify(p.lastReview)};
 const second=F.newSeason(t,{wins:8,expected:7,commits:14});
 assert.equal(second.duplicate,true);
 assert.equal(second.income,0,'a duplicate hook reports no new income');
 assert.deepEqual({fund:p.fund,levels:JSON.stringify(p.levels),events:u.events.length,review:JSON.stringify(p.lastReview)},once);
 assert.deepEqual(first.opened,[{track:'training',level:1}]);

 const ai=fixture().t;
 ai.id=42;ai.name='Other School';u.year++;
 const aiFirst=F.aiSeason(ai,{wins:6,expected:6,commits:12});
 const aiOnce=JSON.stringify(ai.facilityPlan);
 const aiSecond=F.aiSeason(ai,{wins:6,expected:6,commits:12});
 assert.equal(aiSecond.duplicate,true);
 assert.equal(JSON.stringify(ai.facilityPlan),aiOnce,'a duplicate AI season hook cannot fund or start twice');
});

test('campus plans travel with the school through save and coaching change',()=>{
 const {u,F,t}=fixture();
 const p=F.state(t);
 p.fund=11;p.factions.players=24;
 F.startProject(t,'stadium');
 F.chooseOperatingPlan(t,'support');
 const saved=JSON.parse(JSON.stringify(t));
 const newJob={id:99,name:'New Job',fan_support:60,prestige:60,resources:60,nil:60,roster:[],staff:{}};
 const restored=F.state(saved);
 assert.equal(saved.name,t.name);
 assert.equal(restored.projects[0].track,'stadium');
 assert.equal(restored.fund,11,'funding the priority only spent NIL, not the construction fund');
 assert.equal(restored.factions.players,27);
 assert.equal(F.operation(saved).id,'support');
 assert.equal(F.operation(newJob),null,'the project does not follow the coach');
 assert.equal(F.state(newJob,false),null);
 assert.equal(u.year,2030);
});

test('the funded player-support priority changes the existing transfer-risk calculation',async()=>{
 const e=loadEngine({seed:52002,fullRuntime:true});
 e.setUserTeam(USER);await e.loadSchools();e.initUniverse();
 const F=globalThis.DynastyFacilities,t=e.T(USER),player=t.roster.find(p=>!p.promises?.some(q=>q.status==='ACTIVE'));
 player.morale=20;player.currentSchoolId=t.id;
 const before=e.transferRisk(player);
 const result=F.chooseOperatingPlan(t,'support');
 assert.equal(result.ok,true);
 const after=e.transferRisk(player);
 assert.equal(after,Math.max(0,before-8));
 assert.equal(e.nilRemaining(t),e.nilBudgetFor(t)-2);
});

test('the Program page exposes the playable council, priorities, stadium phases and project timeline',async()=>{
 const e=loadEngine({seed:52001,fullRuntime:true});
 e.setUserTeam(USER);await e.loadSchools();e.initUniverse();
 const F=globalThis.DynastyFacilities,t=e.T(USER),p=F.state(t),host=document.querySelector('#facilitiesBoosters');
 p.fund=12;
 t.roster[0].promises??=[];
 t.roster[0].promises.push({id:'ui-promise',status:'BROKEN',resolvedSeason:e.universe.year-1});
 e.TAB_RENDERERS.program();
 assert.match(host.innerHTML,/Booster council/);
 assert.match(host.innerHTML,/Stadium Society/);
 assert.match(host.innerHTML,/Season operations/);
 assert.match(host.innerHTML,/Coordinator continuity/);
 assert.match(host.innerHTML,/Player support/);
 assert.match(host.innerHTML,/Recruiting push/);
 assert.match(host.innerHTML,/Campus project timeline/);
 assert.match(host.innerHTML,/data-fb-operate="support"/);
 assert.match(host.innerHTML,/data-fb-operations-mode="staff"/);
 assert.match(host.innerHTML,/seats/);
 assert.equal((host.innerHTML.match(/data-fb-campaign=/g)||[]).length,4);
 assert.equal((host.innerHTML.match(/class="fb-track"/g)||[]).length,3);
});

test('a stadium quote stays fixed through changes in prestige, mood and ownership',()=>{
 const {u,F,t}=fixture();
 const p=F.state(t),before=F.stadiumGrowth(t);
 p.fund=5;
 const project=F.startProject(t,'stadium').project;
 F.fundProject(t,project.id);
 t.prestige=96;t.fan_support=89;
 assert.equal(F.stadiumCapacity(t),before.capacity,'a better record did not create seats');
 u.year++;
 const report=F.aiSeason(t,{wins:10,expected:7});
 assert.deepEqual(report.opened,[{track:'stadium',level:1}]);
 assert.equal(F.stadiumCapacity(t),before.nextCapacity);
 assert.equal(F.stadiumCapacity(t)-before.capacity,2500);
});

test('no budget or project follows the coach to another program',async()=>{
 const e=loadEngine({seed:52003,fullRuntime:true});await e.loadSchools();e.setUserTeam(USER);e.initUniverse();
 const F=globalThis.DynastyFacilities,t=e.T(USER),other=e.universe.teams.find(x=>x!==t);
 const old=e.nilBudgetFor(t),newBudget=e.nilBudgetFor(other);
 const gift=F.campaign(t,'dinner','nil');
 assert.ok(gift.units);
 const project=F.startProject(t,'stadium').project;
 F.fundProject(t,project.id,1);
 e.setUserTeam(other.name);
 assert.equal(e.nilBudgetFor(t),old+gift.units);assert.equal(e.nilBudgetFor(other),newBudget);
 assert.equal(F.activeProjects(other).length,0);
 assert.equal(F.projectFor(t,'stadium').paid,1);
});

test('the same last two available units can complete the stadium or keep a coordinator',async()=>{
 const e=loadEngine({seed:52004,fullRuntime:true});await e.loadSchools();e.setUserTeam(USER);e.initUniverse();
 const F=globalThis.DynastyFacilities,u=e.universe,t=e.T(USER);
 u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'departures',['review'],{});
 const c=t.staff.OC;
 c.salary=1.4;c.loyalty=50;c.playCallAuthority='shared';c.ambition=60;
 const dest=u.teams.find(x=>x.id!==t.id&&e.teamStaffBudget(x)-e.teamStaffSpend(x)>=1&&x.staff.OC.salary>=1.9);
 assert.ok(dest);
 const o=e.openCoordinatorRetention(t,'OC',dest);
 assert.ok(o&&o.askSalary>=1.7);
 const terms={salary:Math.round((o.askSalary-.3)*10)/10,years:o.outside.years,authority:o.outside.authority};
 assert.ok(terms.salary<=e.teamStaffBudget(t)-e.teamStaffSpend(t)+c.salary);
 t.nilSpent=e.nilBudgetFor(t)-2;
 const project=F.startProject(t,'stadium').project;
 const start=JSON.stringify(e.packUniverse(u));
 assert.equal(F.divertNil(t,2).ok,true);
 assert.ok(F.fundProject(t,project.id).funded);
 assert.equal(F.chooseOperatingPlan(t,'retention').ok,false);
 assert.equal(e.nilRemaining(t),0);
 assert.match(e.resolveCoordinatorRetention(o.id,terms).reason,/declined/);
 assert.equal(dest.staff.OC.id,c.id);
 e.installSave({userTeam:USER,universe:JSON.parse(start)});
 const back=e.T(USER);
 assert.equal(e.nilRemaining(back),2);
 assert.equal(F.chooseOperatingPlan(back,'retention').ok,true);
 assert.equal(e.nilRemaining(back),0);
 assert.equal(F.divertNil(back,1).ok,false);
 assert.match(e.coordinatorRetentionHTML(back),/continuity/i);
 assert.match(e.resolveCoordinatorRetention(o.id,terms).reason,/stays at/);
 assert.equal(back.staff.OC.id,c.id);
 assert.equal(back.staff.OC.salary,terms.salary);
 assert.equal(F.projectFor(back,'stadium').paid,0);
 assert.equal(e.resolveCoordinatorRetention(o.id,terms).ok,false);
});

test('a donor pledge is a single school decision, pays after success and carries a cost on failure',()=>{
 const {u,F,t}=fixture();
 u.phase='regular';u.week=2;
 const pledge=F.acceptPledge(t,'capital');
 assert.ok(pledge.ok);assert.equal(F.acceptPledge(t,'talent').ok,false);
 assert.equal(F.nilBonus(t),0);
 const p=F.state(t);p.fund=5;
 const project=F.startProject(t,'training').project;
 F.fundProject(t,project.id);
 u.year++;u.week=0;
 const report=F.newSeason(t,{wins:7,expected:7});
 assert.ok(report.pledge.met);
 assert.ok(report.pledge.paid>0);
 const fund=p.fund;
 assert.equal(F.newSeason(t,{wins:7,expected:7}).duplicate,true);
 assert.equal(p.fund,fund);
 const playerDeal=F.acceptPledge(t,'players');
 assert.ok(playerDeal.ok);
 u.events.push({type:'PROMISE_BROKEN',season:u.year,schoolIds:[t.id],playerIds:['gone'],metadata:{promiseId:'old'}});
 u.year++;
 const lost=F.newSeason(t,{wins:7,expected:7});
 assert.equal(lost.pledge.met,false);assert.equal(lost.pledge.paid,0);
 assert.equal(lost.factions.promises.broken,1,'a broken promise still counts if the player left');
 assert.ok(lost.factions.deltas.players<0);
 u.week=9;
 assert.equal(F.acceptPledge(t,'performance').ok,false,'cannot accept after knowing the result');
});

test('retrying the real season boundary preserves every current deal, operation, reservation and gift',async()=>{
 const e=loadEngine({seed:52007,fullRuntime:true});await e.loadSchools();e.setUserTeam(USER);e.initUniverse();
 const t=e.T(USER),u=e.universe,F=globalThis.DynastyFacilities;
 u.recruitingActions={auto:true};u.year++;
 e.resetNilSeason();
 assert.equal(t.nilSpent,2);
 assert.ok(F.operation(t));
 const r=u.recruits.find(r=>!r.committed);
 assert.ok(e.reserveRecruitNil(t,r,1).ok);
 assert.ok(e.signNilDeal(t,t.roster[0],false).ok);
 const digest=()=>JSON.stringify(u.teams.map(t=>[t.id,t.nilReserved,t.nilSpent,F.fundOf(t),F.operation(t)]));
 const before=digest();
 e.resetNilSeason();
 assert.ok(digest()===before,'a second rollover within the same year cannot refund or deposit money');
});

test('the talent pledge counts enrollments and does not pay for a commitment cut from the class',async()=>{
 const e=loadEngine({seed:52008,fullRuntime:true});await e.loadSchools();e.setUserTeam(USER);e.initUniverse();
 const t=e.T(USER),u=e.universe,F=globalThis.DynastyFacilities;
 assert.ok(F.acceptPledge(t,'talent').ok);
 t.commits=Array(15).fill('commitment');
 u.offseason=e.makeOffseasonState(u.year,'preseason',['review','departures','signing'],{});
 u.offseason.reports.signing={[t.id]:{signed:14}};
 u.year++;e.resetNilSeason();
 const review=F.state(t).lastReview;
 assert.equal(review.pledge.met,false);assert.equal(review.pledge.paid,0);
 assert.match(review.notes.talent,/14 signed/);
});

test('staff cannot spend for an incoming transfer’s previous school promises',()=>{
 const {t,F,u}=fixture();
 t.roster=[{id:'transfer',morale:72,promises:[{status:'BROKEN',resolvedSeason:u.year-1,schoolId:300}]}];
 assert.equal(F.promiseReview(t).broken,0);
 assert.equal(F.recommendedOperatingPlan(t),'recruiting');
});

test('the Championship Trust rewards a saved coordinator, not merely a funded plan',()=>{
 const {u,F,t}=fixture();
 const other=JSON.parse(JSON.stringify(t));
 const before=F.factionMood(t,'performance');
 assert.equal(F.chooseOperatingPlan(t,'retention').ok,true);
 assert.equal(F.factionMood(t,'performance'),before);
 u.year++;
 const review=status=>({wins:7,expected:7,coordinators:[{status}]});
 const stay=F.newSeason(t,review('retained')),leave=F.newSeason(other,review('declined'));
 assert.ok(stay.factions.after.performance>leave.factions.after.performance);
 assert.match(stay.factions.notes.performance,/1 stayed, 0 left/);
 assert.match(leave.factions.notes.performance,/0 stayed, 1 left/);
});
