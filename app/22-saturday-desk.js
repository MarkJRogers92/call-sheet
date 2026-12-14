// The Saturday Desk. Picks are made at the week boundary. Only the schedule and
// the finished game archive supply results. Opening, skipping and replaying are reads.
function deskSeason(){
  const previous=universe.saturdayDesk;
  if(previous?.year===universe.year)return previous;
  const past=(previous?.episodes||[]).slice(-3);
  return universe.saturdayDesk={version:1,year:universe.year,episodes:[],past,slate:null,preseason:null};
}
function deskRank(t){return Number.isInteger(t?.rank)?t.rank:120}
function deskForecast(){
  if(!['preseason','regular'].includes(universe.phase)||universe.week>=12)return null;
  const desk=deskSeason(),week=universe.week+1,me=selected();
  if(desk.slate?.week===week&&desk.slate.schoolId===me?.id)return desk.slate;
  const games=universe.schedule?.[week-1]||[];
  // Do not backfill predictions when upgrading halfway through a week.
  if(!games.length||games.some(g=>g.played)||!me)return null;
  if(desk.slate?.week===week&&desk.slate.schoolId!==me.id)desk.slate=null;
  const board=universe.teams.slice().sort((a,b)=>deskRank(a)-deskRank(b));
  if(week===1&&!desk.preseason){
    const top=board.filter(t=>t.rank).slice(0,4);
    if(top.length)desk.preseason={year:universe.year,week:0,favorites:top.map(t=>({id:t.id,name:t.name,rank:t.rank}))};
  }
  const choices=[];
  for(const g of games){
    const a=T(g.away),h=T(g.home);
    if(!a||!h)continue;
    const home=deskRank(h),away=deskRank(a),mine=h===me||a===me,rival=h.rivalry?.rivalId===a.id;
    const pick=(away-home)+3>=0?h:a;
    const weight=(mine?1000:0)+(rival?20:0)+(away<=16&&home<=16?70:0)-away-home;
    choices.push({awayId:a.id,homeId:h.id,away:a.name,home:h.name,awayRank:away,homeRank:home,weight,
      predicted:pick.name,pickId:pick.id,mine,rival,week,year:universe.year,
      reasoning:Math.abs(home-away)<=3?'Home field breaks a close call':pick.name+' has the better ranking'});
  }
  choices.sort((a,b)=>b.weight-a.weight);
  const picks=choices.slice(0,3);
  desk.slate={week,year:universe.year,picks,schoolId:me.id};
  return desk.slate;
}
function deskGameSummary(g){
  if(!g?.id||!Number.isFinite(g.score?.home)||!Number.isFinite(g.score?.away)||g.score.home===g.score.away)return null;
  const side=g.score.home>g.score.away?'home':'away',other=side==='home'?'away':'home',winner=g[side],loser=g[other];
  if(!winner||!loser)return null;
  const gap=Number.isFinite(winner.rank)&&Number.isFinite(loser.rank)?winner.rank-loser.rank:0;
  return {gameId:g.id,year:g.season,week:g.week,label:g.label,winner:winner.name,winnerId:winner.id,loser:loser.name,loserId:loser.id,
    points:g.score[side],allowed:g.score[other],upset:gap>=10,rankGap:gap};
}
function deskHighlight(g){
  const result=deskGameSummary(g);if(!result)return null;
  const winner=g.home.id===result.winnerId?'home':'away',lines=g.playerStats?.[winner]||[];
  let star=null;
  for(const p of lines){
    const stats=p.stats||{};
    for(const [key,label,weight] of [['passYds','passing yards',.52],['rushYds','rushing yards',1],['recYds','receiving yards',1],['intDef','interceptions',80],['sacks','sacks',47]]){
      const n=stats[key];
      if(Number.isFinite(n)&&n>0&&(!star||n*weight>star.score))star={playerId:p.id,name:p.name,key,label,value:n,score:n*weight};
    }
  }
  return {...result,star};
}
function deskFinishWeek(){
  const desk=deskSeason(),week=universe.week,slate=desk.slate;
  if(week<1||week>12||desk.episodes.some(e=>e.week===week&&e.year===universe.year))return;
  const me=selected(),schedule=universe.schedule?.[week-1]||[],rows=[];
  const ids=new Set(schedule.map(g=>g.gameId).filter(Boolean));
  // Even after a storage restore the current week can be found at the end of the live archive.
  const archive=universe.gameArchive||[];
  for(let i=archive.length-1;i>=0;i--){
    const game=archive[i];
    if(game.season!==universe.year||game.week<week)break;
    if(!ids.has(game.id))continue;
    const r=deskGameSummary(game);if(r)rows.push({game,r});
  }
  // A game played before an autosave may now live in deferred storage.
  // Use only the matching recorded schedule scores and the pregame snapshots.
  const found=new Set(rows.map(x=>x.r.gameId));
  for(const g of schedule){
    if(!g.played||!g.gameId||found.has(g.gameId)||!Array.isArray(g.score))continue;
    const h=T(g.home),a=T(g.away);if(!h||!a)continue;
    const pick=slate?.week===week&&slate.picks.find(p=>p.homeId===h.id&&p.awayId===a.id);
    const card=g.deskNote||pick;
    const game={id:g.gameId,season:universe.year,week,label:'Regular season',score:{away:g.score[0],home:g.score[1]},
      home:{id:h.id,name:g.home,rank:card?.homeRank},away:{id:a.id,name:g.away,rank:card?.awayRank}};
    const r=deskGameSummary(game);
    if(r)rows.push({game,r,highlight:{...r,star:g.deskNote?.star||null}});
  }
  if(!rows.length)return;
  const mine=rows.find(x=>x.r.winnerId===me?.id||x.r.loserId===me?.id);
  const upset=rows.filter(x=>x.r.upset).sort((a,b)=>b.r.rankGap-a.r.rankGap)[0];
  const gameOfWeek=mine||upset||rows[0];
  const previous=mine&&(mine.game.home.id===me.id?mine.game.home.rank:mine.game.away.rank);
  const picks=(slate?.week===week?slate.picks:[]).map(p=>{
    const result=rows.find(x=>x.game.home.id===p.homeId&&x.game.away.id===p.awayId)?.r;
    return {...p,result:result||null};
  });
  desk.episodes.push({year:universe.year,week,schoolId:me?.id,rank:me?.rank,previous,team:me?.name,
    lead:gameOfWeek.highlight||deskHighlight(gameOfWeek.game),surprise:upset&&upset!==gameOfWeek?upset.r:null,picks});
  desk.slate=null;
}
function deskTitleResult(){
  const desk=deskSeason();
  if(desk.title?.year===universe.year)return;
  const final=universe.gameArchive?.findLast(g=>g.season===universe.year&&g.label==='National Championship');
  if(final)desk.title=deskHighlight(final);
}
function deskHeadline(result){
  return result?result.winner+' '+result.points+', '+result.loser+' '+result.allowed:'';
}
function deskModel(){
  const desk=universe.saturdayDesk?.year===universe.year?universe.saturdayDesk:null;
  const last=desk?.episodes?.at(-1),me=selected(),pick=desk?.slate?.picks?.find(p=>p.mine);
  const field=universe.playoffFieldIds||[],week=universe.week;
  const title=desk?.title;
  let headline;
  if(title)headline=title.winner+' wins the national title';
  else if(field.length&&me)headline=field.includes(me.id)?me.name+' is in the playoff':'The playoff field is set';
  else if(last?.lead)headline=deskHeadline(last.lead);
  else if(pick)headline='Week '+pick.week+' pick · '+pick.predicted;
  else headline='Around the league';
  return {headline,desk,last,pick,week,title,field};
}
function renderDeskLink(){
  const root=$('#saturdayDeskLink'),news=$('#newsDeskLink');
  if(!root||!universe?.teams)return;
  const model=deskModel(),h=gameEscape;
  for(const node of [root,news]){
    if(!node)continue;
    node.innerHTML='<button class="desk-link" type="button" data-desk-open><span>Saturday Desk</span><strong>'+h(model.headline)+'</strong><b aria-hidden="true">›</b></button>';
    const open=node.querySelector('[data-desk-open]');if(open)open.onclick=()=>openSaturdayDesk();
  }
}
function deskScoreCard(result,tag){
  if(!result)return '';
  const h=gameEscape,s=result.star;
  return '<article class="air-result"><small>'+h(tag)+'</small><div><strong>'+h(result.winner)+'</strong><b>'+result.points+'</b></div>'+
    '<div><span>'+h(result.loser)+'</span><b>'+result.allowed+'</b></div>'+
    (s?'<p>'+h(s.name)+' · '+h(s.value+' '+s.label)+'</p>':'')+
    '<button type="button" data-desk-game="'+h(result.gameId)+'">Open box score</button></article>';
}
function deskPicksHTML(rows,final){
  const h=gameEscape;
  if(!rows?.length)return '<p>No advance picks are on file for this week.</p>';
  return rows.map(x=>{
    const r=x.result,stamp='W'+x.week+' · '+x.year;
    const verdict=final&&r?(r.winnerId===x.pickId?'Called it':'Missed'):'Prediction';
    const tag=x.rival?'Rivalry · ':Math.min(x.homeRank,x.awayRank)<=16?'Playoff watch · ':'';
    return '<article class="air-pick"><small>'+h(tag+stamp+' · '+verdict)+'</small><h3>'+h(x.away+' at '+x.home)+'</h3>'+
      '<p>Desk pick · <b>'+h(x.predicted)+'</b> · '+h(x.reasoning)+'</p>'+
      (r?'<button type="button" data-desk-game="'+h(r.gameId)+'">'+h(deskHeadline(r))+' ›</button>':'')+'</article>';
  }).join('');
}
function deskProgramHTML(team){
  if(!team)return '';
  const h=gameEscape,record=leagueProgramPower(team.id),trend=record?.history||[];
  const side=leagueTurnoverOutlook(team),activity=universe.league?.successions||[];
  const moves=(universe.realignment?.history||[]).filter(x=>x.up?.id===team.id||x.down?.id===team.id).slice(-3);
  const label=side?.controlled?'Your board':side?.vulnerable?'Seat heating up':team.staff.HC?.interim?'Interim appointment':'Staff outlook';
  const top=universe.teams.slice().sort((a,b)=>deskRank(a)-deskRank(b));
  const head=team.staff.HC,lineage=head?.schemeLineage;
  const teaching=['OC','DC'].map(s=>team.staff[s]).filter(c=>c?.schemeMentor?.id===head?.id&&c.schemeMentor.scheme===c.preferredScheme);
  const trajectory=universe.league?.powerLog||[];
  const notes=trajectory.filter(x=>x.year===trajectory.at(-1)?.year).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,5);
  return '<label class="air-school">Program history<select data-desk-school>'+top.map(t=>'<option value="'+h(t.id)+'" '+(t===team?'selected':'')+'>'+h(t.name)+'</option>').join('')+'</select></label>'+
    '<section class="air-pick"><small>'+h(label)+'</small><h3>'+h(team.staff.HC?.name)+'</h3><p>'+h(team.w+'–'+team.l+' · expected '+side.expectation+' regular season wins')+'</p>'+
    (lineage?'<p>'+h(head.name+' ran '+lineage.scheme+' at '+lineage.schoolName+'.')+'</p>':'')+
    teaching.map(c=>'<p>'+h(c.name+' learned '+c.schemeMentor.scheme+' under '+head.name+'.')+'</p>').join('')+
    '<button data-desk-coach="'+h(team.staff.HC?.id??'')+'" type="button">Coaching history</button></section>'+
    '<h3>Program strength · '+h(record.power)+'</h3><p>A rolling estimate of results, resources, coaching, roster and recruiting. A rise or fall of three points moves next year’s recruiting pitch by one.</p>'+
    (trend.length?trend.slice(-5).reverse().map(x=>'<article class="air-line"><b>'+x.year+' · '+x.after+' ('+(x.delta>0?'+':'')+x.delta+')</b><span>'+h(x.why)+'</span></article>').join(''):'<p>The first annual report follows season review.</p>')+
    moves.map(x=>{const m=x.up.id===team.id?x.up:x.down;return '<p>'+h(x.year+' · '+m.from+' → '+m.to+' · '+x.reason)+'</p>'}).join('')+
    (notes.length?'<h3>Moving up and down</h3>'+notes.map(x=>'<button type="button" data-desk-team="'+h(x.schoolId)+'">'+h(x.schoolName+' · '+(x.delta>0?'+':'')+x.delta)+'</button>').join(''):'')+
    (activity.length?'<h3>Coaching changes</h3>'+activity.slice(-6).reverse().map(x=>'<article class="air-line"><b>'+h(x.season+' · W'+x.week+' · '+x.schoolName)+'</b><span>'+h(x.firedCoachName+' out at '+x.recordAtChange.w+'–'+x.recordAtChange.l+'. '+x.coordinatorName+' promoted from '+x.fromSlot+'. '+(x.status==='permanent'?'Kept the job.':x.status==='replaced'?'Replaced after the season.':x.status==='active'?'Interim.':'Appointment ended.'))+'</span></article>').join(''):'');
}
function deskBroadcastHTML(view,episode,school){
  const {desk,last,title,field}=deskModel(),h=gameEscape,me=selected();
  if(view==='programs')return deskProgramHTML(school||me);
  if(view==='picks'){
    const favorites=desk?.preseason?.favorites||[];
    const filed=desk?.episodes?.flatMap(x=>x.picks.filter(p=>p.result))||[],correct=filed.filter(x=>x.pickId===x.result.winnerId).length;
    return '<h3>Desk picks'+(filed.length?' · '+correct+' of '+filed.length+' right':'')+'</h3><p>Predictions filed before kickoff, based on rankings and home field.</p>'+
      (desk?.slate?deskPicksHTML(desk.slate.picks,false):universe.week>=12?'<p>No regular-season games left to pick.</p>':'<p>No advance picks were filed this week.</p>')+
      (favorites.length?'<h3>Preseason title pick</h3><p>'+h(favorites[0].name)+' · '+h(desk.year)+'</p><p>Also in the running · '+h(favorites.slice(1).map(t=>t.name).join(', '))+'</p>':'')+
      (last?'<h3>Last week’s picks</h3>'+deskPicksHTML(last.picks,true):'');
  }
  const chapters=[...(desk?.past||[]),...(desk?.episodes||[])].reverse();
  const current=episode||last;
  if(!current&&!title)return deskBroadcastHTML('picks',null,school);
  const latest=!episode||episode===last;
  const index=chapters.map(x=>'<option value="'+h(x.year+'-'+x.week)+'" '+(x===current?'selected':'')+'>'+h(x.year+' · Week '+x.week+' · '+x.team)+'</option>').join('');
  const rank=current?.rank,delta=(current?.previous||rank)-rank;
  const stakes=field.length&&latest?(field.includes(me.id)?'In the playoff field':'Outside the playoff field'):
    current?.week>=7&&rank<=24?'Playoff watch · conference champions and at-large bids form the field':'';
  return (latest&&title?deskScoreCard(title,'National championship'):'')+
    (index?'<label class="air-school">Weekly replay<select data-desk-replay>'+index+'</select></label>':'')+
    (current?deskScoreCard(current.lead,current.lead.upset?'Upset · final':'Final')+
      '<p class="air-rank">'+h(current.team+' · #'+rank+' · '+(delta>0?'up '+delta:delta<0?'down '+Math.abs(delta):'no change'))+'</p>'+
      (stakes?'<p>'+h(stakes)+'</p>':'')+deskScoreCard(current.surprise,'Around the league · upset')+
      '<details><summary>Check the picks</summary>'+deskPicksHTML(current.picks,true)+'</details>':'');
}
function openSaturdayDesk(first){
  const dialog=$('#saturdayDesk');if(!dialog)return;
  const model=deskModel(),choices=['recap','picks','programs'];
  const show=(view,episode,school)=>{
    const body=dialog.querySelector('.air-body');
    body.innerHTML=deskBroadcastHTML(view,episode,school);
    dialog.querySelectorAll('[data-air-tab]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.airTab===view));b.onclick=()=>show(b.dataset.airTab);
    });
    body.querySelectorAll('[data-desk-game]').forEach(b=>b.onclick=()=>{dialog.close();showGameCenter(b.dataset.deskGame,'Box Score')});
    body.querySelectorAll('[data-desk-coach]').forEach(b=>b.onclick=()=>{dialog.close();showCoachProfile(b.dataset.deskCoach)});
    const replay=body.querySelector('[data-desk-replay]');
    if(replay)replay.onchange=()=>{
      const entries=[...(model.desk.past||[]),...model.desk.episodes];
      show('recap',entries.find(e=>e.year+'-'+e.week===replay.value));
      body.querySelector('[data-desk-replay]')?.focus({preventScroll:true});
    };
    const change=id=>{show('programs',null,universe.teams.find(t=>String(t.id)===String(id)));body.querySelector('[data-desk-school]')?.focus({preventScroll:true})};
    const select=body.querySelector('[data-desk-school]');if(select)select.onchange=()=>change(select.value);
    body.querySelectorAll('[data-desk-team]').forEach(b=>b.onclick=()=>change(b.dataset.deskTeam));
    body.scrollTop=0;
  };
  dialog.querySelector('[data-air-skip]').onclick=()=>dialog.close();
  show(choices.includes(first)?first:model.last||model.title?'recap':'picks');
  if(!dialog.open)dialog.showModal();
}
