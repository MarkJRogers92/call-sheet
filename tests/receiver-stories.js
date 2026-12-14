'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
const A=require('../forks/call-sheet/core/adapter'),B=require('../forks/call-sheet/core/battle');
const D=require('../forks/call-sheet/core/data'),R=require('../forks/call-sheet/core/resolver'),Ro=require('../forks/call-sheet/core/roster');
const team='Chicago Metropolitan';
async function setup(fullRuntime=true){
 const e=loadEngine({seed:3647,fullRuntime});e.setUserTeam(team);await e.loadSchools();e.initUniverse();
 const u=e.universe,t=e.T(team);
 u.week=1;u.weeklyDecisions=[];
 const d=e.ensureWeeklyDecisions(t).find(d=>d.type==='RECEIVER_TRIAL');
 assert.ok(d,'one underused receiver has a concrete request');
 const p=t.roster.find(x=>x.id===d.playerId);
 assert.equal(p.pos,'WR');assert.ok(e.gameAvailable(p));
 return {e,u,t,p,d};
}
test('same roster, four answers, reload, receipts and no double resolution',async()=>{
 const {e,u,t,p,d}=await setup(false);
 const original=t.roleDepth.SLOT.slice(),base=structuredClone(t),qb=e.roleStarter(t,'QB1');
 for(const [choice,status,snaps,injured] of [['trial','Promise kept',18],['trial','Promise broken',4],['trial','Excused · unavailable',0,true],['staff','Staff gave him a look',10],['decline','Role unchanged',0]]){
  const club=structuredClone(base),player=club.roster.find(x=>x.id===p.id),prior=player.staffTrust??70;
  assert.ok(e.setReceiverTrial(club,player,d,choice));assert.equal(e.setReceiverTrial(club,player,d,choice),false);
  const saved=JSON.parse(JSON.stringify(club)),wr=saved.roster.find(x=>x.id===p.id);
  if(injured)wr.injuryWeeks=2;
  const game={id:'test',season:u.year,week:2,phase:'regular',home:{id:t.id},score:{home:20,away:17},playerStats:{home:[{id:p.id,stats:{snaps,targets:0}}]}};
  const pairs=[{id:p.id,qb:qb.id,snaps,live:snaps,targets:0,catches:0}];
  e.recordPlayerStories(saved,game,'home',pairs);
  assert.equal(wr.lastTrial.status,status);assert.equal(wr.lastTrial.snaps,snaps);
  assert.equal(wr.lastTrial.staffManaged,choice==='staff');assert.equal(game.roleResult.staffManaged,choice==='staff');
  assert.equal(wr.staffTrust,prior+(status==='Promise kept'?5:status==='Promise broken'?-7:status==='Staff gave him a look'?1:0));
  assert.equal(wr.timing?.[0]?.qbId,snaps>=6?qb.id:undefined);
  assert.deepEqual(saved.roleDepth.SLOT,original);assert.equal(wr.trial,undefined);
  const snapshot=structuredClone(wr);
  e.recordPlayerStories(saved,game,'home',pairs);assert.deepEqual(wr,snapshot);
  assert.match(e.playerStoryHTML(wr,saved),/Box score/);
 }
});
test('staff-controlled slot rotations keep their attribution and distinguish unchanged trust from a zero rating',async()=>{
 const {e,u,t,p,d}=await setup(false);
 assert.ok(e.setReceiverTrial(t,p,d,'staff'));
 const game={id:'staff-look',season:u.year,week:2,phase:'regular',home:{id:t.id},score:{home:24,away:20},
  playerStats:{home:[{id:p.id,stats:{snaps:1,targets:1}}]}};
 const trust=p.staffTrust??70;
 e.recordPlayerStories(t,game,'home',[]);
 assert.equal(p.lastTrial.staffManaged,true);
 assert.equal(game.roleResult.staffManaged,true);
 assert.equal(p.staffTrust,trust);
 assert.match(game.roleResult.text,/1 snap, 1 target · trust unchanged/);
 assert.equal(game.roleResult.text,p.lastTrial.text);
});

test('real card game records the dressed WR on every snap, rolls back, and links a single receipt',async()=>{
 const {e,u,t,p,d}=await setup(),original=t.roleDepth.SLOT.slice();
 assert.ok(e.resolveWeeklyDecision(d.id,'trial'));assert.equal(t.roleDepth.SLOT[0],p.id);
 assert.ok(e.delegateWeeklyDecisions(t));const g=e.findUserGame(),side=g.home===team?'home':'away';
 const prep=team=>A.battleTeam(team,null,{unavailableIds:team.roster.filter(x=>!e.gameAvailable(x)).map(x=>x.id)});
 const b=B.simulate({home:prep(e.T(g.home)),away:prep(e.T(g.away)),seed:'receiver-trial'});
 const snaps=b.game.events.filter(x=>x.team===side&&Object.values(x.card?.lineups?.off||{}).includes(String(p.id)));
 assert.ok(snaps.length>=12);const before=JSON.stringify(p);
 assert.throws(()=>e.recordV2GameLabResult({externalState:b.game,testFault:'afterArchive'}),/rollback fault/);
 assert.equal(JSON.stringify(p),before);assert.equal(t.roleDepth.SLOT[0],p.id);
 const {record}=e.recordV2GameLabResult({externalState:b.game});
 assert.equal(p.lastTrial.snaps,snaps.length);assert.equal(p.lastTrial.status,'Promise kept');
 assert.equal(p.lastTrial.gameId,record.id);assert.equal(record.roleResult.playerId,p.id);
 assert.ok(p.lastTrial.targets<snaps.length);assert.deepEqual(t.roleDepth.SLOT,original);
 assert.ok(p.timing.some(x=>String(x.qbId)===snaps[0].card.lineups.off.QB));
 assert.equal(record.playerStats[side].find(x=>x.id===p.id).stats.snaps,snaps.length);
 assert.equal(p.moments.filter(x=>x.text.includes('Promise kept')).length,1);
 assert.throws(()=>e.recordV2GameLabResult({externalState:b.game}),/No unsimulated/);
});
test('profile game and legacy quick simulation both produce usable rotation evidence',async()=>{
 for(const full of [true,false]){
  const {e,t,p,d}=await setup(full);
  assert.ok(e.resolveWeeklyDecision(d.id,'trial'));assert.ok(e.delegateWeeklyDecisions(t));
  if(full){globalThis.DynastyCardGameDay.setIntegration('sim-with-cards',false);e.recordV2GameLabResult()}
  else e.simWeek(true);
  assert.ok(p.lastTrial?.snaps>p.lastTrial?.targets);
  assert.equal(p.lastTrial.status,'Promise kept');assert.ok(p.timing?.length);
 }
});
test('timing is tied to both player IDs and cannot move to a replacement or to first down',()=>{
 const off=Ro.preset('ground').lineup.off,def=Ro.preset('ground').lineup.def;
 const build=down=>R.buildSnap({off,def,play:D.PLAYS.four_verts,call:D.CALLS.cover3,situation:{down,distance:8,field:38}});
 const plain=build(3),early=build(1);
 off.SLOT.timingWith=[String(off.QB.id)];
 const improved=build(3);assert.match(JSON.stringify(improved.duels),/Timing:/);
 assert.deepEqual(build(1).duels,early.duels);
 off.QB={...off.QB,id:'another'};assert.deepEqual(build(3).duels,plain.duels);
});
test('practice, a reversible run of form and a mentor explain progress without rewriting ability',async()=>{
 const {e,t,p,u}=await setup(false),qb=e.roleStarter(t,'QB1'),rating=p.trueNow;
 const vet=t.roster.find(x=>x.pos==='WR'&&x.id!==p.id&&e.gameAvailable(x));vet.year='SR';p.year='FR';p.perceived=92;
 for(const i of [1,2,3,4,5]){
  const game={id:'film'+i,season:u.year,week:i,phase:'regular',home:{id:t.id},score:{home:30,away:7},playerStats:{home:[{id:vet.id,stats:{starts:1}},{id:p.id,stats:{snaps:12,targets:4,recYds:[0,70,60,6,4,33][i]}}]}};
  e.recordPlayerStories(t,game,'home',[{id:p.id,qb:qb.id,live:12}]);
  assert.equal(p.storyForm.edge,[0,0,1,0,-1,0][i]);
 }
 assert.equal(p.mentor.id,vet.id);assert.equal(p.mentor.weeks,5);assert.equal(p.trueNow,rating);
 assert.equal(p.friend.id,qb.id);assert.equal(p.timing[0].value,3);assert.match(e.playerStoryHTML(p,t),/mentor for 5 weeks/);
});
test('transferring clears local bonuses, keeps the identity and links a reunion at the new school',async()=>{
 const {e,u,t,p}=await setup(false),dest=u.teams.find(x=>x.id!==t.id&&x.roster.length<105),seed=p.portraitSeed;
 p.timing=[{qbId:e.roleStarter(t,'QB1').id,value:3}];p.moments=[{season:u.year,text:'Signed'}];
 const move=e.placeTransfer({p,reason:'PLAYING_TIME',fromSchoolId:t.id},dest);
 assert.equal(move.id,dest.id);assert.equal(p.timing,undefined);assert.equal(p.portraitSeed,seed);
 e.setUserTeam(dest.name);
 const game={id:'reunion',season:u.year+1,week:1,phase:'regular',home:{id:dest.id},score:{home:24,away:17},playerStats:{home:[{id:p.id,stats:{snaps:5}}]},formerPlayers:[{id:p.id,formerSchool:t.name}]};
 e.recordPlayerStories(dest,game,'home',[]);
 assert.match(e.playerStoryHTML(p,dest),/Faced his old team/);
 const archive=e.archiveRecord(p,dest,'Eligibility exhausted');
 assert.equal(archive.portraitSeed,seed);assert.equal(archive.moments.at(-1).gameId,game.id);
});

test('limited availability excuses a trial, and empty routes alone never produce a friendship',async()=>{
 const {e,u,t,p,d}=await setup(false),qb=e.roleStarter(t,'QB1');
 assert.equal(e.setReceiverTrial(t,p,d,'trial'),true);
 p.weeklyAvailability={season:u.year,week:u.week,role:'limited'};
 const play=(week,targets,receptions,snaps=20)=>{
  const game={id:'evidence'+week,season:u.year,week,phase:'regular',home:{id:t.id},score:{home:17,away:16},
   playerStats:{home:[{id:p.id,stats:{snaps,targets,receptions}}]}};
  e.recordPlayerStories(t,game,'home',[{id:p.id,qb:qb.id,snaps,live:snaps}]);
 };
 play(2,0,0,4);assert.equal(p.lastTrial.status,'Excused · unavailable');assert.equal(p.lastTrial.delta,0);
 delete p.weeklyAvailability;
 for(let i=3;i<7;i++)play(i,0,0);
 assert.equal(p.timing[0].value,1);assert.equal(p.friend,undefined);
 play(7,3,2);assert.equal(p.timing[0].value,2);
 play(8,5,0);assert.equal(p.timing[0].value,1);
});
test('mixed-era suspended battle falls back to pregame starters and old box scores never invent zero snaps',async()=>{
 const {e,t}=await setup(),g=e.findUserGame();
 const home=e.T(g.home),away=e.T(g.away);
 const b=B.simulate({home:A.battleTeam(home),away:A.battleTeam(away),seed:'old-lineup'});
 const snaps=b.game.events.filter(x=>x.card?.lineups);
 assert.ok(snaps.length>10);delete snaps[0].card.lineups;
 const contexts=Object.fromEntries([['home',home],['away',away]].map(([side,club])=>[side,globalThis.DynastyGameEngineV2LabBridge.contextForTeam(club)]));
 const attr=require('../game-engine-v2-attribution').attributeGame(b.game,contexts);
 assert.deepEqual(attr.openingLineups,{});
 const wr=t.roster.find(p=>p.pos==='WR'),old={id:wr.id,name:wr.name,pos:'WR',stats:{targets:3,receptions:2}};
 const game={home:{name:home.name},away:{name:away.name},playerStats:{home:[old],away:[]},teamStats:{home:{},away:{}}};
 assert.doesNotMatch(e.gameBoxHTML(game),/>Snaps</);
 old.stats.snaps=12;assert.match(e.gameBoxHTML(game),/>Snaps</);
});
