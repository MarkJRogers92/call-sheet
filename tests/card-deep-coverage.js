'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../forks/call-sheet/core/data');
const R=require('../forks/call-sheet/core/resolver');
const B=require('../forks/call-sheet/core/battle');
const Ro=require('../forks/call-sheet/core/roster');
const sit={down:1,distance:10,field:25,period:1};
function matchup(id,call='two_high',tactics=[]){
  const {off,def}=Ro.preset('control').lineup;
  return R.buildSnap({off,def,play:D.PLAYS[id],call:D.CALLS[call],offTactics:tactics,situation:sit});
}
function roll(snap,wins){
  const draws=wins.map(won=>won?0:.99999);
  const result=R.resolve(snap,{next:()=>draws.shift()??.9,gauss:()=>0},sit);
  assert.deepEqual(result.wins,wins);
  return result;
}

test('two high safeties shut off the deep recovery, with matching forecasts and live results',()=>{
  for(const play of Object.values(D.PLAYS).filter(p=>p.family==='deep')){
    const snap=matchup(play.id);
    const initial=JSON.stringify(snap),[gate,key,finish]=snap.duels.map(d=>d.p);
    assert.deepEqual(play.results.short.map(r=>r.kind).sort(),['catch','inc'],play.id);
    for(const defense of Object.values(D.CALLS).filter(c=>c.shell===2)){
      const covered=matchup(play.id,defense.id);
      const missed=roll(covered,[true,false,false]);
      assert.ok(missed.safetyHelp,play.id+' against '+defense.id);
      assert.ok(missed.kind==='inc'||missed.checkdown,'no downfield catch on a lost Finish');
      assert.equal(missed.participants.defender,missed.checkdown?.defRole||covered.duels[1].defRoles[0]);
    }
    const {probs}=R.evaluate(snap,sit);
    assert.equal(probs.short,gate*(1-key),play.id);
    assert.equal(probs.success,gate*key*(1-finish),play.id);
    assert.equal(probs.explosive,gate*key*finish,play.id);
    assert.ok(Math.abs(Object.values(probs).reduce((n,x)=>n+x,0)-1)<1e-10);
    for(const [wins,cat] of [[[false,true,true],'fail'],[[true,false,true],'short'],
       [[true,false,false],'short'],[[true,true,false],'success'],[[true,true,true],'explosive']]){
      const rolled=roll(snap,wins);
      assert.equal(rolled.category,cat,play.id);
      assert.equal(!!rolled.safetyHelp,cat==='short',play.id);
    }
    assert.equal(JSON.stringify(snap),initial,'the estimate and roll do not mutate '+play.id);
  }
});

test('beating one safety, running and quick throws keep their recovery paths',()=>{
  for(const [play,call] of [['four_verts','cover1'],['vertical_shot','cover3'],['inside_zone','two_high'],['quick_slant','two_high']]){
    const snap=matchup(play,call),rolled=roll(snap,[true,false,true]);
    assert.equal(rolled.category,'success',play);
    assert.ok(!rolled.safetyHelp);
    const [g,k,f]=snap.duels.map(d=>d.p);
    assert.equal(R.categoryProbs(snap).short,g*(1-k)*(1-f));
  }
  const exposed=R.evaluate(matchup('four_verts','cover1'),sit);
  const covered=R.evaluate(matchup('four_verts'),sit);
  assert.ok(exposed.yards>covered.yards+3);
  assert.ok(R.evaluate(matchup('four_verts','two_high',['max_protect']),sit).sack<covered.sack);
  assert.ok(matchup('four_verts').duels[0].p<matchup('deep_cross').duels[0].p);
});

test('the replay explains the safety help and the defender who closed the route',()=>{
  const snap=matchup('four_verts');
  const rolled=roll(snap,[true,false,true]);
  const event={...rolled,type:'snap',offSide:'home',defSide:'away',sit,duelResults:rolled.duels,
    duels:snap.duels,play:snap.play.id,call:snap.call.id};
  const v=B.snapVerdict(event,'home'),story=B.matchupStory(event);
  assert.equal(v.decisive.key,'K');assert.equal(story.key,'K');
  assert.equal(story.winnerSide,'away');
  assert.match(v.text,/safet/i);assert.match(story.detail,/safet/i);
  assert.doesNotMatch(v.text,/recovering/i);
  assert.equal(B.snapVerdict(event,'away').won,true);
});

test('a third-down back or a releasing blocker still salvages a covered deep play',()=>{
  for(const [role,archetype,tactics,yards] of [
    ['RB','Third-Down Weapon',[],3],['TE','Backfield Hybrid',['max_protect'],4]
  ]){
    const {off,def}=Ro.preset('control').lineup;
    off[role].archetype=archetype;
    const snap=R.buildSnap({off,def,play:D.PLAYS.vertical_shot,call:D.CALLS.two_high,
      offTactics:tactics,situation:{...sit,down:role==='RB'?3:1}});
    for(const finish of [true,false]){
      const result=roll(snap,[true,false,finish]);
      assert.equal(result.category,'short');assert.equal(result.kind,'catch');
      assert.equal(result.participants.target,role);assert.equal(result.yards,yards);
    }
  }
});

for(const hawk of [false,true])test('printed coverage odds agree with 20,000 live rolls against '+(hawk?'Ball Hunter':'ordinary coverage'),()=>{
  const rng=require('../rng').create('deep-help'),n=20000;
  const {off,def}=Ro.preset('control').lineup;
  if(hawk)def.FS.archetype='Ball Hunter';
  const snap=R.buildSnap({off,def,play:D.PLAYS.four_verts,call:D.CALLS.two_high,situation:sit});
  assert.equal(Boolean(snap.flags.ballHawk),hawk);
  const forecast=R.evaluate(snap,sit);
  const [gate,key,finish]=snap.duels.map(duel=>duel.p);
  const catches=snap.play.results.short.find(r=>r.kind==='catch').w;
  const miss=snap.play.results.short.find(r=>r.kind==='inc');
  const misses=gate*(1-key)*(1-finish*catches/(catches+miss.w));
  let first=0,turnover=0,recovered=0,picked=0,checkdowns=0;
  for(let i=0;i<n;i++){
    const result=R.resolve(snap,rng,sit);
    if(result.turnover)turnover++;
    else if(result.yards>=sit.distance)first++;
    if(!result.safetyHelp)continue;
    if(result.turnover==='interception')picked++;
    if(result.checkdown)checkdowns++;
    else if(result.kind==='catch'){
      assert.equal(result.wins[2],true,'no primary catch after losing both route and finish');
      recovered++;
    }
  }
  const close=(hits,p)=>assert.ok(Math.abs(hits/n-p)<4*Math.sqrt(p*(1-p)/n),hits/n+' vs '+p);
  close(first,forecast.first);close(turnover,forecast.turnover);
  close(recovered,forecast.probs.short-misses);
  const pickRate=miss.int*(hawk?1.5:1);
  close(picked,misses*pickRate);
  close(checkdowns,misses*(1-pickRate)*snap.checkdown.p);
});
