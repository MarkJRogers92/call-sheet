// Only an explicit pin saves a baseline. Never store a player object or hidden grades.
function notebookEntry(kind,person,year,week){
  return {kind,...(kind==='player'&&Number.isFinite(person.staffTrust)?{trust:person.staffTrust}:{}),id:person.id,name:person.name,pos:person.pos,year,week,
    baseline:Math.round((kind==='recruit'?person.interest:person.perceived)??0)};
}
function notebookMatches(pin,kind,person){
  return pin?.kind===kind&&pin.id===person.id&&pin.name===person.name;
}
function notebookEnrollment(team,recruit,player,year,week){
  const list=team.notebook;
  if(!Array.isArray(list))return;
  const index=list.findIndex(pin=>notebookMatches(pin,'recruit',recruit));
  if(index>=0)list[index]={...notebookEntry('player',player,year,week),signed:true};
}
function notebookChange(pin,person){
  if(!person)return null;
  const current=Math.round((pin.kind==='player'?person.perceived:person.interest)??0);
  return {current,delta:current-pin.baseline};
}
function notebookFollowing(t,kind,p){
  return Array.isArray(t?.notebook)&&t.notebook.some(pin=>notebookMatches(pin,kind,p));
}
function notebookPins(t){
  return Array.isArray(t?.notebook)?t.notebook.filter(p=>p?.id!=null&&['player','recruit'].includes(p.kind)&&typeof p.name==='string'&&Number.isFinite(p.baseline)):[];
}
function notebookPeople(t){
  const pins=notebookPins(t);if(!pins.length)return [];
  const players=new Map(t.roster.map(p=>[p.id,p]));
  const recruits=pins.some(x=>x.kind==='recruit')?new Map(universe.recruits.map(r=>[r.id,r])):null;
  return pins.map(pin=>{
    const p=(pin.kind==='player'?players:recruits)?.get(pin.id)||
      (pin.kind==='player'&&typeof findPlayer==='function'?findPlayer(pin.id)?.p:null);
    return {pin,p:p&&notebookMatches(pin,pin.kind,p)?p:null};
  });
}
function notebookHighlight(rows){
  let top=null;
  for(const {pin,p} of rows){
    if(!p)continue;
    const {delta}=notebookChange(pin,p);
    if(!delta||Math.abs(delta)<=Math.abs(top?.delta||0))continue;
    top={name:p.name,delta,label:pin.kind==='player'?'staff grade':'interest'};
  }
  return top?`${top.name} · ${top.label} ${top.delta>0?'+':''}${top.delta} since pinning`:'';
}
function notebookToggle(t,kind,p){
  if(!Array.isArray(t.notebook))t.notebook=[];
  if(notebookFollowing(t,kind,p))t.notebook=t.notebook.filter(pin=>!notebookMatches(pin,kind,p));
  else t.notebook.push(notebookEntry(kind,p,universe.year,universe.week));
  autosaveAfter('management');
  const grid=$('#rosterCards');
  if(kind==='player'&&grid)grid.querySelector('[data-roster-group]')?.onchange?.();
  document.dispatchEvent(new Event('dynasty-follow'));
}
function notebookProfile(kind,p){
  const host=$('#'+kind+'Dialog .dialog-head');
  if(!host||!host.insertBefore)return;
  host.querySelector('.nb-follow')?.remove();
  const t=selected();
  if(!t||(kind==='player'&&!t.roster.includes(p)))return;
  const button=document.createElement('button');
  button.type='button';button.className='nb-follow';button.title='Track changes in Coach’s Notebook';
  function update(){
    const on=notebookFollowing(t,kind,p);
    button.textContent=on?'✓ Pinned':'+ Pin to notebook';
    button.setAttribute('aria-pressed',String(on));
  }
  update();button.onclick=()=>{notebookToggle(t,kind,p);update()};
  host.insertBefore(button,host.querySelector('.dialog-close'));
}
// Navigate within long management pages without adding another permanent tab bar.
const notebookSections={
  depth:{offPackages:'Schemes',depthFormationBoard:'Field assignments',depthCards:'Card lineup',depthGrid:'Depth chart'},
  staff:{staffCards:'Game bonuses',staffOrganizationBoard:'Organization',staffList:'Coaches',schemeCard:'Schemes',coachMarket:'Open jobs',coachingTree:'Coaching tree',coachHistoryList:'Staff history'},
  development:{developmentVisualLab:'Player files',teamTrainingFocus:'Team training',positionChangePlayer:'Position changes',trainingBody:'Individual plans',developmentResults:'Development results',campReport:'Camp report'},
  program:{programHeritage:'Home field & uniforms',trophyCase:'Trophy museum',careerContract:'Your contract',programAttributes:'Program ratings',facilitiesBoosters:'Facilities & boosters',programTrends:'Trends',careerMilestones:'Milestones',gameSettings:'Game settings',programGoals:'Season goals',careerHistory:'Career',programHistory:'Program history',programDNA:'Identity'},
  season:{confStandings:'Standings',latestResults:'Latest results',teamSchedule:'Schedule'},
  stats:{passingLeaders:'Passing',rushingLeaders:'Rushing',receivingLeaders:'Receiving',defensiveLeaders:'Defense',teamStatTable:'Team production'},
  offseason:{transferWatch:'Transfer watch',developmentWatch:'Development',offseasonReport:'Offseason report',portalStatus:'Transfer portal',movementLog:'Roster moves'},
  records:{awardsBoard:'Awards',draftBoard:'Pro draft',nationalRecords:'National records',schoolRecords:'School records'},
  history:{archiveSearch:'Search',gameHistoryList:'Games'}
};
function notebookJump(id){
  const node=document.getElementById(id);
  if(!node)return;
  const section=node.closest('.card')||node;
  section.tabIndex=-1;section.focus({preventScroll:true});
  const offset=($('.topbar')?.offsetHeight||0)+($('.tabs-shell')?.offsetHeight||0)+16;
  window.scrollBy({top:section.getBoundingClientRect().top-offset,behavior:'instant'});
}
function dynastySectionArt(tab){
  const photo={roster:11,depth:13,staff:8,newsletter:9,gamelab:2,season:7,stats:1,recruiting:10,
    program:16,development:15,offseason:3,records:12,legacy:5,history:14,deckroom:17,collection:0}[tab];
  if(photo==null||!globalThis.CallSheet?.playbookUI?.photograph)return;
  const head=$('#'+tab+' > .section-head');
  if(!head||head.classList.contains('nb-cover'))return;
  head.classList.add('nb-cover');
  const destinations=notebookSections[tab];
  if(destinations){
    const select=document.createElement('select');
    select.className='nb-jump';select.setAttribute('aria-label','Jump to section');
    select.innerHTML='<option value="">Jump to…</option>'+Object.entries(destinations).map(([id,label])=>`<option value="${id}">${gameEscape(label)}</option>`).join('');
    select.onfocus=select.onpointerdown=()=>{
      for(const option of select.options){
        if(!option.value)continue;
        const target=document.getElementById(option.value);
        option.hidden=!target?.getClientRects().length||target.offsetHeight===0;
      }
    };
    select.onchange=()=>{if(select.value)notebookJump(select.value);select.value=''};
    head.appendChild(select);
  }
  head.insertAdjacentHTML('beforeend',globalThis.CallSheet.playbookUI.photograph(photo));
}
(()=>{
  const h=value=>gameEscape(String(value??''));
  const dialog=$('#coachNotebook');
  if(typeof window==='undefined'||!dialog?.showModal||!dialog.addEventListener)return;
  const film=n=>globalThis.CallSheet?.playbookUI?.photograph?.(n)||'';
  const links=[['season','Season'],['people','Pinned'],['needs','Class needs']];
  const openTab=tab=>{
    dialog.close();
    const button=$('#clientRail [data-client-tab="'+tab+'"]');
    if(button)button.click();else goToTab(tab);
  };
  function season(t){
    const data=brandSnapshotTeam(t),games=data.schedule,done=games.filter(g=>g.played);
    const next=games.find(g=>!g.played),last=done.at(-1);
    let streak=0;
    for(let i=done.length-1;i>=0&&done[i].result===last.result;i--)streak++;
    const net=done.reduce((n,g)=>n+g.us-g.them,0);
    const goal=data.expectedWins,winsLeft=Math.max(0,goal-data.w);
    const destination=next?['gamelab','Game Day']:universe.phase==='complete'?['offseason','Offseason']:['season','Postseason'];
    const week=g=>g.post||'W'+g.week;
    const score=g=>g.result+' '+g.us+'–'+g.them;
    const headline=next?`${next.home?'vs':'at'} ${next.opponent.rank?'#'+next.opponent.rank+' ':''}${next.opponent.name}`:last?`${score(last)} vs ${last.opponent.name}`:'Season schedule';
    const segments=games.map(g=>`<i class="${g.result||''} ${g===next?'up':''}"></i>`).join('');
    return `<div class="nb-feature">${film(2)}<small>${next?'Next on the schedule':last?'Last result':'Program'}</small>
      <h3>${h(headline)}</h3><p>${data.w}–${data.l} overall · ${data.cw}–${data.cl} conference${last?` · ${last.result}${streak} · ${net>0?'+':''}${net} pts`:''}</p>
      <div class="nb-segments" aria-hidden="true">${segments}</div>
      <p>${winsLeft?`Season goal · ${data.w} of ${goal} wins`:`${goal}-win goal reached`}</p></div>
      <div class="nb-actions"><button data-nb-go="season" data-nb-jump="teamSchedule">Schedule</button><button data-nb-go="stats">Team stats</button>
      <button data-nb-go="program" data-nb-jump="programGoals">Program goals</button><button data-nb-go="${destination[0]}">${destination[1]} →</button></div>
      <div class="nb-games">${games.map((g,i)=>{
        const id=g.played&&g.gameId,tag=id?'button':'div';
        return `<${tag} class="nb-game ${g===next?'up':''}" ${id?`data-nb-game="${i}"`:''}>
          <small>${h(week(g))}</small>${teamLogoHTML(g.opponent.id,27,'team-logo--inline')}
          <span>${g.post?'':g.home?'vs ':'at '}${h(g.opponent.name)}</span>
          <b class="${g.result||''}">${g.played?score(g)+(id?' ›':''):g===next?'Next':g.conf?'Conf.':''}</b></${tag}>`;
      }).join('')}</div>`;
  }
  function personRow(t,entry,person,index){
    const recruit=entry.kind==='recruit',read=notebookChange(entry,person);
    let detail=recruit?'Recruiting class closed':'No longer on roster',badge='',delta=0;
    if(person){
      delta=read.delta;
      if(recruit){
        detail=person.committed?(person.committed===t.name?'Committed to us':'Committed to '+person.committed)
          :[person.stars+'★',person.targeted?'On board':'Prospect','Interest'].join(' · ');
        badge=read.current+'%';
      }else{
        const availability=!t.roster.includes(person)?(person.exitReason||'Transferred'):person.injuryWeeks?'Out '+person.injuryWeeks+' wk':person.redshirtActive?'Redshirt':!gameAvailable(person)?'Unavailable':roleDesignations(t,person)[0]||'Reserve';
        detail=[entry.signed?'Signed':'',person.year,availability,'Staff read'].filter(Boolean).join(' · ');
        if(entry.trust!=null)detail+=' · Trust '+((person.staffTrust??70)-entry.trust>=0?'+':'')+((person.staffTrust??70)-entry.trust);
        if(person.lastTrial?.season>=entry.year)detail+=' · '+person.lastTrial.status;
        badge=read.current;
      }
    }
    const origin=`Since ${entry.year} · W${entry.week}`;
    return `<article class="nb-row"><button class="nb-person" data-nb-profile="${index}" ${person?'':'disabled'}>
      <b>${h(entry.pos)}</b><span><strong>${h(entry.name)}</strong><small>${h(detail)}</small></span>
      <span>${h(badge)}<small class="${delta>0?'W':delta<0?'L':''}" title="${origin}">${read?(delta?(delta>0?'+':'')+delta+(recruit?' pts':''):'—'):''}</small></span></button>
      <button class="nb-follow" aria-label="Unpin ${h(entry.name)}" title="Unpin" data-nb-drop="${index}">×</button></article>`;
  }
  function people(t,list){
    return `<p class="nb-note">Track staff grades and recruiting interest since you pinned each name. After signing, you’ll see the player’s roster grade.</p>
      <input aria-label="Find players or recruits" placeholder="Search by name or position" type="search" id="nbFind" autocomplete="off">
      <div id="nbMatches"></div>
      <div id="nbList">${list.length?list.map(({pin,p},i)=>personRow(t,pin,p,i)).join(''):
        '<p class="nb-note">Start with a prospect on your board or a player on your team.</p>'}</div>`;
  }
  function needs(){
    const api=globalThis.DynastyRecruitingNeeds,snap=api.snapshot();
    const groups=rosterOutlook(snap,api.posCounts).sort((a,b)=>b.gap-a.gap||b.departing-a.departing);
    const total=key=>groups.reduce((n,g)=>n+g[key],0);
    return `<div class="nb-feature">${film(13)}<small>${snap.year+1} projected depth</small>
      <h3>${total('gap')?`${total('gap')} open spot${total('gap')===1?'':'s'} across ${groups.filter(g=>g.gap).length} groups`:'Every position covered'}</h3>
      <p>${total('returning')} returning · ${total('committed')} incoming</p></div>
      <div class="nb-actions"><button data-nb-go="depth">Roles & depth</button><button data-nb-go="development">Development</button><button data-nb-go="staff">Staff</button><button data-nb-go="recruiting">Recruiting →</button></div>
      <p class="nb-note">Returning players plus commitments against position targets. Pick a group to find recruits. Transfers and early exits can change the count.</p>
      <div class="nb-needs">${groups.map(g=>`<button data-nb-pos="${h(g.pos)}"><strong>${h(g.pos)}</strong>
        <span>${g.projected} / ${g.target}<i style="--fill:${Math.min(100,100*g.projected/g.target)}%"></i></span>
        <b>${g.gap?g.gap+' short':'Covered'} ›</b></button>`).join('')}</div>`;
  }
  let opening=0;
  function show(view){
    const request=++opening;
    const t=selected();if(!t)return;
    const list=view==='people'?notebookPeople(t):[];
    const count=notebookPins(t).length;
    const body=dialog.querySelector('.nb-body');
    dialog.querySelector('#nbContext').textContent=`${t.name} · ${universe.year}`;
    dialog.querySelector('.nb-nav').innerHTML=links.map(([key,label])=>`<button data-nb-view="${key}" aria-pressed="${view===key}">${label}${key==='people'&&count?' · '+count:''}</button>`).join('');
    body.innerHTML=view==='season'?season(t):view==='needs'?needs():people(t,list);
    if(!dialog.open)dialog.showModal();
    body.scrollTop=0;
    dialog.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    const profile=(kind,id)=>kind==='player'?showPlayerProfile(id):showRecruitProfile(id);
    if(view==='people'){
      const unresolved=list.some(x=>x.pin.kind==='player'&&!x.p);
      if(unresolved&&typeof archiveIsDeferred==='function'&&archiveIsDeferred()){
        const status=document.createElement('p');
        status.className='nb-note';status.role='status';status.textContent='Finding former players…';
        body.prepend(status);
        ensureArchiveLoaded().then(()=>{
          if(request===opening&&dialog.open&&t===selected()&&!archiveIsDeferred())show(view);
        }).catch(()=>{status.textContent='The career archive could not load. Reopen the notebook to retry.'});
      }
      const input=body.querySelector('#nbFind'),results=body.querySelector('#nbMatches');
      const search=()=>{
        const term=input.value.trim().toLowerCase();
        const matches=[];
        for(const [kind,pool] of [['player',t.roster],['recruit',universe.recruits]]){
          for(const p of pool){
            if(!term&&(list.length||!(kind==='recruit'&&p.targeted&&!p.committed)))continue;
            if(term&&!`${p.pos} ${p.name}`.toLowerCase().includes(term))continue;
            matches.push({kind,p});
            if(matches.length===(term?10:4))break;
          }
          if(matches.length===(term?10:4))break;
        }
        body.querySelector('#nbList').hidden=!!term;
        results.innerHTML=matches.map(({p,kind},i)=>`<article class="nb-row"><button class="nb-person" data-nb-open="${i}"><b>${h(p.pos)}</b><span><strong>${h(p.name)}</strong><small>${kind==='player'?'Roster · '+h(p.year):'Recruit · '+h(p.stars)+'★'}</small></span></button>
          <button class="nb-follow" data-nb-add="${i}" aria-pressed="${notebookFollowing(t,kind,p)}">${notebookFollowing(t,kind,p)?'Pinned':'+ Pin'}</button></article>`).join('')||(term?'<p class="nb-note">No matches. Try a last name or position.</p>':'');
        results.onclick=e=>{
          const btn=e.target.closest('button');if(!btn)return;
          const {kind,p}=matches[btn.dataset.nbAdd??btn.dataset.nbOpen];
          if(btn.hasAttribute('data-nb-open'))profile(kind,p.id);
          else {notebookToggle(t,kind,p);$('#nbFind')?.focus()}
        };
      };
      input.oninput=search;search();
    }
    dialog.onclick=e=>{
      const btn=e.target.closest('button');if(!btn)return;
      const d=btn.dataset;
      if(d.nbView)show(d.nbView);
      if(d.nbGo){
        openTab(d.nbGo);
        if(d.nbJump)notebookJump(d.nbJump);
      }
      if(d.nbGame!=null)showGameCenter(brandSnapshotTeam(t).schedule[d.nbGame].gameId);
      if(d.nbDrop!=null){
        const {pin}=list[d.nbDrop];notebookToggle(t,pin.kind,pin);
        const remaining=dialog.querySelectorAll('[data-nb-drop]');
        (remaining[Math.min(d.nbDrop,remaining.length-1)]||$('#nbFind'))?.focus({preventScroll:true});
      }
      if(d.nbProfile!=null){
        const {pin}=list[d.nbProfile];profile(pin.kind,pin.id);
      }
      if(d.nbPos){
        openTab('recruiting');
        globalThis.DynastyRecruitingClasses?.show('current');
        $('#recruiting [data-rwm="workspace"]')?.click();
        $('#recruiting [data-rwf="all"]')?.click();
        globalThis.DynastyLabRecruitingFilters?.setState({pos:d.nbPos,stage:'ALL',verdict:'ALL',state:'ALL',query:'',targetedOnly:false});
      }
    };
  }
  document.addEventListener('dynasty-follow',()=>{
    if(!dialog.open)return;
    const input=$('#nbFind'),term=input?.value,scroll=dialog.querySelector('.nb-body').scrollTop;
    show('people');
    if(term){$('#nbFind').value=term;$('#nbFind').oninput()}
    dialog.querySelector('.nb-body').scrollTop=scroll;
  });
  globalThis.DynastyNotebook={open:()=>show('season'),pinned:()=>show('people'),following:id=>notebookPins(selected()).some(p=>p.kind==='player'&&p.id===id)};
})();
