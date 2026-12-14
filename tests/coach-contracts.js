'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
async function setup(seed,fullRuntime=false){
 const e=loadEngine({seed,fullRuntime});await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const u=e.universe,t=e.T('Chicago Metropolitan');t.prestige=42;t.w=10;t.l=2;
 return {e,u,t};
}
function review({e,u}){
 u.phase='complete';u.week=12;u.offseason=e.makeOffseasonState(u.year,'review');
 assert.equal(e.advanceOffseasonPhase(),true);
}
function reopen({e,u,t}){
 const other=u.teams.find(x=>x.id!==t.id);
 u.careerInvitations={year:u.year,schoolId:t.id,offers:[{schoolId:other.id,name:other.name}]};
 return other;
}

test('an old career can read its term without modifying a save, and rolls on without forcing a decision',async()=>{
 const {e,u,t}=await setup(5201);
 assert.equal(e.coachAgreement(t).until,u.year+2);
 assert.equal(u.tenure??null,null);
 u.tenure={school:t.name,startYear:u.year-8,seasons:[],closed:false};
 const before=JSON.stringify(u.tenure);assert.equal(e.coachAgreement(t).until,u.year);
 assert.equal(JSON.stringify(u.tenure),before);
 assert.deepEqual(e.contractOptions(t),[]);
 assert.equal(e.signCoachContract(t,'anchor').ok,false);
 review({e,u});
 assert.equal(e.coachAgreement(t).until,u.year+1);
 assert.equal(e.hasPendingCareerChoice(),false);
 assert.equal(e.advanceOffseasonPhase(),true);
 assert.deepEqual(e.contractOptions(t),[]);
});

test('accepting the guarantee closes invitations, survives reload and limits losses without adding money',async()=>{
 const x=await setup(5202),{e,u,t}=x;review(x);
 const invited=u.careerInvitations.offers[0],before=e.nilRemaining(t),conf=t.adminConfidence;
 assert.deepEqual(e.contractOptions(t).map(o=>o.id),['anchor','open']);
 assert.equal(e.signCoachContract(t,'invalid').ok,false);
 assert.equal(e.signCoachContract(t,'anchor').ok,true);
 assert.equal(e.acceptPost(invited.schoolId).ok,false);
 assert.equal(e.signCoachContract(t,'open').ok,false);
 assert.equal(u.events.filter(x=>x.type==='CONTRACT_EXTENDED').length,1);
 assert.equal(t.adminConfidence,conf);
 assert.equal(e.nilRemaining(t),before);
 const c=e.coachAgreement(t);assert.equal(c.until,u.year+4);
 e.universe=JSON.parse(JSON.stringify(e.packUniverse(u)));e.normalizeUniverse();
 const team=e.T(t.name);assert.deepEqual(e.coachAgreement(team),c);
 e.universe.year++;team.w=0;team.l=12;team.adminConfidence=65;
 const snapshot=JSON.parse(JSON.stringify(team)),guarded=e.adminSeasonReview(team);
 e.universe.tenure.contract=null;Object.assign(team,snapshot);
 const ordinary=e.adminSeasonReview(team);
 assert.equal(guarded.delta,ordinary.delta+6);
 assert.equal(guarded.contractAdjustment,6);
});

test('a negotiated exit clause rewards beating the target and waives the next school’s buyout',async()=>{
 const x=await setup(5203),{e,u,t}=x;review(x);
 assert.equal(e.signCoachContract(t,'open').ok,true);u.year++;
 const other=reopen(x),quote=e.postTerms(other,false);
 assert.equal(quote.buyout,0);assert.equal(quote.penalty,0);
 t.w=12;t.l=0;
 assert.equal(e.adminSeasonReview(t).contractAdjustment,4);
 const moved=e.acceptPost(other.id);
 assert.equal(moved.ok,true);assert.equal(moved.team.adminConfidence,quote.confidence);
 assert.equal(e.coachAgreement(other).kind,'standard');
 assert.equal(e.acceptPost(other.id).ok,false);
});

test('only an early voluntary departure charges the quoted buyout, once, to the hiring board',async()=>{
 for(const forced of [false,true]){
  const x=await setup(5204),{e,u,t}=x;review(x);
  if(forced)e.closeTenure('let go');
  const o=forced?u.jobOffers[0]:u.careerInvitations.offers[0],team=e.T(o.name);
  const terms=e.postTerms(team,forced),money=e.nilRemaining(team);
  assert.equal(terms.buyout,forced?0:2);assert.equal(terms.penalty,forced?0:4);
  if(!forced)assert.match(e.careerPostHTML(),/\$2M buyout/);
  assert.equal(e.acceptPost(team.id).ok,true);
  assert.equal(team.adminConfidence,terms.confidence);assert.equal(e.nilRemaining(team),money);
  assert.equal(e.acceptPost(team.id).ok,false);
  assert.equal(u.events.find(x=>x.type==='TENURE_STARTED').metadata.buyout,terms.buyout);
  assert.equal(u.careerHistory[0].schoolId,t.id);
 }
});

test('résumé credit follows a coach across jobs and counts each championship once',async()=>{
 const {e,u,t}=await setup(5205);
 u.tenure={startYear:u.year,school:t.name,seasons:[{year:u.year,w:14,l:1,champ:true}],closed:false};
 const profile=e.coachStanding(),ceiling=e.hiringCeiling();
 assert.equal(profile.titles,1);assert.equal(profile.marketBonus,4);
 u.tenure.seasons[0].champ=false;assert.equal(e.hiringCeiling(),ceiling-4);
 u.tenure.seasons[0].champ=true;e.closeTenure('moved on');
 assert.deepEqual(e.coachStanding(),profile);
 e.acceptPost(u.jobOffers[0].schoolId);
 assert.equal(e.coachStanding().titles,1);
});

test('same-year decisions cannot be reopened from a different program or an expired invitation',async()=>{
 const x=await setup(5206),{e,u,t}=x;review(x);
 const other=e.T(u.careerInvitations.offers[0].name);
 e.setUserTeam(other.name);assert.equal(e.signCoachContract(t,'anchor').ok,false);
 assert.equal(e.signCoachContract(other,'anchor').ok,false);
 e.setUserTeam(t.name);e.advanceOffseasonPhase();
 assert.equal(e.signCoachContract(t,'anchor').ok,false);
});

test('finishing the term triggers a free departure window, even after the automatic one-year renewal',async()=>{
 for(const kind of ['standard','anchor','open']){
  const x=await setup(5207),{e,u,t}=x;
  u.tenure={school:t.name,startYear:u.year-3,seasons:[],closed:false,contract:{kind,until:u.year}};
  review(x);
  assert.equal(e.coachAgreement(t).until,u.year+1);
  const target=e.T(u.careerInvitations.offers[0].name),offer=e.postTerms(target,false);
  assert.equal(offer.buyout,0,kind);assert.equal(offer.penalty,0,kind);
  assert.equal(e.acceptPost(target.id).ok,true);assert.equal(target.adminConfidence,offer.confidence);
 }
});
test('a coach cannot cash in an unexpired guarantee for a free departure',async()=>{
 const x=await setup(5209),{e,u,t}=x;
 u.tenure={school:t.name,startYear:u.year-2,seasons:[],closed:false,contract:{kind:'anchor',until:u.year+2}};
 review(x);
 assert.deepEqual(e.contractOptions(t),[]);
 const target=e.T(u.careerInvitations.offers[0].name);
 assert.equal(e.postTerms(target,false).buyout,4);
 assert.equal(e.signCoachContract(t,'open').ok,false);
});

test('a created head coach travels with the career and keeps one linked staff record across posts',async()=>{
 const x=await setup(5212,true),{e,u,t}=x,coach=t.staff.HC;
 coach.userControlled=true;coach.name='Robin Chase';
 u.coachProfile={name:coach.name,coachId:coach.id,programId:t.id,programName:t.name,startedYear:u.year};
 review(x);
 const team=e.T(u.careerInvitations.offers[0].name),displaced=team.staff.HC;
 assert.equal(e.acceptPost(team.id).ok,true);e.setUserTeam(team.name);
 assert.equal(team.staff.HC.id,coach.id);
 assert.equal(team.staff.HC.name,'Robin Chase');assert.notEqual(t.staff.HC.id,coach.id);
 assert.equal(team.staff.HC.seasons.at(-1).schoolId,t.id);
 assert.equal(team.staff.HC.careerHistory.at(-1).startSeason,u.year+1);
 assert.equal(team.staff.HC.careerHistory.at(-1).schoolId,team.id);
 assert.equal(u.coachArchive.filter(c=>c.id===coach.id).length,0);
 assert.equal(u.coachArchive.filter(c=>c.id===displaced.id).length,1);
 assert.equal(u.coachProfile.programId,team.id);
 assert.equal(u.teams.filter(s=>s.staff.HC.userControlled).length,1);
 assert.equal(u.teams.filter(s=>s.staff.HC.id===coach.id).length,1);
 e.universe=JSON.parse(JSON.stringify(e.packUniverse(u)));e.normalizeUniverse();
 assert.equal(e.T(team.name).staff.HC.id,coach.id);
});
test('a dismissed interim returns as the same coach, without duplicating the archived stint',async()=>{
 const {e,u,t}=await setup(5213),coach=t.staff.HC;
 coach.userControlled=true;coach.interim=true;coach.contractYears=1;
 u.coachProfile={name:coach.name,coachId:coach.id,programId:t.id,programName:t.name,startedYear:u.year};
 u.setup={programId:t.id,takeover:{year:u.year,completedWeeks:7,targetWins:3,inherited:{w:2,l:5},coachId:coach.id,appointment:'interim'}};
 u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'review');t.w=2;t.l=10;
 e.reviewControlledProgram(t);e.carousel();
 assert.ok(u.coachArchive.some(c=>c.id===coach.id));
 const offer=u.jobOffers[0],team=e.T(offer.name);
 assert.equal(e.acceptPost(team.id).ok,true);
 assert.equal(team.staff.HC.id,coach.id);
 assert.equal(team.staff.HC.interim,false);
 assert.equal(team.staff.HC.contractYears,3);
 assert.equal(u.coachArchive.some(c=>c.id===coach.id),false);
 assert.equal(team.staff.HC.seasons.filter(s=>s.year===u.year).length,1);
});
