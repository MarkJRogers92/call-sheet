'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
async function career(seed){
 const e=loadEngine({seed,fullRuntime:true});await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const u=e.universe,me=e.T('Chicago Metropolitan'),cards=globalThis.DynastyCardGameDay;
 cards.enable();
 const cs=u.callSheet,other=u.teams.find(t=>t.id!==me.id),F=globalThis.DynastyFacilities;
 cs.playbook.mastery={inside_zone:17};cs.games=10;cs.coachPath=['off','zone','money'];cs.settings.mode='snap';
 cs.rewardPacks=[{key:'signing:2027',type:'reward',year:u.year,cards:['inside_zone']}];
 cs.programPackKeys=['signing:2027'];cs.rewardKeys=['booster:2027'];cs.installFocus='inside_zone';
 cs.seasonCalls={[u.year]:{games:2,snaps:123}};cs.milestones=['bowl_win'];
 const theirs=globalThis.CallSheet.packs.newPlaybook();theirs.mastery={inside_zone:4};cs.ai[other.id]=theirs;
 me.identity={stadium:'The Lakeshore',code:'LAK'};
 const plan=F.state(me);plan.fund=12;
 u.tenure={startYear:u.year,school:me.name,seasons:[{year:u.year,w:10,l:2,expected:6,after:88}],closed:false};
 u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'departures');
 u.careerInvitations={year:u.year,schoolId:me.id,offers:[{schoolId:other.id,name:other.name}]};
 return {e,u,cs,me,other,cards,F};
}
test('a job changes schools with the real campus and its receipts intact, and coach skills travel',async()=>{
 const {e,u,cs,me,other,cards,F}=await career(5291);
 assert.equal(F.startProject(me,'stadium').ok,true);
 const oldPlan=JSON.stringify(me.facilityPlan),money=e.nilRemaining(me);
 const oldBook=cs.playbook,otherBook=cs.ai[other.id];
 delete cs.schoolId; // legacy save
 assert.equal(e.acceptPost(other.id).ok,true);e.setUserTeam(other.name);
 assert.equal(cs.playbook,otherBook);assert.equal(cs.ai[me.id],oldBook);
 assert.equal(cs.ai[other.id],undefined);
 assert.equal(cs.schoolId,other.id);assert.equal(cs.playbook.mastery.inside_zone,4);
 assert.equal(cs.games,10);assert.deepEqual(cs.coachPath,['off','zone','money']);assert.equal(cs.settings.mode,'snap');
 assert.deepEqual(cs.rewardPacks,[]);assert.deepEqual(cs.milestones,[]);assert.equal(cs.installFocus,null);
 assert.deepEqual(cs.seasonCalls,{});assert.deepEqual(cs.programPackKeys,[]);
 assert.equal(JSON.stringify(me.facilityPlan),oldPlan);assert.equal(e.nilRemaining(me),money);
 assert.equal(F.projectFor(other,'stadium'),null);assert.equal(other.identity,undefined);
 // Even a long list of lesser-known AI books must not evict a former school.
 for(const t of u.teams)if(t!==me&&t!==other)cs.ai[t.id]=globalThis.CallSheet.packs.newPlaybook();
 const reload=JSON.parse(JSON.stringify(e.packUniverse(u)));
 e.universe=reload;e.normalizeUniverse();
 const home=e.T(me.name),back=e.T(other.name);
 assert.equal(cards.switchProgram(back,home).ok,true);e.setUserTeam(home.name);
 const now=reload.callSheet;
 assert.equal(now.playbook.mastery.inside_zone,17);assert.equal(now.ai[other.id].mastery.inside_zone,4);
 assert.equal(now.rewardPacks[0].key,'signing:2027');assert.deepEqual(now.programPackKeys,['signing:2027','booster:2027']);
 assert.equal(now.installFocus,'inside_zone');assert.equal(now.seasonCalls[u.year].snaps,123);
 assert.equal(home.identity.code,'LAK');assert.equal(JSON.stringify(home.facilityPlan),oldPlan);
 assert.equal(cards.switchProgram(home,home).ok,true);assert.equal(now.rewardPacks.length,1);
});
test('firing also leaves the old playbook behind and a previously unplayed school starts with its own',async()=>{
 const {e,u,cs,me}=await career(5292);e.closeTenure('let go');
 const offer=u.jobOffers[0];delete cs.ai[offer.schoolId];
 assert.equal(e.acceptPost(offer.schoolId).ok,true);e.setUserTeam(offer.name);
 assert.equal(cs.ai[me.id].mastery.inside_zone,17);
 assert.ok(cs.playbook.off.base.length);assert.ok(!cs.playbook.mastery?.inside_zone);
 assert.equal(cs.schoolId,offer.schoolId);assert.deepEqual(cs.rewardPacks,[]);
});
test('a suspended battle cannot be erased by switching schools or accepting an offer',async()=>{
 const {e,u,cs,me,other,cards}=await career(5293);
 cs.activeBattle={seed:'suspended',battle:'preserved'};
 const before=JSON.stringify(cs);
 assert.equal(cards.switchProgram(me,other).ok,false);assert.equal(e.acceptPost(other.id).ok,false);
 assert.equal(JSON.stringify(cs),before);assert.equal(u.careerInvitations.offers[0].schoolId,other.id);
 assert.equal(u.tenure.school,me.name);assert.equal(u.tenure.closed,false);
});
test('a school ledger cannot inject personal milestones or mutable game state into a returning coach',async()=>{
 const {e,u,cs,me,other,cards}=await career(5294);
 cs.schoolVault={[other.id]:{coachPath:['def'],games:999,activeBattle:{seed:'x',battle:'y'},milestones:['national_title','wrong'],programPackKeys:[null,'album:history','album:history']},bad:{games:999}};
 e.normalizeCallSheet(u);
 assert.equal(cards.switchProgram(me,other).ok,true);
 assert.equal(cs.games,10);assert.deepEqual(cs.coachPath,['off','zone','money']);assert.ok(!cs.activeBattle);
 assert.deepEqual(cs.milestones,['national_title']);assert.deepEqual(cs.programPackKeys,['album:history']);
 assert.ok(!Object.hasOwn(cs.schoolVault,'bad'));
});
