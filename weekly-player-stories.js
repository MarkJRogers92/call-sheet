// v0.10.2 Slice 4 — factual Player Story Cards on the weekly dashboard.
const v0102StoryApi=globalThis.DynastyPlayerStories;
function v0102StoryPlayerInput(t,p){
  const promise=(p.promises||[]).find(q=>q.status==='ACTIVE');return{id:p.id,name:p.name,pos:p.pos,year:p.year,grade:p.perceived??p.trueNow??60,upside:p.perceivedUpside??p.upside??60,role:p.role||'Development',morale:p.morale??70,transferRisk:transferRisk(p),health:p.health??100,injuryWeeks:p.injuryWeeks||0,redshirtActive:!!p.redshirtActive,promiseLabel:promise?.type?String(promise.type).replaceAll('_',' '):(p.promise&&p.promise!=='None'?p.promise:null),stats:{...(p.stats||{})}}
}
function weeklyStoryInputs(t){
  const players=(t.roster||[]).map(p=>({...v0102StoryPlayerInput(t,p),lastTrial:p.lastTrial,moments:p.moments,transferHistory:p.transferHistory}));
  const last=momentsLastFinal(t),upcoming=momentsNextGame(t);
  // Loaded archives are chronological. Limit repeated weekly reads to this
  // season and never hydrate old game files from a dashboard render.
  const games=[],archive=universe.gameArchive||[];
  if(last&&!last.scheduleOnly){
    for(let i=archive.length-1;i>=0;i--){
      const g=archive[i];if(g?.season<universe.year)break;
      if(g?.season===universe.year&&g.week<=last.week&&momentsGameSide(g,t))games.push(g);
    }
  }
  const recentPerformances=v0102StoryApi.recentPlayerPerformances(players,games,t.id,universe.year,last?.id);
  return {players,context:{teamId:t.id,season:universe.year,last,upcoming,challenge:v0102StarterChallenge(t),recentPerformances}};
}
function v0102PlayerStories(t=selected()){
  if(!t||!v0102StoryApi)return [];
  const {players,context}=weeklyStoryInputs(t);
  return v0102StoryApi.buildPlayerStories(players,{...context,limit:5});
}
function oneMorePlayerStory(t=selected()){
  if(!t||!v0102StoryApi)return null;
  const {players,context}=weeklyStoryInputs(t);
  return v0102StoryApi.oneMorePlayerStory(players,context);
}
function ensureV0102PlayerStoriesHost(){let host=document.querySelector('#v0102PlayerStories');if(host)return host;const command=document.querySelector('#dashboard .command-center');if(!command)return null;host=document.createElement('div');host.id='v0102PlayerStories';host.className='card v0102-player-stories';command.insertAdjacentElement('afterend',host);return host}
function v0102LatestRecordedPlayerMilestone(id,events=universe?.events||[]){return orderPlayerStoryEvents(events).find(e=>Array.isArray(e?.playerIds)&&e.playerIds.some(x=>String(x)===String(id)))||null}
function v0102PlayerMilestoneLabel(milestone){if(!milestone)return'';const phase=String(milestone.metadata?.phase||'').toUpperCase(),phaseLabel=phase==='SPRING'?'Spring camp':phase==='FALL'?'Fall camp':null;return`Previous recorded milestone · ${milestone.season}${milestone.week==null?'':` · Week ${milestone.week}`}${phaseLabel?` · ${phaseLabel}`:''}`}
function renderV0102PlayerStories(){
  const host=ensureV0102PlayerStoriesHost();if(!host)return;const t=selected(),stories=v0102PlayerStories(t);if(!t||!stories.length){host.hidden=true;return}host.hidden=false;
  host.innerHTML=`<div class="section-head"><div><div class="eyebrow">PLAYERS TO WATCH</div><h3>This week’s player stories</h3><div class="muted">Selected from real roster status, promises, role pressure and accumulated production.</div></div><span class="pill">${stories.length} active</span></div><div class="v0102-story-grid">${stories.map(s=>{const milestone=v0102LatestRecordedPlayerMilestone(s.playerId);return`<article class="v0102-story-card ${s.tone?`v0102-story-${gameEscape(s.tone)}`:''}" data-v0102-story="${gameEscape(s.type)}"><div class="v0102-story-kicker">${gameEscape(String(s.type).replaceAll('_',' '))}</div><button class="player-button v0102-story-name" data-player="${gameEscape(s.playerId)}">${gameEscape(s.name)}</button><div class="small muted">${gameEscape(s.pos)}</div><div class="compact">${gameEscape(s.summary)}</div>${milestone?`<div class="v0102-story-history"><small>${gameEscape(v0102PlayerMilestoneLabel(milestone))}</small><div>${gameEscape(milestone.summary)}</div></div>`:''}</article>`}).join('')}</div>`;attachPlayerLinks()
}
extendRender('dashboard',renderV0102PlayerStories);
if(globalThis.__DL_TEST__){
  globalThis.__DL_TEST__.weeklyPlayerStoriesDebug=()=>v0102PlayerStories().map(x=>({...x}));
  globalThis.__DL_TEST__.oneMorePlayerStory=()=>{const story=oneMorePlayerStory();return story?{...story}:null};
  globalThis.__DL_TEST__.weeklyPlayerStoryMilestone=(id,events)=>v0102LatestRecordedPlayerMilestone(id,events??universe?.events??[]);
  globalThis.__DL_TEST__.weeklyPlayerStoryMilestoneLabel=(id,events)=>v0102PlayerMilestoneLabel(v0102LatestRecordedPlayerMilestone(id,events??universe?.events??[]));
  globalThis.__DL_TEST__.weeklyPlayerStoriesForceFixture=()=>{const t=selected();if(!t||!t.roster?.length)return null;const p=t.roster[0];p.injuryWeeks=2;p.health=63;p.morale=42;renderV0102PlayerStories();return{id:p.id,name:p.name}}
}
