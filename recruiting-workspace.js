(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let mode='workspace',popupMode=false,filter='all',sel='',boardSeen=false,shown=12,searchTimer=0,phoneDetail=false,listScroll=0,pageScroll=0,returnId='';const phoneQuery=matchMedia('(max-width:700px)'),phone=()=>phoneQuery.matches;const PAGE=12,fmt=n=>Number(n).toLocaleString('en-US'),poolFilters=()=>globalThis.DynastyLabRecruitingFilters;const stateCache=new Map(),flashUntil=new Map();
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function cell(r,l){return r?.querySelector('[data-label="'+l+'"]')}
function parts(r,l){const c=cell(r,l);return c?[...c.children].map(n=>n.textContent.replace(/\s+/g,' ').trim()).filter(Boolean):[]}
function txt(r,l){return(cell(r,l)?.innerText||'').replace(/\s+/g,' ').trim()}
function data(){return $$('#recruitBody tr').map(row=>{const a=row.querySelector('[data-recruit]');if(!a)return null;const interest=txt(row,'Interest');return{row,id:String(a.dataset.recruit||''),name:a.textContent.trim(),pos:txt(row,'Pos'),rank:(txt(row,'Rank').match(/#\d+/)||[txt(row,'Rank').split(/\s+/)[0]])[0],stars:txt(row,'Stars'),home:parts(row,'Hometown / HS').join(' · ')||txt(row,'Hometown / HS'),priority:txt(row,'Priority'),scout:txt(row,'Scout'),interest,trend:txt(row,'Trend'),leader:txt(row,'Leader'),target:row.classList.contains('target'),commit:/COMMITTED|WAVERING/i.test(interest)}}).filter(Boolean)}
function stateSig(x){return[x.priority,x.scout,x.interest,x.trend,x.leader,x.target?'1':'0',x.commit?'1':'0'].join('|')}
function markChanges(rows){const now=Date.now(),live=new Set(rows.map(x=>x.id));for(const x of rows){const sig=stateSig(x),prev=stateCache.get(x.id);if(prev&&prev!==sig)flashUntil.set(x.id,now+1800);stateCache.set(x.id,sig)}for(const id of [...stateCache.keys()])if(!live.has(id)){stateCache.delete(id);flashUntil.delete(id)}}
function changed(x){return(flashUntil.get(x?.id)||0)>Date.now()}
// Search is applied to the whole pool by the canonical filters before table pagination.
function filtered(rows){return rows.filter(x=>filter==='all'||filter==='board'&&x.target||filter==='commits'&&x.commit)}
function delegate(x,s){const b=x?.row.querySelector(s);if(b&&!b.disabled)b.click()}
function intelFor(x){try{return x?globalThis.DynastyRecruitingWorkspaceIntel?.forId?.(x.id)||null:null}catch{return null}}
function staffRead(intel,x){
 const sc=cell(x?.row,'Scout'),fallbackLabel=sc?.querySelector('.staff-verdict-compact strong')?.textContent?.trim()||'Preliminary',fallbackDetail=sc?.querySelector('.staff-verdict-compact span')?.textContent?.trim()||'Evaluation in progress',v=intel?.staff;
 return v?{label:v.label||fallbackLabel,detail:`${v.conviction||'Preliminary'} conviction · ${Number.isFinite(v.confidence)?Math.round(v.confidence):'—'}% report confidence`,confidence:Number.isFinite(v.confidence)?Math.round(v.confidence):null,risk:v.risk||null,summary:v.summary||''}:{label:fallbackLabel,detail:fallbackDetail,confidence:null,risk:null,summary:''}
}
function scoutStage(intel){return intel?.stage||'Preliminary'}
function momentum(intel,x){return intel?.momentum||x?.trend||'Steady'}
function battleRead(intel,x){const s=intel?.battle;return s?{label:s.label||'No race',rank:s.rank?`#${s.rank}`:'Outside top group',gap:s.gap==null?'—':s.gap===0?'Even':`${s.gap>0?'+':''}${s.gap}`,leader:s.leader||x?.leader||'—'}:{label:'Race developing',rank:'—',gap:'—',leader:x?.leader||'—'}}
// Open only on request. The shortlist is a set of links, never an automatic spend.
function paintPriorities(){
 const panel=$('#rwPriorities');
 if(!panel?.open)return;
 const model=globalThis.DynastyRecruitingWorkspaceIntel?.priorities?.();
 if(!model)return;
 const {targets,openings,active,hours}=model;
 const link=(r,note)=>`<button type="button" data-priority-id="${esc(r.id)}"><span>${esc(r.pos)} · ${esc(r.stars)}★</span>
  <b>${esc(r.name)}</b><strong>${r.interest}% interest</strong><small>${esc(note)}</small></button>`;
 const lines=targets.map(x=>{
   const {follow:f,race}=x;
   const move=f.ok?'Coach follow-up available · '+f.cost+'h':f.active?'Closing pitch active':!x.offer?'Needs an offer':x.clue;
   const gap=x.close?`#${race.rank} · ${Math.abs(race.gap)} behind ${race.leader}`:race?.label||'';
   return link(x,[x.need?'Position need':'',gap,active?move:x.clue].filter(Boolean).join(' · '));
 });
 const left=openings.map(x=>{
   const label=`${x.pos} · ${x.gap} short · ${x.targeted} targeted`;
   return `<article><button type="button" class="cs-need" data-position-pool="${esc(x.pos)}">${esc(label)} →</button>${x.option?link(x.option,'Most interested uncommitted option off your board'):'<small>No other eligible prospect</small>'}</article>`;
 });
 const body=panel.querySelector('.priority-body');
 body.innerHTML=`<div><h3>Your races</h3><p>${active?`${hours} recruiting hours left. Check upcoming decisions and close races first.`:'Review your targets before the next recruiting window.'}</p>${lines.join('')||'<p>Target a prospect to follow his race here.</p>'}</div>
 <div><h3>Next year’s openings</h3><p>Returning players plus commits compared with your roster target. Pick a position to replace filters and browse the class.</p>${left.join('')||'<p>All position groups meet their roster target.</p>'}</div>`;
 for(const button of body.querySelectorAll('[data-priority-id]'))button.onclick=()=>globalThis.DynastyRecruitingNeeds.openRecruit(button.dataset.priorityId);
 for(const button of body.querySelectorAll('[data-position-pool]'))button.onclick=()=>{
  panel.open=false;focusPosition(button.dataset.positionPool);
 };
}
function focusPosition(pos){
 mode='workspace';filter='all';phoneDetail=false;shown=PAGE;sel='';clearTimeout(searchTimer);
 poolFilters()?.setState({pos,query:'',state:'ALL',verdict:'ALL',stage:'ALL',targetedOnly:false});
 render();
 const result=$('#recruitWorkspace .recruit-workspace-card')||$('#rwSearch');
 result?.focus({preventScroll:true});result?.scrollIntoView({block:'center'});
}
function ensure(){
 const tab=$('#recruiting'),head=tab?.querySelector(':scope > .section-head');if(!tab||!head)return null;
 if(!$('#rwSwitch')){const n=document.createElement('div');n.id='rwSwitch';n.className='recruit-workspace-switcher';n.innerHTML='<div><span class="eyebrow">RECRUITING MODE</span><strong>Choose a board view</strong></div><div class="recruit-mode-buttons"><button data-rwm="workspace" class="active">Workspace</button><button data-rwm="table">Table</button><button type="button" data-rw-popup-toggle aria-pressed="false" title="Expand prospect list and open the full Scouting Center popup on click">Popup Board</button><span class="rw-budget" data-rw-budget title="Evaluation hours shared with the rising class"></span><span class="rw-budget" data-rw-rhours title="Recruiting hours: calls, pitches, offers and visits"></span></div>';head.after(n);n.querySelectorAll('[data-rwm]').forEach(b=>b.onclick=()=>{mode=b.dataset.rwm;phoneDetail=false;render()});const pt=n.querySelector('[data-rw-popup-toggle]');if(pt)pt.onclick=()=>{popupMode=!popupMode;mode='workspace';phoneDetail=false;render()}}
 if(globalThis.DynastyRecruitingWorkspaceIntel?.priorities&&!$('#rwPriorities')){
  const n=document.createElement('details');n.id='rwPriorities';
  n.innerHTML='<summary>Needs &amp; races <small>Find a prospect or follow up</small></summary><div class="priority-body"></div>';
  n.ontoggle=paintPriorities;$('#rwSwitch').after(n);
 }
 if(!$('#rwFilters')){const n=document.createElement('details');n.id='rwFilters';n.className='rw-extra-filters';n.innerHTML='<summary>Filters</summary>';tab.querySelector(':scope > .table-wrap').before(n)}
 if(!$('#recruitWorkspace')){const n=document.createElement('section');n.id='recruitWorkspace';n.className='recruit-workspace';tab.querySelector(':scope > .table-wrap').before(n)}
 return $('#recruitWorkspace')
}
function confidenceMeter(x){
 // Scout cell reads like "Preliminary conviction · 36% confidence"; show it as a bar so a board can be scanned by how sure staff are.
 const m=/(\d+)%\s*confidence/i.exec(x.scout||''),value=m?Math.min(100,+m[1]):null;
 return value==null?'<small>'+esc(x.scout)+'</small>':'<span class="rw-conf" title="Staff report confidence '+value+'%"><i style="width:'+value+'%"></i><b>'+value+'% sure</b></span>'
}
function interestNum(x){const m=/(\d+)%/.exec(x?.interest||'');return m?Math.max(0,Math.min(100,+m[1])):null}
function interestMeter(x){
 const v=interestNum(x);if(v==null)return '';
 const hot=v>=70?' is-hot':v>=45?' is-warm':'';
 return `<span class="rw-interest-bar${hot}" title="Interest ${v}%" aria-hidden="true"><i style="width:${v}%"></i></span>`;
}
function card(x){
 const statusCls=x.commit?(/WAVERING/i.test(x.interest)?' is-warn':' is-commit'):x.target?' is-target':'';
 return '<div class="rw-card-wrap"><button class="recruit-workspace-card'+(x.id===sel?' active':'')+(changed(x)?' rw-updated':'')+'" data-rwid="'+esc(x.id)+'" aria-pressed="'+(x.id===sel?'true':'false')+'"><span class="rw-rank" title="National rank">'+esc(x.rank)+'</span><canvas class="portrait portrait-list rw-portrait" width="64" height="64" data-portrait="'+esc(x.id)+'" data-portrait-size="64" data-portrait-frame="list" data-portrait-kind="recruit" aria-hidden="true"></canvas><span class="rw-main"><strong>'+esc(x.name)+'</strong><small><span class="rw-pos-pill">'+esc(x.pos)+'</span> · <span class="rw-stars">'+esc(x.stars)+'</span> · '+esc(x.home)+'</small>'+confidenceMeter(x)+interestMeter(x)+(globalThis.DynastyRecruitingDesk?.badge?.(x.id)||'')+'</span><span class="rw-state'+statusCls+'">'+esc(x.interest)+(changed(x)?'<b>UPDATED</b>':'')+'</span></button><button type="button" class="rw-open-popup" data-rw-open-popup="'+esc(x.id)+'" title="Open Scouting Center popup for '+esc(x.name)+'" aria-label="Scout '+esc(x.name)+'">Scout <span aria-hidden="true">↗</span></button></div>';
}
function dossier(x){
 if(!x)return'<div class="recruit-dossier-empty"><span class="eyebrow">SCOUTING DOSSIER</span><strong>Select a prospect</strong></div>';
 const intel=intelFor(x),staff=staffRead(intel,x),battle=battleRead(intel,x),stage=scoutStage(intel),mom=momentum(intel,x),sc=cell(x.row,'Scout'),q=sc?.querySelector('[data-scout-action="quick"]'),f=sc?.querySelector('[data-scout-action="full"]'),t=x.row.querySelector('[data-target]'),confidence=Number.isFinite(staff.confidence)?Math.max(0,Math.min(100,staff.confidence)):null,intVal=interestNum(x);
 return '<button type="button" class="rw-back" data-rw-back>← Back to prospects</button><div class="recruit-dossier-head"><span class="eyebrow">SCOUTING DOSSIER</span><strong>'+esc(x.name)+(changed(x)?' <b class="rw-update-chip">UPDATED</b>':'')+'</strong><small>'+esc(x.pos)+' · '+esc(x.stars)+' · '+esc(x.rank)+' · '+esc(x.home)+'</small>'+(intVal!=null?'<div class="rw-dossier-meter" aria-hidden="true"><span>Interest '+intVal+'%</span><div class="rw-interest-bar'+(intVal>=70?' is-hot':intVal>=45?' is-warm':'')+'"><i style="width:'+intVal+'%"></i></div></div>':'')+'</div>'+
 '<div class="rw-verdict"><span>STAFF READ</span><strong>'+esc(staff.label)+'</strong><small>'+esc(staff.detail)+'</small>'+(confidence!=null?'<div class="rw-confidence" role="meter" aria-label="Report confidence" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+confidence+'"><i style="width:'+confidence+'%"></i></div>':'')+(staff.risk?'<small>Biggest uncertainty: '+esc(staff.risk)+'.</small>':'')+'</div>'+
 '<div class="rw-battle"><div><span class="eyebrow">RECRUITING BATTLE</span><strong>'+esc(battle.label)+'</strong></div><div class="rw-battle-grid"><div><span>Your position</span><strong>'+esc(battle.rank)+'</strong></div><div><span>Gap to leader</span><strong>'+esc(battle.gap)+'</strong></div><div><span>Leader</span><strong>'+esc(battle.leader)+'</strong></div><div><span>Momentum</span><strong>'+esc(mom)+'</strong></div></div></div>'+
 '<div class="rw-dossier-grid"><div><span>Priority</span><strong>'+esc(x.priority)+'</strong></div><div><span>Interest</span><strong>'+esc(x.interest)+'</strong></div><div><span>Evaluation stage</span><strong>'+esc(stage)+'</strong></div><div><span>Board status</span><strong>'+(x.commit?'Committed':x.target?'Targeted':'Untracked')+'</strong></div></div>'+
 '<div class="rw-intel-note">Staff estimates. More scouting narrows the uncertainty.</div>'+(globalThis.DynastyRecruitCard?.dossierHTML?.(x.id)||'')+(globalThis.DynastyRecruitingDesk?.html?.(x.id)||'')+
 '<div class="rw-actions"><button type="button" class="rw-open-center" data-rwa="open">Open Scouting Center ↗</button>'+(q?'<button data-rwa="quick" '+(q.disabled?'disabled':'')+'>'+esc(q.textContent.trim())+'</button>':'')+(f?'<button data-rwa="full" '+(f.disabled?'disabled':'')+'>'+esc(f.textContent.trim())+'</button>':'')+(t?'<button data-rwa="target">'+esc(t.textContent.trim())+'</button>':'')+'</div>'
}
function syncCanonicalSelection(all){for(const x of all)x.row.classList.toggle('recruit-selected-row',x.id===sel)}
function render(){
 const tab=$('#recruiting'),shell=ensure();if(!tab||!shell)return;$$('#rwSwitch [data-rwm]').forEach(b=>b.classList.toggle('active',b.dataset.rwm===mode));const table=tab.querySelector(':scope > .table-wrap'),battle=$('#recruitBattleBoard')?.closest('.card');shell.hidden=mode!=='workspace';table?.classList.toggle('recruit-table-hidden',mode==='workspace');battle?.classList.toggle('recruit-table-hidden',mode==='workspace');tab.classList.toggle('rw-mode',mode==='workspace');const budget=$('[data-rw-budget]'),hours=$('.scouting-budget-strip span')?.textContent.match(/^(\d+)\s*\/\s*(\d+)/),budgetText=hours?`${hours[1]} / ${hours[2]}h scouting`:'';if(budget.textContent!==budgetText)budget.textContent=budgetText;budget.hidden=!hours;const rh=$('[data-rw-rhours]'),rhours=$('.recruiting-hours-strip span')?.textContent.match(/^(\d+)\s*\/\s*(\d+)/),rhText=rhours?`${rhours[1]} / ${rhours[2]}h recruiting`:'';if(rh){if(rh.textContent!==rhText)rh.textContent=rhText;rh.hidden=!rhours}
 if($('#rwPriorities')?.open&&tab.classList.contains('active'))paintPriorities();
 const strip=$('[data-recruiting-filters]'),extra=$('#rwFilters');extra.hidden=mode!=='workspace';
 if(strip){const count=strip.querySelector('.recruiting-filter-count');if(count)count.hidden=mode==='workspace';if(mode==='workspace'){if(strip.parentElement!==extra){const focus=strip.contains(document.activeElement)?document.activeElement:null;extra.append(strip);focus?.focus({preventScroll:true})}const state=poolFilters()?.getState()||{},active=['pos','state','stage','verdict'].filter(k=>state[k]&&state[k]!=='ALL').length+(state.targetedOnly?1:0),label='Filters'+(active?' · '+active+' active':'');if(extra.firstElementChild.textContent!==label)extra.firstElementChild.textContent=label}else if(table&&strip.nextElementSibling!==table)table.before(strip)}if(mode!=='workspace')return;
 const scroll=phoneDetail?listScroll:($('.rw-card-list')?.scrollTop||0),action=document.activeElement?.dataset.rwa;
 const oldSelection=sel;
 const all=data();if(!boardSeen&&all.length){boardSeen=true;if(filter==='board'&&!all.some(x=>x.target))filter='all'}markChanges(all);const vis=filtered(all);if(!all.some(x=>x.id===sel))sel=(vis[0]||all[0])?.id||'';if(filter!=='all'&&vis.length&&!vis.some(x=>x.id===sel))sel=vis[0].id;const chosen=all.find(x=>x.id===sel),q=poolFilters()?.getState().query||'',keepFocus=document.activeElement?.id==='rwSearch'?document.activeElement.selectionStart:null,meta=$('[data-recruit-pool]')?.dataset||{},poolMatching=+meta.matching||all.length,poolTotal=+meta.total||poolMatching,shownNow=Math.min(shown,vis.length),headMatching=filter==='all'?Math.max(poolMatching,vis.length):vis.length,headline=(shownNow<headMatching?'Showing '+fmt(shownNow)+' of '+fmt(headMatching):fmt(headMatching))+' prospects',hint=filter==='all'&&poolMatching>all.length?'Best '+fmt(all.length)+' of '+fmt(poolTotal)+' in board order. Narrow by position, state or search to reach the rest.':'Select a player to review his scouting report.',more=vis.length>shown?'<button type="button" class="rw-more" data-rw-more>Show '+Math.min(PAGE,vis.length-shown)+' more</button>':'';
 shell.classList.toggle('is-popup-mode',popupMode);
 const pt=$('[data-rw-popup-toggle]');if(pt){pt.setAttribute('aria-pressed',String(popupMode));pt.classList.toggle('active',popupMode)}
 shell.innerHTML='<aside class="recruit-workspace-nav"><span class="eyebrow">BOARD</span><strong>Recruiting Desk</strong><input id="rwSearch" type="search" value="'+esc(q)+'" placeholder="Name, school or city" aria-label="Search recruits by name, school or city" maxlength="40"><div class="rw-filter-stack"><button data-rwf="board" class="'+(filter==='board'?'active':'')+'">My Board <b>'+all.filter(x=>x.target).length+'</b></button><button data-rwf="all" class="'+(filter==='all'?'active':'')+'">All Recruits <b>'+fmt(poolMatching)+'</b></button><button data-rwf="commits" class="'+(filter==='commits'?'active':'')+'">Commits <b>'+all.filter(x=>x.commit).length+'</b></button></div>'+(globalThis.DynastyRecruitingDesk?.nav?.()||'')+'</aside><div class="recruit-workspace-list"><div class="rw-list-head"><strong>'+headline+'</strong><small>'+hint+'</small></div><div class="rw-card-list">'+(vis.slice(0,shown).map(card).join('')||'<div class="rw-empty">No prospects here yet. Use All Recruits to browse, or Auto-Target 20 to start a board.</div>')+more+'</div></div><aside class="recruit-workspace-dossier'+(chosen&&changed(chosen)?' rw-dossier-updated':'')+'">'+dossier(chosen)+'</aside>';
 const removedDetail=phoneDetail&&(!chosen||sel!==oldSelection);if(removedDetail){phoneDetail=false;returnId=''}
 phoneDetail=phoneDetail&&!!chosen;shell.dataset.phoneView=phoneDetail?'dossier':'list';tab.classList.toggle('rw-phone-dossier',phoneDetail);$('.rw-card-list').scrollTop=scroll;
 const back=shell.querySelector('[data-rw-back]');if(back)back.onclick=()=>{phoneDetail=false;render();$('.rw-card-list').scrollTop=listScroll;const card=$$('.recruit-workspace-card').find(b=>b.dataset.rwid===returnId)||$('.recruit-workspace-card.active');card?.focus({preventScroll:true});window.scrollTo({top:pageScroll,behavior:'instant'})};
 if(phoneDetail&&phone()&&action){const button=shell.querySelector('[data-rwa="'+action+'"]');(button&&!button.disabled?button:back)?.focus({preventScroll:true})}
 if(removedDetail){$('#rwSearch').focus({preventScroll:true});$('#rwSearch').scrollIntoView({block:'center',behavior:'instant'})}
 globalThis.DynastyLabPortraits?.paint?.(shell);globalThis.DynastyRecruitingDesk?.bind?.(shell);syncCanonicalSelection(all);if(keepFocus!==null){const si=$('#rwSearch');si.focus();si.setSelectionRange(keepFocus,keepFocus)}const si=$('#rwSearch');si.oninput=()=>{shown=PAGE;clearTimeout(searchTimer);const query=si.value;searchTimer=setTimeout(()=>poolFilters()?.setState({query}),300)};shell.querySelectorAll('[data-rw-more]').forEach(b=>b.onclick=()=>{shown+=PAGE;render()});shell.querySelectorAll('[data-rwf]').forEach(b=>b.onclick=()=>{filter=b.dataset.rwf;shown=PAGE;if(filter==='board')poolFilters()?.setState({targetedOnly:true});else if(poolFilters()?.getState().targetedOnly)poolFilters().setState({targetedOnly:false});render()});shell.querySelectorAll('[data-rwid]').forEach(b=>{b.onclick=()=>{listScroll=$('.rw-card-list').scrollTop;pageScroll=window.scrollY;returnId=b.dataset.rwid;sel=returnId;if(popupMode){const x=data().find(y=>y.id===sel);delegate(x,'[data-recruit]');return}phoneDetail=phone();render();if(phoneDetail){const back=$('[data-rw-back]');back?.focus({preventScroll:true});back?.scrollIntoView({block:'start',behavior:'instant'})}};b.ondblclick=()=>{const x=data().find(y=>y.id===b.dataset.rwid);delegate(x,'[data-recruit]')}});shell.querySelectorAll('[data-rw-open-popup]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=data().find(y=>y.id===b.dataset.rwOpenPopup);if(x){sel=x.id;delegate(x,'[data-recruit]')}});shell.querySelectorAll('[data-rwa]').forEach(b=>b.onclick=()=>{const x=data().find(y=>y.id===sel);if(b.dataset.rwa==='open')delegate(x,'[data-recruit]');if(b.dataset.rwa==='quick')delegate(x,'[data-scout-action="quick"]');if(b.dataset.rwa==='full')delegate(x,'[data-scout-action="full"]');if(b.dataset.rwa==='target')delegate(x,'[data-target]')})
}
// Device-local view preferences restore the file being read, never a scouting action.
globalThis.DynastyRecruitingWorkspaceView=Object.freeze({
 focusPosition,read:()=>({mode,filter,selectedId:sel,shown}),
 restore(view){
  if(!view||!['workspace','table'].includes(view.mode)||!['board','all','commits'].includes(view.filter))return false;
  const rows=data(),selected=typeof view.selectedId==='string'&&rows.some(row=>row.id===view.selectedId)?view.selectedId:'';
  mode=view.mode;filter=view.filter;sel=selected;boardSeen=true;phoneDetail=false;
  shown=Math.max(PAGE,Math.min(rows.length||PAGE,Number.isFinite(view.shown)?Math.floor(view.shown):PAGE));
  const index=filtered(rows).findIndex(row=>row.id===selected);if(index>=shown)shown=Math.ceil((index+1)/PAGE)*PAGE;
  render();syncCanonicalSelection(data());return true;
 }
});
phoneQuery.addEventListener('change',()=>{if(!phoneDetail)return;render();const control=phone()?$('[data-rw-back]'):$('.recruit-workspace-card.active');control?.focus({preventScroll:true})});
let pending=false;function queue(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render()})}
new MutationObserver(queue).observe($('#recruitBody'),{childList:true,subtree:true});document.addEventListener('click',e=>{if(e.target.closest('[data-tab="recruiting"],[data-scout-action],[data-target]'))setTimeout(queue,0)});queue();
})();
