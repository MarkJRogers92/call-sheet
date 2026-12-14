// Deterministic, headless season matrix. One JSON line per season and summary.
// Usage: SEED=7 SEASONS=20 TEAM='Chicago Metropolitan' node tools/dynasty-matrix.js
const { loadEngine } = require('./harness.js');
const seed = Number(process.env.SEED ?? 7), seasons = Number(process.env.SEASONS ?? 12);
const initialTeam = process.env.TEAM || 'Chicago Metropolitan';
const fullRuntime = process.env.FULL_RUNTIME === '1';
if (!Number.isInteger(seed) || !Number.isInteger(seasons) || seasons < 1 || seasons > 100 || !initialTeam) throw new Error('SEED must be an integer and SEASONS an integer from 1 to 100.');
const mean = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : null;
const quantile = (a,q) => { const s=a.filter(Number.isFinite).sort((x,y)=>x-y); return s.length?s[Math.min(s.length-1,Math.floor((s.length-1)*q))]:null; };
const stats = a => ({n:a.length,mean:mean(a),p50:quantile(a,.5),p90:quantile(a,.9),p99:quantile(a,.99),max:a.length?Math.max(...a):null});
const bins=a=>a.reduce((h,x)=>{h[x]=(h[x]||0)+1;return h},{});
let teamName=initialTeam; const records = [];
(async()=>{
 const loadStart=process.hrtime.bigint(), e=loadEngine({seed,fullRuntime}), loadMs=Number(process.hrtime.bigint()-loadStart)/1e6;
 await e.loadSchools(); e.setUserTeam(teamName); e.initUniverse(); e.universe.gameArchive ||= [];
 if(!e.universe.teams.some(t=>t.name===teamName)) throw new Error(`Unknown TEAM ${teamName}`);
 for(let i=0;i<seasons;i++) {
  const startYear=e.universe.year, startArchive=e.universe.gameArchive?.length||0, recruits=e.universe.recruits.slice(),seasonTeam=teamName;
  const prestigeById=new Map(e.universe.teams.map(t=>[t.id,t.prestige]));
  const before=new Map(e.universe.teams.map(t=>[t.id,{players:t.roster.map(p=>[p.id,p.trueNow]),hc:t.staff?.HC?.id}]));
  const t0=process.hrtime.bigint(); let weeks=0; const weekMs=[];
  while(e.universe.phase==='regular' && weeks<40) { e.delegateWeeklyDecisions?.(e.universe.teams.find(t=>t.name===teamName)); const prev=e.universe.week, wt=process.hrtime.bigint(); e.simWeek(true); if(e.universe.week===prev) break; weeks++; weekMs.push(Number(process.hrtime.bigint()-wt)/1e6); }
  if(e.universe.phase!=='confReady') throw new Error(`Season ${startYear} stalled after ${weeks} weeks (phase=${e.universe.phase}, week=${e.universe.week}).`);
  const advMs=Number(process.hrtime.bigint()-t0)/1e6;
  e.simConferenceChampionships(); e.simPlayoff(); e.runSpringCamp(); e.runFallCamp(); e.runOffseason();
  let careerChanges=0; while(e.hasPendingCareerChoice()) { if(++careerChanges>20) throw new Error('Career choice loop exceeded 20 moves'); const o=e.universe.jobOffers[0],r=o&&e.acceptPost(o.schoolId); if(!r?.ok) throw new Error(`Career choice stalled: ${r?.reason||'no offer'}`); teamName=r.team.name; e.setUserTeam(teamName); e.runSpringCamp();e.runFallCamp();e.runOffseason(); }
  if(e.universe.year!==startYear+1||weeks!==12)throw Error('Incomplete season '+startYear);
  const u=e.universe, games=u.gameArchive.slice(startArchive), points=[],margins=[],poss=[],turnovers=[],fourth=[],position={},surprises=[];
  if(games.length<720||games.some(g=>g.season!==startYear))throw Error('Archive boundary mismatch for '+startYear);
  for(const g of games){ for(const side of ['home','away']){ const ts=g.teamStats?.[side]||{}, score=g.score?.[side]; if(Number.isFinite(score))points.push(score); if(Number.isFinite(ts.turnovers))turnovers.push(ts.turnovers); if(Number.isFinite(ts.plays))poss.push(ts.plays); if(Number.isFinite(ts.fourthDownAtt))fourth.push(ts.fourthDownAtt); }
   if(Number.isFinite(g.score?.home)&&Number.isFinite(g.score?.away))margins.push(Math.abs(g.score.home-g.score.away));
   const hi=prestigeById.get(g.home?.id),ai=prestigeById.get(g.away?.id); if(Number.isFinite(hi)&&Number.isFinite(ai)&&hi!==ai&&Number.isFinite(g.score?.home)&&Number.isFinite(g.score?.away)){ const favored=hi>ai?'home':'away',dog=favored==='home'?'away':'home'; if(g.score[dog]>g.score[favored])surprises.push(g.id); }
   for(const side of ['home','away'])for(const p of g.playerStats?.[side]||[]){const pos=p.pos||'unknown',s=p.stats||{};position[pos]??={players:0,passingYards:0,rushingYards:0,receivingYards:0};position[pos].players++;position[pos].passingYards+=s.passYds||0;position[pos].rushingYards+=s.rushYds||0;position[pos].receivingYards+=s.recYds||0;}
  }
  const delta=[], oldOwner=new Map(),newOwner=new Map();for(const t of u.teams){for(const [id,rating] of before.get(t.id)?.players||[]){oldOwner.set(id,t.id);const p=t.roster.find(x=>x.id===id);if(p&&Number.isFinite(p.trueNow)&&Number.isFinite(rating))delta.push(p.trueNow-rating);}for(const p of t.roster)newOwner.set(p.id,t.id)}
  const stableIdTransfers=[...oldOwner].filter(([id,owner])=>newOwner.has(id)&&newOwner.get(id)!==owner).length;
  const staffChanges=u.teams.filter(t=>before.get(t.id)?.hc!=null&&t.staff?.HC?.id!==before.get(t.id).hc).length;
  const counts={},blue={};
  for(const r of recruits)if(r.committed){counts[r.committed]=(counts[r.committed]||0)+1;if(r.stars>=4)blue[r.committed]=(blue[r.committed]||0)+1}
  const blueCount=Object.values(blue).reduce((a,b)=>a+b,0);
  const mobility=u.teams.map(t=>[t.id,t.prestige,prestigeById.get(t.id)]);
  // Season history is newest-first. Resolve by year even if future formats reorder it.
  const title=u.history.find(h=>h.year===startYear&&h.type==='season'&&h.champion);
  if(!title)throw Error('Missing national champion for '+startYear);
  const season={type:'season',seed,team:seasonTeam,year:startYear,weeks,games:games.length,weeklyAdvanceMs:stats(weekMs),weeklySamplesMs:weekMs.map(x=>+x.toFixed(2)),seasonAdvanceMs:+advMs.toFixed(2),loadMs:+loadMs.toFixed(2),scores:stats(points),margins:stats(margins),gamesWith100PointTeam:games.filter(g=>Math.max(g.score?.home||0,g.score?.away||0)>=100).length,gamesWith100PointMargin:margins.filter(x=>x>=100).length,playsPerTeam:stats(poss),hist:{scores:bins(points),margins:bins(margins),turnovers:bins(turnovers),plays:bins(poss),growth:bins(delta)},largest:games.slice().sort((a,b)=>Math.max(b.score.home,b.score.away)-Math.max(a.score.home,a.score.away)).slice(0,3).map(g=>[g.id,g.home.name,g.away.name,g.score.home,g.score.away]),turnoversPerTeamGame:stats(turnovers),fourthDownAttemptsPerTeamGame:stats(fourth),upsets:{count:surprises.length,definition:'lower-prestige team wins; preseason prestige is matched by stable team ID.',gameIds:surprises.slice(0,10)},positions:position,transfers:stableIdTransfers,mobility,blueCount,topFiveBlueShare:Object.values(blue).sort((a,b)=>b-a).slice(0,5).reduce((a,b)=>a+b,0)/(blueCount||1),rosterProgression:stats(delta),headCoachesChanged:staffChanges,recruitingCommitments:Object.values(counts).reduce((a,b)=>a+b,0),topProgramCommitShare:Math.max(0,...Object.values(counts))/(Object.values(counts).reduce((a,b)=>a+b,0)||1),champion:title.champion,championId:title.championId,careerChanges,saveBytes:Buffer.byteLength(JSON.stringify({universe:u})),fullRuntime};
  records.push(season); console.log(JSON.stringify(season));
 }
 const all=records.map(r=>r.champion).filter(Boolean), dist={};for(const c of all)dist[c]=(dist[c]||0)+1;
 console.log(JSON.stringify({type:'summary',seed,team:teamName,seasons:records.length,loadMs:+loadMs.toFixed(2),weeklyAdvanceMs:stats(records.flatMap(r=>r.weeklySamplesMs)),titleDistribution:dist,titleHHI:Object.values(dist).reduce((a,n)=>a+(n/all.length)**2,0),notes:{plays:'Archived team plays only. Quick simulations have no drives.',fourthDownAttempts:'Unavailable in legacy archive teamStats; field not recorded.',upsets:'Win by a team with strictly lower starting prestige; prestige is matched by stable team ID.',positions:'Archived incremental player stats aggregated by listed position.',staffChanges:'HC changes compare stable IDs at each season boundary.',saveBytes:'JSON universe snapshot estimate; excludes browser compression/deferred IndexedDB archive.',fullRuntime:fullRuntime?'Extensions loaded; cards are not auto-enabled by this harness.':'legacy standard simulation.'}}));
})().catch(err=>{console.error(err.stack||err);process.exitCode=1});
