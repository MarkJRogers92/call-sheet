'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { compare } = require('../tools/summarize-matrix');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'matrix-summary-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = ['baseline', 'candidate'].map(name => path.join(root, name));
  dirs.forEach(dir => fs.mkdirSync(dir));
  const write = (side, records, name = 'run') => fs.writeFileSync(path.join(dirs[side], name + '.jsonl'),
    records.map(row => JSON.stringify(row)).join('\n') + '\n');
  const cli = () => spawnSync(process.execPath, [require.resolve('../tools/summarize-matrix'), ...dirs], { encoding: 'utf8' });
  return { dirs, write, cli };
}

function run(seed = 8) {
  const season = {
    type: 'season', seed, team: 'A', year: 2026, weeks: 12, fullRuntime: false, champion: 'B',
    games: 1, gamesWith100PointTeam: 1, gamesWith100PointMargin: 1, largest: [['g1', 'A', 'B', 0, 100]],
    hist: { scores: { 0: 1, 100: 1 }, margins: { 100: 1 }, plays: { 60: 2 }, turnovers: { 2: 2 }, growth: { '-2': 1 } },
    mobility: [[1, 60, 50], [2, 80, 90]], transfers: 4, upsets: { count: 1 }, headCoachesChanged: 1,
    positions: { QB: { players: 2, passingYards: 300, rushingYards: -1, receivingYards: 0 } },
    recruitingCommitments: 30, topProgramCommitShare: .6, blueCount: 10, topFiveBlueShare: 1,
    saveBytes: 1000, loadMs: 999, weeklySamplesMs: Array(12).fill(1)
  };
  return [
    season,
    { ...season, year: 2027, games: 3, gamesWith100PointTeam: 0, gamesWith100PointMargin: 0,
      largest: [['g2', 'B', 'A', 20, 10]], hist: { scores: { 10: 3, 20: 3 }, margins: { 10: 3 },
        plays: { 70: 6 }, turnovers: { 0: 6 }, growth: { 2: 3 } },
      mobility: [[2, 85, 80], [1, 70, 60]], transfers: 10, upsets: { count: 0 }, headCoachesChanged: 0,
      saveBytes: 1600, weeklySamplesMs: Array(12).fill(5) },
    { type: 'summary', seed, team: 'A', seasons: 2, loadMs: seed }
  ];
}

test('CLI pairs by seed, allows career changes and pools individual observations', t => {
  const { write, cli } = fixture(t);
  const changed = run();
  changed[1].team = changed[2].team = 'New job';
  changed[1].champion = 'C';
  write(0, run()); write(1, changed, 'different-name');
  const result = cli();
  assert.equal(result.status, 0, result.stderr);
  const { coverage, baseline: a, candidate: b } = JSON.parse(result.stdout);
  assert.equal(coverage[0].startingTeam, 'A');
  assert.deepEqual(a.scores, { n: 8, mean: 23.75, min: 0, p50: 10, p90: 20, p99: 20, max: 100, seasonsObserved: 2 });
  assert.deepEqual([a.margins.mean, a.plays.mean, a.turnovers.mean, a.growth.mean], [32.5, 67.5, .5, 1]);
  assert.deepEqual([a.gamesWith100PointTeam, a.gamesWith100PointMargin, a.highestGame.id], [1, 1, 'g1']);
  assert.equal(a.upsets.perGame, .25);
  assert.equal(a.headCoaches.perTeamSeason, .25);
  assert.equal(a.transfersPerSeason.mean, 7);
  assert.equal(a.recruiting.topProgramCommitShare.mean, .6);
  assert.equal(a.positions.QB.passingYards, 600);
  assert.equal(a.positions.QB.rushingYards, -2);
  assert.equal(a.perSeed[0].prestigeChange.min, -5);
  assert.equal(a.perSeed[0].prestigeChange.max, 20);
  assert.equal(a.perSeed[0].absolutePrestigeChange.mean, 12.5);
  assert.equal(a.saveGrowthBytes.mean, 600);
  assert.deepEqual([a.weeklyAdvanceMs.n, a.weeklyAdvanceMs.p50, a.weeklyAdvanceMs.p99], [24, 1, 5]);
  assert.deepEqual([a.loadMs.n, a.loadMs.mean], [1, 8]);
  assert.equal(a.perSeed[0].titleHHI, 1);
  assert.deepEqual(b.perSeed[0].titleDistribution, { B: 1, C: 1 });
  assert.equal(b.perSeed[0].uniqueChampions, 2);
  assert.equal(b.perSeed[0].titleHHI, .5);
});

test('separates seed histories and discloses unavailable samples and totals', t => {
  const { dirs, write } = fixture(t);
  for (const side of [0, 1]) {
    for (const seed of [10, 2]) {
      const records = run(seed);
      for (const row of records.slice(0, 2)) delete row.hist.plays;
      delete records[0].upsets;
      delete records[0].transfers;
      write(side, records, String(seed));
    }
  }
  const { baseline } = compare(...dirs);
  assert.deepEqual(baseline.perSeed.map(row => row.seed), [2, 10]);
  assert.equal(baseline.plays.n, 0);
  assert.equal(baseline.plays.mean, null);
  assert.equal(baseline.upsets.perGame, null);
  assert.equal(baseline.transfersPerSeason.n, 2);
  assert.equal(baseline.loadMs.mean, 6);
});

test('rejects missing, duplicate or incompatible seasons even when each side has the same filename', t => {
  const { dirs, write } = fixture(t);
  write(0, run());
  const failures = [
    [r => r.pop(), /missing final summary/],
    [r => r.splice(1, 1), /summary says 2 seasons/],
    [r => { r[1].year = 2026; }, /consecutive year/],
    [r => { r[1].year = 2028; }, /consecutive year/],
    [r => { r[1].seed++; }, /season seed/],
    [r => { r[0].team = 'Other'; }, /Starting team mismatch/],
    [r => { r[0].weeks = 11; }, /12 weeks/],
    [r => { r[1].fullRuntime = true; }, /inconsistent fullRuntime/],
    [r => { r[0].fullRuntime = r[1].fullRuntime = true; }, /fullRuntime mismatch/],
    [r => { r.splice(1, 1); r[1].seasons = 1; }, /Year coverage mismatch/],
    [r => { r[0].hist.growth[5] = -1; }, /Invalid growth bin/],
    [r => { r[0].playsPerTeam = { n: 0 }; }, /plays histogram count mismatch/],
    [r => { r[0].weeklySamplesMs.pop(); }, /weekly sample count/],
    [r => { r[2].titleDistribution = { A: 2 }; }, /title distribution mismatch/],
    [r => { r[2].titleHHI = .5; }, /title HHI mismatch/]
  ];
  for (const [mutate, message] of failures) {
    const records = run();
    mutate(records);
    write(1, records);
    assert.throws(() => compare(...dirs), message);
  }
});

test('CLI refuses unpaired or duplicate seeds without writing a partial report', t => {
  const { dirs, write, cli } = fixture(t);
  write(0, run()); write(1, run()); write(0, run(19), 'extra');
  const result = cli();
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Missing candidate for seed 19/);
  write(1, run(), 'duplicate');
  assert.throws(() => compare(...dirs), /duplicate seed 8/);
});

test('15-year mobility matches school IDs, keeps tie order stable and stops at season 15', t => {
  const { dirs, write } = fixture(t);
  const [season, , summary] = run();
  const records = Array.from({length: 16}, (_, n) => ({
    ...season, year: season.year + n,
    mobility: Array.from({length: 21}, (_, i) => [i + 1, n === 14 && i === 20 ? 75 : 65, 65]).reverse()
  }));
  records.push({...summary, seasons: 16});
  write(0, records); write(1, records);
  const { candidate } = compare(...dirs);
  assert.equal(candidate.mobilityAt15.top20Entrants.mean, 1);
  assert.equal(candidate.mobilityAt15.meanAbsoluteChange.mean, 10 / 21);
  assert.equal(candidate.perSeed[0].absolutePrestigeChange.mean, 0);
  records[7].mobility[3][0] = records[7].mobility[4][0];
  write(1, records);
  assert.throws(() => compare(...dirs), /Incomplete mobility/);
});
