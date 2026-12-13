'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {makeRecruitingActionSystem}=require('../recruiting-actions');
const {loadEngine}=require('../tools/harness');

function fixture(options={}){
 const u={phase:'regular',week:2,year:2027,recruits:[]};
 const t={id:1,name:'Chicago Metropolitan',prestige:75,development:80,nil:64,fan_support:64,facilities:64,academics:70,w:3,l:1};
 const create=id=>({id,name:'Recruit '+id,priority:'Prestige',pos:'QB',stars:3,interest:52,relationship:30});
 const r=create('A'),other=create('B');
 u.recruits.push(r,other);
 const api=makeRecruitingActionSystem({
  getUniverse:()=>u,priorities:['Prestige','Development','Early Role','Scheme Fit','Campus Life','NIL'],
  clamp:(v,min,max)=>Math.min(max,Math.max(min,v)),scholarshipCapacity:()=>17,
  unitStrength:()=>60,schemeFit:()=>75,ensureTargeted:p=>{p.targeted=true},
  scheduleVisit:(p,week)=>{p.visitWeek=week;p.visit=true},
  rankTeams:p=>[120,115,110,105,100].map((score,i)=>({score,name:'Rival '+i})).concat({score:93+api.pitchBoost(p,t),name:t.name}),
  canTake:()=>true,commit:()=>false,...options
 });
 const act=(kind,opts,p=r)=>api.perform(p,t,kind,opts);
 const prepare=(p=r)=>{assert.ok(act('call',{},p).ok);assert.ok(act('offer',{},p).ok)};
 return{u,t,r,other,api,act,prepare};
}

test('follow-ups need a prior conversation and an offer, and a stale contact can be renewed',()=>{
 const {u,t,r,api,act}=fixture();
 act('call');
 assert.match(api.followUp(r,t).reason,/scholarship/);
 act('offer');
 assert.match(api.followUp(r,t).reason,/made contact/);
 u.week++;
 assert.ok(api.followUp(r,t).ok);
 u.week++;
 assert.ok(api.followUp(r,t).ok);
 u.week++;
 assert.equal(api.followUp(r,t).ok,false);
 act('pitch',{topic:'Prestige'});
 assert.equal(api.followUp(r,t).ok,false);
 u.week++;
 assert.ok(api.followUp(r,t).ok);
});

test('a booked or cancelled weekend earns nothing until the recruit actually attends',()=>{
 const {u,t,r,other,api,act}=fixture();
 act('offer');
 act('offer',{},other);
 t.schedule=[{week:4,home:t.name,away:'Rival'}];
 assert.ok(act('visit',{visitWeek:4,focus:'scheme_fit'}).ok);
 assert.ok(act('visit',{visitWeek:4},other).ok);
 assert.ok(api.cancelWeekend(other,t).ok);
 u.week=3;
 assert.equal(api.followUp(r,t).ok,false);
 u.week=4;
 t.schedule[0].played=true;
 const rows=api.prepareWeekend(t);
 assert.equal(api.weekendPitch(rows,r,t,13),14.5);
 assert.equal(api.followUp(r,t).ok,false);
 api.finishWeekend(rows);
 assert.ok(api.followUp(r,t).ok);
 assert.equal(api.followUp(other,t).ok,false);
});

test('the preview respects undisclosed dealbreakers and never spends on a known blocker',()=>{
 const {u,t,api,act,prepare}=fixture({unitStrength:()=>89,schemeFit:()=>20});
 Object.assign(t,{development:25,prestige:25,nil:25,facilities:25,fan_support:25});
 const p=Array.from({length:100},(_,i)=>({id:'p'+i,name:'Recruit',priority:'Prestige',pos:'WR',interest:45})).find(x=>api.motivesFor(x).dealbreaker);
 assert.ok(p);
 prepare(p);
 u.week++;
 assert.ok(api.followUp(p,t).ok,'a hidden dealbreaker cannot leak through the action gate');
 act('call',{},p);act('call',{},p);
 assert.match(api.followUp(p,t).reason,/requirement/);
 const before=api.hoursLeft(t);
 assert.equal(act('followup',{plan:'close'},p).ok,false);
 assert.equal(api.hoursLeft(t),before);
});

test('current contact cannot erase an earlier qualifying call when the rolling history fills up',()=>{
 const {u,t,r,api,act,prepare}=fixture();
 u.recruitingActions={migrated:true};
 prepare();u.week++;
 for(let i=0;i<10;i++)assert.ok(act('call').ok);
 assert.ok(api.followUp(r,t).ok);
});

test('visit focus reflects real team strengths and only disclosed priorities',()=>{
 const {api,t,r}=fixture();
 assert.equal(api.visitFocusFit(t,r,'balanced').bonus,0);
 assert.equal(api.visitFocusFit(t,r,'early_role').bonus,.6);
 r.priority='Early Role';
 assert.equal(api.visitFocusFit(t,r,'early_role').bonus,1.5);
 assert.equal(api.visitFocusFit({...t,development:10},r,'scheme_fit').bonus,-.8);
 for(let i=0;i<100;i++){
  const p={...r,id:'test'+i};
  if(api.motivesFor(p).secondary!=='NIL')continue;
  assert.equal(api.visitFocusFit(t,p,'campus_nil').bonus,.6);
  api.perform(p,t,'call');api.perform(p,t,'call');
  assert.equal(api.visitFocusFit(t,p,'campus_nil').bonus,1.5);
  return;
 }
 assert.fail('No NIL secondary found in the fixture');
});

test('choosing trust spends real hours, counts once and previews capped gains including territory',()=>{
 const {api,u,t,r,other,act,prepare}=fixture({territoryBonus:()=>1.5});
 prepare();prepare(other);u.week++;
 r.interest=99;r.relationship=98;
 const before=JSON.stringify([t,r]),preview=api.followUp(r,t);
 assert.deepEqual(preview.trust,{dI:1,dR:2});
 assert.equal(act('followup').ok,false);
 assert.equal(act('followup',{plan:'other'}).ok,false);
 assert.equal(JSON.stringify([t,r]),before,'invalid plans and previews change nothing');
 const result=act('followup',{plan:'trust'});
 assert.ok(result.ok);
 assert.deepEqual([result.dI,result.dR,r.interest,r.relationship],[1,2,100,100]);
 assert.equal(api.weekInfo(t).spent,4);
 assert.equal(api.deskSummary(t).actions.followup,1);
 assert.ok(api.workedThisWeek(r,t));
 assert.equal(api.followUp(other,t).spentOn,r.name);
 assert.equal(act('followup',{plan:'close'},other).ok,false);
 api.staffPlan(u.recruits,t);
 assert.equal(api.deskSummary(t).actions.followup,1,'staff never spend this choice');
 u.week++;
 assert.equal(api.followUp(other,t).spentOn,null);
 assert.equal(api.followUp(r,t).used,true);
 assert.equal(act('followup',{plan:'trust'}).ok,false);
 assert.equal(api.followUp(other,t).trust.dI,5);
 assert.ok(act('followup',{plan:'trust'},other).ok);
 u.year++;
 assert.equal(api.followUp(other,t).used,false);
 assert.equal(api.followUp(other,t).spentOn,null);
});

test('a closing pitch can save a Top 5 place and expires after exactly one recruiting update',()=>{
 const {api,u,t,r,other,act,prepare}=fixture();
 u.recruitingActions={migrated:true};
 u.week=9;
 prepare();prepare(other);
 u.week=10;
 assert.equal(r.interest,other.interest);
 const base=api.pitchBoost(r,t);
 assert.ok(act('followup',{plan:'close'}).ok);
 assert.equal(api.pitchBoost(r,t),base+6);
 assert.equal(api.pitchBoost(r,{id:2}),0);
 assert.equal(api.pitchBoost(other,t),base);
 assert.equal(r.interest,other.interest,'the pitch awards no direct interest');
 u.week++;
 api.runFunnel(u.recruits,t);
 assert.ok(r.funnel.top5.includes(t.name));
 assert.ok(!other.funnel.top5.includes(t.name));
 assert.equal(api.pitchBoost(r,t),base);
 assert.equal(api.followUp(r,t).active,false);
});

test('a closed calendar, loss of eligibility or too few hours blocks the spend',()=>{
 const {api,u,t,r,act,prepare}=fixture({recruitBlocked:(_t,p)=>p.blocked});
 prepare();u.week++;
 for(const props of [{targeted:false},{blocked:true},{committed:'Rival'},{funnel:{season:u.year,cut:{at:'top5',week:3}}}]){
  const copy={...r,...props};
  assert.equal(act('followup',{plan:'close'},copy).ok,false);
 }
 u.phase='complete';
 assert.equal(act('followup',{plan:'close'}).ok,false);
 u.phase='regular';
 assert.equal(api.weekInfo(t).spent,0);
 const ledger=api.ensureWeek(t);
 ledger.spent=ledger.budget-3;
 assert.match(act('followup',{plan:'close'}).reason,/3 recruiting hours/);
 assert.equal(api.followUp(r,t).spentOn,null);
 assert.equal(api.hoursLeft(t),3);
});

test('a default staff-run dynasty retains both the coach slot and closing pitch across save and advance',async()=>{
 const e=loadEngine({seed:4471,fullRuntime:true});
 e.setUserTeam('Chicago Metropolitan');
 await e.loadSchools();e.initUniverse();
 const a=globalThis.DynastyRecruitingActions,desk=globalThis.DynastyRecruitingDesk;
 const t=desk.team(),p=e.universe.recruits.find(x=>!x.committed&&!e.recruitBlocked(t,x)&&!a.dealbreakerUnmet(x,t));
 a.setAuto(e.universe,true);
 a.perform(p,t,'call');a.perform(p,t,'offer');
 e.simWeek(true);
 assert.match(desk.html(p.id),/data-ra-plan="close"/);
 assert.match(desk.html(p.id),/data-ra-plan="trust"/);
 const base=e.recruitPitch(t,p);
 assert.ok(a.perform(p,t,'followup',{plan:'close'}).ok);
 assert.equal(e.recruitPitch(t,p),base+6);
 e.universe=JSON.parse(JSON.stringify(e.packUniverse(e.universe)));
 e.normalizeUniverse();
 const r=desk.recruit(p.id),school=desk.team();
 assert.ok(a.isAuto(e.universe));
 assert.equal(a.followUp(r,school).spentOn,p.name);
 assert.ok(a.followUp(r,school).active);
 assert.equal(a.weekInfo(school).spent,4);
 assert.doesNotMatch(desk.html(p.id),/data-ra-plan="close"/);
 e.simWeek(true);
 assert.equal(a.followUp(r,school).active,false);
 assert.equal(a.followUp(r,school).spentOn,null);
 assert.equal(a.followUp(r,school).used,true);
 assert.equal(a.deskSummary(school).actions.followup,1);
});
