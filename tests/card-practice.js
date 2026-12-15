'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle');
const D=require('../forks/call-sheet/core/data');
const practice=require('../forks/call-sheet/slice/practice');

test('Practice Field offers legal, repeatable one-snap choices with both success and failure in each drill',()=>{
  for(const [index,drill] of practice.drills.entries()){
    const {choices,command}=practice.prepare(index);
    const outcomes=new Set();
    for(const choice of choices){
      assert.ok(choice.cost<=command);
      assert.ok(choice.forecast.first.every(n=>n>=0&&n<=100));
      for(const withTactic of choice.tactic?[false,true]:[false]){
        const rep=practice.prepare(index);
        const result=rep.snap(choice.id,withTactic);
        assert.deepEqual(result,practice.prepare(index).snap(choice.id,withTactic));
        assert.throws(()=>rep.snap(choice.id),/another rep/);
        assert.ok(result.result&&result.detail&&result.opponent);
        assert.equal(result.opponent,(D.PLAYS[drill.scoutPlay]||D.CALLS[drill.scoutPlay]).name);
        assert.ok([1,3].includes(result.duels.length));
        outcomes.add(result.success);
      }
    }
    assert.deepEqual(outcomes,new Set([true,false]),drill.name);
  }
});

test('The protection drill compares the same rush with and without Max Protect',()=>{
  const plain=practice.prepare(1),protectedRep=practice.prepare(1);
  assert.throws(()=>plain.snap('quick_slant',true),/available practice call/);
  assert.throws(()=>plain.snap('unknown'),/available practice call/);
  const sack=plain.snap('deep_cross'),completion=protectedRep.snap('deep_cross',true);
  assert.equal(sack.opponent,completion.opponent);
  assert.equal(sack.duels[0].won,false);
  assert.equal(completion.duels[0].won,true);
  assert.match(completion.detail,/Max Protect/);
});

test('Defensive success comes from stopping the actual play, including the play-action counter',()=>{
  const run=practice.prepare(2),fake=practice.prepare(3);
  assert.deepEqual(run.situation,fake.situation);
  assert.equal(run.snap('run_fit').success,true);
  assert.equal(fake.snap('run_fit').success,false);
  assert.equal(practice.prepare(3).snap('sim_pressure').success,true);
});

test('the screen lesson puts the blitzer in conflict and the peel defender stays with the back',()=>{
  const blitz=practice.prepare(5).snap('double_a'),peel=practice.prepare(5).snap('peel_blitz');
  assert.equal(blitz.opponent,D.PLAYS.screen.name);
  assert.equal(peel.opponent,blitz.opponent);
  assert.equal(blitz.success,false);assert.equal(peel.success,true);
});

test('Practice loans all eight new calls without changing another game or its playbook',()=>{
  const campaign=B.createChallenge('need_six');
  const baseline=B.save(campaign),defaults=JSON.stringify(D.DEFAULT_DECKS);
  for(const [index,role] of [[4,'off'],[5,'def']]){
    const {choices}=practice.prepare(index);
    assert.equal(choices.length,4);
    assert.deepEqual(choices.map(c=>c.id),D.FIELD_CALLS[role]);
    for(const c of choices)practice.prepare(index).snap(c.id);
  }
  assert.equal(B.save(campaign),baseline);
  assert.equal(JSON.stringify(D.DEFAULT_DECKS),defaults);
});

test('Every Saturday Gauntlet deck and draft resolves all five drives, including overtime',()=>{
  const {playbooks,stages}=B.SATURDAY_GAUNTLET;
  for(const stage of stages)for(const id of stage.draft)assert.equal(D.TACTICS[id]?.side,stage.role,id);
  for(const book of playbooks){
    for(const id of [...book.base,...book.wrinkles])assert.ok(D.PLAYS[id],id);
    for(const id of [...book.defBase||[],...book.defWrinkles||[]])assert.ok(D.CALLS[id],id);
    const loans=[];
    for(const [stage,s] of stages.entries()){
      if(stage)loans.push(s.draft[0]);
      const b=B.createGauntlet({stage,playbook:book.id,loans,seed:'gauntlet-check'});
      if(stage)assert.ok(b.pending.options.tactics.some(t=>t.id===loans.at(-1)));
      if(s.period===5){
        assert.equal(b.game.ot.first,'away');
        assert.equal(b.game.ot.possessions,0);
        assert.deepEqual(b.game.ot.startScore,b.game.score);
      }
      let req=b.pending;
      for(let i=0;req&&i<50;i++)req=B.submit(b,req.kind==='fourth'?{choice:'go'}:{type:'auto'});
      assert.equal(req,null);
      assert.equal(typeof B.gauntletDriveResult(b)?.won,'boolean',book.id+' / '+s.id);
      if(s.period===5)assert.equal(b.game.ot.possessions,1);
    }
  }
});
