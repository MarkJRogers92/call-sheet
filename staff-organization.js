(() => {
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[c]));
let queued=false,lastSig='';
function metricChip(label,value,gradeValue){return `<span class="so-metric"><b>${esc(label)}</b><strong>${esc(gradeValue||value||'—')}</strong></span>`}
function coachButton(c){return `<button type="button" class="so-coach-name" data-so-coach="${esc(c.id)}">${esc(c.name)}</button>`}
function coachNode(row,kind='department'){
 const c=row.coach,strengths=(c.strengths||[]).map(s=>`${esc(s.label)} ${esc(s.grade||s.value)}`).join(' · '),authority=c.playCallAuthority?` · ${c.playCallAuthority==='full'?'Full play-calling':'Shared authority'}`:'';
 return `<article class="staff-org-node staff-org-${kind}" data-staff-slot="${esc(row.slot)}"><div class="so-node-lane">${esc(row.lane)}</div><div class="so-node-title">${coachButton(c)}${c.interim?'<span class="pill bad">INTERIM</span>':''}</div><div class="so-node-role">${esc(c.role)}</div><div class="so-node-meta">Age ${esc(c.age??'—')} · Year ${esc((c.years??0)+1)} · ${esc(c.contractYears??'—')} yr · ${c.salary!=null?`$${esc(c.salary)}M`:'Salary —'}${authority}</div><div class="so-metrics">${metricChip('Recruit',c.metrics.recruiting,c.grades?.recruiting)}${metricChip('Develop',c.metrics.development,c.grades?.development)}${metricChip('Evaluate',c.metrics.evaluation,c.grades?.evaluation)}${metricChip('Call',c.metrics.playCall,c.grades?.playCall)}${metricChip('Adapt',c.metrics.adaptability,c.grades?.adaptability)}</div><div class="so-node-foot"><span>${strengths||'No specialty read'}</span><span>${esc(c.schemeIdentity||c.preferredScheme||'Current program system')}</span><small>${esc(c.traitText||'Steady career profile')}</small></div></article>`;
}
function bindCoachLinks(root){root?.querySelectorAll('[data-so-coach]').forEach(b=>b.onclick=()=>{const id=b.dataset.soCoach,canonical=document.querySelector(`#staffList [data-coach="${CSS.escape(id)}"], [data-coach="${CSS.escape(id)}"]`);canonical?.click()})}
function render(){
 queued=false;const api=globalThis.DynastyLabStaffOrganization,snap=api?.snapshot?.(),host=document.querySelector('#staff');if(!snap||!host||!snap.organization?.head)return;
 let root=document.querySelector('#staffOrganizationBoard');if(!root){root=document.createElement('section');root.id='staffOrganizationBoard';root.className='staff-organization-board';const first=host.querySelector(':scope > .two-col');first?.insertAdjacentElement('beforebegin',root);if(!first)host.prepend(root)}
 const sig=[snap.team.id,snap.staffSpend,snap.staffBudget,...snap.organization.all.map(r=>`${r.slot}:${r.coach.id}:${r.coach.contractYears}:${r.coach.interim}:${Object.values(r.coach.metrics).join(',')}`)].join('|');if(sig===lastSig&&root.childElementCount)return;lastSig=sig;
 const s=snap.summary,spend=snap.staffSpend??s.salaryTotal,budget=snap.staffBudget??s.budget;
 root.innerHTML=`<div class="so-head"><div><span class="eyebrow">FOOTBALL OPERATIONS</span><h2>Staff command structure</h2></div><div class="so-summary"><div><span>STAFF PAYROLL</span><strong>$${esc(spend)}M${budget!=null?` / $${esc(budget)}M`:''}</strong></div><div><span>CONTINUITY</span><strong>${esc(s.avgTenure)} yr avg</strong></div><div><span>ACTIVE STAFF</span><strong>${esc(s.count)}${s.interim?` · ${esc(s.interim)} interim`:''}</strong></div></div></div><div class="staff-org-chart">${coachNode(snap.organization.head,'hc')}<div class="staff-org-spine" aria-hidden="true"></div><div class="staff-org-departments">${snap.organization.departments.map(r=>coachNode(r)).join('')}</div></div>`;bindCoachLinks(root);
}
function queue(){if(queued)return;queued=true;(window.requestAnimationFrame||setTimeout)(render,0)}
document.addEventListener('click',e=>{if(e.target.closest('[data-tab="staff"],[data-client-tab="staff"]'))setTimeout(queue,0)});document.querySelector('#userTeam')?.addEventListener('change',()=>{lastSig='';setTimeout(queue,0)});const staffList=document.querySelector('#staffList');if(staffList&&window.MutationObserver)new MutationObserver(queue).observe(staffList,{childList:true,subtree:true,characterData:true});queue();
})();
