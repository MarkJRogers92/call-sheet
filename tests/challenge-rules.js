const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');

async function start(id,seed,fullRuntime=false){
 const e=loadEngine({seed,fullRuntime});await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.createNewDynasty('dynasty',{seed});
 const u=e.universe,t=e.T('Chicago Metropolitan');
 u.tenure={school:t.name,startYear:u.year,seasons:[],closed:false};
 e.startCareerChallenge(t,id);
 return {e,u,t,c:u.careerChallenge};
}
function finish(e,winner){
 const u=e.universe;
 u.champion=winner.name;u.phase='complete';u.awards[u.year]=[];
 e.archiveSeason();
}
function assertLineup(e,t){
 for(const pos of e.POS)assert.ok(t.roster.filter(p=>p.pos===pos&&e.gameAvailable(p)).length>=2,pos);
 const starters=e.ROLE_DEFS.filter(x=>x.base).map(x=>e.roleStarter(t,x.id));
 assert.ok(starters.every(p=>e.gameAvailable(p)&&t.roster.includes(p)));
 assert.equal(new Set(starters.map(p=>p.id)).size,starters.length);
}
function save(e,t){
 return JSON.parse(JSON.stringify({userTeam:t.name,universe:e.packUniverse(e.universe)}));
}

test('Fallen Giant loses starters, keeps a legal lineup, and needs the national title at home',async()=>{
 const {e,u,t,c}=await start('fallen-giant',5301);
 assert.equal(t.prestige,55);assert.ok(c.departed>10);assertLineup(e,t);
 assert.match(e.careerChallengeHTML(),/95 to 55/);
 const before=t.roster.map(p=>p.id);
 e.startCareerChallenge(t,'fallen-giant');assert.deepEqual(t.roster.map(p=>p.id),before);
 t.champ=true;finish(e,u.teams[1]);assert.equal(c.status,'active','conference title does not count');
 u.year++;finish(e,t);finish(e,t);assert.equal(c.status,'completed');
 assert.equal(u.events.filter(x=>x.type==='CHALLENGE_COMPLETED').length,1);
 e.closeTenure('retired');assert.equal(c.status,'completed');
});
test('Death Penalty limits the class, blocks transfer and late bypasses, then restores normal rules',async()=>{
 const {e,u,t,c}=await start('death-penalty',5302),other=u.teams[1],year=u.year;
 assert.ok(t.roster.length<75);assertLineup(e,t);
 assert.equal(e.scholarshipCapacity(t),8);assert.ok(e.scholarshipCapacity(other)>=14);
 assert.equal(e.challengeWinTarget(t),3);assert.equal(e.seasonExpectation(t),3);assert.equal(e.ensureSeasonGoals(t).find(g=>g.id==='recruiting').target,6);
 for(const r of u.recruits.slice(0,8))assert.equal(e.commitRecruit(r,t.name),true);
 assert.equal(e.canTakeCommit(t.name),false);assert.equal(e.commitRecruit(u.recruits[8],t.name),false);
 const entry={p:other.roster[0],fromSchoolId:other.id,from:other.name};
 assert.equal(e.placeTransfer(entry,t),null);
 const r=u.recruits[8];assert.equal(e.takeLatePlayer([r],t,r.pos,t.name),null);
 t.w=10;finish(e,t);assert.equal(c.status,'active');
 u.year++;assert.equal(e.scholarshipCapacity(t),12);assert.equal(e.seasonExpectation(t),4);
 u.year++;assert.equal(e.seasonExpectation(t),5);assert.equal(e.scholarshipCapacity(t),16);assert.equal(e.oversignAppetite(t),0);
 u.year++;assert.equal(e.scholarshipCapacity(t),e.scholarshipCapacity({...t,id:other.id}));
 assert.equal(e.takeLatePlayer([r],t,r.pos,t.name,year+2),null,'rollover uses the class year');
 assert.equal(e.takeLatePlayer([r],t,r.pos,t.name).name,r.name);
 assert.ok(e.portalFit(entry,t));
 t.w=5;finish(e,other);assert.equal(c.status,'active');
 u.year++;t.w=6;t.l=7;finish(e,other);assert.equal(c.status,'completed');
});
test('Mercenary credits national titles once per school across a rename, job changes and resume',async()=>{
 let {e,u,t,c}=await start('mercenary',5303);t.prestige=100;
 t.w=12;t.champ=true;finish(e,u.teams[1]);assert.deepEqual(c.titles,[]);
 u.year++;finish(e,t);assert.equal(c.titles.length,1);
 t.name='New Chicago';e.setUserTeam(t.name);u.tenure.school=t.name;e.rebuildIndexes();
 u.year++;finish(e,t);assert.equal(c.titles.length,1);
 e.reviewControlledProgram(t);assert.equal(u.careerInvitations.offers.length,2,'a top program can still get invitations');
 u.offseason=e.makeOffseasonState(u.year,'departures',['review']);
 const post=e.acceptPost(u.careerInvitations.offers[0].schoolId);assert.equal(post.ok,true);
 t=post.team;e.setUserTeam(t.name);u.year++;finish(e,t);
 const snapshot=save(e,t);e.installSave(snapshot);u=e.universe;c=u.careerChallenge;
 assert.equal(c.titles.length,2);assert.match(e.careerChallengeHTML(),/New Chicago/);
 for(let i=0;i<3;i++){
  t=u.teams.find(s=>!c.titles.some(x=>x.schoolId===s.id));
  u.jobOffers=[{schoolId:t.id}];assert.equal(e.acceptPost(t.id).ok,true);e.setUserTeam(t.name);
  u.year++;finish(e,t);finish(e,t);
 }
 assert.equal(c.status,'completed');assert.equal(new Set(c.titles.map(x=>x.schoolId)).size,5);
 assert.equal(u.events.filter(x=>x.type==='CHALLENGE_COMPLETED').length,1);
});
test('Underdog holds manual, staff, signing-day and late-market paths to the same published star limit',async()=>{
 const {e,u,t,c}=await start('underdog',5304,true),other=u.teams[1];
 const high=u.recruits.find(r=>r.stars===5),low=u.recruits.find(r=>r.stars===3&&r.pos===high.pos);
 assert.equal(e.ensureSeasonGoals(t).find(g=>g.id==='recruiting').type,'classSize');
 assert.equal(e.toggleRisingWatch(u.risingClass.find(r=>r.stars>=4).id).reason,'underdog');
 assert.equal(e.recruitBlocked(t,high),true);assert.equal(e.recruitBlocked(other,high),false);
 const acts=globalThis.DynastyRecruitingActions;
 const p=other.roster[0];p.recruitingMemory={stars:4};
 const entry=e.ensurePortalEntry({p,from:other.name,fromSchoolId:other.id,finalists:[t.id]});
 u.transferPortal=[entry];e.ensurePortalCycle().status='open';
 assert.match(globalThis.DynastyPortalDesk.perform(entry,t,'call').reason,/Underdog/);
 assert.match(acts.perform(high,t,'offer').reason,/Underdog/);
 e.setRecruitPromise(high,'Early Role',t);assert.equal(high.promise,'None');
 assert.equal(e.signNilDeal(t,high,true).ok,false);assert.equal(e.commitRecruit(high,t.name),false);
 u.recruits=[high,low];high.interest=100;high.targeted=true;high.relationship=100;
 acts.setAuto(u,true);acts.staffPlan(u.recruits,t);
 assert.equal(acts.hasOffer(high,t),false);
 high.targeted=false;e.staffBuildBoard(t);assert.equal(high.targeted,false);
 high.targeted=true;e.finalizeRecruiting();assert.notEqual(high.committed,t.name);
 const pool=[high,low];assert.equal(e.takeLatePlayer(pool,t,low.pos,t.name).name,low.name);assert.deepEqual(pool,[high]);
 t.roster[0].recruitingMemory={stars:5};finish(e,t);assert.equal(c.status,'completed','inherited stars are eligible');
});
test('Underdog rejects unverified transfers, stale decisions and forbidden enrollment, allows developed three-stars',async()=>{
 const {e,u,t,c}=await start('underdog',5305),other=u.teams[1],p=other.roster[0];
 const entry=e.ensurePortalEntry({p,from:other.name,fromSchoolId:other.id});
 u.transferPortal=[entry];
 assert.equal(e.portalFit(entry,t),null);
 p.recruitingMemory={stars:4};entry.finalists=[t.id];entry.decision={schoolId:t.id};
 assert.equal(e.resolvePortalCommitments().placed.length,0);entry.decision=null;
 assert.equal(e.portalResolveEntry(entry),null);
 assert.match(e.targetPortalCandidate(entry.candidateId),/Underdog/);
 assert.match(e.offerPortalNil(entry.candidateId),/Underdog/);
 assert.match(e.promisePortalCandidate(entry.candidateId,'Early Role'),/Underdog/);
 assert.equal(e.placeTransfer(entry,t),null);assert.ok(other.roster.includes(p));
 p.recruitingMemory.stars=3;p.perceived=99;
 assert.equal(e.placeTransfer(entry,t),t);
 const high=u.recruits.find(r=>r.stars===4);high.committed=t.name;
 u.phase='complete';u.offseason=e.makeOffseasonState(u.year,'signing',['review','departures']);
 const n=t.roster.length;e.offseasonEnrollment();assert.equal(t.roster.length,n);
 finish(e,t);assert.equal(c.status,'failed');assert.equal(u.events.filter(x=>x.type==='CHALLENGE_COMPLETED').length,0);
});
test('Leaving a rebuild fails once. Loading an older save leaves ordinary play unrestricted',async()=>{
 const {e,u,t,c}=await start('death-penalty',5306);
 e.closeTenure('let go');e.closeTenure('let go');assert.equal(c.status,'failed');
 assert.equal(u.events.filter(x=>x.type==='CHALLENGE_FAILED').length,1);
 const next=u.jobOffers[0];assert.ok(e.acceptPost(next.schoolId).ok);
 assert.equal(e.scholarshipCapacity(t),8);assert.ok(e.scholarshipCapacity(e.teamById(next.schoolId))>=14);
 const old=save(e,t);delete old.universe.careerChallenge;
 e.installSave(old);assert.equal(e.careerChallengeHTML(),'');assert.ok(e.scholarshipCapacity(e.T(t.name))>=14);
 assert.equal(e.dynastyRecruitAllowed(e.T(t.name),{stars:5}),true);
});

test('sanctioned depth uses open tryouts while other programs draw their normal incoming talent',async()=>{
 const {e,t,u}=await start('death-penalty',5321);
 const college={...t,prestige:96,resources:94,facilities:91,development:90};
 const regular={...college,id:u.teams[1].id};
 const samples=(team,year)=>Array.from({length:100},()=>e.rosterWalkOn(team,'WR',year));
 const current=samples(college,u.year),other=samples(regular,u.year),restored=samples(college,u.year+3);
 assert.ok(current.every(p=>p.walkOn&&p.year==='FR'&&p.origin.includes('tryout')));
 assert.ok([...other,...restored].every(p=>!p.walkOn));
 const mean=rows=>rows.reduce((s,p)=>s+p.trueNow,0)/rows.length;
 assert.ok(mean(current)+12<mean(other));assert.ok(mean(current)+12<mean(restored));
});
