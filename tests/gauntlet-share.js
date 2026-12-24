'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle');

test('challenge codes round-trip daily and random seeds with every book',()=>{
  for(const seed of ['2026-12-15','2024-02-29','ABC123','000000']){
    for(const book of B.SATURDAY_GAUNTLET.playbooks){
      const code=B.gauntletShareCode(seed,book.id);
      assert.match(code,/^CS1-[A-Z0-9]+-[1-4]$/);
      assert.deepEqual(B.parseGauntletShareCode('  '+code.toLowerCase()+'  '),{seed,playbook:book.id});
    }
  }
  assert.equal(B.gauntletShareCode('2026-12-15','smashmouth'),'CS1-20261215-1');
});

test('invalid, oversized, unsupported and impossible codes fail closed',()=>{
  for(const code of [null,{},'', 'CS2-ABC123-1','CS1-ABC123-0','CS1-ABC123-5',
    'CS1-20260229-1','CS1-20261301-1','CS1-19991231-1','CS1-ABC12-1',
    'CS1-ABC123-1<script>',' '.repeat(40)+'CS1-ABC123-1','CS1-ABC 123-1'])
    assert.equal(B.parseGauntletShareCode(code),null,String(code));
  for(const [seed,book] of [['2026-02-29','smashmouth'],['20261215','smashmouth'],
    ['ABC123','unknown'],['abc123','smashmouth'],['too long a seed','smashmouth']])
    assert.equal(B.gauntletShareCode(seed,book),null);
});

test('a loaded code starts the same fresh drive without carrying a save or drafts',()=>{
  const code=B.gauntletShareCode('ABC123','air_raid'),parsed=B.parseGauntletShareCode(code);
  const direct=B.createGauntlet({seed:'ABC123',playbook:'air_raid',stage:0});
  const shared=B.createGauntlet({...parsed,stage:0});
  assert.deepEqual(shared.gauntlet,direct.gauntlet);
  assert.deepEqual(shared.game,direct.game);
  assert.deepEqual(shared.piles,direct.piles);
  assert.deepEqual(shared.rng,direct.rng);
  assert.equal(shared.gauntlet.stage,0);
  assert.equal(B.gauntletStars(3),1);
});

test('a touchdown-only drive never recommends a kick that concedes the challenge',()=>{
  // Reproduce both fourth-and-fives from the published sharing example.
  for(const [stage,calls,kick] of [
    [0,['screen','pa_boot','pa_boot','screen','deep_cross','outside_zone'],'punt'],
    [1,['pa_boot','screen','deep_cross'],'field_goal']
  ]){
    const b=B.createGauntlet({stage,playbook:'lockdown_blitz',seed:'FOLD21',loans:stage?['audible']:[]});
    for(const play of calls)B.submit(b,{type:'call',play});
    const r=b.pending;
    assert.equal(r.kind,'fourth');
    assert.equal(r.situation.distance,5);
    assert.ok(r.options.includes(kick),'the player still makes the decision');
    const decline=structuredClone(b);
    B.submit(decline,{choice:kick});
    assert.equal(B.gauntletDriveResult(decline).won,false);
    assert.equal(r.recommended,'go');
    assert.match(r.reason,/touchdown/i);
    assert.equal(B.submit(b,{choice:r.recommended}).kind,'snap');
    assert.equal(B.gauntletDriveResult(b),null);
  }
});

test('single-drive advice respects both the scoring objective and the clock',()=>{
  function fourth(id,fieldPosition,clock){
    const b=B.createChallenge(id);
    b.snap=b.pending=null;
    Object.assign(b.game,{fieldPosition,clock,down:4,distance:5});
    B.advance(b);
    assert.equal(b.pending.kind,'fourth');
    return b;
  }
  const needSix=fourth('need_six',86,5);
  assert.equal(needSix.pending.recommended,'go');
  assert.match(needSix.pending.reason,/touchdown/i);
  for(const [spot,seconds,kick] of [[41,8,'punt'],[86,8,'field_goal']]){
    const b=fourth('four_minute_offense',spot,seconds);
    assert.equal(b.pending.recommended,'go');
    assert.match(b.pending.reason,/clock|time/i);
    B.submit(b,{choice:kick});assert.equal(B.challengeResult(b).won,false);
  }
  for(const [spot,seconds,action] of [[41,7,'punt'],[86,6,'punt'],[86,5,'field_goal']]){
    const b=fourth('four_minute_offense',spot,seconds);
    assert.equal(b.pending.recommended,action);
    assert.ok(b.pending.options.includes(action));
    assert.match(b.pending.reason,/clock|time/i);
    B.submit(b,{choice:action});
    assert.equal(b.game.clock,0);
    assert.equal(B.challengeResult(b).won,true);
  }
});

test('gauntletResultSummary formats Wordle-style result grids, stars and pluralization',()=>{
  const summary=B.gauntletResultSummary({
    seed:'FOLD21',
    playbook:'lockdown_blitz',
    results:[
      {won:true,snaps:6,combos:1},
      {won:false,snaps:4,combos:0},
      {won:true,snaps:7,combos:0},
      {won:true,snaps:5,combos:0},
      {won:true,snaps:6,combos:0}
    ]
  });
  assert.equal(summary,[
    'Call Sheet · Saturday Gauntlet · CS1-FOLD21-4',
    'Lockdown & Blitz · 4/5 drives · ★★☆ · 🏈✖️🏈🏈🏈',
    '28 snaps · 1 combo'
  ].join('\n'));
  const perfect=B.gauntletResultSummary({
    seed:'2026-12-15',
    playbook:{id:'air_raid',name:'Air Raid'},
    results:[{won:true,snaps:1,combos:0},{won:true,snaps:0,combos:2},{won:true,snaps:0,combos:0},{won:true,snaps:0,combos:0},{won:true,snaps:0,combos:0}]
  });
  const link='https://example.test/battle/?mode=gauntlet&code=CS1-FOLD21-2';
  assert.equal(B.gauntletResultSummary({seed:'FOLD21',playbook:'air_raid',results:[{won:true}],link}).split('\n').at(-1),link);
  assert.match(perfect,/CS1-20261215-2/);
  assert.match(perfect,/★★★ · 🏈🏈🏈🏈🏈/);
  assert.match(perfect,/1 snap · 2 combos/);
  assert.equal(B.gauntletResultSummary({seed:'FOLD21',playbook:'air_raid',results:[]}),null);
});

test('gauntletDailyNumber and parseGauntletBeat handle valid and invalid inputs safely',()=>{
  assert.equal(B.gauntletDailyNumber('2026-11-01'),1);
  assert.equal(B.gauntletDailyNumber('2026-11-10'),10);
  assert.equal(B.gauntletDailyNumber('ABC123'),null);
  assert.equal(B.parseGauntletBeat('0'),0);
  assert.equal(B.parseGauntletBeat('4'),4);
  assert.equal(B.parseGauntletBeat('5'),5);
  for(const bad of [null,undefined,'','-1','6','abc','4/5','3.5'])
    assert.equal(B.parseGauntletBeat(bad),null,String(bad));
});
