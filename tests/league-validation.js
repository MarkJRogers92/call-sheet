const test=require('node:test'),assert=require('node:assert/strict');
require('../league-creator');
const L=globalThis.DynastyLeagueCreator;
const baseSchools=require('../schools-data');
globalThis.DynastySchools=baseSchools;
const sample=()=>L.generateFromSeed('WINTER',{baseSchools});
test('maximum-length seed survives a template round trip',()=>{
 const seed='A1'.repeat(24),world=L.generateFromSeed(seed,{baseSchools});
 assert.equal(L.importTemplate(L.exportTemplate(world)).seed,seed);
});
test('malformed imported schools and settings always produce a useful validation error',()=>{
 for(const mutate of [w=>w.schools[1]=null,w=>w.schools[0].lat=null,w=>w.schools[0].rivalId=true,w=>w.settings.conferenceCount='10abc']){
  const w=sample();mutate(w);
  const result=L.validate(w);assert.equal(result.ok,false);
  assert.throws(()=>L.importTemplate(JSON.stringify(w)),L.LeagueTemplateError);
 }
});
test('realigning a draft does not erase edited schools or reset ratings, colors or the custom league name',()=>{
 const world=sample(),s=world.schools[0];
 world.name='Awesome League';s.name='Woodland Park';s.primary='#1DFF80';s.resources=74;
 const draft=L.updateSettings(world,'conferenceCount','12').template;
 const next=draft.schools.find(x=>x.id===s.id);
 assert.equal(draft.name,world.name);for(const k of ['name','resources','primary'])assert.equal(next[k],s[k]);
 assert.equal(draft.settings.conferenceCount,12);assert.ok(L.validate(draft).ok);
});

test('import identifies malformed fields and keeps legitimate numeric select values working',()=>{
 const cases=[
  [w=>w.schools[1]=[], /School 2 must be an object/],
  [w=>w.schools[0].name={toString:null}, /School name must be text/],
  [w=>w.schools[0].resources='74', /resources must be a whole number/],
  [w=>w.schools[0].resources=[74], /resources must be a whole number/],
  [w=>w.schools[0].program_ceiling=w.schools[0].prestige-1, /program ceiling must be a whole number/],
  [w=>w.schools[0].lon='', /longitude must be a number/],
  [w=>w.schools[0].city={toString:null}, /city must be plain text/],
  [w=>w.schools[0].protectedRivalIds=[], /unsupported field "protectedRivalIds"/],
  [w=>delete w.settings.nonConferenceGames, /Nonconference games must equal 12 minus conference games/],
  [w=>delete w.settings, /League settings must be an object/],
  [w=>w.settings.conferenceGames=[8], /Conference games must be 7 or 8/],
  [w=>w.settings.schoolCount={toString:null}, /School count must remain 120/]
 ];
 for(const [mutate,message] of cases){
  const world=sample();
  mutate(world);
  assert.match(L.validate(world).errors.join(' '),message);
  assert.throws(()=>L.importTemplate(JSON.stringify(world)),{name:'LeagueTemplateError',message});
 }

 const world=sample();
 assert.throws(()=>L.updateSettings(world,'conferenceGames','7.5'),L.LeagueTemplateError);
 assert.throws(()=>L.updateSettings(world,'conferenceCount','12abc'),L.LeagueTemplateError);
 const updated=L.updateSettings(world,'conferenceGames','7');
 assert.equal(updated.template.settings.conferenceGames,7);
 assert.equal(updated.template.settings.nonConferenceGames,5);
 assert.ok(updated.validation.ok);

 const school=world.schools[0],rival=world.schools.find(s=>s.id!==school.id&&s.conference===school.conference);
 const paired=L.updateSchool(world,school.id,'rivalId',String(rival.id));
 assert.equal(paired.template.schools[0].rivalId,rival.id);
 assert.ok(paired.validation.ok);
});

test('an imported catalog can change conference counts with no dependency on the default catalog',()=>{
 let world=sample();
 world=L.renameConference(world,world.schools[0].conference,'COASTAL').template;
 world=L.updateSchool(world,2,'name','Hawthorne Institute').template;
 world.schools[1].lat=21.45;
 world.schools[1].lon=-153.18;
 world.schools[1].accent='#0987ab';
 world=L.importTemplate(L.exportTemplate(world));
 const original=L.exportTemplate(world);
 const catalog=globalThis.DynastySchools;
 const schoolDetails=({conference,rivalId,...school})=>school;
 try{
  delete globalThis.DynastySchools;
  const expanded=L.updateSettings(world,'conferenceCount','12');
  assert.ok(expanded.validation.ok,expanded.validation.errors.join(' '));
  assert.ok(expanded.template.schools.some(s=>s.conference==='COASTAL'));
  assert.deepEqual(expanded.template.schools.map(schoolDetails),world.schools.map(schoolDetails));
  assert.deepEqual(L.updateSettings(world,'conferenceCount','12').template,expanded.template);
  assert.equal(L.exportTemplate(world),original);
  assert.equal(L.updateSettings(expanded.template,'conferenceCount','12').regenerated,false);
  const reduced=L.updateSettings(expanded.template,'conferenceCount','10');
  assert.ok(reduced.validation.ok,reduced.validation.errors.join(' '));
  assert.deepEqual(reduced.template.schools.map(schoolDetails),world.schools.map(schoolDetails));
 }finally{globalThis.DynastySchools=catalog}
});

test('an incomplete conference move shows a disabled rival placeholder until the swap is finished',()=>{
 const world=sample(),school=world.schools[0],other=world.schools.find(s=>s.conference!==school.conference);
 const half=L.updateSchool(world,school.id,'conference',other.conference);
 assert.equal(half.validation.ok,false);
 assert.ok(half.template.schools.some(s=>s.rivalId===null));
 assert.match(L.renderEditor(half.template),/<option value="" selected disabled>Choose a rival<\/option>/);

 const complete=L.updateSchool(half.template,other.id,'conference',school.conference);
 assert.ok(complete.validation.ok);
 assert.doesNotMatch(L.renderEditor(complete.template),/Choose a rival/);
});
