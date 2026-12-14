const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
vm.runInThisContext(fs.readFileSync(path.join(root,'league-creator.js'),'utf8'),{filename:'league-creator.js'});
const League=globalThis.DynastyLeagueCreator;
const baseSchools=require('../schools-data.js');
const {loadEngine}=require('../tools/harness');

function clone(value){return JSON.parse(JSON.stringify(value))}
function copy(template){return clone(template)}
function talentFingerprint(universe){
 return universe.teams.map(team=>({
  name:team.name,conference:team.conference,
  roster:team.roster.map(player=>[player.id,player.portraitSeed,player.name,player.pos,player.style,player.trueNow,player.upside,player.year,player.speed,player.power,player.technique,player.iq])
 }));
}
async function newEngine(seed,template){
 const e=loadEngine({seed});
 await e.loadSchools();
 e.setUserTeam(template.schools[0].name);
 e.createNewDynasty('dynasty',{seed:template.seed,schools:template.schools,league:template});
 return e;
}

test('shareable seeds reproduce the complete fictional league template',()=>{
 const first=League.generateFromSeed('cs-test-2027',{baseSchools});
 const second=League.generateFromSeed('CS-TEST-2027',{baseSchools});
 assert.deepEqual(first,second,'the same normalized seed must produce the same template');
 assert.equal(first.schools.length,League.SCHOOL_COUNT);
 assert.equal(new Set(first.schools.map(school=>school.conference)).size,10);
 assert.ok(first.schools.every(school=>new Set(first.schools.filter(s=>s.conference===school.conference)).size===12));
 assert.ok(first.schools.every(school=>school.rivalId&&school.primary&&school.secondary));
 assert.match(first.seed,/^CS-TEST-2027$/);
 const changed=League.generateFromSeed('CS-TEST-2028',{baseSchools});
 assert.notDeepEqual(first.schools.map(s=>[s.prestige,s.resources,s.conference]),changed.schools.map(s=>[s.prestige,s.resources,s.conference]));
});

test('validated JSON export and import round-trip without changing the template',()=>{
 const template=League.generateFromSeed('CS-EXPORT-2027',{baseSchools,conferenceCount:12,conferenceGames:7});
 const before=copy(template),json=League.exportTemplate(template),imported=League.importTemplate(json);
 assert.deepEqual(imported,before);
 assert.deepEqual(template,before,'export cannot mutate the live draft');
 assert.equal(imported.settings.conferenceCount,12);
 assert.equal(imported.settings.conferenceGames,7);
 assert.equal(imported.settings.nonConferenceGames,5);
 assert.ok(imported.schools.every(school=>school.conference&&school.rivalId));
});

test('browser school edits enforce safe unique names and reciprocal same-conference rivals',()=>{
 const template=League.generateFromSeed('CS-EDIT-2027',{baseSchools});
 const first=template.schools[0];
 const renamed=League.updateSchool(template,first.id,'name','Riverview Experimental Academy').template;
 assert.equal(renamed.schools[0].name,'Riverview Experimental Academy');
 assert.equal(template.schools[0].name,first.name,'editing works on an isolated copy');
 const sameConference=renamed.schools.find(school=>school.id!==first.id&&school.conference===first.conference);
 const paired=League.updateSchool(renamed,first.id,'rivalId',sameConference.id).template;
 assert.equal(paired.schools.find(school=>school.id===first.id).rivalId,sameConference.id);
 assert.equal(paired.schools.find(school=>school.id===sameConference.id).rivalId,first.id,'the other side is automatically reciprocal');
 assert.equal(League.validate(paired).ok,true);

 const before=copy(template),duplicate=template.schools.find(school=>school.id!==first.id).name;
 assert.throws(()=>League.updateSchool(template,first.id,'name',duplicate),/already used/i);
 assert.deepEqual(template,before,'a rejected edit must leave the input untouched');
 assert.throws(()=>League.updateSchool(template,first.id,'primary','red'),/six-digit hex color/i);
 assert.deepEqual(template,before);
 assert.throws(()=>League.updateSchool(template,first.id,'conference','Not A Conference'),/Unknown conference/i);
 assert.deepEqual(template,before);
});

test('conference moves can be completed as a balanced swap before generation',()=>{
 const template=League.generateFromSeed('CS-CONFERENCE-2027',{baseSchools});
 const conferences=[...new Set(template.schools.map(school=>school.conference))];
 const a=template.schools.find(school=>school.conference===conferences[0]);
 const b=template.schools.find(school=>school.conference===conferences[1]);
 const half=League.updateSchool(template,a.id,'conference',b.conference);
 assert.equal(half.validation.ok,false,'one half of an unequal swap is deliberately visible as invalid');
 assert.match(half.validation.errors.join(' '),/must have exactly 12/);
 const complete=League.updateSchool(half.template,b.id,'conference',a.conference);
 assert.equal(complete.validation.ok,true,complete.validation.errors.join(' '));
 assert.equal(new Set(complete.template.schools.filter(school=>school.conference===a.conference)).size,12);
 assert.ok(complete.template.schools.every(school=>school.rivalId));
 const renamed=League.renameConference(complete.template,a.conference,'Great Northern Circuit').template;
 assert.ok(renamed.schools.filter(school=>school.conference==='Great Northern Circuit').length===12);
 assert.equal(League.validate(renamed).ok,true);
});

test('invalid imports fail with an actionable error and never mutate the draft',()=>{
 const template=League.generateFromSeed('CS-REJECT-2027',{baseSchools}),before=copy(template);
 const badName=copy(template);badName.schools[1].name='<script>alert(1)</script>';
 assert.throws(()=>League.importTemplate(JSON.stringify(badName)),/cannot contain.*angle brackets|plain school-name punctuation/i);
 const badRival=copy(template);badRival.schools[0].rivalId=99999;
 assert.throws(()=>League.importTemplate(JSON.stringify(badRival)),/missing rival id 99999/i);
 const badCount=copy(template);badCount.settings.conferenceCount=11;
 assert.throws(()=>League.importTemplate(JSON.stringify(badCount)),/Conference count must be 10 or 12/i);
 assert.throws(()=>League.importTemplate('{not json'),/Template JSON is not valid/i);
 assert.deepEqual(template,before);
 assert.equal(League.validate(template).ok,true);
});

test('custom catalogs generate legal 10- and 12-conference schedules without touching source schools',async()=>{
 const sourceBefore=clone(baseSchools);
 for(const [conferenceCount,conferenceGames]of [[10,8],[12,8],[10,7],[12,7]]){
  const seed=`CS-SCHEDULE-${conferenceCount}-${conferenceGames}`;
  const template=League.generateFromSeed(seed,{baseSchools,conferenceCount,conferenceGames});
  const templateBefore=copy(template);
  const e=await newEngine(1200+conferenceCount+conferenceGames,template);
  const problems=e.validateSchedule(e.universe);
  assert.deepEqual(problems,[],`${conferenceCount}/${conferenceGames}: ${problems.slice(0,3).join(' / ')}`);
  assert.equal(e.universe.schedule.length,12);
  assert.equal(new Set(e.universe.teams.map(team=>team.conference)).size,conferenceCount);
  assert.equal(e.universe.teams[0].primary,template.schools[0].primary,'custom colors survive universe creation');
  assert.equal(e.universe.teams[0].secondary,template.schools[0].secondary);
  for(const team of e.universe.teams){
   assert.equal(team.schedule.length,12);
   assert.equal(team.schedule.filter(game=>game.conf).length,conferenceGames);
   assert.ok(team.schedule.filter(game=>game.home===team.name).length>=5);
   assert.ok(team.schedule.filter(game=>game.home===team.name).length<=7);
   const rival=e.universe.teams.find(other=>other.id===team.protectedRivalIds?.[0]);
   assert.ok(rival,'every custom school keeps its chosen protected rival');
   assert.equal(rival.conference,team.conference);
   assert.ok(team.schedule.some(game=>game.home===rival.name||game.away===rival.name));
  }
  assert.deepEqual(baseSchools,sourceBefore,'creating a custom universe must not mutate DynastySchools');
  assert.deepEqual(template,templateBefore,'the candidate universe must not mutate its league template');
  assert.ok(e.schools.every(school=>!/^#/.test(school.primary||'')),'source templates do not receive generated colors');
 }
});

test('the same seed reproduces initial talent while different leagues remain isolated',async()=>{
 const template=League.generateFromSeed('CS-TALENT-2027',{baseSchools});
 const first=await newEngine(7781,template),second=await newEngine(9843,template);
 assert.deepEqual(talentFingerprint(first.universe),talentFingerprint(second.universe));
 assert.ok(first.universe.league&&first.universe.league!==first.universe.leagueTemplate);
 const otherTemplate=League.generateFromSeed('CS-TALENT-OTHER',{baseSchools});
 const other=await newEngine(7782,otherTemplate);
 assert.notDeepEqual(talentFingerprint(first.universe),talentFingerprint(other.universe));
 assert.notEqual(first.universe,other.universe);
 assert.notEqual(first.universe.leagueTemplate.seed,other.universe.leagueTemplate.seed);
});

test('a 12-conference custom league produces a legal 16-team postseason field',async()=>{
 const template=League.generateFromSeed('CS-POSTSEASON-2027',{baseSchools,conferenceCount:12});
 const e=await newEngine(8891,template);
 const conferences=[...new Set(e.universe.teams.map(team=>team.conference))];
 assert.equal(conferences.length,12);
 e.universe.confChamps=conferences.map(conference=>e.universe.teams.find(team=>team.conference===conference).id);
 const field=e.freezePlayoffField();
 assert.equal(field.length,16);
 assert.equal(new Set(field.map(team=>team.id)).size,16);
 assert.ok(e.universe.confChamps.every(id=>field.some(team=>team.id===id)),'every conference champion remains in the field');
 assert.equal(e.universe.playoffFieldUnavailable,false);
});

test('the optional setup exposes the workshop and a clear skip path',()=>{
 const template=League.generateFromSeed('CS-UI-2027',{baseSchools});
 const disabled=League.renderDisabled(),editor=League.renderEditor(template),setupSource=fs.readFileSync(path.join(root,'new-dynasty-setup.js'),'utf8');
 assert.match(disabled,/data-league-enable/);
 assert.match(disabled,/Customize League/);
 assert.match(editor,/data-league-skip/);
 assert.match(editor,/Use Standard League/);
 assert.match(editor,/data-league-generate/);
 assert.match(editor,/data-league-export/);
 assert.match(editor,/data-league-import/);
 assert.equal((editor.match(/data-league-school-row=/g)||[]).length,120);
 assert.match(setupSource,/DynastyLeagueCreator\.renderEditor\(league\)/);
 assert.match(setupSource,/createNewDynasty\([^;]+schools:leagueSchools,league/);
});
