'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
async function setup(seed=4801,fullRuntime=false){
  const e=loadEngine({seed,fullRuntime});
  e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
  const u=e.universe,t=e.T('Chicago Metropolitan'),r=u.recruits.find(x=>x.stars>=4&&!x.committed);
  return {e,u,t,r};
}
test('a rival responds to a real offer, new terms replace the hold, and signing or flipping settles once',async()=>{
  const {e,u,t,r}=await setup();
  const before=e.nilRemaining(t);
  r.targeted=true;r.interest=72;r.priority='NIL';
  const base=e.recruitPitch(t,r);
  assert.ok(e.updateRecruitBid(t,r,2).ok);
  assert.ok(e.updateRecruitBid(t,r,3).ok);assert.equal(t.nilReserved,3);
  assert.ok(Math.abs(e.recruitPitch(t,r)-base-9)<1e-7);
  assert.equal(new Map(e.recruitPitchBreakdown(t,r)).get('NIL deal'),9);
  for(const illegal of [0,-1,6,2.3,NaN]){
    assert.equal(e.updateRecruitBid(t,r,illegal).ok,false);
    assert.equal(t.nilReserved,3);
  }
  t.nilSpent=before-3;
  assert.equal(e.updateRecruitBid(t,r,4).ok,false);assert.equal(e.currentBid(r,t).amount,3);
  t.nilSpent=0;e.routeRecruitingBudget(t,[r]);
  const other=u.teams.find(team=>team!==t&&e.currentBid(r,team));
  assert.ok(other&&r.bidNews?.length>0);assert.ok(other.nilReserved<=e.nilBudgetFor(other));
  const previous=other.nilReserved;e.routeRecruitingBudget(t,[r]);assert.equal(other.nilReserved,previous);
  const saved=JSON.parse(JSON.stringify(r));
  assert.equal(e.currentBid(saved,t).amount,3);assert.equal(e.currentBid(saved,other).amount,previous);
  assert.ok(e.commitRecruit(r,other.name));
  assert.equal(e.nilRemaining(t),before);assert.equal(other.nilReserved,0);assert.equal(other.nilSpent,previous);
  assert.ok(e.decommitRecruit(r,'Flip'));assert.equal(other.nilSpent,0);
  assert.equal(e.decommitRecruit(r,'Again'),false);assert.equal(other.nilSpent,0);
  assert.ok(e.updateRecruitBid(t,r,1).ok);assert.ok(e.commitRecruit(r,t.name));
  assert.equal(t.nilSpent,1);assert.equal(t.nilReserved,0);
  assert.equal(e.updateRecruitBid(t,r,2).ok,false);
  assert.equal(e.recruitPitch(t,r)-base,3);
});
test('staff require permission, protect a floor, and cannot spend on a full class or a cut',async()=>{
  const {e,u,t,r}=await setup(4802);
  t.nil=94;t.resources=95;u.recruitingActions={auto:true};
  r.targeted=true;r.interest=86;r.recruitingActions={[t.id]:{offered:true,season:u.year}};
  e.routeRecruitingBudget(t,[r]);assert.equal(e.currentBid(r,t),null);
  t.nilAllocation='recruits';t.recruitingPolicy='portal';e.routeRecruitingBudget(t,[r]);
  assert.ok(e.currentBid(r,t));assert.ok(e.nilRemaining(t)>=Math.ceil(e.nilBudgetFor(t)/2));
  r.funnel={cut:{week:3}};e.routeRecruitingBudget(t,[r]);assert.equal(e.nilReserved(t),0);
  assert.equal(e.reserveRecruitNil(t,r,1).ok,false);delete r.funnel;
  u.recruitClassCounts??={};u.recruitClassCounts[t.name]=110;
  assert.equal(e.reserveRecruitNil(t,r,1).ok,false);assert.equal(e.commitRecruit(r,t.name),false);
  assert.equal(e.nilReserved(t),0);
});
test('recruiter loss is visible in the real pitch, pipeline evidence is seasonal and bounded',async()=>{
  const {e,u,t,r}=await setup(4803);
  const c=t.staff.RC,other=u.teams.find(x=>x!==t);
  r.primaryRecruiterCoachId=c.id;r.coachRelationships={[c.id]:90};
  const before=e.recruitPitch(t,r);
  e.applyCoachRelationshipChange(c,t,other,'New job');
  const loss=before-e.recruitPitch(t,r);assert.ok(loss>=1&&loss<=5);
  assert.match(e.recruitNilOfferHTML(r,t),/pitch lost/);
  e.applyCoachRelationshipChange(c,t,other,'New job');assert.equal(before-e.recruitPitch(t,r),loss);
  r.coachRelationships[other.staff.HC.id]=64;
  e.applyCoachRelationshipChange(other.staff.HC,other,null,'Retirement');
  assert.equal(before-e.recruitPitch(t,r),loss,'an unrelated departure cannot erase an existing loss');
  assert.ok(new Map(e.recruitPitchBreakdown(other,r)).get('Recruiter departure')<0);
  r.coachRelationships[t.staff.OC.id]=55;
  e.applyCoachRelationshipChange(t.staff.OC,t,null,'New job');
  assert.equal(new Map(e.recruitPitchBreakdown(t,r)).get('Recruiter departure'),-Math.round(loss));
  const p=t.roster[0],region=r.homeRegion;
  t.pipelines[region]=23;p.stats.starts=7;p.stats.games=10;p.eligibilityUsed=3;
  p.recruitingMemory={schoolId:t.id,homeRegion:region,recruiterCoachId:c.id};
  e.pipelineOutcomes(t);assert.equal(t.pipelines[region],27);
  e.pipelineOutcomes(t);assert.equal(t.pipelines[region],27);
  u.year++;assert.ok(!new Map(e.recruitPitchBreakdown(t,r)).has('Recruiter departure'));
});
test('watched film has dated public estimates and enrollment preserves the original projection and pin',async()=>{
  const {e,u,t}=await setup(4804,true),r=u.risingClass[0],first=r.scout;
  r.watch=true;
  for(const week of [4,8,12]){
    u.week=week;e.developRisingClass();const snapshot=JSON.stringify(r);e.developRisingClass();assert.equal(JSON.stringify(r),snapshot);
  }
  assert.equal(r.juniorReport.projection,first);assert.equal(r.juniorReport.reads.length,3);
  const notes=u.risingClass.map(p=>p.juniorReport.reads.at(-1).note);
  assert.ok(notes.includes('Camp riser')&&notes.includes('Film cooled')&&notes.includes('Holding steady'));
  assert.doesNotMatch(JSON.stringify(r.juniorReport),/trueNow|upside/);
  u.year++;u.week=0;e.rollRecruitClass();
  const signed=u.recruits.find(x=>x.id===r.id);assert.ok(signed.watchedHeadStart);
  assert.equal(signed.juniorReport.projection,first);
  assert.ok(e.commitRecruit(signed,t.name));assert.equal(signed.recruitingMemory.juniorReport.projection,first);
  t.notebook=[{kind:'recruit',id:r.id,name:r.name,pos:r.pos,baseline:30}];
  const p=e.playerFromRecruit(signed,t);p.recruitingMemory=signed.recruitingMemory;
  assert.equal(t.notebook.length,1);assert.equal(t.notebook[0].kind,'player');assert.equal(t.notebook[0].id,p.id);
  assert.match(e.playerStoryHTML(p,t),/Junior film/);assert.equal(p.portraitSeed,r.portraitSeed);
});
test('reveal, reload and skip do not reroll the class, finances or simulation',async()=>{
  const {e,u,t}=await setup(4805),rivals=u.teams.filter(x=>x!==t);
  for(const [i,r] of u.recruits.filter(x=>!x.committed).slice(0,4).entries()){
    assert.ok(e.commitRecruit(r,t.name));r.challenger=rivals[i].name;r.pressure=5-i;
  }
  e.buildSigningDay();const s=u.signingDay;assert.equal(s.board.length,4);
  const picture=()=>JSON.stringify({rng:u.rng,decisions:u.signingDay.board,commits:u.recruitClassCounts,pool:u.teams.map(x=>[x.nilSpent,x.nilReserved])});
  const before=picture();assert.doesNotMatch(e.signingDayHTML(),/signing-class/);
  e.revealNextSigning();u.signingDay=JSON.parse(JSON.stringify(s));assert.equal(e.signingDayPending(),3);
  e.revealAllSigning();assert.equal(e.signingDayPending(),0);assert.equal(picture(),before);
  assert.match(e.signingDayHTML(),/signing-class/);
  u.signingDay.revealed=0;while(e.signingDayPending())e.revealNextSigning();
  assert.equal(picture(),before);
});
test('an old portal offer that loses its race is refunded once and a retention contract stays put',async()=>{
  const {e,u,t}=await setup(4806),[from,dest]=u.teams.filter(x=>x!==t&&x.roster.length<105);
  const p=from.roster.find(x=>x.pos==='WR');
  const entry={p,from:from.name,fromSchoolId:from.id,reason:'PLAYING_TIME',enteredSeason:u.year};
  const initial=e.nilRemaining(t);
  assert.ok(e.signNilDeal(t,p,false).ok);assert.ok(e.nilRemaining(t)<initial);
  u.transferPortal=JSON.parse(JSON.stringify([entry]));
  e.normalizePortalState();const [loaded]=u.transferPortal;
  assert.equal(loaded.nilOfferSchoolId,t.id);
  assert.equal(e.placeTransfer(loaded,dest).id,dest.id);
  assert.equal(e.nilRemaining(t),initial);assert.equal(e.placeTransfer(loaded,dest),null);
  assert.equal(e.nilRemaining(t),initial);
  const retained=from.roster.find(x=>x.id!==p.id);
  assert.ok(e.signNilDeal(from,retained,false).ok);
  assert.equal(e.ensurePortalEntry({fromSchoolId:from.id,p:retained}).nilOfferSchoolId,undefined);
});
