// Negotiation uses the same program budget regardless of who makes the call.
function recruitDeparture(r,schoolId){
  const latest=r.coachDeparturePressure;
  const row=r.departuresBySchool?.[schoolId]||(latest?.fromSchoolId===schoolId?latest:null);
  return row?.season===universe.year?row:null;
}
function noteRecruitDeparture(r,row){
  const old=recruitDeparture(r,row.fromSchoolId);
  if(old&&old.strength>=row.strength)return;
  const prior=r.coachDeparturePressure;
  if(prior?.season===row.season&&prior.fromSchoolId!==row.fromSchoolId){
    r.departuresBySchool??={};
    r.departuresBySchool[prior.fromSchoolId]=prior;
  }
  if(r.departuresBySchool)r.departuresBySchool[row.fromSchoolId]=row;
  r.coachDeparturePressure=row;
}
function currentBid(r,t){
  const bid=r?.nilOffers?.[t?.id];
  return bid?.year===universe.year&&bid.status==='reserved'?bid:null;
}
function updateRecruitBid(t,r,amount){
  if(t)ensureNilState(t);
  const old=currentBid(r,t);
  if(!old)return reserveRecruitNil(t,r,amount);
  if(r.committed||t===selected()&&r.funnel?.cut||recruitBlocked(t,r)||!canTakeCommit(t.name)||!Number.isInteger(amount)||amount<1||amount>5||amount>nilRemaining(t)+old.amount)
    return {ok:false,reason:'That change would exceed this year’s available funds.'};
  const delta=amount-old.amount;
  t.nilReserved=nilReserved(t)+delta;
  old.amount=amount;
  return {ok:true,status:'reserved',amount};
}
function closeRecruitBids(r,winner){
  // Prior versions recorded an immediate charge for a recruit. Return it on a loss.
  const legacy=nilDealActive(r);
  if(legacy?.schoolId!=null&&legacy.schoolId!==winner?.id){
    const old=teamById(legacy.schoolId);
    if(old)cancelNilDeal(old,r);
  }
  if(!r.nilOffers)return;
  for(const offer of Object.values(r.nilOffers)){
    const school=teamById(offer.schoolId);
    if(!school||!currentBid(r,school))continue;
    if(school===winner)settleRecruitNil(r,school);else releaseRecruitNil(r,school);
  }
}
function unwindRecruitDeal(r,t){
  if(!t)return;
  const offer=r.nilOffers?.[t.id];
  if(!nilDealActive(r,t))return;
  cancelNilDeal(t,r);
  if(offer?.year===universe.year)offer.status='released';
}
function routeRecruitingBudget(t,rows){
  if(!t)return;
  const floor=t.recruitingPolicy==='portal'?Math.ceil(nilBudgetFor(t)/2):2;
  const staff=t.nilAllocation==='recruits'&&universe.recruitingActions?.auto;
  const candidates=rows.filter(r=>!r.committed&&(r.targeted||r.nilOffers?.[t.id]?.status==='reserved')).sort((a,b)=>a.nationalRank-b.nationalRank);
  for(const r of candidates){
    if(recruitBlocked(t,r)||r.funnel?.cut){releaseRecruitNil(r,t);continue}
    const bid=currentBid(r,t),wanted=nilDealCost(r,true);
    const activity=r.recruitingActions?.[t.id];
    const visited=r.visitWeek===universe.week;
    const promised=r.promiseOffer?.schoolId===t.id;
    if(staff&&!bid&&!r.nilOffers?.[t.id]&&activity?.offered&&r.interest>=55&&nilRemaining(t)>=floor+wanted)
      reserveRecruitNil(t,r,wanted);
    // A rival needs a real opening or a reason to respond. Never outbid itself weekly.
    const amount=currentBid(r,t)?.amount||0;
    if(!amount&&!promised&&!visited&&!activity?.offered&&r.stars<4)continue;
    const offers=recruitAiList(r).filter(s=>s.id!==t.id&&canTakeCommit(s.name)&&!recruitBlocked(s,r));
    const limit=visited||promised||amount>0?2:1;
    for(const school of offers.slice(0,limit)){
      const prior=currentBid(r,school);
      const opening=school.roster.filter(p=>p.pos===r.pos&&p.year!=='SR').length<(POS_COUNTS[r.pos]||4)-1;
      const signal=amount>0||promised||visited||opening||r.priority==='NIL'||(activity?.offered&&r.stars>=4);
      if(!signal||(!prior&&r.nilOffers?.[school.id]))continue;
      const ask=clamp(Math.max(wanted,amount)+(opening||r.priority==='NIL'?1:0),1,5);
      const available=nilRemaining(school)+(prior?.amount||0)-1;
      const next=Math.min(ask,available);
      if(next<1||prior&&next<=prior.amount)continue;
      if(updateRecruitBid(school,r,next).ok){
        const reason=opening?'open depth chart':visited?'campus visit':promised?'role discussion':amount||activity?.offered?'competing offer':'NIL priority';
        const item={week:universe.week,year:universe.year,schoolId:school.id,amount:next,reason};
        r.bidNews=[...(r.bidNews||[]).slice(-2),item];
      }
    }
  }
}
function staffRecruitingScore(t,r){
  if(t.recruitingPolicy==='stars')return ((r.stars||2)-3)*15;
  if(t.recruitingPolicy==='regional')return pipelineStrength(t,r.homeRegion)*.5+(recruitDistance(t,r)<=250?20:0);
  if(t.recruitingPolicy==='upside')return Math.max(0,r.scoutUp-r.scout)*1.6;
  return 0;
}
function portalRebuild(t){
  if(!t||t.recruitingPolicy!=='portal'||!universe.recruitingActions?.auto)return;
  const cycle=ensurePortalCycle();
  if(cycle.status==='idle')openPortalCycle();
  if(cycle.status!=='open'||cycle.targets.length)return;
  const score=p=>p.perceived+Math.max(0,(POS_COUNTS[p.pos]||3)-t.roster.filter(x=>x.pos===p.pos).length)*6;
  const targets=portalCandidates().filter(x=>!x.decision&&x.fromSchoolId!==t.id&&portalFit(x,t)&&
    (typeof dynastyRecruitAllowed!=='function'||dynastyRecruitAllowed(t,x.p))).sort((a,b)=>score(b.p)-score(a.p));
  for(const x of targets.slice(0,3)){
    const amount=Math.min(4,portalAttentionLeft());
    if(!amount)break;
    if(!targetPortalCandidate(x.candidateId,amount)&&t.nilAllocation==='recruits'&&nilRemaining(t)>=nilDealCost(x.p,false))offerPortalNil(x.candidateId);
  }
  for(let i=0;i<PORTAL_ROUNDS&&cycle.status==='open';i++)advancePortalRound();
}
function pipelineOutcomes(t){
  if(t.pipelineReport?.season===universe.year)return;
  const groups={};
  for(const p of t.roster){
    const m=p.recruitingMemory;
    if(!m?.homeRegion||m.schoolId!==t.id||!t.pipelines)continue;
    const g=groups[m.homeRegion]??={starters:0,graduates:0,staff:0};
    if((p.stats?.starts||0)>=4||(p.stats?.snaps||0)>=120)g.starters++;
    if(eligibilityBase(p)>=3&&p.stats?.games>=6)g.graduates++;
    if(m.recruiterCoachId&&Object.values(t.staff).some(c=>c?.id===m.recruiterCoachId))g.staff++;
  }
  const rows=[];
  for(const [region,g] of Object.entries(groups)){
    const before=pipelineStrength(t,region);
    const gain=(g.starters?1:0)+(g.graduates?1:0)+(g.staff&&g.starters?1:0)+(before<50&&g.starters?1:0);
    if(!gain)continue;
    t.pipelines[region]=Math.min(100,before+gain);
    rows.push({region,...g,delta:t.pipelines[region]-before});
  }
  t.pipelineReport={season:universe.year,rows:rows.sort((a,b)=>b.delta-a.delta).slice(0,6)};
}
function developRisingClass(){
  // Use a separate seeded stream so opening film or watching a player never alters his growth.
  if(!universe.risingClass?.length||![4,8,12].includes(universe.week))return;
  for(const r of universe.risingClass){
    const stamp=universe.year*100+universe.week;
    if((r.juniorReport?.stamp||0)>=stamp)continue;
    const roll=globalThis.DynastyRng.create('junior:'+universe.year+':'+universe.week+':'+r.portraitSeed+':'+r.name);
    const jump=roll.next(),step=jump<.13?-1:jump<.55?0:jump<.9?1:2;
    const projection=r.juniorReport?.projection??Math.round(r.scout);
    const initialStars=r.juniorReport?.stars??r.stars;
    const change=clamp(r.trueNow+step,35,Math.max(35,r.upside))-r.trueNow;
    r.trueNow+=change;
    if(change)r.stars=recruitStars(r.trueNow);
    const signal=clamp(Math.round(change+(roll.next()-.5)*3),-2,3);
    r.scout=clamp(r.scout+signal,30,99);
    r.scoutUp=clamp(Math.max(r.scout,r.scoutUp+Math.sign(signal)),r.scout,99);
    const report={season:universe.year,week:universe.week,grade:Math.round(r.scout),note:signal>=2?'Camp riser':signal<0?'Film cooled':'Holding steady'};
    r.juniorReport={stamp,projection,stars:initialStars,reads:[...(r.juniorReport?.reads||[]),report].slice(-3)};
  }
}
function juniorRead(r){
  const j=r?.juniorReport,last=j?.reads?.at(-1);
  return last?last.note+' · W'+last.week+' · staff projection '+j.projection+' → '+last.grade:'';
}
function classRecap(t,nested=false){
  const heading=nested?'h4':'h3';
  const signed=universe.recruits.filter(r=>r.committed===t.name);
  const stars=signed.filter(r=>r.stars>=4).length,holds=signed.filter(r=>r.flippedFrom&&r.flippedFrom!==t.name).length;
  const newFaces=signed.slice().sort((a,b)=>a.nationalRank-b.nationalRank).slice(0,3);
  return '<section class="story-file signing-class"><span class="eyebrow">'+gameEscape(t.name)+' · Class of '+(universe.year+1)+'</span><'+heading+'>'+
    signed.length+' signed · '+stars+' blue chips · '+holds+' flips in</'+heading+'><p>'+newFaces.map(r=>gameEscape(r.pos+' '+r.name)).join(' · ')+'</p><small>'+
    (nilBudgetFor(t)-nilRemaining(t)-nilReserved(t))+' spent · '+nilReserved(t)+' reserved · '+nilRemaining(t)+' left in the program pool</small></section>';
}

function recruitNilOfferHTML(r,t){
  const h=gameEscape,held=currentBid(r,t),left=nilRemaining(t),cap=left+(held?.amount||0);
  const rival=(r.bidNews||[]).filter(x=>x.year===universe.year&&currentBid(r,teamById(x.schoolId))).at(-1);
  const notes=[];
  if(rival)notes.push(teamById(rival.schoolId).name+' put up '+rival.amount+' · '+rival.reason+' in Week '+rival.week);
  const exit=recruitDeparture(r,t.id);
  if(exit?.season===universe.year&&exit.fromSchoolId===t.id)
    notes.push(exit.coachName+' left. Your pitch lost '+clamp(Math.round(exit.strength/12),1,5)+' points.');
  const local=t.pipelineReport?.rows?.find(x=>x.region===r.homeRegion);
  if(local?.delta)notes.push(local.region+' +'+local.delta+' from last season · '+local.starters+' regulars, '+local.graduates+' graduating contributors');
  if(juniorRead(r))notes.push(juniorRead(r));
  const evidence=notes.map(note=>'<p>'+h(note)+'</p>').join('');
  const signed=nilDealActive(r,t);
  if(r.committed||signed)return '<section class="recruit-nil-offer"><strong>'+h(signed?'Signed · '+signed.amount+' NIL units':'Committed to '+r.committed)+'</strong>'+evidence+'</section>';
  const closed=recruitBlocked(t,r)||!!r.funnel?.cut||!canTakeCommit(t.name);
  const explanation=held?'Held for this prospect. Choose a new amount or release the offer.':
    closed?'No offer available at this point in the race.':'A scholarship offer is separate. You get these units back if he signs elsewhere.';
  const choices=[1,2,3,4,5].map(n=>'<button type="button" data-recruit-nil="'+h(r.id)+'" data-amount="'+n+'" aria-label="Offer '+n+' NIL units" aria-pressed="'+(n===held?.amount)+'" '+(n>cap||n===held?.amount||closed?'disabled':'')+'>'+n+'</button>').join('');
  const release=held?'<button type="button" data-recruit-nil-release="'+h(r.id)+'">Release '+held.amount+'</button>':'';
  const chosen=r.promiseOffer?.schoolId===t.id?r.promise:'None';
  const descriptions={'None':'Make no commitment beyond the scholarship.','Early Role':'Eight appearances in year one, adjusted for injuries.','Position Lock':'Keep him at '+r.pos+' unless he asks to switch.','Development Plan':'Follow his training plan in both camps.','No Redshirt':'Play him this year unless injury qualifies him for an exception.','NIL Priority':'Only a funded NIL offer improves this pitch.'};
  const role='<label>First-year commitment<select data-bid-role="'+h(r.id)+'" '+(closed?'disabled':'')+'>'+PROMISES.map(label=>'<option'+(label===chosen?' selected':'')+'>'+h(label)+'</option>').join('')+'</select></label><small data-bid-rules>'+h(descriptions[chosen])+'</small>';
  return '<section class="recruit-nil-offer"><strong>NIL · '+(held?held.amount+' reserved for '+h(r.name):'Make an offer')+'</strong>'+
    '<span>'+left+' of '+nilBudgetFor(t)+' available · '+nilReserved(t)+' reserved · '+(t.nilSpent||0)+' signed</span>'+evidence+
    '<div class="bid-choices">'+choices+release+'</div><small>'+explanation+'</small>'+role+'</section>';
}
function bindRecruitNilOffer(root){
  const choice=root.querySelector('[data-bid-role]');
  if(choice)choice.onchange=()=>{
    const t=selected(),r=universe.recruits.find(x=>String(x.id)===choice.dataset.bidRole);
    if(!t||!r||r.committed||!PROMISES.includes(choice.value)||recruitBlocked(t,r)||r.funnel?.cut)return;
    setRecruitPromise(r,choice.value,t);
    document.querySelectorAll('[data-promise]').forEach(control=>{if(control.dataset.promise===String(r.id))control.value=choice.value});
    autosaveAfter('management');
    const card=root.querySelector('.recruit-nil-offer');
    card.outerHTML=recruitNilOfferHTML(r,t);
    bindRecruitNilOffer(root);
    root.querySelector('[data-bid-role]')?.focus({preventScroll:true});
  };
  root.querySelectorAll('[data-recruit-nil],[data-recruit-nil-release]').forEach(b=>b.onclick=()=>{
    const t=selected(),r=universe.recruits.find(x=>String(x.id)===String(b.dataset.recruitNil||b.dataset.recruitNilRelease));
    if(!t||!r)return;
    const release=b.hasAttribute('data-recruit-nil-release');
    const out=release?releaseRecruitNil(r,t):updateRecruitBid(t,r,Number(b.dataset.amount));
    if(!out.ok){setStatus(out.reason);return}
    setStatus((release?'Released ':'Reserved ')+out.amount+' NIL units for '+r.name+'. '+nilSummaryText(t)+'.');
    autosaveAfter('management');
    document.querySelectorAll('[data-ra-terms]').forEach(control=>{
      const prospect=universe.recruits.find(x=>String(x.id)===control.dataset.raTerms);
      if(prospect)control.textContent='NIL terms · '+(currentBid(prospect,t)?currentBid(prospect,t).amount+' held':nilRemaining(t)+' left');
    });
    const dialog=$('#recruitDialog'),top=dialog.scrollTop;
    showRecruitProfile(r.id);
    const card=root.querySelector('.recruit-nil-offer');
    card.tabIndex=-1;card.focus({preventScroll:true});dialog.scrollTop=top;
  });
}
