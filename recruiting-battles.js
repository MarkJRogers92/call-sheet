function makeRecruitingBattleSystem(){
 'use strict';
 function focusKey(u){return `${u?.year??0}:${u?.week??0}`}
 function focusRecord(r,teamId){return r?.recruitingFocus?.[String(teamId)]||null}
 function activeFocus(r,t,u){const x=focusRecord(r,t?.id);return !!x&&x.key===focusKey(u)}
 function focusCount(recruits,t,u){return (recruits||[]).filter(r=>activeFocus(r,t,u)).length}
 function toggleFocus(r,t,u,limit=3){
  if(!r||!t||!u)return{ok:false,reason:'No recruit selected.'};if(u.phase!=='regular')return{ok:false,reason:'Recruiting focus is available during the regular season.'};if(r.committed&&r.committed!==t.name)return{ok:false,reason:`${r.name||'This recruit'} is committed elsewhere.`};if(!r.targeted&&r.committed!==t.name)return{ok:false,reason:'Add this recruit to your board first.'};
  r.recruitingFocus??={};const key=String(t.id);if(activeFocus(r,t,u)){delete r.recruitingFocus[key];return{ok:true,active:false,remaining:Math.max(0,limit-focusCount(u.recruits,t,u))}}
  const used=focusCount(u.recruits,t,u);if(used>=limit)return{ok:false,reason:`All ${limit} weekly priority-push slots are already assigned.`};r.recruitingFocus[key]={key:focusKey(u),season:u.year,week:u.week};return{ok:true,active:true,remaining:Math.max(0,limit-used-1)};
 }
 function focusBoost(r,t,u){return activeFocus(r,t,u)?4:0}
 function raceSummary(rows=[],userId=null){
  if(!rows.length)return{rank:null,gap:null,leader:null,label:'No race'};const top=rows[0],userIndex=rows.findIndex(x=>x.t?.id===userId),user=userIndex>=0?rows[userIndex]:null,gap=user?Math.round((user.score-top.score)*10)/10:null;
  let label=userIndex===0?'Leading':userIndex===1&&gap>=-4?'Neck-and-neck':userIndex>=0&&gap>=-9?'Within striking distance':userIndex>=0?'Chasing':'Outside top group';return{rank:userIndex>=0?userIndex+1:null,gap,leader:top.t?.name||null,label};
 }
 function decisionWindow(r,u,summary){const w=u?.week??0,interest=r?.interest??0;if(r?.committed)return r.challenger?'Flip pressure':'Committed';if(w>=9||interest>=88)return'Decision nearing';if(w>=6&&summary?.gap!=null&&summary.gap>=-6)return'Tight race';if(w>=5)return'Board taking shape';return'Open recruitment'}
 function historyRow(r,summary,u){return{season:u.year,week:u.week,interest:Math.round(r.interest||0),trend:Math.round(r.trend||0),rank:summary.rank,gap:summary.gap,leader:summary.leader,committed:r.committed||null,challenger:r.challenger||null,pressure:Number.isFinite(r.pressure)?r.pressure:null}}
 function pushHistory(r,row,limit=16){r.battleHistory??=[];const last=r.battleHistory.at(-1);if(last&&last.season===row.season&&last.week===row.week)r.battleHistory[r.battleHistory.length-1]=row;else r.battleHistory.push(row);if(r.battleHistory.length>limit)r.battleHistory.splice(0,r.battleHistory.length-limit);return r.battleHistory}
 function rivalryRecruitNudge(t,r,teams=[],selectedId=null){
  if(!t||!r||r.committed)return null;
  const rivalId=t.rivalry?.rivalId??t.protectedRivalIds?.[0];
  if(rivalId==null)return null;
  const s=t.rivalry?.series;
  if(!(s?.lastResult==='W'||(s?.streak||0)>0))return null;
  const rival=(teams||[]).find(x=>String(x.id)===String(rivalId));
  if(!rival)return null;
  const top=r.funnel?.top5||r.funnel?.top3||[];
  const rivalIn=top.includes(rival.name)||r.leader===rival.name||r.challenger===rival.name||(rival.id===selectedId&&r.targeted);
  const teamIn=top.includes(t.name)||r.leader===t.name||r.challenger===t.name||(t.id===selectedId&&r.targeted);
  if(!rivalIn||!teamIn)return null;
  const bonus=(s?.streak||0)>=2?1.5:1.2;
  return{rivalName:rival.name,bonus,label:`Rivalry win over ${rival.name}`};
 }
 return{focusKey,focusRecord,activeFocus,focusCount,toggleFocus,focusBoost,raceSummary,decisionWindow,historyRow,pushHistory,rivalryRecruitNudge};
}
if(typeof module==='object'&&module.exports){module.exports={makeRecruitingBattleSystem}}
else{
 const recruitingBattleSystem=makeRecruitingBattleSystem(),RECRUITING_FOCUS_LIMIT=3;
 const recruitPitchBreakdownBeforeRivalry=recruitPitchBreakdown;
 recruitPitchBreakdown=function recruitPitchBreakdownWithRivalry(t,r){
  const items=recruitPitchBreakdownBeforeRivalry.apply(this,arguments);
  const nudge=recruitingBattleSystem.rivalryRecruitNudge(t,r,universe?.teams,selected()?.id);
  if(nudge)items.push([nudge.label,nudge.bonus]);
  return items;
 };
 const commitRecruitBeforeRivalry=typeof commitRecruit==='function'?commitRecruit:null;
 if(commitRecruitBeforeRivalry){
  commitRecruit=function commitRecruitWithRivalry(r,name){
   const t=T(name),rivalId=t?.rivalry?.rivalId??t?.protectedRivalIds?.[0],rival=rivalId!=null?teamById(rivalId):null;
   const top=r?.funnel?.top5||r?.funnel?.top3||[];
   const wasRivalContending=!!(rival&&r&&(top.includes(rival.name)||r.leader===rival.name||r.challenger===rival.name||(rival.id===selected()?.id&&r.targeted)));
   const ok=commitRecruitBeforeRivalry.apply(this,arguments);
   if(ok&&wasRivalContending&&t&&rival){
    t.rivalry??={rivalId:rival.id,series:{w:0,l:0,streak:0}};t.rivalry.series??={w:0,l:0,streak:0};
    rival.rivalry??={rivalId:t.id,series:{w:0,l:0,streak:0}};rival.rivalry.series??={w:0,l:0,streak:0};
    t.rivalry.series.recruitWins=(t.rivalry.series.recruitWins||0)+1;
    t.rivalry.series.lastRecruitWin={year:universe.year,recruitId:r.id,name:r.name,pos:r.pos,stars:r.stars,won:true};
    rival.rivalry.series.recruitLosses=(rival.rivalry.series.recruitLosses||0)+1;
    rival.rivalry.series.lastRecruitWin={year:universe.year,recruitId:r.id,name:r.name,pos:r.pos,stars:r.stars,won:false};
    r.recruitH2H={winnerId:t.id,loserId:rival.id};
    const u=selected();
    if(t===u||rival===u){
     const stars='★'.repeat(Math.max(1,Number(r.stars)||1));
     promiseState();const order=universe.nextEventId++;
     universe.events.push({id:`EVT_${order}`,type:'RIVAL_RECRUIT_WIN',season:universe.year,week:universe.week,timestampOrder:order,schoolIds:[t.id,rival.id],playerIds:[],coachIds:[],recruitIds:[r.id],recruitId:r.id,gameIds:[],importance:60,
      summary:t===u?`Beat ${rival.name} for ${stars} ${r.pos} ${r.name}.`:`${rival.name} beat you for ${stars} ${r.pos} ${r.name}.`});
    }
   }
   return ok;
  };
 }
 // A flip or a pulled offer takes the head-to-head win back; the next commitment then counts on its own.
 const decommitRecruitBeforeRivalry=decommitRecruit;
 decommitRecruit=function decommitRecruitWithRivalry(r){
  const ok=decommitRecruitBeforeRivalry.apply(this,arguments),mark=r?.recruitH2H;
  if(!ok||!mark)return ok;
  delete r.recruitH2H;
  for(const [id,key] of [[mark.winnerId,'recruitWins'],[mark.loserId,'recruitLosses']]){
   const s=teamById(id)?.rivalry?.series;if(!s)continue;
   s[key]=Math.max(0,(s[key]||0)-1);
   if(s.lastRecruitWin?.recruitId===r.id)s.lastRecruitWin=null;
  }
  return ok;
 };
 const recruitPitchBeforeV0955Battles=recruitPitch;
 recruitPitch=function(t,r){return recruitPitchBeforeV0955Battles(t,r)+(t?.id===selected()?.id?recruitingBattleSystem.focusBoost(r,t,universe):0)};
 function battleRows(r,n=5){return universe.teams.map(t=>({t,score:recruitPitch(t,r)+(t.name===selected()?.name&&r.targeted?10+r.relationship*.12:0)})).sort((a,b)=>b.score-a.score).slice(0,n)}
 function captureBattleHistory(){const t=selected();if(!t)return;for(const r of universe.recruits||[]){if(!r.targeted&&r.committed!==t.name)continue;const rows=battleRows(r,5),summary=recruitingBattleSystem.raceSummary(rows,t.id);recruitingBattleSystem.pushHistory(r,recruitingBattleSystem.historyRow(r,summary,universe))}}
 const advanceRecruitingBeforeV0955Battles=advanceRecruiting;
 advanceRecruiting=function(){const out=advanceRecruitingBeforeV0955Battles();captureBattleHistory();return out};
 function battleEscape(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function focusButton(r,t){const active=recruitingBattleSystem.activeFocus(r,t,universe);return `<button type="button" class="recruit-focus-btn${active?' active':''}" data-recruit-focus="${battleEscape(r.id)}">${active?'Priority Push Active':'Priority Push'}</button>`}
 function momentumLabel(r){const n=Math.round(r.trend||0);return n>=6?`Heating up +${n}`:n>=2?`Gaining +${n}`:n<=-6?`Sliding ${n}`:n<=-2?`Cooling ${n}`:'Steady'}
 function stageStepperHTML(r){
  const f=r.funnel||{},step=r.committed?4:f.top3?2:f.top5?1:(r.interest||0)>=78?3:0;
  const labels=['Open','Top 5','Top 3','Finalist','Committed'];
  return `<div class="rc-stage-track" role="group" aria-label="Recruiting stage">${labels.map((lb,i)=>`<span class="rc-stage${i<step?' done':i===step?' active':''}"><i></i><b>${lb}</b></span>`).join('')}</div>`;
 }
 function sparklineHTML(hist){
  if(!hist||hist.length<2)return '';
  const W=220,H=44,pad=5,pts=hist.map((h,i)=>{const x=pad+i*(W-pad*2)/Math.max(1,hist.length-1),y=H-pad-Math.max(0,Math.min(100,h.interest||0))*(H-pad*2)/100;return[Math.round(x),Math.round(y)]});
  const line=pts.map(p=>p.join(',')).join(' '),area=`${pts[0][0]},${H-pad} ${line} ${pts.at(-1)[0]},${H-pad}`,last=pts.at(-1);
  return `<div class="rc-sparkline"><div class="rc-spark-head"><span>Interest trend · W${hist[0].week}–W${hist.at(-1).week}</span><b>${hist.at(-1).interest}%</b></div><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="rcSparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e3b04b" stop-opacity=".35"/><stop offset="100%" stop-color="#e3b04b" stop-opacity="0"/></linearGradient></defs><polygon points="${area}" fill="url(#rcSparkFill)"/><polyline points="${line}" fill="none" stroke="#f7d47c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="#fff" stroke="#e3b04b" stroke-width="1.5"/></svg></div>`;
 }
 function raceCard(r,t){
  const rows=battleRows(r,5),s=recruitingBattleSystem.raceSummary(rows,t.id),window=recruitingBattleSystem.decisionWindow(r,universe,s),hist=(r.battleHistory||[]).slice(-8);
  const maxScore=Math.max(1,...rows.map(x=>x.score));
  const bars=rows.map((x,i)=>{const sc=Math.round(x.score),pct=Math.max(10,Math.round(x.score*100/maxScore)),diff=Math.round(rows[0].score-x.score),logo=typeof teamLogoHTML==='function'?teamLogoHTML(x.t.id,18,'team-logo--inline'):'',you=x.t.id===t.id;return `<div class="rc-race-row${you?' is-you':''}"><span class="rc-race-name">${i+1}. ${logo}${battleEscape(x.t.name)}${you?' <em>YOU</em>':''}</span><div class="rc-bar"><i style="width:${pct}%;background:${x.t.primary||'#5d94de'}"></i></div><strong>${sc}<small>${i===0?'LEAD':`-${diff}`}</small></strong></div>`}).join('');
  return `<div class="recruit-race-card"><div class="recruit-race-head"><div><span class="eyebrow">RECRUITING BATTLE</span><strong>${battleEscape(s.label)}</strong></div><div><span class="pill">${battleEscape(window)}</span> ${focusButton(r,t)}</div></div>${stageStepperHTML(r)}<div class="recruit-race-kpis"><span><b>${s.rank?`#${s.rank}`:'—'}</b> your position</span><span><b>${s.gap==null?'—':`${s.gap>=0?'+':''}${s.gap}`}</b> gap to leader</span><span><b>${battleEscape(momentumLabel(r))}</b> momentum</span><span><b>${Math.round(r.interest||0)}%</b> interest</span></div><div class="rc-race-bars">${bars}</div>${sparklineHTML(hist)}<small>Priority Push gives +4 pitch this week (${RECRUITING_FOCUS_LIMIT}/wk max).</small></div>`;
 }
 function bindRecruitFocus(){const t=selected();$$('[data-recruit-focus]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();const r=universe.recruits.find(x=>String(x.id)===String(b.dataset.recruitFocus)),res=recruitingBattleSystem.toggleFocus(r,t,universe,RECRUITING_FOCUS_LIMIT);setStatus(res.ok?(res.active?`${r.name} is a priority push this week. ${res.remaining} focus slot${res.remaining===1?'':'s'} remain.`:`Priority push removed from ${r.name}.`):res.reason);renderRecruiting();renderRecruitBattles()})}
 function renderEnhancedBattleBoard(){const t=selected(),host=$('#recruitBattleBoard');if(!t||!host)return;const open=universe.recruits.filter(r=>r.targeted&&!r.committed),commits=universe.recruits.filter(r=>r.committed===t.name&&(r.challenger||recruitingBattleSystem.activeFocus(r,t,universe))),pool=[...open,...commits].sort((a,b)=>(b.challenger?1:0)-(a.challenger?1:0)||(b.interest||0)-(a.interest||0)).slice(0,8);host.innerHTML=pool.map(r=>{const rows=battleRows(r,3),s=recruitingBattleSystem.raceSummary(rows,t.id),window=recruitingBattleSystem.decisionWindow(r,universe,s);return `<div class="battle-card battle-card-v0955"><div class="battle-card-top"><div><button class="player-button" data-recruit="${battleEscape(r.id)}">${battleEscape(r.name)}</button> · ${battleEscape(r.pos)} · #${r.nationalRank} · ${'★'.repeat(r.stars)}</div><span class="pill">${battleEscape(window)}</span></div><div class="small muted">${battleEscape(r.highSchool)} · ${battleEscape(r.homeCity)}, ${battleEscape(r.homeState)} · ${battleEscape(momentumLabel(r))}${r.challenger?` · <span class="warn">challenged by ${battleEscape(r.challenger)}</span>`:''}</div><div class="battle-schools">${rows.map((x,i)=>`<span class="battle-school${x.t.id===t.id?' target':''}">${i+1}. ${battleEscape(x.t.name)} · ${Math.round(x.score)}</span>`).join('')}</div><div class="battle-card-actions">${focusButton(r,t)}<span class="small muted">${s.rank?`You: #${s.rank} · gap ${s.gap>=0?'+':''}${s.gap}`:'Outside top 3'}</span></div></div>`}).join('')||'<span class="muted">Target recruits to create active battles.</span>';attachRecruitLinks();bindRecruitFocus()}
 const renderRecruitBattlesBeforeV0955=renderRecruitBattles;
 renderRecruitBattles=function(){renderRecruitBattlesBeforeV0955();renderEnhancedBattleBoard()};
 const showRecruitProfileBeforeV0955Battles=showRecruitProfile;
 showRecruitProfile=function(id){showRecruitProfileBeforeV0955Battles(id);const r=universe.recruits.find(x=>String(x.id)===String(id)),t=selected(),body=$('#recruitDialogBody');if(r&&t&&body&&!body.querySelector('.recruit-race-card')){body.insertAdjacentHTML('afterbegin',raceCard(r,t));bindRecruitFocus()}};
 extendRender('recruiting',()=>{const t=selected(),summary=$('#classSummary');if(t&&summary&&!summary.querySelector('.recruit-focus-strip')){const used=recruitingBattleSystem.focusCount(universe.recruits,t,universe);summary.insertAdjacentHTML('beforeend',`<div class="recruit-focus-strip"><strong>Weekly Priority Push</strong><span>${used} / ${RECRUITING_FOCUS_LIMIT} assigned</span><small>Use these on your most important open battles or to help protect a challenged commitment.</small></div>`)}bindRecruitFocus()});
 globalThis.DynastyLabRecruitingBattles={summary:r=>recruitingBattleSystem.raceSummary(battleRows(r,5),selected()?.id),toggle:r=>recruitingBattleSystem.toggleFocus(r,selected(),universe,RECRUITING_FOCUS_LIMIT),rivalryNudge:(t,r)=>recruitingBattleSystem.rivalryRecruitNudge(t,r,universe?.teams,selected()?.id)};
}
