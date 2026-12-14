(() => {
'use strict';

// Presentation-only enhancement. Reads rendered DOM; never mutates universe/save data.
const CONF=window.DynastyConferenceBranding;
const palettes=[
 ['#173b67','#79b4ff','121,180,255'],['#6a1f2b','#f0c56f','240,197,111'],
 ['#1f513f','#79d7ad','121,215,173'],['#47306e','#b39cff','179,156,255'],
 ['#8a3e16','#ffad72','255,173,114'],['#155360','#78d4df','120,212,223'],
 ['#622e46','#ef9fbd','239,159,189'],['#3d3a20','#e8ce72','232,206,114'],
 ['#274b8b','#8bb7ff','139,183,255'],['#712829','#ff9292','255,146,146'],
 ['#315022','#a5d77b','165,215,123'],['#55324e','#cfa2c4','207,162,196']
];
function hash(s){let h=2166136261;for(const c of String(s||'DL')){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function palette(name){const p=palettes[hash(name)%palettes.length];return {primary:p[0],secondary:p[1],rgb:p[2]}}
function initials(name){const skip=new Set(['university','state','commonwealth','metropolitan','tech','college','maritime']);let a=String(name||'DL').trim().split(/\s+/).filter(Boolean),b=a.filter(x=>!skip.has(x.toLowerCase()));a=b.length?b:a;return !a.length?'DL':a.length===1?a[0].slice(0,2).toUpperCase():(a[0][0]+a.at(-1)[0]).toUpperCase()}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function team(){const p=document.querySelector('#userTeam'),n=document.querySelector('#teamName')?.textContent;return (n||p?.options[p.selectedIndex]?.text||'Program').trim()}
function txt(el,sel){return (el?.querySelector(sel)?.textContent||'').trim()}
function mark(name,size=''){const p=palette(name);return `<div class="sports-mark ${size}" style="--mark-primary:${p.primary};--mark-secondary:${p.secondary};--mark-rgb:${p.rgb}" aria-hidden="true">${esc(initials(name))}</div>`}
function conferenceMark(name,size='md',extraClass=''){return CONF?.badgeHTML(name,size,extraClass)||''}
function applyConferenceVars(root=document){
 if(!CONF)return;
 for(const crest of root.querySelectorAll?.('.conference-crest')||[]){const name=crest.dataset.conference;if(name)CONF.applyVars(crest,name)}
 for(const host of root.querySelectorAll?.('[data-conference-brand]')||[]){const name=host.dataset.conferenceBrand;if(name)CONF.applyVars(host,name)}
}
function go(tab){document.querySelector(`.tabs button[data-tab="${tab}"]`)?.click()}
const reducedMotion=()=>document.body.classList.contains('motion-reduced')||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const preferredWatchSpeed=()=>{try{const v=String(JSON.parse(localStorage.getItem('callSheetPreferences')||'{}').watchSpeed||'850');return['1400','850','400'].includes(v)?v:'850'}catch{return'850'}};
function animateNumber(el,target){
 if(!el)return;if(reducedMotion()){el.textContent=target;return}const started=performance.now(),duration=620;el.textContent='0';el.classList.add('score-counting');
 const tick=now=>{const p=Math.min(1,(now-started)/duration),eased=1-Math.pow(1-p,3);el.textContent=String(Math.round(target*eased));if(p<1)requestAnimationFrame(tick);else{el.textContent=target;el.classList.remove('score-counting')}};requestAnimationFrame(tick)
}

function dashboard(){
 const d=document.querySelector('#dashboard'),hero=d?.querySelector('.program-masthead,.hero-grid'),hub=document.querySelector('#weeklyHub');if(!d||!hero||!hub)return;
 let f=document.querySelector('#broadcastFeature');if(!f){f=document.createElement('section');f.id='broadcastFeature';f.className='broadcast-feature';hero.after(f)}
 const items=[...hub.querySelectorAll('.hub-item')],next=items.find(x=>txt(x,'.hub-kicker').toUpperCase()==='NEXT UP'),last=items.find(x=>txt(x,'.hub-kicker').toUpperCase()==='FINAL');
 for(const x of items)x.classList.toggle('hub-promoted',x===next||x===last);hub.classList.toggle('hub-quiet',items.length>0&&items.every(x=>x===next||x===last));
 const u=team(),record=document.querySelector('#recordBig')?.textContent||'0–0',rank=document.querySelector('#rankLine')?.textContent||'Preseason',week=document.querySelector('#weekLine')?.textContent||'';
 const key=[u,record,rank,week,txt(next,'.hub-main'),txt(next,'.hub-sub'),txt(last,'.hub-main'),txt(last,'.hub-sub')].join('|');if(f.dataset.sportsDashboardKey===key)return;f.dataset.sportsDashboardKey=key;f.classList.toggle('broadcast-no-result',!last);
 const resultActions=last?.dataset.gameId?`<div class="broadcast-result-actions"><button type="button" class="broadcast-box-score-action" data-game="${esc(last.dataset.gameId)}" data-game-tab="Box Score">View Box Score</button><button type="button" data-game="${esc(last.dataset.gameId)}" data-game-tab="Summary">Full Game Center</button></div>`:`<button type="button" data-sports-final="1">Game Center</button>`;
 if(next){const main=txt(next,'.hub-main'),sub=txt(next,'.hub-sub'),m=main.match(/^Week\s+(\d+):\s+(vs|@)\s+(.+)$/i),wk=m?.[1]||'—',loc=m?.[2]||'vs',opp=(m?.[3]||main).trim();f.innerHTML=`<div class="broadcast-feature-main"><div class="broadcast-kicker">WEEK ${esc(wk)} · NEXT MATCHUP</div><div class="broadcast-matchup"><div class="broadcast-team">${mark(u,'large')}<div><span class="broadcast-team-role">YOUR PROGRAM</span><strong>${esc(u)}</strong><span>${esc(record)} · ${esc(rank)}</span></div></div><div class="broadcast-versus"><b>${loc==='@'?'AT':'VS'}</b><span>SCOUTING DESK</span></div><div class="broadcast-team opponent">${mark(opp,'large')}<div><span class="broadcast-team-role">OPPONENT</span><strong>${esc(opp)}</strong><span>${esc(sub)}</span></div></div></div><div class="broadcast-actions"><button type="button" data-sports-tab="gamelab">Open Game Day</button><span>${esc(week)}</span></div></div>${last?`<aside class="broadcast-result"><div class="broadcast-kicker">LAST RESULT</div><strong>${esc(txt(last,'.hub-main'))}</strong><span>${esc(txt(last,'.hub-sub'))}</span>${resultActions}</aside>`:''}`}
 else if(last){f.innerHTML=`<div class="broadcast-feature-main"><div class="broadcast-kicker">DYNASTY LAB · FINAL</div><div class="broadcast-final">${mark(u,'large')}<div><strong>${esc(txt(last,'.hub-main'))}</strong><span>${esc(txt(last,'.hub-sub'))}</span></div></div><div class="broadcast-actions">${resultActions}<button type="button" data-sports-tab="season">Season</button><span>${esc(week)}</span></div></div>`}
 else f.innerHTML='';
 f.hidden=!next&&!last;
}

function playerHero(){
 const dlg=document.querySelector('#playerDialog');if(!dlg?.hasAttribute('open'))return;const head=dlg.querySelector('.dialog-head'),id=head?.querySelector('.dialog-identity'),body=document.querySelector('#playerDialogBody');if(!head||!id||!body)return;
 const name=document.querySelector('#playerDialogName')?.textContent||'Player',meta=document.querySelector('#playerDialogMeta')?.textContent||'',stats=[...body.querySelectorAll('.profile-grid .profile-stat')];if(stats.length<3)return;
 const key=name+'|'+meta+'|'+stats.slice(0,3).map(x=>x.textContent).join('|');if(dlg.dataset.sportsHeroKey===key)return;dlg.dataset.sportsHeroKey=key;dlg.classList.add('sports-player-dialog');head.querySelector('.player-hero-rail')?.remove();id.querySelector('.player-hero-team-mark')?.remove();
 const parts=meta.split('·').map(x=>x.trim()).filter(Boolean),school=parts.length>=5?parts.at(-1):team(),pos=parts[0]||'PLAYER',p=palette(school);let tm=document.createElement('div');tm.className='player-hero-team-mark';tm.style.cssText=`--mark-primary:${p.primary};--mark-secondary:${p.secondary};--mark-rgb:${p.rgb}`;tm.innerHTML=`<span>${esc(initials(school))}</span><small>${esc(school)}</small>`;id.append(tm);
 let rail=document.createElement('div');rail.className='player-hero-rail';rail.innerHTML=`<div class="player-position-chip">${esc(pos)}</div>`+stats.slice(0,3).map((x,i)=>`<div class="player-hero-rating ${i===0?'primary':''}"><span>${esc(x.querySelector('.small')?.textContent||'')}</span><strong>${esc(x.querySelector('.v')?.textContent||'—')}</strong></div>`).join('');head.insertBefore(rail,head.querySelector('.dialog-close'));body.querySelector('.profile-grid')?.classList.add('sports-profile-grid')
}

function matchup(){
 const c=document.querySelector('#nextGameCard');if(!c||c.querySelector('.matchup-shell'))return;
 const data=c.querySelector('.gameday-data');
 if(!data){
  const title=c.querySelector('strong')?.textContent?.trim(),detail=c.querySelector('.muted')?.textContent?.trim();if(!title||!detail)return;
  const m=title.match(/^Week\s+(\d+):\s+(vs|@)\s+(.+)$/i);if(!m)return;
  const [,wk,loc,opp]=m,u=team(),halves=detail.split(/\s+·\s+/);
  c.innerHTML=`<div class="matchup-shell"><div class="matchup-label">WEEK ${esc(wk)} · GAME LAB PREVIEW</div><div class="matchup-board"><div class="matchup-team is-user">${mark(u,'xl')}<strong>${esc(u)}</strong><span>${esc((halves[0]||'').replace(u+':','').trim())}</span></div><div class="matchup-center"><b>${loc==='@'?'AT':'VS'}</b><span>TALE OF THE TAPE</span></div><div class="matchup-team">${mark(opp,'xl')}<strong>${esc(opp)}</strong><span>${esc((halves.slice(1).join(' · ')||'').replace(opp+':','').trim())}</span></div></div><div class="matchup-footer"><span>Current staff/game-model reads</span><strong>${loc==='@'?'ROAD GAME':'HOME GAME'}</strong></div></div>`;
  return;
 }
 const d=data.dataset,sameConference=d.userConference===d.opponentConference;
 const confLockup=sameConference
  ?`<div class="gameday-conference" data-conference-brand="${esc(d.userConference)}">${conferenceMark(d.userConference,'sm')}<strong>${esc(d.userConference)} CONFERENCE</strong></div>`
  :`<div class="gameday-conference is-split"><span data-conference-brand="${esc(d.userConference)}">${conferenceMark(d.userConference,'sm')}</span><strong>NONCONFERENCE</strong><span data-conference-brand="${esc(d.opponentConference)}">${conferenceMark(d.opponentConference,'sm')}</span></div>`;
 const side=(name,id,rank,record,conference,offense,defense,user=false)=>`<div class="matchup-team${user?' is-user':''}" data-team-id="${esc(id)}">${mark(name,'xl')}<div class="gameday-rank">${esc(rank)}</div><strong>${esc(name)}</strong><span>${esc(record)} · ${esc(conference)}</span><div class="gameday-ratings"><span>OFF <b>${esc(offense)}</b></span><span>DEF <b>${esc(defense)}</b></span></div></div>`;
 const unavailable=(+d.userOut||+d.opponentOut)?`${d.userOut} yours / ${d.opponentOut} theirs`:'Both teams at full availability';
 c.innerHTML=`<div class="matchup-shell gameday-shell${d.rivalry==='true'?' is-rivalry':''}"><div class="gameday-topline"><div><span class="matchup-label">WEEK ${esc(d.week)} · GAME LAB</span><strong>${esc(d.stakes)}</strong></div><span class="gameday-stakes">${d.rivalry==='true'?'RIVALRY':'MATCHUP'}</span></div>${confLockup}<div class="matchup-board">${side(d.userName,d.userId,d.userRank,d.userRecord,d.userConference,d.userOffense,d.userDefense,true)}<div class="matchup-center"><b>${d.location==='@'?'AT':'VS'}</b><span>${esc(d.venue)}</span></div>${side(d.opponentName,d.opponentId,d.opponentRank,d.opponentRecord,d.opponentConference,d.opponentOffense,d.opponentDefense)}</div><div class="gameday-intel"><div><span>ACTIVE PLAN</span><strong>${esc(d.activePlan)}</strong></div><div><span>OPPONENT TENDENCY</span><strong>${esc(d.opponentPassMix)}% pass</strong></div><div><span>AVAILABILITY</span><strong>${esc(unavailable)}</strong></div></div><div class="gameday-recommendation"><span>STAFF RECOMMENDATION</span><strong>${esc(d.recommendedPlan)}</strong><p>${esc(d.recommendation)}</p></div><div class="matchup-footer"><span>${esc(d.homeEdge)}</span><strong>${d.location==='@'?'ROAD GAME':'HOME GAME'}</strong></div></div>`;
 applyConferenceVars(c)
}

function conferenceSurfaces(){
 if(!CONF)return;
 const meta=document.querySelector('#teamMeta');
 if(meta){
  const decorated=!!meta.querySelector('.conference-crest'),raw=decorated?(meta.dataset.conferenceSource||meta.textContent.trim()):meta.textContent.trim(),name=CONF.names.find(x=>raw.startsWith(x+' ·')||raw===x);
  if(name&&(!decorated||meta.dataset.conferenceDecorated!==name)){meta.dataset.conferenceSource=raw;meta.dataset.conferenceDecorated=name;meta.classList.add('team-conference-meta');meta.innerHTML=`<span class="team-conference-lockup" data-conference-brand="${esc(name)}">${conferenceMark(name,'sm')}<span>${esc(raw)}</span></span>`}
 }
 const standings=document.querySelector('#confStandings'),card=standings?.closest('.card');
 if(standings&&card){
  const name=meta?.dataset.conferenceDecorated||CONF.names.find(x=>meta?.textContent.includes(x));
  if(name){let banner=card.querySelector('.conference-banner');if(!banner){banner=document.createElement('div');banner.className='conference-banner';card.querySelector('h3')?.after(banner)}if(banner.dataset.conferenceBrand!==name){const brand=CONF.identity(name);banner.dataset.conferenceBrand=name;banner.innerHTML=`${conferenceMark(name,'lg')}<div class="conference-banner-copy"><span>CONFERENCE HQ</span><strong>${esc(name)} Conference</strong><small>${esc(brand.tagline)}</small></div>`}}
 }
 for(const label of document.querySelectorAll('#latestResults .resultrow.champ .small.muted')){
  if(label.classList.contains('conference-result-label'))continue;
  const name=CONF.names.find(x=>label.textContent.trim().startsWith(x+' Championship'));if(!name)continue;
  label.classList.add('conference-result-label');label.dataset.conferenceBrand=name;label.innerHTML=`${conferenceMark(name,'sm')}<span>${esc(name)} CHAMPIONSHIP</span>`
 }
 applyConferenceVars(document)
}
function top15(){for(const row of document.querySelectorAll('#top15 .rankrow')){const cell=row.firstElementChild;if(!cell||cell.querySelector('.sports-mark')||cell.querySelector('.team-logo'))continue;const name=[...cell.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();if(!name)continue;cell.querySelector('.rank')?.insertAdjacentHTML('afterend',mark(name,'small'))}}
function gamecenter(){
 const dlg=document.querySelector('#gameDialog');if(!dlg?.hasAttribute('open'))return;const h=document.querySelector('#gameDialogName'),head=dlg.querySelector('.dialog-head');if(!h||!head)return;const title=(h.textContent||'').trim(),m=title.match(/^(.+?)\s+(\d+)\s+—\s+(\d+)\s+(.+)$/);if(!m){delete dlg.dataset.sportsScoreKey;head.querySelector('.scoreboard')?.remove();return}
 const meta=(document.querySelector('#gameDialogMeta')?.textContent||'').split('·').map(x=>x.trim()).filter(Boolean),pre=document.querySelector('#gamePregame')?.textContent||'',key=title+'|'+meta.join('|')+'|'+pre;if(dlg.dataset.sportsScoreKey===key)return;dlg.dataset.sportsScoreKey=key;dlg.classList.add('sports-game-dialog');
 const [,away,as,hs,home]=m,rec=name=>{const r=pre.match(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s+(\\S+)\\s+\\(#([^)]+)\\)'));return r?`${r[1]}${r[2]!=='—'?' · #'+r[2]:''}`:''},aw=+as>+hs,hw=+hs>+as;
 // #gameDialogName carries real team-logo art (app.js's teamLogoHTML) that this dialog's own
 // CSS then visually clips to 1px once .sports-game-dialog is applied below — reuse that art in
 // the scoreboard slot instead of the generic initials mark, so the real logo is what's shown.
 const logos=[...h.querySelectorAll('.team-logo')],eventConference=CONF?.names.find(x=>(meta[3]||'').startsWith(x+' Championship'));
 let sb=head.querySelector('.scoreboard');if(!sb){sb=document.createElement('div');sb.className='scoreboard';h.after(sb)}
 const side=(name,score,win,role,logo)=>`<div class="sb-team${win?' winner':''}">${logo?`<div class="sports-mark large has-logo" style="${esc(logo.getAttribute('style')||'')}" aria-hidden="true"></div>`:mark(name,'large')}<div class="sb-copy"><span class="sb-role">${role}</span><strong>${esc(name)}</strong><small>${esc(rec(name))}</small></div><b class="sb-score">${esc(score)}</b></div>`;
 sb.innerHTML=side(away,as,aw,'AWAY',logos[0])+`<div class="sb-mid"${eventConference?` data-conference-brand="${esc(eventConference)}"`:''}>${eventConference?conferenceMark(eventConference,'sm'):''}<span class="sb-status">${esc(meta[0]||'FINAL')}</span><span>${esc(meta.slice(1,3).join(' · '))}</span><span>${esc(meta.slice(3).filter(x=>x!==home).join(' · '))}</span></div>`+side(home,hs,hw,'HOME',logos[1]);
 applyConferenceVars(sb);
 sb.classList.remove('scoreboard-enter');void sb.offsetWidth;sb.classList.add('scoreboard-enter');const scores=sb.querySelectorAll('.sb-score');animateNumber(scores[0],+as);animateNumber(scores[1],+hs);
 if(!dlg.dataset.motionCloseBound){dlg.dataset.motionCloseBound='1';dlg.addEventListener('close',()=>{delete dlg.dataset.sportsScoreKey;head.querySelector('.scoreboard')?.remove()})}
}
function driveReplay(){
 const panel=document.querySelector('[data-drive-replay]');if(!panel||panel.dataset.motionBound)return;panel.dataset.motionBound='1';
 const field=panel.querySelector('.drive-field'),ball=panel.querySelector('.drive-ball'),caption=panel.querySelector('[data-drive-caption]'),awayScore=panel.querySelector('[data-drive-away-score]'),homeScore=panel.querySelector('[data-drive-home-score]'),play=panel.querySelector('[data-drive-play]'),strip=panel.querySelector('.drive-sequence'),steps=[...panel.querySelectorAll('[data-drive-step]')];let timer=0,next=0;
 const position=(side,result)=>{const away=side==='away',start=away?13:87,map={TD:96,FG:80,MISS:76,PUNT:61,INT:48,END:58},raw=map[result]??58,end=away?raw:100-raw;return{start,end}};
 const stop=()=>{if(timer)clearInterval(timer);timer=0;play.textContent='Play sequence';play.setAttribute('aria-pressed','false')};
 const show=(index,move=true)=>{const step=steps[index];if(!step)return;steps.forEach(x=>x.classList.toggle('active',x===step));const side=step.dataset.side,result=step.dataset.result,{start,end}=position(side,result);field.style.setProperty('--ball-start',start+'%');field.style.setProperty('--ball-end',end+'%');field.dataset.result=result;field.dataset.side=side;field.classList.remove('is-moving','is-score');ball.style.left='';void field.offsetWidth;if(move&&!reducedMotion())field.classList.add('is-moving');else ball.style.left=end+'%';if(+step.dataset.points)field.classList.add('is-score');awayScore.textContent=step.dataset.awayScore;homeScore.textContent=step.dataset.homeScore;const team=step.querySelector('strong')?.textContent||'',detail=step.querySelector('small')?.textContent||'';caption.textContent=`${step.firstElementChild?.textContent||'Drive'} · ${team} · ${detail}`;if(strip&&!reducedMotion())strip.scrollTo({left:Math.max(0,step.offsetLeft-strip.clientWidth/2+step.clientWidth/2),behavior:'smooth'})};
 steps.forEach((step,index)=>step.addEventListener('click',()=>{stop();next=index+1;show(index)}));
 play?.addEventListener('click',()=>{if(timer){stop();return}next=0;play.textContent='Pause replay';play.setAttribute('aria-pressed','true');show(next++);timer=setInterval(()=>{if(!panel.isConnected||next>=steps.length){stop();return}show(next++)},reducedMotion()?90:560)});panel.closest('dialog')?.addEventListener('close',stop,{once:true});
 if(steps.length)show(0,false)
}
function watchGame(){
 const panel=document.querySelector('[data-watch-game]');if(!panel||panel.dataset.watchBound)return;panel.dataset.watchBound='1';
 const field=panel.querySelector('.watch-field'),ball=panel.querySelector('.drive-ball'),caption=panel.querySelector('[data-watch-caption]'),awayScore=panel.querySelector('[data-watch-away-score]'),homeScore=panel.querySelector('[data-watch-home-score]'),play=panel.querySelector('[data-watch-play]'),nextButton=panel.querySelector('[data-watch-next]'),speed=panel.querySelector('[data-watch-speed]'),skip=panel.querySelector('[data-watch-skip]'),progress=panel.querySelector('[data-watch-progress]'),bar=panel.querySelector('[data-watch-progress-bar]'),playLog=panel.querySelector('[data-watch-play-log]'),playKicker=panel.querySelector('[data-watch-play-kicker]'),finalCard=panel.querySelector('[data-watch-final-card]'),finalLine=panel.querySelector('[data-watch-final-line]'),adjustment=panel.querySelector('[data-watch-adjustment]'),steps=[...panel.querySelectorAll('[data-watch-drive]')];let timer=0,driveIndex=0,playIndex=0,done=false;speed.value=preferredWatchSpeed();
 const position=(side,result)=>{const away=side==='away',map={TD:96,FG:80,MISS:76,PUNT:61,INT:48,END:58},raw=map[result]??58;return{start:away?13:87,end:away?raw:100-raw}};
 const stop=()=>{if(timer)clearTimeout(timer);timer=0;play.textContent=done?'Replay':'Play';play.setAttribute('aria-pressed','false')};
 const finish=()=>{done=true;stop();awayScore.textContent=panel.dataset.finalAway;homeScore.textContent=panel.dataset.finalHome;const a=panel.dataset.away,h=panel.dataset.home,as=+panel.dataset.finalAway,hs=+panel.dataset.finalHome;finalLine.textContent=`${a} ${as} — ${hs} ${h}`;const aa=+panel.dataset.adjustAway,ha=+panel.dataset.adjustHome;if(aa||ha){adjustment.hidden=false;adjustment.textContent=`Recorded simulation adjustment: ${aa?`${a} +${aa}`:''}${aa&&ha?' · ':''}${ha?`${h} +${ha}`:''}.`}finalCard.hidden=false;caption.textContent=`Final: ${a} ${as}, ${h} ${hs}.`;progress.textContent=`${steps.length} of ${steps.length} drives`;bar.style.width='100%';nextButton.disabled=true;skip.disabled=true;finalCard.scrollIntoView?.({block:'nearest',behavior:reducedMotion()?'auto':'smooth'})};
 const reset=()=>{stop();done=false;driveIndex=0;playIndex=0;steps.forEach(x=>{x.hidden=true;x.classList.remove('active')});awayScore.textContent='0';homeScore.textContent='0';caption.textContent='Ready for kickoff. Press Play or reveal the next play.';progress.textContent=`0 of ${steps.length} drives`;bar.style.width='0%';playKicker.textContent='LIVE PLAY-BY-PLAY';playLog.innerHTML='<li class="watch-play-empty">The opening play will appear here.</li>';finalCard.hidden=true;adjustment.hidden=true;nextButton.disabled=false;skip.disabled=false;field.classList.remove('is-moving','is-score','is-snap');ball.style.left=''};
 const eventsFor=step=>[...step.querySelectorAll('[data-watch-play-event]')];
 const showPlay=(step,event,events)=>{if(playIndex===0){playLog.innerHTML='';playKicker.textContent=`${step.querySelector('span')?.textContent||'DRIVE'} · ${step.querySelector('strong')?.textContent||''}`}const item=document.createElement('li');item.textContent=event.textContent;playLog.appendChild(item);while(playLog.children.length>5)playLog.firstElementChild.remove();const {start}=position(step.dataset.side,step.dataset.result);field.style.setProperty('--ball-start',start+'%');field.dataset.side=step.dataset.side;field.classList.remove('is-moving','is-score','is-snap');ball.style.left=start+'%';void field.offsetWidth;if(!reducedMotion())field.classList.add('is-snap');caption.textContent=event.textContent;playIndex++;progress.textContent=`Drive ${driveIndex+1} of ${steps.length} · Play ${playIndex} of ${events.length}`;bar.style.width=`${(driveIndex+playIndex/Math.max(1,events.length))/steps.length*100}%`;playLog.lastElementChild?.scrollIntoView?.({block:'nearest',behavior:reducedMotion()?'auto':'smooth'})};
 const completeDrive=step=>{steps.forEach(x=>x.classList.remove('active'));step.hidden=false;step.classList.add('active');const {start,end}=position(step.dataset.side,step.dataset.result);field.style.setProperty('--ball-start',start+'%');field.style.setProperty('--ball-end',end+'%');field.dataset.result=step.dataset.result;field.classList.remove('is-snap','is-moving','is-score');ball.style.left='';void field.offsetWidth;if(reducedMotion())ball.style.left=end+'%';else field.classList.add('is-moving');if(+step.dataset.points)field.classList.add('is-score');awayScore.textContent=step.dataset.awayScore;homeScore.textContent=step.dataset.homeScore;caption.textContent=`Drive recap · ${step.querySelector('p')?.textContent||step.querySelector('small')?.textContent||''}`;driveIndex++;playIndex=0;progress.textContent=`${driveIndex} of ${steps.length} drives complete`;bar.style.width=`${driveIndex/steps.length*100}%`;step.scrollIntoView?.({block:'nearest',behavior:reducedMotion()?'auto':'smooth'});if(driveIndex>=steps.length)finish()};
 const advance=()=>{if(driveIndex>=steps.length){finish();return false}const step=steps[driveIndex],events=eventsFor(step);if(playIndex<events.length)showPlay(step,events[playIndex],events);else completeDrive(step);return true};
 const tick=()=>{timer=0;if(!panel.isConnected||!advance()){stop();return}if(!done)timer=setTimeout(tick,reducedMotion()?80:+speed.value)};
 play.addEventListener('click',()=>{if(timer){stop();return}if(done)reset();play.textContent='Pause';play.setAttribute('aria-pressed','true');tick()});nextButton.addEventListener('click',()=>{stop();advance()});skip.addEventListener('click',()=>{stop();steps.forEach(x=>x.hidden=false);driveIndex=steps.length;playIndex=0;finish()});speed.addEventListener('change',()=>{if(timer){clearTimeout(timer);timer=setTimeout(tick,reducedMotion()?80:+speed.value)}});panel.querySelector('[data-watch-summary]')?.addEventListener('click',()=>document.querySelector('#gameTabs [data-game-tab="Summary"]')?.click());panel.closest('dialog')?.addEventListener('close',stop,{once:true});
}
function score(){document.querySelector('#detailedBox .big')?.classList.add('sports-scoreline')}
let queued=false;function run(){queued=false;dashboard();top15();playerHero();matchup();gamecenter();conferenceSurfaces();driveReplay();watchGame();score()}function queue(){if(queued)return;queued=true;if(window.requestAnimationFrame)window.requestAnimationFrame(run);else setTimeout(run,0)}
document.addEventListener('click',e=>{if(e.target?.closest?.('[data-sports-final]')){e.preventDefault();[...document.querySelectorAll('#weeklyHub .hub-item')].find(x=>txt(x,'.hub-kicker').toUpperCase()==='FINAL')?.click();return}const tab=e.target?.closest?.('[data-sports-tab]')?.dataset?.sportsTab;if(tab){e.preventDefault();go(tab)}setTimeout(queue,0)});document.querySelector('#userTeam')?.addEventListener('change',()=>setTimeout(queue,0));
if(window.MutationObserver){for(const sel of ['#weeklyHub','#top15','#playerDialog','#gameDialog','#nextGameCard','#detailedBox','#teamMeta','#confStandings','#latestResults']){const el=document.querySelector(sel);if(el)new MutationObserver(queue).observe(el,{childList:true,subtree:true,characterData:true,attributes:sel==='#playerDialog'||sel==='#gameDialog'})}}
queue();
})();
