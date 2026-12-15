// Development-only Game Lab bridge for the clock-aware v2 engine, real-player attribution and transactional dry run.
// Injected inside app.js's closure so it can consume the same real depth chart, roles and gameplan profiles.
let v2GameLabPreview=null;
function v2GameLabKey(g){return g?`${universe.year}:${g.week||universe.week+1}:${g.home}:${g.away}`:''}
function v2LabClone(value){return JSON.parse(JSON.stringify(value))}
// The forecast for a scheduled game: a pure function of the home program and the calendar, so it matches the
// weather the game is later played in and never draws from the gameplay random stream.
function v2ForecastFor(g){
  const api=globalThis.DynastyGameConditions,home=g?T(g.home):null;
  return api&&home?api.forGame({home,year:universe.year,week:g.week??universe.week+1}):null;
}
function v2ConditionsLine(conditions){
  const api=globalThis.DynastyGameConditions;
  return api&&conditions?api.describe(conditions):null;
}
function v2RosterStatChecksum(team){let n=0;for(const p of team?.roster||[])for(const v of Object.values(p.stats||{}))if(Number.isFinite(Number(v)))n+=Number(v);return n}
function v2LabIntegrity(g,home,away){return JSON.stringify({
  week:universe.week,phase:universe.phase,gameCounter:universe.gameCounter,
  archive:(universe.gameArchive||[]).length,events:(universe.events||[]).length,
  game:{played:!!g.played,gameId:g.gameId||null,score:g.score||null,winner:g.winner||null,detailed:!!g.detailed},
  home:{w:home.w,l:home.l,cw:home.cw,cl:home.cl,pf:home.pf,pa:home.pa,sos:home.sos,playerStats:v2RosterStatChecksum(home)},
  away:{w:away.w,l:away.l,cw:away.cw,cl:away.cl,pf:away.pf,pa:away.pa,sos:away.sos,playerStats:v2RosterStatChecksum(away)}
})}
function v2PlayerRef(p){return p?{id:p.id,name:p.name,pos:p.pos,speed:p.speed,power:p.power,technique:p.technique,iq:p.iq,composure:p.composure,trueNow:p.trueNow}:null}
function v2WeightedRefs(items){return(items||[]).filter(x=>x?.p).map(x=>({player:v2PlayerRef(x.p),weight:x.weight||1}))}
function v2AttributionContext(team){
  const qb=roleStarter(team,'QB1')||starter(team,'QB'),k=roleStarter(team,'K1')||starter(team,'K'),pu=roleStarter(team,'P1')||starter(team,'P');
  const ol=[...new Map(['LT','LG','C1','RG','RT'].map(id=>roleStarter(team,id)).filter(Boolean).map(p=>[p.id,p])).values()];
  return{teamName:team.name,cardRoster:team.roster,receivingUnit:['X','Z','SLOT','TE1'].map(id=>roleStarter(team,id)).filter(gameAvailable).map(p=>v2PlayerRef(p)),qb:v2PlayerRef(qb),rushers:v2WeightedRefs(rushingShares(team)),receivers:v2WeightedRefs(receivingShares(team)),defenders:v2WeightedRefs(defensiveShares(team)),offensiveLine:ol.map(p=>({player:v2PlayerRef(p),weight:1})),kicker:v2PlayerRef(k),punter:v2PlayerRef(pu),kickReturner:v2PlayerRef(roleStarter(team,'KR')),puntReturner:v2PlayerRef(roleStarter(team,'PR'))}
}
function v2StarterIds(team){
  const roles=['QB1','RB1','X','Z','SLOT','TE1','LT','LG','C1','RG','RT','RUSH','SETEDGE','NT','3TECH','MIKE','WILL','NICKEL','BCB','FCB','FS','BOXS'];
  return [...new Set(roles.map(id=>roleStarter(team,id)).filter(Boolean).map(p=>p.id))];
}
function ensureV2GameLabHost(){
  let host=document.querySelector('#v2ShadowLab');
  if(host)return host;
  const section=document.querySelector('#gamelab');if(!section)return null;
  host=document.createElement('div');host.id='v2ShadowLab';host.className='card v2-lab-card';section.appendChild(host);return host;
}
function runV2GameLabShadow(){
  const g=findUserGame();if(!g){setStatus('No unsimulated user game is available for the v2 shadow preview.');return}
  const api=globalThis.DynastyGameEngineV2Lab,actors=globalThis.DynastyGameEngineV2Attribution,tx=globalThis.DynastyGameEngineV2Transaction;
  if(!api||!actors||!tx){setStatus('Game Engine 2 development modules are unavailable in this build.');return}
  const home=T(g.home),away=T(g.away);if(!home||!away)return;
  const before=v2LabIntegrity(g,home,away),hc=v2LabClone(home),ac=v2LabClone(away);
  // Match live kickoff profile measurement, but charge gameplan wear only to clones.
  applyGameplanWear(hc,ac.name);applyGameplanWear(ac,hc.name);
  const homeProfile=gameProfiles(hc,ac.name),awayProfile=gameProfiles(ac,hc.name),key=v2GameLabKey(g);
  const preview=api.simulate({
    gameId:`v0101-shadow-${key}`,
    seed:`v0101-shadow-${key}`,
    home,away,homeProfile,awayProfile,
    homeFieldRating:homeFieldFor(home),
    year:universe.year,week:g.week??universe.week+1
  });
  const attribution=actors.attributeGame(preview.state,{home:v2AttributionContext(hc),away:v2AttributionContext(ac)});
  actors.attachEventSummary(attribution,preview.summary);preview.attribution=attribution;
  const candidate=tx.buildCandidate({
    state:preview.state,attribution,homeTeam:hc,awayTeam:ac,
    starterIds:{home:v2StarterIds(hc),away:v2StarterIds(ac)},
    meta:{season:universe.year,week:g.week??universe.week+1,phase:universe.phase,label:'Regular season',venue:`${home.name} · ${home.city||''}`},
    conference:g.conf??home.conference===away.conference,
    homeOpponentOverall:awayProfile.overall,awayOpponentOverall:homeProfile.overall
  });
  preview.transactionProof=tx.dryRunTransaction({candidate,homeTeam:hc,awayTeam:ac,homeGameplan:gameplanSnapshot(hc,ac.name),awayGameplan:gameplanSnapshot(ac,hc.name)});
  const after=v2LabIntegrity(g,home,away);
  if(after!==before)throw new Error('V2 shadow preview mutated live dynasty state.');
  v2GameLabPreview={key,...preview};renderV2GameLabPanel();
}
function v2Line(label,line,text){return`<div class="lineitem"><span>${label}</span><strong>${line?`${gameEscape(line.name)} · ${text(line.stats)}`:'—'}</strong></div>`}
function v2AttributionHTML(preview){
  const a=preview?.attribution;if(!a)return'';const actors=globalThis.DynastyGameEngineV2Attribution;
  return`<div class="v2-event-head"><strong>Real-player shadow box</strong><span class="small muted">Reconciled to v2 team totals · no stats recorded</span></div><div class="two-col">${['away','home'].map(side=>{const l=actors.leaders(a,side),name=preview.state?.[side]?.name||side;return`<div class="v2-leader-card"><strong>${gameEscape(name)}</strong>${v2Line('Passing',l.passer,s=>`${s.passComp}/${s.passAtt}, ${s.passYds} YDS, ${s.passTD} TD, ${s.int} INT`)}${v2Line('Rushing',l.rusher,s=>`${s.rushAtt} CAR, ${s.rushYds} YDS, ${s.rushTD} TD`)}${v2Line('Receiving',l.receiver,s=>`${s.receptions}/${s.targets}, ${s.recYds} YDS, ${s.recTD} TD`)}${v2Line('Defense',l.defender,s=>`${s.tackles} TKL, ${s.sacks} SACK, ${s.intDef} INT`)}</div>`}).join('')}</div>`
}
function v2TransactionHTML(preview){
  const proof=preview?.transactionProof;if(!proof)return'';
  return`<div class="v2-transaction-proof"><div><strong>Archive transaction dry run: PASS</strong><div class="small muted">The v2 result was applied to cloned team/player state and validated against the existing game archive contract.</div></div><div class="v2-proof-records"><span>${gameEscape(proof.applied.awayRecord)}</span><span>·</span><span>${gameEscape(proof.applied.homeRecord)}</span></div></div>`
}
function renderV2GameLabPanel(){
  const host=ensureV2GameLabHost();if(!host)return;
  const api=globalThis.DynastyGameEngineV2Lab,g=findUserGame(),key=v2GameLabKey(g);
  if(v2GameLabPreview&&v2GameLabPreview.key!==key)v2GameLabPreview=null;
  const disabled=!g||!api||!globalThis.DynastyGameEngineV2Attribution||!globalThis.DynastyGameEngineV2Transaction;
  host.innerHTML=`<div class="section-head v2-lab-head"><div><div class="eyebrow">V0.10.1 DEVELOPMENT PREVIEW</div><h3>Game Engine 2 Shadow</h3><div class="muted">Clock-aware football, real-player attribution and archive transaction validation — nothing is recorded.</div></div><button type="button" data-v2-shadow-run ${disabled?'disabled':''}>${v2GameLabPreview?'Replay Same Seed':'Run Shadow Preview'}</button></div>${api?api.summaryHTML(v2GameLabPreview):'<div class="muted">V2 Lab module unavailable.</div>'}${v2TransactionHTML(v2GameLabPreview)}${v2AttributionHTML(v2GameLabPreview)}<div class="v2-shadow-safety"><strong>Shadow only.</strong> Standings, roster statistics, the scheduled game and browser save are untouched.</div>${v2GameLabPreview?`<div class="v2-event-head"><strong>Clock-aware event stream</strong><span class="small muted">Newest first · deterministic seed</span></div><div class="v2-event-feed">${api.eventsHTML(v2GameLabPreview,160)}</div>`:''}`;
  const button=host.querySelector('[data-v2-shadow-run]');if(button)button.onclick=()=>{try{runV2GameLabShadow()}catch(err){console.error(err);setStatus(`V2 shadow preview stopped: ${err.message||err}`)}};
}
extendRender('gamelab',()=>renderV2GameLabPanel());
globalThis.DynastyGameEngineV2LabBridge={runShadow:runV2GameLabShadow,getPreview:()=>v2GameLabPreview,render:renderV2GameLabPanel,contextForTeam:v2AttributionContext,starterIds:v2StarterIds};
