'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../forks/call-sheet/core/data.js');
const R = require('../forks/call-sheet/core/resolver.js');
const Ro = require('../forks/call-sheet/core/roster.js');
const B = require('../forks/call-sheet/core/battle.js');
const P = require('../forks/call-sheet/core/packs.js');
const Sig = require('../forks/call-sheet/core/signatures.js');
globalThis.CallSheet = { data: D, packs: P, signatures: Sig };
const ui = (require('../forks/call-sheet/core/playbook-ui.js'), globalThis.CallSheet.playbookUI);
const Engine = require('../game-engine-v2.js');

function testBattle(seed = 'v040-test') {
  const b = B.create({ seed, home: Ro.preset('control'), away: Ro.preset('tempo'), user: 'home', mode: 'snap' });
  Engine.startGame(b.game);
  b.game.possession = 'home';
  b.game.fieldPosition = 25;
  b.game.down = 1;
  b.game.distance = 10;
  B.advance(b);
  return b;
}

test('v0.40.0 expands COMBOS to 16 with Goal-Line Boot, Two-Minute Dagger, Double-Move Trap, and Coverage Sack', () => {
  assert.equal(D.COMBOS.length, 16);
  for (const id of ['red_zone_pa', 'two_minute_dagger', 'double_move_trap', 'zero_trap']) {
    assert.ok(D.COMBOS.some(c => c.id === id), `missing combo ${id}`);
  }
  const b = testBattle('combo-new');
  b.game.fieldPosition = 85;
  b.drive = { key: `${b.game.drive}:home`, fams: ['run'], plays: ['inside_zone'], calls: [], results: [{ family: 'run', yards: 4, field: 81 }], combos: [], firsts: 0 };
  const hit = B.comboFor(b, D.PLAYS.pa_boot);
  assert.equal(hit?.id, 'red_zone_pa');

  b.game.period = 4; b.game.clock = 90; b.game.fieldPosition = 40;
  b.drive = { key: `${b.game.drive}:home`, fams: ['quick'], plays: ['quick_slant'], calls: [], results: [{ family: 'quick', yards: 10, field: 30, pass: true, completed: true }], combos: [], firsts: 0 };
  assert.equal(B.comboFor(b, D.PLAYS.deep_cross)?.id, 'two_minute_dagger');

  b.game.clock = 400;
  assert.notEqual(B.comboFor(b, D.PLAYS.deep_cross)?.id, 'double_move_trap');
  assert.equal(B.comboFor(b, D.PLAYS.out_and_up)?.id, 'double_move_trap');

  b.drive = { key: `${b.game.drive}:home`, fams: ['quick'], plays: ['quick_slant'], calls: [{ pressure: 0 }], results: [{ family: 'quick', yards: 1, field: 40, pass: true, completed: true }], combos: [], firsts: 0 };
  b.game.down = 3; b.game.distance = 6;
  assert.equal(B.comboFor(b, D.PLAYS.quick_slant, D.CALLS.zone_pressure, 'def')?.id, 'zero_trap');
  b.game.distance = 5;
  assert.notEqual(B.comboFor(b, D.PLAYS.quick_slant, D.CALLS.zone_pressure, 'def')?.id, 'zero_trap');
});

test('comboRadar detects ready combos and 1-step-away setups', () => {
  const b = testBattle('radar-test');
  b.drive = { key: `${b.game.drive}:home`, fams: ['run'], plays: ['inside_zone'], calls: [], results: [{ family: 'run', yards: 4, field: 25 }], combos: [], firsts: 0 };
  const r1 = B.comboRadar(b, b.pending);
  assert.equal(r1.total, 16);
  assert.ok(r1.oneAway.some(x => x.id === 'establish'), 'should show Establish the Run 1 snap away');

  b.drive.fams.push('run');
  b.drive.plays.push('inside_zone');
  b.drive.results.push({ family: 'run', yards: 4, field: 29 });
  const r2 = B.comboRadar(b, b.pending);
  if (b.pending.options.plays.some(p => p.id === 'pa_boot' && !p.blocked)) {
    assert.ok(r2.ready.some(x => x.combo.id === 'establish'), 'PA Boot should be armed in ready');
  }
});

test('dead-ball pre-snap penalties restore Command, hand, and tendencies', () => {
  // Force a dead-ball penalty via deterministic search across seeds on first snap
  let found = false;
  for (let i = 0; i < 400 && !found; i++) {
    const b = testBattle(`deadball-${i}`);
    const cmdBefore = b.hands.home.command;
    const handBefore = JSON.stringify(b.hands.home.wrinkles);
    const tendBefore = JSON.stringify(b.tend.home);
    const play = b.pending.options.plays.find(p => !p.blocked && p.cost <= cmdBefore);
    B.submit(b, { type: 'call', play: play.id, tactics: [] });
    const last = b.log.at(-1);
    if (last?.penalty?.dead) {
      found = true;
      assert.equal(b.tend.home.run, JSON.parse(tendBefore).run, 'tendency must not change on dead-ball penalty');
      assert.equal(b.tend.home.quick, JSON.parse(tendBefore).quick);
      assert.equal(b.tend.home.deep, JSON.parse(tendBefore).deep);
      if (b.hands.home) {
        assert.equal(b.hands.home.command, cmdBefore, 'Command should be restored after dead-ball penalty');
        assert.equal(JSON.stringify(b.hands.home.wrinkles), handBefore, 'wrinkle hand should be restored');
      }
    }
  }
  assert.ok(found, 'expected to encounter a dead-ball penalty within 400 seeded snaps');
});

test('fourth down punt reason distinguishes pinned deep vs out of FG range', () => {
  const b = testBattle('fourth-reason');
  b.snap = null; b.pending = null; b.game.down = 4; b.game.distance = 8;
  b.game.fieldPosition = 25;
  B.advance(b);
  assert.match(b.pending.reason, /^Pinned deep/);

  const b2 = testBattle('fourth-reason-mid');
  b2.snap = null; b2.pending = null; b2.game.down = 4; b2.game.distance = 8;
  b2.game.fieldPosition = 52;
  B.advance(b2);
  assert.match(b2.pending.reason, /^Out of field-goal range/);
});

test('Game Card objectives are deterministic and bonusChoice adds +1 pack card without altering default openPack', () => {
  const b1 = testBattle('obj-seed');
  const b2 = testBattle('obj-seed');
  assert.deepEqual(B.evaluateGameObjectives(b1), B.evaluateGameObjectives(b2));
  assert.equal(B.evaluateGameObjectives(b1).length, 3);

  const pb = P.newPlaybook();
  const std = P.openPack(pb, { won: true, seed: 'pack-v040' });
  assert.equal(std.cards.length, 4);
  const bonus = P.openPack(pb, { won: true, bonusChoice: true, seed: 'pack-v040' });
  assert.equal(bonus.cards.length, 5);
  assert.ok(bonus.bonusReason);
});

test('SATURDAY_GAUNTLET creates 5 seeded stages, supports drafts, and grades Mastery Stars', () => {
  assert.equal(B.SATURDAY_GAUNTLET.playbooks.length, 4);
  assert.equal(B.SATURDAY_GAUNTLET.stages.length, 5);
  const g1 = B.createGauntlet({ stage: 2, playbook: 'option_chaos', seed: '2026-12-07', loans: ['max_protect', 'quick_snap'] });
  const g2 = B.createGauntlet({ stage: 2, playbook: 'option_chaos', seed: '2026-12-07', loans: ['max_protect', 'quick_snap'] });
  assert.equal(B.save(g1), B.save(g2));
  assert.equal(g1.pending.role, 'def');
  assert.equal(B.gauntletStars(2), 0);
  assert.equal(B.gauntletStars(3), 1);
  assert.equal(B.gauntletStars(4), 2);
  assert.equal(B.gauntletStars(5), 3);
});

test('diagramSVG renders chalkboard SVGs for plays, calls, and tactics', () => {
  const offSvg = ui.diagramSVG('pa_boot', D.PLAYS.pa_boot);
  const defSvg = ui.diagramSVG('cover3', D.CALLS.cover3);
  const tacSvg = ui.diagramSVG('seal_block', D.TACTICS.seal_block);
  assert.match(offSvg, /^<svg class="cs-face-diagram"/);
  assert.match(defSvg, /^<svg class="cs-face-diagram"/);
  assert.match(tacSvg, /is-tactic/);
});
