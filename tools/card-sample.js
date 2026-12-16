#!/usr/bin/env node
'use strict';

// Reproducible Call Sheet V1 balance sample.
//
// Default run:
//   node tools/card-sample.js
//
// Short validation run:
//   WEEKS=1 GAMES=2 node tools/card-sample.js
//
// Optional controls:
//   SEED=46046       deterministic base seed
//   WEEKS=1          delegated, full-runtime regular-season weeks (1-12)
//   GAMES=2          seeds per strategy fixture; each seed is played both ways
//   TEAM='...'       controlled program
//
// The report is JSON on stdout. Progress and fatal errors go to stderr. The
// script uses only repository APIs and does not write saves or report files.

const { loadEngine } = require('./harness.js');
const B = require('../forks/call-sheet/core/battle.js');
const P = require('../forks/call-sheet/core/packs.js');
const Ro = require('../forks/call-sheet/core/roster.js');
const D = require('../forks/call-sheet/core/data.js');
const R = require('../forks/call-sheet/core/resolver.js');
const Adapter = require('../game-engine-v2-adapter.js');

const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
const intEnv = (name, fallback, min, max) => {
  const raw = process.env[name];
  if (raw == null || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}.`);
  }
  return value;
};
const SEED = intEnv('SEED', 46046, 0, 0xffffffff);
const WEEKS = intEnv('WEEKS', 1, 1, 12);
const GAMES = intEnv('GAMES', 2, 1, 120);
const SAME_ROSTER = process.env.SAME_ROSTER === '1';
const USER_TEAM = process.env.TEAM || 'Chicago Metropolitan';
const round = (value, places = 3) => {
  const scale = 10 ** places;
  return Number.isFinite(Number(value)) ? Math.round(Number(value) * scale) / scale : null;
};
const divide = (numerator, denominator) =>
  Number(denominator) ? Number(numerator) / Number(denominator) : null;
const rate = (numerator, denominator) => round(divide(numerator, denominator));
const average = (values, key = null) => {
  const rows = values.filter(value => Number.isFinite(Number(key == null ? value : value?.[key])));
  return rows.length
    ? round(rows.reduce((total, value) => total + Number(key == null ? value : value[key]), 0) / rows.length)
    : null;
};
const sum = (values, key) =>
  values.reduce((total, value) => total + Number(value?.[key] || 0), 0);
const failIf = (condition, message) => {
  if (condition) throw new Error(message);
};

// Each strategy is a legal core playbook plus the roster preset and dynasty
// scheme it represents. The round-robin fixtures deliberately use contrasting
// styles; GAMES controls the number of identical seeds for each fixture.
const STRATEGIES = [
  {
    id: 'ground-pressure',
    label: 'Power',
    roster_preset: 'ground',
    scheme: 'Ground Pressure',
    base: ['inside_zone', 'outside_zone', 'quick_slant', 'power'],
    wrinkles: ['pa_boot', 'pa_boot', 'deep_cross', 'deep_cross', 'vertical_shot', 'read_option', 'read_option', 'screen']
  },
  {
    id: 'tempo-spread',
    label: 'Tempo',
    roster_preset: 'tempo',
    scheme: 'Tempo Spread',
    base: ['inside_zone', 'quick_slant', 'quick_out', 'stick'],
    wrinkles: ['screen', 'screen', 'rpo_bubble', 'rpo_bubble', 'deep_cross', 'out_and_up', 'qb_draw', 'qb_draw']
  },
  {
    id: 'vertical-strike',
    label: 'Air Raid',
    roster_preset: 'aerial',
    scheme: 'Vertical Strike',
    base: ['inside_zone', 'quick_slant', 'stick', 'vertical_shot'],
    wrinkles: ['deep_cross', 'deep_cross', 'four_verts', 'vertical_shot', 'screen', 'pa_boot', 'out_and_up', 'rpo_bubble']
  },
  {
    id: 'multiple-control',
    label: 'Control',
    roster_preset: 'control',
    scheme: 'Multiple',
    base: null,
    wrinkles: null
  }
];
const STRATEGY_BY_ID = new Map(STRATEGIES.map(strategy => [strategy.id, strategy]));
const PAIR_FIXTURES = STRATEGIES.flatMap((a,index) =>
  STRATEGIES.slice(index + 1).map(b => [a.id,b.id]));

function makePlaybook(strategy) {
  const playbook = P.newPlaybook();
  if (strategy.base) playbook.off.base = [...strategy.base];
  if (strategy.wrinkles) playbook.off.wrinkles = [...strategy.wrinkles];
  P.repairMinimum(playbook);
  return playbook;
}

function cardFor(side, id) {
  return side === 'off' ? D.PLAYS[id] : side === 'def' ? D.CALLS[id] : D.TACTICS[id];
}

function validateStrategies() {
  const checks = [];
  for (const strategy of STRATEGIES) {
    const playbook = makePlaybook(strategy);
    const team = teamFor(strategy);
    const decks = P.decksOf(playbook);
    const errors = [];
    for (const side of ['off', 'def']) {
      const deck = decks[side];
      if (new Set(deck.base).size !== 4) errors.push(`${side} base must contain four unique calls`);
      if (!deck.base.some(P.freeBaseCall)) errors.push(`${side} base has no free unrestricted call`);
      for (const pile of ['base', 'wrinkles', 'tactics']) {
        for (const id of deck[pile] || []) {
          const card = cardFor(pile === 'tactics' ? 'tactic' : side, id);
          if (!card || card.side !== side) errors.push(`${side}.${pile} contains illegal card ${id}`);
          if (pile === 'base' && (card?.trick || card?.signature)) errors.push(`${side}.base cannot contain ${id}`);
        }
      }
      if (deck.wrinkles.length < 6) errors.push(`${side} has fewer than six active wrinkles`);
      if (deck.tactics.length < 6) errors.push(`${side} has fewer than six active tactics`);
      if (deck.wrinkles.length > playbook.capacity.wrinkles) errors.push(`${side} wrinkles exceed capacity`);
      if (deck.tactics.length > playbook.capacity.tactics) errors.push(`${side} tactics exceed capacity`);
    }
    for (const id of decks.off.base) {
      const blocked = R.playBlocked(D.PLAYS[id], team.lineup.off);
      if (blocked) errors.push(`base play ${id} is blocked for ${strategy.roster_preset}: ${blocked}`);
    }
    failIf(errors.length, `${strategy.id} is not a legal playbook: ${errors.join('; ')}`);
    checks.push({
      strategy: strategy.id,
      scheme: strategy.scheme,
      roster_preset: SAME_ROSTER ? 'control' : strategy.roster_preset,
      legal: true,
      offense_base: decks.off.base,
      offense_wrinkles: decks.off.wrinkles.length,
      offense_tactics: decks.off.tactics.length,
      defense_base: decks.def.base,
      defense_wrinkles: decks.def.wrinkles.length,
      defense_tactics: decks.def.tactics.length
    });
  }
  return checks;
}

function teamFor(strategy, sameRoster = SAME_ROSTER) {
  const preset = sameRoster ? 'control' : strategy.roster_preset;
  const team = Ro.preset(preset);
  team.decks = P.decksOf(makePlaybook(strategy));
  return team;
}

function possessionFallback(b, side) {
  const drives = new Set();
  for (const event of b.log || []) {
    if (!event?.drive) continue;
    const owner = event.type === 'snap' ? event.offSide : event.side;
    if (owner === side) drives.add(event.drive);
  }
  return drives.size;
}

function battleMetrics(b, side, usage = null) {
  const box = b.box?.[side] || {};
  const other = side === 'home' ? 'away' : 'home';
  let summary = null;
  try { summary = Adapter.eventSummary(b.game); } catch (err) {}
  const events = b.game?.events || [];
  const possessions = Number(summary?.[side]?.possessions);
  const snaps = (b.log || []).filter(event => event.type === 'snap' && event.offSide === side
    && !event.penalty && !D.PLAYS[event.play]?.quickKick);
  failIf(snaps.length !== box.plays, 'Logged scrimmage plays disagree with the box for ' + side);
  const playFamilies = {};
  for (const event of snaps) {
    const family = D.PLAYS[event.play]?.family || 'other';
    const row = playFamilies[family] ||= { plays: 0, yards: 0 };
    row.plays++;
    row.yards += Number(event.yards) || 0;
    if (usage) {
      const shell = D.CALLS[event.call]?.shell;
      const shellId = Number.isInteger(shell) ? String(shell) : 'other';
      const coverage = (usage[event.play] ??= {});
      const sample = (coverage[shellId] ??= {plays:0, yards:0, interceptions:0, sacks:0, gainsOf20:0, checkdowns:0});
      sample.plays++;
      sample.yards += Number(event.yards) || 0;
      if (event.turnover === 'interception' || event.turnover === 'int') sample.interceptions++;
      if (event.kind === 'sack') sample.sacks++;
      if (event.yards >= 20) sample.gainsOf20++;
      if (event.checkdown) sample.checkdowns++;
    }
  }
  const turnovers = Number(box.ints || 0) + Number(box.fumbles || 0);
  return {
    score: Number(b.game.score?.[side]) || 0,
    possessions: Number.isFinite(possessions) ? possessions : null,
    possessions_source: Number.isFinite(possessions)
      ? 'core_event_summary'
      : 'drive_key_proxy',
    ...(Number.isFinite(possessions)
      ? {}
      : { possessions_proxy: possessionFallback(b, side) }),
    snap_count: Number(box.plays) || 0,
    fourth_down_attempts: Number(box.fourthAtt) || 0,
    fourth_down_conversions: Number(box.fourthConv) || 0,
    fourth_down_conversion_rate: rate(box.fourthConv, box.fourthAtt),
    turnovers,
    turnovers_detail: {
      interceptions: Number(box.ints) || 0,
      lost_fumbles: Number(box.fumbles) || 0
    },
    takeaways: Number(b.box?.[other]?.ints || 0) + Number(b.box?.[other]?.fumbles || 0),
    passing_yards: Number(box.passYds) || 0,
    rushing_yards: Number(box.rushYds) || 0,
    explosive_plays: Number(box.explosives) || 0,
    touchdowns: events.filter(event => event.type === 'touchdown' && event.team === side).length,
    field_goals_made: events.filter(event =>
      event.type === 'field_goal' && event.team === side && event.made === true
    ).length,
    play_families: Object.fromEntries(Object.entries(playFamilies).map(([family, row]) => [
      family,
      { plays: row.plays, yards: row.yards, yards_per_play: round(divide(row.yards, row.plays)) }
    ]))
  };
}

function runBattle(homeStrategy, awayStrategy, seed, usage) {
  const b = B.simulate({
    home: teamFor(homeStrategy),
    away: teamFor(awayStrategy),
    seed
  });
  for (const [side,strategy] of [['home',homeStrategy],['away',awayStrategy]]) {
    const intended = P.decksOf(makePlaybook(strategy));
    for(const pile of ['base','wrinkles']) {
      failIf(JSON.stringify(b.decks[side].off[pile]) !== JSON.stringify(intended.off[pile]),
        'Battle used a different '+pile+' deck for '+strategy.id);
    }
  }
  failIf(b.game?.status !== 'final', `Battle ${seed} did not finish.`);
  failIf(b.final?.engineError, `Battle ${seed} failed engine validation: ${b.final.engineError}`);
  failIf(b.game.score.home === b.game.score.away, `Battle ${seed} ended tied; balance report requires a winner.`);
  const home = battleMetrics(b, 'home', usage[homeStrategy.id]);
  const away = battleMetrics(b, 'away', usage[awayStrategy.id]);
  return {
    seed,
    score: { home: home.score, away: away.score },
    winner: home.score > away.score ? 'home' : 'away',
    overtime: Number(b.game.period) > 4,
    home_strategy_id: homeStrategy.id,
    away_strategy_id: awayStrategy.id,
    home: {
      strategy_id: homeStrategy.id,
      scheme: homeStrategy.scheme,
      roster_preset: SAME_ROSTER ? 'control' : homeStrategy.roster_preset,
      team: b.teams.home.name,
      metrics: home
    },
    away: {
      strategy_id: awayStrategy.id,
      scheme: awayStrategy.scheme,
      roster_preset: SAME_ROSTER ? 'control' : awayStrategy.roster_preset,
      team: b.teams.away.name,
      metrics: away
    }
  };
}

function aggregateStrategy(games, strategyId) {
  const samples = [];
  for (const game of games) {
    for (const side of ['home', 'away']) {
      if (game[side].strategy_id !== strategyId) continue;
      const other = side === 'home' ? 'away' : 'home';
      samples.push({
        score: game[side].metrics.score,
        allowed: game[other].metrics.score,
        won: game[side].metrics.score > game[other].metrics.score,
        ...game[side].metrics
      });
    }
  }
  const count = samples.length;
  const wins = samples.filter(row => row.won).length;
  const pointsFor = sum(samples, 'score');
  const pointsAgainst = sum(samples, 'allowed');
  const turnovers = sum(samples, 'turnovers');
  const takeaways = sum(samples, 'takeaways');
  const fourthAttempts = sum(samples, 'fourth_down_attempts');
  const fourthConversions = sum(samples, 'fourth_down_conversions');
  const snaps = sum(samples, 'snap_count');
  const yards = sum(samples, 'passing_yards') + sum(samples, 'rushing_yards');
  return {
    games: count,
    wins,
    losses: count - wins,
    win_rate: rate(wins, count),
    points_for: pointsFor,
    points_against: pointsAgainst,
    point_differential: pointsFor - pointsAgainst,
    points_per_game: round(divide(pointsFor, count)),
    points_allowed_per_game: round(divide(pointsAgainst, count)),
    possessions_per_game: average(samples, 'possessions'),
    snaps_per_game: average(samples, 'snap_count'),
    yards_per_snap: round(divide(yards, snaps)),
    yards_per_game: round(divide(yards, count)),
    turnovers: turnovers,
    turnovers_per_game: round(divide(turnovers, count)),
    takeaways: takeaways,
    turnover_margin: takeaways - turnovers,
    turnover_margin_per_game: round(divide(takeaways - turnovers, count)),
    fourth_down_attempts: fourthAttempts,
    fourth_down_conversions: fourthConversions,
    fourth_down_conversion_rate: rate(fourthConversions, fourthAttempts),
    fourth_down_attempts_per_game: round(divide(fourthAttempts, count)),
    explosive_plays: sum(samples, 'explosive_plays'),
    explosive_plays_per_game: round(divide(sum(samples, 'explosive_plays'), count)),
    passing_yards_per_game: round(divide(sum(samples, 'passing_yards'), count)),
    rushing_yards_per_game: round(divide(sum(samples, 'rushing_yards'), count)),
    touchdowns_per_game: round(divide(sum(samples, 'touchdowns'), count)),
    field_goals_made_per_game: round(divide(sum(samples, 'field_goals_made'), count))
  };
}

// Describe observed differences. This pairing alone cannot attribute a causal effect.
function mechanismFor(first, second, a, b) {
  const observed = ['yards_per_snap','turnover_margin_per_game','fourth_down_conversion_rate',
    'explosive_plays_per_game','passing_yards_per_game','rushing_yards_per_game'];
  return {
    higher_total_points: a.points_for === b.points_for ? 'tie' : a.points_for > b.points_for ? first.id : second.id,
    first_minus_second: Object.fromEntries(observed.map(key=>[key,
      a[key]==null||b[key]==null?null:round(a[key]-b[key])]))
  };
}

function runBattleBalance() {
  const fixtures = [];
  const usage = Object.fromEntries(STRATEGIES.map(s => [s.id, {}]));
  for (const [firstId, secondId] of PAIR_FIXTURES) {
    const first = STRATEGY_BY_ID.get(firstId);
    const second = STRATEGY_BY_ID.get(secondId);
    const games = [];
    for (let sample = 0; sample < GAMES; sample++) {
      const seed = `${SEED}:pair:${firstId}:${secondId}:${sample}`;
      const orientations = [
        { home: first, away: second, label: `${firstId}-home` },
        { home: second, away: first, label: `${secondId}-home` }
      ];
      // The same seed is used in both orientations. Alternating which
      // orientation executes first prevents a fixed execution-order pattern.
      if ((sample + fixtures.length) % 2 === 1) orientations.reverse();
      orientations.forEach((orientation, order) => {
        const game = runBattle(orientation.home, orientation.away, seed, usage);
        games.push({ ...game, execution_order: order + 1, orientation: orientation.label });
      });
    }
    const firstAggregate = aggregateStrategy(games, first.id);
    const secondAggregate = aggregateStrategy(games, second.id);
    const seedGroups = new Map();
    for (const game of games) {
      const rows = seedGroups.get(game.seed) || [];
      rows.push(game);
      seedGroups.set(game.seed, rows);
    }
    const homeWins = games.filter(game => {
      const winner = game[game.winner];
      return winner.strategy_id === game.home_strategy_id;
    }).length;
    const homeMargins = games.map(game => game.score.home - game.score.away);
    const orientationChecks = [...seedGroups].map(([seed, rows]) => ({
      seed,
      games: rows.length,
      first_played_home: rows.find(row => row.execution_order === 1)?.home_strategy_id || null,
      home_assignments: rows.map(row => row.home_strategy_id).sort()
    }));
    failIf(
      orientationChecks.some(row =>
        row.games !== 2 ||
        row.home_assignments[0] !== [first.id, second.id].sort()[0] ||
        row.home_assignments[1] !== [first.id, second.id].sort()[1]
      ),
      `${firstId}/${secondId} did not receive identical-seed home/away pairs.`
    );
    fixtures.push({
      id: `${firstId}__${secondId}`,
      first: first.id,
      second: second.id,
      game_count: games.length,
      seeds: GAMES,
      orientation_policy: 'Each seed is played once with each strategy at home; execution order alternates deterministically.',
      identical_seed_pair_checks: orientationChecks,
      home_bias_observation: {
        home_wins: homeWins,
        away_wins: games.length - homeWins,
        home_win_rate: rate(homeWins, games.length),
        average_home_margin: round(divide(homeMargins.reduce((total, value) => total + value, 0), games.length)),
        note: 'Both strategies occupy home once per identical seed, so the paired result is not based on a fixed home assignment.'
      },
      aggregate: {
        [first.id]: firstAggregate,
        [second.id]: secondAggregate
      },
      winning_strategy: mechanismFor(first, second, firstAggregate, secondAggregate),
      games
    });
  }
  return {
    independent_of_delegated_week: true,
    pair_fixtures: fixtures.length,
    total_battles: fixtures.reduce((total, fixture) => total + fixture.game_count, 0),
    strategy_decks: validateStrategies(),
    scrimmage_calls_by_safety_count: usage,
    fixtures
  };
}

function conciseCardEvent(event, cards) {
  return {
    seq: event.seq,
    type: event.type,
    offense_side: event.team || null,
    play: event.card?.play || null,
    play_name: cards.PLAYS[event.card?.play]?.name || event.card?.play || null,
    call: event.card?.call || null,
    call_name: cards.CALLS[event.card?.call]?.name || event.card?.call || null,
    category: event.card?.category || null,
    kind: event.kind || null,
    yards: Number(event.yards) || 0,
    completed: typeof event.completed === 'boolean' ? event.completed : null,
    sack: event.sack === true,
    turnover: event.turnover || null,
    actors: clone(event.card?.actors || null),
    score_after: clone(event.state?.score || null)
  };
}

function cardEvidence(state, attribution) {
  const tagged = (state.events || []).filter(event => event.card?.play && event.card?.call);
  const snapEvents = (state.events || []).filter(event =>
    ['scrimmage', 'interception', 'fumble'].includes(event.type)
  );
  failIf(!tagged.length, 'The delegated game contains no tagged card events; refusing legacy attribution.');
  failIf(tagged.length !== snapEvents.length,
    `Only ${tagged.length} of ${snapEvents.length} snaps are tagged as card events; refusing legacy fallback.`);
  // Signatures register on the embedded runtime's own catalog during a season.
  const cards = globalThis.CallSheet.data;
  const invalidCalls = tagged.filter(event =>
    !cards.PLAYS[event.card.play] ||
    !cards.CALLS[event.card.call] ||
    cards.PLAYS[event.card.play].side !== 'off' ||
    cards.CALLS[event.card.call].side !== 'def'
  );
  failIf(invalidCalls.length, `${invalidCalls.length} tagged events reference an unknown or illegal play/call: ${JSON.stringify(invalidCalls.map(e=>[e.card.play,e.card.call]))}.`);
  const unmapped = tagged.filter(event =>
    !Object.hasOwn(attribution.playActors || {}, String(event.seq))
  );
  failIf(unmapped.length,
    `${unmapped.length} tagged card events were not attributed through their explicit actors; refusing legacy fallback.`);

  let explicitActorMatches = 0;
  const actorMismatches = [];
  for (const event of tagged) {
    const actors = event.card?.actors || {};
    const mapped = attribution.playActors?.[String(event.seq)] || {};
    const expected = [];
    if (event.type === 'interception') {
      if (actors.qb != null) expected.push(['qb', actors.qb]);
      if (actors.target != null) expected.push(['tg', actors.target]);
    } else if (event.sack) {
      if (actors.qb != null) expected.push(['qb', actors.qb]);
      if (actors.sacker != null) expected.push(['sb', actors.sacker]);
    } else if (event.kind === 'pass') {
      if (actors.qb != null) expected.push(['qb', actors.qb]);
      if (actors.target != null) expected.push(['tg', actors.target]);
    } else if (event.type === 'fumble') {
      if (event.kind === 'pass' && actors.qb != null) expected.push(['qb', actors.qb]);
      if (actors.carrier != null) expected.push(['ca', actors.carrier]);
    } else {
      if (actors.carrier != null) expected.push(['ca', actors.carrier]);
    }
    const relevant = expected.filter(([key]) => mapped[key] != null);
    if (relevant.length && relevant.every(([key, id]) => String(mapped[key]) === String(id))) {
      explicitActorMatches++;
    } else {
      actorMismatches.push({
        seq: event.seq,
        play: event.card?.play,
        expected: Object.fromEntries(expected),
        attributed: clone(mapped)
      });
    }
  }
  failIf(actorMismatches.length,
    `${actorMismatches.length} tagged events were attributed to actors other than the card event's actual players.`);

  const samples = [];
  const seen = new Set();
  for (const event of tagged) {
    const key = `${event.type}:${event.kind || ''}:${event.sack ? 'sack' : ''}:${event.turnover || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    samples.push(conciseCardEvent(event, cards));
    if (samples.length >= 6) break;
  }
  const playCounts = {};
  const callCounts = {};
  for (const event of tagged) {
    playCounts[event.card.play] = (playCounts[event.card.play] || 0) + 1;
    callCounts[event.card.call] = (callCounts[event.card.call] || 0) + 1;
  }
  return {
    tagged_event_count: tagged.length,
    snap_event_count: snapEvents.length,
    explicit_actor_match_count: explicitActorMatches,
    legacy_fallback_detected: false,
    play_counts: playCounts,
    defense_call_counts: callCounts,
    samples
  };
}

function comparePlayerRows(expectedRows, archivedRows, label, errors) {
  const archived = new Map((archivedRows || []).map(row => [String(row.id), row]));
  for (const expected of expectedRows || []) {
    const actual = archived.get(String(expected.id));
    if (!actual) {
      errors.push(`${label} player ${expected.id} missing from archive`);
      continue;
    }
    for (const [key, value] of Object.entries(expected.stats || {})) {
      // Attribution starts every roster line at zero games/starts. The archive
      // transaction adds those two counters after player-stat attribution.
      if (key === 'games' || key === 'starts') continue;
      if (Math.abs(Number(actual.stats?.[key] || 0) - Number(value || 0)) > 1e-9) {
        errors.push(`${label} player ${expected.id} ${key} ${actual.stats?.[key]} != ${value}`);
      }
    }
  }
}

function verifyWeek(e, gameBefore, capture, careerBefore) {
  const u = e.universe;
  const state = capture.state;
  const attribution = capture.attribution;
  const evidence = cardEvidence(state, attribution);
  const record = (u.gameArchive || []).find(row => String(row.id) === String(gameBefore.gameId));
  const scheduleGame = (u.schedule || []).flat().find(row =>
    String(row.gameId) === String(gameBefore.gameId) ||
    String(row.id) === String(gameBefore.gameId)
  );
  const home = e.T(gameBefore.home);
  const away = e.T(gameBefore.away);
  const userTeam = e.T(USER_TEAM);
  const userSide = gameBefore.home === USER_TEAM ? 'home' : 'away';
  const errors = [];
  if (!record) errors.push('recorded game is missing from gameArchive');
  if (!scheduleGame?.played) errors.push('scheduled game is not marked played');
  if (record?.final !== true) errors.push('archive record is not final');
  if (record?.engine !== 'v2') errors.push('archive record is not a v2 game');
  if (record?.cardBattle !== true) errors.push('archive record is not marked cardBattle');
  if (record && JSON.stringify(record.score) !== JSON.stringify(state.score)) {
    errors.push(`archive score ${JSON.stringify(record.score)} != card score ${JSON.stringify(state.score)}`);
  }
  if (!u.playLogs?.[record?.id]?.length) errors.push('archived game has no play log');
  for (const side of ['home', 'away']) {
    const box = attribution.teamStats?.[side] || {};
    for (const [key, value] of Object.entries(box)) {
      const archiveKey = key === 'points' ? 'pts' : key;
      // BOX_KEYS intentionally omits some attribution-only counters such as
      // firstDowns. Compare every field that the archive actually retains.
      if (record?.teamStats?.[side] && Object.hasOwn(record.teamStats[side], archiveKey) &&
          Number(record.teamStats[side][archiveKey]) !== Number(value)) {
        errors.push(`archive ${side} team stat ${archiveKey} does not match attribution ${key}`);
      }
    }
  }
  comparePlayerRows(attribution.playerStats?.home, record?.playerStats?.home, 'home', errors);
  comparePlayerRows(attribution.playerStats?.away, record?.playerStats?.away, 'away', errors);

  const rosterIds = new Set([...(home?.roster || []), ...(away?.roster || [])].map(player => String(player.id)));
  const actorIds = [];
  for (const event of state.events.filter(row => row.card?.actors)) {
    for (const value of Object.values(event.card.actors)) {
      if (Array.isArray(value)) actorIds.push(...value.map(String));
      else if (value != null) actorIds.push(String(value));
    }
  }
  const unknownActors = [...new Set(actorIds)].filter(id => !rosterIds.has(id));
  if (unknownActors.length) errors.push(`tagged events name players outside the archives: ${unknownActors.slice(0, 8).join(',')}`);

  const userTaggedActors = new Set();
  const userRosterIds = new Set((userTeam?.roster || []).map(player => String(player.id)));
  for (const id of actorIds) if (userRosterIds.has(id)) userTaggedActors.add(id);
  // An actor can be named on a route even when a lost first duel prevents
  // their matchup. Careers count duels/highlights, the archive counts appearances.
  const tally = capture.tally;
  if (!tally || !Object.keys(tally).length) errors.push('no final card duel tally captured');
  const careerProblems = [];
  for (const id of userRosterIds) {
    const line = tally?.[id];
    for (const key of ['games','w','l','big']) {
      const before = Number(careerBefore?.[id]?.[key] || 0);
      const after = Number(u.callSheet?.players?.[id]?.[key] || 0);
      const change = key === 'games' ? Number(!!line) : Number(line?.[key] || 0);
      if (after !== before + change) careerProblems.push(`${id} ${key}: ${before}->${after} (expected +${change})`);
    }
  }
  if (careerProblems.length) errors.push(`career counters disagree with resolved duels: ${careerProblems.slice(0,8).join(',')}`);
  const activeCareers = Object.keys(tally || {}).filter(id => userRosterIds.has(id));
  if (!activeCareers.length) errors.push('no user player resolved a duel or highlight');
  if (errors.length) {
    throw new Error(`Delegated card week failed archive/attribution crosschecks: ${errors.join('; ')}`);
  }

  const result = {
    delegated: true,
    user_side: userSide,
    matchup: `${gameBefore.away} at ${gameBefore.home}`,
    seed: state.seed,
    score: clone(state.score),
    winner: state.score.home > state.score.away ? gameBefore.home : gameBefore.away,
    card_evidence: evidence,
    archive_crosscheck: {
      passed: true,
      game_id: record.id,
      schedule_id: scheduleGame.id ?? scheduleGame.gameId,
      score: clone(record.score),
      card_battle: record.cardBattle,
      card_coached: record.cardCoached === true,
      engine: record.engine,
      attribution_reconciliation: attribution.reconciliation,
      checked_team_stats: true,
      checked_player_stats: true,
      checked_play_log: true
    },
    player_crosscheck: {
      passed: true,
      tagged_user_players: userTaggedActors.size,
      credited_careers: activeCareers.length,
      actors_without_resolved_duel: [...userTaggedActors].filter(id => !tally[id]).length,
      card_career_games_incremented: true,
      attribution_source: 'explicit event.card.actors',
      legacy_fallback_detected: false
    }
  };
  return result;
}

async function runDelegatedWeeks(e, captures) {
  const rows = [];
  const active = globalThis.DynastyCardGameDay?.integrations?.() || [];
  const simIntegration = active.find(integration => integration.id === 'sim-with-cards');
  failIf(!simIntegration?.on, 'sim-with-cards is not enabled in the full runtime.');
  for (let index = 0; index < WEEKS; index++) {
    const userTeam = e.T(USER_TEAM);
    const gameBefore = e.findUserGame();
    failIf(!userTeam, `Unknown TEAM ${USER_TEAM}.`);
    failIf(!gameBefore || gameBefore.played, `No unplayed user game for delegated week ${index + 1}.`);
    const careerBefore = clone(e.universe.callSheet?.players || {});
    const decisionsBefore = (e.universe.weeklyDecisions || [])
      .filter(row => !row.resolved && row.season === e.universe.year && row.week === e.universe.week)
      .length;
    const weekBefore = e.universe.week;
    const yearBefore = e.universe.year;
    const captureStart = captures.length;
    console.error(`card-sample: delegated week ${index + 1}/${WEEKS} (${gameBefore.away} at ${gameBefore.home})`);
    const delegated = e.delegateWeeklyDecisions(userTeam);
    failIf(!delegated, `The staff could not delegate week ${index + 1}.`);
    failIf(e.hasPendingWeeklyDecisions(userTeam),
      `Required weekly decisions remain after delegation for week ${index + 1}.`);
    e.simWeek(true);
    failIf(e.universe.week === weekBefore && e.universe.year === yearBefore,
      `The delegated week did not advance.`);
    const weekCaptures = captures.slice(captureStart);
    failIf(weekCaptures.length !== 1,
      `Expected one final card attributed game in delegated week ${index + 1}; found ${weekCaptures.length}.`);
    rows.push({
      week_index: index + 1,
      year: yearBefore,
      week: weekBefore,
      pending_decisions_before: decisionsBefore,
      delegated,
      ...verifyWeek(e, gameBefore, weekCaptures[0], careerBefore)
    });
  }
  return {
    full_runtime: true,
    card_integrations_enabled: active.map(integration => ({
      id: integration.id,
      enabled: !!integration.on
    })),
    weeks: rows,
    totals: {
      weeks: rows.length,
      card_games: rows.length,
      tagged_events: rows.reduce((total, row) => total + row.card_evidence.tagged_event_count, 0),
      archive_crosschecks_passed: rows.length,
      attribution_crosschecks_passed: rows.length,
      legacy_fallbacks: 0
    }
  };
}

async function main() {
  const strategyChecks = validateStrategies();
  const e = loadEngine({ seed: SEED, fullRuntime: true });
  await e.loadSchools();
  e.setUserTeam(USER_TEAM);
  e.initUniverse();
  const CG = globalThis.DynastyCardGameDay;
  failIf(!CG || !globalThis.CallSheet?.battle,
    'The full-runtime card APIs are unavailable.');
  CG.enable();
  CG.setIntegration('sim-with-cards',true);

  const attributionApi = globalThis.DynastyGameEngineV2Attribution;
  failIf(!attributionApi?.attributeGame, 'v2 attribution API is unavailable.');
  const captures = [];
  const battles = globalThis.CallSheet.battle, tallies = new Map();
  const simulate = battles.simulate;
  battles.simulate = function (...args) {
    const b = simulate.apply(this, args);
    tallies.set(b.game.seed, battles.duelTally(b));
    return b;
  };
  const originalAttributeGame = attributionApi.attributeGame;
  attributionApi.attributeGame = function captureCardAttribution(state, contexts) {
    const attribution = originalAttributeGame.call(this, state, contexts);
    if ((state?.events || []).some(event => event.card?.play)) {
      captures.push({ state: clone(state), attribution: clone(attribution), tally: tallies.get(state.seed) });
    }
    return attribution;
  };
  let delegated;
  try {
    delegated = await runDelegatedWeeks(e, captures);
  } finally {
    battles.simulate = simulate;
    attributionApi.attributeGame = originalAttributeGame;
  }

  const battleBalance = runBattleBalance();
  const report = {
    schema_version: 1,
    report: 'call-sheet-v1-balance',
    status: 'passed',
    config: {
      seed: SEED,
      weeks: WEEKS,
      games_per_strategy_fixture: GAMES,
      user_team: USER_TEAM,
      full_runtime: true,
      equal_rosters: SAME_ROSTER,
      no_game_rule_changes: true
    },
    versions: {
      app: e.APP_VERSION || null,
      battle: B.VERSION ?? null,
      attribution: attributionApi.VERSION ?? null
    },
    delegated_balance: delegated,
    battle_balance: battleBalance,
    validation: {
      passed: true,
      legal_strategy_decks: strategyChecks.length,
      delegated_card_weeks: delegated.totals.weeks,
      independent_battle_games: battleBalance.total_battles,
      identical_seed_home_away_pairs: battleBalance.fixtures.reduce(
        (total, fixture) => total + fixture.identical_seed_pair_checks.length,
        0
      ),
      legacy_fallbacks: 0
    },
    metric_notes: [
      'Scores are final core battle scores and are also checked against the archived v2 game.',
      'Snap counts are scrimmage snaps from the core box; kicks and returns are excluded.',
      'Possessions come from the core event summary and are an event-derived proxy around uncommon recovery and overtime sequences.',
      'Fourth-down attempts and conversions are core box counters; attempted and converted scrimmage snaps are reported separately.',
      'Turnovers are interceptions plus lost fumbles in the core box.',
      'The sample size is deliberate and bounded; GAMES=2 is a smoke-sized evidence sample, not a confidence interval.',
      'Strategy fixtures bundle a roster preset, scheme identity, and legal card deck. The report does not claim to isolate scheme from roster talent.',
      'Winning mechanism fields describe observed paired differentials, not a causal play-level decomposition.'
    ]
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

module.exports = { runBattleBalance, battleMetrics, STRATEGIES, teamFor };
if (require.main === module) main().catch(error => {
  console.error(error?.stack || error);
  process.exitCode = 1;
});
