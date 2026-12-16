'use strict';
// node tools/summarize-cards.js baseline-cards.json release-cards.json
// Compare *paired* reports from tools/card-sample.js. Never infer a missing
// possession, drop a lost game, or count delegated weeks as head-to-head games.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sum = a => a.reduce((n,v)=>n+v,0);
function stats(values) {
  assert.ok(values.length && values.every(Number.isFinite),'missing or invalid metric');
  const sorted = [...values].sort((a,b)=>a-b);
  const pct = q => sorted[Math.floor((sorted.length-1)*q)];
  return {n:sorted.length,mean:sum(sorted)/sorted.length,min:sorted[0],p50:pct(.5),p90:pct(.9),p99:pct(.99),max:sorted.at(-1)};
}
const key = g => JSON.stringify([g.seed,g.home_strategy_id,g.away_strategy_id]);
const fields = ['score','possessions','snap_count','turnovers','fourth_down_attempts',
  'fourth_down_conversions','rushing_yards','passing_yards','explosive_plays'];
function read(report) {
  const {battle_balance:b,config,delegated_balance:d,validation:v} = report;
  assert.ok(v.passed && config.equal_rosters && config.full_runtime,'expected a validated full-runtime, equal-roster report');
  assert.equal(v.legacy_fallbacks,0);
  assert.equal(d.totals.card_games,config.weeks);
  for (const k of ['archive_crosschecks_passed','attribution_crosschecks_passed'])assert.equal(d.totals[k],config.weeks);
  const decks=b.strategy_decks.map(x=>x.strategy).sort();
  assert.equal(new Set(decks).size,decks.length);
  const games=b.fixtures.flatMap(f=>f.games);
  const keys=new Set(games.map(key));
  assert.equal(keys.size,games.length,'duplicate match');
  assert.equal(games.length,decks.length*(decks.length-1)*config.games_per_strategy_fixture,'incomplete fixture count');
  assert.equal(games.length,b.total_battles);
  for (const g of games) {
    assert.ok(g.home_strategy_id!==g.away_strategy_id && decks.includes(g.home_strategy_id) && decks.includes(g.away_strategy_id));
    assert.ok(keys.has(JSON.stringify([g.seed,g.away_strategy_id,g.home_strategy_id])),'missing reverse matchup');
    for (const side of ['home','away']) {
      assert.equal(g[side].strategy_id,g[side+'_strategy_id']);
      assert.equal(g.score[side],g[side].metrics.score);
      assert.ok(g[side].metrics.fourth_down_conversions<=g[side].metrics.fourth_down_attempts);
    }
    assert.notEqual(g.score.home,g.score.away);
    assert.equal(g.winner,g.score.home>g.score.away?'home':'away');
  }
  return {games,keys:[...keys].sort(),decks};
}
function describe(report,{games,decks}) {
  const sides = games.flatMap(g=>['home','away'].map(s=>{
    const other=s==='home'?'away':'home';
    return {deck:g[s].strategy_id,against:g[other].strategy_id,win:g.winner===s,
      margin:g.score[s]-g.score[other],...g[s].metrics};
  }));
  const byDeck=Object.fromEntries(decks.map(deck=>{
    const rows=sides.filter(s=>s.deck===deck);
    const opponents=Object.fromEntries(decks.filter(id=>id!==deck).map(id=>{
      const versus=rows.filter(s=>s.against===id);
      assert.equal(versus.length,2*report.config.games_per_strategy_fixture,'incomplete pair');
      return [id,{wins:versus.filter(s=>s.win).length,games:versus.length}];
    }));
    return [deck,{games:rows.length,wins:rows.filter(s=>s.win).length,points:stats(rows.map(s=>s.score)),
      margin:stats(rows.map(s=>s.margin)),opponents}];
  }));
  const describeGame = g=>({seed:g.seed,home:g.home_strategy_id,away:g.away_strategy_id,score:g.score,overtime:g.overtime});
  const largest = fn=>describeGame(games.reduce((a,b)=>fn(a)>=fn(b)?a:b));
  const margin = g=>Math.abs(g.score.home-g.score.away);
  const attempts=sum(sides.map(s=>s.fourth_down_attempts)),converted=sum(sides.map(s=>s.fourth_down_conversions));
  const metrics=Object.fromEntries(fields.map(k=>[k,stats(sides.map(s=>s[k]))]));
  const deckRates=Object.values(byDeck).map(d=>d.games?d.wins/d.games:0);
  const parity={
    passToRushRatio:metrics.rushing_yards.mean?metrics.passing_yards.mean/metrics.rushing_yards.mean:null,
    deckWinRateSpread:deckRates.length?Math.max(...deckRates)-Math.min(...deckRates):0
  };
  return {version:report.versions.app,delegated:report.delegated_balance.totals,byDeck,
    games:games.length,teamGames:sides.length,overtime:games.filter(g=>g.overtime).length,
    metrics,parity,
    margin:stats(games.map(margin)),largestMargin:largest(margin),highestTeamScore:largest(g=>Math.max(g.score.home,g.score.away)),
    teamScoresOver99:sides.filter(s=>s.score>=100).length,fourthDowns:{attempts,converted,rate:attempts?converted/attempts:null}};
}
function compare(baseline,candidate) {
  const a=read(baseline),b=read(candidate);
  assert.deepEqual(a.decks,b.decks,'strategy pools differ');
  assert.deepEqual(a.keys,b.keys,'seeds or orientations differ');
  for (const k of ['seed','weeks','user_team','games_per_strategy_fixture'])assert.equal(baseline.config[k],candidate.config[k],k);
  // Compare the same kinds of yards on the paired schedule. Historical
  // position-group totals (QB passing, QB + RB rushing) are not team totals.
  const before=describe(baseline,a),after=describe(candidate,b);
  const delta=key=>after.metrics[key].mean-before.metrics[key].mean;
  return {config:candidate.config,baseline:before,candidate:after,change:{
    points:delta('score'),passingYards:delta('passing_yards'),rushingYards:delta('rushing_yards'),
    deckWinRateSpread:after.parity.deckWinRateSpread-before.parity.deckWinRateSpread
  }};
}
module.exports={compare};
if (require.main===module) {
  const files=process.argv.slice(2);
  assert.equal(files.length,2,'provide the two card-sample reports');
  console.log(JSON.stringify(compare(...files.map(file=>JSON.parse(fs.readFileSync(file,'utf8')))),null,2));
}
