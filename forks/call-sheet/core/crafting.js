// Reserve-only recipes produce a single sidegrade. A crafted variation shares
// the root concept's setup tags, but never grants or replaces a mastery branch.
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const deps=node?[require('./data.js'),require('./packs.js'),require('./evolution.js')]:[root.CallSheet.data,root.CallSheet.packs,root.CallSheet.evolution];
 const api=factory(...deps);if(node)module.exports=api;else root.CallSheet.crafting=api;
})(typeof window==='object'?window:globalThis,function(D,P,E){
'use strict';
const RECIPES=[];
function recipe(base,tactic,id,name,tradeoff,apply){
 const parent=P.cardDef(base),side=parent.side;
 const output=JSON.parse(JSON.stringify(parent));
 Object.assign(output,{id,name,text:tradeoff,crafted:true,craftRoot:base});
 apply(output);
 const catalog=side==='off'?D.PLAYS:D.CALLS;
 catalog[id]=output;D.RARITY[id]='common';
 const inputs=[{side,pile:'wrinkles',id:base},{side,pile:'tactics',id:tactic}];
 RECIPES.push({id,name,inputs,output:id,tradeoff,side});
}
recipe('power','seal_block','pin_pull','Pin & Pull',
 'Extra help at the edge. The first block gains 1, but the finish loses 1 without the lead blocker.',card=>{
  card.duels.G.bias++;card.duels.F.bias--;card.evolvedFrom='power';
});
recipe('pa_boot','motion','pa_return','Return Boot',
 'Late motion adds 1 to the read against pressure and 1 to the finish. The longer fake costs 1 on protection.',card=>{
  card.duels.G.bias--;card.duels.F.bias++;card.evolvedFrom='pa_boot';
  card.matchups=[...(card.matchups||[]),{when:'pressure',duel:'K',v:1,src:'Return motion'}];
});
recipe('zone_pressure','spy','bluff_drop','Bluff & Drop',
 'Show pressure and drop into zone. Counters quick passes instead of deep routes. No extra rusher.',card=>{
  Object.assign(card,{counters:['quick'],pressure:0,family:'zone',look:{pressureShown:true},evolvedFrom:'zone_pressure'});
});
function reasonFor(pb,recipe){
 const {inputs,output,side}=recipe,reserve=pb?.reserve?.[side],deck=pb?.[side];
 if(!deck||!reserve)return 'Move spare copies into your collection first.';
 const protectedId=id=>{
  const c=P.cardDef(id);
  return !c||D.rarityOf(id)!=='common'||c.signature||c.crafted||c.evolvedFrom||c.upgradeOf||pb.finishes?.[id]||pb.programCards?.includes(id)||pb.borrowed?.some(row=>row.id===id);
 };
 if(inputs.some(i=>protectedId(i.id)))return 'Special, finished and borrowed copies stay protected.';
 if([...(reserve.wrinkles||[]),...(deck.base||[]),...(deck.wrinkles||[])].includes(output))return 'Already in your collection or deck.';
 if(inputs.some(i=>!reserve[i.pile]?.includes(i.id)))return 'Move each ingredient to your collection first.';
 if((reserve.wrinkles?.length||0)>500)return 'Make room in the collection first.';
 return null;
}
function preview(pb){
 return RECIPES.map(recipe=>{
  const reason=reasonFor(pb,recipe),c=P.cardDef(recipe.output),progress=E.progress(pb,recipe.inputs[0].id);
  return {recipe,available:!reason,reason,output:{id:c.id,name:c.name,cost:c.cost},progress};
 });
}
function craft(pb,id){
 const recipe=RECIPES.find(r=>r.id===id);
 if(!recipe)throw new Error('Choose a known sidegrade recipe.');
 const reason=reasonFor(pb,recipe);
 if(reason)throw new Error(reason);
 const reserve=pb.reserve[recipe.side];
 for(const input of recipe.inputs){const pile=reserve[input.pile];pile.splice(pile.indexOf(input.id),1)}
 reserve.wrinkles.push(recipe.output);
 (pb.history??=[]).push({id:recipe.output,kind:'crafted',recipe:id,inputs:recipe.inputs.map(i=>i.id)});
 return {recipe,card:P.cardDef(recipe.output)};
}
return {RECIPES,preview,craft};
});
