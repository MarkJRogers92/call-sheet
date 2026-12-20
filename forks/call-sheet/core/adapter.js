// Call Sheet ⇄ Dynasty Lab adapter.
// Reads a real Dynasty Lab team (roster + role depth chart) and produces a Call Sheet battle team. Players keep
// their Dynasty Lab identity (id, name, archetype, the seven traits, class year, jersey, portrait seed), so every
// duel in the card battle is decided by the people you recruited and developed.
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const deps=node?[require('./data.js')]:[root.CallSheet.data];
  const api=factory(...deps);
  if(node)module.exports=api;else root.CallSheet.adapter=api;
})(typeof window==='object'?window:globalThis,function(D){
'use strict';
// Call Sheet battle role → Dynasty Lab ROLE_DEFS id (app/01-identity-rng.js).
const ROLE_MAP={QB:'QB1',RB:'RB1',X:'X',Z:'Z',SLOT:'SLOT',TE:'TE1',LT:'LT',LG:'LG',C:'C1',RG:'RG',RT:'RT',
  RUSH:'RUSH',SET:'SETEDGE',NT:'NT',DT3:'3TECH',MIKE:'MIKE',WILL:'WILL',FCB:'FCB',BCB:'BCB',NICKEL:'NICKEL',FS:'FS',BOXS:'BOXS'};
// Fallback positions when a depth chart is missing a role.
const POS_FALLBACK={QB:['QB'],RB:['RB'],X:['WR'],Z:['WR'],SLOT:['WR','TE','RB'],TE:['TE'],LT:['OT'],LG:['OG'],C:['C','OG'],RG:['OG'],RT:['OT'],
  RUSH:['EDGE','LB'],SET:['EDGE','LB'],NT:['DT'],DT3:['DT','EDGE'],MIKE:['LB'],WILL:['LB','S'],FCB:['CB'],BCB:['CB'],NICKEL:['CB','S'],FS:['S','CB'],BOXS:['S','LB']};
const YEAR_NUM={FR:1,SO:2,JR:3,SR:4,GR:4};
const available=p=>p&&!(p.injuryWeeks>0);
function toBattlePlayer(p,role){
  const traits={};for(const t of D.TRAITS)traits[t]=Number(p[t])||50;
  const strong=D.STYLE_TRAITS[p.style]||[];
  const ovr=Math.round(strong.reduce((a,t)=>a+traits[t],0)/Math.max(1,strong.length)*.6+Object.values(traits).reduce((a,v)=>a+v,0)/7*.4);
  return{id:String(p.id),dlId:p.id,name:p.name,role,pos:p.pos,archetype:p.style,traits,ovr,number:p.jerseyNumber??0,
    timingWith:Array.isArray(p.timing)?p.timing.filter(x=>x.value===3).map(x=>String(x.qbId)):[],portraitSeed:p.portraitSeed,year:YEAR_NUM[p.year]||1,height:p.height,weight:p.weight,cond:conditionsOf(p,role,traits)};
}
// Player conditions from Dynasty Lab: each is a labeled ±1 on that player's duels in one situation.
//   when: 'late' (4th quarter and overtime), 'money' (3rd and 4th down), 'any'.
function conditionsOf(p,role,traits){
  const out=[],health=Number(p.health??100),wear=Number(p.wear??0),morale=Number(p.morale??70),comp=traits.composure;
  if(Math.abs(p.storyForm?.edge)===1)out.push({v:p.storyForm.edge,when:'money',src:p.storyForm.edge>0?'Breakout form':'Working through a slump'});
  if(health<80||wear>=60)out.push({v:-1,when:'late',src:health<80?`Worn down (health ${Math.round(health)})`:'Worn down (heavy load)'});
  if(comp>=85)out.push({v:1,when:'money',src:'Ice in his veins'});
  else if(comp<=50)out.push({v:-1,when:'money',src:'Tight on the money downs'});
  if(morale<=35)out.push({v:-1,when:'money',src:'Checked out (low morale)'});
  // Hybrid roles accept several positions (an EDGE at 3-tech, a safety at nickel). Only a player from outside the
  // role's positions, who hasn't learned the spot, plays out of position.
  const fits=POS_FALLBACK[role]||[],home=fits[0];
  if(home&&!fits.includes(p.pos)&&Math.max(0,...fits.map(x=>Number(p.positionFamiliarity?.[x]??0)))<70)out.push({v:-1,when:'any',src:`Out of position (${p.pos} at ${home})`});
  return out;
}
// team: a Dynasty Lab team object. Returns {lineup:{off,def}, missing:[roles filled from fallback]}.
function lineupFromTeam(team,info={}){
  const excluded=new Set((info.unavailableIds||[]).map(String)),limited=new Set((info.limitedIds||[]).map(String));
  const eligible=p=>available(p)&&!excluded.has(String(p.id));
  const byId=new Map((team.roster||[]).map(p=>[p.id,p])),used=new Set(),lineup={off:{},def:{}},bench={off:{},def:{}},missing=[];
  const pick=role=>{
    const ids=team.roleDepth?.[ROLE_MAP[role]]||[];
    for(const pass of limited.size?[false,true]:[true]){
      for(const id of ids){const p=byId.get(id);if(eligible(p)&&!used.has(p.id)&&(pass||!limited.has(String(p.id))))return p}
    }
    missing.push(role);
    const pool=(team.roster||[]).filter(p=>POS_FALLBACK[role].includes(p.pos)&&eligible(p)&&!used.has(p.id)).sort((a,b)=>(b.trueNow||0)-(a.trueNow||0));
    return (limited.size&&pool.find(p=>!limited.has(String(p.id))))||pool[0]||null;
  };
  const pickBench=role=>{
    const ids=team.roleDepth?.[ROLE_MAP[role]]||[];
    for(const id of ids){const p=byId.get(id);if(eligible(p)&&!used.has(p.id)&&!limited.has(String(p.id)))return p}
    return (team.roster||[]).filter(p=>POS_FALLBACK[role].includes(p.pos)&&eligible(p)&&!used.has(p.id)&&!limited.has(String(p.id))).sort((a,b)=>(b.trueNow||0)-(a.trueNow||0))[0]||null;
  };
  for(const role of Object.keys(D.OFF_ROLES)){const p=pick(role);if(p){used.add(p.id);lineup.off[role]=toBattlePlayer(p,role)}}
  for(const role of Object.keys(D.DEF_ROLES)){const p=pick(role);if(p){used.add(p.id);lineup.def[role]=toBattlePlayer(p,role)}}
  for(const role of Object.keys(D.OFF_ROLES)){const p=pickBench(role);if(p)bench.off[role]=toBattlePlayer(p,role)}
  for(const role of Object.keys(D.DEF_ROLES)){const p=pickBench(role);if(p)bench.def[role]=toBattlePlayer(p,role)}
  return{lineup,bench,missing};
}
// A coordinator personality from the program's schemes and staff, so AI opponents play like themselves.
function coachFromTeam(team){
  const off=String(team.offScheme||'Multiple'),def=String(team.defScheme||'');
  const passRate={'Tempo Spread':.58,'Vertical Strike':.62,'Rhythm Control':.56,'Ground Pressure':.38,'Option Motion':.4,'Heavy Play Action':.46,'Multiple':.5}[off]??.5;
  const discipline=/Pressure|Aggressive|Attack/.test(def)?3:/Control|Quarters|Split/.test(def)?5:4;
  return{name:team.staff?.OC?.name||'Coordinator',discipline,film:true,passRate};
}
// Scheme fit: an installed scheme sharpens the plays it's built on.
const OFF_FIT={'Ground Pressure':{family:'run',duel:'G'},'Option Motion':{family:'run',duel:'K'},'Heavy Play Action':{family:'constraint',duel:'K'},
  'Vertical Strike':{family:'deep',duel:'K'},'Rhythm Control':{family:'quick',duel:'K'},'Tempo Spread':{family:'quick',duel:'F'},'Multiple':{family:'constraint',duel:'G'}};
function defFit(name){
  if(/Pressure|Attack|Aggressive/.test(name))return{pressureCall:true,flag:'protect'};
  if(/Odd Front|Two-Gap|Run/.test(name))return{flag:'run',duel:'G'};
  if(/Quarters|Split-Safety|Match/.test(name))return{flag:'separation'};
  return null;
}
const PREP={pass_protection:{side:'off',flag:'protect'},run_blocking:{side:'off',flag:'run',duel:'G'},explosive_pass:{side:'off',family:'deep',duel:'K'},
  run_fits:{side:'def',flag:'run',duel:'G'},coverage:{side:'def',flag:'separation'},pressure:{side:'def',pressureCall:true,flag:'protect'}};
const PREP_LABEL={pass_protection:'Pass Protection',run_blocking:'Run Blocking',explosive_pass:'Explosive Passing',run_fits:'Run Fits',coverage:'Coverage',pressure:'Pressure Package'};
// info: {familiarity (0-100), prep:[focus ids for this opponent], home (bool)}. Every edge is labeled with its source.
function programEdges(team,info={}){
  // familiarity: a number, or {off, def} (Dynasty Lab tracks each side's scheme install separately).
  const off=[],def=[],famOf=side=>Number(typeof info.familiarity==='object'?info.familiarity?.[side]??100:info.familiarity??100),fam=famOf('off'),famD=famOf('def');
  const of=OFF_FIT[team.offScheme];
  if(of&&fam>=60)off.push({...of,v:1,src:`Scheme fit: ${team.offScheme}`});
  if(fam<40)off.push({duel:'K',v:-1,src:`Still installing (${team.short||team.name||'offense'} scheme)`});
  const df=defFit(String(team.defScheme||''));
  if(df&&famD>=60)def.push({...df,v:1,src:`Scheme fit: ${team.defScheme}`});
  for(const f of info.prep||[]){const p=PREP[f];if(!p)continue;const {side,...e}=p;(side==='off'?off:def).push({...e,v:1,src:`Weekly prep: ${PREP_LABEL[f]}`})}
  if(info.home&&(Number(team.fan_support)>=75||Number(info.capacity)>=80000))def.push({thirdDown:true,flag:'qbRead',v:1,src:'Crowd noise'});
  if(info.home&&((Number(team.fan_support)>=85&&Number(info.capacity)>=85000)||(info.rivalry&&Number(team.fan_support)>=78)))def.push({thirdDown:true,flag:'protect',v:0.5,src:'Hostile crowd'});
  // The season's era (same for everyone) and dynasty storylines such as opponents' film on overused plays.
  for(const e of info.coaching?.off||[])off.push({...e});for(const e of info.coaching?.def||[])def.push({...e});
  for(const e of info.era?.off||[])off.push({...e});for(const e of info.era?.def||[])def.push({...e});
  for(const e of info.extra?.off||[])off.push({...e});for(const e of info.extra?.def||[])def.push({...e});
  return{off,def};
}
function staffCommand(team){
  return{off:Number(team.staff?.OC?.playCall)>=80?1:0,def:Number(team.staff?.DC?.playCall)>=80?1:0};
}
function battleTeam(team,decks,info){
  const {lineup,bench,missing}=lineupFromTeam(team,info),coach=coachFromTeam(team);
  const excluded=new Set((info?.unavailableIds||[]).map(String)),eligible=p=>available(p)&&!excluded.has(String(p.id));
  // Keep the depth-chart starter first; never borrow a player already filling another role.
  const occupied=new Set([...Object.entries(lineup.off).filter(([r])=>r!=='RB').map(([,p])=>p.id),...Object.values(lineup.def).map(p=>p.id)]);
  const depth=(team.roleDepth?.RB1||[]).map(String);
  const backs=(team.roster||[]).filter(p=>p.pos==='RB'&&eligible(p)&&!occupied.has(String(p.id))&&String(p.id)!==lineup.off.RB?.id)
    .sort((a,b)=>{const rank=p=>{const i=depth.indexOf(String(p.id));return i<0?Infinity:i};return rank(a)-rank(b)||(b.trueNow||0)-(a.trueNow||0)});
  const backfield=[...(lineup.off.RB?[lineup.off.RB]:[]),...backs.map(p=>toBattlePlayer(p,'RB'))];
  // The game uses the move-TE and slot charts for substitutions. Exclude every
  // starter (including two-way roles), then keep depth order ahead of ratings.
  const onField=new Set([...Object.values(lineup.off),...Object.values(lineup.def)].map(p=>p.id));
  const packageDepth=[];
  for(const [pos,charts,role] of [['TE',['MOVETE','TE1'],'SLOT'],['WR',['SLOT','Z','X'],'TE']]){
    const order=[...new Set(charts.flatMap(chart=>team.roleDepth?.[chart]||[]).map(String))];
    const rank=p=>{const index=order.indexOf(String(p.id));return index<0?Infinity:index};
    const pool=(team.roster||[]).filter(p=>p.pos===pos&&eligible(p)&&!onField.has(String(p.id)))
      .sort((a,b)=>rank(a)-rank(b)||(b.trueNow||0)-(a.trueNow||0));
    for(const p of pool.slice(0,pos==='WR'?4:2))packageDepth.push({...toBattlePlayer(p,pos==='WR'?'SLOT':'TE'),role});
  }
  // Per-player edges from dynasty storylines (info.conds = {playerId: [{v, when, src}]}), labeled like any condition.
  for(const p of [...Object.values(lineup.off),...Object.values(lineup.def),...backfield,...packageDepth])for(const c of info?.conds?.[p.id]||[])if(!p.cond.some(x=>x.src===c.src))p.cond.push({v:Math.max(-1,Math.min(1,Number(c.v)||0)),when:['any','late','money'].includes(c.when)?c.when:'any',src:String(c.src).slice(0,60)});
  // Kicker and punter for special teams: depth chart first, then the best available at the position.
  const specialist=pos=>{const depth=(team.roleDepth?.[pos]||team.roleDepth?.[`${pos}1`]||[]).map(String),list=(team.roster||[]).filter(p=>p.pos===pos&&eligible(p));
    const p=list.slice().sort((a,b)=>{const r=x=>{const i=depth.indexOf(String(x.id));return i<0?Infinity:i};return r(a)-r(b)})[0];return p?toBattlePlayer(p,null):null};
  const specialists={K:specialist('K'),P:specialist('P')};
  const programOn=info?.enabled!==false;
  coach.commandBonus=programOn?staffCommand(team):{off:0,def:0};
  const staff=Object.fromEntries(['HC','OC','DC'].filter(role=>team.staff?.[role]?.id!=null)
    .map(role=>[role,{id:team.staff[role].id,name:team.staff[role].name}]));
  const kit=team.identity,short=/^[A-Z0-9]{2,4}$/.test(kit?.code||'')?kit.code:String(team.name).slice(0,3).toUpperCase();
  const ink=(v,fallback)=>/^#[a-f\d]{6}$/i.test(v)?v:fallback;
  return{id:team.id,name:team.name,short,colors:[ink(team.primary,'#2a3550'),ink(team.secondary,'#e8e2d0')],
    ...(kit?{uniform:{helmet:['white','trim'].includes(kit.helmet)?kit.helmet:'school',stripe:['double','clean'].includes(kit.stripe)?kit.stripe:'classic'}}:{}),
    ...(info?.rivalryBracketId?{rivalryBracketId:String(info.rivalryBracketId)}:{}),lineup,bench,backfield,packageDepth,coach,staff,specialists,decks:decks||undefined,missing,edges:programOn?programEdges(team,info||{}):{off:[],def:[]}};
}
return{ROLE_MAP,POS_FALLBACK,toBattlePlayer,conditionsOf,lineupFromTeam,coachFromTeam,programEdges,staffCommand,battleTeam};
});
