// One-time new-dynasty setup. This extension is injected before app bootstrap so it
// can use the simulation and persistence services without creating a second state model.
const NEW_DYNASTY_SETUP_DRAFT_KEY='callSheetNewDynastySetupV1';
const NEW_DYNASTY_SETUP_VERSION=1;
const NEW_DYNASTY_SETUP_STEPS=['Take the Job','Your Coach','Choose a Program','Program Identity','Configure the World','What You Inherited','Accept the Contract'];
const MIDSEASON_TAKEOVER={program:'Vermont State',seed:70824,completedWeeks:7,targetWins:3};
const NEW_DYNASTY_SCENARIOS=[
 {id:'standard',title:'Standard Season',copy:'Take over a healthy roster in the 2027 preseason.'},
 {id:'midseason-takeover',title:'Midseason Takeover',copy:'Take the Vermont State interim job in Week 8. Win three of the final five games to earn the permanent job.',program:MIDSEASON_TAKEOVER.program},
 {id:'next-man-up',title:'Next Man Up',copy:'Your starting quarterback is rehabbing a shoulder sprain. Prepare a backup for the opening weeks.'},
 {id:'conference-crown',title:'Conference Crown',copy:'The board expects a conference championship. The result will factor into your season review.'},
 ...CAREER_CHALLENGES
];
let newDynastySetupDraft=null;
let newDynastySetupCandidate=null;
let newDynastySetupPreviousUniverse=null;
let newDynastySetupPreviousTeam=null;
let newDynastySetupGenerating=false;
let newDynastySetupSubmitting=false;
let newDynastySetupSaveCount=0;
let reviewedSetupSlot=null;
let newDynastySetupProgramView={query:'',conference:'ALL',sort:'challenge'};

function newDynastySetupSeed(){
 const values=new Uint32Array(1);crypto.getRandomValues(values);return values[0]||0x6d2b79f5;
}
function defaultNewDynastySetupDraft(){
 return {version:NEW_DYNASTY_SETUP_VERSION,active:true,step:0,coachName:'',programId:1,program:'Chicago Metropolitan',offScheme:'Multiple',defScheme:'Split-Safety Control',trainingFocus:'Balanced',mode:'dynasty',scenario:'standard',seed:newDynastySetupSeed(),leagueEnabled:false,leagueTemplate:null,ironman:false,quickStart:false,startedAt:new Date().toISOString()};
}
function newDynastyScenario(id){return NEW_DYNASTY_SCENARIOS.find(s=>s.id===id)||NEW_DYNASTY_SCENARIOS[0]}
function sanitizeNewDynastySetupDraft(value){
 const base=defaultNewDynastySetupDraft(),d=value&&typeof value==='object'?value:{};
 const leagueEnabled=d.leagueEnabled===true&&!!d.leagueTemplate&&typeof d.leagueTemplate==='object';
 const catalog=leagueEnabled&&Array.isArray(d.leagueTemplate?.schools)?d.leagueTemplate.schools:schools;
 const programSchool=catalog.find(s=>s.id===d.programId)||catalog.find(s=>s.name===d.program)||catalog[0]||schools[0];
 return {...base,active:d.active===true,step:clamp(Number.isInteger(d.step)?d.step:0,0,6),coachName:typeof d.coachName==='string'?d.coachName.slice(0,40):'',programId:programSchool?.id||1,program:programSchool?.name||base.program,offScheme:OFF_SCHEMES[d.offScheme]?d.offScheme:base.offScheme,defScheme:DEF_SCHEMES[d.defScheme]?d.defScheme:base.defScheme,trainingFocus:TEAM_TRAINING[d.trainingFocus]?d.trainingFocus:base.trainingFocus,mode:d.mode==='commissioner'?'commissioner':'dynasty',scenario:newDynastyScenario(d.scenario).id,seed:Number.isInteger(d.seed)&&d.seed>=0&&d.seed<=0xffffffff?d.seed:base.seed,leagueEnabled,leagueTemplate:leagueEnabled?d.leagueTemplate:null,ironman:d.mode!=='commissioner'&&d.ironman===true,quickStart:d.quickStart===true,startedAt:typeof d.startedAt==='string'?d.startedAt:base.startedAt};
}
function readNewDynastySetupDraft(){
 try{const raw=localStorage.getItem(NEW_DYNASTY_SETUP_DRAFT_KEY);return raw?sanitizeNewDynastySetupDraft(JSON.parse(raw)):null}catch{return null}
}
function writeNewDynastySetupDraft(){
 if(!newDynastySetupDraft)return;try{localStorage.setItem(NEW_DYNASTY_SETUP_DRAFT_KEY,JSON.stringify(newDynastySetupDraft))}catch{}
}
function clearNewDynastySetupDraft(){try{localStorage.removeItem(NEW_DYNASTY_SETUP_DRAFT_KEY)}catch{}newDynastySetupDraft=null}
function validNewDynastyCoachName(name){return /^[A-Za-z0-9 .,'-]{2,40}$/.test(String(name||'').trim())}
function newDynastySetupCatalog(){return newDynastySetupDraft?.leagueEnabled&&Array.isArray(newDynastySetupDraft.leagueTemplate?.schools)?newDynastySetupDraft.leagueTemplate.schools:schools}
function newDynastySetupSchool(){const d=newDynastySetupDraft,catalog=newDynastySetupCatalog(),preset=newDynastyScenario(d?.scenario).program;return (preset&&catalog.find(s=>s.name===preset))||catalog.find(s=>s.id===d?.programId)||catalog.find(s=>s.name===d?.program)||catalog[0]||schools[0]}
function newDynastyChallenge(s){return clamp(Math.round(100-((s.prestige+s.resources+s.facilities+s.development)/4)+(100-s.admin_patience)*.22),1,100)}
function newDynastyChallengeLabel(s){const n=newDynastyChallenge(s);return n>=70?'Program builder':n>=48?'Competitive climb':n>=28?'Win-now pressure':'Championship mandate'}
function newDynastyTrajectory(s){const gap=(s.program_ceiling||s.prestige)-s.prestige;return gap>=18?'Significant room to build':gap>=8?'Upside remains':s.prestige>=88?'National-title standard':'Stable foundation'}
function newDynastySetupBrand(){
 const root=$('#dynastySetup'),s=newDynastySetupSchool();if(!root||!s)return;
 if(s.primary&&s.secondary){root.style.setProperty('--program-primary',s.primary);root.style.setProperty('--program-secondary',s.secondary);if(s.accent)root.style.setProperty('--program-accent',s.accent)}
 else if(globalThis.DynastyProgramBranding?.applyVars)DynastyProgramBranding.applyVars(root,s.id);
 else{const c=schoolColors(s);root.style.setProperty('--program-primary',c.primary);root.style.setProperty('--program-secondary',c.secondary)}
 root.dataset.programId=String(s.id);
}
function newDynastySetupProgress(){
 return NEW_DYNASTY_SETUP_STEPS.map((label,i)=>`<div class="setup-progress-step${i===newDynastySetupDraft.step?' active':i<newDynastySetupDraft.step?' complete':''}" ${i===newDynastySetupDraft.step?'aria-current="step"':''}><span>${i+1}</span><small>${esc(label)}</small></div>`).join('');
}
function newDynastySetupMetric(label,value,note=''){return `<div class="setup-metric"><span>${esc(label)}</span><strong>${esc(value)}</strong>${note?`<small>${esc(note)}</small>`:''}</div>`}
function newDynastySetupChoice(field,value,title,copy,selected){return `<label class="setup-choice${selected?' selected':''}"><input type="radio" name="${field}" value="${esc(value)}" data-setup-field="${field}" ${selected?'checked':''}><span><strong>${esc(title)}</strong><small>${esc(copy)}</small></span></label>`}
function newDynastySetupHeader(kicker,title,copy){return `<div class="setup-screen-head"><span>${esc(kicker)}</span><h1 id="setupHeading">${esc(title)}</h1><p>${esc(copy)}</p></div>`}
function newDynastySetupProgramRows(){
 const q=newDynastySetupProgramView.query.trim().toLowerCase(),conference=newDynastySetupProgramView.conference;
 let rows=newDynastySetupCatalog().filter(s=>(conference==='ALL'||s.conference===conference)&&(!q||`${s.name} ${s.city} ${s.state} ${s.conference}`.toLowerCase().includes(q)));
 if(newDynastySetupProgramView.sort==='prestige')rows.sort((a,b)=>b.prestige-a.prestige||a.name.localeCompare(b.name));
 else if(newDynastySetupProgramView.sort==='resources')rows.sort((a,b)=>(b.resources+b.nil)-(a.resources+a.nil)||a.name.localeCompare(b.name));
 else if(newDynastySetupProgramView.sort==='name')rows.sort((a,b)=>a.name.localeCompare(b.name));
 else rows.sort((a,b)=>newDynastyChallenge(b)-newDynastyChallenge(a)||a.name.localeCompare(b.name));
 return rows;
}
function newDynastySetupProgramListHTML(rows,selected){
 return rows.map(s=>`<button type="button" role="option" aria-selected="${s.name===selected.name}" class="setup-program-row${s.name===selected.name?' selected':''}" data-setup-program="${esc(s.name)}"><span>${teamLogoHTML(s.id,34,'team-logo--inline')}<b>${esc(s.name)}</b><small>${globalThis.DynastyMascots?.nickname(s)?`${esc(globalThis.DynastyMascots.nickname(s))} · `:''}${esc(s.conference)} · ${esc(s.city)}, ${esc(s.state)}</small></span><span><b>${esc(newDynastyChallengeLabel(s))}</b><small>Prestige ${s.prestige} · Ceiling ${s.program_ceiling}</small></span></button>`).join('')||'<p class="setup-empty">No programs match those filters.</p>';
}
function filterNewDynastySetupPrograms(){
 const rows=newDynastySetupProgramRows(),selected=newDynastySetupSchool(),count=$('#setupContent .setup-program-count'),list=$('#setupContent .setup-program-list');
 if(count)count.textContent=`${rows.length} program${rows.length===1?'':'s'}`;if(list)list.innerHTML=newDynastySetupProgramListHTML(rows,selected);
}
function newDynastySetupWelcome(){
 const saves=titleSaveSlots.filter(s=>!s.empty).length;
 return `${newDynastySetupHeader('2027 PRESEASON','Take the Job','Both paths let you review the roster, staff and contract before signing.')}
 <div class="setup-welcome-grid">
  <section class="setup-feature"><span>FULL SETUP</span><h2>Choose your school</h2><p>Name your coach, pick a program and set your schemes. Start with a healthy roster or take on a challenge.</p><button type="button" data-setup-full>Full Setup</button></section>
  <section class="setup-feature"><span>QUICK START</span><h2>Chicago Metropolitan</h2><p>Take over as Alex Morgan with a balanced training plan. Your staff can handle recruiting.</p><button type="button" data-setup-quick>Quick Start</button></section>
  <section class="setup-feature"><span>LEAGUE WORKSHOP</span><h2>Import custom league</h2><p>Load a community or shared 120-school template (.json) before choosing your school and schemes.</p><button type="button" data-setup-import-league>Import Template (.json)</button><input hidden type="file" accept="application/json,.json" id="setupWelcomeLeagueFile"></section>
 </div>
 <div class="setup-ledger">${newDynastySetupMetric('Starting season','2027 Preseason','Review your team before opening Week 1')}${newDynastySetupMetric('League','120 programs','Choose a contender or build a program from the ground up')}${newDynastySetupMetric('Existing saves',String(saves),'Continue and Load remain on the title screen')}</div>`;
}
function newDynastySetupCoach(){
 const valid=validNewDynastyCoachName(newDynastySetupDraft.coachName);
 return `${newDynastySetupHeader('STEP 2 · YOUR COACH','Put your name on the office','Coach name is identity, not a hidden ratings bonus. Your results will build the résumé.')}
 <div class="setup-form-narrow"><label class="setup-field" for="setupCoachName"><span>Coach name <b>Required</b></span><input id="setupCoachName" type="text" maxlength="40" autocomplete="name" value="${esc(newDynastySetupDraft.coachName)}" aria-describedby="setupCoachHelp setupCoachError"><small id="setupCoachHelp">2–40 characters. Letters, numbers, spaces, apostrophes, periods, commas, and hyphens are allowed.</small></label><p id="setupCoachError" class="setup-validation${valid||!newDynastySetupDraft.coachName?' hidden':''}">Enter a valid coach name to continue.</p>
 <div class="setup-note"><span>CAREER CONTRACT</span><strong>One coach. One active post.</strong><p>Dynasty Mode moves you through earned job opportunities. Commissioner Mode adds sandbox controls without changing your coach identity.</p></div></div>`;
}
function setupProgramEmblemHTML(school){
 const id=Number(school?.id),valid=Number.isInteger(id)&&id>=1&&id<=120;
 if(!valid)return teamLogoHTML(school?.id,32,'setup-program-logo');
 const idx=id-1,col=idx%12,row=Math.floor(idx/12);
 const helmet=`<span class="bi-helmet" style="--col:${col};--row:${row}" aria-hidden="true"><span class="bi-helmet-shell"></span><span class="bi-helmet-logo"></span></span>`;
 return `<span class="setup-program-medallion">${helmet}${teamLogoHTML(id,32,'setup-program-logo')}</span>`;
}
function newDynastySetupProgram(){
 const selected=newDynastySetupSchool(),catalog=newDynastySetupCatalog(),conferences=[...new Set(catalog.map(s=>s.conference))].sort(),rows=newDynastySetupProgramRows(),preset=newDynastyScenario(newDynastySetupDraft.scenario).program;
 return `${newDynastySetupHeader('STEP 3 · JOB BOARD','Choose the program',preset?'Midseason Takeover takes place at Vermont State. Pick another school to switch to Standard Season.':'Search all 120 programs and judge the institution before the generated roster enters the room.')}
 <div class="setup-program-layout"><section class="setup-program-browser"><div class="setup-program-tools"><input id="setupProgramSearch" type="search" placeholder="Search school, city, state…" value="${esc(newDynastySetupProgramView.query)}" aria-label="Search programs"><select id="setupProgramConference" aria-label="Filter conference"><option value="ALL">All conferences</option>${conferences.map(c=>`<option ${c===newDynastySetupProgramView.conference?'selected':''}>${esc(c)}</option>`).join('')}</select><select id="setupProgramSort" aria-label="Sort programs"><option value="challenge" ${newDynastySetupProgramView.sort==='challenge'?'selected':''}>Challenge</option><option value="prestige" ${newDynastySetupProgramView.sort==='prestige'?'selected':''}>Prestige</option><option value="resources" ${newDynastySetupProgramView.sort==='resources'?'selected':''}>Resources</option><option value="name" ${newDynastySetupProgramView.sort==='name'?'selected':''}>Name</option></select></div>
 <div class="setup-program-count">${rows.length} program${rows.length===1?'':'s'}</div><div class="setup-program-list" role="listbox" aria-label="Available programs">${newDynastySetupProgramListHTML(rows,selected)}</div></section>
 <aside class="setup-program-dossier"><div class="setup-venue" aria-hidden="true">${globalThis.DynastyVenue?.render({...globalThis.DynastyVenue.snapshot(selected),prefix:'setupVenue'})||''}</div>${setupProgramEmblemHTML(selected)}<span>SELECTED PROGRAM</span><h2>${esc(selected.name)}</h2><p>${esc(selected.city)}, ${esc(selected.state)} · ${esc(selected.conference)}</p><div class="setup-dossier-grid">${newDynastySetupMetric('Prestige',grade(selected.prestige),`${selected.prestige}/100`)}${newDynastySetupMetric('Resources',grade(selected.resources),`${selected.resources}/100`)}${newDynastySetupMetric('NIL position',grade(selected.nil),`${selected.nil}/100`)}${newDynastySetupMetric('Development',grade(selected.development),`${selected.development}/100`)}${newDynastySetupMetric('Facilities',grade(selected.facilities),`${selected.facilities}/100`)}${newDynastySetupMetric('Expectation',`${seasonExpectation(selected)} wins`,newDynastyChallengeLabel(selected))}</div><div class="setup-trajectory"><span>PROGRAM TRAJECTORY</span><strong>${esc(newDynastyTrajectory(selected))}</strong><small>Program ceiling ${selected.program_ceiling} · administration patience ${selected.admin_patience}</small></div></aside></div>`;
}
function newDynastySetupIdentity(){
 const off=Object.entries(OFF_SCHEMES).map(([name,x])=>newDynastySetupChoice('offScheme',name,name,`${Math.round(x.pass*100)}% pass · pace ${x.pace} · ${x.traits.join(', ')}`,newDynastySetupDraft.offScheme===name)).join('');
 const def=Object.entries(DEF_SCHEMES).map(([name,x])=>newDynastySetupChoice('defScheme',name,name,`Pressure ${x.pressure} · coverage ${x.coverage} · run control ${x.run}`,newDynastySetupDraft.defScheme===name)).join('');
 const training=Object.entries(TEAM_TRAINING).map(([name,x])=>newDynastySetupChoice('trainingFocus',name,name,x.desc,newDynastySetupDraft.trainingFocus===name)).join('');
 return `${newDynastySetupHeader('STEP 4 · FOOTBALL IDENTITY','Set the program identity','These choices affect scheme fit, installation, staff alignment, and offseason development.')}
 <div class="setup-identity"><section><div class="setup-section-title"><span>OFFENSE</span><h2>How you move the ball</h2></div><div class="setup-choice-grid">${off}</div></section><section><div class="setup-section-title"><span>DEFENSE</span><h2>How you get off the field</h2></div><div class="setup-choice-grid">${def}</div></section><section><div class="setup-section-title"><span>PROGRAM DEVELOPMENT</span><h2>Where the offseason work goes</h2></div><div class="setup-choice-grid setup-choice-grid--training">${training}</div></section></div>`;
}
function newDynastySetupIronman(){
 const d=newDynastySetupDraft,occupied=ironmanMeta&&!ironmanMeta.empty;
 return `<section class="setup-ironman${d.ironman?' selected':''}" aria-label="Ironman">
  <label><input id="setupIronman" type="checkbox" ${d.ironman?'checked':''} aria-describedby="setupIronmanRules"><span><strong>Ironman</strong><small>One continuing career</small></span></label>
  <p id="setupIronmanRules">Dynasty Mode only. Decisions and plays autosave in a separate slot. After an interruption, resume the last completed checkpoint. No importing, exporting or rewinding. This device holds the save and its owner can modify it.</p>
  ${occupied?`<p class="ironman-current">On this device · ${esc(titleSummary(ironmanMeta)||'Ironman checkpoint')}. Starting over requires confirmation.</p>`:''}
 </section>`;
}
function newIronmanStamp(){
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 return {version:1,id:Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''),step:0};
}
function setupSaveDestination(){
 if(newDynastySetupDraft.ironman)return ironmanMeta||{slot:IRONMAN_SLOT,label:'Ironman',empty:true};
 return titleSaveSlots.find(s=>s.empty)||activeSlotMeta()||{slot:activeSaveSlot,label:'Dynasty 1',empty:true};
}
function newDynastySetupWorld(){
 const d=newDynastySetupDraft;
 const radio=s=>newDynastySetupChoice('scenario',s.id,s.title,s.copy,d.scenario===s.id);
 const scenarios=NEW_DYNASTY_SCENARIOS.filter(s=>!CAREER_CHALLENGES.includes(s)&&(!d.leagueEnabled||!s.program)).map(radio).join('');
 const challenges=CAREER_CHALLENGES.map(radio).join('');
 const midseason=newDynastySetupDraft.scenario==='midseason-takeover',league=newDynastySetupDraft.leagueEnabled&&newDynastySetupDraft.leagueTemplate;
 return `${newDynastySetupHeader('STEP 5 · WORLD CONTROL','Configure the world','Set your starting scenario and decide how much control you have over the league.')}
 <div class="setup-mode-grid">${newDynastySetupChoice('mode','dynasty','Dynasty Mode','Control one program. Change jobs only through earned career opportunities.',newDynastySetupDraft.mode==='dynasty')}${newDynastySetupChoice('mode','commissioner','Commissioner Mode','Switch programs and edit institutional details across the fictional universe.',newDynastySetupDraft.mode==='commissioner')}</div>
 ${newDynastySetupIronman()}
 <section class="setup-scenarios" aria-labelledby="setupScenarioHeading"><div class="setup-section-title"><h2 id="setupScenarioHeading">Starting scenario</h2></div><div class="setup-choice-grid" role="radiogroup" aria-labelledby="setupScenarioHeading">${scenarios}</div></section>
 <section class="setup-scenarios setup-long-careers" aria-labelledby="setupChallengeHeading"><div class="setup-section-title"><h2 id="setupChallengeHeading">Career challenges</h2><p>Choose a challenge to play in Dynasty Mode. Your progress appears on This Week.</p></div><div class="setup-choice-grid" role="radiogroup" aria-labelledby="setupChallengeHeading">${challenges}</div></section>
 <div class="setup-world-facts"><div><span>UNIVERSE</span><strong>${league?'Custom '+esc(league.settings.conferenceCount)+'-conference league':'120 fictional programs'}</strong><small>${league?esc(league.name):'Ten conferences with a national postseason.'}</small></div><div><span>CALENDAR</span><strong>12-game regular season</strong><small>${midseason?'Your dynasty opens in Week 8.':league?`${esc(league.settings.conferenceGames)} conference games from seed ${esc(league.seed)}`:'Your dynasty opens in the 2027 preseason.'}</small></div><div><span>SIMULATION</span><strong>One shared football model</strong><small>Mode changes control access, not opponent difficulty.</small></div><div><span>SAVE MODEL</span><strong>Three local slots + JSON export</strong><small>The opening contract creates one durable save without replacing other slots.</small></div></div>
 ${league&&globalThis.DynastyLeagueCreator?DynastyLeagueCreator.renderEditor(league):globalThis.DynastyLeagueCreator?.renderDisabled()||'<div class="setup-deferred"><strong>League creator unavailable</strong><span>The custom league module could not be loaded. Standard setup remains available.</span></div>'}
 <div class="setup-deferred"><strong>Not exposed yet</strong><span>All leagues use the same 16-team playoff, transfer rules and difficulty.</span></div>`;
}
function applyNewDynastyScenario(t,id){
 if(CAREER_CHALLENGES.some(c=>c.id===id)){startCareerChallenge(t,id);return}
 if(id==='next-man-up'){
  const qb=roleStarter(t,'QB1');if(!qb)throw new Error('A starting quarterback is needed for Next Man Up.');
  qb.injury='Shoulder sprain';qb.injuryWeeks=3;qb.health=Math.min(qb.health??100,70);
  (qb.injuryHistory??=[]).push({year:universe.year,week:universe.week,type:qb.injury,weeks:qb.injuryWeeks});
  universe.setup.scenarioPlayerId=qb.id;
 }
 if(id==='conference-crown'){
  const goals=ensureSeasonGoals(t),existing=goals.find(g=>g.type==='conferenceTitle');
  if(existing){existing.weight='Important';existing.tier='Secondary'}
  else goals.push({id:'scenario-conference-title',type:'conferenceTitle',label:'Win the conference championship',weight:'Important',tier:'Secondary',target:null,year:universe.year});
 }
}
function prepareMidseasonTakeover(t){
 const {completedWeeks,targetWins}=MIDSEASON_TAKEOVER,saveStatus=$('#saveStatus'),previousStatus=saveStatus?.textContent;
 try{
  if(!beginSeason())throw new Error('The inherited season could not start.');
  for(let week=0;week<completedWeeks;week++){
   if(!delegateWeeklyDecisions(t))throw new Error(`The inherited staff could not prepare Week ${week+1}.`);
   simWeek(true);
   if(universe.week!==week+1)throw new Error(`The inherited season could not complete Week ${week+1}.`);
  }
 }finally{if(saveStatus)saveStatus.textContent=previousStatus}
 const former=t.staff.HC,inherited={w:t.w,l:t.l},reason='Midseason coaching change';
 recordCoachSeason(t,'HC');
 applyCoachRelationshipChange(former,t,null,reason);
 archiveCoach(former,t,reason,'DEPARTED',universe.year);
 addCoachEvent('COACH_DEPARTED',former,t,null,{role:former.role,reason},`${former.name} left ${t.name} after seven games.`);
 const coach=startGeneratedCoach(t,'HC',universe.year,reason);
 coach.interim=true;coach.contractYears=1;
 universe.setup.takeover={year:universe.year,completedWeeks,targetWins,inherited,coachId:coach.id,formerCoachId:former.id,appointment:'interim'};
 const target=`Win ${targetWins} of the final ${12-completedWeeks} regular-season games`;
 const goal=ensureSeasonGoals(t).find(g=>g.id==='wins');
 Object.assign(goal,{type:'takeoverWins',label:target,target:targetWins});
 t.adminConfidence=55;
 t.mandate={year:universe.year,wins:inherited.w+targetWins,text:`${target}.`};
}
function newDynastySetupLeagueValidation(){
 if(!newDynastySetupDraft?.leagueEnabled)return {ok:true,errors:[],template:null};
 if(!globalThis.DynastyLeagueCreator)return {ok:false,errors:['The League Workshop module is unavailable. Choose Use Standard League or reload the application.'],template:null};
 return DynastyLeagueCreator.validate(newDynastySetupDraft.leagueTemplate);
}
function syncNewDynastySetupProgramFromLeague(template){
 if(!template?.schools?.length)return;
 const school=template.schools.find(s=>s.id===newDynastySetupDraft.programId)||template.schools.find(s=>s.name===newDynastySetupDraft.program);
 if(!school)return;
 newDynastySetupDraft.programId=school.id;
 newDynastySetupDraft.program=school.name;
}
function filterLeagueSchools(){
 const find=$('#leagueFind');if(!find)return;
 const query=find.value.trim().toLowerCase();let count=0;
 for(const group of $$('#setupContent [data-conference-group]')){
  let matches=0;
  for(const row of group.querySelectorAll('[data-league-school-row]')){
   const name=row.querySelector('[data-league-field="name"]').value;
   const visible=!query||`${name} ${group.dataset.conferenceGroup}`.toLowerCase().includes(query);
   row.hidden=!visible;if(visible)matches++;
  }
  group.hidden=!matches;
  if(query)group.open=!!matches;
  count+=matches;
 }
 $('#leagueMatches').textContent=count?`${count} school${count===1?'':'s'}`:'No matches. Try another name.';
}
function captureWorkshopView(){
 const node=$('[data-league-editor]');
 if(!node)return null;
 const template=$('#leagueTemplateJSON');
 return {query:$('#leagueFind').value,seed:$('#leagueSeed').value,
  pasted:template.value===template.defaultValue?null:template.value,io:template.closest('details').open,
  groups:Array.from(node.querySelectorAll('details[data-conference-group][open]'),g=>({
   name:g.dataset.conferenceGroup,scroll:g.querySelector('.league-school-list').scrollTop,
   first:g.querySelector('[data-league-school-row]')?.dataset.leagueSchoolRow
  }))};
}
function restoreWorkshopView(view){
 if(!view||!$('[data-league-editor]'))return;
 for(const old of view.groups){
  const group=Array.from($$('[data-conference-group]')).find(g=>g.dataset.conferenceGroup===old.name)||
    (old.first&&$(`[data-league-school-row="${old.first}"]`)?.closest('details'));
  if(group){group.open=true;group.querySelector('.league-school-list').scrollTop=old.scroll}
 }
 const template=$('#leagueTemplateJSON');template.closest('details').open=view.io;
 if(view.pasted!=null)template.value=view.pasted;
 $('#leagueSeed').value=view.seed;$('#leagueFind').value=view.query;
 filterLeagueSchools();updateNewDynastySetupControls();
}
async function importNewLeagueFile(file,{allowFromAnywhere=false,advance=false}={}){
 const draft=newDynastySetupDraft,previous=draft?.leagueTemplate;
 if(!file||(!allowFromAnywhere&&!draft?.leagueEnabled))return;
 try{
  if(file.size>DynastyLeagueCreator.MAX_TEXT_LENGTH)throw new Error('Choose a league template under 512 KB.');
  const incoming=DynastyLeagueCreator.importTemplate(await file.text());
  if(draft!==newDynastySetupDraft||!draft.active||(!allowFromAnywhere&&draft.step!==4)||draft.leagueTemplate!==previous)return;
  if(advance&&draft.step===0){
   draft.step=1;
  }
  setNewDynastySetupLeagueTemplate(incoming,`Imported ${incoming.name}.`,{replace:true});
 }catch(error){if(draft===newDynastySetupDraft)$('#setupStatus').textContent=error.message||'Could not read that template. Your draft is unchanged.'}
}

function setNewDynastySetupLeagueTemplate(template,message='',{replace=false}={}){
 const view=replace?null:captureWorkshopView();
 if(newDynastyScenario(newDynastySetupDraft.scenario).program)newDynastySetupDraft.scenario='standard';
 newDynastySetupDraft.leagueEnabled=true;newDynastySetupDraft.leagueTemplate=template;newDynastySetupDraft.quickStart=false;
 syncNewDynastySetupProgramFromLeague(template);invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();renderNewDynastySetup({workshop:view});
 if(!view)$('#leagueSeed')?.scrollIntoView({block:'center'});
 if(message)$('#setupStatus').textContent=message;
}
function enableNewDynastySetupLeague(){
 if(!globalThis.DynastyLeagueCreator){$('#setupStatus').textContent='The League Workshop module is unavailable. Standard league setup still works.';return}
 try{
  const seed=DynastyLeagueCreator.createSeed(),template=DynastyLeagueCreator.generateFromSeed(seed,{baseSchools:schools});
  setNewDynastySetupLeagueTemplate(template,'Random league generated. Edit any school, then regenerate the briefing.');
 }catch(error){$('#setupStatus').textContent=error.message||'The custom league could not be generated.'}
}
function skipNewDynastySetupLeague(){
 if(!newDynastySetupDraft?.leagueEnabled)return;
 newDynastySetupDraft.leagueEnabled=false;newDynastySetupDraft.leagueTemplate=null;newDynastySetupDraft.quickStart=false;
 syncNewDynastySetupProgramFromLeague({schools});
 invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();renderNewDynastySetup();
 $('#setupStatus').textContent='Using the standard 120-school league. Your regular setup choices are unchanged.';
}
function regenerateNewDynastySetupLeague(){
 try{
  const seed=DynastyLeagueCreator.normalizeSeed($('#leagueSeed')?.value||newDynastySetupDraft.leagueTemplate?.seed);
  const current=newDynastySetupDraft.leagueTemplate||{},template=DynastyLeagueCreator.generateFromSeed(seed,{conferenceCount:current.settings?.conferenceCount,conferenceGames:current.settings?.conferenceGames,baseSchools:schools});
  setNewDynastySetupLeagueTemplate(template,`League regenerated from ${template.seed}. Share the seed to replay this world.`,{replace:true});
 }catch(error){$('#setupStatus').textContent=error.message||'That seed could not generate a league.'}
}
function updateNewDynastySetupLeagueSetting(field,value){
 try{
  const result=DynastyLeagueCreator.updateSettings(newDynastySetupDraft.leagueTemplate,field,value);
  const ignoredValidation=result.regenerated?'League membership was regenerated for the new conference count.':'';
  setNewDynastySetupLeagueTemplate(result.template,ignoredValidation);
 }catch(error){renderNewDynastySetup();$('#setupStatus').textContent=error.message||'That league setting is invalid.'}
}
function updateNewDynastySetupLeagueSchool(id,field,value){
 try{
  const result=DynastyLeagueCreator.updateSchool(newDynastySetupDraft.leagueTemplate,Number(id),field,value),errors=result.validation.errors;
  newDynastySetupDraft.leagueTemplate=result.template;syncNewDynastySetupProgramFromLeague(result.template);newDynastySetupDraft.quickStart=false;
  invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();renderNewDynastySetup();
  $('#setupStatus').textContent=errors.length?`League edit saved, but generation is blocked: ${errors[0]}`:'League school updated.';
 }catch(error){renderNewDynastySetup();$('#setupStatus').textContent=error.message||'That school edit could not be applied.'}
}
function renameNewDynastySetupLeagueConference(oldName,newName){
 try{
  const result=DynastyLeagueCreator.renameConference(newDynastySetupDraft.leagueTemplate,oldName,newName);
  setNewDynastySetupLeagueTemplate(result.template,'Conference renamed.');
 }catch(error){renderNewDynastySetup();$('#setupStatus').textContent=error.message||'That conference name is invalid.'}
}
function exportNewDynastySetupLeague(){
 try{
  const text=DynastyLeagueCreator.download(newDynastySetupDraft.leagueTemplate),input=$('#leagueTemplateJSON');if(input)input.value=text;
  $('#setupStatus').textContent='League template exported as validated JSON.';
 }catch(error){$('#setupStatus').textContent=error.message||'The league template could not be exported.'}
}
function importNewDynastySetupLeague(){
 try{
  const template=DynastyLeagueCreator.importTemplate($('#leagueTemplateJSON')?.value);
  setNewDynastySetupLeagueTemplate(template,`League template imported: ${template.name}.`,{replace:true});
 }catch(error){$('#setupStatus').textContent=error.message||'The league template could not be imported. Nothing changed.'}
}
function buildNewDynastySetupCandidate(){
 if(newDynastySetupCandidate)return newDynastySetupCandidate;
 const d=newDynastySetupDraft;if(!d)throw new Error('Setup draft is unavailable.');
 const leagueCheck=newDynastySetupLeagueValidation();if(!leagueCheck.ok)throw new Error(`League template needs attention: ${leagueCheck.errors.slice(0,3).join(' ')}`);
 const league=leagueCheck.ok&&d.leagueEnabled?leagueCheck.template:null,leagueSchools=league?.schools||schools;
 const previous=universe,previousTeam=$('#userTeam').value,midseason=d.scenario==='midseason-takeover',program=newDynastySetupSchool().name,seed=midseason?MIDSEASON_TAKEOVER.seed:league?.seed||d.seed;
 if(previous)syncGameplayRng(previous);
 const normalUid=uid;
 // IDs feed scouting hashes. Generate stable keys for this scripted opening, then
 // return to the normal fresh identities for future recruits, staff, and saves.
 if(midseason){let nextId=0;uid=()=>`takeover-${seed}-${++nextId}`}
 try{
  // World generation must start before the live universe can reclaim its RNG.
  universe=null;clearUnitCache();
  createNewDynasty(midseason?'dynasty':d.mode,{seed,schools:leagueSchools,league});const candidate=universe;
  refreshTeamOptions(program);const t=T(program);if(!t)throw new Error('The selected program could not be generated.');
  universe.setup={version:NEW_DYNASTY_SETUP_VERSION,completed:false,source:'take-the-job',coachName:d.coachName.trim(),programId:t.id,programName:t.name,offScheme:d.offScheme,defScheme:d.defScheme,trainingFocus:d.trainingFocus,mode:d.mode,scenario:d.scenario,seed,quickStart:d.quickStart,startedAt:d.startedAt,completedAt:null,saveSlot:null,league:league?{name:league.name,seed:league.seed,settings:{...league.settings}}:null};
  universe.setupCompleted=false;
  if(midseason)prepareMidseasonTakeover(t);
  if(midseason&&typeof staffBuildBoard==='function')staffBuildBoard(t);
  universe.mode=d.mode;
  setTeamScheme(t,'off',d.offScheme,'New head coach identity');setTeamScheme(t,'def',d.defScheme,'New head coach identity');
  t.staff.OC.preferredScheme=d.offScheme;t.staff.DC.preferredScheme=d.defScheme;t.trainingFocus=d.trainingFocus;
  t.staff.HC.name=d.coachName.trim();t.staff.HC.userControlled=true;
  universe.coachProfile={name:d.coachName.trim(),coachId:t.staff.HC.id,programId:t.id,programName:t.name,startedYear:universe.year,...(midseason?{startedWeek:universe.week+1}:{})};
  universe.tenure={startYear:universe.year,school:t.name,seasons:[],ended:null,closed:false,...(midseason?{startWeek:universe.week+1}:{})};
  if(midseason)addCoachEvent('COACH_HIRED',t.staff.HC,null,t,{role:'HC',reason:'Midseason appointment'},`${t.name} hires ${t.staff.HC.name} as head coach ahead of Week ${universe.week+1}.`);
  applyNewDynastyScenario(t,d.scenario);
  // The preview is the first point with the chosen program, scenario and schemes all in force.
  if(!midseason){ranked();delete universe.saturdayDesk;deskForecast()}
  if(midseason)buildWeeklyHub();else buildPreseasonHub();
  syncGameplayRng();newDynastySetupCandidate=candidate;return candidate;
 }catch(e){universe=previous;clearUnitCache();ensureGameplayRng();if(universe){rebuildIndexes();refreshTeamOptions(previousTeam)}throw e}
 finally{uid=normalUid}
}
function invalidateNewDynastySetupCandidate(){
 if(!newDynastySetupCandidate)return;
 if(universe===newDynastySetupCandidate){universe=newDynastySetupPreviousUniverse;clearUnitCache();ensureGameplayRng();if(universe){rebuildIndexes();refreshTeamOptions(newDynastySetupPreviousTeam)}}
 newDynastySetupCandidate=null;newDynastySetupGenerating=false;
}
function newDynastySetupBriefing(){
 const midseason=newDynastySetupDraft.scenario==='midseason-takeover';
 if(!newDynastySetupCandidate)return `${newDynastySetupHeader('STEP 6 · PROGRAM BRIEFING','Generating your program',midseason?'Simulating the first seven weeks of the league calendar and preparing the Week 8 handover.':'Building the exact 2027 roster, staff, schedule, recruiting pool, and scholarship picture from your setup seed.')}<div class="setup-loading"><span></span><strong>Football operations is assembling the dossier…</strong></div>`;
 const t=selected(),p=profiles(t),sch=scholarshipSummary(t),units=[['Quarterback room',p.qb],['Skill talent',p.skill],['Offensive line',p.ol],['Front seven',p.front],['Coverage unit',p.coverage]].sort((a,b)=>b[1]-a[1]),pipelines=Object.entries(t.pipelines||{}).sort((a,b)=>b[1]-a[1]),strengths=units.slice(0,2),weaknesses=units.slice(-2).reverse();
 const transition=['off','def'].filter(side=>schemeTransition(t,side)).map(side=>`${side==='off'?'offense':'defense'} at ${schemeFamiliarity(t,side)}% familiarity`);
 const priorities=[`Build the weekly plan around ${strengths[0][0].toLowerCase()} (${grade(strengths[0][1])}).`,sch.room?`Use the ${sch.room} available scholarship spot${sch.room===1?'':'s'} without exceeding the ${sch.capacity}-player class capacity.`:'Protect roster flexibility; the projected class is already at capacity.',transition.length?`Manage installation: ${transition.join(' and ')}.`:`Preserve the roster's fit in ${t.offScheme} and ${t.defScheme}.`];
 const scenario=newDynastyScenario(universe.setup.scenario),qb=t.roster.find(p=>p.id===universe.setup.scenarioPlayerId),takeover=universe.setup.takeover;
 const nextGame=midseason?findUserGame():null,opponent=nextGame&&(nextGame.home===t.name?nextGame.away:nextGame.home);
 const scenarioBrief=takeover?`You inherit a ${takeover.inherited.w}–${takeover.inherited.l} record and five regular-season games. ${opponent?`First up: ${nextGame.home===t.name?'vs':'at'} ${opponent}. `:''}Three wins earn a permanent appointment. Fewer wins send you to the job board.`:qb?`${qb.name} is rehabbing a shoulder sprain. ${roleStarter(t,'QB1')?.name||'Your backup'} takes the opening reps while the starter recovers.`:scenario.copy;
 if(qb)priorities[0]='Set a depth chart and an opening game plan for the backup quarterback.';
 if(scenario.id==='death-penalty')priorities[1]='Spend eight scholarships on your thinnest positions. Walk-ons can cover gaps.';
 if(scenario.id==='underdog')priorities[1]='Look for three-star prospects with upside and a clear route to early snaps.';
 if(scenario.id==='fallen-giant')priorities[0]='Review your new starters before setting the game plan. Your top players left.';
 if(scenario.id==='conference-crown')priorities[0]='Review your conference slate and the title objective in Season Goals.';
 if(takeover)priorities[0]='Review the inherited results and set a plan for the Week 8 opponent.';
 return `${newDynastySetupHeader('STEP 6 · PROGRAM BRIEFING','What You Inherited','Meet your roster, staff, and the expectations for your first season.')}
 <div class="setup-briefing-hero"><div>${setupProgramEmblemHTML(t)}<span>2027 PROGRAM DOSSIER</span><h2>${esc(t.name)}</h2><p>${esc(t.conference)} · ${esc(t.city)}, ${esc(t.state)}</p></div><div>${newDynastySetupMetric('Overall profile',grade(p.overall),`${Math.round(p.overall)}/100`)}${newDynastySetupMetric('Board target',`${seasonExpectation(t)} wins`,adminConfidenceLabel(t.adminConfidence))}${newDynastySetupMetric('Scholarships',`${sch.room} open`,`${sch.returning} projected returners`)}</div></div>
 ${universe.careerChallenge?careerChallengeHTML():scenario.id==='standard'?'':`<div class="setup-note"><strong>${esc(scenario.title)}</strong><p>${esc(scenarioBrief)}</p></div>`}
 <div class="setup-briefing-grid"><section><div class="setup-section-title"><span>ROSTER READ</span><h2>Strengths and pressure points</h2></div><div class="setup-report-block"><strong>Foundation</strong>${strengths.map(x=>`<div><span>${esc(x[0])}</span><b>${grade(x[1])} · ${Math.round(x[1])}</b></div>`).join('')}</div><div class="setup-report-block warning"><strong>Needs attention</strong>${weaknesses.map(x=>`<div><span>${esc(x[0])}</span><b>${grade(x[1])} · ${Math.round(x[1])}</b></div>`).join('')}</div><div class="setup-report-block"><strong>Roster & scholarships</strong><p>${t.roster.length} players · ${sch.departing} projected departures · ${sch.capacity} recruiting capacity · ${sch.room} spots currently open.</p></div></section>
 <section><div class="setup-section-title"><span>FOOTBALL OPERATIONS</span><h2>Staff and recruiting position</h2></div><div class="setup-staff-list">${Object.values(t.staff).map(c=>`<div><span>${esc(c.role)}</span><strong>${esc(c.name)}</strong><small>Recruit ${grade(c.recruiting)} · Develop ${grade(c.development)} · Call ${grade(c.playCall)}</small></div>`).join('')}</div><div class="setup-report-block"><strong>Best pipelines</strong><p>${pipelines.slice(0,3).map(([name,value])=>`${esc(name)} ${value}`).join(' · ')}</p></div></section>
 <section class="setup-priorities"><div class="setup-section-title"><span>FIRST 30 DAYS</span><h2>Recommended priorities</h2></div><ol>${priorities.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></section></div>`;
}
function newDynastySetupReview(){
 const d=newDynastySetupDraft,s=newDynastySetupSchool(),slot=reviewedSetupSlot={...setupSaveDestination()},occupied=!slot.empty,scenario=newDynastyScenario(d.scenario),takeover=newDynastySetupCandidate?.setup?.takeover;
 return `${newDynastySetupHeader('STEP 7 · CONTRACT REVIEW','Accept the contract',takeover?'Accept the job to save your dynasty and take control in Week 8.':'Accept the job to save your dynasty and begin preseason.')}
 <div class="setup-contract"><div class="setup-contract-top">${setupProgramEmblemHTML(s)}<div><span>HEAD FOOTBALL COACH</span><h2>${esc(d.coachName)}</h2><p>${esc(s.name)} · ${esc(s.conference)}</p></div></div>
 <div class="setup-contract-grid">${newDynastySetupMetric('Offense',d.offScheme,'Your players will learn this scheme through practice')}${newDynastySetupMetric('Defense',d.defScheme,'Your players will learn this scheme through practice')}${newDynastySetupMetric('Development',d.trainingFocus,'Your team’s offseason training emphasis')}${newDynastySetupMetric('Control',d.mode==='commissioner'?'Commissioner':'Dynasty',d.mode==='commissioner'?'Program switching and institutional editing enabled':'Career movement only')}${newDynastySetupMetric('Opening checkpoint',takeover?'2027 Week 8':'2027 Preseason',takeover?`${takeover.inherited.w}–${takeover.inherited.l} inherited · five regular-season games left`:'Choose Begin Season when your team is ready')}${newDynastySetupMetric('Save destination',slot?.label||'Dynasty 1',d.ironman?(occupied?'Replaces the existing Ironman career':'Protected slot · autosave always on'):occupied?'Confirmation required: this slot is occupied':'First available empty slot')}</div>
 <div class="setup-contract-note"><strong>${esc(scenario.title)}</strong><span>${esc(scenario.copy)}</span></div>
 ${!d.ironman?'':occupied?`<section class="setup-ironman ironman-replace"><h3>Replace this Ironman run?</h3><p>${esc(slotStorageError(slot)||titleSummary(slot))}</p>
 <label for="confirmIronman">Type REPLACE to permanently end this career.</label>
 <input type="text" id="confirmIronman" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="7"></section>`:'<p class="setup-ironman">Ironman will save automatically in its own slot. You can resume the latest checkpoint from the title screen.</p>'}</div>`;
}
function newDynastySetupHTML(){return [newDynastySetupWelcome,newDynastySetupCoach,newDynastySetupProgram,newDynastySetupIdentity,newDynastySetupWorld,newDynastySetupBriefing,newDynastySetupReview][newDynastySetupDraft.step]()}
function updateNewDynastySetupControls(){
 const back=$('#setupBack'),next=$('#setupContinue'),step=newDynastySetupDraft.step;
 const leagueInvalid=step===4&&newDynastySetupDraft.leagueEnabled&&(!newDynastySetupLeagueValidation().ok||
  $('#leagueSeed')?.value!==newDynastySetupDraft.leagueTemplate.seed);
 back.disabled=step===0||newDynastySetupSubmitting;back.hidden=step===0;
 const replace=step===6&&newDynastySetupDraft.ironman&&!reviewedSetupSlot?.empty;
 const blocked=replace&&(!!slotStorageError(reviewedSetupSlot)||$('#confirmIronman')?.value!=='REPLACE');
 next.disabled=blocked||newDynastySetupSubmitting||(step===1&&!validNewDynastyCoachName(newDynastySetupDraft.coachName))||leagueInvalid||(step===5&&!newDynastySetupCandidate);
 next.textContent=newDynastySetupSubmitting?'Creating Dynasty…':step===6?(replace?'Replace & Start':newDynastySetupDraft.ironman?'Start Ironman':'Accept the Job'):step===4?'Generate Briefing':'Continue';
}
function renderNewDynastySetup({workshop,keepScroll=false}={}){
 const root=$('#dynastySetup'),view=workshop===undefined&&newDynastySetupDraft?.step===4?captureWorkshopView():workshop;
 const scroll=(view||keepScroll)?root.scrollTop:0;
 if(!newDynastySetupDraft)return;$('#setupProgress').innerHTML=newDynastySetupProgress();$('#setupContent').innerHTML=newDynastySetupHTML();
 newDynastySetupBrand();updateNewDynastySetupControls();$('#setupStatus').textContent=`Step ${newDynastySetupDraft.step+1} of 7 · ${NEW_DYNASTY_SETUP_STEPS[newDynastySetupDraft.step]}`;
 restoreWorkshopView(view);root.scrollTop=scroll;
 if(!view)$('#setupContent').focus({preventScroll:true});
 if(newDynastySetupDraft.step===5&&!newDynastySetupCandidate&&!newDynastySetupGenerating){
  const draft=newDynastySetupDraft;
  newDynastySetupGenerating=true;setTimeout(()=>{if(draft!==newDynastySetupDraft||!draft.active||draft.step!==5){newDynastySetupGenerating=false;return}try{buildNewDynastySetupCandidate();newDynastySetupGenerating=false;renderNewDynastySetup()}catch(e){newDynastySetupGenerating=false;$('#setupStatus').textContent=e.message||'The program briefing could not be generated.'}},0);
 }
}
async function openNewDynastySetup(options={}){
 if(ironmanActive()||activeSaveSlot===IRONMAN_SLOT)return;
 if(universe&&!await finishSessionCheckpoints())return;
 if(universe&&!newDynastySetupCandidate&&!confirm('Start a new dynasty setup? Your current session stays intact unless you accept a new job.'))return;
 if(!newDynastySetupDraft)newDynastySetupDraft=readNewDynastySetupDraft()||defaultNewDynastySetupDraft();
 if(options?.offScheme&&OFF_SCHEMES[options.offScheme]){newDynastySetupDraft.offScheme=options.offScheme;newDynastySetupDraft.quickStart=false;invalidateNewDynastySetupCandidate()}
 if(newDynastySetupDraft.scenario==='midseason-takeover'&&newDynastySetupDraft.step===6&&!newDynastySetupCandidate)newDynastySetupDraft.step=5;
 newDynastySetupDraft.active=true;newDynastySetupPreviousUniverse=universe;newDynastySetupPreviousTeam=$('#userTeam').value;writeNewDynastySetupDraft();
 $('#titleScreen').hidden=true;$('#app').hidden=true;$('#dynastySetup').hidden=false;document.body.classList.remove('dynasty-open');document.body.classList.add('setup-open');renderNewDynastySetup();
}
function exitNewDynastySetup(){
 if(newDynastySetupSubmitting)return;newDynastySetupDraft.active=false;writeNewDynastySetupDraft();invalidateNewDynastySetupCandidate();newDynastySetupPreviousUniverse=null;newDynastySetupPreviousTeam=null;showTitleScreen();setTitleStatus('Setup saved as a local draft. Choose New Dynasty to resume.');
}
function restoreNewDynastySetupDraft(){
 try{
  const params=new URLSearchParams(window.location?.search||'');
  if(params.get('newDynasty')==='1'){
   const offScheme=params.get('offScheme');
   params.delete('newDynasty');params.delete('offScheme');
   const qs=params.toString();
   window.history?.replaceState?.(null,'',window.location.pathname+(qs?'?'+qs:'')+window.location.hash);
   openNewDynastySetup(offScheme?{offScheme}:{});
   return;
  }
 }catch{}
 const d=readNewDynastySetupDraft();if(!d?.active)return;newDynastySetupDraft=d;newDynastySetupPreviousUniverse=universe;openNewDynastySetup();
}
function setNewDynastySetupField(field,value){
 if(!['offScheme','defScheme','trainingFocus','mode','scenario'].includes(field))return;
 if(field==='scenario')value=newDynastyScenario(value).id;
 if(field==='scenario'&&CAREER_CHALLENGES.some(c=>c.id===value))newDynastySetupDraft.mode='dynasty';
 if(field==='mode'&&value==='commissioner')newDynastySetupDraft.ironman=false;
 if(field==='mode'&&value==='commissioner'&&CAREER_CHALLENGES.some(c=>c.id===newDynastySetupDraft.scenario))newDynastySetupDraft.scenario='standard';
 if(newDynastySetupDraft[field]===value)return;newDynastySetupDraft[field]=value;newDynastySetupDraft.quickStart=false;invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();renderNewDynastySetup({keepScroll:true});
 if(field==='scenario')$('#setupContent [name="scenario"]:checked')?.focus({preventScroll:true});
}
async function acceptNewDynastySetup(){
 if(newDynastySetupSubmitting)return false;if(!validNewDynastyCoachName(newDynastySetupDraft.coachName))return false;
 if(!newDynastySetupCandidate)buildNewDynastySetupCandidate();
 const target=reviewedSetupSlot,iron=newDynastySetupDraft.ironman;
 if(!target||iron!==(target.slot===IRONMAN_SLOT)||slotStorageError(target)){
  $('#setupStatus').textContent=slotStorageError(target)||'Review the destination before starting.';return false;
 }
 if(iron&&!target.empty&&($('#confirmIronman')?.value!=='REPLACE'||!target.revision))return false;
 if(!iron&&!target.empty&&!confirm(`Replace ${target.label}? Its current dynasty will be overwritten.`))return false;
 newDynastySetupSubmitting=true;updateNewDynastySetupControls();$('#setupStatus').textContent='Creating the opening checkpoint…';
 const prevSlot=activeSaveSlot,prevUniverse=newDynastySetupPreviousUniverse,prevTeam=newDynastySetupPreviousTeam,prevSession=sessionSaveRecord;
 try{
  await yieldToUserAction();
  if(target.slot!==activeSaveSlot)activateSessionSlot(target.slot);
  universe=newDynastySetupCandidate;clearUnitCache();ensureGameplayRng();rebuildIndexes();refreshTeamOptions(universe.setup.programName);
  if(iron)universe.ironman=newIronmanStamp();
  // v0.20: a new coach starts with the staff running recruiting (an untouched board costs a class) and with the
  // administration behind the hire they just made, whatever their usual patience.
  if(newDynastySetupDraft.mode!=='commissioner'){try{universe.recruitingActions={version:1,year:universe.year,week:universe.week,...(universe.recruitingActions||{}),auto:true};const mine=selected();if(mine&&!universe.setup.takeover)mine.adminConfidence=Math.max(Number(mine.adminConfidence)||0,60)}catch(err){console.error(err)}}
  universe.setup.completed=true;universe.setupCompleted=true;universe.setup.completedAt=new Date().toISOString();universe.setup.saveSlot=activeSaveSlot;
  await writeBrowserSave('setup',iron?{replaceIronman:!target.empty,revision:target.revision||null}:null);newDynastySetupSaveCount++;
  const {programName,mode,takeover}=universe.setup;clearNewDynastySetupDraft();newDynastySetupCandidate=null;newDynastySetupPreviousUniverse=null;newDynastySetupPreviousTeam=null;newDynastySetupSubmitting=false;enterDynasty();setStatus(`${programName} accepted. Your ${mode==='commissioner'?'commissioner universe':'dynasty'} is saved and ready for ${takeover?'Week 8':'the 2027 preseason'}.`);return true;
 }catch(e){
  if(newDynastySetupCandidate?.setup){
   const failed=newDynastySetupCandidate;
   failed.setup.completed=false;failed.setupCompleted=false;failed.setup.completedAt=null;failed.setup.saveSlot=null;
   delete failed.ironman;
  }
  universe=prevUniverse;sessionSaveRecord=prevSession;clearUnitCache();ensureGameplayRng();
  if(prevUniverse){rebuildIndexes();refreshTeamOptions(prevTeam)}
  if(activeSaveSlot!==prevSlot)activateSessionSlot(prevSlot);
  renderSaveSlotControls();
  newDynastySetupSubmitting=false;updateNewDynastySetupControls();$('#setupStatus').textContent=e.message||'The dynasty could not be saved. Nothing was replaced.';return false;
 }
}
async function continueNewDynastySetup(){
 const step=newDynastySetupDraft.step;if(step===1&&!validNewDynastyCoachName(newDynastySetupDraft.coachName)){updateNewDynastySetupControls();$('#setupStatus').textContent='Enter a valid coach name to continue.';$('#setupCoachName')?.focus();return}
 if(step===6){await acceptNewDynastySetup();return}
 newDynastySetupDraft.step=Math.min(6,step+1);writeNewDynastySetupDraft();renderNewDynastySetup();
}
function backNewDynastySetup(){if(newDynastySetupSubmitting||newDynastySetupDraft.step===0)return;newDynastySetupDraft.step--;writeNewDynastySetupDraft();renderNewDynastySetup()}
function quickStartNewDynastySetup(){
 newDynastySetupDraft={...defaultNewDynastySetupDraft(),active:true,step:5,coachName:'Alex Morgan',quickStart:true};writeNewDynastySetupDraft();invalidateNewDynastySetupCandidate();renderNewDynastySetup();
}
function bindNewDynastySetup(){
 $('#setupExit').onclick=exitNewDynastySetup;$('#setupBack').onclick=backNewDynastySetup;$('#setupContinue').onclick=continueNewDynastySetup;
 $('#setupContent').addEventListener('click',e=>{const quick=e.target.closest('[data-setup-quick]');if(quick){quickStartNewDynastySetup();return}if(e.target.closest('[data-setup-full]')){continueNewDynastySetup();return}if(e.target.closest('[data-setup-import-league]')){$('#setupWelcomeLeagueFile')?.click();return}if(e.target.closest('[data-league-quick-file]')){$('#leagueQuickImportFile')?.click();return}if(e.target.closest('[data-league-enable]')){enableNewDynastySetupLeague();return}if(e.target.closest('[data-league-skip]')){skipNewDynastySetupLeague();return}if(e.target.closest('[data-league-generate]')){regenerateNewDynastySetupLeague();return}if(e.target.closest('[data-league-export]')){exportNewDynastySetupLeague();return}if(e.target.closest('[data-league-file]')){$('#leagueImportFile').click();return}if(e.target.closest('[data-league-import]')){importNewDynastySetupLeague();return}const program=e.target.closest('[data-setup-program]');if(program){const name=program.dataset.setupProgram,school=newDynastySetupCatalog().find(s=>s.name===name),preset=newDynastyScenario(newDynastySetupDraft.scenario).program;if(preset&&name!==preset)newDynastySetupDraft.scenario='standard';newDynastySetupDraft.programId=school?.id||newDynastySetupDraft.programId;newDynastySetupDraft.program=name;newDynastySetupDraft.quickStart=false;invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();renderNewDynastySetup()}});
 $('#setupContent').addEventListener('input',e=>{if(e.target.id==='confirmIronman'){updateNewDynastySetupControls();return}
 if(e.target.id==='leagueFind'){filterLeagueSchools();return}
 if(e.target.id==='leagueSeed'){updateNewDynastySetupControls();$('#setupStatus').textContent=e.target.value===newDynastySetupDraft.leagueTemplate.seed?'Seed unchanged.':'Regenerate to use the new seed, or restore the previous seed to keep your edits.';return}
 if(e.target.id==='setupCoachName'){newDynastySetupDraft.coachName=e.target.value.slice(0,40);newDynastySetupDraft.quickStart=false;invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();updateNewDynastySetupControls();$('#setupCoachError')?.classList.toggle('hidden',validNewDynastyCoachName(newDynastySetupDraft.coachName)||!newDynastySetupDraft.coachName)}else if(e.target.id==='setupProgramSearch'){newDynastySetupProgramView.query=e.target.value;filterNewDynastySetupPrograms()}});
 $('#setupContent').addEventListener('change',e=>{if(e.target.id==='setupIronman'){
  newDynastySetupDraft.ironman=e.target.checked;
  if(e.target.checked)newDynastySetupDraft.mode='dynasty';
  newDynastySetupDraft.quickStart=false;invalidateNewDynastySetupCandidate();writeNewDynastySetupDraft();
  renderNewDynastySetup({keepScroll:true});$('#setupIronman').focus({preventScroll:true});return;
 }
 if(e.target.id==='setupWelcomeLeagueFile'){const file=e.target.files?.[0];e.target.value='';importNewLeagueFile(file,{allowFromAnywhere:true,advance:true});return}
 if(e.target.id==='leagueQuickImportFile'){const file=e.target.files?.[0];e.target.value='';importNewLeagueFile(file,{allowFromAnywhere:true});return}
 if(e.target.id==='leagueImportFile'){const file=e.target.files?.[0];e.target.value='';importNewLeagueFile(file);return}const schoolId=e.target.dataset.leagueSchool,schoolField=e.target.dataset.leagueField,setting=e.target.dataset.leagueSetting,conference=e.target.dataset.leagueConference;if(schoolId&&schoolField){updateNewDynastySetupLeagueSchool(schoolId,schoolField,e.target.value);return}if(setting){updateNewDynastySetupLeagueSetting(setting,e.target.value);return}if(conference!=null&&e.target.value!==conference){renameNewDynastySetupLeagueConference(conference,e.target.value);return}if(e.target.dataset.setupField)setNewDynastySetupField(e.target.dataset.setupField,e.target.value);else if(e.target.id==='setupProgramConference'){newDynastySetupProgramView.conference=e.target.value;filterNewDynastySetupPrograms()}else if(e.target.id==='setupProgramSort'){newDynastySetupProgramView.sort=e.target.value;filterNewDynastySetupPrograms()}});
 $('#dynastySetup').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('[data-league-editor]')&&e.target.tagName!=='BUTTON'){
 if(e.target.tagName==='INPUT'&&e.target.type!=='file'){e.preventDefault();if(e.target.id==='leagueSeed')regenerateNewDynastySetupLeague();else e.target.blur()}
 return
 }if(e.key==='Escape'){e.preventDefault();exitNewDynastySetup()}else if(e.key==='Enter'&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='TEXTAREA'&&!$('#setupContinue').disabled){e.preventDefault();continueNewDynastySetup()}});
}
function migrateNewDynastySetupState(target){
 if(!target||typeof target!=='object')return null;
 if(!target.setup||typeof target.setup!=='object')target.setup={version:NEW_DYNASTY_SETUP_VERSION,completed:true,source:'legacy'};
 else{target.setup.version=NEW_DYNASTY_SETUP_VERSION;if(target.setup.completed!==false)target.setup.completed=true}
 target.setupCompleted=target.setup.completed!==false;return target.setup;
}
const normalizeUniverseBeforeNewDynastySetup=normalizeUniverse;
normalizeUniverse=function(){const result=normalizeUniverseBeforeNewDynastySetup();migrateNewDynastySetupState(universe);return result};
if(typeof window!=='undefined'){
 window.DynastyLabNewDynastySetup={open:openNewDynastySetup,restore:restoreNewDynastySetupDraft,migrate:migrateNewDynastySetupState};
 if(window.__DL_TEST__)Object.assign(window.__DL_TEST__,{openNewDynastySetup,restoreNewDynastySetupDraft,migrateNewDynastySetupState,setupDebug(){return{draft:newDynastySetupDraft?{...newDynastySetupDraft}:null,candidate:!!newDynastySetupCandidate,submitting:newDynastySetupSubmitting,saveCount:newDynastySetupSaveCount,setup:universe?.setup?{...universe.setup}:null}}});
}
