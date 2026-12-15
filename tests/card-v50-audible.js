'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle'),Ro=require('../forks/call-sheet/core/roster');
function setup(){const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'snap',control:'offense',seed:'v50-audible'});B.advance(b);return b}
test('holding an offensive call spends one Command and resumes with the same look after reload',()=>{
 const b=setup(),call=b.pending.options.plays.find(p=>!p.blocked&&p.id==='quick_slant');assert.ok(call);
 const before=structuredClone(b.rng),priorLook=structuredClone(b.snap.look),defense=structuredClone(b.snap.def),command=b.hands.home.command;
 const stage=B.submit(b,{type:'hold_call',play:call.id,tactics:[]});
 assert.equal(stage.kind,'audible');assert.equal(b.hands.home.command,command-1);assert.deepEqual(stage.look,priorLook);assert.deepEqual(b.snap.def,defense);assert.equal(stage.look.coverage.value,null);assert.deepEqual(b.rng,before,'checking consumes no game randomness');
 const look=structuredClone(stage.look),resumed=B.load(B.save(b));assert.equal(resumed.pending.kind,'audible');assert.deepEqual(resumed.pending.look,look);
 B.submit(resumed,{type:'audible',choice:'run'});
 // Offense-only mode can play the entire next defensive series before returning.
 const held=resumed.log[b.log.length];
 assert.ok(held.userCalled);assert.equal(held.audibleSwitch,false);assert.equal(held.play,call.id);
 assert.equal(held.call,defense.play);assert.deepEqual(held.look,priorLook);
});
test('audible replacement is limited to a legal same-family call and does not reroll defense',()=>{
 const b=setup(),plays=b.pending.options.plays.filter(p=>!p.blocked&&p.id!=='quick_slant'&&require('../forks/call-sheet/core/data').PLAYS[p.id].family==='quick');
 assert.ok(plays.length);const before=structuredClone(b.rng);
 B.submit(b,{type:'hold_call',play:'quick_slant',tactics:[]});
 const alternative=b.pending.alternatives[0];assert.ok(alternative);const look=structuredClone(b.pending.look);
 const resumed=B.load(B.save(b));B.submit(resumed,{type:'audible',choice:'switch',play:alternative.id});
 const event=resumed.log[b.log.length];assert.ok(event.userCalled);assert.equal(event.call,b.snap.def.play);assert.equal(event.audibleSwitch,true);assert.equal(event.audibleFrom,'quick_slant');assert.equal(event.play,alternative.id);assert.deepEqual(event.look,look);
 assert.notDeepEqual(resumed.rng,before,'the chosen snap advances the normal seeded game stream');
});
test('an invalid audible choice leaves the pending stage unchanged',()=>{
 const b=setup();B.submit(b,{type:'hold_call',play:'quick_slant',tactics:[]});const snapshot=B.save(b);
 assert.throws(()=>B.submit(b,{type:'audible',choice:'switch',play:'vertical_shot'}),/compatible/);assert.equal(B.save(b),snapshot);
});
test('holding a call with insufficient spare Command is atomic',()=>{
 const b=setup(),play=b.pending.options.plays.find(p=>p.cost>0&&!p.blocked);assert.ok(play);b.hands.home.command=play.cost;const snapshot=B.save(b);
 assert.throws(()=>B.submit(b,{type:'hold_call',play:play.id,tactics:[]}),/additional Command/);assert.equal(B.save(b),snapshot);
});
test('a lower-rated power back beats a star downhill, then loses the space matchup',()=>{
 const D=require('../forks/call-sheet/core/data'),R=require('../forks/call-sheet/core/resolver');
 const b=setup(),off=structuredClone(b.teams.home.lineup.off),def=structuredClone(b.teams.away.lineup.def);
 const star={...off.RB,traits:{...off.RB.traits}},specialist={...off.RB,traits:{...off.RB.traits}};
 for(const trait of D.TRAITS){star.traits[trait]=78;specialist.traits[trait]=trait==='power'||trait==='iq'?94:48}
 const pair=(play,role)=>({off:{...off,RB:role},def,play:D.PLAYS[play],call:D.CALLS.two_high,situation:{down:1,distance:10,field:30}});
 const specialistPower=R.buildSnap(pair('power',specialist)).duels[1].p,starPower=R.buildSnap(pair('power',star)).duels[1].p;
 const specialistSpace=R.buildSnap(pair('screen',specialist)).duels[2].p,starSpace=R.buildSnap(pair('screen',star)).duels[2].p;
 assert.ok(specialistPower>starPower);assert.ok(specialistSpace<starSpace);
});
test('a check can spend an installed play directly from the draw pile, with no disclosure or new draw',()=>{
 const b=setup(),before=B.load(B.save(b));
 const call=b.pending.options.plays.find(o=>!o.blocked&&o.card.family==='run'&&B.audibleOptions(b,'home',{play:o.id,tactics:[]}).some(p=>p.fromDraw));
 assert.ok(call);const action={type:'hold_call',play:call.id,tactics:[]};
 const request=B.submit(b,action),alt=request.alternatives.find(p=>p.fromDraw);
 assert.deepEqual(B.submit(before,action),request);assert.deepEqual(b.piles,before.piles);
 const saved=B.load(B.save(b)),hand=structuredClone(saved.hands.home),look=structuredClone(saved.snap.look),def=saved.snap.def.play;
 assert.deepEqual(look,request.look);assert.equal(look.coverage.value,null);
 assert.equal(hand.wrinkles.includes(alt.id),false);
 const oldCards=saved.piles.home.off.wrinkle.draw.slice();
 assert.ok(oldCards.includes(alt.id));
 B.submit(saved,{type:'audible',choice:'switch',play:alt.id});
 const play=saved.log.find(e=>e.type==='snap'&&e.userCalled);
 assert.equal(play.play,alt.id);assert.equal(play.call,def);assert.deepEqual(play.look,look);
 if(saved.pending?.kind==='snap'&&saved.pending.situation.down>1){
  assert.deepEqual(saved.hands.home.wrinkles,hand.wrinkles);
  oldCards.splice(oldCards.indexOf(alt.id),1);assert.deepEqual(saved.piles.home.off.wrinkle.draw,oldCards);
  assert.throws(()=>B.submit(saved,{type:'hold_call',play:'inside_zone',tactics:[]}),/per possession/);
 }
});
