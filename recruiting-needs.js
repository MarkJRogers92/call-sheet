// Counts only: targets and rising watches never count as enrolled players.
function rosterOutlook(snap={},posCounts={}){
 return Object.entries(posCounts).map(([pos,target])=>{
  const players=(snap.players||[]).filter(p=>p.pos===pos),current=players.length;
  const departing=snap.departuresDone?0:players.filter(p=>p.year==='SR').length,returning=current-departing;
  const committed=snap.enrolled?0:snap.committed?.[pos]||0,targeted=snap.targeted?.[pos]||0,watched=snap.watched?.[pos]||0,projected=returning+committed;
  return{pos,target,current,departing,returning,committed,targeted,watched,projected,gap:Math.max(0,target-projected)};
 });
}
if(typeof module==='object'&&module.exports)module.exports={rosterOutlook};
else // Roster needs — read-only Recruiting-tab card. Thin groups are derived from the
// engine's designed roster shape (POS_COUNTS) against returning players plus
// commitments. Listed starters and offseason reports come from the same bridge.
(()=>{
 'use strict';
 const api=globalThis.DynastyRecruitingNeeds,tab=document.querySelector('#recruiting');
 if(!api?.posCounts||!tab)return;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let host=null,lastSig='',queued=false;
 function ensureHost(){
  if(host?.isConnected)return host;
  host=tab.querySelector('#recruitingNeeds');
  if(host)return host;
  host=document.createElement('section');
  host.id='recruitingNeeds';host.className='card recruiting-needs';host.hidden=true;
  host.innerHTML='<div class="section-head"><div><h3>Roster outlook</h3><div class="muted" id="recruitingNeedsCount" aria-live="polite"></div></div></div><p class="small muted roster-outlook-note"></p><div id="recruitingSuccession"></div><div class="roster-need-strip" id="recruitingNeedsRows"></div>';
  const summary=tab.querySelector('#classSummary');
  if(summary)summary.insertAdjacentElement('afterend',host);
  else{const table=tab.querySelector(':scope > .table-wrap');if(table)table.insertAdjacentElement('beforebegin',host);else tab.append(host)}
  return host;
 }
 function auditionHTML(audition,roleId,label){
  if(!audition)return '';
  const spring=audition.spring?`<button type="button" data-spring-reps="${esc(roleId)}">${audition.report?'Review position battle':audition.inProgress?'Resume position battle · '+audition.inProgress+'/3':'Play 3 spring reps'}</button>`:'';
  if(audition.inProgress)return spring;
  if(audition.ready)return `${spring}<button type="button" data-succession-audition="${esc(roleId)}" aria-label="Run first-team audition for ${esc(label)}">Run first-team audition</button>`;
  if(!audition.report)return `<p class="small muted">${esc(audition.reason)}</p>`;
  const {report,choices,next}=audition,chosen=report.players.find(p=>p.id===report.selectedId);
  return `<div class="succession-audition" tabindex="-1"><h6>First-team audition</h6>
   <p class="small muted">${report.mode==='spring'?'Same '+esc(report.players[0].snaps)+' spring reps per player.':'Same eight scripted snaps per player.'}</p>${spring}
   <ul>${report.players.map(p=>`<li><strong>${esc(p.name)}</strong> · ${esc(p.wins)}/${esc(p.assignments)} duels won · ${esc(p.conversions)}/${esc(p.snaps)} offense conversions</li>`).join('')}</ul>
   ${chosen?`<p>Depth chart choice · ${esc(chosen.name)}</p>`:''}
   ${next?`<p class="small muted">${esc(next)}</p>`:''}
   <div class="roster-outlook-actions">${choices.map(p=>`<button type="button" data-succession-pick="${esc(roleId)}" data-audition-player="${esc(p.id)}">Start ${esc(p.name)}</button>`).join('')}</div></div>`;
 }
 function successionHTML(rows){
  if(!rows?.length)return '';
  return `<section class="roster-succession" aria-labelledby="rosterSuccessionTitle"><h4 id="rosterSuccessionTitle">Starter succession</h4>
   <div class="roster-succession-grid">${rows.map(({roleId,label,outgoing,understudy,fallback,recruitingOpen,audition})=>{
    const spring=Number.isFinite(understudy?.springDelta)?` · Spring staff grade ${understudy.springDelta>0?'+':''}${understudy.springDelta}`:'';
    const fallbackRead=fallback?.read?` · ${esc(fallback.read)}${Number.isFinite(fallback.confidence)?` · ${fallback.confidence}% scouting confidence`:''}`:'';
    return `<article class="roster-outlook-position roster-succession-card" data-succession-role="${esc(roleId)}">
     <div class="roster-outlook-title"><h5>${esc(label)}</h5><strong>${esc(outgoing.reason)}</strong></div>
     <p><strong>Outgoing</strong> · ${esc(outgoing.name)}</p>
     ${understudy?`<p><strong>Understudy</strong> · ${esc(understudy.name)} · ${esc(understudy.year)}</p><p class="small muted">${esc(understudy.training)} focus${spring}</p>`:'<p>No clear understudy on the depth chart.</p>'}
     ${fallback?`<p><strong>Recruit fallback</strong> · ${esc(fallback.name)}</p><p class="small muted">${fallback.interest}% interest${fallbackRead}${fallback.onBoard?' · On your board':''}</p>`:''}
     <div class="roster-outlook-actions">
      ${understudy?`<button type="button" data-succession-training="${esc(understudy.id)}" aria-label="Training for ${esc(understudy.name)}">Open training</button>`:''}
      ${fallback?`<button type="button" data-succession-recruit="${esc(fallback.id)}" aria-label="Recruiting file for ${esc(fallback.name)}">Open recruit</button>`:recruitingOpen?`<button type="button" data-need-current="${esc(outgoing.pos)}">Browse ${esc(outgoing.pos)} recruits</button>`:''}
     </div>${auditionHTML(audition,roleId,label)}</article>`;
   }).join('')}</div></section>`;
 }
 function render(){
  queued=false;
  const includeSuccession=tab.classList.contains('active')&&tab.dataset.view==='needs';
  const snap=api.snapshot?.({includeSuccession}),node=ensureHost();
  if(!node)return;
  if(!snap){node.hidden=true;lastSig='';return}
  const rows=rosterOutlook(snap,api.posCounts),thin=rows.filter(x=>x.gap>0),sig=JSON.stringify(snap);
  if(sig===lastSig&&!node.hidden)return;
  lastSig=sig;node.hidden=false;
  node.querySelector('#recruitingNeedsCount').textContent=thin.length
   ?`${thin.length} position group${thin.length===1?'':'s'} thin for ${snap.team}`
   :`No position group is thin for ${snap.team}`;
  node.querySelector('#recruitingSuccession').innerHTML=successionHTML(snap.succession);
  node.querySelector('#recruitingNeedsRows').innerHTML=rows.map(x=>`<article class="roster-outlook-position" data-outlook-pos="${esc(x.pos)}"${x.gap?` data-need-pos="${esc(x.pos)}"`:""}><div class="roster-outlook-title"><h4>${esc(x.pos)}</h4><strong>${x.gap?`${x.gap} short`:'Depth covered'}</strong></div><dl><div><dt>On roster</dt><dd>${x.current}</dd></div><div><dt>Eligibility exits</dt><dd>${x.departing}</dd></div><div><dt>Returning</dt><dd>${x.returning}</dd></div><div><dt>Committed, not enrolled</dt><dd>${x.committed}</dd></div><div><dt>Projected / target</dt><dd>${x.projected} of ${x.target}</dd></div><div><dt>Current targets</dt><dd>${x.targeted}</dd></div><div><dt>Watched · ${snap.year+1}</dt><dd data-outlook-watched>${x.watched}</dd></div></dl><div class="roster-outlook-actions"><button type="button" data-need-current="${esc(x.pos)}" aria-label="Find now: current ${esc(x.pos)}">Find now</button><button type="button" data-need-rising="${esc(x.pos)}" aria-label="Next class: rising ${esc(x.pos)}">Next class</button></div></article>`).join('');
  node.querySelector('.small.muted').textContent=`Projected ${snap.year+1} = returning players + commitments not yet enrolled. Targets and watched class ${snap.year+1} prospects are not roster additions. Transfers and early draft departures can change these totals.${snap.enrolled?' Signing is complete; enrolled recruits are already counted on the roster.':''}`;
  node.querySelectorAll('[data-need-current]').forEach(b=>b.onclick=()=>{
   globalThis.DynastySubpages?.show('recruiting','board');
   tab.querySelector('[data-rwm="workspace"]')?.click();tab.querySelector('[data-rwf="all"]')?.click();
   globalThis.DynastyLabRecruitingFilters?.setState({pos:b.dataset.needCurrent,stage:'ALL',verdict:'ALL',state:'ALL',query:'',targetedOnly:false});
   tab.querySelector('#rwSearch')?.focus({preventScroll:true});
  });
  node.querySelectorAll('[data-need-rising]').forEach(b=>b.onclick=()=>{
   globalThis.DynastySubpages?.show('recruiting','rising');
   const only=tab.querySelector('[data-rising-only]');if(only?.checked){only.checked=false;only.dispatchEvent(new Event('change',{bubbles:true}))}
   const pos=tab.querySelector('[data-rising-pos]');if(pos){pos.value=b.dataset.needRising;pos.dispatchEvent(new Event('change',{bubbles:true}));tab.querySelector('[data-rising-pos]')?.focus({preventScroll:true})}
  });
  node.querySelectorAll('[data-succession-recruit]').forEach(b=>b.onclick=()=>api.openRecruit(b.dataset.successionRecruit));
  node.querySelectorAll('[data-spring-reps]').forEach(b=>b.onclick=()=>{
   const role=b.dataset.springReps;
   api.openSpringReps(role,()=>{render();node.querySelector(`[data-spring-reps="${CSS.escape(role)}"]`)?.focus({preventScroll:true})});
  });
  node.querySelectorAll('[data-succession-audition],[data-succession-pick]').forEach(b=>b.onclick=()=>{
   const role=b.dataset.successionAudition||b.dataset.successionPick;
   if(!api.audition(role,b.dataset.auditionPlayer))return;
   render();node.querySelector(`[data-succession-role="${CSS.escape(role)}"] .succession-audition`)?.focus({preventScroll:true});
  });
  node.querySelectorAll('[data-succession-training]').forEach(b=>b.onclick=()=>{
   api.openDevelopment();
   const focus=document.querySelector(`#trainingBody [data-training="${CSS.escape(b.dataset.successionTraining)}"]`);
   if(focus?.closest('tr')?.hidden)document.querySelector('[data-fold-toggle="#trainingBody"]')?.click();
   globalThis.DynastySubpages?.reveal(focus);focus?.scrollIntoView({block:'center'});focus?.focus({preventScroll:true});
  });
 }
 function queue(){if(queued)return;queued=true;(window.requestAnimationFrame||setTimeout)(render,0)}
 const summary=tab.querySelector('#classSummary');
 if(summary&&window.MutationObserver)new MutationObserver(queue).observe(summary,{childList:true,subtree:true,characterData:true});
 document.addEventListener('click',event=>{if(event.target.closest?.('[data-tab="recruiting"],[data-client-tab="recruiting"]'))setTimeout(queue,0)});
 document.querySelector('#userTeam')?.addEventListener('change',()=>{lastSig='';setTimeout(queue,0)});
 queue();
})();
