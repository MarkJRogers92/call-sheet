'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle'),Ro=require('../forks/call-sheet/core/roster');
test('formation choice previews the actual people and deck calls that open or close',()=>{
 const b=B.create({home:Ro.preset('ground'),away:Ro.preset('aerial'),user:'home',mode:'snap',control:'offense',seed:'v50-formations'});B.advance(b);
 b.decks.home.off.wrinkles.push('four_verts');
 const options=B.groupingOptions(b,'home'),heavy=options.find(x=>x.id==='12'),spread=options.find(x=>x.id==='10');
 assert.equal(heavy.players.filter(p=>p.position==='TE').length,2);assert.equal(spread.players.filter(p=>p.position==='WR').length,4);
 assert.ok(heavy.players.every(p=>p.name&&p.position));assert.ok(spread.closed.includes('Power'));assert.ok(spread.closed.includes('PA Boot'));assert.match(heavy.detail,/second tight end/);assert.match(spread.detail,/fourth receiver/);
 const before=B.save(b);B.setGrouping(b,'home','12');const saved=B.load(B.save(b));assert.equal(saved.grouping.home,'12');assert.notEqual(B.save(saved),before);
});

const D=require('../forks/call-sheet/core/data'),P=require('../forks/call-sheet/core/packs'),F=require('../forks/call-sheet/core/formations');
function planned(){
 const home=Ro.preset('ground'),away=Ro.preset('aerial'),pb=P.newPlaybook();
 const plans=B.formationPlans(home,pb.off),spread=plans.find(x=>x.group==='10'),heavy=plans.find(x=>x.group==='12');
 assert.ok(!spread.calls.includes('power'));assert.ok(heavy.calls.includes('power'));
 const te=heavy.players.find(p=>p.id!==home.lineup.off.TE.id);
 const lead=spread.players.at(-1);
 pb.off.formations={'12':{play:'power',player:String(te.id)},'10':{play:'deep_cross',player:String(lead.id)}};
 home.decks=P.decksOf(pb);
 const b=B.create({home,away,user:'home',mode:'snap',control:'offense',seed:'v50-formations'});
 return {b,te,lead,pb,home};
}
test('a real depth player and an owned wrinkle occupy the chosen package without an extra copy or redraw',()=>{
 const {b,te,lead,pb}=planned();
 for(const play of ['deep_cross','power']){
  assert.equal(b.piles.home.off.wrinkle.draw.filter(x=>x===play).length,pb.off.wrinkles.filter(x=>x===play).length-1);
 }
 B.advance(b);
 const old=structuredClone({rng:b.rng,h:b.hands,p:b.piles,d:b.snap.def});
 for(const [mode,slot,play] of [['12',te,'power'],['10',lead,'deep_cross'],['12',te,'power']]){
  const req=B.setGrouping(b,'home',mode);
  assert.equal(b.teams.home.lineup.off.SLOT.id,slot.id);
  assert.deepEqual(req.options.plays.filter(p=>p.base).map(p=>p.id).slice(0,4),[...pb.off.base.slice(0,3),play]);
  assert.ok(!req.options.plays.some(p=>p.id===pb.off.base[3]&&p.base));
  assert.equal(new Set(Object.values(b.teams.home.lineup.off).map(p=>p.id)).size,Object.keys(b.teams.home.lineup.off).length);
  assert.deepEqual({rng:b.rng,h:b.hands,p:b.piles,d:b.snap.def},old);
 }
 const resumed=B.load(B.save(b));
 B.submit(resumed,{type:'call',play:'power',tactics:[]});
 const snap=resumed.log.find(e=>e.type==='snap'&&e.userCalled);
 assert.equal(snap.grouping,'12');assert.equal(B.snapLineup(resumed,snap,'off').SLOT.id,te.id);
});
test('injured depth leaves the original deck, opener and tactical pile intact',()=>{
 const {home,pb}=planned();
 home.packageDepth=home.packageDepth.filter(p=>p.pos!=='TE');
 home.decks.off.openingScript='deep_cross';
 const b=B.create({home,away:Ro.preset('aerial'),user:'home',mode:'snap',seed:'package-unavailable'});
 assert.equal(b.decks.home.off.formations?.['12'],undefined);
 assert.equal(b.piles.home.off.wrinkle.draw.length,pb.off.wrinkles.length);
 assert.deepEqual(b.decks.home.off.tactics,pb.off.tactics);
 assert.deepEqual(F.sanitize(pb.off,{'12':{play:'seal_block'},'10':{play:'constructor'}}),{});
});
test('a tired receiver rotates out, recovers, and can be kept on by the caller',()=>{
 const {b}=planned();B.advance(b);
 B.setGrouping(b,'home','11');
 const t=b.teams.home,starter=t.lineup.off.Z;
 b.workload[starter.id]=85;
 B.setGrouping(b,'home','11');
 assert.notEqual(t.lineup.off.Z.id,starter.id);
 b.holdReceivers={home:true};B.setGrouping(b,'home','11');
 assert.equal(t.lineup.off.Z.id,starter.id);
 b.holdReceivers.home=false;B.setGrouping(b,'home','11');
 B.submit(b,{type:'call',play:'inside_zone',tactics:[]});
 assert.ok(b.workload[starter.id]<85);
});
test('kickoff and resume never strip an unavailable assignment from the owned playbook',()=>{
 const {home,pb}=planned();
 home.packageDepth=home.packageDepth.filter(p=>p.pos!=='TE');
 const source=structuredClone(pb),decks=structuredClone(home.decks);
 const battle=B.create({home,away:Ro.preset('tempo'),user:'home',mode:'snap',seed:'short-depth'});
 assert.equal(battle.decks.home.off.formations['12'],undefined);
 const resumed=B.load(B.save(battle));
 assert.deepEqual(resumed.piles,battle.piles);
 assert.deepEqual(home.decks,decks);assert.deepEqual(pb,source);
});
