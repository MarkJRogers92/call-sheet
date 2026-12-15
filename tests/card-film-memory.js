'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle.js');
const A=require('../forks/call-sheet/core/adapter.js');
const D=require('../forks/call-sheet/core/data.js');
const F=require('../forks/call-sheet/core/film-memory.js');
const W=require('../forks/call-sheet/core/world.js');
const P=require('../forks/call-sheet/core/packs.js');
const E=require('../game-engine-v2.js');

const coordinator={id:'ash-dc',name:'Vera Ash'};
const defenseDeck={base:['cover1','run_fit'],wrinkles:[],tactics:[]};
const teams=()=>{
  const home=W.teamFor('ground'),away=W.teamFor('aerial');
  away.staff.DC=coordinator;
  away.decks={off:D.DEFAULT_DECKS.off,def:defenseDeck};
  return {home,away};
};
function opening(teams,history,extra={}){
  const b=B.create({...teams,seed:'rematch-5',user:'home',mode:'snap',control:'offense',
    ...(history?{filmMemory:{history,side:'home',year:2027,week:6}}:{}),...extra});
  E.startGame(b.game);
  Object.assign(b.game,{possession:'home',fieldPosition:39,down:1,distance:10});
  return b;
}
function gameFilm(){
  const b=opening(teams(),null,{seed:'first-meeting'});
  let req=B.advance(b),calls=0;
  assert.equal(B.callFilm(b),null);
  while(req){
    if(req.kind==='snap')req=B.submit(b,{type:'call',play:++calls%9===0?'quick_slant':'inside_zone',tactics:[]});
    else if(req.kind==='fourth')req=B.submit(b,{choice:req.options.includes('punt')?'punt':req.options[0]});
    else req=B.submit(b,{type:'auto'});
  }
  assert.equal(b.game.status,'final');
  return B.callFilm(b).opponentStudy;
}
const filmMods=entry=>entry.duels.flatMap(duel=>duel.mods).filter(mod=>mod.src.startsWith('Opponent film:'));

test('a real prior meeting changes an affordable call and a different concept beats the film',()=>{
  const before=gameFilm();
  assert.ok(before.rows.some(([play,,manual,n])=>play==='inside_zone'&&manual&&n>10));
  const source=F.record([],before,2026,6),history=F.cleanLedger(JSON.parse(JSON.stringify(source)));
  const regular=opening(teams()),returning=opening(teams(),history),rerun=opening(teams(),history);
  B.advance(regular);B.advance(returning);B.advance(rerun);
  assert.equal(regular.snap.def.play,'cover1');
  assert.equal(returning.snap.def.play,'run_fit');
  assert.deepEqual(returning.snap.def,rerun.snap.def);
  assert.deepEqual(returning.rng,regular.rng,'prior scouting spends no extra draws');
  assert.deepEqual(returning.hands,regular.hands,'both defenses selected a free card from their actual hand');
  assert.deepEqual(returning.piles,regular.piles);
  assert.ok(defenseDeck.base.includes(returning.snap.def.play));
  assert.equal(returning.hands.away.command,returning.snap.def.restore.hand.command);

  const checkpoint=B.save(returning),clue=B.filmStudyRead(returning);
  assert.match(clue.summary,/previous meetings.*Inside Zone/);
  assert.equal(clue.counterPlay,'quick_slant');
  for(let i=0;i<3;i++)assert.deepEqual(B.filmStudyRead(returning),clue);
  assert.equal(B.save(returning),checkpoint,'reading the UI has no side effects');

  const counter=B.load(checkpoint);
  assert.deepEqual(B.filmStudyRead(counter),clue);
  B.submit(returning,{type:'call',play:'inside_zone',tactics:[]});
  B.submit(counter,{type:'call',play:clue.counterPlay,tactics:[]});
  const [repeated]=returning.log.filter(e=>e.type==='snap'),[varied]=counter.log.filter(e=>e.type==='snap');
  assert.deepEqual(filmMods(repeated),[{v:-.75,src:'Opponent film: Inside Zone'}]);
  assert.deepEqual(filmMods(varied),[]);
});

function observation(teams,play='quick_slant',group='11',game='charted-meeting'){
  const b=opening(teams,null,{seed:game});
  b.game.status='final';
  b.log=Array.from({length:18},(_,i)=>({type:'snap',offSide:'home',play:i<14?play:'outside_zone',
    grouping:group,sit:{down:1,distance:10,field:40},yards:4,userCalled:true}));
  b.log.push({...b.log[0],play:'stick',penalty:{type:'holding'}},{...b.log[0],offSide:'away',play:'stick'});
  return F.observe(b,'home');
}

test('a finished box without both participants creates no scouting entry for either school',()=>{
  const schools=teams(),b=opening(schools,null,{seed:'incomplete-final'});
  b.game.status='final';
  b.log=[{type:'snap',offSide:'home',play:'inside_zone',sit:{down:1,distance:10,field:35},userCalled:true}];
  assert.ok(F.observe(b,'home'),'a complete meeting can be charted');
  for(const partial of [undefined,{home:b.teams.home},{away:b.teams.away}]){
    for(const side of ['home','away'])assert.equal(F.observe({...b,teams:partial},side),null);
  }
});

test('film follows a defensive coordinator to a head coaching job and respects identity, turnover and date',()=>{
  const old=teams(),sample=observation(old);
  assert.deepEqual(sample.rows,[['quick_slant','',true,14],['outside_zone','',true,4]]);
  const history=F.record([],sample,2026,6);
  const hired=A.battleTeam({id:'prairie',name:'Prairie State',roster:[],staff:{HC:coordinator,DC:{id:'new-dc',name:'A new coordinator'}}});
  const moved={home:old.home,away:{...W.teamFor('prairie'),staff:hired.staff}};
  const b=opening(moved,history);B.advance(b);
  assert.equal(b.opponentStudy.play,'quick_slant');
  assert.match(B.filmStudyRead(b).summary,/Vera Ash brought film.*Quick Slant/);
  const namesake={...moved,away:{...moved.away,staff:{HC:{...coordinator,id:'other-ash'}}}};
  assert.equal(F.study(history,namesake,'home',2027,6,'snap'),null);
  assert.equal(F.study(history,moved,'home',2026,5,'snap'),null);
  assert.equal(F.study(history,moved,'home',2026,6,'snap'),null);
  assert.ok(F.study(history,moved,'home',2026,7,'snap'));
  assert.equal(F.study(history,moved,'home',2030,6,'snap'),null);

  const turnover={home:{...W.teamFor('prairie'),id:old.home.id},away:{...W.teamFor('lakeshore'),id:old.away.id}};
  assert.equal(F.study(history,turnover,'home',2027,6,'snap'),null,'new staffs and graduated players weaken old school film');
  assert.deepEqual(F.record(history,sample,2027,6),history,'recording the same finished game again never re-dates it');
  const capped=Array.from({length:80},(_,i)=>({...sample,game:`fixture-${i}`,year:2026,week:i%12+1}));
  assert.equal(F.cleanLedger(capped).length,F.HISTORY_LIMIT);
});

test('changing personnel foils a studied heavy package, and archived drive replay keeps only the original read',()=>{
  const t=teams(),te=t.home.lineup.off.TE;
  t.home.packageDepth=[{...te,id:'backup-te',name:'Second Tight End'}];
  const history=F.record([],observation(t,'inside_zone','12'),2026,6);
  const b=opening(t,history,{classicSide:'home'});
  b.grouping.home='12';
  b.period=4;
  Object.assign(b.game,{period:4,clock:5,score:{home:14,away:10}});
  assert.equal(B.advance(b).kind,'snap');
  assert.equal(b.opponentStudy.formation,'12');
  assert.equal(b.snap.def.play,'run_fit');
  assert.match(B.filmStudyRead(b).summary,/12 personnel.*runs/);
  const alternate=B.load(B.save(b));
  const hands=structuredClone(alternate.hands),rng=structuredClone(alternate.rng);
  B.setGrouping(alternate,'home','11');
  assert.deepEqual(alternate.hands,hands);
  assert.deepEqual(alternate.rng,rng);
  B.submit(b,{type:'call',play:'inside_zone',tactics:[]});
  B.submit(alternate,{type:'call',play:'inside_zone',tactics:[]});
  assert.equal(filmMods(b.log.find(e=>e.type==='snap')).length,1);
  assert.deepEqual(filmMods(alternate.log.find(e=>e.type==='snap')),[]);
  const archive=B.archivedDrive(b);
  assert.ok(archive);
  const replay=B.replayDrive(archive);B.advance(replay);
  assert.deepEqual(replay.opponentStudy,b.opponentStudy);
  assert.match(B.filmStudyRead(replay).summary,/12 personnel.*runs/);
  B.submit(replay,{type:'call',play:'inside_zone',tactics:[]});
  assert.equal(F.observe(replay,'home'),null,'playing a saved drive cannot create season scouting');
});

test('a simulated meeting uses the frozen read and the standalone season stores its observed calls',()=>{
  const t=teams(),world=W.newWorld('ground','film-test');
  world.order=['aerial'];
  const book=P.newPlaybook(),history=F.record([],observation(t,'inside_zone'),1,2);
  const b=B.simulate({...t,seed:'sim-scouted',user:'home',
    filmMemory:{history,side:'home',year:2,week:1}});
  assert.equal(b.game.status,'final');
  assert.equal(b.opponentStudy.play,'inside_zone');
  assert.ok(b.log.some(e=>e.offSide==='home'&&e.play==='inside_zone'&&filmMods(e).length));
  const simulated=B.callFilm(b,'home').opponentStudy;
  assert.ok(simulated.rows.length&&simulated.rows.every(([,,manual])=>!manual));
  W.advanceWeek(world,book,{won:true,opponentStudy:simulated});
  assert.equal(world.opponentStudy.length,1);
  assert.equal(world.opponentStudy[0].game,b.seed);
  assert.deepEqual(F.cleanLedger(JSON.parse(JSON.stringify(world)).opponentStudy),world.opponentStudy);
});
