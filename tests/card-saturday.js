'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');
async function setup(){
 const e=loadEngine({seed:4411,fullRuntime:true});
 await e.loadSchools();e.setUserTeam('Chicago Metropolitan');e.initUniverse();
 const cg=globalThis.DynastyCardGameDay,u=e.universe;
 cg.enable();u.phase='regular';
 return{cg,e,u};
}
test('specialty calls cost two distinct weekly practice slots and stay in collection until equipped',async()=>{
 const {cg,e,u}=await setup();
 const ids=cg.fieldStudies().map(x=>x.id);
 assert.equal(ids.length,8);
 const first=ids[0];
 assert.equal(cg.setInstallFocus(first),first);
 cg.installWeek();cg.installWeek();
 assert.equal(cg.fieldStudies().find(x=>x.id===first).started,true);
 u.callSheet=JSON.parse(JSON.stringify(u.callSheet));
 e.normalizeCallSheet(u);
 assert.equal(u.callSheet.installFocus,first);
 assert.deepEqual(u.callSheet.fieldStudy.progress,[first]);
 const pb=u.callSheet.playbook,active=JSON.stringify(pb.off);
 assert.equal(cg.setInstallFocus('inside_zone'),'inside_zone');
 u.week++;const before=pb.mastery.inside_zone||0;cg.installWeek();
 assert.equal(pb.mastery.inside_zone,before+6);
 assert.ok(cg.fieldStudies().find(x=>x.id===first).started);
 assert.equal(cg.setInstallFocus(first),first);
 u.week++;cg.installWeek();
 assert.equal(pb.reserve.off.wrinkles.filter(id=>id===first).length,1);
 assert.equal(JSON.stringify(pb.off),active);
 assert.equal(cg.setInstallFocus(first),null);
 assert.equal(cg.fieldStudies().length,7);
 assert.equal(u.callSheet.lastInstallPayoff.study,2);
});
test('packs, capacity and disabled training cannot silently add specialty copies',async()=>{
 const {cg,u}=await setup();
 const pb=u.callSheet.playbook;
 cg.setInstallFocus('palms');cg.installWeek();
 globalThis.CallSheet.packs.grantCard(pb,'palms',{inDeck:false});
 u.week++;cg.installWeek();
 assert.equal(pb.reserve.def.wrinkles.filter(id=>id==='palms').length,1);
 assert.equal(u.callSheet.installFocus,null);
 pb.reserve.def.wrinkles=Array(500).fill('palms');
 assert.equal(cg.setInstallFocus('double_a'),null);
 cg.setIntegration('card-upgrades',false);
 assert.equal(cg.setInstallFocus('guard_trap'),null);
 assert.deepEqual(cg.fieldStudies(),[]);
});
test('an equipped specialty call can still train to clear film wear',async()=>{
 const {cg,u}=await setup(),meta=u.callSheet;
 meta.playbook.off.wrinkles.push('guard_trap');
 meta.filmLog=[{year:u.year,week:u.week,plays:{guard_trap:31}}];
 assert.equal(cg.setInstallFocus('guard_trap'),'guard_trap');
 cg.installWeek();
 assert.equal(meta.filmLog[0].plays.guard_trap,0);
 assert.equal(meta.lastInstallPayoff.clearedWear,true);
 assert.equal(meta.installFocus,null);
});
