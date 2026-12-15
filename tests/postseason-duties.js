const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness.js');

test('staff prep follows the actual conference, bowl and playoff opponents without advancing the clock',async()=>{
 const e=loadEngine({seed:1857,fullRuntime:true});await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const u=e.universe,me=e.T('Chicago Metropolitan');
 u.week=12;u.phase='confReady';
 const conf=u.teams.filter(t=>t.conference===me.conference&&t!==me);
 assert.ok(conf.length>=1);me.cw=12;me.w=12;
 const post=globalThis.__callSheetPostseason;
 assert.ok(post);
 const opponent=()=>{const g=post.game();return g&&e.teamById(g.homeId===me.id?g.awayId:g.homeId)};
 let opp=opponent();assert.ok(opp);
 assert.equal(e.canAssignCoach(me),true);
 assert.equal(e.changeCoachingDuties(me,'play'),true);
 assert.equal(u.phase,'confReady');assert.equal(u.week,12);
 const g=post.game();assert.equal(g.stage,'conference');
 const before=(u.gameArchive||[]).length;
 e.simConferenceChampionships();
 assert.equal(u.phase,'bowlReady');
 assert.ok(u.gameArchive.slice(before).some(r=>r.home.id===me.id||r.away.id===me.id));
 assert.equal(me.postseasonCoachingPrep.opponent,opp.name);
 assert.equal(me.postseasonCoachingPrep.label,g.label);
 assert.ok(me.postseasonCoachingPrep.focuses.length);
 // The prior round's prep is inactive in the next phase.
 const prior=me.postseasonCoachingPrep,phase=u.phase;
 const after=e.gameProfiles(me,opp.name);
 delete me.postseasonCoachingPrep;
 assert.deepEqual(e.gameProfiles(me,opp.name),after);
 me.postseasonCoachingPrep=prior;
 // In the matching phase, the existing prep model changes the real profile.
 u.phase='confReady';delete me.postseasonCoachingPrep;
 const base=e.gameProfiles(me,opp.name);me.postseasonCoachingPrep=prior;
 assert.deepEqual(e.gameProfiles(me,opp.name),globalThis.DynastyWeeklyCoaching.applyPrepProfile(base,prior.focuses));
 u.phase=phase;
 // Freeze a field that leaves exactly two bowl-eligible teams.
 const others=u.teams.filter(t=>t!==me);
 u.playoffFieldIds=others.slice(0,16).map(t=>t.id);u.playoffFieldUnavailable=false;
 for(const t of u.teams)t.w=0;
 me.w=6;others[16].w=6;
 opp=opponent();assert.ok(opp);assert.equal(post.game().stage,'bowl');
 assert.equal(e.canAssignCoach(me),true);
 e.simBowls();
 assert.equal(u.phase,'playoffReady');
 assert.equal(me.postseasonCoachingPrep.opponent,opp.name);
 assert.equal(me.postseasonCoachingPrep.phase,'bowlReady');
 // A saved final round avoids simulating the entire bracket.
 u.playoffProgress={year:u.year,round:3,alive:[me.id,others[0].id]};
 u.playoffFieldIds=[me.id,...others.slice(0,15).map(t=>t.id)];
 opp=opponent();assert.ok(opp);assert.equal(post.game().stage,'title');
 const saved=JSON.parse(JSON.stringify(me.coachingDuties));me.coachingDuties=saved;
 assert.equal(e.coachingDuties(me).style,'play');
 e.simPlayoff();
 assert.equal(u.phase,'complete');assert.equal(me.postseasonCoachingPrep.opponent,opp.name);
 assert.equal(me.postseasonCoachingPrep.label,'National Championship');
 assert.equal(e.canAssignCoach(me),false);
});

test('ineligible postseason schools and locked sessions cannot assign duties',async()=>{
 const e=loadEngine({seed:1858,fullRuntime:true});await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const u=e.universe,me=e.T('Chicago Metropolitan');u.week=12;u.phase='confReady';
 for(const t of u.teams.filter(t=>t.conference===me.conference&&t!==me)){t.cw=12;t.w=12}
 me.cw=0;me.w=0;
 assert.equal(globalThis.__callSheetPostseason.game(),null);
 assert.equal(e.canAssignCoach(me),false);assert.equal(e.changeCoachingDuties(me,'play'),false);
 me.cw=20;
 assert.equal(e.canAssignCoach(me),true);
 for(const [key,value] of [['callSheet',{activeBattle:{seed:'live'}}],['liveGameDay',{}],['mode','commissioner'],['jobOffers',[{schoolId:2}]]]){
  const old=u[key];u[key]=value;
  assert.equal(e.changeCoachingDuties(me,'play'),false,key);u[key]=old;
 }
 u.phase='preseason';assert.equal(e.canAssignCoach(me),false);
});
