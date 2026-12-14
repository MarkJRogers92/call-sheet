// Program museum. Derive the shelves and their season cards from the same evidence.
// The only UI state is the selected shelf and season, never part of a save.
function makeTrophyCase(env){
 'use strict';
 const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
 const validYear=y=>Number.isInteger(+y)&&+y>0;
 const record=(w,l)=>Number.isInteger(w)&&Number.isInteger(l)?w+'-'+l:null;
 const coachAward=a=>a.pos==='HC'||a.name==='Coach of the Year';
 function collect(t){
  const u=env.getUniverse(),teams=u.teams||[],byId=id=>teams.find(x=>same(x.id,id));
  const history=new Map(),coaches=new Map(),byYear=new Map(),staffNames=new Map();
  const valid=y=>validYear(y)&&(!u.year||+y<=u.year);
  for(const h of u.history||[])if(h?.type==='season'&&valid(h.year))history.set(+h.year,h);
  for(const c of [...teams.flatMap(x=>Object.values(x.staff||{})),...(u.coachArchive||[])]){
   for(const s of c?.seasons||[]){
    if(s?.role!=='Head Coach'||s.schoolId==null||!valid(s.year))continue;
    if(s.schoolName){
     if(!staffNames.has(+s.year))staffNames.set(+s.year,[]);
     staffNames.get(+s.year).push({schoolId:s.schoolId,name:s.schoolName});
    }
    if(same(s.schoolId,t.id))coaches.set(+s.year,{...s,id:c.id,name:c.name});
   }
  }
  // A name is useful only in the season it was recorded. A different school's
  // historical ID always beats a present-day name match, including after a swap.
  function season(y){
   const year=+y;
   if(byYear.has(year))return byYear.get(year);
   const h=history.get(year),hc=coaches.get(year),current=year===+u.year;
   const records=h?.records||[],row=records.find(r=>same(r?.schoolId,t.id));
   const identities=[...records,...(h?.top10||[]),{schoolId:h?.championId,name:h?.champion},
    {schoolId:h?.runnerUpId,name:h?.runnerUp},...(staffNames.get(year)||[])];
   const school=identities.find(r=>r?.name&&same(r.schoolId,t.id))?.name||t.name;
   const owns=(id,name)=>id!=null?same(id,t.id):!!name&&name===school&&
    !identities.some(r=>r?.name===name&&r.schoolId!=null&&!same(r.schoolId,t.id));
   const opponentFor=(id,name)=>{
    if(id==null){
     const known=identities.filter(r=>r?.name===name&&r.schoolId!=null);
     if(known.length&&known.every(r=>same(r.schoolId,known[0].schoolId)))id=known[0].schoolId;
    }
    return {id,name:name||byId(id)?.name||'Opponent'};
   };
   const rec=row||records.find(r=>owns(r?.schoolId,r?.name));
   const national=h?.championId!=null||h?.champion?owns(h.championId,h.champion):
    !!hc?.nationalTitle||(current&&owns(u.championId,u.champion));
   const conference=!!hc?.conferenceTitle||(current&&(!!t.champ||(u.confChamps||[]).some(x=>{
    if(typeof x==='object')return owns(x?.id,x?.name);
    return byId(x)?same(x,t.id):owns(null,x);
   })));
   const a=new Map();
   for(const item of [...(u.awards?.[year]||[]),...(h?.awards||[])]){
    if(!item?.name||!item.playerName)continue;
    const old=a.get(item.name);
    if(!old||old.schoolId==null&&item.schoolId!=null)a.set(item.name,item);
   }
   const winners=[...a.values()].filter(x=>owns(x.schoolId,x.team));
   const coy=winners.find(coachAward);
   const awards=winners.map(x=>({year,name:x.name,player:x.playerName,pos:x.pos,playerId:x.playerId}))
    .sort((x,y)=>x.name.localeCompare(y.name));
   const coach=hc||(current?t.staff?.HC:null);
   const s={year,school,owns,opponentFor,national,conference,awards,bowls:[],hall:[],
    coy:!!coy||(!a.has('Coach of the Year')&&!!hc?.coachOfYear),
    coach:coy?{id:coy.coachId??(coach?.name===coy.playerName?coach.id:null),name:coy.playerName}:
     coach?{id:coach.id,name:coach.name}:null,
    record:record(rec?.w,rec?.l)||(national&&h?.championRecord)||record(hc?.wins,hc?.losses)||(current?record(t.w,t.l):null),
    runnerUp:national&&(h?.runnerUp||h?.runnerUpId!=null)?opponentFor(h.runnerUpId,h.runnerUp):null};
   byYear.set(year,s);
   return s;
  }
  for(const y of [...history.keys(),...coaches.keys(),...Object.keys(u.awards||{}),u.year])if(valid(y))season(y);
  const r=t.rivalry,series=r?.series||{},rival=byId(r?.rivalId);
  const rivalry=r?.rivalId!=null?{trophy:r.trophy||'Rivalry trophy',rival:rival?.name||'Rival',
   held:same(series.holderId,t.id),played:(series.w||0)+(series.l||0)>0,w:series.w||0,l:series.l||0,lastYear:series.lastYear||null}:null;
  if(rivalry?.played&&valid(series.lastYear))season(series.lastYear).rivalry={won:rivalry.held};
  function bowl(y,id,name,label,gameId){
   if(!valid(y)||!season(y).owns(id,name))return;
   const list=season(y).bowls;
   if(!list.some(b=>gameId&&b.gameId?same(gameId,b.gameId):b.label===label))list.push({year:+y,label,gameId});
  }
  for(const e of u.events||[]){
   const m=e?.metadata;
   if(e?.type==='BOWL_RESULT')bowl(e.season,m?.winnerId,m?.winner||m?.winnerName,m?.label||'Bowl',e.gameIds?.[0]??m?.gameId);
   if(e?.type==='RIVALRY_RESULT'&&valid(e.season)&&rivalry&&
    ((same(m?.winnerId,t.id)&&same(m?.loserId,r.rivalId))||(same(m?.loserId,t.id)&&same(m?.winnerId,r.rivalId)))){
    season(e.season).rivalry={won:same(m.winnerId,t.id),gameId:e.gameIds?.[0]};
   }
  }
  // Some older saves retain the current bowl slate but have no event log.
  if(valid(u.year)&&!season(u.year).bowls.length)for(const b of u.bowls||[])bowl(u.year,b?.winnerId,b?.winner,b?.label||'Bowl',b?.gameId);
  const proHall=[];
  for(const entry of env.nfl?.()?.school(t.name)?.top||[]){
   const c=entry?.c;
   if(!c?.hof||c.schoolId!=null&&!same(c.schoolId,t.id))continue;
   const row={name:c.name,pos:c.pos,draftYear:c.draftYear};
   proHall.push(row);
   if(valid(c.draftYear))season(c.draftYear).hall.push({...row,playerId:c.id});
  }
  const rows=[...byYear.values()].sort((a,b)=>b.year-a.year);
  const years=key=>rows.filter(s=>s[key]).map(s=>s.year);
  const conf=years('conference'),pending=conf.includes(+u.year)&&!u.offseason?.completed?.includes('review');
  const summary={national:years('national'),conference:{years:conf,total:Math.max(conf.length,(Number(t.allTimeRecord?.confTitles)||0)+Number(pending))},
   bowls:rows.flatMap(s=>s.bowls.map(({year,label})=>({year,label}))),awards:rows.flatMap(s=>s.awards),
   coachOfYear:years('coy'),rivalry,proHall};
  return {summary,rows};
 }
 function read(t){return t?collect(t).summary:null}
 // One high per category from saved box scores. Keep the original school
 // identity and game ID even if a commissioner later renames either team.
 function gameRecords(t,games,year){
  const categories=[['passYds','Passing yards'],['rushYds','Rushing yards'],['recYds','Receiving yards'],['sacks','Sacks']];
  const best=new Map(),seen=new Set();
  for(const [season,finals] of games){
   if(!validYear(season)||year&&season>year)continue;
   for(const g of finals){
    const side=same(g.home?.id,t.id)?'home':same(g.away?.id,t.id)?'away':null;
    const opp=side&&g[side==='home'?'away':'home'];
    if(!side||opp?.id==null||same(opp.id,t.id)||seen.has(String(g.id))||g.score.home<0||g.score.away<0)continue;
    const rows=g.playerStats?.[side];if(!Array.isArray(rows))continue;
    seen.add(String(g.id));
    for(const row of rows){
     if(row?.id==null||!row.name||!row.stats)continue;
     for(const [key,label] of categories){
      const value=row.stats[key],prior=best.get(key);
      if(!Number.isFinite(value)||value<=0||prior&&value<prior.value)continue;
      const tied=prior&&value===prior.value;
      if(tied&&(prior.year<season||prior.year===season&&prior.week<=(g.week||0))){prior.ties++;continue}
      best.set(key,{key,label,value,playerId:row.id,player:row.name,pos:row.pos,year:season,week:g.week||0,
        gameId:g.id,school:g[side].name,opponent:opp.name,ties:tied?prior.ties+1:0});
     }
    }
   }
  }
  return categories.map(([key])=>best.get(key)).filter(Boolean);
 }
 function museum(t){
  if(!t)return null;
  const u=env.getUniverse(),{summary,rows}=collect(t);
  const gamesDeferred=!!env.gamesDeferred?.(),games=new Map();
  // Scan the loaded archive once. Never hydrate either archive on a render.
  if(!gamesDeferred)for(const g of u.gameArchive||[]){
   if(!g?.final||g.id==null||!Number.isFinite(g.score?.home)||!Number.isFinite(g.score?.away))continue;
   if(!same(g.home?.id,t.id)&&!same(g.away?.id,t.id)&&g.home?.id!=null&&g.away?.id!=null)continue;
   if(!games.has(+g.season))games.set(+g.season,[]);
   games.get(+g.season).push(g);
  }
  const seasons=[];
  for(const s of rows){
   const awards=s.awards.filter(a=>!coachAward(a));
   const keys=['national','conference','coy','rivalry'].filter(k=>s[k]);
   if(s.bowls.length)keys.push('bowls');
   if(awards.length)keys.push('awards');
   if(s.hall.length)keys.push('prohall');
   if(!keys.length)continue;
   const results=[];
   function result(kind,label,id,won=true){
    const matches=[];
    for(const g of games.get(s.year)||[]){
     if(id!=null&&!same(id,g.id))continue;
     const home=s.owns(g.home?.id,g.home?.name),away=s.owns(g.away?.id,g.away?.name);
     if(home===away)continue;
     const opponent=home?g.away:g.home,us=home?g.score.home:g.score.away,them=home?g.score.away:g.score.home;
     if(!opponent||us===them||(us>them)!==won)continue;
     if(kind==='rivalry'){
      if(!same(opponent.id,t.rivalry.rivalId)||g.label!=='Regular season')continue;
     }else if(kind==='conference'){
      if(g.label==='National Championship'||!g.label?.endsWith(' Championship'))continue;
     }else if(g.label!==label&&!(kind==='bowls'&&label==='Bowl'&&id!=null))continue;
     if(kind==='national'&&s.runnerUp?.id!=null&&opponent.id!=null&&!same(opponent.id,s.runnerUp.id))continue;
     matches.push({kind,label:kind==='rivalry'?label:g.label,id:g.id,us,them,opponent:s.opponentFor(opponent.id,opponent.name)});
    }
    results.push(matches.length===1?matches[0]:{kind,label,opponent:kind==='national'?s.runnerUp:null});
   }
   if(s.national)result('national','National Championship');
   if(s.conference)result('conference','Conference Championship');
   for(const b of s.bowls)result('bowls',b.label,b.gameId);
   if(s.rivalry)result('rivalry',summary.rivalry.trophy,s.rivalry.gameId,s.rivalry.won);
   seasons.push({year:s.year,school:s.school,record:s.record,coach:s.coach,keys,awards,hall:s.hall,games:results});
  }
  return {summary,seasons,gamesDeferred,records:gameRecords(t,games,u.year)};
 }
 return {read,museum};
}

if(typeof module==='object'&&module.exports){
 module.exports={makeTrophyCase};
}else{
 const trophies=makeTrophyCase({getUniverse:()=>universe,nfl:()=>globalThis.DynastyNfl,gamesDeferred:()=>typeof gamesAreDeferred==='function'&&gamesAreDeferred()});
 globalThis.DynastyTrophyCase=trophies;
 const tcEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let tcView=null;
 function renderTrophyCase(){
  if(!universe?.teams)return;
  const t=selected(),world=universe;
  if(!t)return;
  let host=$('#trophyCase');
  if((!host||!host.isConnected)&&typeof document!=='undefined'&&document.getElementById){
   const anchor=document.getElementById('coachRivals')||document.getElementById('proPipeline')||document.getElementById('conferenceOutlook');
   if(anchor?.insertAdjacentElement){host=document.createElement('div');host.id='trophyCase';host.className='card trophy-case-card';anchor.insertAdjacentElement('afterend',host)}
  }
  if(!host)return;
  const {summary:c,seasons,gamesDeferred,records}=trophies.museum(t),r=c.rivalry;
  if(tcView?.world!==world||tcView.team!==t)tcView={world,team:t,key:null,year:null};
  const view=tcView;
  const current=()=>universe===world&&selected()===t&&tcView===view&&host.isConnected;
  const shelves=[
   ['national','National titles',c.national.length],['conference','Conference titles',c.conference.total],
   ['bowls','Bowl wins',c.bowls.length],['awards','National awards',seasons.reduce((n,s)=>n+s.awards.length,0)],
   ['coy','Coach of the Year',c.coachOfYear.length],['prohall','Pro Hall of Fame',c.proHall.length]
  ];
  if(r)shelves.push(['rivalry',r.trophy,r.held?'Home':r.played?'Away':'—']);
  const total=shelves.reduce((n,[key,,count])=>n+(key==='rivalry'?Number(r.held):count),0);
  const matching=key=>seasons.filter(s=>!key||s.keys.includes(key));
  const esc=tcEsc;
  const teamLink=(team,kind)=>team.id!=null&&world.teams.some(x=>String(x.id)===String(team.id))&&globalThis.DynastyEncyclopedia?.open?
   `<button type="button" class="tc-link" data-tc-${kind}="${esc(team.id)}">${esc(team.name)}<span aria-hidden="true"> ↗</span></button>`:esc(team.name);
  const person=(kind,id,name)=>{
   const linked=id!=null&&(kind==='coach'?coachById(id):findPlayer(id)||archiveIsDeferred());
   return linked?`<button type="button" class="tc-link" data-tc-${kind}="${esc(id)}">${esc(name)}<span aria-hidden="true"> ↗</span></button>`:`<span>${esc(name)}</span>`;
  };
  function shelf([key,label,count]){
   const first=matching(key)[0],empty=key==='rivalry'?!r.played:!count;
   const available=first||(!empty&&key!=='rivalry');
   const detail=key==='rivalry'?(r.played?`${r.w}–${r.l} vs ${r.rival}`:`vs ${r.rival}`):
    first?(key==='prohall'?'Drafted ':'Latest ')+first.year:empty?'Still to win':'Year unknown';
   return `<button type="button" data-tc="${key}" class="tc-shelf${empty?' is-empty':''}" aria-pressed="${view.key===key}"${available?'':' disabled'}>
    <span>${esc(label)}</span><strong>${esc(count)}</strong><small>${esc(detail)}</small></button>`;
  }
  function game(g){
   const score=g.id==null?'':`<strong>${g.us>g.them?'W':'L'} ${g.us}–${g.them}</strong>`;
   const action=g.id!=null?`<button type="button" class="tc-game" data-tc-game="${esc(g.id)}">Game Center</button>`:
    gamesDeferred?'':'<small>Game unavailable</small>';
   return `<li class="tc-row"><div><b>${esc(g.label)}</b>${g.opponent?`<div>vs ${teamLink(g.opponent,'opponent')}</div>`:''}</div>${score}${action}</li>`;
  }
  function detail(s){
   if(!s)return view.key==='conference'?'Only the all-time title count was saved.':
    view.key==='prohall'?c.proHall.map(h=>esc(h.name)).join(' · '):'Win a title, a bowl or an award to open your first season here.';
   const honors=s.awards.map(a=>`<li class="tc-row"><b>${esc(a.name)}</b>${person('player',a.playerId,[a.pos,a.player].filter(Boolean).join(' '))}</li>`);
   for(const h of s.hall)honors.push(`<li class="tc-row"><b>Pro Hall of Fame · Draft class of ${s.year}</b>${person('player',h.playerId,h.name)}</li>`);
   return `<div class="tc-record"><b>${s.year} · ${esc(s.school)}</b><strong>${esc(s.record||'Record unavailable')}</strong></div>
    ${s.coach?`<div class="tc-coach">${s.keys.includes('coy')?'Coach of the Year':'Head coach'} ${person('coach',s.coach.id,s.coach.name)}</div>`:''}
    ${s.games.length?`<ul>${s.games.map(game).join('')}</ul>${gamesDeferred?'<button type="button" class="tc-game" data-tc-load>Load archived games</button>':''}`:''}
    ${honors.length?`<ul>${honors.join('')}</ul>`:''}`;
  }
  function recordBook(){
   if(!gamesDeferred&&!records.length)return '';
   const color=(v,d)=>/^#[\da-f]{6}$/i.test(v)?v:d;
   const badges=records.map((x,i)=>`<button type="button" data-tc-record="${i}" class="tc-record-card">
     <span>${esc(x.label)}</span><strong>${x.value}</strong><b>${esc(x.player)}</b>
     <small>${esc(x.school||t.name)} · ${x.year}${x.week?' · W'+esc(x.week):''}</small>
     <small>${x.opponent?'vs '+esc(x.opponent):'View game'}${x.ties?' · tied '+x.ties+'×':''} ↗</small>
    </button>`).join('');
   return `<details class="tc-book" ${view.book?'open':''}>
    <summary>Single-game records <small>${gamesDeferred?'Saved box scores':'Select a record to revisit the game'}</small></summary>
    ${gamesDeferred?'<button type="button" class="tc-game" data-tc-load-records>Load saved records</button>':
      `<div class="tc-records" style="--record-team:${color(t.primary,'#294362')};--record-trim:${color(t.secondary,'#f4d18b')}">${badges}</div>`}
    </details>`;
  }
  function draw(focus){
   const list=matching(view.key),s=list.find(x=>x.year===view.year)||list[0];
   const title=shelves.find(([key])=>key===view.key)?.[1]||'All honors';
   host.innerHTML=`<div class="tc-heading">${globalThis.DynastyArt?.img('championship-ring','dl-art dl-art-head')||''}
    <div><div class="eyebrow">TROPHY CASE</div><h3>School museum</h3></div>
    <div class="tc-program">${teamLink(t,'team')}<small>${total?total+(total===1?' honor':' honors'):'No honors yet'}</small></div></div>
    <div class="tc-shelves">${shelves.map(shelf).join('')}</div>${recordBook()}
    <div class="tc-panel"><div class="tc-tools"><b>${esc(title)}</b>
    ${view.key?'<button type="button" class="tc-link" data-tc-all>All honors</button>':''}
    ${s?`<label>Season <select data-tc-season>${list.map(x=>`<option${x===s?' selected':''}>${x.year}</option>`).join('')}</select></label>`:''}</div>
    <div data-tc-detail aria-live="polite">${detail(s)}</div><div role="status" class="tc-status"></div></div>`;
   const status=host.querySelector('.tc-status');
   for(const b of host.querySelectorAll('[data-tc], [data-tc-all]'))b.onclick=()=>{
    view.key=b.dataset.tc||null;view.year=null;draw(view.key?'[data-tc="'+view.key+'"]':'[data-tc-season]');
   };
   const picker=host.querySelector('[data-tc-season]');
   if(picker)picker.onchange=()=>{view.year=+picker.value;draw('[data-tc-season]')};
   for(const b of host.querySelectorAll('[data-tc-team],[data-tc-opponent]'))b.onclick=()=>{
    const team=world.teams.find(x=>String(x.id)===(b.dataset.tcTeam??b.dataset.tcOpponent));
    if(!current()||!team)return;
    globalThis.DynastyEncyclopedia.open({kind:'team',id:team.id,name:team.name});
    if(team===t&&typeof notebookJump==='function')notebookJump('programHeritage');
   };
   for(const b of host.querySelectorAll('[data-tc-coach]'))b.onclick=()=>{if(current())showCoachProfile(s.coach.id)};
   for(const b of host.querySelectorAll('[data-tc-game]'))b.onclick=()=>{
    const g=s.games.find(x=>x.id!=null&&String(x.id)===b.dataset.tcGame);
    if(current()&&g)showGameCenter(g.id);
   };
   const book=host.querySelector('.tc-book');
   if(book)book.ontoggle=()=>{if(current()&&book.isConnected)view.book=book.open};
   for(const button of host.querySelectorAll('[data-tc-record]'))button.onclick=()=>{
    const row=records[Number(button.dataset.tcRecord)];
    if(current()&&button.isConnected&&row)showGameCenter(row.gameId);
   };
   for(const load of [host.querySelector('[data-tc-load]'),host.querySelector('[data-tc-load-records]')])if(load)load.onclick=async()=>{
    if(!current())return;
    if(book?.open)view.book=true;
    if(!current())return;
    load.disabled=true;status.textContent='Loading games…';
    try{await ensureGamesLoaded();if(current())renderTrophyCase()}
    catch{if(current()){load.disabled=false;status.textContent='Could not load games. Try again.'}}
   };
   for(const b of host.querySelectorAll('[data-tc-player]'))b.onclick=async()=>{
    const id=[...s.awards,...s.hall].find(p=>String(p.playerId)===b.dataset.tcPlayer)?.playerId;
    if(!current()||id==null)return;
    if(!findPlayer(id)&&archiveIsDeferred()){
     b.disabled=true;status.textContent='Loading career…';
     try{await ensureArchiveLoaded()}
     catch{if(current()){b.disabled=false;status.textContent='Could not load this career. Try again.'}return}
    }
    if(!current()||!b.isConnected)return;
    b.disabled=false;status.textContent='';
    if(findPlayer(id))showPlayerProfile(id);
    else{b.disabled=true;status.textContent='This career was not saved.'}
   };
   if(focus)host.querySelector(focus)?.focus({preventScroll:true});
  }
  draw();
 }
 const renderProgramBeforeTrophies=TAB_RENDERERS.program;
 TAB_RENDERERS.program=()=>{renderProgramBeforeTrophies();renderTrophyCase()};
}
