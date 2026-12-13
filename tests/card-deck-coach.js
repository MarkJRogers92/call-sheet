'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('../forks/call-sheet/core/data'),P=require('../forks/call-sheet/core/packs');
const R=require('../forks/call-sheet/core/resolver'),Ro=require('../forks/call-sheet/core/roster');
global.CallSheet={data:D,packs:P,resolver:R};
require('../forks/call-sheet/core/playbook-ui');
const U=global.CallSheet.playbookUI,lineup=Ro.preset('ground').lineup;
function trial(pb,side,o){
  return {...pb,[side]:o.deck,reserve:{...pb.reserve,[side]:{...pb.reserve[side],wrinkles:o.reserve}}};
}
function inventory(pb,side){
  return [...pb[side].base,...pb[side].wrinkles,...pb.reserve[side].wrinkles].sort();
}

test('a starter deck can promote an owned play without needing an unlock or overwriting the saved book',()=>{
  const pb=P.newPlaybook(),before=structuredClone(pb);
  for(const side of ['off','def']){
    const swaps=U.playSwaps(pb,side,lineup);
    assert.ok(swaps.length);
    for(const o of swaps){
      const next=trial(pb,side,o);
      assert.ok(o.base&&o.deck.base.includes(o.add));
      assert.equal(new Set(o.deck.base).size,4);assert.ok(o.deck.base.some(P.freeBaseCall));
      assert.deepEqual(inventory(next,side),inventory(pb,side));
      assert.equal(U.firstHandChance(next,side,o.add,lineup),1);
      assert.ok(U.firstHandChance(next,side,o.remove,lineup)<1);
    }
  }
  assert.deepEqual(pb,before);
});

test('a missing family takes priority and exchanging at both limits preserves every duplicate',()=>{
  const pb=P.newPlaybook();pb.capacity.wrinkles=12;
  pb.off.wrinkles=Array(6).fill('power').concat(Array(6).fill('screen'));
  pb.reserve.off.wrinkles=Array(499).fill('draw').concat('deep_cross');
  const before=structuredClone(pb);
  const o=U.playSwaps(pb,'off',lineup)[0],next=trial(pb,'off',o);
  assert.equal(o.add,'deep_cross');assert.equal(o.base,false);assert.match(o.reason,/lack deep passes/);
  assert.equal(o.reserve.length,500);assert.equal(o.deck.wrinkles.length,12);
  assert.deepEqual(inventory(pb,'off'),inventory(next,'off'));
  assert.equal(U.firstHandChance(pb,'off',o.add),0);
  assert.equal(U.firstHandChance(next,'off',o.add),.25);
  assert.deepEqual(pb,before);
});

test('a defensive swap can answer a gap or target recorded third-down film',()=>{
  const pb=P.newPlaybook();
  const film={name:'State',counts:{bad_id:12,screen:1,deep_cross:5,power:-1}};
  const first=U.playSwaps(pb,'def',lineup,film)[0];
  assert.ok(D.CALLS[first.add].counters.includes('deep'));
  assert.match(first.reason,/State ran Deep Cross 5 times/);
  pb.def.base=['cover1','run_fit','bear','cover3'];
  pb.def.wrinkles=['robber','robber','sim_pressure','sim_pressure','corner_blitz','corner_blitz'];
  pb.reserve.def.wrinkles=['two_high','man_free','zone_blitz'];
  const answer=U.playSwaps(pb,'def',lineup,film)[0];
  assert.equal(answer.add,'two_high');assert.match(answer.reason,/no counter for deep passes/);
  assert.ok(answer.deck.wrinkles.includes('robber'),'retains a misdirection counter');
  assert.equal(U.playSwaps(pb,'def',lineup,{counts:{power:-1}}).some(o=>o.reason.includes('recorded')),false);
});

test('personnel, free calls, protected openers, combo payoffs and the last setup stay legal',()=>{
  const pb=P.newPlaybook();
  pb.off.base=['inside_zone','read_option','power','pa_boot'];
  pb.off.wrinkles=['quick_slant','vertical_shot','deep_cross','deep_cross','screen','out_and_up'];
  pb.reserve.off.wrinkles=['triple_option','four_verts','fake_punt','hook_ladder','unknown','bear'];
  P.setOpeningScript(pb,'screen');P.setComboPlan(pb,'off',{id:'sell_the_slant',play:'deep_cross'});
  const before=structuredClone(pb),swaps=U.playSwaps(pb,'off',lineup);
  assert.ok(swaps.some(o=>o.add==='four_verts'));
  for(const o of swaps){
    assert.ok(!['triple_option','fake_punt','hook_ladder','unknown','bear','screen','deep_cross'].includes(o.add));
    assert.ok(o.deck.base.some(P.freeBaseCall));
    assert.ok(D.validComboPlan(o.deck,'off',pb.off.comboPlan));
    assert.ok(D.canScriptOpener(o.deck,'screen'));
  }
  assert.deepEqual(pb,before);
});

test('card diagrams show defensive coverage and rushers instead of an offensive route',()=>{
  const zone=U.diagramSVG('cover3'),rush=U.diagramSVG('cover0');
  assert.match(zone,/cx="20" cy="9"/);
  assert.match(rush,/class="cs-route" pathLength="1" d="M30 22 L42 35"/);
  assert.doesNotMatch(zone,/class="cs-route"/);
  assert.match(U.diagramSVG('deep_cross'),/class="cs-route"/);
  assert.equal((U.diagramSVG('four_verts').match(/class="cs-route"/g)||[]).length,4);
});

test('photographic play art varies by call and never changes the deck or its draw sequence',()=>{
  for(const hand of [['inside_zone','inside_zone_plus','fake_punt'],['cover3','two_high','cover4_match'],['stick','quick_slant','quick_out']]){
    const seen=new Set(),cards=hand.map(id=>D.PLAYS[id]||D.CALLS[id]),before=JSON.stringify(cards);
    const art=cards.map(card=>U.callArtHTML(card,U.diagramSVG(card.id,card),seen));
    assert.equal(seen.size,3);
    for(const html of art){
      assert.match(html,/class="cs-film"/);
      assert.match(html,/class="cs-face-diagram"/);
      assert.doesNotMatch(html,/NaN|undefined/);
    }
    assert.equal(JSON.stringify(cards),before);
  }
});
