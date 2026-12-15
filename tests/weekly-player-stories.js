const assert=require('node:assert/strict');
const stories=require('../weekly-player-stories-engine.js');
const players=[
  {id:'A',name:'Injured Star',pos:'WR',year:'JR',grade:88,upside:90,role:'Starter',health:62,injuryWeeks:2,morale:40,transferRisk:70,stats:{games:4,receptions:20,recYds:310,recTD:3}},
  {id:'B',name:'Young QB',pos:'QB',year:'SO',grade:78,upside:91,role:'Rotation',health:100,injuryWeeks:0,morale:70,transferRisk:10,stats:{games:4,passYds:720,passTD:7,int:2,rushYds:80,rushTD:1}},
  {id:'C',name:'Promise Back',pos:'RB',year:'FR',grade:74,upside:87,role:'Rotation',health:100,injuryWeeks:0,morale:75,transferRisk:12,promiseLabel:'EARLY ROLE',stats:{games:2,rushYds:120,rushTD:1}},
  {id:'D',name:'Veteran Edge',pos:'EDGE',year:'SR',grade:86,upside:87,role:'Starter',health:100,injuryWeeks:0,morale:74,transferRisk:10,stats:{games:4,tackles:25,tfl:5,sacks:4}},
  {id:'E',name:'Top Corner',pos:'CB',year:'JR',grade:90,upside:91,role:'Starter',health:100,injuryWeeks:0,morale:78,transferRisk:8,stats:{games:4,tackles:18,intDef:2}}
];
assert.ok(stories.productionScore(players[1])>4,'young QB fixture should qualify as meaningful production');
const challenge={pos:'QB',starterId:'X',starterName:'Veteran QB',challengerId:'B',challengerName:'Young QB',recommendation:'split'};
const out=stories.buildPlayerStories(players,{challenge,limit:5});assert.ok(out.length>=4&&out.length<=5);assert.equal(new Set(out.map(x=>x.playerId)).size,out.length,'a player should appear only once even when several story conditions apply');assert.equal(out[0].playerId,'A');assert.equal(out[0].type,'injury','availability should outrank the same player’s morale concern');assert.ok(out.some(x=>x.playerId==='B'&&['role_battle','breakout'].includes(x.type)));assert.ok(out.some(x=>x.playerId==='C'&&x.type==='promise'));assert.ok(out.some(x=>x.type==='cornerstone'||x.type==='breakout'||x.type==='role_battle'));
const quiet=stories.buildPlayerStories(players.map(p=>({...p,injuryWeeks:0,morale:75,transferRisk:5,promiseLabel:null,stats:{games:0}})),{limit:3});assert.equal(quiet.length,3);assert.equal(quiet[0].type,'emerging','quiet weeks should still surface a real high-upside young player before generic cornerstones');assert.equal(new Set(quiet.map(x=>x.playerId)).size,3);
console.log('PASS v0.10.2 Player Story selector: factual priorities, dedupe, breakout logic and quiet-week fallbacks');
const single=stories.oneMorePlayerStory(players,{challenge,limit:5});
assert.deepEqual(Object.keys(single),['playerId','headline','detail','eyebrow']);
assert.equal(single.playerId,'A','one story uses the same highest-priority factual story');
assert.match(single.headline,/availability/);
assert.equal(stories.oneMorePlayerStory([]),null,'empty roster has no invented story');
assert.equal(stories.oneMorePlayerStory(players,{limit:1}).playerId,'A','one story is stable when the wider feed limit changes');
console.log('PASS 1.1 single, read-only weekly player story selector');
const qb=players[1],performanceRoster=players.map(p=>({...p,injuryWeeks:0,morale:75,transferRisk:0,promiseLabel:null})),history=Array.from({length:4},(_,i)=>({id:'g'+i,season:2026,week:4-i,label:'Week '+(4-i),final:true,
 home:{id:'CM',name:'Metro'},away:{id:'OPP',name:'Rival'},score:{home:28,away:20},playerStats:{home:[{id:qb.id,stats:{passYds:i?100:360,passTD:i?0:4,int:0}}],away:[{id:qb.id,stats:{passYds:999,passTD:8,int:0}}]}}));
const recent=stories.recentPlayerPerformances([qb],history,'CM');
assert.equal(recent.length,1);assert.equal(recent[0].priorGames,3);assert.equal(recent[0].latest,440);assert.equal(recent[0].priorAverage,100);
const weekly=stories.buildPlayerStories(performanceRoster,{recentPerformances:recent,limit:5});
assert.equal(weekly[0].playerId,qb.id);assert.match(weekly[0].summary,/Week 4/);assert.match(weekly[0].summary,/previous 3 recorded games/);
assert.equal(stories.oneMorePlayerStory(performanceRoster,{recentPerformances:recent}).playerId,qb.id,'recent performance outranks generic static story');
assert.equal(stories.recentPlayerPerformances([qb],history,'OPP').find(x=>x.playerId===qb.id)?.latest,1159,'team attribution follows real side IDs');
for(const bad of [history.slice(0,3),history.map((g,i)=>i===0?{...g,final:false}:g),history.map((g,i)=>i===0?{...g,score:{home:NaN,away:0}}:g),history.map(g=>({...g,home:{...g.home,id:'ELSEWHERE'}}))])
 assert.equal(stories.recentPlayerPerformances([qb],bad,'CM').length,0,'incomplete and other-school history cannot create a breakthrough');
assert.equal(stories.recentPlayerPerformances([qb],history,'MISSING').length,0);
console.log('PASS 1.1 recent-game player breakthrough uses complete local game evidence and team IDs');

const context={teamId:'CM',season:2026,last:history[0],recentPerformances:recent};
assert.match(stories.oneMorePlayerStory(players,context).detail,/averaged 100 passing yards/);
const news=(last,extras={})=>stories.oneMorePlayerStory(players,{...context,last:{...history[0],...last},...extras});
assert.equal(news({roleResult:{playerId:'A',text:'Promise kept · 12 snaps'}}).detail,'Promise kept · 12 snaps');
const firstStart={schoolId:'CM',playerId:'C',text:'Recruited in 2024 ahead of Valley.'};
assert.equal(news({firstStart}).eyebrow,'First start');
assert.notEqual(news({firstStart:{...firstStart,schoolId:'OPP'}}).eyebrow,'First start');
assert.notEqual(news({season:2025,firstStart}).eyebrow,'First start');
assert.equal(news({formerPlayers:[{id:'D',formerSchool:'Pine'}]}).playerId,'D');
const transfer={...players[3],transferHistory:[{fromSchoolId:0}]};
assert.match(stories.oneMorePlayerStory([transfer],{upcoming:{opponentId:'0',opponent:'Valley'}}).detail,/from Valley/);
assert.equal(news({roleResult:{playerId:'A',text:'Staff held the rotation',staffManaged:true}}).eyebrow,'Staff rotation');
const byStaff={...players[1],lastTrial:{season:2026,gameId:'g0',staffManaged:true,text:'Excused · unavailable'}};
assert.equal(stories.oneMorePlayerStory([byStaff],context).eyebrow,'Staff rotation');
const promised={...players[1],lastTrial:{season:2026,gameId:'g0',text:'Promise broken · 8 snaps'}};
assert.equal(stories.oneMorePlayerStory([promised],context).eyebrow,'Your decision');
assert.notEqual(stories.oneMorePlayerStory([promised],{...context,last:{id:'another',season:2026}}).eyebrow,'Your decision');
const reunion=[{...players[1],moments:[{season:2026,gameId:'g0',text:'Extra reps turned into a friendship'}]}];
assert.match(stories.oneMorePlayerStory(reunion,{...context,recentPerformances:[]}).detail,/friendship/);
const old=history.map(g=>({...g,season:2025}));
assert.deepEqual(stories.recentPlayerPerformances(players,old,'CM',2026),[]);
assert.deepEqual(stories.recentPlayerPerformances(players,[...history.slice(0,3),old[3]],'CM'),[]);
assert.deepEqual(stories.recentPlayerPerformances(players,[...history.slice(0,3),history[0]],'CM'),[]);
const missed={...history[0],id:'g5',week:5,playerStats:{home:[],away:[]}};
assert.deepEqual(stories.recentPlayerPerformances(players,[...history,missed],'CM'),[]);
assert.deepEqual(stories.recentPlayerPerformances(players,history,'CM',2026,'missing-latest'),[]);
assert.deepEqual(stories.recentPlayerPerformances(players,[...history].reverse(),'CM'),recent);
console.log('PASS 1.1 promises, first starts, reunions, friends and current season scope');
