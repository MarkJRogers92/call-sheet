'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {makeProgramHeritage}=require('../program-heritage');
const {loadEngine}=require('../tools/harness');
const V=require('../venue-panorama.js');
const {battleTeam}=require('../forks/call-sheet/core/adapter.js');

test('a preview is free of side effects and invalid kits cannot partly change a school',()=>{
 const t={id:1,name:'Harbor State',primary:'#133333'},u={teams:[t]},H=makeProgramHeritage({getUniverse:()=>u});
 assert.equal(H.colorsFor(1),null);
 const before=JSON.stringify(t);
 const input={stadium:'The Landing',code:'hbr',helmet:'trim',stripe:'double',crowd:'sections',primary:'#892002',secondary:'#ffeeaf'};
 assert.equal(H.design(t,input).value.code,'HBR');
 for(const bad of [{stadium:'<b>Bad</b>'},{primary:'yellow"'},{helmet:'unlisted'},{crowd:'test'},{code:'AAAAB'}])assert.equal(H.apply(t,{...input,...bad}).ok,false);
 assert.equal(JSON.stringify(t),before);
 assert.equal(H.apply(t,input).ok,true);
 assert.deepEqual(H.colorsFor(1),['#892002','#ffeeaf',null]);assert.equal(H.colorsFor(2),null);
 assert.equal(H.read(JSON.parse(JSON.stringify(t))).stadium,input.stadium);
 assert.equal(H.venue(t).crowd,'sections');
 const home=V.snapshot(t,{...H.venue(t),week:3}),road=V.snapshot(t,{...H.venue(t),week:3,neutral:true});
 assert.match(V.render(home),/>HBR<\/text>/);
 assert.doesNotMatch(V.render(road),/>HBR<\/text>/);
 assert.notEqual(V.render({...home,prefix:'t'}),V.render({...home,prefix:'t',crowd:'whiteout'}));
 assert.notEqual(V.render({...home,prefix:'t'}),V.render({...home,prefix:'t',crowd:'school'}));
});

test('title pennants honor the winner at the time even if the name changes hands',()=>{
 const t={id:7,name:'Redwood'},u={teams:[t],history:[
  {type:'season',year:2031,champion:'Old Home',championId:7},
  {type:'season',year:2030,champion:'Old Home',records:[{name:'Old Home',schoolId:7}]},
  {type:'season',year:2029,champion:'Redwood',records:[{name:'Redwood',schoolId:9}]}
 ]};
 const H=makeProgramHeritage({getUniverse:()=>u,traditions:()=>[{name:'The Fortress',key:'fortress',detail:'11 straight home wins'}]});
 const before=JSON.stringify(u);
 assert.deepEqual(H.honors(t).titles,[2031,2030]);
 assert.equal(H.venue(t).pennants,2);
 assert.equal(H.venue(t).traditions,1);assert.equal(JSON.stringify(u),before);
});

test('conference hardware alone never grants a national coaching milestone',async()=>{
 const e=loadEngine({seed:52006,fullRuntime:true});await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const u=e.universe,t=e.T('Chicago Metropolitan'),other=u.teams.find(x=>x.id!==t.id);
 t.w=12;t.l=1;t.champ=true;u.confChamps=[t.id];u.champion=other.name;
 const r=e.reviewControlledProgram(t);
 assert.equal(r.champ,false);assert.equal(r.confChamp,true);
 assert.equal(u.milestones?.['national-title'],undefined);
 u.year++;t.champ=false;u.confChamps=[other.id];u.champion=t.name;
 const won=e.reviewControlledProgram(t);
 assert.equal(won.champ,true);assert.equal(won.confChamp,false);
 assert.ok(u.milestones['national-title']);
 const H=globalThis.DynastyHeritage;
 const player=t.roster[0],identity=player.portraitSeed;
 H.apply(t,{primary:'#b0233a',secondary:'#d399e0',helmet:'white',stripe:'clean',code:'LAKE'});
 const battle=battleTeam(t);
 assert.equal(battle.short,'LAKE');assert.deepEqual(battle.colors,['#b0233a','#d399e0']);
 assert.deepEqual(battle.uniform,{helmet:'white',stripe:'clean'});
 assert.equal(player.portraitSeed,identity);
});
