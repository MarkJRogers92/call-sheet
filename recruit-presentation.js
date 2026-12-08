(() => {
'use strict';

// Recruiting presentation only. This reads the already-rendered recruiting DOM and
// never mutates recruit/team/universe state.
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function initials(name){const parts=String(name||'R').trim().split(/\s+/).filter(Boolean);return parts.length<2?(parts[0]||'R').slice(0,2).toUpperCase():(parts[0][0]+parts.at(-1)[0]).toUpperCase()}
function portraitCanvas(id,name,size=96,frame='recruit-card'){if(!id)return '';return `<canvas class="portrait portrait-${esc(frame)}" width="${size}" height="${size}" data-portrait="${esc(id)}" data-portrait-size="${size}" data-portrait-frame="${esc(frame)}" data-portrait-kind="recruit" aria-label="Portrait of ${esc(name||'recruit')}"></canvas>`}
let portraitObserver=null;function watchPortraits(root=document){const nodes=[...root.querySelectorAll('canvas[data-portrait-kind="recruit"]:not([data-recruit-portrait-watched])')];if(!nodes.length)return;const painter=globalThis.DynastyLabPortraits?.paint;if(!painter)return;if(!('IntersectionObserver' in window)){painter(root);return}portraitObserver??=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){painter(e.target);portraitObserver.unobserve(e.target)}},{rootMargin:'280px 0px'});for(const c of nodes){c.dataset.recruitPortraitWatched='1';portraitObserver.observe(c)}}
function team(){const n=document.querySelector('#teamName')?.textContent?.trim();const p=document.querySelector('#userTeam');return n&&n!=='—'?n:(p?.options[p.selectedIndex]?.text||'Program').trim()}
function cell(row,label){return row?.querySelector(`[data-label="${label}"]`)}
function rankOf(row){const n=(cell(row,'Rank')?.textContent||'').match(/#(\d+)/);return n?+n[1]:9999}
function recruitRows(){return [...document.querySelectorAll('#recruitBody tr')].map(row=>{const b=row.querySelector('[data-recruit]');if(!b)return null;const home=cell(row,'Hometown / HS'),interest=cell(row,'Interest');return {row,id:b.dataset.recruit,name:b.textContent.trim(),pos:(cell(row,'Pos')?.textContent||'').trim(),rank:rankOf(row),stars:(cell(row,'Stars')?.textContent||'').trim(),home:[...home?.childNodes||[]].find(n=>n.nodeType===3)?.textContent?.trim()||'',hs:home?.querySelector('.small')?.textContent?.trim()||'',status:(interest?.textContent||'').trim()}}).filter(Boolean)}
function recentCommitment(){return [...document.querySelectorAll('#weeklyHub .hub-item')].find(x=>['COMMITMENT','FLIP'].includes((x.querySelector('.hub-kicker')?.textContent||'').trim().toUpperCase()))}
function findRecruitIdByHeadline(text,rows){return rows.find(r=>String(text||'').includes(r.name))?.id||''}

function renderSigningClass(){
 const tab=document.querySelector('#recruiting'),summary=document.querySelector('#classSummary'),body=document.querySelector('#recruitBody');if(!tab||!summary||!body)return;
 const rows=recruitRows(),commits=rows.filter(r=>/COMMITTED|WAVERING/.test(r.status.toUpperCase())).sort((a,b)=>a.rank-b.rank),count=+(summary.textContent.match(/(\d+)\s+commitments?/i)?.[1]||commits.length),classRank=summary.textContent.match(/#\d+\s+recruiting class/i)?.[0]||'Recruiting class',blue=+(summary.textContent.match(/(\d+)\s+blue chips?/i)?.[1]||0),recent=recentCommitment();
 // Scholarship capacity is dynamic (v0.9.11); read the real number the board
 // already printed rather than a stale flat constant.
 const capacity=+(summary.textContent.match(/\/(\d+)\s+scholarships/i)?.[1]||30);
 let feature=document.querySelector('#signingClassFeature');if(!feature){feature=document.createElement('section');feature.id='signingClassFeature';feature.className='signing-class-feature';const head=tab.querySelector('.section-head');(head||summary).after(feature)}
 const sig=[count,classRank,blue,capacity,commits.slice(0,6).map(r=>r.id+':'+r.status).join(','),recent?.textContent||''].join('|');if(feature.dataset.signature===sig)return;feature.dataset.signature=sig;
 let spotlight='';if(recent){const kicker=(recent.querySelector('.hub-kicker')?.textContent||'COMMITMENT').trim(),main=(recent.querySelector('.hub-main')?.textContent||'').trim(),sub=(recent.querySelector('.hub-sub')?.textContent||'').trim(),rid=findRecruitIdByHeadline(main,rows);spotlight=`<article class="commitment-spotlight"><div class="commitment-stamp">${esc(kicker)}</div><div class="commitment-avatar">${rid?portraitCanvas(rid,main,112,'recruit-spotlight'):esc(initials(main.replace(/[★]/g,'').replace(/^\s*[A-Z]{1,4}\s+/,'').trim()))}</div><div class="commitment-copy"><span>DYNASTY LAB RECRUITING</span><strong>${esc(main)}</strong><small>${esc(sub)}</small></div><div class="commitment-school"><b>${esc(initials(team()))}</b><span>${esc(team())}</span></div>${rid?`<button type="button" data-signing-recruit="${esc(rid)}">View recruit</button>`:''}</article>`}
 const cards=commits.slice(0,6).map(r=>`<button type="button" class="signing-card${/WAVERING/.test(r.status.toUpperCase())?' is-wavering':''}" data-signing-recruit="${esc(r.id)}"><span class="signing-card-rank">#${r.rank}</span><span class="signing-card-avatar">${portraitCanvas(r.id,r.name,96,'recruit-card')}</span><span class="signing-card-stars">${esc(r.stars)}</span><strong>${esc(r.name)}</strong><span>${esc(r.pos)} · ${esc(r.home||r.hs)}</span><em>${/WAVERING/.test(r.status.toUpperCase())?'WAVERING':'COMMITTED'}</em></button>`).join('');
 const empty=count?`<div class="signing-empty"><strong>${count} commitment${count===1?' is':'s are'} in the class.</strong><span>Recent and board-visible commitments appear as individual cards here.</span></div>`:`<div class="signing-empty"><strong>No commitments yet.</strong><span>Your first commitment will become a collectible-style signing card here.</span></div>`;
 feature.innerHTML=`${spotlight}<div class="signing-class-board"><div class="signing-class-head"><div><span class="signing-kicker">SIGNING CLASS</span><h3>${esc(classRank)}</h3><p>${count} commitment${count===1?'':'s'} · ${blue} blue chip${blue===1?'':'s'}</p></div><div class="signing-class-count"><strong>${count}</strong><span>of ${capacity} slots</span></div></div><div class="signing-meter" aria-label="${count} of ${capacity} signing slots"><i style="width:${Math.min(100,Math.round(count/Math.max(1,capacity)*100))}%"></i></div>${cards?`<div class="signing-card-grid">${cards}</div>`:empty}</div>`;
 feature.querySelectorAll('[data-signing-recruit]').forEach(b=>b.onclick=()=>document.querySelector(`#recruitBody [data-recruit="${CSS.escape(b.dataset.signingRecruit)}"]`)?.click());
 // At most six small cards are rendered here. Paint them immediately so cards
 // inserted below the fold are complete before scrolling or opening a profile.
 globalThis.DynastyLabPortraits?.paint(feature);
}

function organizeRecruitModal(dlg,body,row){
 if(!body||body.querySelector('.rc-modal-grid'))return;
 const toolbar=document.createElement('div');
 toolbar.className='rc-modal-toolbar';
 const targetBtn=row?.row?.querySelector('[data-target]');
 const quickBtn=row?.row?.querySelector('[data-scout-action="quick"]');
 const fullBtn=row?.row?.querySelector('[data-scout-action="full"]');
 const addBtn=(cls,label,canonBtn)=>{
  if(!canonBtn)return;
  const b=document.createElement('button');
  b.type='button';b.className=cls;b.textContent=label;b.disabled=!!canonBtn.disabled;
  b.onclick=()=>{canonBtn.click();const rid=row.id;setTimeout(()=>{if(dlg.open)dlg.close();document.querySelector(`#recruitBody [data-recruit="${CSS.escape(rid)}"]`)?.click()},30)};
  toolbar.append(b);
 };
 if(targetBtn)addBtn(row.row.classList.contains('target')?'rc-tb-btn is-on':'rc-tb-btn rc-tb-primary',targetBtn.textContent.trim(),targetBtn);
 if(quickBtn)addBtn('rc-tb-btn',quickBtn.textContent.trim(),quickBtn);
 if(fullBtn)addBtn('rc-tb-btn',fullBtn.textContent.trim(),fullBtn);

 const grid=document.createElement('div');
 grid.className='rc-modal-grid';
 const left=document.createElement('div');left.className='rc-modal-col rc-modal-left';
 const right=document.createElement('div');right.className='rc-modal-col rc-modal-right';
 const nodes=[...body.children];
 for(const el of nodes){
  if(el.matches('.recruit-race-card,.recruiting-desk,.profile-grid,.profile-sections'))right.append(el);
  else left.append(el);
 }
 grid.append(left,right);
 if(toolbar.children.length)body.append(toolbar);
 body.append(grid);
}

function renderRecruitHero(){
 const dlg=document.querySelector('#recruitDialog');if(!dlg?.hasAttribute('open'))return;const head=dlg.querySelector('.dialog-head'),body=document.querySelector('#recruitDialogBody'),name=document.querySelector('#recruitDialogName')?.textContent?.trim(),meta=document.querySelector('#recruitDialogMeta')?.textContent?.trim();if(!head||!body||!name||!meta)return;
 const row=recruitRows().find(r=>r.name===name),stats=[...body.querySelectorAll('.profile-grid .profile-stat')],interest=stats.find(x=>/Interest/i.test(x.querySelector('.small')?.textContent||''))?.querySelector('.v')?.textContent||'—',stars=meta.match(/★+/)?.[0]||'',national=meta.match(/#\d+\s+national/i)?.[0]||'',pos=meta.split('·')[0]?.trim()||'RECRUIT',status=row&&/COMMITTED|WAVERING/.test(row.status.toUpperCase())?row.status.toUpperCase():'PROSPECT',key=[name,meta,status,interest].join('|');
 organizeRecruitModal(dlg,body,row);
 if(dlg.dataset.recruitHeroKey===key)return;dlg.dataset.recruitHeroKey=key;dlg.classList.add('sports-recruit-dialog');
 const identity=head.firstElementChild;identity?.classList.add('recruit-hero-identity');identity?.querySelector('.recruit-hero-avatar')?.remove();head.querySelector('.recruit-hero-rail')?.remove();
 if(identity){const avatar=document.createElement('div');avatar.className='recruit-hero-avatar';avatar.innerHTML=row?portraitCanvas(row.id,name,156,'recruit-profile'):`<span>${esc(initials(name))}</span><small>${esc(stars||'PROSPECT')}</small>`;identity.prepend(avatar)}
 const rail=document.createElement('div');rail.className='recruit-hero-rail';rail.innerHTML=`<div class="recruit-position-chip">${esc(pos)}</div><div><span>NATIONAL</span><strong>${esc(national.replace(/\s+national/i,'')||'—')}</strong></div><div><span>INTEREST</span><strong>${esc(interest)}</strong></div><div class="recruit-status ${status==='WAVERING'?'warn':''}"><span>STATUS</span><strong>${esc(status)}</strong></div>`;head.insertBefore(rail,head.querySelector('.dialog-close'));body.querySelector('.profile-grid')?.classList.add('sports-recruit-profile-grid');watchPortraits(dlg)
}

let queued=false;function run(){queued=false;renderSigningClass();renderRecruitHero();watchPortraits(document)}function queue(){if(queued)return;queued=true;if(window.requestAnimationFrame)window.requestAnimationFrame(run);else setTimeout(run,0)}
document.addEventListener('click',()=>setTimeout(queue,0));document.querySelector('#userTeam')?.addEventListener('change',()=>setTimeout(queue,0));
if(window.MutationObserver){for(const [sel,attrs] of [['#recruitBody',false],['#classSummary',false],['#weeklyHub',false],['#recruitDialog',true]]){const el=document.querySelector(sel);if(el)new MutationObserver(queue).observe(el,{childList:true,subtree:true,characterData:true,attributes:attrs})}}
queue();
})();
