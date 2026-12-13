'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../forks/call-sheet/core/data'),P=require('../forks/call-sheet/core/packs');
const B=require('../forks/call-sheet/core/battle'),R=require('../forks/call-sheet/core/resolver'),Ro=require('../forks/call-sheet/core/roster');
const calls=['guard_trap','texas_angle','mills_post','shovel_pass','palms','cone_x','double_a','peel_blitz'];

test('new calls drop in ordinary packs, bank and reload, then play a real snap without changing starter decks',()=>{
  const starter=P.newPlaybook(),found=new Map();
  for(let i=0;i<300&&found.size<calls.length;i++){
    const pack=P.openPack(starter,{seed:'new'+i,won:true});
    for(const {id} of pack.cards)if(calls.includes(id))found.set(id,pack);
  }
  assert.deepEqual([...found.keys()].sort(),[...calls].sort());
  for(const id of calls){
    const pb=P.newPlaybook(),side=P.cardDef(id).side,offense=side==='off';
    assert.ok(!pb[side].wrinkles.includes(id)&&!pb[side].base.includes(id));
    const key='card:field-'+id,offer=P.freezeGamePack(pb,found.get(id),{key});
    pb.gamePacks=[P.cleanGamePack(JSON.parse(JSON.stringify(offer)))];
    assert.equal(P.claimGamePack(pb,key,id).ok,true);
    assert.ok(pb[side].wrinkles.includes(id));
    if(offense)P.setOpeningScript(pb,id);else P.setBase(pb,'def',0,id);
    const home={...Ro.preset('ground'),decks:P.decksOf(pb)};
    const game=B.create({seed:offense?'script-0':'script-2',home,away:Ro.preset('aerial'),user:'home',mode:'snap'});
    B.advance(game);
    const b=B.load(B.save(game));
    assert.equal(b.pending.role,side);
    assert.ok(b.pending.options.plays.some(x=>x.id===id&&!x.blocked));
    const choice={type:'call',play:id,tactics:[],...(id==='mills_post'?{target:'SLOT'}:{})};
    const preview=B.preview(b,'home',choice);
    if(id==='mills_post')assert.equal(preview.snap.play.target,'SLOT');
    B.submit(b,choice);
    const snap=b.log.find(e=>e.type==='snap');
    assert.equal(offense?snap.play:snap.call,id);
    assert.equal(snap.duels.length,3);
    if(id==='mills_post'){
      assert.equal(snap.primaryTarget,'SLOT');
      assert.deepEqual(snap.duels[1].offRoles,['SLOT']);
      assert.equal(snap.duels[1].label,preview.snap.duels[1].label);
    }
  }
  assert.deepEqual(P.newPlaybook(),starter);
});

const off=Ro.preset('ground').lineup.off,def=Ro.preset('aerial').lineup.def;
const snap=(id,call,down=2,target)=>R.buildSnap({off,def,play:R.targetedPlay(D.PLAYS[id],target,off),call:D.CALLS[call],situation:{down,distance:10,field:30}});
const mod=(s,source)=>s.duels.flatMap(d=>d.mods).find(m=>source.test(m.src))?.v;
test('Mills Post changes its actual return and defender on the slot dig, with different answers to Palms and Cone X',()=>{
  const original=structuredClone(D.PLAYS.mills_post);
  const shot=snap('mills_post','cone_x'),dig=snap('mills_post','cone_x',2,'SLOT');
  assert.equal(mod(shot,/doubled X/),-2);assert.equal(mod(dig,/No safety help/),1);
  assert.deepEqual(shot.duels[1].defRoles,['BCB']);assert.deepEqual(dig.duels[1].defRoles,['NICKEL']);
  assert.ok(dig.play.results.explosive[0].yards[0]<shot.play.results.explosive[0].yards[0]);
  const slot=snap('mills_post','palms',2,'SLOT'),post=snap('mills_post','palms');
  assert.equal(mod(slot,/jumped the slot/),-1);assert.equal(mod(post,/jumped the slot/),undefined);
  assert.equal(mod(post,/split the safeties/),2);
  assert.throws(()=>R.targetedPlay(D.PLAYS.mills_post,'QB',off));
  assert.deepEqual(D.PLAYS.mills_post,original);
});

test('pressure, coverage and down determine the advertised matchups',()=>{
  assert.equal(mod(snap('guard_trap','double_a'),/trapped the rush/),2);
  assert.equal(mod(snap('guard_trap','palms'),/trapped the rush/),undefined);
  assert.equal(mod(snap('texas_angle','cone_x'),/turned outside/),1);
  assert.equal(mod(snap('texas_angle','peel_blitz'),/tracked the back/),-1);
  assert.equal(mod(snap('shovel_pass','double_a'),/tight end free/),1);
  assert.equal(mod(snap('shovel_pass','bear'),/inside lane filled/),-1);
  assert.equal(mod(snap('mills_post','double_a',2),/inside gaps/),undefined);
  assert.equal(mod(snap('mills_post','double_a',3),/inside gaps/),-1);
  const inside=D.COMBOS.find(c=>c.id==='rhythm_and_bruise');
  const quick={family:'quick',yards:5};
  assert.equal(inside.test({root:'guard_trap',results:[quick,quick]}),true);
  assert.equal(inside.test({root:'guard_trap',results:[quick]}),false);
});

test('every play has a chalk route and each new concept uses the same geometry on the field and in the deck',()=>{
  const window={CallSheet:{data:D}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../forks/call-sheet/slice/cards.js'),'utf8'),{window});
  const art=window.SliceCards;
  for(const card of Object.values(D.PLAYS))assert.ok(art.routeFor(card),card.id);
  for(const id of D.FIELD_CALLS.off){
    const play=D.PLAYS[id];
    assert.equal(art.routeFor(play),D.DIAGRAMS.routes[id]);
    for(const track of art.pairRoutes(play))assert.ok(art.diagram(id,'off').includes(track.d));
  }
  for(const id of D.FIELD_CALLS.def){
    const svg=art.diagram(id,'def');
    for(const [x,y] of D.DIAGRAMS.def[id])assert.ok(svg.includes('cx="'+x+'" cy="'+y+'"'));
    if(D.CALLS[id].pressure)assert.ok(svg.includes('stroke="#ffb03c"'));
  }
});
