const {test}=require('node:test');
const assert=require('node:assert/strict');
const {preset}=require('../forks/call-sheet/core/roster');
const {practiceRoleChallenges,practiceRoleSnap}=require('../forks/call-sheet/core/battle');
const {OFF_ROLES,DEF_ROLES}=require('../forks/call-sheet/core/data');
const {loadEngine}=require('../tools/harness');

test('each position has three fair, repeatable spring choices',()=>{
 const lineup=preset('control').lineup;
 const before=JSON.stringify(lineup);
 for(const role of [...Object.keys(OFF_ROLES),...Object.keys(DEF_ROLES)]){
  const side=Object.hasOwn(OFF_ROLES,role)?'off':'def',p=lineup[side][role];
  for(let rep=0;rep<3;rep++){
   const choices=practiceRoleChallenges({lineup,role,rep});
   assert.equal(choices.length,3,role+' has choices for rep '+rep);
   assert.equal(new Set(choices.map(c=>c.id)).size,3);
   for(const c of choices){
    const args={lineup,role,players:[p,{...p,id:'copy'}],seed:'fair',rep,challenge:c.id};
    const result=practiceRoleSnap(args);
    assert.ok(result.results.every(r=>r.assignments>0&&r.duels.every(d=>d.chance>=0&&d.chance<=100)));
    assert.deepEqual(result.results[0],result.results[1],'identical players see identical results');
    assert.deepEqual(practiceRoleSnap(args),result,'no reroll');
   }
   assert.equal(practiceRoleSnap({lineup,role,players:[p,p],seed:'fair',rep,challenge:'invalid'}),null);
  }
 }
 assert.equal(JSON.stringify(lineup),before,'practice leaves the lineup untouched');
});

test('spring choices persist, cannot reroll, and carry into the starter decision',async()=>{
 const e=loadEngine({seed:6033,fullRuntime:true});
 await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse('dynasty',{seed:'spring-reps'});
 const u=e.universe,t=e.T('Chicago Metropolitan'),api=globalThis.DynastyRecruitingNeeds,h=e;
 for(const p of t.roster)Object.assign(p,{eligibilityUsed:0,redshirtActive:false,injuryWeeks:0,academicHold:0});
 const starter=t.roster.find(p=>p.id===t.roleDepth.QB1[0]);starter.eligibilityUsed=3;
 const outgoing=api.snapshot({includeSuccession:true}).succession.find(r=>r.roleId==='QB1').outgoing;
 t.roster=t.roster.filter(p=>p.id!==starter.id);
 u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'spring',['review','departures'],{roster:{[t.id]:{succession:[outgoing]}}});
 let ctx=h.springRoleContext('QB1');assert.ok(ctx?.draft);
 const rng=JSON.stringify(e.packUniverse(u).rng),stats=JSON.stringify(t.roster.map(p=>p.stats)),budget=e.nilRemaining(t);
 for(let rep=0;rep<3;rep++){
  ctx=h.springRoleContext('QB1');
  const choices=globalThis.CallSheet.battle.practiceRoleChallenges({lineup:ctx.draft.lineup,role:ctx.draft.roleKey,rep});
  assert.equal(h.springRoleStep('QB1','wrong-team',rep,choices[0].id),false);
  assert.equal(h.springRoleStep('QB1',t.id,rep,'invalid'),false);
  assert.equal(h.springRoleStep('QB1',t.id,rep,choices[0].id),true);
  assert.equal(h.springRoleStep('QB1',t.id,rep,choices[0].id),false,'cannot repeat a rep');
  if(rep===0){
   t.springRoleDrafts=JSON.parse(JSON.stringify(t.springRoleDrafts));
   const ids=ctx.draft.candidateIds,depth=t.roleDepth.QB1,a=depth.indexOf(ids[0]),b=depth.indexOf(ids[1]);
   assert.ok(a>=0&&b>=0);[depth[a],depth[b]]=[depth[b],depth[a]];
   assert.deepEqual(h.springRoleContext('QB1').draft.candidateIds,ids,'reordering preserves the audition pair');
  }
 }
 const report=t.successionAuditions.find(r=>r.outgoing.roleId==='QB1');
 assert.equal(report.mode,'spring');assert.equal(report.reps.length,3);
 assert.ok(report.players.every(p=>p.snaps===3&&p.assignments>0));
 assert.equal(JSON.stringify(e.packUniverse(u).rng),rng);
 assert.equal(JSON.stringify(t.roster.map(p=>p.stats)),stats);assert.equal(e.nilRemaining(t),budget);
 assert.equal(api.audition('QB1',starter.id),false,'a departed player cannot take a spot');
 const ids=[...t.roleDepth.QB1];
 t.roleDepth.QB1=t.roleDepth.QB1.filter(id=>id!==starter.id);
 const before=[...t.roleDepth.QB1];
 await e.runSpringCamp();
 assert.equal(t.successionAuditions.find(r=>r.mode==='spring').outgoing.roleId,'QB1');
 await e.runFallCamp();
 assert.deepEqual(t.roleDepth.QB1.slice(0,before.length),before);
 assert(!t.roleDepth.QB1.includes(starter.id)&&ids.length>=before.length);
 u.offseason.completed=['review','departures','signing','portal','spring','fall'];
 u.offseason.phase='preseason';
 assert.equal(e.offseasonPreseason(),true);
 assert.equal(u.phase,'regular');assert.equal(u.week,0);
 assert.equal(api.audition('QB1',report.players[0].id),true,'normal guard selects the starter next season');
 assert.equal(t.roleDepth.QB1[0],report.players[0].id);
});
