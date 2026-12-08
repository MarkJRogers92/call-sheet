'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../forks/call-sheet/core/data.js');
const Ro = require('../forks/call-sheet/core/roster.js');
const B = require('../forks/call-sheet/core/battle.js');
const P = require('../forks/call-sheet/core/packs.js');
const EV = require('../forks/call-sheet/core/evolution.js');
const Sig = require('../forks/call-sheet/core/signatures.js');
globalThis.CallSheet = { data: D, packs: P, evolution: EV, signatures: Sig };
const ui = (require('../forks/call-sheet/core/playbook-ui.js'), globalThis.CallSheet.playbookUI);
const Engine = require('../game-engine-v2.js');

function testBattle(seed = 'v041-test', opts = {}) {
  const b = B.create({ seed, home: Ro.preset('control'), away: Ro.preset('tempo'), user: 'home', mode: 'snap', ...opts });
  Engine.startGame(b.game);
  b.game.possession = 'home';
  b.game.fieldPosition = 25;
  b.game.down = 1;
  b.game.distance = 10;
  B.advance(b);
  return b;
}

test('visitorMatchesCard matches active plays and evolved roots while respecting 2-hit cap', () => {
  const b = testBattle('vis-match', {
    visitors: [{ id: 'r1', name: 'Marcus Cole', pos: 'WR', stars: 5, role: 'X', side: 'off', playNames: ['PA Boot'], playIds: ['pa_boot'] }]
  });
  assert.equal(B.visitorMatchesCard(b, 'pa_boot').length, 1);
  assert.equal(B.visitorMatchesCard(b, 'pa_shot').length, 1, 'evolved branch should match root play');
  assert.equal(B.visitorMatchesCard(b, 'inside_zone').length, 0);
  b.visitors[0].hits = 2;
  assert.equal(B.visitorMatchesCard(b, 'pa_boot').length, 0, '2-hit cap stops further watching pips');
});

test('visitors do not alter RNG stream or seeded snap outcomes', () => {
  const bPlain = testBattle('vis-rng');
  const bVis = testBattle('vis-rng', {
    visitors: [{ id: 'r1', name: 'Marcus Cole', pos: 'WR', stars: 5, role: 'X', side: 'off', playNames: ['Quick Slant'], playIds: ['quick_slant'] }]
  });
  B.submit(bPlain, { type: 'call', play: 'quick_slant', tactics: [] });
  B.submit(bVis, { type: 'call', play: 'quick_slant', tactics: [] });
  assert.deepEqual(bPlain.rng, bVis.rng, 'visitor showcase must never consume RNG');
  assert.equal(bPlain.log.at(-1).yards, bVis.log.at(-1).yards);
});

test('cardProgramEdges returns labeled PREP, SCHEME, and ERA badges for matching cards', () => {
  const b = testBattle('edge-badges');
  b.teams.home.edges = {
    off: [
      { family: 'deep', duel: 'K', v: 1, src: 'Weekly prep: Explosive Passing' },
      { family: 'quick', duel: 'K', v: 1, src: 'Scheme fit: Rhythm Control' },
      { family: 'deep', duel: 'K', v: 0.5, src: 'Vertical Era' }
    ],
    def: []
  };
  const deepEdges = B.cardProgramEdges(b, b.pending, D.PLAYS.deep_cross);
  assert.deepEqual(deepEdges.map(e => e.short), ['PREP +1', 'ERA +0.5']);
  const quickEdges = B.cardProgramEdges(b, b.pending, D.PLAYS.quick_slant);
  assert.deepEqual(quickEdges.map(e => e.short), ['SCHEME +1']);
});

test('momentumShare stays bounded 8..92 and shifts with score, field position, fire, and combos', () => {
  const b = testBattle('mom-share');
  const base = B.momentumShare(b);
  assert.ok(base >= 8 && base <= 92);
  b.game.score.home = 28;
  b.game.score.away = 7;
  b.combosHit = [{ id: 'establish', side: 'home' }];
  const ahead = B.momentumShare(b);
  assert.ok(ahead > base && ahead <= 92);

  b.game.score.home = 0;
  b.game.score.away = 35;
  b.game.possession = 'away';
  b.game.fieldPosition = 90;
  b.combosHit = [{ id: 'wall_up', side: 'away' }];
  const behind = B.momentumShare(b);
  assert.ok(behind >= 8 && behind < base);
});

test('masteryBarHTML renders progress bar for open evolutions and hides for maxed/unevolvable cards', () => {
  const pb = P.newPlaybook();
  EV.addReps(pb, 'inside_zone', 4);
  const html = ui.masteryBarHTML(pb, 'inside_zone');
  assert.match(html, /cs-mastery-bar/);
  assert.match(html, /4\/\d+ reps/);
  assert.equal(ui.masteryBarHTML(pb, 'qb_sneak'), '', 'non-evolving card has no mastery bar');
});
