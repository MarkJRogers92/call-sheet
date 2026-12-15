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
