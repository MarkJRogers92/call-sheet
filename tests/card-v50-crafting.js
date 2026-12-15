'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../forks/call-sheet/core/packs'),C=require('../forks/call-sheet/core/crafting');
const E=require('../forks/call-sheet/core/evolution'),D=require('../forks/call-sheet/core/data');
function shelve(pb,recipe){
 for(const item of recipe.inputs)P.moveCard(pb,item.side,item.pile,pb[item.side][item.pile].indexOf(item.id),false);
}
test('all three authored recipes are reachable from actual deck edits and preview no save mutations',()=>{
 const pb=P.newPlaybook();
 assert.equal(C.preview(pb).some(x=>x.available),false);
 for(const recipe of C.RECIPES)shelve(pb,recipe);
 const copy=structuredClone(pb),offers=C.preview(pb);
 assert.deepEqual(pb,copy);
 assert.equal(offers.length,3);assert.ok(offers.every(o=>o.available&&o.recipe.tradeoff&&o.recipe.inputs.length===2));
 assert.deepEqual(offers.map(x=>x.output.id),['pin_pull','pa_return','bluff_drop']);
 assert.equal(D.PLAYS.pin_pull.duels.G.bias,D.PLAYS.power.duels.G.bias+1);
 assert.equal(D.PLAYS.pin_pull.duels.F.bias,D.PLAYS.power.duels.F.bias-1);
 assert.equal(D.CALLS.bluff_drop.pressure,0);
 assert.deepEqual(D.CALLS.bluff_drop.counters,['quick']);
 assert.notDeepEqual(D.CALLS.bluff_drop.counters,D.CALLS.zone_pressure.counters);
});
test('crafting consumes two exact reserve copies, keeps the active cards and prevents duplicate rewards',()=>{
 for(const recipe of C.RECIPES){
  const pb=P.newPlaybook();shelve(pb,recipe);
  const active=structuredClone(pb[recipe.side]),result=C.craft(pb,recipe.id);
  assert.equal(result.card.id,recipe.output);assert.deepEqual(pb[recipe.side],active);
  assert.deepEqual(pb.reserve[recipe.side].wrinkles,[recipe.output]);assert.deepEqual(pb.reserve[recipe.side].tactics,[]);
  assert.deepEqual(pb.history.at(-1),{id:recipe.output,kind:'crafted',recipe:recipe.id,inputs:recipe.inputs.map(i=>i.id)});
  shelve(pb,recipe);const before=JSON.stringify(pb);assert.throws(()=>C.craft(pb,recipe.id),/Already/);
  assert.equal(JSON.stringify(pb),before);
 }
});
test('an active ingredient, a protected copy or an incomplete recipe never spends the other card',()=>{
 const pb=P.newPlaybook();pb.reserve.off.tactics.push('seal_block');const before=JSON.stringify(pb);
 assert.throws(()=>C.craft(pb,'pin_pull'),/collection first/);assert.equal(JSON.stringify(pb),before);
 pb.reserve.off.wrinkles.push('power');pb.finishes={power:'foil'};
 const rare=JSON.stringify(pb);assert.throws(()=>C.craft(pb,'pin_pull'),/protected/);assert.equal(JSON.stringify(pb),rare);
 delete pb.finishes;pb.reserve.off.tactics[0]='timeout_ice';
 const partial=structuredClone(pb);assert.throws(()=>C.craft(pb,'pin_pull'),/collection first/);assert.deepEqual(pb,partial);
});
test('a crafted play builds reps but never skips, erases or locks out an evolution branch',()=>{
 const pb=P.newPlaybook();shelve(pb,C.RECIPES[1]);C.craft(pb,'pa_return');
 assert.equal(pb.evolved?.pa_boot,undefined);
 pb.off.formations={'12':{play:'pa_boot'}};
 E.recordReps(pb,[{type:'snap',offSide:'home',play:'pa_return'}],'home');
 assert.equal(pb.mastery.pa_boot,1);
 E.addReps(pb,'pa_boot',30);assert.ok(E.ready(pb).some(r=>r.rootId==='pa_boot'));
 E.evolve(pb,'pa_boot','pa_shot');
 assert.equal(pb.off.formations['12'].play,'pa_shot');
 assert.ok(pb.reserve.off.wrinkles.includes('pa_return'));assert.ok(pb.off.wrinkles.includes('pa_shot'));
});
test('an evolution updates the live payoff and cannot be spent again by a stale choice',()=>{
 const pb=P.newPlaybook();P.setComboPlan(pb,'off',{id:'establish',play:'pa_boot'});
 E.addReps(pb,'pa_boot',30);E.evolve(pb,'pa_boot','pa_shot');
 assert.deepEqual(pb.off.comboPlan,{id:'establish',play:'pa_shot'});
 const after=structuredClone(pb);assert.throws(()=>E.evolve(pb,'pa_boot','pa_throwback'),/already chosen/);
 assert.deepEqual(pb,after);
});
