'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compare}=require('../tools/summarize-cards');
function fixture() {
  const team=(id,score)=>({strategy_id:id,metrics:{score,possessions:12,snap_count:66,turnovers:1,
    fourth_down_attempts:0,fourth_down_conversions:0,rushing_yards:90,passing_yards:185,explosive_plays:3}});
  const game=(home,away)=>({seed:'paired-7',home_strategy_id:home,away_strategy_id:away,home:team(home,21),away:team(away,14),
    score:{home:21,away:14},winner:'home',overtime:false});
  return {versions:{app:'test'},config:{seed:7,weeks:1,user_team:'Example',games_per_strategy_fixture:1,equal_rosters:true,full_runtime:true},
    validation:{passed:true,legacy_fallbacks:0},delegated_balance:{totals:{card_games:1,archive_crosschecks_passed:1,attribution_crosschecks_passed:1}},
    battle_balance:{total_battles:2,strategy_decks:[{strategy:'short'},{strategy:'power'}],fixtures:[{games:[game('power','short'),game('short','power')]}]}};
}
test('paired strategy summary counts sides, games, fourth downs and ties consistently',()=>{
  const a=fixture(),b=fixture(),games=b.battle_balance.fixtures[0].games;
  games.reverse();
  games[0].home.metrics.fourth_down_attempts=3;
  games[1].away.metrics.fourth_down_attempts=1;
  games[1].away.metrics.fourth_down_conversions=1;
  games[1].overtime=true;
  const s=compare(a,b);
  assert.equal(s.baseline.fourthDowns.rate,null);
  assert.equal(s.candidate.fourthDowns.rate,.25);
  assert.equal(s.candidate.byDeck.power.wins,1);
  assert.equal(s.candidate.byDeck.power.margin.mean,0);
  assert.equal(s.candidate.margin.mean,7);
  assert.equal(s.candidate.metrics.score.n,4);
  assert.equal(s.candidate.metrics.score.mean,17.5);
  assert.equal(s.candidate.overtime,1);
});
test('an unmatched schedule, missing value, fallback or duplicate disqualifies a comparison',()=>{
  const a=fixture();
  for (const change of [
    b=>b.battle_balance.fixtures[0].games.pop(),
    b=>b.battle_balance.fixtures[0].games.forEach(g=>g.seed='different'),
    b=>b.battle_balance.fixtures[0].games[1]=b.battle_balance.fixtures[0].games[0],
    b=>b.battle_balance.fixtures[0].games[0].home.metrics.possessions=null,
    b=>b.validation.legacy_fallbacks=1,
    b=>b.delegated_balance.totals.attribution_crosschecks_passed=0,
    b=>b.config.equal_rosters=false
  ]) {
    const b=fixture();change(b);
    assert.throws(()=>compare(a,b));
  }
});

test('parity uses paired team yards and actual win rates, including zero rushing yards',()=>{
  const a=fixture(),b=fixture(),games=b.battle_balance.fixtures[0].games;
  for(const g of games)for(const side of ['home','away'])g[side].metrics.rushing_yards=0;
  games[1].away.metrics.passing_yards+=40;
  games[1].score.away=games[1].away.metrics.score=28;
  games[1].winner='away';
  const s=compare(a,b);
  assert.equal(s.baseline.parity.passToRushRatio,185/90);
  assert.equal(s.baseline.parity.deckWinRateSpread,0);
  assert.equal(s.candidate.parity.passToRushRatio,null);
  assert.equal(s.candidate.parity.deckWinRateSpread,1);
  assert.deepEqual(s.change,{points:3.5,passingYards:10,rushingYards:-90,deckWinRateSpread:1});
});
