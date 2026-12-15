// Usage: node tools/summarize-matrix.js BASELINE_DIR CANDIDATE_DIR
'use strict';
const fs = require('node:fs');
const path = require('node:path');

function readMatrix(dir) {
  const runs = new Map();
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort()) {
    const location = path.join(dir, file);
    const fail = message => { throw new Error(`${location}: ${message}`); };
    const records = fs.readFileSync(location, 'utf8').split(/\r?\n/).flatMap((line, i) => {
      if (!line.trim()) return [];
      try { return [JSON.parse(line)]; }
      catch { fail(`invalid JSON at line ${i + 1}`); }
    });
    const summary = records.pop();
    if (summary?.type !== 'summary') fail('missing final summary');
    const { seed, seasons } = summary;
    if (!Number.isSafeInteger(seed)) fail('invalid summary seed');
    if (runs.has(seed)) fail(`duplicate seed ${seed}`);
    if (!records.length || records.length !== seasons) fail(`summary says ${seasons} seasons, found ${records.length}`);
    const first = records[0];
    for (const [i, row] of records.entries()) {
      if (row?.type !== 'season') fail(`expected season at record ${i + 1}`);
      if (row.seed !== seed) fail(`season seed ${row.seed} differs from summary seed ${seed}`);
      if (!Number.isSafeInteger(row.year) || row.year !== first.year + i) fail(`expected consecutive year ${first.year + i}, got ${row.year}`);
      if (typeof row.team !== 'string' || !row.team.trim()) fail(`missing team in ${row.year}`);
      if (typeof row.fullRuntime !== 'boolean' || row.fullRuntime !== first.fullRuntime) fail(`missing or inconsistent fullRuntime in ${row.year}`);
      if (row.weeks !== 12) fail(`expected 12 weeks in ${row.year}, got ${row.weeks}`);
      if (!Number.isSafeInteger(row.games) || row.games < 1) fail(`invalid game count in ${row.year}`);
      if (typeof row.champion !== 'string' || !row.champion.trim()) fail(`missing champion in ${row.year}`);
      if (row.weeklySamplesMs != null && (!Array.isArray(row.weeklySamplesMs) || row.weeklySamplesMs.length !== row.weeks)) {
        fail(`weekly sample count differs from weeks in ${row.year}`);
      }
    }
    runs.set(seed, { summary, rows: records });
  }
  if (!runs.size) throw new Error(`${dir}: no *.jsonl runs`);
  return runs;
}

// Match dynasty-matrix.js's floor((n - 1) * q) order statistic without expanding bins.
function describe(counts) {
  const bins = [...counts].sort(([a], [b]) => a - b);
  const n = bins.reduce((sum, [, count]) => sum + count, 0);
  function percentile(q) {
    let rank = Math.floor((n - 1) * q);
    for (const [value, count] of bins) {
      rank -= count;
      if (rank < 0) return value;
    }
    return null;
  }
  return {
    n, mean: n ? bins.reduce((sum, [x, count]) => sum + x * count, 0) / n : null,
    min: percentile(0), p50: percentile(.5), p90: percentile(.9), p99: percentile(.99), max: percentile(1)
  };
}

function samples(values) {
  const counts = new Map();
  for (const x of values) if (Number.isFinite(x)) counts.set(x, (counts.get(x) || 0) + 1);
  return describe(counts);
}

function pooled(rows, key, statsKey = key) {
  const counts = new Map();
  let seasonsObserved = 0;
  for (const row of rows) {
    const bins = row.hist?.[key];
    if (bins == null) continue;
    if (typeof bins !== 'object' || Array.isArray(bins)) throw Error(`Invalid ${key} histogram in seed ${row.seed}, year ${row.year}`);
    let observations = 0;
    for (const [bin, count] of Object.entries(bins)) {
      const x = Number(bin);
      if (!bin.trim() || !Number.isFinite(x) || !Number.isSafeInteger(count) || count <= 0) {
        throw Error(`Invalid ${key} bin in seed ${row.seed}, year ${row.year}`);
      }
      counts.set(x, (counts.get(x) || 0) + count);
      observations += count;
    }
    if (observations) seasonsObserved++;
    if (row[statsKey]?.n != null && row[statsKey].n !== observations) {
      throw Error(`${key} histogram count mismatch in seed ${row.seed}, year ${row.year}`);
    }
  }
  return { ...describe(counts), seasonsObserved };
}

function total(values) {
  return values.every(Number.isFinite) ? values.reduce((a, b) => a + b, 0) : null;
}

// Compare the same school IDs from opening day through the 15th offseason.
// Sorting ties by ID makes a change in the array order immaterial.
function mobilityAt15(rows) {
  if (rows.length < 15 || !rows[0].mobility) return null;
  const opening = new Map(rows[0].mobility.map(([id, , before]) => [id, before]));
  for (const row of rows.slice(0, 15)) {
    if (!Array.isArray(row.mobility) || row.mobility.length !== opening.size ||
        new Set(row.mobility.map(([id]) => id)).size !== opening.size ||
        row.mobility.some(([id, after, before]) => !Number.isSafeInteger(id) ||
          !opening.has(id) || !Number.isFinite(before) || !Number.isFinite(after))) {
      throw Error(`Incomplete mobility data for seed ${row.seed}, year ${row.year}`);
    }
  }
  const ending = new Map(rows[14].mobility.map(([id, after]) => [id, after]));
  const top = board => [...board].sort(([a, x], [b, y]) => y - x || a - b).slice(0, 20).map(([id]) => id);
  const initialTop = new Set(top(opening));
  const changes = [...ending].map(([id, value]) => value - opening.get(id));
  return { schools: opening.size, top20Entrants: top(ending).filter(id => !initialTop.has(id)).length,
    change: samples(changes), absoluteChange: samples(changes.map(Math.abs)) };
}

function summarizeSeed({ summary, rows }) {
  const first = rows[0], last = rows.at(-1);
  const titles = new Map();
  for (const { champion } of rows) titles.set(champion, (titles.get(champion) || 0) + 1);
  const titleHHI = [...titles.values()].reduce((sum, count) => sum + (count / rows.length) ** 2, 0);
  if (summary.titleDistribution && (Object.keys(summary.titleDistribution).length !== titles.size ||
      [...titles].some(([name, count]) => summary.titleDistribution[name] !== count))) {
    throw Error(`Summary title distribution mismatch for seed ${summary.seed}`);
  }
  if (summary.titleHHI != null && (!Number.isFinite(summary.titleHHI) || Math.abs(summary.titleHHI - titleHHI) > 1e-10)) {
    throw Error(`Summary title HHI mismatch for seed ${summary.seed}`);
  }
  const starting = new Map((first.mobility || []).map(([id, , before]) => [id, before]));
  const change = [];
  for (const [id, after] of last.mobility || []) {
    if (Number.isFinite(after) && Number.isFinite(starting.get(id))) change.push(after - starting.get(id));
  }
  const growth = Number.isFinite(first.saveBytes) && Number.isFinite(last.saveBytes)
    ? last.saveBytes - first.saveBytes : null;
  return {
    seed: summary.seed, titleDistribution: Object.fromEntries(titles), uniqueChampions: titles.size,
    titleHHI, mobilityAt15: mobilityAt15(rows),
    prestigeChange: samples(change), absolutePrestigeChange: samples(change.map(Math.abs)),
    saveBytes: { first: first.saveBytes ?? null, last: last.saveBytes ?? null, growth }
  };
}

function summarize(runs) {
  const rows = runs.flatMap(run => run.rows);
  const games = total(rows.map(row => row.games));
  const upsets = total(rows.map(row => row.upsets?.count));
  const changes = total(rows.map(row => row.headCoachesChanged));
  const teamSeasons = total(rows.map(row => row.mobility?.length));
  const seasonal = key => samples(rows.map(row => row[key]));
  const positions = Object.create(null);
  let highestGame = null;
  for (const row of rows) {
    for (const [pos, stats] of Object.entries(row.positions || {})) {
      const sums = positions[pos] ??= { players: 0, passingYards: 0, rushingYards: 0, receivingYards: 0 };
      for (const key of Object.keys(sums)) sums[key] = total([sums[key], stats[key]]);
    }
    for (const [id, home, away, homeScore, awayScore] of row.largest || []) {
      if (!Number.isFinite(homeScore) || !Number.isFinite(awayScore)) continue;
      const score = Math.max(homeScore, awayScore);
      if (!highestGame || score > highestGame.score) {
        highestGame = { seed: row.seed, year: row.year, id, home, away, homeScore, awayScore, score };
      }
    }
  }
  const perSeed = runs.map(summarizeSeed);
  return {
    seasons: rows.length, games,
    scores: pooled(rows, 'scores'), margins: pooled(rows, 'margins'), plays: pooled(rows, 'plays', 'playsPerTeam'),
    turnovers: pooled(rows, 'turnovers', 'turnoversPerTeamGame'), growth: pooled(rows, 'growth', 'rosterProgression'),
    gamesWith100PointTeam: total(rows.map(row => row.gamesWith100PointTeam)),
    gamesWith100PointMargin: total(rows.map(row => row.gamesWith100PointMargin)),
    highestGame: rows.every(row => row.largest?.length) ? highestGame : null,
    upsets: { count: upsets, perGame: upsets == null ? null : upsets / games },
    headCoaches: { changes, teamSeasons, perTeamSeason: teamSeasons && changes != null ? changes / teamSeasons : null,
      changesPerSeason: seasonal('headCoachesChanged') },
    transfersPerSeason: seasonal('transfers'),
    recruiting: { commitments: seasonal('recruitingCommitments'), blueCount: seasonal('blueCount'),
      topFiveBlueShare: seasonal('topFiveBlueShare'), topProgramCommitShare: seasonal('topProgramCommitShare') },
    positions, positionSeasonsObserved: rows.filter(row => Object.keys(row.positions || {}).length).length,
    weeklyAdvanceMs: samples(rows.flatMap(row => row.weeklySamplesMs || [])),
    loadMs: samples(runs.map(run => run.summary.loadMs)),
    saveBytes: seasonal('saveBytes'), saveGrowthBytes: samples(perSeed.map(run => run.saveBytes.growth)),
    mobilityAt15: {
      top20Entrants: samples(perSeed.map(run => run.mobilityAt15?.top20Entrants)),
      meanAbsoluteChange: samples(perSeed.map(run => run.mobilityAt15?.absoluteChange.mean))
    },
    uniqueChampions: samples(perSeed.map(run => run.uniqueChampions)),
    titleHHI: samples(perSeed.map(run => run.titleHHI)), perSeed
  };
}

function compare(baselineDir, candidateDir) {
  const baseline = readMatrix(baselineDir), candidate = readMatrix(candidateDir);
  const seeds = [...new Set([...baseline.keys(), ...candidate.keys()])].sort((a, b) => a - b);
  const reference = baseline.values().next().value.rows;
  const coverage = seeds.map(seed => {
    if (!baseline.has(seed) || !candidate.has(seed)) throw Error(`Missing ${baseline.has(seed) ? 'candidate' : 'baseline'} for seed ${seed}`);
    const a = baseline.get(seed).rows, b = candidate.get(seed).rows;
    if (a[0].team !== b[0].team) throw Error(`Starting team mismatch for seed ${seed}: ${a[0].team} vs ${b[0].team}`);
    for (const rows of [a, b]) {
      if (rows.length !== reference.length || rows[0].year !== reference[0].year) {
        throw Error(`Year coverage mismatch for seed ${seed}: expected ${reference[0].year}-${reference.at(-1).year}, got ${rows[0].year}-${rows.at(-1).year}`);
      }
      if (rows[0].fullRuntime !== reference[0].fullRuntime) throw Error(`fullRuntime mismatch for seed ${seed}`);
    }
    return { seed, startingTeam: a[0].team, firstYear: a[0].year, lastYear: a.at(-1).year,
      seasons: a.length, weeksPerSeason: a[0].weeks, fullRuntime: a[0].fullRuntime };
  });
  return {
    coverage, baseline: summarize(seeds.map(seed => baseline.get(seed))),
    candidate: summarize(seeds.map(seed => candidate.get(seed))),
    notes: {
      distributions: 'Pooled observations, zero-based rank floor((n-1)*q). Missing observations are omitted from n. Incomplete game and coaching totals are null.',
      games: 'Highest game by one team score. Upsets count wins by lower preseason prestige divided by all games.',
      growth: 'Rating changes for returning same-team players. Transfers use stable player IDs.',
      positions: 'Archived player-game entries by listed position. Fourth-down attempts are unavailable in the legacy archive.',
      prestige: 'First preseason to final postseason by stable team ID. Save growth compares first and last season-end JSON snapshots.',
      mobilityAt15: 'Opening prestige to the end of season 15. Top 20 ties break by ascending school ID. Summaries pool one value per seed.',
      timing: 'Weekly samples across seasons. Engine load measured once per seed.'
    }
  };
}

module.exports = { compare };
if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: node tools/summarize-matrix.js BASELINE_DIR CANDIDATE_DIR');
    console.log(JSON.stringify(compare(...process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
