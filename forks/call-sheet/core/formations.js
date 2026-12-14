// One prepared call per personnel package. The fourth base slot is the wristband.
// The other three base calls, all tactics and the fallback playbook stay intact.
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./data.js'):root.CallSheet.data,node?require('./resolver.js'):root.CallSheet.resolver);
  if(node)module.exports=api;else root.CallSheet.formations=api;
})(typeof window==='object'?window:globalThis,function(D,R){
'use strict';
const groups=['11','10','12','21'];
const positions={'11':'WR','10':'WR','12':'TE','21':'RB'};
function validCall(deck,id){
  if(!D.canScriptOpener(deck,id)||deck.openingScript===id||deck.comboPlan?.play===id)return false;
  const c=D.PLAYS[id];return !c.setupPlay&&!c.maxDistance&&!c.quickKick;
}
function sanitize(deck,raw=deck.formations){
  const plans={},reserved=new Set();
  for(const group of groups){
    const item=raw?.[group];if(!item)continue;
    const plan={};
    if(typeof item.player==='string'&&item.player.length&&item.player.length<=128)plan.player=item.player;
    if(validCall(deck,item.play)&&!reserved.has(item.play)){
      plan.play=item.play;reserved.add(item.play);
    }
    if(plan.player||plan.play)plans[group]=plan;
  }
  return plans;
}
function candidates(team,group){
  const list=team.packageStarters||team.lineup.off;
  const skill=['SLOT','X','Z','TE'].map(k=>list[k]);
  const first=team.lineup.off.RB?.id;
  const pool=[...skill,...(team.packageDepth||[]),...(team.backfield||[])];
  return pool.filter((p,i)=>p&&p.pos===positions[group]&&p.id!==first&&pool.findIndex(q=>q?.id===p.id)===i);
}
function dress(team,group,lineup,plan,{workload={},rest=false,rotate=true,feature=null}={}){
  if(!lineup||rest)return lineup;
  const athlete=plan?.player&&candidates(team,group).find(p=>String(p.id)===plan.player);
  if(athlete&&lineup.SLOT?.pos===athlete.pos){
    const slot=Object.keys(lineup).find(k=>lineup[k]?.id===athlete.id);
    if(slot)lineup[slot]=lineup.SLOT;
    lineup.SLOT=athlete;
  }
  if(!rotate)return lineup;
  // Spell a worn receiver for one or more snaps. Rested players return
  // naturally as the workload falls. A featured player keeps his assignment.
  const used=new Set(Object.values(lineup).filter(Boolean).map(p=>p.id));
  for(const key of ['SLOT','Z','TE','X']){
    const p=lineup[key];if(!p||p.id===feature||!['TE','WR'].includes(p.pos))continue;
    const load=workload[p.id]||0,limit=20+(p.traits?.durability??50)/2;
    if(load<limit)continue;
    const sub=(team.packageDepth||[]).filter(q=>q.pos===p.pos&&!used.has(q.id)&&(workload[q.id]||0)+6<load)
      .sort((a,b)=>(workload[a.id]||0)-(workload[b.id]||0))[0];
    if(sub){used.add(sub.id);lineup[key]=sub}
  }
  return lineup;
}
function keepsFallback(deck,play,lineup){
  return [...deck.base.slice(0,3),play].some(id=>{
    const card=D.PLAYS[id];
    return card?.cost===0&&!card.needs&&!card.trick&&!card.maxDistance&&!card.fourthOnly&&!card.thirdOnly&&!R.playBlocked(card,lineup);
  });
}
function describe(team,deck,group,lineup){
  const plans=sanitize(deck),configured=plans[group]||{},players=candidates(team,group);
  const others=new Set(groups.filter(g=>g!==group).map(g=>plans[g]?.play));
  const off={...team.lineup.off,...lineup};
  const calls=!lineup?[]:[...new Set(deck.wrinkles)].filter(id=>
    validCall(deck,id)&&!others.has(id)&&!R.playBlocked(D.PLAYS[id],off)&&keepsFallback(deck,id,off));
  return {group,available:!!lineup,players,calls,configured,lineup,
    active:calls.includes(configured.play)?configured.play:null,
    player:players.find(p=>String(p.id)===configured.player)?.id??null};
}
// Reserve one physical copy outside the draw pile. A missing package costs
// nothing, and the original collection is never changed by a kickoff.
function install(team,deck,lineupFor){
  const plans=sanitize(deck),draw=[...deck.wrinkles],prepared={};
  for(const group of groups){
    if(!plans[group])continue;
    const spec=describe(team,deck,group,lineupFor(group));
    if(!spec.available)continue;
    const plan={};
    if(spec.active&&draw.length>3){plan.play=spec.active;draw.splice(draw.indexOf(plan.play),1)}
    if(spec.player!=null)plan.player=String(spec.player);
    if(plan.play||plan.player)prepared[group]=plan;
  }
  if(Object.keys(prepared).length)deck.formations=prepared;else delete deck.formations;
  return {...deck,wrinkles:draw};
}
function baseFor(deck,group,lineup,sit){
  const id=deck.formations?.[group]?.play;
  if(!id||!validCall(deck,id)||R.playBlocked(D.PLAYS[id],lineup,sit)||!keepsFallback(deck,id,lineup))return deck.base;
  return [...deck.base.slice(0,3),id];
}
return {groups,positions,sanitize,candidates,dress,describe,install,baseFor};
});
