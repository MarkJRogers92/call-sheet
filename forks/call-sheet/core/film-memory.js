// Film charted in completed meetings, available to the school and coaches who saw it.
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./data.js'):root.CallSheet.data);
  if(node)module.exports=api;else root.CallSheet.filmMemory=api;
})(typeof window==='object'?window:globalThis,function(D){
'use strict';

const HISTORY_LIMIT=64, ROW_LIMIT=48, GAME_WEIGHT=22, MAX_AGE=3;
const GROUP_NAMES={'10':'10 personnel (four wide)','11':'11 personnel (balanced)','12':'12 personnel (two tight ends)','21':'21 personnel (two backs)'};
const OFFENSE=['QB','RB','X','Z','SLOT','TE'], DEFENSE=['RUSH','NT','MIKE','FCB','FS'];
const id=value=>(typeof value==='string'||Number.isSafeInteger(value))&&String(value).length<=128?String(value):'';
const cleanGroup=value=>typeof value==='string'&&Object.hasOwn(GROUP_NAMES,value)?value:'';
function rootPlay(play){
  return play?.evolvedFrom||play?.upgradeOf||play?.id;
}
function eligiblePlay(play){
  return play&&!play.drill&&!play.trick&&!play.setupPlay&&!play.maxDistance&&!play.fourthOnly&&!play.thirdOnly&&!play.quickKick;
}
function identity(team,role){
  const lineup=team?.lineup?.[role]||{};
  const roles=role==='off'?OFFENSE:DEFENSE;
  return {school:id(team?.id),head:id(team?.staff?.HC?.id),
    coordinator:id(team?.staff?.[role==='off'?'OC':'DC']?.id),
    players:roles.map(spot=>id((role==='off'&&team?.packageStarters?.[spot]||lineup[spot])?.id)).filter(Boolean)};
}
function cleanIdentity(raw){
  const school=id(raw?.school);
  if(!school)return null;
  return {school,head:id(raw.head),coordinator:id(raw.coordinator),
    players:Array.isArray(raw.players)?[...new Set(raw.players.slice(0,6).map(id).filter(Boolean))]:[]};
}
function cleanMeeting(raw){
  const game=id(raw?.game),offense=cleanIdentity(raw?.offense),defense=cleanIdentity(raw?.defense);
  if(!game||!offense||!defense||!Array.isArray(raw.rows))return null;
  const rows=[];
  for(const row of raw.rows.slice(0,ROW_LIMIT)){
    if(!Array.isArray(row))continue;
    const [play,group,manual,n]=row;
    if(typeof play!=='string'||!Object.hasOwn(D.PLAYS,play)||!eligiblePlay(D.PLAYS[play])||typeof manual!=='boolean'||!Number.isInteger(n)||n<1)continue;
    rows.push([play,cleanGroup(group),manual,Math.min(n,40)]);
  }
  return rows.length?{game,offense,defense,rows}:null;
}
function cleanLedger(history){
  if(!Array.isArray(history))return [];
  const games=new Map();
  for(const raw of history.slice(-HISTORY_LIMIT)){
    if(!Number.isInteger(raw?.year)||!Number.isInteger(raw?.week)||raw.year<1||raw.week<1||raw.week>52)continue;
    const match=cleanMeeting(raw);
    if(match)games.set(match.game,{...match,year:raw.year,week:raw.week});
  }
  return [...games.values()].sort((a,b)=>a.year-b.year||a.week-b.week);
}
function record(history,sample,year,week){
  const ledger=cleanLedger(history);
  const entry=cleanLedger([{...sample,year,week}])[0];
  if(!entry||ledger.some(game=>game.game===entry.game))return ledger;
  return [...ledger,entry].sort((a,b)=>a.year-b.year||a.week-b.week).slice(-HISTORY_LIMIT);
}
function observe(b,side){
  if(b?.game?.status!=='final'||!['home','away'].includes(side)||b.replayDrive!=null)return null;
  // A final box and its snaps still support a rivalry recap without a complete scouting sample.
  if(!b.teams?.home||!b.teams.away)return null;
  const rows=new Map(),opp=side==='home'?'away':'home';
  for(const e of b.log||[]){
    if(e.type!=='snap'||e.offSide!==side||e.penalty||e.category==='kick')continue;
    const play=Object.hasOwn(D.PLAYS,e.play)?D.PLAYS[e.play]:null;
    if(!eligiblePlay(play))continue;
    // Widening out on third and long or going heavy on the goal line is ordinary situational football.
    const neutralDown=e.sit?.down<=2&&e.sit.distance>=4&&e.sit.field<80;
    const group=neutralDown&&(e.grouping!=='11'||e.groupingExplicit)?cleanGroup(e.grouping):'';
    const manual=!!(e.userCalled||e.offScripted),root=rootPlay(play);
    const key=JSON.stringify([root,group,manual]);
    const row=rows.get(key)||[root,group,manual,0];
    row[3]++;rows.set(key,row);
  }
  return cleanMeeting({game:b.seed,offense:identity(b.teams[side],'off'),defense:identity(b.teams[opp],'def'),
    rows:[...rows.values()].sort((a,b)=>b[3]-a[3]).slice(0,ROW_LIMIT)});
}
function overlap(before,now){
  return before.players.filter(id=>now.players.includes(id)).length/Math.max(1,before.players.length,now.players.length);
}
function study(history,teams,side,year,week,mode){
  if(!['home','away'].includes(side)||!Number.isInteger(year)||!Number.isInteger(week))return null;
  const defender=teams[side==='home'?'away':'home'];
  const offense=identity(teams[side],'off'),defense=identity(defender,'def');
  if(!offense.school||!defense.school)return null;
  const plays=new Map(),groups=new Map();
  let total=0;
  for(const game of cleanLedger(history)){
    const age=year-game.year;
    if(age<0||age>MAX_AGE||age===0&&game.week>=week)continue;
    const sameSchool=game.defense.school===defense.school;
    const staff=['DC','HC'].find(role=>{
      const coach=id(defender.staff?.[role]?.id);
      return coach&&(coach===game.defense.coordinator||coach===game.defense.head);
    });
    if(!sameSchool&&!staff)continue;
    // The school keeps its own film. A former head coach or defensive coordinator can carry it to a new job.
    const scouting=sameSchool?(staff?1:.65+.35*overlap(game.defense,defense)):.82;
    const returning=overlap(game.offense,offense);
    const sameOffense=game.offense.school===offense.school;
    const size=Math.min(1,GAME_WEIGHT/game.rows.reduce((sum,row)=>sum+row[3],0));
    const recency=.72**age*.98**Math.max(0,week-game.week);
    const source=sameSchool?'':String(defender.staff[staff].name||'Their coach').slice(0,80);
    for(const [play,group,manual,n] of game.rows){
      const before=manual?game.offense.head:game.offense.coordinator;
      const current=manual?offense.head:offense.coordinator;
      const sameCaller=before&&before===current;
      if(!sameOffense&&!sameCaller)continue;
      // A returning caller can keep an old habit. When the caller changes, returning players keep it more plausible.
      const continuity=sameCaller?.75+.25*returning:.45+.55*returning;
      const weight=n*size*recency*scouting*continuity*(manual||mode==='sim'?1:.65);
      total+=weight;
      add(plays,play,weight,source);
      if(group){
        if(!groups.has(group))groups.set(group,{weight:0,plays:new Map(),families:new Map()});
        const entry=groups.get(group);
        entry.weight+=weight;
        add(entry.plays,play,weight,source);
        add(entry.families,D.PLAYS[play].family,weight,source);
      }
    }
  }
  if(total<5)return null;
  const top=best(plays),group=best(groups);
  let favorite=top,formation='';
  if(group&&group[1].weight>=5&&group[1].weight/total>=.48){
    const family=best(group[1].families);
    if(family[1].weight>=3.5&&family[1].weight/group[1].weight>=.58){
      favorite=best(new Map([...group[1].plays].filter(([play])=>D.PLAYS[play].family===family[0])));
      formation=group[0];
    }
  }
  if(!formation&&(favorite[1].weight<4.5||favorite[1].weight/total<.43))return null;
  const [play,{sources}]=favorite;
  const source=[...sources].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
  return {side,play,formation,source};
}
function add(map,key,weight,source){
  if(!map.has(key))map.set(key,{weight:0,sources:new Map()});
  const entry=map.get(key);
  entry.weight+=weight;
  entry.sources.set(source,(entry.sources.get(source)||0)+weight);
}
function best(map){
  return [...map].sort((a,b)=>b[1].weight-a[1].weight||(a[0]<b[0]?-1:a[0]>b[0]?1:0))[0];
}
function matches(study,play,group){
  return study?.formation?study.formation===group&&D.PLAYS[study.play]?.family===play.family:study?.play===rootPlay(play);
}

return {GROUP_NAMES,HISTORY_LIMIT,cleanLedger,record,observe,study,matches};
});
