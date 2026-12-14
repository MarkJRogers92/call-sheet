// Career challenges belong to one save. Only starting a new scenario changes the opening roster.
const CHALLENGE_CLASS_LIMITS=[8,12,16];
const CAREER_CHALLENGES=[
 {id:'fallen-giant',title:'Fallen Giant',copy:'In this story your school fell from 95 prestige to 55. Its stars left. Win a national title here before your tenure ends.'},
 {id:'death-penalty',title:'Death Penalty',copy:'Rebuild a depleted roster here. You get up to 8, 12 and 16 new scholarships in years 1–3. No incoming transfers or unsigned recruits until year 4. Walk-ons fill gaps. Finish a season with six wins or more in year 4 or later.'},
 {id:'mercenary',title:'Mercenary',copy:'Win national titles at five different schools. Repeat titles count once per school. A championship earns new job invitations.'},
 {id:'underdog',title:'Underdog',copy:'Win a national title here with your inherited roster and recruits rated 1–3 stars. You and your staff must use published stars at signing, including late additions. Transfers need a verified 1–3 star signing rating. Walk-ons and later player development are allowed.'}
];
const UNDERDOG_RULE='Underdog allows only recruits and transfers with a 1–3 star signing rating.';
function startCareerChallenge(t,id){
 if(!CAREER_CHALLENGES.some(x=>x.id===id)||universe.careerChallenge)return;
 if(universe.mode!=='dynasty'||universe.week!==0||universe.phase!=='preseason')throw new Error('Career challenges start in Dynasty Mode during preseason.');
 const c=universe.careerChallenge={version:1,id,schoolId:t.id,startYear:universe.year,status:'active',titles:[]};
 delete t.seasonGoalsYear; // Rebuild the board's goals under the new scholarship rules.
 if(id==='mercenary'||id==='underdog')return c;
 const fallen=id==='fallen-giant';
 if(fallen){
  t.prestige=55;t.program_ceiling=Math.max(t.program_ceiling,95);
  t.fan_support=Math.min(t.fan_support,55);
 }
 // Remove starters by staff estimate. Keep at least two deep, including specialists.
 // No extra random draws: the generated class already comes from the setup seed.
 const before=t.roster.length;
 t.roster=POS.flatMap(pos=>{
  const group=t.roster.filter(p=>p.pos===pos).sort((a,b)=>a.perceived-b.perceived);
  const count=fallen?group.length-Math.ceil(POS_COUNTS[pos]/6):Math.ceil(POS_COUNTS[pos]*.72);
  return group.slice(0,Math.max(2,count));
 });
 c.departed=before-t.roster.length;
 for(const p of t.roster)p.redshirtActive=false;
 autoDepthTeam(t,false);clearUnitCache();rebuildIndexes();ranked();
 return c;
}
function normalizeCareerChallenge(){
 const c=universe.careerChallenge;
 if(c==null)return;
 if(!CAREER_CHALLENGES.some(x=>x.id===c.id)||!teamById(c.schoolId)||!Number.isInteger(c.startYear)||
    !['active','failed','completed'].includes(c.status)||!Array.isArray(c.titles))throw new Error('Invalid career challenge in this save.');
 const schools=new Set();
 c.titles=c.titles.filter(row=>{
  const id=String(row?.schoolId);
  if(!row||!teamById(id)||!Number.isInteger(row.year)||schools.has(id))return false;
  schools.add(id);return true;
 });
}
function challengeSchool(c,t){return !!t&&String(t.id)===String(c.schoolId)}
function challengeClassLimit(t,year=universe?.year){
 const c=universe?.careerChallenge;
 // Sanctions belong to the school, even if the coach is fired.
 return c?.id==='death-penalty'&&challengeSchool(c,t)?CHALLENGE_CLASS_LIMITS[year-c.startYear]??null:null;
}
function challengeWinTarget(t,year=universe?.year){
 const c=universe?.careerChallenge;
 if(!t?.roster||challengeClassLimit(t,year)==null)return null;
 return 3+year-c.startYear;
}
function underdogSchool(t){
 const c=universe?.careerChallenge;
 return c?.id==='underdog'&&c.status==='active'&&challengeSchool(c,t);
}
function rosterWalkOn(t,pos,classYear=universe.year){
 if(challengeClassLimit(t,classYear)==null&&!underdogSchool(t))return generateFreshman(t,pos);
 // Open tryouts fill a depth chart. Their talent pool is local, even at a
 // powerhouse, so a lost scholarship cannot turn into another elite signing.
 const local={...t,prestige:20,resources:20,development:Math.round(t.development*.75),facilities:25};
 const p=generateFreshman(local,pos,'Walk-on · open tryout');
 p.walkOn=true;
 return p;
}
function challengeClassGoal(t){
 if(!underdogSchool(t)&&challengeClassLimit(t)==null)return null;
 return Math.ceil(scholarshipCapacity(t)*.75);
}
function dynastyRecruitAllowed(t,r){
 if(!underdogSchool(t))return true;
 const stars=r?.recruitStars??r?.stars??r?.recruitingMemory?.stars;
 return Number.isInteger(stars)&&stars>=1&&stars<=3;
}
function challengePortalBlock(t,p){
 if(challengeClassLimit(t)!=null)return 'Death Penalty bars incoming transfers until year 4.';
 return dynastyRecruitAllowed(t,p)?null:UNDERDOG_RULE;
}
function challengeFinish(status,reason){
 const c=universe.careerChallenge;
 if(c?.status!=='active')return;
 Object.assign(c,{status,reason,finishedYear:universe.year});
 const title=CAREER_CHALLENGES.find(x=>x.id===c.id).title;
 const order=universe.nextEventId++;
 universe.events.push({id:`EVT_${order}`,season:universe.year,week:universe.week,timestampOrder:order,
  type:status==='completed'?'CHALLENGE_COMPLETED':'CHALLENGE_FAILED',importance:90,
  schoolIds:[selected().id],playerIds:[],coachIds:[],recruitIds:[],gameIds:[],
  summary:`${title} ${status}. ${reason}`,metadata:{challenge:c.id}});
}
function challengeLeaveSchool(){
 const c=universe.careerChallenge;
 if(c?.status==='active'&&c.id!=='mercenary')challengeFinish('failed','Your tenure ended before you reached the goal.');
}
function challengeSeasonResult(champion){
 const c=universe.careerChallenge;
 if(c?.status!=='active'||universe.phase!=='complete'||universe.tenure?.closed)return;
 const t=selected();
 if(!t||universe.tenure&&universe.tenure.school!==t.name)return;
 if(c.id==='mercenary'){
  if(champion!==t||c.titles.some(row=>String(row.schoolId)===String(t.id)))return;
  c.titles.push({schoolId:t.id,year:universe.year});
  if(c.titles.length>=5)challengeFinish('completed','National champion at five different schools.');
  return;
 }
 if(!challengeSchool(c,t))return;
 if(c.id==='death-penalty'){
  if(challengeClassLimit(t)==null&&bowlEligible(t))challengeFinish('completed',`${t.w} wins with scholarships restored.`);
  return;
 }
 if(c.id==='underdog'){
  // The final Signing Day board closes before the season archive. Physical
  // enrollment comes later. Junior projections and inherited players are exempt.
  const invalid=universe.recruits.filter(r=>r.committed===t.name&&!dynastyRecruitAllowed(t,r));
  if(invalid.length){
   for(const r of invalid)decommitRecruit(r,'INELIGIBLE_SIGNING');
   challengeFinish('failed','A signing outside the 1–3 star limit was voided.');return;
  }
 }
 if(champion===t)challengeFinish('completed',`National champion at ${t.name}.`);
}
function mercenaryInvitations(t){
 const c=universe.careerChallenge;
 if(c?.status!=='active'||c.id!=='mercenary'||universe.champion!==t.name)return null;
 const prior=new Set(c.titles.map(x=>String(x.schoolId)));
 return hiringMarket({limit:universe.teams.length}).filter(o=>!prior.has(String(o.schoolId))).slice(0,2);
}
function careerChallengeHTML(){
 const c=universe?.careerChallenge;
 if(!c)return '';
 const def=CAREER_CHALLENGES.find(x=>x.id===c.id),home=teamById(c.schoolId);
 if(!def||!home)return '';
 const active=c.status==='active',year=universe.year-c.startYear+1;
 let progress='',detail=def.copy;
 if(c.id==='mercenary'){
  progress=`${c.titles.length} / 5 schools`;
  const schools=c.titles.map(x=>`${teamById(x.schoolId)?.name} (${x.year})`);
  if(schools.length)detail+=' Champions at '+schools.join(' · ')+'.';
 }else if(c.id==='death-penalty'){
  const limit=challengeClassLimit(home);
  progress=limit==null?`${home.w} / 6 wins · Full scholarships`:`Year ${year} · ${classCommitCount(home.name)} / ${limit} signed or committed`;
  detail=`${home.name} lost ${c.departed} players. ${def.copy}${limit==null?'':' The board expects '+seasonExpectation(home)+' wins this year.'}`;
 }else if(c.id==='fallen-giant'){
  progress=`${home.name} · Prestige ${home.prestige}`;
  detail=`After the fall from 95 to 55 prestige, ${c.departed} players left. Bring a national title back to ${home.name}.`;
 }else progress=`${home.name} · ${classCommitCount(home.name)} commitments`;
 if(active&&c.id!=='mercenary')detail+=' Leaving the school ends this challenge.';
 if(!active){progress=`${c.status==='completed'?'Completed':'Failed'} · ${c.finishedYear}`;detail=c.reason+(c.id==='mercenary'?' '+detail:'')}
 return `<section class="career-challenge" data-career-challenge="${def.id}" data-status="${c.status}"><div><strong>${def.title}</strong><span>${esc(progress)}</span></div><p>${esc(detail)}</p></section>`;
}
