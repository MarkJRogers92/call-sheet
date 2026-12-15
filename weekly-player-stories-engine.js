(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.DynastyPlayerStories=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const VERSION=1;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function productionScore(p={}){const s=p.stats||{},pos=p.pos;
    if(pos==='QB')return (s.passYds||0)/150+(s.passTD||0)*1.8+(s.rushYds||0)/120+(s.rushTD||0)*1.4-(s.int||0)*.45;
    if(pos==='RB')return (s.rushYds||0)/70+(s.recYds||0)/100+((s.rushTD||0)+(s.recTD||0))*1.8;
    if(['WR','TE'].includes(pos))return (s.recYds||0)/75+(s.recTD||0)*1.8+(s.receptions||0)/18;
    if(['EDGE','DT','LB','CB','S'].includes(pos))return (s.tackles||0)/10+(s.tfl||0)*.45+(s.sacks||0)*2+(s.intDef||0)*3+(s.forcedFumbles||0)*2;
    if(['OT','OG','C'].includes(pos))return (s.starts||0)*.6+Math.max(0,(s.snaps||0)/120-(s.sacksAllowed||0)*.8);
    return (s.games||0)*.2
  }
  function statLine(p={}){const s=p.stats||{};
    if(p.pos==='QB')return`${s.passYds||0} pass yd · ${s.passTD||0} TD · ${s.int||0} INT`;
    if(p.pos==='RB')return`${s.rushYds||0} rush yd · ${s.rushTD||0} rush TD`;
    if(['WR','TE'].includes(p.pos))return`${s.receptions||0} rec · ${s.recYds||0} yd · ${s.recTD||0} TD`;
    if(['EDGE','DT','LB','CB','S'].includes(p.pos))return`${s.tackles||0} tackle${s.tackles===1?'':'s'} · ${s.sacks||0} sack${s.sacks===1?'':'s'} · ${s.intDef||0} INT`;
    return`${s.starts||0} starts · ${s.games||0} games`
  }
  const sameId=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
  function statPerformance(pos,s){
    if(!s||typeof s!=='object')return null;
    const n=k=>Number.isFinite(s[k])?s[k]:0;
    let value,threshold,amount,unit,td;
    if(pos==='QB'){
      amount=n('passYds');td=n('passTD');unit='passing yards';threshold=220;
      value=amount+20*td-25*n('int');
    }else if(pos==='RB'){
      amount=n('rushYds')+n('recYds');td=n('rushTD')+n('recTD');unit='yards from scrimmage';threshold=105;
      value=amount+20*td;
    }else if(['WR','TE'].includes(pos)){
      amount=n('recYds');td=n('recTD');unit='receiving yards';threshold=80;
      value=amount+20*td;
    }else if(['EDGE','DT','LB','CB','S'].includes(pos)){
      amount=n('tackles');unit='tackles';threshold=20;
      value=10*n('sacks')+4*n('tfl')+12*n('intDef')+amount;
    }else return null;
    const detail=[td&&td+' TD',n('sacks')&&n('sacks')+(n('sacks')===1?' sack':' sacks'),n('intDef')&&n('intDef')+' INT'].filter(Boolean);
    return {value:Math.max(0,value),threshold,amount,unit,display:[amount+' '+unit,...detail].join(', ')};
  }
  // Read exactly the last four team finals. A missing player line is not a zero
  // and a missing appearance last Saturday cannot become this week's breakout.
  function recentPlayerPerformances(players=[],games=[],teamId,season=null,latestId=null){
    if(teamId==null||!Array.isArray(games))return [];
    const records=[],seen=new Set();
    for(let i=games.length-1;i>=0;i--){
      const g=games[i];
      if(!g||g.final!==true||g.id==null||seen.has(String(g.id))||!Number.isInteger(g.season)||!Number.isInteger(g.week)||g.week<1)continue;
      if(season!=null&&g.season!==season)continue;
      const side=sameId(g.home?.id,teamId)?'home':sameId(g.away?.id,teamId)?'away':null;
      if(!side||g.home?.id==null||g.away?.id==null||sameId(g.home.id,g.away.id))continue;
      if(!['home','away'].every(k=>Number.isFinite(g.score?.[k])&&g.score[k]>=0))continue;
      seen.add(String(g.id));records.push({g,side});
    }
    records.sort((a,b)=>b.g.season-a.g.season||b.g.week-a.g.week);
    const four=records.slice(0,4),last=four[0]?.g;
    if(four.length<4||four.some(x=>x.g.season!==last.season)||latestId!=null&&!sameId(last.id,latestId))return [];
    const lines=four.map(({g,side})=>new Map((Array.isArray(g.playerStats?.[side])?g.playerStats[side]:[])
      .filter(row=>row?.id!=null&&row.stats).map(row=>[String(row.id),row])));
    const out=[];
    for(const p of players){
      if(p?.id==null)continue;
      const rows=lines.map(group=>group.get(String(p.id)));
      if(rows.some(r=>!r||r.pos&&r.pos!==p.pos))continue;
      const [latest,...prior]=rows.map(r=>statPerformance(p.pos,r.stats));
      if(!latest||prior.some(x=>!x))continue;
      const mean=k=>prior.reduce((sum,r)=>sum+r[k],0)/prior.length;
      out.push({playerId:p.id,latest:latest.value,threshold:latest.threshold,display:latest.display,
        priorAverage:mean('value'),priorGames:prior.length,priorAmount:Math.round(mean('amount')),amount:latest.amount,unit:latest.unit,
        lastGame:`Week ${last.week}`,opponent:last[four[0].side==='home'?'away':'home'].name});
    }
    return out;
  }
  function breakout(item){
    return Number.isFinite(item.latest)&&Number.isFinite(item.priorAverage)&&item.priorGames===3&&
      item.latest>=item.threshold&&item.latest>=item.priorAverage*1.65;
  }
  function comparison(item){
    const where=item.lastGame+(item.opponent?' against '+item.opponent:'');
    const prior=item.amount>item.priorAmount?`He averaged ${item.priorAmount} ${item.unit} in the previous 3 recorded games.`:
      'A jump in production over his previous 3 recorded games.';
    return `${where} · ${item.display}. ${prior}`;
  }
  function buildPlayerStories(players=[],context={}){
    const limit=clamp(Number(context.limit)||5,1,6),byId=new Map(players.map(p=>[String(p.id),p])),rows=[],used=new Set();
    const add=(p,type,priority,title,summary,tone='')=>{if(!p||used.has(String(p.id)))return;used.add(String(p.id));rows.push({playerId:p.id,name:p.name,pos:p.pos,type,priority,title,summary,tone})};
    for(const p of [...players].sort((a,b)=>(b.injuryWeeks||0)-(a.injuryWeeks||0)||(a.health??100)-(b.health??100)))if((p.injuryWeeks||0)>0)add(p,'injury',100,`${p.name} — availability watch`,`${p.injuryWeeks} week${p.injuryWeeks===1?'':'s'} listed out · ${p.health??100}% health.`,'bad');
    for(const p of [...players].sort((a,b)=>(b.transferRisk||0)-(a.transferRisk||0)||(a.morale??70)-(b.morale??70)))if((p.transferRisk||0)>=55||(p.morale??70)<=48)add(p,'locker_room',92,`${p.name} — locker room watch`,`Morale ${p.morale??70} · transfer risk ${Math.round(p.transferRisk||0)}. The role relationship needs attention.`,'warn');
    const c=context.challenge;if(c){const p=byId.get(String(c.challengerId));add(p,'role_battle',86,`${c.pos} room — pressure building`,`${c.challengerName} is pushing ${c.starterName}. Staff leans ${c.recommendation==='promote'?'toward a change':c.recommendation==='split'?'toward a larger rotation':'toward holding the order'}.`,'warn')}
    for(const p of players)if(p.promiseLabel)add(p,'promise',80,`${p.name} — promise watch`,`${p.promiseLabel} is still active. Current role: ${p.role||'Development'}.`,'');
    for(const item of context.recentPerformances||[]){
      const p=byId.get(String(item.playerId));
      if(p&&breakout(item))add(p,'breakout',74,`${p.name} breaks through`,comparison(item),'good');
    }
    const breakouts=players.filter(p=>['FR','SO'].includes(p.year)&&(p.stats?.games||0)>=2).map(p=>({p,score:productionScore(p)})).filter(x=>x.score>=4).sort((a,b)=>b.score-a.score);
    for(const x of breakouts)add(x.p,'breakout',72,`${x.p.name} — young production`,`${statLine(x.p)}. The early-career production is becoming meaningful.`,'good');
    const risers=players.filter(p=>['FR','SO'].includes(p.year)&&Number(p.upside||0)>=Number(p.grade||0)+6).sort((a,b)=>(b.upside-b.grade)-(a.upside-a.grade)||b.grade-a.grade);
    for(const p of risers)add(p,'emerging',58,`${p.name} — development watch`,`${p.year} ${p.pos} · current staff grade ${Math.round(p.grade||0)} · upside estimate ${Math.round(p.upside||0)}.`,'');
    const cornerstones=[...players].filter(p=>!p.redshirtActive).sort((a,b)=>(b.grade||0)-(a.grade||0));for(const p of cornerstones)add(p,'cornerstone',30,`${p.name} — program cornerstone`,`${p.pos} · ${p.year} · staff grade ${Math.round(p.grade||0)} · ${p.role||'rotation role'}.`,'');
    return rows.sort((a,b)=>b.priority-a.priority||String(a.name).localeCompare(String(b.name))).slice(0,limit)
  }
  // A recent result or a reunion is more personal than repeating a standing
  // injury alert. The full player notebook keeps its existing urgency order.
  function oneMorePlayerStory(players=[],context={}){
    const {last,upcoming,teamId}=context;
    const byId=new Map(players.map(p=>[String(p.id),p]));
    const feature=(p,eyebrow,headline,detail)=>({playerId:p.id,headline,detail,eyebrow});
    const player=id=>id==null?null:byId.get(String(id));
    if(last&&last.id!=null&&last.season===context.season){
      const trial=last.roleResult,receiver=player(trial?.playerId);
      const rotation=(p,result)=>feature(p,result.staffManaged?'Staff rotation':'Your decision',p.name+' in the slot',result.text);
      if(receiver&&trial.text)return rotation(receiver,trial);
      for(const p of players)if(sameId(p.lastTrial?.gameId,last.id)&&p.lastTrial.season===last.season&&p.lastTrial.text)
        return rotation(p,p.lastTrial);
      const first=last.firstStart,debut=player(first?.playerId);
      if(debut&&sameId(first.schoolId,teamId)&&first.text)return feature(debut,'First start',debut.name+' made the lineup',first.text);
      for(const old of Array.isArray(last.formerPlayers)?last.formerPlayers:[]){
        const p=player(old?.id);
        if(p&&old.formerSchool)return feature(p,'Reunion',p.name+' faced his old team',`The ${p.pos} played against ${old.formerSchool} in Week ${last.week}.`);
      }
    }
    if(upcoming?.opponentId!=null&&upcoming.opponent){
      const p=players.find(p=>Array.isArray(p.transferHistory)&&p.transferHistory.some(x=>sameId(x?.fromSchoolId,upcoming.opponentId)));
      if(p)return feature(p,'Reunion',p.name+' knows this opponent',`The ${p.pos} transferred from ${upcoming.opponent}. Check his role before kickoff.`);
    }
    const surge=(context.recentPerformances||[]).filter(x=>player(x.playerId)&&breakout(x))
      .sort((a,b)=>(b.latest-b.priorAverage)/b.threshold-(a.latest-a.priorAverage)/a.threshold)[0];
    if(surge){const p=player(surge.playerId);return feature(p,'Breakthrough',p.name+' broke through',comparison(surge))}
    if(last?.id!=null&&last.season===context.season){
      const notes=players.flatMap(p=>(Array.isArray(p.moments)?p.moments:[])
        .filter(m=>m?.season===last.season&&sameId(m.gameId,last.id)&&typeof m.text==='string'&&m.text.length)
        .map(m=>({p,text:m.text})));
      const note=notes.find(x=>/friendship|under his wing|^Breakout|^Slump/.test(x.text))||notes[0];
      if(note){
        const {p,text}=note;
        if(text.startsWith('First start')){
          const side=sameId(last.home?.id,teamId)?'home':sameId(last.away?.id,teamId)?'away':null;
          const lines=side&&last.playerStats?.[side];
          const line=Array.isArray(lines)?lines.find(row=>sameId(row?.id,p.id)):null;
          const result=statPerformance(p.pos,line?.stats);
          const opponent=side&&last[side==='home'?'away':'home']?.name;
          const detail=result&&result.amount>0?result.display+(opponent?' against '+opponent:'')+'.':text;
          return feature(p,'First start · Week '+last.week,p.name+' · '+p.pos,detail);
        }
        return feature(p,'Week '+last.week,p.name+' · '+p.pos,text);
      }
    }
    const story=buildPlayerStories(players,{...context,limit:1})[0];if(!story)return null;
    const p=player(story.playerId);
    if(story.type==='locker_room'){
      const concern=p.transferRisk>=55?'Transfer watch':'Low morale';
      return feature(p,concern,p.name+' · '+p.pos,`${p.role||'Current role'} · Morale ${p.morale??70}. Review his snaps and depth chart spot.`);
    }
    if(story.type==='emerging')return feature(p,'One to watch',p.name+' · '+p.pos,story.summary);
    if(story.type==='cornerstone')return feature(p,'Team leader',p.name+' · '+p.pos,story.summary);
    return feature(p,String(story.type).replaceAll('_',' '),story.title,story.summary);
  }
  return{VERSION,productionScore,statLine,recentPlayerPerformances,buildPlayerStories,oneMorePlayerStory}
});
