'use strict';
// Run complete seasons through the same staff, signing, transfer, postseason and
// rollover code as a dynasty. Use a seeded 12-conference league for both rebuilds.
const assert=require('node:assert/strict'),{loadEngine}=require('./harness');
require('../league-creator');
async function simulate(id,seed,count){
 const e=loadEngine({seed,fullRuntime:true});
 await e.loadSchools();
 const league=globalThis.DynastyLeagueCreator.generateFromSeed('CAMP-'+seed,{baseSchools:e.schools,conferenceCount:12,conferenceGames:7});
 const name='Chicago Metropolitan';
 e.setUserTeam(name);e.createNewDynasty('dynasty',{league});
 let u=e.universe,t=e.T(name);assert.ok(t);
 u.tenure={startYear:u.year,school:name,seasons:[],closed:false};
 e.startCareerChallenge(t,id);
 u.recruitingActions={version:1,year:u.year,week:0,auto:true};t.adminConfidence=85;
 e.beginSeason();
 for(let i=0;i<count;i++){
  const year=u.year,limit=id==='death-penalty'?[8,12,16][i]:null,initial=new Set(t.roster.map(p=>p.id));
  const target=t.id;
  assert.deepEqual(e.validateSchedule(u),[],id+' schedule '+year);
  assert.equal(u.leagueTemplate.settings.conferenceGames,7);
  assert.equal(t.schedule.filter(g=>g.conf).length,7);
  assert.ok(t.schedule.some(g=>g.home===e.rivalOf(t)?.name||g.away===e.rivalOf(t)?.name));
  for(let week=0;week<12;week++){
   e.delegateWeeklyDecisions(t);e.simWeek(true);
   assert.equal(u.week,week+1,id+' week advance '+year);
   if(limit)assert.ok(e.classCommitCount(t.name)<=limit);
   if(id==='underdog')assert.ok(!u.recruits.some(r=>r.committed===t.name&&r.stars>3));
  }
  e.simConferenceChampionships();e.simPlayoff();
  assert.equal(u.phase,'complete');
  assert.equal(u.playoffFieldIds.length,16);
  assert.equal(u.confChamps.length,12);
  assert.ok(u.confChamps.every(school=>u.playoffFieldIds.includes(school.id??school)));
  const wins=t.w;
  e.runSpringCamp();e.runFallCamp();e.runOffseason();
  if(e.hasPendingCareerChoice()){
   assert.equal(u.careerChallenge.status,'failed','firing ends this rebuild');
   throw Error(id+' ended by dismissal at '+year+' before all intended seasons');
  }
  assert.equal(u.year,year+1);
  const signed=u.lastOffseasonRecap.teams[t.id].signees;
  const newPlayers=t.roster.filter(p=>!initial.has(p.id));
  if(limit){
   assert.ok(signed<=limit,'sanctioned class size '+signed+' of '+limit);
   const receipt=u.lastOffseasonRecap.teams[t.id];
   assert.equal(receipt.portalIn,receipt.portalReturns||0,'every portal entry must be a returning player');
   assert.equal(receipt.unexplained,0);
   assert.equal(newPlayers.filter(p=>p.transferHistory?.some(h=>h.season===year&&h.toSchoolId===target)).length,0);
   assert.equal(newPlayers.filter(p=>p.lateAddition).length,0);
  }
  if(id==='underdog')for(const p of newPlayers){
   const stars=p.recruitStars??p.recruitingMemory?.stars;
   if(stars!=null)assert.ok(stars<=3,'invalid signing by staff');
  }
  assert.ok(t.roster.length>=85&&t.roster.length<=105);
  assert.ok(t.roster.some(p=>p.pos==='QB')&&t.roster.some(p=>p.pos==='K')&&t.roster.some(p=>p.pos==='P'));
  const copy=JSON.parse(JSON.stringify(e.packUniverse(u)));e.universe=copy;e.normalizeUniverse();
  u=e.universe;t=e.T(name);assert.equal(t.id,target);
  assert.equal(u.careerChallenge.id,id);assert.equal(u.leagueTemplate.seed,league.seed);
  console.log(JSON.stringify({id,year,wins,limit,signed,returns:u.lastOffseasonRecap.teams[t.id].portalReturns||0,newPlayers:newPlayers.length,roster:t.roster.length,status:u.careerChallenge.status,conferenceGames:7,champions:12,playoffTeams:16}));
 }
}
(async()=>{
 const mode=process.argv[2];
 if(!mode||mode==='death-penalty')await simulate('death-penalty',5361,4);
 if(!mode||mode==='underdog')await simulate('underdog',5362,2);
})().catch(err=>{console.error(err.stack);process.exitCode=1});
