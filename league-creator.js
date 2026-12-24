// Optional new-dynasty league creator. This extension owns the editable 120-school
// template and never mutates DynastySchools or the live `schools` catalog.
const DynastyLeagueCreator=(function(){
'use strict';
const FORMAT='call-sheet-league',VERSION=1,SCHOOL_COUNT=120;
const CONFERENCE_COUNTS=[10,12],CONFERENCE_GAMES=[7,8];
const SETTINGS={schoolCount:120,conferenceCount:10,conferenceGames:8,nonConferenceGames:4,regularSeasonGames:12,playoffTeams:16};
const RATING_FIELDS=['prestige','resources','development','nil','academics','fan_support','facilities','admin_patience','program_ceiling'];
const SCHOOL_FIELDS=new Set(['id','name','conference',...RATING_FIELDS,'city','state','lat','lon','primary','secondary','accent','rivalId']);
const INVALID_TEXT=/[\u0000-\u001f\u007f<>"\\]/;
const EXTRA_CONFERENCE_NAMES=['Continental','Coastal','Frontier','Pioneer','Commonwealth','Heritage','Summit','Gateway'];
const COLOR_PALETTES=[
 ['#1b3a63','#e8c45b'],['#7a1f2b','#f0d7a1'],['#123f35','#d8b45b'],
 ['#2b2454','#9fc8ff'],['#083c4a','#e6f0ee'],['#702d13','#f1c76b'],
 ['#42205d','#b8e0d2'],['#173f24','#f3efe3'],['#681b36','#b9d6f2'],
 ['#293544','#d6a33d'],['#0b4b5a','#f3b95f'],['#4c3212','#dce8c6']
];

class LeagueTemplateError extends Error{
 constructor(message){super(message);this.name='LeagueTemplateError'}
}

function clone(value){return JSON.parse(JSON.stringify(value))}
function isRecord(value){return value!==null&&typeof value==='object'&&!Array.isArray(value)}
function describe(value){return isRecord(value)?'an object':Array.isArray(value)?'an array':String(value)}
function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v))}
function escape(value){return describe(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function hashSeed(text){let h=2166136261>>>0;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0||0x6d2b79f5}
function rngFor(text){
 let state=hashSeed(text);
 return function(){
  state=(state+0x6d2b79f5)>>>0;
  let t=state;
  t=Math.imul(t^(t>>>15),t|1);
  t^=t+Math.imul(t^(t>>>7),t|61);
  return((t^(t>>>14))>>>0)/4294967296;
 };
}
function shuffle(values,rng){
 const out=values.slice();
 for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
 return out;
}
function createSeed(){
 const values=new Uint32Array(2);
 if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(values);
 else{values[0]=Math.floor(Math.random()*0xffffffff);values[1]=Math.floor(Math.random()*0xffffffff)}
 const word=n=>(n>>>0).toString(36).toUpperCase().padStart(7,'0').slice(-4);
 return `CS-${word(values[0])}-${word(values[1])}`;
}
function normalizeSeed(value){
 const seed=typeof value==='string'?value.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,'-'):'';
 if(!/^[A-Z0-9][A-Z0-9-]{2,46}[A-Z0-9]$/.test(seed))throw new LeagueTemplateError('Seed must be 4–48 letters, numbers, or hyphens, and must begin and end with a letter or number.');
 if(seed.includes('--'))throw new LeagueTemplateError('Seed cannot contain consecutive hyphens.');
 return seed;
}
function cleanText(value,label,min,max){
 if(typeof value!=='string')throw new LeagueTemplateError(`${label} must be text.`);
 const text=value.normalize('NFKC').trim().replace(/\s+/g,' ');
 if(text.length<min||text.length>max)throw new LeagueTemplateError(`${label} must be ${min}–${max} characters.`);
 if(INVALID_TEXT.test(text))throw new LeagueTemplateError(`${label} cannot contain control characters, angle brackets, double quotes, or backslashes.`);
 if(!/^[A-Za-z0-9][A-Za-z0-9 .,'’&()\/-]*$/.test(text))throw new LeagueTemplateError(`${label} must begin with a letter or number and use plain school-name punctuation.`);
 return text;
}
function safeLeagueName(value){return cleanText(value,'League name',2,48)}
function safeSchoolName(value){return cleanText(value,'School name',2,48)}
function safeConferenceName(value){return cleanText(value,'Conference name',2,32)}
function normalizeName(value){return String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()}
function cleanColor(value,label){
 const color=typeof value==='string'?value.trim().toLowerCase():'';
 if(!/^#[0-9a-f]{6}$/.test(color))throw new LeagueTemplateError(`${label} must be a six-digit hex color such as #123abc.`);
 return color;
}
function integerInput(value){
 if(Number.isInteger(value))return value;
 return typeof value==='string'&&/^\d+$/.test(value.trim())?Number(value):NaN;
}
function conferenceNames(baseSchools,count,seed){
 const names=new Map();
 for(const value of [...baseSchools.map(s=>s.conference).filter(Boolean),...EXTRA_CONFERENCE_NAMES]){
  const name=safeConferenceName(value),key=normalizeName(name);
  if(!names.has(key))names.set(key,name);
  if(names.size===count)break;
 }
 for(let i=1;names.size<count;i++){
  const name=`League Conference ${i}`;
  if(!names.has(normalizeName(name)))names.set(normalizeName(name),name);
 }
 return shuffle([...names.values()],rngFor(`${seed}|conference-names`));
}
function hslHex(h,s,l){
 s/=100;l/=100;
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 let rgb=[0,0,0];
 if(h<60)rgb=[c,x,0];else if(h<120)rgb=[x,c,0];else if(h<180)rgb=[0,c,x];
 else if(h<240)rgb=[0,x,c];else if(h<300)rgb=[x,0,c];else rgb=[c,0,x];
 return `#${rgb.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('')}`;
}
function generatedColors(index,rng){
 const palette=COLOR_PALETTES[(index+Math.floor(rng()*COLOR_PALETTES.length))%COLOR_PALETTES.length];
 const hue=Math.floor(rng()*360);
 return {primary:palette[0],secondary:palette[1],accent:hslHex(hue,58,62)};
}
function randomRating(value,rng,spread=10,min=10,max=100){return clamp(Math.round(value+(rng()*2-1)*spread),min,max)}
function generatedSchool(base,ratingsRng,colorRng){
 const prestige=randomRating(base.prestige,ratingsRng,15,10,99);
 const resources=randomRating(base.resources,ratingsRng,14,10,99);
 const colors=generatedColors(Number(base.id)-1,colorRng);
 return {
  id:base.id,
  name:safeSchoolName(base.name),
  conference:'',
  prestige,
  resources,
  development:randomRating(base.development,ratingsRng,12,10,99),
  nil:randomRating(Math.round(base.nil*.65+resources*.35),ratingsRng,13,10,99),
  academics:randomRating(base.academics,ratingsRng,10,10,99),
  fan_support:randomRating(base.fan_support,ratingsRng,12,10,99),
  facilities:randomRating(base.facilities,ratingsRng,12,10,99),
  admin_patience:randomRating(base.admin_patience,ratingsRng,15,10,99),
  program_ceiling:randomRating(Math.max(base.program_ceiling||base.prestige,prestige),ratingsRng,8,prestige,100),
  city:String(base.city||''),
  state:String(base.state||''),
  lat:Number(base.lat)||0,
  lon:Number(base.lon)||0,
  primary:colors.primary,
  secondary:colors.secondary,
  accent:colors.accent,
  rivalId:null
 };
}
function repairRivalriesInternal(template){
 const schools=template.schools,byId=new Map(schools.map(s=>[s.id,s])),used=new Set();
 for(const school of schools){
  const rival=byId.get(school.rivalId);
  if(!rival||rival.id===school.id||rival.conference!==school.conference||rival.rivalId!==school.id||used.has(school.id)||used.has(rival.id))school.rivalId=null;
 }
 for(const school of schools){
  if(!school.rivalId)continue;
  const rival=byId.get(school.rivalId);
  if(!rival?.rivalId){school.rivalId=null;continue}
  used.add(school.id);used.add(rival.id);
 }
 for(const conference of [...new Set(schools.map(s=>s.conference))].sort()){
  const available=shuffle(schools.filter(s=>s.conference===conference&&!s.rivalId).sort((a,b)=>a.id-b.id),rngFor(`${template.seed}|rivals|${conference}`));
  for(let i=0;i+1<available.length;i+=2){
   available[i].rivalId=available[i+1].id;
   available[i+1].rivalId=available[i].id;
  }
 }
 return template;
}
function generateFromSeed(seed,options={}){
 const normalizedSeed=normalizeSeed(seed);
 const conferenceCount=integerInput(options.conferenceCount??SETTINGS.conferenceCount);
 const conferenceGames=integerInput(options.conferenceGames??SETTINGS.conferenceGames);
 if(!CONFERENCE_COUNTS.includes(conferenceCount))throw new LeagueTemplateError(`Conference count must be 10 or 12 so every league has balanced even conferences; received ${conferenceCount}.`);
 if(!CONFERENCE_GAMES.includes(conferenceGames))throw new LeagueTemplateError(`Conference games must be 7 or 8; received ${conferenceGames}.`);
 const base=(options.baseSchools||globalThis.DynastySchools||[]).slice().sort((a,b)=>Number(a.id)-Number(b.id));
 if(base.length!==SCHOOL_COUNT)throw new LeagueTemplateError(`League creation requires exactly ${SCHOOL_COUNT} source schools; received ${base.length}.`);
 const ratingsRng=rngFor(`${normalizedSeed}|ratings-v${VERSION}`),colorRng=rngFor(`${normalizedSeed}|colors-v${VERSION}`);
 const schools=base.map(school=>generatedSchool(school,ratingsRng,colorRng));
 const conferences=conferenceNames(base,conferenceCount,normalizedSeed),size=SCHOOL_COUNT/conferenceCount;
 const membership=shuffle(schools.map(s=>s.id),rngFor(`${normalizedSeed}|membership-v${VERSION}`));
 membership.forEach((id,index)=>{schools.find(s=>s.id===id).conference=conferences[Math.floor(index/size)]});
 const proposedName=`${normalizedSeed} Fictional League`;
 const template={
  format:FORMAT,
  version:VERSION,
  seed:normalizedSeed,
  name:proposedName.length<=48?proposedName:normalizedSeed,
  settings:{...SETTINGS,conferenceCount,conferenceGames,nonConferenceGames:12-conferenceGames},
  schools
 };
 repairRivalriesInternal(template);
 const check=validate(template);
 if(!check.ok)throw new LeagueTemplateError(check.errors.join(' '));
 return template;
}
function validate(value){
 const errors=[];
 let template=null;
 try{template=clone(value)}catch{errors.push('League template must be a JSON-safe object.');return{ok:false,errors,template:null,summary:null}}
 if(!isRecord(template))return{ok:false,errors:['League template must be an object.'],template:null,summary:null};
 if(template.format!==FORMAT)errors.push(`Template format must be "${FORMAT}".`);
 if(template.version!==VERSION)errors.push(`Template version must be ${VERSION}; received ${describe(template.version)}.`);
 try{template.seed=normalizeSeed(template.seed)}catch(error){errors.push(error.message)}
 try{template.name=safeLeagueName(template.name)}catch(error){errors.push(error.message)}
 const settings=template.settings;
 let conferenceCount=null,conferenceGames=null;
 if(!isRecord(settings))errors.push('League settings must be an object with the six schedule fields from an exported template.');
 else{
  const schoolCount=integerInput(settings.schoolCount),count=integerInput(settings.conferenceCount),games=integerInput(settings.conferenceGames);
  const regular=integerInput(settings.regularSeasonGames),playoff=integerInput(settings.playoffTeams),nonConferenceGames=integerInput(settings.nonConferenceGames);
  if(schoolCount!==SCHOOL_COUNT)errors.push(`School count must remain ${SCHOOL_COUNT}; received ${describe(settings.schoolCount)}.`);
  if(CONFERENCE_COUNTS.includes(count))conferenceCount=count;
  else errors.push(`Conference count must be 10 or 12; received ${describe(settings.conferenceCount)}.`);
  if(CONFERENCE_GAMES.includes(games))conferenceGames=games;
  else errors.push(`Conference games must be 7 or 8; received ${describe(settings.conferenceGames)}.`);
  if(regular!==12)errors.push(`Regular season length must remain 12 games; received ${describe(settings.regularSeasonGames)}.`);
  if(![4,5].includes(nonConferenceGames)||(conferenceGames&&nonConferenceGames!==12-conferenceGames))errors.push(`Nonconference games must equal 12 minus conference games; received ${describe(settings.nonConferenceGames)}.`);
  if(playoff!==16)errors.push('Playoff field must remain 16 teams for the current bracket format.');
  Object.assign(settings,{schoolCount,conferenceCount:count,conferenceGames:games,nonConferenceGames,regularSeasonGames:regular,playoffTeams:playoff});
 }
 if(!Array.isArray(template.schools))return{ok:false,errors:[...errors,'League template must include a schools array.'],template:null,summary:null};
 if(template.schools.length!==SCHOOL_COUNT)errors.push(`League must contain exactly ${SCHOOL_COUNT} schools; received ${template.schools.length}.`);
 const byId=new Map(),names=new Set(),conferenceMap=new Map();
 template.schools.forEach((school,index)=>{
  const where=`School ${index+1}`;
  if(!isRecord(school)){errors.push(`${where} must be an object.`);return}
  if(!Number.isInteger(school.id)||school.id<1||school.id>SCHOOL_COUNT)errors.push(`${where} id must be a whole number from 1 to ${SCHOOL_COUNT}.`);
  else if(byId.has(school.id))errors.push(`${where} repeats school id ${school.id}.`);
  else byId.set(school.id,school);
  let label=where;
  try{
   school.name=safeSchoolName(school.name);
   label=school.name;
   const key=normalizeName(school.name);
   if(names.has(key))errors.push(`${where} uses the duplicate name "${school.name}". School names must be unique ignoring capitalization.`);
   names.add(key);
  }catch(error){errors.push(`${where}: ${error.message}`)}
  for(const field of Object.keys(school)){
   if(!SCHOOL_FIELDS.has(field))errors.push(`${label} has an unsupported field "${field}". Remove it from the school entry.`);
  }
  try{
   const conference=safeConferenceName(school.conference);
   school.conference=conference;
   conferenceMap.set(conference,(conferenceMap.get(conference)||0)+1);
  }catch(error){errors.push(`${label}: ${error.message}`)}
  for(const field of ['primary','secondary','accent']){
   if(field==='accent'&&school.accent==null)continue;
   try{school[field]=cleanColor(school[field],`${label} ${field} color`)}catch(error){errors.push(error.message)}
  }
  for(const field of RATING_FIELDS){
   const min=field==='program_ceiling'&&Number.isInteger(school.prestige)?clamp(school.prestige,10,100):10;
   const rating=school[field];
   if(!Number.isInteger(rating)||rating<min||rating>100)errors.push(`${label} ${field.replaceAll('_',' ')} must be a whole number from ${min} to 100.`);
  }
  for(const field of ['city','state']){
   const location=school[field];
   if(location!=null&&(typeof location!=='string'||INVALID_TEXT.test(location)))errors.push(`${label} ${field} must be plain text.`);
  }
  if(!Number.isFinite(school.lat)||Math.abs(school.lat)>90)errors.push(`${label} latitude must be a number between -90 and 90.`);
  if(!Number.isFinite(school.lon)||Math.abs(school.lon)>180)errors.push(`${label} longitude must be a number between -180 and 180.`);
  if(school.rivalId==null)errors.push(`${label} needs a reciprocal conference rival.`);
  else if(!Number.isInteger(school.rivalId)||school.rivalId<1)errors.push(`${label} rival id must be a whole number from 1 to ${SCHOOL_COUNT}.`);
 });
 if(byId.size!==SCHOOL_COUNT)errors.push(`School ids must cover 1 through ${SCHOOL_COUNT} exactly once.`);
 const rivalUse=new Map();
 for(const school of byId.values()){
  if(!Number.isInteger(school.rivalId)||school.rivalId<1)continue;
  const name=typeof school.name==='string'?school.name:`School ${school.id}`;
  const rival=byId.get(school.rivalId);
  if(!rival){errors.push(`${name} points to missing rival id ${school.rivalId}.`);continue}
  const rivalName=typeof rival.name==='string'?rival.name:`School ${rival.id}`;
  if(rival.id===school.id)errors.push(`${name} cannot rival itself.`);
  if(rival.conference!==school.conference)errors.push(`${name} and ${rivalName} are rivals in different conferences. Move both to the same conference or choose another rival.`);
  if(rival.rivalId!==school.id)errors.push(`Rivalry ${name} → ${rivalName} is not reciprocal.`);
  rivalUse.set(rival.id,(rivalUse.get(rival.id)||0)+1);
  if(rivalUse.get(rival.id)>1)errors.push(`${rivalName} is listed as the rival of more than one school.`);
 }
 const expectedSize=conferenceCount?SCHOOL_COUNT/conferenceCount:null;
 if(expectedSize&&conferenceMap.size!==conferenceCount)errors.push(`League settings expect ${conferenceCount} conferences, but the schools use ${conferenceMap.size}.`);
 const normalizedConferences=new Map();
 for(const conference of conferenceMap.keys()){
  const key=normalizeName(conference);
  if(normalizedConferences.has(key))errors.push(`Conference names "${normalizedConferences.get(key)}" and "${conference}" differ only by capitalization; use one unique name.`);
  normalizedConferences.set(key,conference);
 }
 for(const [conference,count]of conferenceMap){
  if(expectedSize&&count!==expectedSize)errors.push(`${conference} has ${count} schools; every conference in this format must have exactly ${expectedSize}.`);
  const needed=conferenceGames+2;
  if(conferenceGames&&count<needed)errors.push(`${conference} has ${count} schools but needs at least ${needed} for ${conferenceGames} unique conference games plus a protected rivalry.`);
  if(count%2)errors.push(`${conference} has an odd school count; every conference must be even so all teams can play each week.`);
 }
 const summary=expectedSize?`${template.schools.length} schools · ${conferenceMap.size} conferences · ${expectedSize} per conference`:'Invalid league';
 return {ok:errors.length===0,errors,template:errors.length?clone(value):template,summary:errors.length?null:summary};
}
function assertValid(value){
 const result=validate(value);
 if(!result.ok)throw new LeagueTemplateError(result.errors.join(' '));
 return result.template;
}
function setRivalryInternal(template,schoolId,rivalId){
 const byId=new Map(template.schools.map(s=>[s.id,s])),school=byId.get(integerInput(schoolId)),rival=byId.get(integerInput(rivalId));
 if(!school)throw new LeagueTemplateError(`Unknown school id ${schoolId}.`);
 if(!rival)throw new LeagueTemplateError(`Choose a school in the same conference as ${school.name} to set its rival.`);
 if(school.id===rival.id)throw new LeagueTemplateError('A school cannot be its own rival.');
 if(school.conference!==rival.conference)throw new LeagueTemplateError(`${school.name} and ${rival.name} are in different conferences. Move them into the same conference before pairing them as rivals.`);
 for(const other of template.schools){
  if(other.id!==school.id&&other.rivalId===school.id)other.rivalId=null;
  if(other.id!==rival.id&&other.rivalId===rival.id)other.rivalId=null;
 }
 school.rivalId=rival.id;rival.rivalId=school.id;
 repairRivalriesInternal(template);
 return template;
}
function updateSchool(value,id,field,nextValue){
 const template=clone(value),school=template.schools?.find(s=>s.id===Number(id));
 if(!school)throw new LeagueTemplateError(`Unknown school id ${id}.`);
 if(!['name','conference','primary','secondary','accent','rivalId'].includes(field))throw new LeagueTemplateError(`School field "${field}" is not editable.`);
 if(field==='name'){
  const name=safeSchoolName(nextValue);
  if(template.schools.some(s=>s.id!==school.id&&normalizeName(s.name)===normalizeName(name)))throw new LeagueTemplateError(`The name "${name}" is already used. Choose a unique school name.`);
  school.name=name;
 }else if(field==='conference'){
  const conference=safeConferenceName(nextValue);
  if(!template.schools.some(s=>normalizeName(s.conference)===normalizeName(conference)))throw new LeagueTemplateError(`Unknown conference "${conference}". Rename an existing conference or import a complete valid template.`);
  school.conference=template.schools.find(s=>normalizeName(s.conference)===normalizeName(conference)).conference;
  repairRivalriesInternal(template);
 }else if(field==='rivalId')setRivalryInternal(template,school.id,nextValue);
 else school[field]=cleanColor(nextValue,`${school.name} ${field} color`);
 const result=validate(template);
 return {template,validation:result};
}
function renameConference(value,oldName,newName){
 const template=clone(value),oldKey=normalizeName(oldName),next=safeConferenceName(newName);
 if(!template.schools.some(s=>normalizeName(s.conference)===oldKey))throw new LeagueTemplateError(`Unknown conference "${oldName}".`);
 if(template.schools.some(s=>normalizeName(s.conference)===normalizeName(next))&&normalizeName(next)!==oldKey)throw new LeagueTemplateError(`The conference name "${next}" is already used.`);
 for(const school of template.schools)if(normalizeName(school.conference)===oldKey)school.conference=next;
 return {template,validation:validate(template)};
}
function realignConferences(template,count){
 const schools=[...template.schools].sort((a,b)=>a.id-b.id);
 const conferences=conferenceNames(schools,count,template.seed),size=SCHOOL_COUNT/count;
 const conferenceSizes=new Map(conferences.map(name=>[name,0])),remaining=[];
 for(const school of shuffle(schools,rngFor(`${template.seed}|membership-v${VERSION}`))){
  const sizeInDraft=conferenceSizes.get(school.conference);
  if(sizeInDraft!==undefined&&sizeInDraft<size)conferenceSizes.set(school.conference,sizeInDraft+1);
  else remaining.push(school);
 }
 for(const [conference,sizeInDraft] of conferenceSizes){
  for(const school of remaining.splice(0,size-sizeInDraft))school.conference=conference;
 }
 template.settings.conferenceCount=count;
 repairRivalriesInternal(template);
}
function updateSettings(value,field,nextValue){
 if(field==='name')return{template:{...clone(value),name:safeLeagueName(nextValue)},validation:null};
 if(field==='seed')return{template:{...clone(value),seed:normalizeSeed(nextValue)},validation:null};
 if(field==='conferenceGames'){
  const games=integerInput(nextValue);
  if(!CONFERENCE_GAMES.includes(games))throw new LeagueTemplateError('Conference games must be 7 or 8.');
  const template=clone(value);template.settings.conferenceGames=games;template.settings.nonConferenceGames=12-games;
  return{template,validation:validate(template)};
 }
 if(field==='conferenceCount'){
  const count=integerInput(nextValue);
  if(!CONFERENCE_COUNTS.includes(count))throw new LeagueTemplateError('Conference count must be 10 or 12.');
  const template=clone(value),regenerated=count!==integerInput(template.settings.conferenceCount);
  if(regenerated)realignConferences(template,count);
  return{template,validation:validate(template),regenerated};
 }
 throw new LeagueTemplateError(`League setting "${field}" is not editable.`);
}
function exportTemplate(value,pretty=true){
 const template=assertValid(value);
 return JSON.stringify(template,null,pretty?2:0);
}
const MAX_TEXT_LENGTH=512*1024;
function importTemplate(text){
 if(typeof text!=='string'||text.length>MAX_TEXT_LENGTH)throw new LeagueTemplateError('Choose a league template under 512 KB.');
 let parsed;
 try{parsed=JSON.parse(String(text??''))}catch(error){throw new LeagueTemplateError(`Template JSON is not valid: ${error.message}`)}
 return assertValid(parsed);
}
function download(value){
 if(typeof document==='undefined'||typeof Blob==='undefined'||!globalThis.URL?.createObjectURL)throw new LeagueTemplateError('Template download is unavailable in this environment. Copy the JSON from the template panel instead.');
 const text=exportTemplate(value),blob=new Blob([text],{type:'application/json'}),anchor=document.createElement('a');
 anchor.href=URL.createObjectURL(blob);anchor.download=`call-sheet-league-${normalizeSeed(value.seed).toLowerCase()}.json`;anchor.click();
 setTimeout(()=>URL.revokeObjectURL?.(anchor.href),1000);
 return text;
}
function renderDisabled(){
 return `<section class="league-creator league-creator--discover"><div><span>LEAGUE WORKSHOP</span><h2>Roll a new football world</h2><p>Shuffle all 120 schools, their talent, resources and conferences. Share the seed, or import a community template.</p></div><div class="league-discover-actions"><button type="button" data-league-enable>Randomize &amp; Customize League</button><button type="button" class="league-quiet" data-league-quick-file>Import League (.json)</button><input hidden type="file" accept="application/json,.json" id="leagueQuickImportFile"></div></section>`;
}
function renderEditor(template){
 const check=validate(template),current=check.template||{},settings=current.settings||SETTINGS;
 const schools=Array.isArray(current.schools)?current.schools.filter(s=>isRecord(s)&&Number.isInteger(s.id)&&typeof s.name==='string'&&typeof s.conference==='string'):[];
 const conferences=[...new Set(schools.map(s=>s.conference))].sort();
 const errors=check.ok?'':`<div class="league-errors" role="alert"><strong>Fix before generating</strong><ul>${check.errors.slice(0,8).map(error=>`<li>${escape(error)}</li>`).join('')}${check.errors.length>8?`<li>${check.errors.length-8} more validation issue${check.errors.length-8===1?'':'s'}.</li>`:''}</ul></div>`;
 const groups=conferences.map(conference=>{
  const members=schools.filter(s=>s.conference===conference).sort((a,b)=>a.name.localeCompare(b.name));
  const rows=members.map(school=>{
   const rivals=members.filter(s=>s.id!==school.id);
   const missingRival=!rivals.some(rival=>rival.id===school.rivalId&&rival.rivalId===school.id);
   const rivalPlaceholder=missingRival?'<option value="" selected disabled>Choose a rival</option>':'';
   return `<div class="league-school-row" data-league-school-row="${school.id}" style="--league-stripe:${/^#[0-9a-f]{6}$/i.test(school.primary)?school.primary:'#2b3d51'}">
    <label><span>School name</span><input type="text" maxlength="48" value="${escape(school.name)}" data-league-school="${school.id}" data-league-field="name"></label>
    <label><span>Primary</span><input type="color" value="${escape(school.primary)}" data-league-school="${school.id}" data-league-field="primary"></label>
    <label><span>Secondary</span><input type="color" value="${escape(school.secondary)}" data-league-school="${school.id}" data-league-field="secondary"></label>
    <label><span>Conference</span><select data-league-school="${school.id}" data-league-field="conference">${conferences.map(name=>`<option ${name===school.conference?'selected':''} value="${escape(name)}">${escape(name)}</option>`).join('')}</select></label>
    <label><span>Rival</span><select data-league-school="${school.id}" data-league-field="rivalId">${rivalPlaceholder}${rivals.map(rival=>`<option ${!missingRival&&rival.id===school.rivalId?'selected':''} value="${rival.id}">${escape(rival.name)}</option>`).join('')}</select></label>
   </div>`;
  }).join('');
  return `<details class="league-conference" data-conference-group="${escape(conference)}"><summary><span>${escape(conference)}</span><small>${members.length} schools</small></summary><div class="league-conference-body"><label class="league-conference-name"><span>Conference name</span><input type="text" maxlength="32" value="${escape(conference)}" data-league-conference="${escape(conference)}"></label><div class="league-school-list">${rows}</div></div></details>`;
 }).join('');
 const json=check.ok?exportTemplate(current):JSON.stringify(current,null,2);
 return `<section class="league-creator" data-league-editor><header class="league-creator-head"><div><span>RANDOMIZED UNIVERSE</span><h2>League Workshop</h2><p>Friends can play the same original world with this seed. Export a template to share your edits, too.</p></div><button type="button" class="league-quiet" data-league-skip>Use Standard League</button></header>
 <div class="league-control-grid"><label><span>League name</span><input id="leagueName" type="text" maxlength="48" value="${escape(current.name)}" data-league-setting="name"></label><label><span>Shareable seed</span><input id="leagueSeed" type="text" maxlength="48" value="${escape(current.seed)}"></label><label><span>Conferences</span><select id="leagueConferenceCount" data-league-setting="conferenceCount">${CONFERENCE_COUNTS.map(count=>`<option value="${count}" ${settings.conferenceCount===count?'selected':''}>${count} conferences · ${SCHOOL_COUNT/count} schools each</option>`).join('')}</select></label><label><span>Conference games</span><select id="leagueConferenceGames" data-league-setting="conferenceGames">${CONFERENCE_GAMES.map(count=>`<option value="${count}" ${settings.conferenceGames===count?'selected':''}>${count} games · ${12-count} nonconference</option>`).join('')}</select></label></div>
 <div class="league-toolbar"><button type="button" data-league-generate>Regenerate from seed</button><button type="button" data-league-export>Export template</button><button type="button" data-league-file>Import file</button><input hidden type="file" accept="application/json,.json" id="leagueImportFile"><span>${escape(check.ok?`${current.schools.length} schools · ${conferences.length} conferences · 16-team playoff`:'Validation required')}</span></div>${errors}
 <details class="league-template-io"><summary>Copy or paste a JSON template</summary><p>Paste a complete template to replace this draft. If validation fails, your draft stays intact.</p><textarea id="leagueTemplateJSON" aria-label="League template JSON" spellcheck="false">${escape(json)}</textarea><button type="button" data-league-import>Apply pasted template</button></details>
 <div class="league-find"><label><span>Find a school or conference</span><input type="search" id="leagueFind" placeholder="Search 120 schools" autocomplete="off"></label><span id="leagueMatches" role="status">120 schools</span></div>
 <div class="league-conferences">${groups}</div></section>`;
}
return Object.freeze({
 FORMAT,VERSION,SCHOOL_COUNT,MAX_TEXT_LENGTH,CONFERENCE_COUNTS,CONFERENCE_GAMES,DEFAULT_SETTINGS:Object.freeze({...SETTINGS}),LeagueTemplateError,
 createSeed,normalizeSeed,generateFromSeed,validate,assertValid,updateSchool,updateSettings,renameConference,repairRivalries(value){const template=clone(value);repairRivalriesInternal(template);return{template,validation:validate(template)}},
 exportTemplate,importTemplate,download,renderDisabled,renderEditor
});
})();
if(typeof globalThis!=='undefined')globalThis.DynastyLeagueCreator=DynastyLeagueCreator;
