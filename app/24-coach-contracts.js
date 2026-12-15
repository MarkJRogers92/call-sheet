// The player's appointment is a tenure. The generated HC is a staff member.
// Neither a job change nor a buyout transfers money between school NIL funds.
const COACH_TERMS={
 standard:{name:'Standard deal',rate:1,pressure:2,copy:'One-year renewals keep you in charge while the board backs you.'},
 anchor:{name:'Four-year guarantee',rate:2,pressure:3,copy:'Recover up to 6 confidence on a negative review each season.'},
 open:{name:'Two-year exit clause',rate:0,pressure:0,copy:'Beat your win target for 4 extra confidence. Leave without a buyout.'}
};
function coachStanding(){
 const live=universe.tenure&&!universe.tenure.closed?tenureDigest(universe.tenure.seasons):null;
 const entries=[...(universe.careerHistory||[]),live].filter(Boolean);
 const count=key=>entries.reduce((sum,row)=>sum+(Number.isInteger(row[key])&&row[key]>0?row[key]:0),0);
 const titles=count('titles'),winning=count('winningSeasons');
 const [name,marketBonus]=titles>=3?['Dynasty builder',6]:titles?['National champion',4]:winning>=3?['Proven winner',2]:['Building a résumé',0];
 return {name,marketBonus,titles,winning};
}
function coachAgreement(t=selected()){
 const year=universe.year,tn=universe.tenure?.school===t?.name?universe.tenure:null;
 const takeover=t&&takeoverSeason(t);
 if(tn?.closed||takeover?.appointment==='ended')return null;
 if(takeover?.appointment==='interim')return {kind:'interim',until:year,target:takeover.targetWins,rate:0,pressure:0};
 const start=Number.isInteger(tn?.startYear)?tn.startYear:year,c=tn?.contract;
 // Legacy tenures keep their original start year. Reading the screen never creates a tenure.
 if(c&&Object.hasOwn(COACH_TERMS,c.kind)&&Number.isInteger(c.until)&&c.until>=year&&c.until<=year+4)
  return {kind:c.kind,until:c.until,...COACH_TERMS[c.kind],...(c.renewedAt===year?{freeExit:true}:{})};
 const reviewed=tn?.seasons?.some(r=>r.year===year);
 return {kind:'standard',until:Math.max(start+2,year+Number(!!reviewed)),...COACH_TERMS.standard,
  ...(reviewed&&start+2<=year?{freeExit:true}:{})};
}
function renewCoachAgreement(t,review){
 const tn=universe.tenure,year=universe.year;
 if(!tn||tn.closed||tn.school!==t.name||review.appointment==='ended'||tn.contract?.signed===year)return;
 if(review.appointment==='permanent'){tn.contract={kind:'standard',until:year+3};return}
 const c=coachAgreement(t);
 if(!c||c.kind==='interim'||c.freeExit)return;
 // An automatic renewal only binds a coach who stays past the job window.
 if(c.until<=year)tn.contract={kind:'standard',until:year+1,renewedAt:year};
 else tn.contract={kind:c.kind,until:c.until};
}
function reviewChange(t,diff,titleBonus,goalAdjustment){
 const swing=clamp(1.6-((t.admin_patience??60)/100),.7,1.5),pull=diff*6*swing;
 const raw=Math.round((pull<0?pull/gameSetting('boardPatience'):pull)+titleBonus+goalAdjustment);
 const kind=coachAgreement(t)?.kind;
 const contractAdjustment=kind==='anchor'?clamp(-raw,0,6):kind==='open'&&diff>0?4:0;
 return {delta:raw+contractAdjustment,contractAdjustment};
}
function contractOptions(t=selected()){
 const tn=universe.tenure,year=universe.year,last=tn?.seasons?.at(-1),c=coachAgreement(t);
 if(!t||t!==selected()||!c||c.kind==='interim'||universe.phase!=='complete'||universe.offseason?.phase!=='departures'||
    tn?.school!==t.name||last?.year!==year||last.appointment||last.after<55||tn.contract?.signed===year||
    c.kind!=='standard'||c.until>year+2||(!last.champ&&!last.confChamp&&last.w<last.expected))return [];
 return ['anchor','open'].map(id=>({id,until:year+(id==='anchor'?4:2),...COACH_TERMS[id]}));
}
function signCoachContract(t,id){
 const option=contractOptions(t).find(o=>o.id===id);
 if(!option)return {ok:false,reason:'That offer is no longer on the table.'};
 const year=universe.year;
 universe.tenure.contract={kind:id,until:option.until,signed:year};
 universe.careerInvitations=null;
 const order=universe.nextEventId++;
 const summary=`${t.name} signed you through ${option.until}. ${option.copy}`;
 universe.events.push({id:`EVT_${order}`,season:year,week:universe.week,timestampOrder:order,
  type:'CONTRACT_EXTENDED',importance:66,schoolIds:[t.id],coachIds:[],playerIds:[],recruitIds:[],gameIds:[],
  summary,metadata:{...universe.tenure.contract}});
 return {ok:true,summary};
}
function postTerms(team,mandatory){
 const c=mandatory?null:coachAgreement(),remaining=c&&!c.freeExit?Math.max(0,c.until-universe.year):0;
 const buyout=(c?.rate||0)*remaining,penalty=(c?.pressure||0)*remaining;
 const confidence=clamp(Math.round((team.admin_patience??60)*.6+30)-penalty,15,95);
 return {buyout,penalty,confidence};
}
function postTermsText(offer,mandatory){
 const school=teamById(offer.schoolId);
 if(!school)return '';
 const q=postTerms(school,mandatory);
 return (q.buyout?`$${q.buyout}M buyout · −${q.penalty} confidence`:'No buyout')+` · start at ${q.confidence}/100`;
}
function contractCostText(c){
 if(c.freeExit)return 'The last term has ended. You can leave without a buyout this offseason.';
 return c.rate?`Leaving early costs the hiring board $${c.rate}M and ${c.pressure} confidence per remaining year.`:'No buyout for leaving early.';
}
function careerContractHTML(t=selected()){
 const deal=coachAgreement(t),standing=coachStanding(),options=contractOptions(t);
 if(!deal)return '';
 const interim=deal.kind==='interim',next=Math.max(0,3-standing.winning);
 const role=interim?`Interim · win ${deal.target} games`:`${deal.name} · through ${deal.until}`;
 const terms=interim?'Hit your takeover target to earn a permanent three-year contract.':
  `${deal.copy} ${contractCostText(deal)}`;
 const story=standing.marketBonus?`+${standing.marketBonus} to the prestige ceiling for job offers`:`${next} more winning season${next===1?'':'s'} or a national title unlocks better jobs`;
 const choices=options.map(o=>`<button type="button" data-sign-contract="${o.id}"><strong>${o.id==='anchor'?'Accept the guarantee':'Counter for flexibility'}</strong>
  <span>${o.name} · through ${o.until}</span><span>${o.copy}${o.rate?' '+contractCostText(o):''}</span></button>`).join('');
 return `<div class="eyebrow">Your contract</div><h3>${role}</h3><p>${terms}</p>
  ${choices?`<div class="cc-negotiation"><b>${gameEscape(t.name)} wants you back</b><p>Sign before departures to stay and close all other offers. Pass by advancing with your current deal.</p><div class="cc-terms">${choices}</div></div>`:''}
  <details><summary>${standing.name} · ${standing.titles} national title${standing.titles===1?'':'s'}</summary>
   <p>${story}. Your record, coaching specialties and settings travel with you.</p>
   <p>The playbook, unopened packs, roster, staff, campus, colors and funds stay with the school. A buyout affects your new board’s patience. It never draws on NIL.</p></details>`;
}
function renderCareerContract(){
 const host=$('#careerContract');if(!host)return;
 host.innerHTML=careerContractHTML();host.hidden=!host.innerHTML;
 host.querySelectorAll?.('[data-sign-contract]').forEach(b=>b.onclick=()=>{
  const r=signCoachContract(selected(),b.dataset.signContract);
  setStatus(r.ok?r.summary:r.reason);
  if(r.ok){autosaveAfter('management');render()}
 });
}

// An incoming head coach can request one former coordinator. The receiving
// school must have room for the salary of the replaced position.
function careerAssistantChoices(from,to){
 const profile=universe.coachProfile;
 if(!from||!to||from===to||!profile?.coachId||!from.staff?.HC?.userControlled||
    from.staff.HC.id!==profile.coachId||profile.programId!==from.id)return [];
 const pending=coordinatorRetentionOffers();
 return ['OC','DC'].flatMap(slot=>{
  const c=from.staff?.[slot],replacement=to.staff?.[slot];
  if(!c||!replacement||c.interim||c.userControlled||replacement.interim||replacement.userControlled||
     c.schoolId!==from.id||!Number.isFinite(c.salary)||c.salary<0||pending.some(o=>o.coachId===c.id||o.toId===to.id&&o.slot===slot))return [];
  const reserved=pending.filter(o=>o.toId===to.id).reduce((n,o)=>n+Math.max(0,o.outside.salary-(to.staff[o.slot]?.salary||0)),0);
  if(Math.round(10*(c.salary+reserved))>Math.round(10*staffSalaryRoom(to,slot)))return [];
  return [{slot,coachId:c.id,name:c.name,salary:c.salary,role:COACH_SLOT_ROLES[slot],
   scheme:from[slot==='OC'?'offScheme':'defScheme']}];
 });
}
function carryCareerAssistant(from,to,choice){
 // acceptPost verified the choice while this coach still headed the old staff.
 if(!choice||from?.staff?.[choice.slot]?.id!==choice.coachId)return null;
 const c=from.staff[choice.slot],side=choice.slot==='OC'?'off':'def';
 // Carry the system the coordinator actually ran, when the school supports it.
 if(schemeDefFor(side,choice.scheme))c.preferredScheme=choice.scheme;
 leagueSnapshotCoordinator(c,from,choice.slot);
 const moved=moveCoach(c,from,to,choice.slot,'Followed head coach to new post',{sourceOpening:true});
 if(moved){
  moved.salary=choice.salary;moved.contractYears=Math.max(1,moved.contractYears||1);
  addCoachEvent('COACH_CONTINUITY',moved,from,to,{role:choice.slot,scheme:choice.scheme},
   moved.name+' follows the head coach from '+from.name+' to '+to.name+'.');
 }
 return moved;
}
