'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
const core=f=>require('../forks/call-sheet/core/'+f);
const B=core('battle'),D=core('data'),R=core('resolver'),Ro=core('roster');
test('clinic choices are earned, branch-locked, saved and matched by a rival in the live launch',async()=>{
 globalThis.__DL_TEST__={};
 const e=loadEngine({seed:945,fullRuntime:true});e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
 e.universe.weeklyDecisions=[];const cg=globalThis.DynastyCardGameDay;cg.enable();
 const cs=e.universe.callSheet;
 assert.equal(cg.learnClinic('off'),false);cs.games=1;
 assert.equal(cg.learnClinic('zone'),false);assert.equal(cg.learnClinic('off'),true);
 assert.equal(cg.learnClinic('zone'),false);cs.games=4;
 assert.equal(cg.learnClinic('gaps'),false);assert.equal(cg.learnClinic('zone'),true);
 cs.games=10;cs.activeBattle={seed:cg.launch().seed};assert.equal(cg.learnClinic('money'),false);delete cs.activeBattle;
 assert.equal(cg.learnClinic('money'),true);assert.equal(cg.learnClinic('stop'),false);
 const fresh=JSON.parse(JSON.stringify({callSheet:cs}));e.normalizeCallSheet(fresh);
 assert.deepEqual(fresh.callSheet.coachPath,['off','zone','money']);fresh.callSheet.coachPath[1]='gaps';e.normalizeCallSheet(fresh);assert.deepEqual(fresh.callSheet.coachPath,['off']);
 const cfg=cg.launch(),side=cfg.userSide,other=side==='home'?'away':'home',A=globalThis.CallSheet.adapter;
 const mine=A.battleTeam(cfg[side],null,cfg.program[side]),them=A.battleTeam(cfg[other],null,cfg.program[other]);
 const skills=team=>Object.values(team.edges).flat().filter(x=>x.src.startsWith('Coach · '));
 assert.equal(skills(mine).length,3);assert.equal(skills(them).length,3);
 const duel=(play,down,offEdges)=>R.buildSnap({off:mine.lineup.off,def:them.lineup.def,play:D.PLAYS[play],call:D.CALLS.cover3,situation:{down,distance:3,field:40},offEdges}).duels;
 const change=(play,down)=>duel(play,down,skills(mine)).map((d,i)=>d.raw-duel(play,down,[])[i].raw);
 assert.deepEqual(change('inside_zone',1),[.5,1,0]);assert.deepEqual(change('inside_zone',3),[.5,1.5,0]);
 assert.deepEqual(change('quick_slant',4),[0,0,0]);
 cg.setIntegration('program-edges',false);assert.equal(cg.launch().program[side].coaching,undefined);
});
test('two inside runs set up a boot while a robber can take the read away',()=>{
 const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),seed:'two-runs',user:'home',mode:'snap'});B.advance(b);
 b.drive={key:b.game.drive+':'+b.game.possession,fams:['run','run'],plays:['inside_zone','inside_zone'],calls:[],results:[{family:'run',yards:5},{family:'run',yards:4}],firsts:0};
 const combo=B.comboFor(b,D.PLAYS.pa_boot);assert.equal(combo.id,'establish');
 const read=(play,call,lean,chain)=>R.buildSnap({off:b.teams.home.lineup.off,def:b.teams.away.lineup.def,play:D.PLAYS[play],call:D.CALLS[call],situation:{down:2,distance:4,field:40},lean,combo:chain}).duels[1];
 const repeat=read('inside_zone','run_fit','run'),boot=read('pa_boot','run_fit','run',combo),counter=read('pa_boot','robber','run',combo);
 assert.equal(repeat.raw-read('inside_zone','run_fit',null).raw,-1);
 assert.equal(boot.raw-read('pa_boot','run_fit',null,combo).raw,2);
 assert.ok(counter.raw<boot.raw);assert.ok(counter.mods.some(m=>m.src==='Robber lurking'&&m.v===-1));
});
test('short-handed read option resolves once without a headset prompt for an absent player',()=>{
 for(const role of ['QB','RB','SET','WILL']){
  const home=Ro.preset('ground'),away=Ro.preset('tempo');
  home.decks={...D.DEFAULT_DECKS,off:{base:['read_option'],wrinkles:[],tactics:[]}};
  const b=B.create({home,away,user:'home',mode:'snap',control:'offense',seed:'personnel-final',headset:{readOption:true}});
  require('../game-engine-v2').startGame(b.game);
  Object.assign(b.game,{possession:'home',down:3,distance:2,fieldPosition:45});
  const offense=['QB','RB'].includes(role);
  if(role==='RB'){b.teams.home.backfield=[];b.teams.home.packageDepth=[]}
  delete (offense?b.teams.home.lineup.off:b.teams.away.lineup.def)[role];
  const q=B.advance(b);assert.equal(q.role,'off');assert.equal(q.options.plays[0].blocked,null);
  const next=B.submit(b,{type:'call',play:'read_option',tactics:[]});
  assert.notEqual(next?.kind,'mesh');assert.equal(b.log.filter(x=>x.userCalled&&x.play==='read_option').length,1,role);
 }
});
