'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle'),D=require('../forks/call-sheet/core/data'),R=require('../forks/call-sheet/core/resolver'),Ro=require('../forks/call-sheet/core/roster');
test('both coordinators finish a seeded game with legal plays, formations and tactics',()=>{
 const b=B.simulate({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:'v50-ai-legal'});
 assert.equal(b.game.status,'final');const snaps=b.log.filter(e=>e.type==='snap'&&!e.penalty);
 assert.ok(snaps.length>50);
 for(const e of snaps){
  const off=B.snapLineup(b,e,'off'),def=B.snapLineup(b,e,'def'),play=D.PLAYS[e.play],call=D.CALLS[e.call];
  assert.ok(play,`legal offensive call ${e.play}`);assert.ok(call,`legal defensive call ${e.call}`);
  assert.equal(new Set(Object.values(off).map(p=>p.id)).size,Object.keys(off).length,'no offensive player occupies two roles');
  assert.equal(R.playBlocked(play,off,e.sit),null,`${e.play} has eligible personnel`);
  assert.ok(e.offTactics.every(id=>D.TACTICS[id]?.side==='off'&&!D.TACTICS[id]?.info));
  assert.ok(e.defTactics.every(id=>D.TACTICS[id]?.side==='def'&&!D.TACTICS[id]?.info));
  for(const id of e.offTactics)assert.equal(R.tacticBlocked(D.TACTICS[id],play,off),null,`${id} fits ${e.play}`);
  for(const id of e.defTactics)assert.equal(R.signatureBlocked(D.TACTICS[id],def),null,`${id} fits the defense`);
 }
});

function lateCall(seed,oldPlay,recentPlay='screen',passRate=.5){
  const home=Ro.preset('control');home.coach.passRate=passRate;
  const b=B.create({home,away:Ro.preset('ground'),user:'away',mode:'snap',control:'defense',seed});
  require('../game-engine-v2').startGame(b.game);
  Object.assign(b.game,{possession:'home',down:1,distance:10,period:3,clock:460});
  Object.assign(b.box.home,{rushAtt:15,passAtt:15});
  for(let i=0;i<30;i++){
    b.log.push({type:'snap',offSide:'home',defSide:'away',play:i<18?oldPlay:recentPlay,sit:{period:2,down:1}});
    b.log.push({type:'snap',offSide:'away',defSide:'home',play:'power',sit:{period:2,down:1}});
  }
  const req=B.advance(b);assert.equal(req.role,'def');
  return b.snap.off.play;
}

test('an opening script can come back after twelve more offensive plays, while current repeats matter',()=>{
  let changed=0;
  for(let i=0;i<20;i++){
    const seed='playcycle-'+i,initial=lateCall(seed,'power');
    assert.equal(lateCall(seed,initial),initial,'old calls cannot price a legitimate call out of the game');
    if(lateCall(seed,'power',initial)!==initial)changed++;
  }
  assert.ok(changed>0,'a recent run of the same play still affects the coordinator');
});

test('the same roster and defense yield different call mixes under ground and passing coaches',()=>{
  let ground=0,aerial=0;
  for(let i=0;i<28;i++){
    const choose=rate=>Number(!D.PLAYS[lateCall('scheme-'+i,'screen','screen',rate)].pass);
    ground+=choose(.38);aerial+=choose(.60);
  }
  assert.ok(ground>aerial,'a ground coach should lean more heavily on the run');
});
