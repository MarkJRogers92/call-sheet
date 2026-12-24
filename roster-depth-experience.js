(() => {
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let queued=false,lastRosterSig='',lastDepthSig='',selectedPlayer='',changedRole='',changedRoleUntil=0;
function roleClass(id){return `rd-role-${String(id||'').toLowerCase().replace(/[^a-z0-9]+/g,'-')}`}
// The staff estimate range is drawn as a bar on the 25-99 scale: a wide bar is an uncertain read.
function estimateBar(label){const r=globalThis.DynastyBrandVisuals?.estimateRange?.(label);return r?`<i class="rd-estimate" style="--lo:${r.start}%;--hi:${r.end}%" aria-hidden="true"></i>`:''}
function playerButton(p,extra='',{portrait=false}={}){const active=String(p.id)===String(selectedPlayer);const face=portrait?`<span class="rd-face"><canvas class="portrait portrait-list" width="44" height="44" data-portrait="${esc(p.id)}" data-portrait-size="44" data-portrait-frame="list" data-portrait-kind="player" aria-hidden="true"></canvas><span class="rd-jersey">#${esc(p.jerseyNumber)}</span></span>`:`<span class="rd-jersey">#${esc(p.jerseyNumber)}</span>`;return `<button type="button" class="rd-player ${extra}${portrait?' rd-player--face':''}${active?' rd-selected-player':''}" data-rd-player="${esc(p.id)}" aria-pressed="${active?'true':'false'}">${face}<span><strong>${esc(p.name)}</strong><small>${esc(p.pos)} · ${esc(p.currentLabel||'Staff read unavailable')}</small>${estimateBar(p.currentLabel)}</span></button>`}
function syncSelection(){document.querySelectorAll('[data-rd-player]').forEach(b=>{const active=String(b.dataset.rdPlayer)===String(selectedPlayer);b.classList.toggle('rd-selected-player',active);b.setAttribute('aria-pressed',active?'true':'false')});document.querySelectorAll('#rosterBody tr').forEach(r=>r.classList.toggle('rd-canonical-selected',!!selectedPlayer&&!!r.querySelector(`[data-player="${CSS.escape(String(selectedPlayer))}"]`)))}
function bindPlayerLinks(root){root?.querySelectorAll('[data-rd-player]').forEach(b=>b.onclick=()=>{const id=b.dataset.rdPlayer;selectedPlayer=id;syncSelection();const canonical=document.querySelector(`#rosterBody [data-player="${CSS.escape(id)}"], #trainingBody [data-player="${CSS.escape(id)}"], [data-player="${CSS.escape(id)}"]`);canonical?.click()})}
// v0.12.30: the roster tab was 9,000px on desktop and 32,000px on a phone, almost all of it the
// full sortable table (one card per player on a phone). The table stays in the DOM, collapsed
// behind a button, and on a phone only the first position group starts open.
let rosterTableOpen=false;const groupOpen=new Map();
function applyRosterFolding(root,host,count){
 const mobile=!!window.matchMedia?.('(max-width:700px)').matches,table=host.querySelector('.table-wrap'),toggle=root.querySelector('[data-rd-table-toggle]');
 const paintTable=()=>{table?.classList.toggle('rd-table-collapsed',!rosterTableOpen);if(toggle){toggle.setAttribute('aria-expanded',rosterTableOpen?'true':'false');toggle.textContent=rosterTableOpen?'Hide full roster table':`Show full roster table · ${count} players`}};
 paintTable();if(toggle)toggle.onclick=()=>{rosterTableOpen=!rosterTableOpen;paintTable()};
 root.querySelectorAll('.rd-position-group').forEach((g,i)=>{
  const key=g.querySelector('header span')?.textContent?.trim()||String(i),head=g.querySelector('header');
  const paint=open=>{g.classList.toggle('rd-collapsed',!open);head?.setAttribute('aria-expanded',open?'true':'false')};
  paint(groupOpen.has(key)?groupOpen.get(key):!mobile||i===0);
  if(!head)return;head.setAttribute('role','button');head.tabIndex=0;
  const flip=()=>{const open=g.classList.contains('rd-collapsed');groupOpen.set(key,open);paint(open)};
  head.onclick=flip;head.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip()}};
 });
}
function renderRoster(){
 const api=globalThis.DynastyLabRosterDepthView,snap=api?.snapshot?.(),host=document.querySelector('#roster');if(!snap||!host)return;if(selectedPlayer&&!snap.players.some(p=>String(p.id)===String(selectedPlayer)))selectedPlayer='';
 let root=document.querySelector('#rosterPositionBoard');if(!root){root=document.createElement('section');root.id='rosterPositionBoard';root.className='roster-position-board';const table=host.querySelector('.table-wrap');table?.insertAdjacentElement('beforebegin',root);if(!table)host.append(root)}
 const sig=[snap.team.id,snap.players.length,...snap.groups.map(g=>`${g.pos}:${g.count}:${g.starters}:${g.injured}:${g.redshirts}:${g.players.slice(0,3).map(p=>p.id).join(',')}`)].join('|');if(sig===lastRosterSig&&root.childElementCount){syncSelection();return}lastRosterSig=sig;
 const groups=snap.groups.map(g=>`<article class="rd-position-group"><header><div><span>${esc(g.pos)}</span><strong>${g.count} player${g.count===1?'':'s'}</strong></div><div class="rd-group-flags">${g.starters?`<b>${g.starters} role${g.starters===1?'':'s'}</b>`:''}${g.injured?`<b class="warn">${g.injured} hurt</b>`:''}${g.redshirts?`<b>${g.redshirts} RS</b>`:''}</div></header><div class="rd-group-list">${g.players.slice(0,4).map((p,i)=>`<div class="rd-group-player${p.roles.length?' is-role':''}">${playerButton(p,'',{portrait:true})}<div class="rd-player-meta"><span>${esc(p.eligibility||'—')} · ${esc(p.height||'—')} / ${esc(p.weight||'—')}</span><strong>${p.roles.length?esc(p.roles.slice(0,2).join(' / ')):i===0?'Top staff read':'Depth'}</strong></div></div>`).join('')}</div></article>`).join('');
 root.innerHTML=`<div class="rd-roster-head"><div><span class="eyebrow">POSITION GROUPS</span><h2>Roster room</h2><p>Each position group at a glance. The full sortable table is below.</p></div><div><strong>${snap.players.length}</strong><span>players</span></div></div><div class="rd-position-grid">${groups}</div><button type="button" class="rd-table-toggle" data-rd-table-toggle aria-expanded="false"></button>`;bindPlayerLinks(root);syncSelection();applyRosterFolding(root,host,snap.players.length);globalThis.DynastyLabPortraits?.paint?.(root);
}
function candidateOptions(role){return (role.candidates||[]).map(p=>`<option value="${esc(p.id)}" ${role.active&&String(p.id)===String(role.active.id)?'selected':''}>${esc(p.name)} · ${esc(p.fitGrade||p.currentLabel||'—')}${p.injuryWeeks?` · OUT ${p.injuryWeeks}w`:p.redshirtActive?' · RS':''}</option>`).join('')}
function formationRole(role){const p=role.active,changed=role.id===changedRole&&Date.now()<changedRoleUntil;return `<article class="rd-formation-role ${roleClass(role.id)}${changed?' rd-role-updated':''}" data-rd-formation-role="${esc(role.id)}"><span class="rd-role-label">${esc(role.label)}${changed?' · UPDATED':''}</span>${p?playerButton(p,'rd-active-player'):'<div class="rd-empty-role">No eligible player</div>'}<select aria-label="Assign ${esc(role.label)}" data-rd-assign="${esc(role.id)}">${candidateOptions(role)}</select></article>`}
function formation(side,roles,scheme){return `<section class="rd-formation-side rd-${side.toLowerCase()}"><header><div><span>${esc(side.toUpperCase())}</span><strong>${esc(scheme||'Current scheme')}</strong></div></header><div class="rd-field"><div class="rd-yard rd-yard-1"></div><div class="rd-yard rd-yard-2"></div><div class="rd-yard rd-yard-3"></div>${roles.map(formationRole).join('')}</div></section>`}
function bindAssignments(root){root?.querySelectorAll('[data-rd-assign]').forEach(s=>s.onchange=()=>{const role=s.dataset.rdAssign,canonical=document.querySelector(`#depthGrid select[data-role="${CSS.escape(role)}"]`);if(!canonical)return;changedRole=role;changedRoleUntil=Date.now()+1600;selectedPlayer=s.value;canonical.value=s.value;canonical.dispatchEvent(new Event('change',{bubbles:true}));lastDepthSig='';setTimeout(queue,0);setTimeout(()=>{if(Date.now()>=changedRoleUntil){changedRole='';lastDepthSig='';queue()}},1650)})}
function renderDepth(){
 const api=globalThis.DynastyLabRosterDepthView,snap=api?.snapshot?.(),host=document.querySelector('#depth');if(!snap||!host||!snap.roles.length)return;
 let root=document.querySelector('#depthFormationBoard');if(!root){root=document.createElement('section');root.id='depthFormationBoard';root.className='depth-formation-board';const grid=host.querySelector('#depthGrid');grid?.insertAdjacentElement('beforebegin',root);if(!grid)host.append(root)}
 const sig=[snap.team.id,snap.team.offScheme,snap.team.defScheme,changedRole,...snap.roles.map(r=>`${r.id}:${r.active?.id||''}:${r.candidates.map(p=>p.id).join(',')}`)].join('|');if(sig===lastDepthSig&&root.childElementCount){syncSelection();return}lastDepthSig=sig;
 root.innerHTML=`<div class="rd-depth-head"><div><h2>Roles on the field</h2></div><div class="rd-depth-key"><span><i></i> Active role</span></div></div><div class="rd-formations">${formation('Offense',snap.offense,snap.team.offScheme)}${formation('Defense',snap.defense,snap.team.defScheme)}</div><div class="rd-depth-note">Special packages and backups are on All roles.</div>`;bindPlayerLinks(root);bindAssignments(root);syncSelection();
}
function render(){queued=false;renderRoster();renderDepth()}
function queue(){if(queued)return;queued=true;(window.requestAnimationFrame||setTimeout)(render,0)}
document.addEventListener('click',e=>{if(e.target.closest('[data-tab="roster"],[data-tab="depth"],[data-client-tab="roster"],[data-client-tab="depth"]'))setTimeout(queue,0)});document.querySelector('#userTeam')?.addEventListener('change',()=>{lastRosterSig='';lastDepthSig='';selectedPlayer='';setTimeout(queue,0)});
if(window.MutationObserver){for(const sel of ['#rosterBody','#depthGrid']){const el=document.querySelector(sel);if(el)new MutationObserver(queue).observe(el,{childList:true,subtree:true,characterData:true})}}
queue();
})();
