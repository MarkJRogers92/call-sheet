// v0.10.1 interactive Game Day surface. Live play is isolated until the player makes the final result official.
let v2InteractiveGameDay=null;
function v2GameDayUIKey(g){return v2GameLabKey(g)}
function v2GameDayUILiveContext(){
  const g=findUserGame();if(!g)return null;const home=T(g.home),away=T(g.away);if(!home||!away)return null;
  return{g,home,away,key:v2GameDayUIKey(g)}
}
function v2GameDayUIDigest(ctx=v2GameDayUILiveContext()){return ctx?v2LabIntegrity(ctx.g,ctx.home,ctx.away):null}
function v2GameDayUIAssertUnchanged(before,ctx){const after=v2GameDayUIDigest(ctx);if(before!==after)throw new Error('Game Day preview mutated live dynasty state.')}
function v2GameDayUIPrepare(playbook,rules,mode='plays'){
  const ctx=v2GameDayUILiveContext(),api=globalThis.DynastyGameEngineV2GameDay;if(!ctx||!api)throw new Error('No upcoming game is available for Game Day.');
  const before=v2GameDayUIDigest(ctx),hc=v2LabClone(ctx.home),ac=v2LabClone(ctx.away);
  applyGameplanWear(hc,ac.name);applyGameplanWear(ac,hc.name);
  const homeProfile=gameProfiles(hc,ac.name),awayProfile=gameProfiles(ac,hc.name);
  const session=api.createSession({gameId:`v0101-gameday-${ctx.key}`,seed:`v0101-gameday-${ctx.key}`,home:ctx.home,away:ctx.away,homeProfile,awayProfile,homeFieldRating:homeFieldFor(ctx.home),playbook,year:universe.year,week:ctx.g.week??universe.week+1,rules});
  api.advanceOne(session);v2GameDayUIAssertUnchanged(before,ctx);
  v2InteractiveGameDay={key:ctx.key,session,integrity:before,actions:[],mode:mode==='moments'?'moments':'plays'};v2GameDayUIPersist();renderV2InteractiveGameDay();return session
}
// A fixture seed, its kickoff playbook and the coaching actions reproduce a paused game.
let v2GameDayHoldFinal=false;
function v2GameDayUIPersist(){
  if(!universe)return;
  if(!v2InteractiveGameDay){if(universe.liveGameDay){delete universe.liveGameDay;autosaveAfter('game')}return}
  const {key,session,actions}=v2InteractiveGameDay;
  universe.liveGameDay={version:1,key,playbook:session.state.playbook??null,rules:session.state.rules??null,actions:actions.slice(),mode:v2InteractiveGameDay.mode||'plays',skipRoutine:session.skipRoutine===true,calls:!!session.driveCall};
  autosaveAfter('game')
}
function v2GameDayUIApply(api,session,action){if(action==='next')return api.advanceOne(session);if(action==='decision')return api.advance(session);if(action==='delegate')return api.simulate(session,()=> 'delegate');if(typeof action==='string'&&action.startsWith('choice:'))return api.resolve(session,action.slice(7));throw new Error(`Unknown Game Day action ${action}`)}
function v2GameDayUIRestore(){
  if(v2InteractiveGameDay||!universe?.liveGameDay)return false;const saved=universe.liveGameDay,ctx=v2GameDayUILiveContext();
  if(!ctx||saved.key!==ctx.key||!Array.isArray(saved.actions)){delete universe.liveGameDay;return false}
  try{// A game saved before routine fourth downs were skipped replays under the rules it was played with.
  const session=v2GameDayUIPrepare(saved.playbook,saved.rules&&typeof saved.rules==='object'?saved.rules:false,saved.mode==='moments'?'moments':'plays',saved.skipRoutine===true,saved.calls===true),api=globalThis.DynastyGameEngineV2GameDay;for(const a of saved.actions){v2GameDayUIApply(api,session,a);v2InteractiveGameDay.actions.push(a)}v2InteractiveGameDay.integrity=v2GameDayUIDigest(ctx);universe.liveGameDay.actions=v2InteractiveGameDay.actions.slice();return true}
  catch(err){console.error(err);v2InteractiveGameDay=null;delete universe.liveGameDay;setStatus('The saved live game could not be rebuilt, so it was set aside.');return false}
}
// Finish a live game with the staff and record it. Used before anything else would play this week.
function v2GameDayUIFinishPending(){
  v2GameDayUIRestore();if(!v2InteractiveGameDay)return null;const api=globalThis.DynastyGameEngineV2GameDay,ctx=v2GameDayUILiveContext();
  if(!ctx||v2InteractiveGameDay.key!==ctx.key){v2InteractiveGameDay=null;v2GameDayUIPersist();return null}
  const session=v2InteractiveGameDay.session;if(session.state.status!=='final'){v2GameDayUIApply(api,session,'delegate');v2InteractiveGameDay.actions.push('delegate')}
  return v2GameDayUIRecord()
}
// A live game cannot be recorded while Coach's Desk decisions are pending, so refuse to start one rather than
// let the player finish a game that then cannot count. Restoring a saved live game is deliberately not gated.
function v2GameDayUIAssertStartable(){
  if(hasPendingCareerChoice())throw new Error('Choose your next job before playing this week.');
  if(hasPendingWeeklyDecisions())throw new Error('Make this week’s decisions first.')
}
function v2GameDayUIStartBigMoments(){
 v2GameDayUIAssertStartable();v2GameDayUIPrepare(undefined,undefined,'moments');v2GameDayUIRun('decision');return v2InteractiveGameDay?.session||null
}
function v2GameDayUIRun(action){
  const ctx=v2GameDayUILiveContext(),api=globalThis.DynastyGameEngineV2GameDay;if(!ctx||!api||!v2InteractiveGameDay)throw new Error('Game Day session is unavailable.');
  const before=v2GameDayUIDigest(ctx),session=v2InteractiveGameDay.session;
  if(action.startsWith('choice:')){const d=api.pendingDecision(session),id=action.slice(7);if(d)v2InteractiveGameDay.lastCall={label:id==='delegate'?`Staff: ${v2GameDayUIOptionLabel(d,d.defaultOption)}`:v2GameDayUIOptionLabel(d,id),win:v2GameDayUIWinChance(session),at:(session.state.events||[]).length+1}}
  v2GameDayUIApply(api,session,action);v2InteractiveGameDay.actions.push(action);
  if(v2InteractiveGameDay.mode==='moments'&&action.startsWith('choice:')&&session.state.status!=='final'){
   v2GameDayUIApply(api,session,'decision');v2InteractiveGameDay.actions.push('decision');
  }
  v2GameDayUIAssertUnchanged(before,ctx);
  if(session.state.status==='final'&&!api.pendingDecision(session)&&!v2GameDayHoldFinal){try{v2GameDayUIRecord();return}catch(err){console.error(err);setStatus(`Final not recorded yet: ${err.message||err} Choose Record Final to try again.`)}}
  v2GameDayUIPersist();renderV2InteractiveGameDay()
}
// A game finished on this tab opens its own result page.
function v2GameDayUIShowFinal(){if(document.querySelector('.tab.active')?.id==='gamelab')globalThis.DynastySubpages?.show('gamelab','last')}
function v2GameDayUIRecord(options={}){
  if(!v2InteractiveGameDay)throw new Error('No Game Day session is available to record.');
  const out=recordInteractiveV2GameDay(v2InteractiveGameDay.session,{...options,expectedIntegrity:v2InteractiveGameDay.integrity});
  v2InteractiveGameDay=null;delete universe.liveGameDay;setStatus(`Game Day recorded: ${out.result.away} ${out.result.ap} – ${out.result.hp} ${out.result.home}.`);render();v2GameDayUIShowFinal();return out
}
// Live names with the players attributed to each play so far. Attribution is deterministic in event order, so the
// names shown live are the ones the final box score records. Recomputed only when new events arrive.
let v2GameDayUIActorCache=null;
function v2GameDayUINames(session){
  const lab=globalThis.DynastyGameEngineV2Lab,actors=globalThis.DynastyGameEngineV2Attribution,events=session?.state?.events||[];
  if(!lab?.withActors||!actors||typeof v2AttributionContext!=='function')return session.names;
  if(v2GameDayUIActorCache?.session===session&&v2GameDayUIActorCache.count===events.length)return v2GameDayUIActorCache.names;
  let names=session.names;
  try{const ctx=v2GameDayUILiveContext();if(ctx)names=lab.withActors(session.names,actors.attributeGame(session.state,{home:v2AttributionContext(ctx.home),away:v2AttributionContext(ctx.away)}))}catch(err){names=session.names}
  v2GameDayUIActorCache={session,count:events.length,names};return names
}
function v2GameDayUIEventText(event,names){
  if(event?.type==='coaching_decision'){
    const api=globalThis.DynastyGameEngineV2GameDay,label=id=>api?.DRIVE_LABELS?.[id]||api?.DEFENSE_LABELS?.[id]||String(id||'').replaceAll('_',' ');
    const chosen=event.selectedOption==='delegate'?`staff: ${label(event.resolvedAction)}`:label(event.selectedOption);
    return`${event.decisionType==='drive_call'?'DRIVE CALL':event.decisionType==='defense_call'?'DEFENSIVE CALL':'COACH DECISION'} · ${chosen}`
  }
  return globalThis.DynastyGameEngineV2Lab?.eventText(event,names)||String(event?.type||'event').replaceAll('_',' ')
}
// The stadium and weather this game is being played in, with what they mean for the game.
function v2GameDayUIConditions(session){
  const d=v2ConditionsLine(session.state.rules?.conditions);if(!d)return'';
  return`<div class="v2-gameday-conditions" data-severity="${d.severity}"><strong>${gameEscape(d.headline)}</strong>${d.notes.length?`<span>${gameEscape(d.notes.join(' · '))}</span>`:''}</div>`
}
function v2GameDayUIScoreboard(session){
  const s=session.state,lab=globalThis.DynastyGameEngineV2Lab,context=s.status==='final'?'Final':`${lab?.clockLabel(s)||''}${lab?.downLabel(s)?` · ${lab.downLabel(s)}`:''}`;
  return`<div class="v2-gameday-scoreboard"><div class="v2-gameday-team away">${teamLogoHTML(s.away?.id,42,'team-logo--inline')}<span>${gameEscape(session.names.away)}</span><b>${s.score.away}</b></div><div class="v2-gameday-center"><strong>${gameEscape(context)}</strong><small>${s.possession?`${gameEscape(session.names[s.possession])} ball · ${s.timeouts.away} TO / ${s.timeouts.home} TO`:''}</small></div><div class="v2-gameday-team home"><b>${s.score.home}</b><span>${gameEscape(session.names.home)}</span>${teamLogoHTML(s.home?.id,42,'team-logo--inline')}</div></div>`
}
// Which side the coach is on, and the live win-chance estimate from that side (presentation only).
function v2GameDayUIUserSide(session){return selected()?.name===session.names.home?'home':'away'}
function v2GameDayUIWinOptions(session){const m=globalThis.DynastyGameDayMomentum;return{homeEdge:Number(session.homeFieldRating)||0,strengthEdge:m?.strengthEdge?m.strengthEdge(session.inputs):0}}
function v2GameDayUIWinChance(session){const m=globalThis.DynastyGameDayMomentum;return m?Math.round(m.winChance(session.state,v2GameDayUIUserSide(session),v2GameDayUIWinOptions(session))*100):null}
function v2GameDayUIMomentum(session){return globalThis.DynastyGameDayMomentum?.panelHTML(session,v2GameDayUIUserSide(session),v2GameDayUIWinOptions(session))||''}
// What each call trades, in a line a coach can read at a glance.
const V2_GAMEDAY_CALL_HINTS={
  balanced:'No tilt either way.',ground:'Safer and slower. Fewer big plays.',quick:'High percentage, short gains, fewer sacks.',shots:'Bigger gains. More sacks and interceptions.',
  base:'No tilt either way.',pressure:'More sacks. A completion goes further.',coverage:'Takes away the deep ball. Gives up the run.',run_stop:'Stops the run. Thin behind it.'
};
const V2_GAMEDAY_DECISION_TITLES={timeout_call:'CLOCK RUNNING',drive_call:'YOUR DRIVE',defense_call:'DEFENSIVE CALL',fourth_down:'FOURTH DOWN',two_point_decision:'AFTER THE TOUCHDOWN',halftime_adjustment:'HALFTIME',late_game_tempo:'CLOCK MANAGEMENT'};
function v2GameDayUIOptionLabel(d,id){return d.options.find(o=>o.id===id)?.label||String(id||'').replaceAll('_',' ')}
function v2GameDayUIDecision(session){
  const d=globalThis.DynastyGameEngineV2GameDay?.pendingDecision(session);if(!d)return'';
  const calls=d.type==='drive_call'||d.type==='defense_call',win=v2GameDayUIWinChance(session),staff=v2GameDayUIOptionLabel(d,d.staffRecommendation);
  const option=o=>{
    const hint=calls?V2_GAMEDAY_CALL_HINTS[o.id]:'',current=d.type==='drive_call'&&o.id===d.lastCall,cls=[o.id===d.staffRecommendation?'recommended':'',calls&&o.id!=='delegate'?'v2-gameday-call':''].filter(Boolean).join(' ');
    return`<button type="button" data-v2-gameday-choice="${gameEscape(o.id)}"${cls?` class="${cls}"`:''}><span>${gameEscape(o.label)}</span>${hint?`<small>${gameEscape(hint)}</small>`:''}${current?'<em>Last drive</em>':''}</button>`
  };
  return`<div class="v2-gameday-decision" data-decision-type="${gameEscape(d.type)}">${d.type==='fourth_down'?(globalThis.DynastyArt?.img('goalposts','dl-art dl-art-decision')||''):''}<div class="eyebrow">${gameEscape(V2_GAMEDAY_DECISION_TITLES[d.type]||'HEAD COACH DECISION')}</div><h3>${gameEscape(d.situation)}</h3><div class="muted">Staff recommendation: <strong>${gameEscape(staff)}</strong>${d.reason?` (${gameEscape(d.reason)})`:''}${win!=null?` · Win chance now <strong>${win}%</strong>`:''}</div><div class="button-row${calls?' v2-gameday-calls':''}">${d.options.map(option).join('')}</div></div>`
}
// The field: where the ball is, which way the offense is going and where the first down is. Home defends the right
// end zone, so the home offense drives left to right.
function v2GameDayUIField(session){
  const s=session.state;if(s.status==='final'||!s.possession||s.fieldPosition==null)return'';
  const home=s.possession==='home',toGoal=100-s.fieldPosition,x=home?s.fieldPosition:100-s.fieldPosition,line=Math.min(100,s.fieldPosition+(s.distance||0)),lx=home?line:100-line,pct=v=>(8+v*.84).toFixed(2);
  const lab=globalThis.DynastyGameEngineV2Lab,text=`${session.names[s.possession]} ball, ${lab?.downLabel(s)||''}, ${toGoal} yards from the end zone`;
  const marks=[10,20,30,40,50,60,70,80,90].map(v=>`<i style="left:${pct(v)}%"><b>${v<=50?v:100-v}</b></i>`).join('');
  return`<div class="v2-live-field" role="img" aria-label="${gameEscape(text)}" data-direction="${home?'right':'left'}"><div class="v2-live-turf"></div><div class="v2-live-endzone away"><span>${gameEscape(globalThis.DynastyMascots?.nickname(s.away?.id)||session.names.away)}</span></div><div class="v2-live-endzone home"><span>${gameEscape(globalThis.DynastyMascots?.nickname(s.home?.id)||session.names.home)}</span></div>${marks}${s.period<=4&&line<100?`<u style="left:${pct(lx)}%" title="First down"></u>`:''}<s style="left:${pct(x)}%"><span>${home?'▶':'◀'}</span></s></div>`
}
// v0.28: the animated field. The live screen is redrawn after every action, so the angled 3D field
// (game-cast-field.js) is remounted each time with the plays so far, animating only those added since the last draw
// and then holding on the next snap. The 2D strip stays as the fallback (before kickoff, or without a canvas) and its
// description becomes the field's accessible name. Presentation only: nothing here touches the session.
function v2GameDayUIMountField(host,session){
  const field=globalThis.DynastyGameCastField,slot=host.querySelector('[data-v2-live-field3d]');if(!field||!slot)return false;
  try{
    const names=v2GameDayUINames(session),rows=v2PlayLogProjection(session.state,{playActors:names.actors||{}});
    if(!rows.length){slot.remove();return false}
    const s=session.state,brand=id=>globalThis.DynastyProgramBranding?.brandFor?.(id)||null,ui=v2InteractiveGameDay;
    const rest=s.status!=='final'&&s.possession&&s.fieldPosition!=null?{side:s.possession,los:s.fieldPosition,toGo:s.period<=4?s.distance:0}:null;
    const fromRow=ui?.fieldRows??rows.length;
    const ctrl=field.mount(slot,{rows,live:true,fromRow,rest,meta:{names:names.players||{},home:{name:session.names.home,brand:brand(s.home?.id)},away:{name:session.names.away,brand:brand(s.away?.id)}}});
    if(!ctrl){slot.remove();return false}
    if(ui)ui.fieldRows=rows.length;
    const strip=host.querySelector('.v2-live-field'),label=strip?.getAttribute('aria-label');
    if(label)slot.querySelector('canvas')?.setAttribute('aria-label',label);
    strip?.remove();return true;
  }catch(err){console.error(err);slot.remove();return false}
}
// What the last call led to: the play that followed it and how the win chance moved.
function v2GameDayUIConsequence(session){
  const last=v2InteractiveGameDay?.lastCall,events=session.state.events||[];if(!last||events.length<=last.at)return'';
  const play=events.slice(last.at).find(e=>['scrimmage','interception','fumble','field_goal','punt','extra_point','two_point','penalty'].includes(e.type));if(!play)return'';
  // Measured straight after that play, so a score three drives later is not blamed on this call.
  const m=globalThis.DynastyGameDayMomentum,now=m&&play.state?Math.round(m.winChance(play.state,v2GameDayUIUserSide(session),v2GameDayUIWinOptions(session))*100):null,delta=now!=null&&last.win!=null?now-last.win:null,text=v2GameDayUIEventText(play,v2GameDayUINames(session));
  return`<div class="v2-gameday-consequence" role="status"><span>Your call: <strong>${gameEscape(last.label)}</strong></span><span>Next play: ${gameEscape(text)}</span>${delta!=null?`<b class="${delta>0?'up':delta<0?'down':''}">${delta>0?'▲':delta<0?'▼':'■'} ${Math.abs(delta)} · win chance ${now}% after it</b>`:''}</div>`
}
function v2GameDayUIFeed(session){
  const rows=(session.state.events||[]).slice(-18).reverse();if(!rows.length)return'<div class="muted">Kickoff is next.</div>';
  const feedNames=v2GameDayUINames(session);
  return rows.map(e=>`<div class="v2-gameday-feed-row"><span>${gameEscape(globalThis.DynastyGameEngineV2Lab?.clockLabel(e.state)||'')}</span><strong>${gameEscape(v2GameDayUIEventText(e,feedNames))}</strong><b>${e.state?.score?.away??0}–${e.state?.score?.home??0}</b></div>`).join('')
}
function ensureV2InteractiveGameDayHost(){
  let host=document.querySelector('#v2InteractiveGameDay');if(host)return host;const next=document.querySelector('#nextGameCard');if(!next)return null;
  host=document.createElement('div');host.id='v2InteractiveGameDay';host.className='card v2-gameday-host';next.insertAdjacentElement('afterend',host);return host
}
// v0.19: the way into the game sits directly under the matchup, not under a page of preparation, and a live game
// takes the screen: everything that is not the game steps aside until the final (or until the coach asks for it).
let v2GameDayShowPrep=false;
function v2GameDayUILayout(host,live){
  const hero=document.querySelector('#gamedayEventHero'),tab=document.querySelector('#gamelab'),prev=host.previousElementSibling;
  if(hero&&typeof hero.insertAdjacentElement==='function'&&prev!==hero&&!(prev?.previousElementSibling===hero&&prev.querySelector?.('#detailedBox')))hero.insertAdjacentElement('afterend',host);
  if(!live)v2GameDayShowPrep=false;
  const on=!!live&&!v2GameDayShowPrep;if(tab?.classList)tab.classList[on?'add':'remove']('v2-live');
}
// During a live game the scouting page keeps the game above it, whichever way the coach got there.
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('dynasty:view',()=>{
  const button=document.querySelector('#v2InteractiveGameDay [data-v2-gameday-prep]'),shown=globalThis.DynastySubpages?.view('gamelab')==='matchup';
  if(!button||shown===v2GameDayShowPrep)return;
  v2GameDayShowPrep=shown;button.setAttribute('aria-pressed',shown);button.textContent=shown?'Hide scouting and prep':'Show scouting and prep';
  v2GameDayUILayout(document.querySelector('#v2InteractiveGameDay'),true);
});
function renderV2InteractiveGameDay(){
  const host=ensureV2InteractiveGameDayHost();if(!host)return;const ctx=v2GameDayUILiveContext(),api=globalThis.DynastyGameEngineV2GameDay;
  if(v2InteractiveGameDay&&v2InteractiveGameDay.key!==ctx?.key){v2InteractiveGameDay=null;v2GameDayUIPersist()}
  if(!v2InteractiveGameDay&&ctx)v2GameDayUIRestore();
  v2GameDayUILayout(host,!!v2InteractiveGameDay&&v2InteractiveGameDay.session.state.status!=='final');
  if(!ctx||!api){host.innerHTML=`<div class="muted">${typeof openingPreseason==='function'&&openingPreseason()?'Choose Begin Season in This Week to open your first matchup.':'Your next scheduled game will appear here.'}</div>`;return}
  if(!v2InteractiveGameDay){
    const lockAttr=(hasPendingCareerChoice()||hasPendingWeeklyDecisions())?' disabled title="Make this week’s decisions first."':'';
    host.innerHTML=`<div class="section-head"><div><h3>Coach the next game live</h3></div><div class="button-row"><button type="button" data-v2-gameday-start class="bi-primary"${lockAttr}>Coach It Live</button><button type="button" data-v2-gameday-moments${lockAttr}>Coach big moments</button></div></div>`;
    host.querySelector('[data-v2-gameday-moments]').onclick=()=>{try{v2GameDayUIStartBigMoments()}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}};
    host.querySelector('[data-v2-gameday-start]').onclick=()=>{try{v2GameDayUIAssertStartable();v2GameDayUIPrepare()}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}};return
  }
  const session=v2InteractiveGameDay.session,d=api.pendingDecision(session),final=session.state.status==='final';
  // A pending decision comes straight after the scoreboard and the field follows it, so the score and the whole
  // decision are on the first screen at any width (the field is up to 300px tall).
  const fieldHTML=`<div class="v2-live-field3d" data-v2-live-field3d></div>${v2GameDayUIField(session)}`,fieldBelow=!!d;
  host.innerHTML=`<div class="v2-gameday-head"><div><div class="eyebrow">LIVE GAME DAY${v2InteractiveGameDay.mode==='moments'?' · BIG MOMENTS':''}${final?' · FINAL':''}</div><h3>${gameEscape(session.names.away)} at ${gameEscape(session.names.home)}</h3></div></div>${v2GameDayUIScoreboard(session)}${fieldBelow?'':fieldHTML}${v2GameDayUIDecision(session)}${v2GameDayUIConsequence(session)}${fieldBelow?fieldHTML:''}<div class="v2-gameday-controls button-row">${!final&&!d?'<button type="button" data-v2-gameday-next>Next Play</button><button type="button" data-v2-gameday-decision>Advance to Next Decision</button>':''}${!final?'<button type="button" data-v2-gameday-delegate>Delegate Rest</button>':''}${final?'<button type="button" data-v2-gameday-record class="recommended">Record Final</button>':''}${!final?`<button type="button" class="v2-gameday-prep-toggle" data-v2-gameday-prep aria-pressed="${v2GameDayShowPrep}">${v2GameDayShowPrep?'Hide scouting and prep':'Show scouting and prep'}</button>`:''}</div>${v2GameDayUIConditions(session)}${v2GameDayUIMomentum(session)}<div class="v2-gameday-feed"><div class="v2-gameday-feed-head"><strong>Game feed</strong><span class="muted">Newest first</span></div>${v2GameDayUIFeed(session)}</div><div class="v2-shadow-safety"><strong>${final?'Final whistle.':'Live game.'}</strong> ${final?'Record the final to keep this result.':'Saved as you play. Your staff can finish this game when you advance the week.'}</div>`;
  v2GameDayUIMountField(host,session);
  host.querySelector('[data-v2-gameday-prep]')?.addEventListener('click',()=>{v2GameDayShowPrep=!v2GameDayShowPrep;renderV2InteractiveGameDay();globalThis.DynastySubpages?.show('gamelab',v2GameDayShowPrep?'matchup':'prep');document.querySelector(v2GameDayShowPrep?'#v2MatchupIntelligence':'#v2InteractiveGameDay')?.scrollIntoView?.({block:'start'})});
  host.querySelector('[data-v2-gameday-next]')?.addEventListener('click',()=>{try{v2GameDayUIRun('next')}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}});
  host.querySelector('[data-v2-gameday-decision]')?.addEventListener('click',()=>{try{v2GameDayUIRun('decision')}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}});
  host.querySelector('[data-v2-gameday-delegate]')?.addEventListener('click',()=>{try{v2GameDayUIRun('delegate')}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}});
  host.querySelector('[data-v2-gameday-record]')?.addEventListener('click',()=>{try{v2GameDayUIRecord()}catch(err){console.error(err);setStatus(`Game Day rolled back: ${err.message||err}`)}});
  host.querySelectorAll('[data-v2-gameday-choice]').forEach(button=>button.addEventListener('click',()=>{try{v2GameDayUIRun(`choice:${button.dataset.v2GamedayChoice}`)}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}}))
}
extendRender('gamelab',()=>renderV2InteractiveGameDay());
function v2GameDayUIGuard(name,original){return function(...args){if(v2InteractiveGameDay||universe?.liveGameDay){try{const out=v2GameDayUIFinishPending();if(out){setStatus(`Your live game is locked in: ${out.result.away} ${out.result.ap} – ${out.result.hp} ${out.result.home}.`);if(name!=='simWeek')return out}}catch(err){console.error(err);setStatus(`Your live game must be recorded first: ${err.message||err}`);return}}return original.apply(this,args)}}
simWeek=v2GameDayUIGuard('simWeek',simWeek);
// Sim Season loops on simWeek; finish the live game once up front so a refusal stops the loop.
if(typeof simSeason==='function'){const simSeasonBeforeLive=simSeason;simSeason=function(...args){if(v2InteractiveGameDay||universe?.liveGameDay){if(guidanceActionEligibility('simulate-season').allowed)delegateWeeklyDecisions(selected());try{v2GameDayUIFinishPending()}catch(err){console.error(err);setStatus(`Your live game must be recorded first: ${err.message||err}`);return}}return simSeasonBeforeLive.apply(this,args)}}
if(typeof simulateUserDetailed==='function'){
  const run=v2GameDayUIGuard('simulateUserDetailed',simulateUserDetailed);
  simulateUserDetailed=function simulateUserDetailedToFinal(){const before=universe.lastDetailedGame?.gameId,out=run();if(universe.lastDetailedGame?.gameId!==before)v2GameDayUIShowFinal();return out};
}
if(typeof watchUserDetailed==='function')watchUserDetailed=v2GameDayUIGuard('watchUserDetailed',watchUserDetailed);
// "Coach it live" from anywhere: open Game Day, start the live session if none is running, and bring it into view.
function v2GameDayUICoachLive(){
  const tab=document.querySelector('.tabs button[data-tab="gamelab"]');if(tab&&!tab.classList.contains('active'))tab.click();
  try{if(!v2InteractiveGameDay&&v2GameDayUILiveContext()){v2GameDayUIAssertStartable();v2GameDayUIPrepare()}else renderV2InteractiveGameDay()}catch(err){console.error(err);setStatus(`Game Day stopped: ${err.message||err}`)}
  const live=document.querySelector('#v2InteractiveGameDay');globalThis.DynastySubpages?.reveal(live);
  live?.scrollIntoView({behavior:'smooth',block:'start'})
}
document.addEventListener('click',e=>{if(e.target.closest('[data-coach-live]'))v2GameDayUICoachLive()});
globalThis.DynastyGameEngineV2LabBridge.interactive={coachLive:v2GameDayUICoachLive,start:v2GameDayUIPrepare,render:renderV2InteractiveGameDay,getSession:()=>v2InteractiveGameDay?.session||null,record:v2GameDayUIRecord,reset:()=>{v2InteractiveGameDay=null;renderV2InteractiveGameDay()}};
if(globalThis.__DL_TEST__){
  globalThis.__DL_TEST__.v2GameDayPreviewDigest=()=>v2GameDayUIDigest();
  globalThis.__DL_TEST__.v2GameDayPreviewState=()=>v2InteractiveGameDay?v2LabClone(v2InteractiveGameDay.session):null;
  globalThis.__DL_TEST__.v2GameDayCommitCurrent=(fault=null)=>v2GameDayUIRecord(fault?{testFault:fault}:{});
  // Rollback tests stage a final and record it by hand; real play records at the final whistle.
  globalThis.__DL_TEST__.v2GameDayHoldFinal=(on=true)=>{v2GameDayHoldFinal=!!on};
  globalThis.__DL_TEST__.v2GameDaySaved=()=>universe?.liveGameDay?JSON.parse(JSON.stringify(universe.liveGameDay)):null;
  globalThis.__DL_TEST__.v2GameDayForget=()=>{v2InteractiveGameDay=null};
}
