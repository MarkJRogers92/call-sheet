const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {makeTrophyCase}=require('../trophy-case.js');
const game=(id,label,extra={})=>({id,label,season:2032,final:true,home:{id:2,name:'Coast'},away:{id:0,name:'Valley'},score:{home:21,away:28},...extra});
function dynasty(){
 const teams=[{id:0,name:'Coast',staff:{HC:{id:'today',name:'New coach'}}},{id:2,name:'Valley'}];
 const awards=[
  {name:'Quarterback of the Year',playerId:'qb',playerName:'Q',pos:'QB',team:'Valley'},
  {name:'Coach of the Year',coachId:'old',playerName:'Old coach',pos:'HC',schoolId:'0',team:'Coast'},
  {name:'Receiver of the Year',playerId:'wr',playerName:'W',schoolId:2,team:'Valley'}
 ];
 return {teams,year:2072,awards:{2032:awards},history:[{type:'season',year:2032,champion:'Valley',runnerUp:'Coast',runnerUpId:2,
  records:[{schoolId:'0',name:'Valley',w:16,l:1},{schoolId:2,name:'Coast',w:14,l:2}],awards:structuredClone(awards)}],
  coachArchive:[{id:'old',name:'Old coach',seasons:[{role:'Head Coach',schoolId:0,schoolName:'Valley',year:2032,conferenceTitle:true,coachOfYear:true}]}],
  gameArchive:[game('nc','National Championship'),game('cc','Lakes Championship'),game('early','Semifinal')]};
}
const museum=(u,t=u.teams[0])=>makeTrophyCase({getUniverse:()=>u}).museum(t);

test('a title stays with the historical program, opponents, coach and awards after names swap',()=>{
 const u=dynasty(),before=JSON.stringify(u),{summary,seasons}=museum(u);
 assert.deepEqual(summary.national,[2032]);
 assert.deepEqual(summary.coachOfYear,[2032]);
 assert.deepEqual(summary.awards.map(a=>a.player),['Old coach','Q']);
 assert.equal(seasons.length,1);
 const [s]=seasons;
 assert.equal(s.record,'16-1');
 assert.equal(s.school,'Valley');
 assert.deepEqual(s.coach,{id:'old',name:'Old coach'});
 assert.deepEqual(s.awards.map(a=>a.playerId),['qb']);
 assert.deepEqual(s.games.map(g=>[g.id,g.opponent.id,g.us,g.them]),[['nc',2,28,21],['cc',2,28,21]]);
 const other=museum(u,u.teams[1]);
 assert.deepEqual(other.summary.national,[]);
 assert.deepEqual(other.summary.awards.map(a=>a.playerId),['wr']);
 assert.equal(JSON.stringify(u),before);
});

test('partial history never credits a recycled name or overrides explicit ownership',()=>{
 const u=dynasty(),h=u.history[0];
 h.records=h.records.slice(0,1);h.championId=2;
 delete u.awards;
 assert.deepEqual(museum(u).summary.national,[]);
 const other=museum(u,u.teams[1]).summary;
 assert.deepEqual(other.national,[2032]);
 assert.deepEqual(other.awards.map(a=>a.playerId),['wr']);
 const old={teams:[{name:'Solo',id:3}],history:[{type:'season',year:2028,champion:'Solo',championRecord:'14-0'}]};
 const [s]=museum(old).seasons;
 assert.equal(s.coach,null);
 assert.equal(s.record,'14-0');
 assert.equal(s.games[0].id,undefined);
});

test('bowls use the recorded game ID and winner, including older name-only events',()=>{
 const u=dynasty();
 u.events=[{type:'BOWL_RESULT',season:2032,metadata:{winner:'Valley',label:'Sun Bowl'},gameIds:['b2']},
  {type:'BOWL_RESULT',season:2032,metadata:{winner:'Valley',winnerId:2,label:'Ice Bowl'}}];
 u.gameArchive.push(game('b1','Sun Bowl'),game('b2','Sun Bowl'));
 assert.deepEqual(museum(u).summary.bowls,[{year:2032,label:'Sun Bowl'}]);
 assert.equal(museum(u).seasons[0].games.at(-1).id,'b2');
 assert.deepEqual(museum(u,u.teams[1]).summary.bowls,[{year:2032,label:'Ice Bowl'}]);
 u.events[0].gameIds=['missing'];
 assert.equal(museum(u).seasons[0].games.at(-1).id,undefined);
});

test('wrong schools, losses, non-finals, ambiguity and missing scores leave a title unlinked',()=>{
 const u=dynasty();
 u.gameArchive=[{away:{id:5,name:'Valley'}},{home:{id:9,name:'Coast'}},{score:{home:10,away:3}},{final:false},{score:null},{season:2071}]
  .map((extra,i)=>game('bad'+i,'National Championship',extra));
 const result=()=>museum(u).seasons[0].games[0];
 assert.deepEqual(result(),{kind:'national',label:'National Championship',opponent:{id:2,name:'Coast'}});
 u.gameArchive.push(game('1','National Championship'),game('2','National Championship'));
 assert.equal(result().id,undefined);
});

test('a pending conference title appears once before and after review, retaining undated titles',()=>{
 const t={id:5,name:'Home',w:11,l:2,allTimeRecord:{confTitles:3},staff:{HC:{id:'c',name:'Coach'}}};
 const u={year:2030,teams:[t],confChamps:[5],phase:'bowlReady',gameArchive:[game('cc','Coastal Championship',{season:2030,away:t})]};
 assert.deepEqual(museum(u).summary.conference,{total:4,years:[2030]});
 assert.equal(museum(u).seasons[0].games[0].id,'cc');
 u.offseason={completed:['review']};t.allTimeRecord.confTitles++;
 assert.deepEqual(museum(u).summary.conference,{total:4,years:[2030]});
});

test('all winning seasons stay reachable across decades with no deferred reads',()=>{
 const u=dynasty();
 u.history=Array.from({length:46},(_,i)=>({type:'season',year:2027+i,championId:0,champion:'Valley'}));
 Object.defineProperty(u,'gameArchive',{get:()=>assert.fail('archive touched')});
 const m=makeTrophyCase({getUniverse:()=>u,gamesDeferred:()=>true}).museum(u.teams[0]);
 assert.equal(m.gamesDeferred,true);
 assert.equal(m.seasons.length,46);
 assert.equal(m.seasons.at(-1).year,2027);
 assert.ok(m.seasons.every(s=>s.games[0].id==null));
});

// Exercise the browser bridge without requiring a browser, storage or a second simulation.
function bridge(){
 const u=dynasty(),load={isConnected:true},status={},host={isConnected:true,querySelector:q=>q==='[data-tc-load]'?load:q==='.tc-status'?status:null,querySelectorAll:()=>[]};
 let team=u.teams[0],resolve,reads=0,deferred=true;
 const ctx={universe:u,TAB_RENDERERS:{program(){}},$:()=>host,selected:()=>team,Math:Object.create(Math),
  coachById:()=>null,findPlayer:()=>null,archiveIsDeferred:()=>false,gamesAreDeferred:()=>deferred,
  ensureGamesLoaded:()=>{reads++;return new Promise(done=>{resolve=()=>{deferred=false;done()}})}};
 ctx.Math.random=()=>assert.fail('unexpected random draw');
 vm.runInNewContext(fs.readFileSync(require.resolve('../trophy-case.js'),'utf8'),ctx);
 ctx.TAB_RENDERERS.program();
 return {ctx,host,load,reads:()=>reads,finish:()=>resolve(),switchTeam:()=>{team=u.teams[1]}};
}
test('lost careers are plain text, game archive loads only on request and refreshes links',async()=>{
 const b=bridge();
 assert.equal(b.reads(),0);
 assert.match(b.host.innerHTML,/Old coach/);
 assert.doesNotMatch(b.host.innerHTML,/data-tc-(coach|player|game)=/);
 const loading=b.load.onclick();assert.equal(b.reads(),1);b.finish();await loading;
 assert.match(b.host.innerHTML,/data-tc-game="nc"/);
});
test('a slow archive request cannot render into a different universe or school',async()=>{
 for(const change of [b=>b.switchTeam(),b=>{b.ctx.universe=dynasty()}]){
  const b=bridge(),loading=b.load.onclick();change(b);b.host.innerHTML='other';b.finish();await loading;
  assert.equal(b.host.innerHTML,'other');
 }
});

test('top-ten IDs and old coach rows protect name-only awards when the standings are lost',()=>{
 const u=dynasty(),h=u.history[0];
 delete h.records;delete h.runnerUp;delete h.runnerUpId;
 h.top10=[{schoolId:0,name:'Valley'}];
 u.gameArchive[0].home={name:'Coast'};
 assert.deepEqual(museum(u,u.teams[1]).summary.awards.map(a=>a.playerId),['wr']);
 assert.equal(museum(u,u.teams[1]).summary.national.length,0);
 delete h.top10;
 assert.deepEqual(museum(u,u.teams[1]).summary.awards.map(a=>a.playerId),['wr']);
});

test('a real engine result keeps its game and school IDs across a rename',async()=>{
 const {loadEngine}=require('../tools/harness.js');
 const e=loadEngine({seed:5242,fullRuntime:true});
 await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const u=e.universe,[home,away]=u.teams;
 const final=e.gameSim(home,away,true,false,{week:17,label:'National Championship'});
 const winner=e.T(final.winner),other=winner===away?home:away;
 u.history=[{type:'season',year:u.year,championId:winner.id,champion:winner.name,runnerUp:other.name,runnerUpId:other.id,
  records:[winner,other].map(t=>({schoolId:t.id,name:t.name,w:t.w,l:t.l}))}];
 const oldName=winner.name;
 winner.name='Renamed School';
 const before=JSON.stringify([u.history,u.rng,u.gameArchive]);
 const [s]=globalThis.DynastyTrophyCase.museum(winner).seasons;
 assert.equal(s.school,oldName);
 assert.equal(s.games[0].opponent.id,other.id);
 assert.equal(s.games[0].id,final.gameId);
 assert.equal(s.coach.id,winner.staff.HC.id);
 assert.equal(JSON.stringify([u.history,u.rng,u.gameArchive]),before);
});

test('the school opens its Program overview and opponents use the read-only team preview',()=>{
 const {ctx,host}=bridge(),calls=[],home={dataset:{tcTeam:'0'}},away={dataset:{tcOpponent:'2'}};
 ctx.DynastyEncyclopedia={open:row=>calls.push([row.kind,row.id,row.name])};
 ctx.notebookJump=id=>calls.push(id);
 host.querySelectorAll=q=>q.includes('[data-tc-team]')?[home,away]:[];
 ctx.TAB_RENDERERS.program();
 home.onclick();away.onclick();
 assert.deepEqual(calls,[['team',0,'Coast'],'programHeritage',['team',2,'Valley']]);
});

test('school records use the correct side of completed games, original names and earliest ties',()=>{
 const u=dynasty(),stats={passYds:310,recYds:0,sacks:1.5};
 const lines={home:[{id:1,name:'Other',stats:{passYds:999}}],away:[{id:0,name:'Name <unsafe>',pos:'QB',stats}]};
 u.gameArchive=[game('second','Final',{week:6,playerStats:lines}),game('first','Week 4',{week:4,playerStats:lines}),
  game('pending','Pending',{week:8,final:false,playerStats:{away:[{id:1,name:'Z',stats:{rushYds:350}}]}}),
  game('spoof','Other',{week:9,away:{id:4,name:'Valley'},playerStats:{away:[{id:3,name:'Z',stats:{recYds:999}}]}})];
 const before=JSON.stringify(u),records=museum(u).records;
 assert.equal(records.length,2);
 assert.deepEqual(records.map(x=>[x.key,x.value,x.gameId,x.ties]),[['passYds',310,'first',1],['sacks',1.5,'first',1]]);
 assert.equal(records[0].school,'Valley');assert.equal(records[0].playerId,0);
 assert.deepEqual(makeTrophyCase({getUniverse:()=>u,gamesDeferred:()=>true}).museum(u.teams[0]).records,[]);
 assert.equal(JSON.stringify(u),before);
});
