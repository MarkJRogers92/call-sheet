'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
async function setup(seed=4909){
  const e=loadEngine({seed});e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
  return {e,u:e.universe,t:e.T('Chicago Metropolitan')};
}
test('advance picks are filed once before play and survive a load, skipped shows never change outcomes',async()=>{
  const {e,u,t}=await setup();
  const model=e.deskModel(),slate=structuredClone(model.desk.slate);
  assert.equal(model.desk.preseason.favorites.length,4);assert.equal(slate.week,1);
  assert.ok(slate.picks.some(p=>p.mine&&[p.awayId,p.homeId].includes(t.id)));
  assert.ok(!u.schedule[0].some(g=>g.played));
  const before=JSON.stringify(e.packUniverse(u));
  assert.match(e.deskBroadcastHTML('picks'),/Preseason title pick/);
  e.deskBroadcastHTML('programs');e.deskBroadcastHTML('recap');e.deskForecast();
  assert.equal(JSON.stringify(e.packUniverse(u))===before,true,'opening the show or checking power is read only');
  e.installSave({version:'0.49.0',userTeam:t.name,universe:JSON.parse(before)});
  assert.deepEqual(e.deskForecast(),slate);
  const owner=e.universe;
  for(let i=1;i<=2;i++){
    e.delegateWeeklyDecisions(e.T(t.name));e.simWeek(true);
    const {last,desk}=e.deskModel();
    assert.equal(last.week,i);assert.equal(desk.episodes.length,i);
    assert.equal(desk.slate.week,i+1);
    e.deskFinishWeek();assert.equal(desk.episodes.length,i);
    assert.ok(last.rank>0);assert.ok(last.previous>0);
    for(const p of last.picks){
      const g=owner.gameArchive.find(x=>x.id===p.result.gameId);
      assert.ok(g);
      assert.equal(g.week,p.week);assert.equal(g.home.id,p.homeId);assert.equal(g.away.id,p.awayId);
      assert.equal(p.result.winnerId,g.score.home>g.score.away?g.home.id:g.away.id);
      assert.equal(p.result.points,Math.max(g.score.home,g.score.away));
      if(i===1)assert.deepEqual(slate.picks.find(x=>x.homeId===p.homeId),Object.fromEntries(Object.entries(p).filter(([key])=>key!=='result')));
    }
    const g=owner.gameArchive.find(x=>x.id===last.lead.gameId);
    const {star}=last.lead;assert.ok(star);
    const row=[...g.playerStats.home,...g.playerStats.away].find(x=>x.id===star.playerId);
    assert.equal(row.stats[star.key],star.value);
    assert.ok([g.home.id,g.away.id].includes(t.id));
    assert.match(e.deskBroadcastHTML('recap'),new RegExp(g.id));
    const previous=JSON.stringify(owner.saturdayDesk);
    e.deskBroadcastHTML('picks');e.deskBroadcastHTML('recap');assert.equal(JSON.stringify(owner.saturdayDesk),previous);
  }
});
test('no invented picks on a legacy midweek, playoff field, archived upsets and championship are factual',async()=>{
  const {e,u,t}=await setup(4910);
  delete u.saturdayDesk;u.schedule[0][0].played=true;
  assert.equal(e.deskForecast(),null);assert.equal(e.deskModel().desk.preseason,null);
  const opponent=u.teams.find(x=>x.id!==t.id);
  const game={id:'g-final',season:u.year,week:17,label:'National Championship',
    home:{id:t.id,name:t.name,rank:22},away:{id:opponent.id,name:opponent.name,rank:1},score:{home:27,away:24},playerStats:{home:[],away:[]}};
  u.playoffFieldIds=[t.id];assert.ok(e.deskModel().headline.includes('playoff'));
  u.gameArchive=[game];e.deskTitleResult();const model=e.deskModel();
  assert.equal(model.title.gameId,game.id);assert.equal(model.title.upset,true);assert.equal(model.title.star,null);
  assert.equal(model.title.winnerId,t.id);assert.match(e.deskBroadcastHTML('recap'),/g-final/);
  assert.equal(e.deskHighlight({...game,score:null}),null);
});


test('an early final grades against the saved pick even after its box is deferred',async()=>{
 globalThis.__DL_TEST__={};
 const e=loadEngine({seed:4912,fullRuntime:true});
 e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
 const t=e.T('Chicago Metropolitan'),prior=t.rank;
 e.delegateWeeklyDecisions(t);const played=e.recordV2GameLabResult();assert.ok(played.ok,played.error);
 const game=e.universe.gameArchive.at(-1),lead=e.deskHighlight(game);
 assert.ok(lead.star);
 // Model a restored IndexedDB save with the archive still outside the live universe.
 const packed=e.packUniverse(e.universe);
 e.installSave({version:'0.49.0',userTeam:t.name,universe:JSON.parse(JSON.stringify(packed))});
 e.universe.gameArchive=[];
 e.simWeek(true);
 const {last}=e.deskModel();
 assert.equal(last.previous,prior);assert.deepEqual(last.lead,lead);
 assert.equal(last.picks.find(x=>x.mine).result.gameId,game.id);
 assert.match(e.deskBroadcastHTML('recap'),new RegExp(game.id));
});

test('the full postseason pathway files the actual championship score and winner',async()=>{
 globalThis.__DL_TEST__={};
 const e=loadEngine({seed:4913,fullRuntime:true});e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
 const u=e.universe;
 u.phase='playoffReady';u.week=12;u.playoffProgress={year:u.year,round:3,alive:u.teams.slice(4,6).map(t=>t.id)};
 e.simPlayoff();
 assert.equal(e.universe.phase,'complete');
 const final=e.universe.gameArchive.find(g=>g.label==='National Championship');
 assert.ok(final);assert.deepEqual(e.deskModel().title,e.deskHighlight(final));
 assert.equal(e.deskModel().title.winner,e.universe.champion);
});
