(function(root,factory){
  const rngApi=(typeof module==='object'&&module.exports)?require('./rng.js'):root.DynastyRng;
  const api=factory(rngApi);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DynastyGameEngineV2Attribution=api;
})(typeof window==='object'?window:globalThis,function(DynastyRng){
'use strict';
if(!DynastyRng)throw new Error('Game Engine 2 attribution requires DynastyRng.');

const VERSION=1;
const other=side=>side==='home'?'away':'home';
const statKeys=[
  'games','starts','snaps','passAtt','passComp','passYds','passTD','int','sacksTaken',
  'rushAtt','rushYds','rushTD','fumbles','targets','receptions','recYds','recTD','drops','yac',
  'tackles','tfl','sacks','pressures','intDef','passBreakups','forcedFumbles',
  'sacksAllowed','pressuresAllowed','penalties','fgMade','fgAtt','punts','puntYds',
  'returns','returnYds','returnTD'
];

function blankStats(){
  const out={};
  for(const k of statKeys)out[k]=0;
  return out;
}
function blankTeam(points=0){
  return {
    points,plays:0,firstDowns:0,
    passAtt:0,passComp:0,passYds:0,passTD:0,int:0,sacksTaken:0,
    rushAtt:0,rushYds:0,rushTD:0,fumblesLost:0,turnovers:0,
    recYds:0,recTD:0,fgMade:0,fgAtt:0,punts:0,puntYds:0,
    pressures:0,penalties:0,penaltyYds:0,returns:0,returnYds:0,returnTD:0
  };
}
function playerRef(p){
  if(!p)return null;
  const base=Number(p.trueNow)||70;
  return {
    id:p.id,name:String(p.name||'Player'),pos:String(p.pos||''),
    speed:Number(p.speed)||base,power:Number(p.power)||base,technique:Number(p.technique)||base,
    iq:Number(p.iq)||base,composure:Number(p.composure)||base,trueNow:base
  };
}
function normalizeList(list){
  return (list||[])
    .map(x=>({player:playerRef(x.player||x.p||x),weight:Math.max(.001,Number(x.weight)||1)}))
    .filter(x=>x.player&&x.player.id!=null);
}
function normalizeContext(ctx={},cardGame=false){
  return {
    cardRoster:cardGame?new Map((ctx.cardRoster||[]).filter(Boolean).map(p=>[String(p.id),playerRef(p)])):null,
    qb:playerRef(ctx.qb),
    receivingUnit:(ctx.receivingUnit||[]).map(playerRef).filter(Boolean),
    rushers:normalizeList(ctx.rushers),
    receivers:normalizeList(ctx.receivers),
    defenders:normalizeList(ctx.defenders),
    offensiveLine:normalizeList(ctx.offensiveLine),
    kicker:playerRef(ctx.kicker),
    punter:playerRef(ctx.punter),
    kickReturner:playerRef(ctx.kickReturner),
    puntReturner:playerRef(ctx.puntReturner),
    teamName:String(ctx.teamName||'Team')
  };
}
function ensureLine(lines,p){
  if(!p)return null;
  let line=lines.get(p.id);
  if(!line){
    line={id:p.id,name:p.name,pos:p.pos,stats:blankStats()};
    lines.set(p.id,line);
  }
  return line;
}
function weightedPick(list,rng,kind='base'){
  const filtered=(list||[]).filter(x=>x?.player);
  if(!filtered.length)return null;
  const skill=p=>{
    if(kind==='rush')return p.technique*.45+p.speed*.35+p.power*.20;
    if(kind==='takeaway')return p.iq*.40+p.technique*.35+p.speed*.25;
    if(kind==='tackle')return p.iq*.50+p.technique*.50;
    if(kind==='coverage')return p.technique*.50+p.speed*.30+p.iq*.20;
    if(kind==='receive')return p.technique*.45+p.speed*.30+p.iq*.15+p.composure*.10;
    if(kind==='carry')return p.speed*.35+p.power*.35+p.iq*.15+p.composure*.15;
    if(kind==='protect')return Math.max(10,110-p.technique);
    return 100;
  };
  const weights=filtered.map(x=>Math.max(.001,x.weight*Math.max(1,skill(x.player))));
  const total=weights.reduce((a,b)=>a+b,0);
  let roll=rng.next()*total;
  for(let i=0;i<filtered.length;i++){
    roll-=weights[i];
    if(roll<=0)return filtered[i].player;
  }
  return filtered.at(-1).player;
}
// Call Sheet fork: a card-battle play names who actually played it (event.card.actors, Dynasty Lab player ids).
// When it does, those players get the credit; every other game is attributed exactly as before.
function cardActor(result,side,e,key){
  const id=e?.card?.actors?.[key];if(id==null)return null;
  const c=result.contexts[side];
  const named=c.cardRoster?.get(String(id));if(named)return named;
  for(const p of [c.qb,...c.rushers.map(x=>x.player),...c.receivers.map(x=>x.player),...c.defenders.map(x=>x.player),...c.offensiveLine.map(x=>x.player)])if(p&&String(p.id)===String(id))return p;
  return null;
}
function addTackle(result,defSide,evt,rng,{sack=false}={}){
  const ctx=result.contexts[defSide];
  const p=cardActor(result,defSide,evt,sack?'sacker':'tackler')||weightedPick(ctx.defenders,rng,sack?'rush':'tackle');
  if(!p)return null;
  const line=ensureLine(result.lines[defSide],p);
  line.stats.tackles++;
  if(sack){
    line.stats.sacks++;
    line.stats.tfl++;
    line.stats.pressures++;
    result.teamStats[other(defSide)].pressures++;
  }else if((Number(evt.yards)||0)<0){
    line.stats.tfl++;
  }
  return p;
}
function addProtectionBlame(result,offSide,e,rng){
  const ctx=result.contexts[offSide],ids=e?.card?.actors?.blockers;
  // A card protection duel can be shared, or belong to a TE/RB. Split its one
  // sack allowed rather than inventing an individual loss elsewhere on the line.
  // Trust the on-field assignment, not nominal position (a WR may be playing TE).
  const candidates=[...ctx.offensiveLine,...ctx.receivers,...ctx.rushers].map(x=>x.player);
  const blockers=Array.isArray(ids)?[...new Set(ids.map(String))].map(id=>ctx.cardRoster?.get(id)||candidates.find(p=>String(p.id)===id)).filter(Boolean):[];
  if(!blockers.length){const p=weightedPick(ctx.offensiveLine,rng,'protect');if(p)blockers.push(p)}
  for(const p of blockers){
    const line=ensureLine(result.lines[offSide],p);
    line.stats.sacksAllowed+=1/blockers.length;
    line.stats.pressuresAllowed+=1/blockers.length;
  }
}
function addSnapToLine(result,offSide){
  for(const x of result.contexts[offSide].offensiveLine){
    ensureLine(result.lines[offSide],x.player).stats.snaps++;
  }
}
// Per-play actors for replays: ids only, keyed by event seq. Recording them draws no random
// numbers, so stat lines are identical with or without this map.
function noteActors(result,e,actors){
  if(!Number.isFinite(e?.seq))return;
  const row={};
  for(const [key,p] of Object.entries(actors))if(p&&p.id!=null)row[key]=p.id;
  // Merge: a punt records both the punter and the returner on the same play.
  result.playActors[e.seq]={...(result.playActors[e.seq]||{}),...row};
}
// A hurry that stops short of a sack: the rusher is credited with a pressure and the line with one allowed.
function addPressure(result,offSide,def,e,rng){
  const rusher=weightedPick(result.contexts[def].defenders,rng,'rush');
  if(!rusher)return null;
  ensureLine(result.lines[def],rusher).stats.pressures++;
  result.teamStats[offSide].pressures++;
  const blocker=weightedPick(result.contexts[offSide].offensiveLine,rng,'protect');
  if(blocker)ensureLine(result.lines[offSide],blocker).stats.pressuresAllowed++;
  return rusher;
}
// Who takes the flag: linemen for most offensive fouls, the quarterback for delay, defenders by the foul.
function attributePenalty(result,e,rng){
  const against=e.against;if(against!=='home'&&against!=='away')return;
  const ctx=result.contexts[against],team=result.teamStats[against],yards=Number(e.yards)||0;
  let p=null;
  if(against===e.team){
    p=e.kind==='delay'&&ctx.qb?ctx.qb:weightedPick(ctx.offensiveLine,rng,'protect');
  }else{
    const only=positions=>{const list=ctx.defenders.filter(x=>positions.includes(x.player.pos));return list.length?list:ctx.defenders};
    if(e.kind==='interference'||e.kind==='holding_def')p=weightedPick(only(['CB','S','LB']),rng,'coverage');
    else if(e.kind==='offside'||e.kind==='encroachment'||e.kind==='roughing')p=weightedPick(only(['EDGE','DT','LB']),rng,'rush');
    else p=weightedPick(ctx.defenders,rng,'tackle');
  }
  team.penalties++;team.penaltyYds+=yards;
  if(p)ensureLine(result.lines[against],p).stats.penalties++;
  noteActors(result,e,{pn:p});
}
// A kick or punt return: the returner is the depth chart's KR or PR, falling back to a receiver or rusher.
function creditReturn(result,side,e,rng,kind){
  const ctx=result.contexts[side],team=result.teamStats[side];
  const preferred=kind==='kick'?ctx.kickReturner:ctx.puntReturner;
  const p=preferred||weightedPick(ctx.receivers,rng,'carry')||weightedPick(ctx.rushers,rng,'carry');
  const yards=Number(e.ret)||0;
  if(yards>0||e.td){
    team.returns++;team.returnYds+=yards;
    if(p){const line=ensureLine(result.lines[side],p);line.stats.returns++;line.stats.returnYds+=yards;if(e.td){line.stats.returnTD++}}
    if(e.td)team.returnTD++;
  }
  if(p)noteActors(result,e,{rt:p});
  result.lastPlay[side]=null;
}
// One participation record per real scrimmage event. A target is never a proxy for a snap.
// The profile engine dresses its base unit and substitutes the actual targeted reserve.
function recordPersonnel(result,e,side,def){
  const ctx=result.contexts[side], units=e.card?.lineups, actors=result.playActors[e.seq]||{};
  const byId=(team,id)=>result.contexts[team].cardRoster?.get(String(id));
  let qb,receivers;
  if(units){
    const credit=(team,unit)=>{
      const ids=[...new Set(Object.values(unit||{}))].filter(id=>byId(team,id));
      for(const id of ids)ensureLine(result.lines[team],byId(team,id)).stats.snaps++;
      return ids;
    };
    const offense=credit(side,units.off), defense=credit(def,units.def);
    if(!result.missingLineups){
      result.openingLineups[side]??={};
      result.openingLineups[def]??={};
      result.openingLineups[side].off??=offense;
      result.openingLineups[def].def??=defense;
    }
    qb=byId(side,units.off?.QB);
    receivers=offense.map(id=>byId(side,id)).filter(p=>p.pos==='WR'||p.pos==='TE');
  }else if(e.card||!ctx.receivingUnit.length){
    // An old battle can resume with new lineups halfway through. Never call a later
    // substitute a starter. The transaction can still use the saved depth chart.
    if(e.card){result.missingLineups=true;result.openingLineups={}}
    return;
  }else{
    qb=ctx.qb;
    receivers=[...new Set(ctx.receivingUnit.map(p=>p.id))].map(id=>ctx.receivingUnit.find(p=>p.id===id));
    const reserve=ctx.receivers.find(x=>x.player.id===actors.tg)?.player;
    if(reserve&&['WR','TE'].includes(reserve.pos)&&!receivers.some(p=>p.id===reserve.id)){
      const i=receivers.findLastIndex(p=>p.pos===reserve.pos);
      if(i>=0)receivers[i]=reserve;else receivers.push(reserve);
    }
    for(const p of [qb,...receivers])if(p)ensureLine(result.lines[side],p).stats.snaps++;
  }
  const score=e.state?.score, late=e.state?.period>=4&&Math.abs((score?.home||0)-(score?.away||0))>=24;
  if(!qb)return;
  for(const p of receivers){
    const pairs=result.participation[side];
    let pair=pairs.find(x=>x.qb===qb.id&&x.id===p.id);
    if(!pair){pair={id:p.id,qb:qb.id,snaps:0,live:0,targets:0,catches:0};pairs.push(pair)}
    pair.snaps++;
    if(!late)pair.live++;
    if(!late&&String(actors.tg)===String(p.id)){pair.targets++;if(e.completed)pair.catches++}
  }
}
function eventIsSnap(e){
  return e.type==='scrimmage'||e.type==='interception'||e.type==='fumble';
}
function completedPass(result,side,def,e,rng,team,qb,q,target){
  const yards=Number(e.yards)||0;
  team.passComp++;
  team.passYds+=yards;
  team.recYds+=yards;
  q.stats.passComp++;
  q.stats.passYds+=yards;
  const r=ensureLine(result.lines[side],target);
  r.stats.receptions++;
  r.stats.recYds+=yards;
  r.stats.yac+=Math.max(0,Math.round(yards*.34));
  result.lastPlay[side]={type:'pass',qb,receiver:target};
  const tackler=e.state?.fieldPosition<100?addTackle(result,def,e,rng):null;
  noteActors(result,e,{qb,tg:target,tk:tackler});
}
function incompletePass(result,side,def,e,rng,qb,target){
  result.lastPlay[side]={type:'pass',qb,receiver:target};
  const dropped=rng.next()<.10;
  if(dropped)ensureLine(result.lines[side],target).stats.drops++;
  let breakup=null;
  if(rng.next()<.32){
    breakup=weightedPick(result.contexts[def].defenders,rng,'coverage');
    if(breakup)ensureLine(result.lines[def],breakup).stats.passBreakups++;
  }
  noteActors(result,e,{qb,tg:target,pb:breakup});
  if(dropped)result.playActors[e.seq].dr=1;
}
function attributeScrimmage(result,e,rng,side,def,team,ctx){
  const yards=Number(e.yards)||0;
  const kind=e.kind==='pass'?'pass':'rush';
  const from=e.from||{};
  if(Number.isFinite(from.distance)&&yards>=from.distance&&e.state?.fieldPosition<100)team.firstDowns++;

  if(kind==='pass'){
    const qb=cardActor(result,side,e,'qb')||ctx.qb||weightedPick(ctx.rushers,rng,'carry');
    if(!qb)throw new Error(`${side} has no quarterback attribution candidate.`);
    const q=ensureLine(result.lines[side],qb);

    if(e.sack){
      q.stats.sacksTaken++;
      q.stats.rushAtt++;
      q.stats.rushYds+=yards;
      team.sacksTaken++;
      team.rushAtt++;
      team.rushYds+=yards;
      const sacker=addTackle(result,def,e,rng,{sack:true});
      addProtectionBlame(result,side,e,rng);
      result.lastPlay[side]={type:'sack',rusher:qb,qb};
      noteActors(result,e,{qb,sb:sacker});
      return;
    }

    team.passAtt++;
    q.stats.passAtt++;
    const target=cardActor(result,side,e,'target')||weightedPick(ctx.receivers,rng,'receive');
    if(!target)throw new Error(`${side} has no receiving attribution candidate.`);
    ensureLine(result.lines[side],target).stats.targets++;

    if(e.completed)completedPass(result,side,def,e,rng,team,qb,q,target);
    else incompletePass(result,side,def,e,rng,qb,target);
    if(e.pressure){const rusher=addPressure(result,side,def,e,rng);if(rusher&&result.playActors[e.seq])result.playActors[e.seq].pr=rusher.id}
    return;
  }

  const runner=cardActor(result,side,e,'carrier')||(e.scramble&&ctx.qb)||weightedPick(ctx.rushers,rng,'carry')||ctx.qb;
  if(!runner)throw new Error(`${side} has no rushing attribution candidate.`);
  const r=ensureLine(result.lines[side],runner);
  r.stats.rushAtt++;
  r.stats.rushYds+=yards;
  team.rushAtt++;
  team.rushYds+=yards;
  result.lastPlay[side]={type:'rush',rusher:runner};
  const tackler=e.state?.fieldPosition<100?addTackle(result,def,e,rng):null;
  noteActors(result,e,{ca:runner,qb:ctx.qb,tk:tackler});
  if(e.pressure){const rusher=addPressure(result,side,def,e,rng);if(rusher&&result.playActors[e.seq])result.playActors[e.seq].pr=rusher.id}
}
function attributeInterception(result,e,rng,side,def,team,ctx){
  const qb=cardActor(result,side,e,'qb')||ctx.qb||weightedPick(ctx.rushers,rng,'carry');
  if(!qb)throw new Error(`${side} has no quarterback attribution candidate.`);
  const q=ensureLine(result.lines[side],qb);
  q.stats.passAtt++;
  q.stats.int++;
  team.passAtt++;
  team.int++;
  team.turnovers++;

  const target=cardActor(result,side,e,'target')||weightedPick(ctx.receivers,rng,'receive');
  if(!target)throw new Error(`${side} has no receiving attribution candidate.`);
  ensureLine(result.lines[side],target).stats.targets++;

  const dbs=result.contexts[def].defenders.filter(x=>['CB','S','LB'].includes(x.player.pos));
  const thief=cardActor(result,def,e,'interceptor')||weightedPick(dbs,rng,'takeaway')||weightedPick(result.contexts[def].defenders,rng,'takeaway');
  if(thief)ensureLine(result.lines[def],thief).stats.intDef++;
  result.lastPlay[side]={type:'interception',qb,receiver:target};
  noteActors(result,e,{qb,tg:target,ib:thief});
}
function attributeFumble(result,e,rng,side,def,team,ctx){
  const yards=Number(e.yards)||0;
  const isPass=e.kind==='pass';
  const runner=isPass?(cardActor(result,side,e,'qb')||ctx.qb||weightedPick(ctx.rushers,rng,'carry')):(cardActor(result,side,e,'carrier')||weightedPick(ctx.rushers,rng,'carry')||ctx.qb);
  if(!runner)throw new Error(`${side} has no fumble attribution candidate.`);
  const r=ensureLine(result.lines[side],runner);
  r.stats.fumbles++;
  r.stats.rushAtt++;
  r.stats.rushYds+=yards;
  team.rushAtt++;
  team.rushYds+=yards;
  team.fumblesLost++;
  team.turnovers++;
  if(isPass&&e.sack){
    r.stats.sacksTaken++;
    team.sacksTaken++;
    addProtectionBlame(result,side,e,rng);
  }
  const tackler=addTackle(result,def,e,rng,{sack:!!e.sack});
  if(tackler)ensureLine(result.lines[def],tackler).stats.forcedFumbles++;
  result.lastPlay[side]={type:'fumble',rusher:runner,qb:isPass?runner:null};
  noteActors(result,e,{ca:runner,qb:isPass?runner:ctx.qb,ff:tackler});
}
function attributeTouchdown(result,side,team){
  const last=result.lastPlay[side];
  if(last?.type==='pass'&&last.receiver){
    ensureLine(result.lines[side],last.qb).stats.passTD++;
    ensureLine(result.lines[side],last.receiver).stats.recTD++;
    team.passTD++;
    team.recTD++;
    return;
  }
  if(last?.rusher){
    ensureLine(result.lines[side],last.rusher).stats.rushTD++;
    team.rushTD++;
  }
}
function attributeGame(state,contexts={}){
  if(!state||state.engine!=='v2'||!Array.isArray(state.events)){
    throw new Error('Attribution requires a Game Engine 2 state.');
  }
  const cardGame=state.events.some(e=>e.card?.actors);
  const result={
    version:VERSION,
    stateSeed:String(state.seed||state.gameId||'v2'),
    contexts:{home:normalizeContext(contexts.home,cardGame),away:normalizeContext(contexts.away,cardGame)},
    teamStats:{home:blankTeam(state.score?.home||0),away:blankTeam(state.score?.away||0)},
    lines:{home:new Map(),away:new Map()},
    lastPlay:{home:null,away:null},
    participation:{home:[],away:[]},
    openingLineups:{},
    playActors:{}
  };
  const rng=DynastyRng.create(`${result.stateSeed}:attribution:v${VERSION}`);

  for(const side of ['home','away']){
    const c=result.contexts[side];
    for(const p of [c.qb,c.kicker,c.punter])if(p)ensureLine(result.lines[side],p);
    for(const list of [c.rushers,c.receivers,c.defenders,c.offensiveLine]){
      for(const x of list)ensureLine(result.lines[side],x.player);
    }
  }

  for(const e of state.events){
    if(e.type==='penalty'){attributePenalty(result,e,rng);continue}
    if(e.type==='kickoff'&&(e.receiver==='home'||e.receiver==='away')){
      if(!e.touchback||e.td)creditReturn(result,e.receiver,e,rng,'kick');
      continue;
    }
    if(e.type==='punt'&&(e.team==='home'||e.team==='away')&&(e.ret>0||e.td||e.fairCatch)){
      // The punting team's own stats are recorded below; the receiving team gets the return.
      creditReturn(result,other(e.team),e,rng,'punt');
    }
    const side=e.team;
    if(side!=='home'&&side!=='away')continue;
    const def=other(side);
    const team=result.teamStats[side];
    const ctx=result.contexts[side];

    if(eventIsSnap(e)){
      team.plays++;
      if(!e.card?.lineups)addSnapToLine(result,side);
    }

    if(e.type==='scrimmage'){
      attributeScrimmage(result,e,rng,side,def,team,ctx);
    }else if(e.type==='interception'){
      attributeInterception(result,e,rng,side,def,team,ctx);
    }else if(e.type==='fumble'){
      attributeFumble(result,e,rng,side,def,team,ctx);
    }else if(e.type==='touchdown'){
      if(e.kind!=='return')attributeTouchdown(result,side,team);
    }else if(e.type==='field_goal'){
      team.fgAtt++;
      if(e.made)team.fgMade++;
      noteActors(result,e,{kk:ctx.kicker});
      if(ctx.kicker){
        const k=ensureLine(result.lines[side],ctx.kicker);
        k.stats.fgAtt++;
        if(e.made)k.stats.fgMade++;
      }
    }else if(e.type==='punt'){
      team.punts++;
      team.puntYds+=Number(e.net)||0;
      noteActors(result,e,{pt:ctx.punter});
      if(ctx.punter){
        const p=ensureLine(result.lines[side],ctx.punter);
        p.stats.punts++;
        p.stats.puntYds+=Number(e.net)||0;
      }
    }
    if(eventIsSnap(e))recordPersonnel(result,e,side,def);
  }

  result.playerStats={
    home:[...result.lines.home.values()].filter(x=>statKeys.some(k=>x.stats[k])),
    away:[...result.lines.away.values()].filter(x=>statKeys.some(k=>x.stats[k]))
  };
  result.reconciliation=reconcile(result);
  if(!result.reconciliation.ok){
    throw new Error(`V2 player attribution reconciliation failed: ${result.reconciliation.errors.join('; ')}`);
  }
  for(const c of Object.values(result.contexts))delete c.cardRoster;
  delete result.lines;
  delete result.lastPlay;
  delete result.missingLineups;
  return result;
}
function sum(lines,key){
  return (lines||[]).reduce((n,x)=>n+(Number(x.stats?.[key])||0),0);
}
function reconcile(result){
  const errors=[];
  for(const side of ['home','away']){
    const t=result.teamStats[side];
    const p=result.playerStats?.[side]||[];
    const opp=result.playerStats?.[other(side)]||[];
    const checks=[
      ['passAtt',sum(p,'passAtt'),t.passAtt],
      ['passComp',sum(p,'passComp'),t.passComp],
      ['passYds',sum(p,'passYds'),t.passYds],
      ['passTD',sum(p,'passTD'),t.passTD],
      ['int',sum(p,'int'),t.int],
      ['sacksTaken',sum(p,'sacksTaken'),t.sacksTaken],
      ['rushAtt',sum(p,'rushAtt'),t.rushAtt],
      ['rushYds',sum(p,'rushYds'),t.rushYds],
      ['rushTD',sum(p,'rushTD'),t.rushTD],
      ['receptions',sum(p,'receptions'),t.passComp],
      ['recYds',sum(p,'recYds'),t.passYds],
      ['recTD',sum(p,'recTD'),t.passTD],
      ['targets',sum(p,'targets'),t.passAtt],
      ['fgMade',sum(p,'fgMade'),t.fgMade],
      ['fgAtt',sum(p,'fgAtt'),t.fgAtt],
      ['punts',sum(p,'punts'),t.punts],
      ['puntYds',sum(p,'puntYds'),t.puntYds],
      ['defINT',sum(opp,'intDef'),t.int],
      ['defSacks',sum(opp,'sacks'),t.sacksTaken],
      ['defFF',sum(opp,'forcedFumbles'),t.fumblesLost],
      ['defPressures',sum(opp,'pressures'),t.pressures],
      ['penalties',sum(p,'penalties'),t.penalties],
      ['returns',sum(p,'returns'),t.returns],
      ['returnYds',sum(p,'returnYds'),t.returnYds],
      ['returnTD',sum(p,'returnTD'),t.returnTD]
    ];
    for(const [label,a,b] of checks){
      if(a!==b)errors.push(`${side} ${label} ${a} != ${b}`);
    }
    if(t.passComp>t.passAtt)errors.push(`${side} completions exceed attempts`);
    if(t.turnovers!==t.int+t.fumblesLost)errors.push(`${side} turnover components do not reconcile`);
    if(t.plays!==t.passAtt+t.rushAtt)errors.push(`${side} plays ${t.plays} != passAtt+rushAtt ${t.passAtt+t.rushAtt}`);
    const eventYards=result.eventSummary?.[side]?.yards;
    if(Number.isFinite(eventYards)&&t.passYds+t.rushYds!==eventYards){
      errors.push(`${side} attributed yards ${t.passYds+t.rushYds} != event yards ${eventYards}`);
    }
  }
  return {ok:errors.length===0,errors};
}
function attachEventSummary(result,summary){
  result.eventSummary=summary;
  result.reconciliation=reconcile(result);
  if(!result.reconciliation.ok){
    throw new Error(`V2 player attribution/event reconciliation failed: ${result.reconciliation.errors.join('; ')}`);
  }
  return result;
}
function leaders(result,side){
  const rows=result?.playerStats?.[side]||[];
  const pick=(score,filter=()=>true)=>rows.filter(filter).slice().sort((a,b)=>score(b)-score(a))[0]||null;
  return {
    passer:pick(x=>x.stats.passYds,x=>x.stats.passAtt),
    rusher:pick(x=>x.stats.rushYds,x=>x.stats.rushAtt),
    receiver:pick(x=>x.stats.recYds,x=>x.stats.targets),
    defender:pick(x=>x.stats.tackles+x.stats.sacks*5+x.stats.intDef*6,x=>x.stats.tackles||x.stats.sacks||x.stats.intDef),
    kicker:pick(x=>x.stats.fgMade,x=>x.stats.fgAtt)
  };
}

return {VERSION,blankStats,blankTeam,normalizeContext,attributeGame,reconcile,attachEventSummary,leaders};
});
