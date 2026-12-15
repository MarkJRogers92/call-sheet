'use strict';
// Balance guards for the card battle (tuned with forks/call-sheet/tools/balance-report.js and sim-report.js):
// talent decides but never guarantees, game-day form is labeled, trick plays are once per game, checkdowns are
// occasional, and scoring stays in a realistic range.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const core=f=>require(path.join(__dirname,'../forks/call-sheet/core',f));
const B=core('battle.js'),Ro=core('roster.js'),D=core('data.js');
const P=['aerial','tempo','ground'];
function shifted(preset,d){const t=Ro.preset(preset);for(const side of ['off','def'])for(const p of Object.values(t.lineup[side]))for(const k of Object.keys(p.traits))p.traits[k]=Math.max(25,Math.min(99,p.traits[k]+d));for(const p of t.backfield||[])for(const k of Object.keys(p.traits))p.traits[k]=Math.max(25,Math.min(99,p.traits[k]+d));return t}
function winRate(gap,n){
  let w=0;
  for(let i=0;i<n;i++){const flip=i%2===1,s=shifted(P[i%3],gap/2),k=shifted(P[(i+1)%3],-gap/2),b=B.simulate({home:flip?k:s,away:flip?s:k,seed:`bal-${gap}-${i}`}),me=flip?'away':'home',them=flip?'home':'away';
    w+=b.game.score[me]>b.game.score[them]?1:b.game.score[me]===b.game.score[them]?.5:0}
  return w/n;
}

test('talent decides games but a big favorite can still lose',()=>{
  // A small talent edge needs a wider sample across matchups and home/away assignments.
  const small=winRate(4,240),big=winRate(12,80);
  assert.ok(small>.55&&small<.85,`4-point favorite wins ${small}`);
  assert.ok(big>.8&&big<.99,`12-point favorite wins ${big}: talent matters, upsets still happen`);
  assert.ok(big>small);
});

test('game-day form is seeded, small, and labeled on the duels when it matters',()=>{
  const a=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),seed:'form-1'}),b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),seed:'form-1'});
  assert.deepEqual(a.form,b.form);for(const v of Object.values(a.form))assert.ok(Math.abs(v)<=1);
  let labeled=0;
  for(let i=0;i<20&&!labeled;i++){const g=B.simulate({home:Ro.preset('aerial'),away:Ro.preset('ground'),seed:`form-label-${i}`});if(Object.values(g.form).some(v=>Math.abs(v)>=.15))labeled+=g.log.filter(e=>e.type==='snap'&&e.duels?.some(d=>(d.mods||[]).some(m=>/ (sharp|flat) today$/.test(m.src)))).length}
  assert.ok(labeled>0,'form shows up as a labeled edge');
});

test('trick plays are once per game per copy, across halftime',()=>{
  for(let i=0;i<20;i++){
    const t=Ro.preset('aerial'),deck=JSON.parse(JSON.stringify(D.DEFAULT_DECKS));deck.off.wrinkles.push('jet_reverse','jet_reverse');t.decks=deck;
    const b=B.simulate({home:t,away:Ro.preset('ground'),seed:`trick-${i}`});
    assert.ok(b.log.filter(e=>e.type==='snap'&&e.offSide==='home'&&e.play==='jet_reverse').length<=2);
  }
});

test('checkdowns stay occasional and scoring stays realistic',()=>{
  let pass=0,cd=0,pts=0,teams=0,att=0,comp=0;
  for(let i=0;i<90;i++){
    const b=B.simulate({home:Ro.preset(P[i%3]),away:Ro.preset(P[(i+1)%3]),seed:`real-${i}`});
    for(const e of b.log)if(e.type==='snap'&&e.duels&&D.PLAYS[e.play]?.pass&&!D.PLAYS[e.play]?.drill){pass++;if(/checks down/.test(e.text))cd++}
    for(const s of ['home','away']){pts+=b.game.score[s];teams++;att+=b.box[s].passAtt;comp+=b.box[s].comp}
  }
  assert.ok(cd/pass>.003&&cd/pass<.04,`checkdowns ${(cd/pass*100).toFixed(1)}% of passes`);
  assert.ok(pts/teams>22&&pts/teams<36,`points per team ${(pts/teams).toFixed(1)}`);
  assert.ok(comp/att>.58&&comp/att<.71,`completion ${(comp/att).toFixed(3)}`);
});

test('a delay before Jet Reverse stays in the timeline without counting a third copy',()=>{
  const home=Ro.preset('aerial');
  home.decks=structuredClone(D.DEFAULT_DECKS);
  home.decks.off.wrinkles.splice(0,2,'jet_reverse','jet_reverse');
  const b=B.create({home,away:Ro.preset('ground'),seed:'trick-6',user:'home',mode:'snap',control:'offense'});
  // Put the two copies in hand, then replay the three calls ourselves.
  // Coordinator preferences must not decide whether we encounter this flag.
  b.piles.home.off.wrinkle.draw.sort((a,c)=>Number(a==='jet_reverse')-Number(c==='jet_reverse'));
  require('../game-engine-v2').startGame(b.game);
  Object.assign(b.game,{possession:'home',down:1,distance:10,fieldPosition:35});
  B.advance(b);
  function call(cadence){
    b.rng=require('../rng').create(cadence).snapshot();
    B.submit(b,{type:'call',play:'jet_reverse',tactics:[]});
  }
  call('cadence-0');
  const before=structuredClone(b.hands.home);
  call('cadence-502'); // First draw lands in the engine's delay-of-game interval.
  assert.deepEqual(b.hands.home,before,'the flag returns the card and its Command');
  assert.equal(b.exhausted.home.length,1);
  call('cadence-1');
  const calls=b.log.filter(e=>e.offSide==='home'&&e.play==='jet_reverse');
  assert.deepEqual(calls.map(e=>e.type),['snap','penalty','snap']);
  const flag=calls[1];
  assert.equal(flag.penalty.dead,true);
  assert.equal(flag.side,'home');assert.equal(flag.yards,5);
  assert.match(flag.text,/Delay of game/);
  assert.equal(b.exhausted.home.filter(id=>id==='jet_reverse').length,2);
  assert.equal(b.log.some(e=>e.type==='snap'&&e.penalty?.dead),false);
  const saved=B.save(b);
  assert.equal(B.save(B.load(saved)),saved,'the complete battle round-trips through its JSON format');
});

test('equal-roster strategy decks stay competitive and keep pass/rush output balanced',()=>{
  const Pa=core('packs.js');
  const decks={
    power:{base:['inside_zone','outside_zone','quick_slant','power'],wrinkles:['pa_boot','pa_boot','deep_cross','deep_cross','vertical_shot','read_option','read_option','screen']},
    tempo:{base:['inside_zone','quick_slant','quick_out','stick'],wrinkles:['screen','screen','rpo_bubble','rpo_bubble','deep_cross','out_and_up','qb_draw','qb_draw']},
    air_raid:{base:['inside_zone','quick_slant','stick','vertical_shot'],wrinkles:['deep_cross','deep_cross','four_verts','vertical_shot','screen','pa_boot','out_and_up','rpo_bubble']},
    control:{base:null,wrinkles:null}
  };
  const makeTeam=id=>{const t=Ro.preset('control'),pb=Pa.newPlaybook();if(decks[id].base)pb.off.base=[...decks[id].base];if(decks[id].wrinkles)pb.off.wrinkles=[...decks[id].wrinkles];Pa.repairMinimum(pb);t.decks=Pa.decksOf(pb);return t};
  const ids=Object.keys(decks),wins=Object.fromEntries(ids.map(id=>[id,0])),games=Object.fromEntries(ids.map(id=>[id,0]));
  let passYds=0,rushYds=0,sides=0;
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    for(let s=0;s<4;s++){
      for(const flip of [false,true]){
        const hId=flip?ids[j]:ids[i],aId=flip?ids[i]:ids[j];
        const b=B.simulate({home:makeTeam(hId),away:makeTeam(aId),seed:`bal-arch-${i}-${j}-${s}`});
        games[hId]++;games[aId]++;
        if(b.game.score.home>b.game.score.away)wins[hId]++;
        else if(b.game.score.away>b.game.score.home)wins[aId]++;
        else{wins[hId]+=.5;wins[aId]+=.5}
        for(const side of ['home','away']){passYds+=b.box[side].passYds;rushYds+=b.box[side].rushYds;sides++}
      }
    }
  }
  for(const id of ids){
    const rate=wins[id]/games[id];
    assert.ok(rate>=.38&&rate<=.62,`${id} win rate ${(rate*100).toFixed(1)}% outside 38%-62%`);
  }
  assert.ok(rushYds/sides>=80,`rushing yards ${(rushYds/sides).toFixed(1)} too low`);
  assert.ok(passYds/sides<380,`passing yards ${(passYds/sides).toFixed(1)} too high`);
});
