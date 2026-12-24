// Call Sheet fork: card battles inside Dynasty Lab.
// Engine extension (runs inside the app closure). Three parts:
//   1. The save format for the card program (universe.callSheet), repaired and validated on every load.
//   2. The integration framework: small named integrations that hook into game day, finished games and the
//      weekly cycle. Each can be switched off in settings (callSheet.settings.integrations[id] = false).
//   3. "Coach with Cards" game day and card-simulated games, both recorded through recordV2GameLabResult.
//   4. The Cards & Deck workspace, its weekly shortcut and the Card Settings dialog.

// ================================================================ 1. save format
const CALL_SHEET_SAVE_VERSION=1,CALL_SHEET_RESERVE_LIMIT=500,CALL_SHEET_UNUSED_SIGNATURE_LIMIT=100;
// The rolling live ledger is bounded; retired signatures keep their own four final counters.
function cleanCardCareer(c){
  if(!c||typeof c!=='object'||Array.isArray(c))return null;
  const entries=['w','l','big','games'].map(k=>[k,Number(c[k])]);
  return entries.every(([,v])=>Number.isFinite(v)&&v>=0)?Object.fromEntries(entries.map(([k,v])=>[k,Math.min(1e6,Math.round(v))])):null;
}
function cleanStaffCards(grants){
  const cards=Object.values(globalThis.CallSheet?.data?.SCHEME_CARDS||{});
  return Object.fromEntries(Object.entries(grants&&typeof grants==='object'?grants:{}).filter(([id,g])=>cards.includes(id)&&g?.coachId!=null).slice(0,20)
    .map(([id,g])=>[id,{coachId:String(g.coachId).slice(0,40),name:String(g.name||'Coordinator').slice(0,60)}]));
}
function normalizeCardPlaybook(pb,maxSignatures=3){
  if(!pb||typeof pb!=='object'||Array.isArray(pb))return null;
  const CS=globalThis.CallSheet,D=CS?.data;
  const ids=(a,max=Infinity)=>Array.isArray(a)?a.filter(x=>typeof x==='string'&&x.length>0&&x.length<80).slice(0,max):[];
  const int=(v,lo,hi,d)=>Number.isFinite(Number(v))?Math.max(lo,Math.min(hi,Math.round(Number(v)))):d;
  const intMap=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([,v])=>Number.isFinite(Number(v))).map(([k,v])=>[k,int(v,0,100000,0)]));
  const strMap=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([,v])=>typeof v==='string'));
  const objs=(a,max)=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'&&typeof x.id==='string').slice(-max):[];
  const legal=(id,side,tactic)=>{const table=tactic?D?.TACTICS:side==='off'?D?.PLAYS:D?.CALLS;return table&&Object.hasOwn(table,id)&&table[id].side===side&&!table[id].signature};
  const deck=(d,side)=>({base:ids(d?.base).filter(id=>legal(id,side,false)),wrinkles:ids(d?.wrinkles,40).filter(id=>legal(id,side,false)),tactics:ids(d?.tactics,40).filter(id=>legal(id,side,true)),
    ...(typeof d?.comboPlan?.id==='string'&&typeof d.comboPlan.play==='string'?{comboPlan:{id:d.comboPlan.id,play:d.comboPlan.play}}:{})});
  const opener=pb.off?.openingScript,formations=pb.off?.formations;
  pb.off=deck(pb.off,'off');pb.def=deck(pb.def,'def');
  // Repaired sheets can overflow the editor's storage limit. Keep their owned
  // play copies on later loads as well, including duplicates moved from base.
  pb.reserve=Object.fromEntries(['off','def'].map(side=>[side,{wrinkles:ids(pb.reserve?.[side]?.wrinkles).filter(id=>legal(id,side,false)),tactics:ids(pb.reserve?.[side]?.tactics,CALL_SHEET_RESERVE_LIMIT).filter(id=>legal(id,side,true))}]));
  for(const side of ['off','def']){
    const d=pb[side],table=side==='off'?D.PLAYS:D.CALLS,defaults=D.DEFAULT_DECKS[side].base;
    const stored=pb.reserve[side].wrinkles;
    const free=CS.packs.freeBaseCall;
    const base=[...new Set(d.base.filter(id=>!table[id].trick))].slice(0,4);
    if(!base.some(free)){
      // Keep a free call already owned on the old sheet if it was beyond slot four.
      if(base.length===4)base.pop();
      const oldFree=d.base.find(id=>!table[id].trick&&free(id));
      if(oldFree)base.push(oldFree);
    }
    const kept=new Set(base);
    for(const id of d.base)if(!kept.delete(id))stored.push(id);
    const addDefault=id=>{
      const pile=d.wrinkles.includes(id)?d.wrinkles:stored,index=pile.indexOf(id);
      if(index>=0)pile.splice(index,1);
      base.push(id);
    };
    if(!base.some(free))addDefault(defaults.find(free));
    for(const id of defaults)if(base.length<4&&!base.includes(id))addDefault(id);
    d.base=base;
  }
  if(D.canScriptOpener(pb.off,opener))pb.off.openingScript=opener;
  if(formations&&CS.formations){
    const current=CS.formations.sanitize(pb.off,formations);
    if(Object.keys(current).length)pb.off.formations=current;
  }
  pb.achievements=[...new Set(ids(pb.achievements,30))].filter(id=>CS.packs.ACHIEVEMENTS.some(a=>a.id===id));
  pb.capacity={wrinkles:int(pb.capacity?.wrinkles,10,30,14),tactics:int(pb.capacity?.tactics,10,30,14)};
  if(pb.signatureSlots!==undefined)pb.signatureSlots=int(pb.signatureSlots,3,4,3);
  pb.legendaries=ids(pb.legendaries,20);pb.record={w:int(pb.record?.w,0,9999,0),l:int(pb.record?.l,0,9999,0)};
  pb.packsOpened=int(pb.packsOpened,0,99999,0);pb.gamesPlayed=int(pb.gamesPlayed,0,99999,0);
  if(pb.lastSignatureGame!==undefined)pb.lastSignatureGame=int(pb.lastSignatureGame,0,99999,0);
  if(pb.recordYear!==undefined)pb.recordYear=int(pb.recordYear,0,99999,0);
  pb.borrowed=objs(pb.borrowed,20).filter(x=>typeof x.from==='string'&&Number.isFinite(Number(x.year))).map(x=>({id:x.id,from:x.from.slice(0,60),year:Math.round(Number(x.year))}));pb.programCards=[...new Set(ids(pb.programCards,60))].filter(id=>CS.data?.PROGRAM_CARDS?.includes(id));pb.legacies=[...new Set(ids(pb.legacies,60))];
  pb.mastery=intMap(pb.mastery);pb.evolved=strMap(pb.evolved);pb.finishes=Object.fromEntries(Object.entries(strMap(pb.finishes)).filter(([,v])=>v==='foil'||v==='gold').slice(0,400));pb.history=objs(pb.history,300);
  if(pb.staffLoans)pb.staffLoans=cleanStaffCards(pb.staffLoans);
  CS.packs.reconcileAwards(pb);
  CS.packs.repairMinimum?.(pb);
  const validSignature=x=>{
    if(!CS?.signatures||!['string','number'].includes(typeof x.playerId)||x.id!==`${x.legacy?'leg':'sig'}_${x.playerId}`||(x.legacy&&(typeof x.legacy!=='object'||typeof x.legacy.name!=='string'||typeof x.legacy.last!=='string'))||typeof x.name!=='string'||typeof x.last!=='string')return false;
    if(!Object.hasOwn(D.OFF_ROLES,x.role)&&!Object.hasOwn(D.DEF_ROLES,x.role))return false;
    if(CS.signatures.templateFor({role:x.role,archetype:x.archetype})!==x.template)return false;
    const built=CS.signatures.build(x);return x.side===built.side&&x.pile===(built.kind==='tactic'?'tactics':'wrinkles');
  };pb.signatures=objs(pb.signatures,Math.max(maxSignatures,pb.signatureSlots||3)).filter(validSignature);pb.reserveSignatures=objs(pb.reserveSignatures,CALL_SHEET_UNUSED_SIGNATURE_LIMIT).filter(validSignature);pb.ringOfHonor=objs(pb.ringOfHonor,200);
  for(const spec of [...pb.signatures,...pb.reserveSignatures,...pb.ringOfHonor])if(spec.provenance)spec.provenance=CS.signatures.cardHistory(spec.provenance);
  for(const r of pb.ringOfHonor)if(r.cardCareer!==undefined){const c=cleanCardCareer(r.cardCareer);if(c)r.cardCareer=c;else delete r.cardCareer}
  if(Array.isArray(pb.deferredEvolutions))pb.deferredEvolutions=[...new Set(ids(pb.deferredEvolutions,20))].filter(id=>Object.hasOwn(CS.evolution.TREE,id)&&!pb.evolved[id]);else delete pb.deferredEvolutions;
  if(Array.isArray(pb.gamePacks)){
    const keys=new Set();pb.gamePacks=pb.gamePacks.map(CS.packs.cleanGamePack).filter(p=>p&&!keys.has(p.key)&&keys.add(p.key));
  }else delete pb.gamePacks;
  return pb;
}
function cleanThirdDownFilm(counts){
  if(!counts||typeof counts!=='object'||Array.isArray(counts))return null;
  return Object.fromEntries(Object.entries(counts).filter(([id,n])=>
    /^[a-z0-9_]{1,64}$/i.test(id)&&!Object.hasOwn(Object.prototype,id)&&Number.isInteger(n)&&n>0&&n<=999).slice(0,64));
}
function cleanProtectionSample(sample){
  if(!sample||!Number.isInteger(sample.attempts)||sample.attempts<0||sample.attempts>500)return null;
  const {attempts,lost,sacks,prepared}=sample;
  if(![lost,sacks,prepared].every(n=>Number.isInteger(n)&&n>=0&&n<=attempts))return null;
  return{attempts,lost,sacks,prepared,planned:sample.planned===true||prepared>0};
}
function cleanRunDefenseSample(sample){
  if(!sample||!Number.isInteger(sample.attempts)||sample.attempts<0||sample.attempts>500)return null;
  const {attempts,yards,explosives,prepared}=sample;
  if(!Number.isInteger(yards)||Math.abs(yards)>attempts*99||
    ![explosives,prepared].every(n=>Number.isInteger(n)&&n>=0&&n<=attempts))return null;
  return{attempts,yards,explosives,prepared,planned:sample.planned===true||prepared>0};
}
const CARD_FILM_SAMPLES={protection:cleanProtectionSample,runDefense:cleanRunDefenseSample};
function cleanCardFilmReview(kind,review){
  const clean=CARD_FILM_SAMPLES[kind];
  const sample=clean(review);if(!sample)return null;
  const before=clean(review.before),fromWeek=review.fromWeek;
  return before&&Number.isInteger(fromWeek)&&fromWeek>0&&fromWeek<=99?{...sample,before,fromWeek}:sample;
}
function cleanRivalryPlay(x){
  if(!x||typeof x.id!=='string'||!x.id||typeof x.name!=='string'||!x.name||
    !['X','Z','SLOT','TE','RB'].includes(x.role)||!['third','fourth','touchdown','explosive'].includes(x.kind)||!Array.isArray(x.snaps))return null;
  const inRange=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const snaps=x.snaps.filter(e=>e&&typeof e.play==='string'&&e.play&&inRange(e.down,1,4)&&inRange(e.distance,1,99)&&
    inRange(e.period,1,99)&&inRange(e.clock,0,900)&&inRange(e.yards,1,99)).slice(0,2)
    .map(e=>({play:e.play.slice(0,80),down:e.down,distance:e.distance,period:e.period,clock:e.clock,yards:e.yards}));
  return snaps.length?{id:x.id.slice(0,64),name:x.name.slice(0,60),role:x.role,kind:x.kind,snaps}:null;
}
function cleanRivalryWin(x,teamId=x?.teamId){
  const D=globalThis.CallSheet?.data;
  if(!x||typeof teamId!=='string'||!teamId||teamId.length>64||typeof x.play!=='string'||!D?.PLAYS||
    !Object.hasOwn(D.PLAYS,x.play)||D.PLAYS[x.play].signature||!Number.isInteger(x.count)||x.count<1||x.count>500||
    !Number.isInteger(x.yards)||x.yards<x.count||x.yards>x.count*99)return null;
  const combo=D.COMBOS.find(c=>c.id===x.combo&&c.side==='off');
  return{teamId,play:x.play,count:x.count,yards:x.yards,...(combo?{combo:combo.id}:{})};
}
// One irreversible choice at each career milestone. The coordinator manages
// an unchosen tier only when it has been explicitly delegated.
const CARD_CLINICS=[
 {games:1,options:[
  {id:'off',label:'Offensive architect',detail:'Run blocking +½ on the first matchup.',edge:{family:'run',duel:'G'}},
  {id:'def',label:'Defensive architect',detail:'Pressure calls get +½ at the line.',edge:{pressureCall:true,duel:'G'}}]},
 {games:4,options:[
  {id:'zone',parent:'off',label:'Zone footwork',detail:'Inside Zone gains +1 on the read.',edge:{play:'inside_zone',duel:'K',v:1}},
  {id:'boot',parent:'off',label:'Sell the fake',detail:'PA Boot gains +1 on the finish.',edge:{play:'pa_boot',duel:'F',v:1}},
  {id:'gaps',parent:'def',label:'Close the gaps',detail:'Run defense gains +½ on the read.',edge:{family:'run',duel:'K'}},
  {id:'break',parent:'def',label:'Jump the route',detail:'Defend quick passes with +½ on the finish.',edge:{family:'quick',duel:'F'}}]},
 {games:10,options:[
  {id:'money',label:'Move the sticks',detail:'Offense gains +½ on third-down reads.',unit:'off',edge:{thirdDown:true,duel:'K'}},
  {id:'stop',label:'Get off the field',detail:'Defense gains +½ on third-down finishes.',unit:'def',edge:{thirdDown:true,duel:'F'}}]}
];
function cleanCoachPath(raw,games){
 const path=[];
 for(const [i,tier] of CARD_CLINICS.entries()){
  if(!(Number(games)>=tier.games)||!Array.isArray(raw))break;
  const skill=tier.options.find(o=>o.id===raw[i]&&(!o.parent||o.parent===path[0]));
  if(!skill)break;
  path.push(skill.id);
 }
 return path;
}
function coachPathEffects(path){
 const result={off:[],def:[]};
 for(const [i,id] of path.entries()){
  const skill=CARD_CLINICS[i]?.options.find(o=>o.id===id);
  if(skill)result[skill.unit||path[0]].push({v:.5,...skill.edge,src:'Coach · '+skill.label});
 }
 return result;
}
// Only school-specific ledgers move between the active desk and a saved program.
// Playbooks stay in ai while away so transfers and staff changes still reach them.
const SCHOOL_CARD_FIELDS=['combos','milestones','honors','rewardPacks','rewardKeys','programPackKeys','gradeSnap',
 'cardStreak','springStandout','springGameYear','installFocus','fieldStudy','protectionFilm','runDefenseFilm',
 'filmLog','seasonCalls','rivalryPrep','oppFilm','visitorBuzzKeys','pregameSwap','lastInstallPayoff','lastTurningPoints'];
function schoolCardLedger(cs){
 return Object.fromEntries(SCHOOL_CARD_FIELDS.filter(key=>Object.hasOwn(cs,key)).map(key=>[key,cs[key]]));
}
function cleanSchoolLedger(raw){
 const saved=schoolCardLedger(raw&&typeof raw==='object'?raw:{});
 // Normalize dormant rewards and film with the same rules used for the active desk.
 // The allowlist above excludes the vault itself and all coach and session fields.
 normalizeCallSheet({callSheet:saved});
 return schoolCardLedger(saved);
}
function normalizeCallSheet(u){
  const cs=u?.callSheet;if(cs===undefined)return;
  if(!cs||typeof cs!=='object'||Array.isArray(cs)){delete u.callSheet;return}
  if(Number(cs.version)>CALL_SHEET_SAVE_VERSION)throw new Error('This dynasty’s card playbook needs a newer version of Call Sheet.');
  cs.version=CALL_SHEET_SAVE_VERSION;
  cs.playbook=normalizeCardPlaybook(cs.playbook);
  globalThis.CallSheet?.packs?.updateStarterBook(cs.playbook,CALL_SHEET_RESERVE_LIMIT);
  cs.combos=Array.isArray(cs.combos)?cs.combos.filter(x=>typeof x==='string').slice(0,20):[];
  const st=cs.settings&&typeof cs.settings==='object'?cs.settings:{};
  const integrations=Object.fromEntries(Object.entries(st.integrations&&typeof st.integrations==='object'?st.integrations:{}).filter(([k,v])=>typeof k==='string'&&typeof v==='boolean'));
  cs.settings={mode:['key','series','snap','sim'].includes(st.mode)?st.mode:'key',control:['offense','both','defense'].includes(st.control)?st.control:'offense',replays:st.replays==='moments'?'moments':'all',fast:!!st.fast,sound:st.sound!==false,integrations};
  if(cs.activeBattle&&(typeof cs.activeBattle.seed!=='string'||typeof cs.activeBattle.battle!=='string'||cs.activeBattle.battle.length>4000000))cs.activeBattle=null;
  if(globalThis.CallSheet?.battle)cs.settings.headset=globalThis.CallSheet.battle.headsetSettings(st.headset);
  if(['system','reduced','instant'].includes(st.motion))cs.settings.motion=st.motion;
  if(['full','quick'].includes(st.sheetView))cs.settings.sheetView=st.sheetView;
  if(['auto','primary'].includes(st.readMode))cs.settings.readMode=st.readMode;
  if(st.fieldHighlights===false)cs.settings.fieldHighlights=false;
  for(const key of ['guidedDrivePending','guidedDriveDone'])if(Object.hasOwn(st,key))cs.settings[key]=st[key]===true;
  if(cs.coachPath!=null)cs.coachPath=cleanCoachPath(cs.coachPath,cs.games);
  cs.games=Number.isFinite(Number(cs.games))?Math.max(0,Math.min(99999,Math.round(Number(cs.games)))):0;cs.seenHelp=!!cs.seenHelp;
  // Keep the ordinary opponent cache small without evicting a former employer.
  const schools=new Set((u.teams||[]).map(t=>String(t.id)));
  if(cs.schoolVault){
    cs.schoolVault=Object.fromEntries(Object.entries(cs.schoolVault).filter(([id])=>schools.has(id)&&id!==String(cs.schoolId))
      .map(([id,ledger])=>[id,cleanSchoolLedger(ledger)]));
  }
  const ai={};let ordinary=0;
  for(const [id,pb] of Object.entries(cs.ai&&typeof cs.ai==='object'?cs.ai:{})){
    if((schools.size&&!schools.has(id))||id==='__proto__')continue;
    const former=Object.hasOwn(cs.schoolVault||{},id);
    if(!former&&ordinary>=40)continue;
    const n=normalizeCardPlaybook(pb,former?3:2);
    if(n){ai[id]=n;if(!former)ordinary++}
  }
  cs.ai=ai;
  // Old saves may still carry an alumnus in the rolling ledger. Preserve it before trimming.
  for(const book of [cs.playbook,...Object.values(ai)])for(const honor of book?.ringOfHonor||[]){
    if(!honor.cardCareer&&Object.hasOwn(cs.players||{},honor.playerId)){
      const c=cleanCardCareer(cs.players[honor.playerId]);if(c)honor.cardCareer=c;
    }
  }
  // Around the League: what other programs pulled and evolved, newest last, kept short.
  const txt=v=>typeof v==='string'?v.slice(0,80):undefined,num=v=>Number.isFinite(Number(v))?Math.round(Number(v)):undefined;
  cs.newsLog=(Array.isArray(cs.newsLog)?cs.newsLog:[]).filter(x=>x&&typeof x==='object'&&typeof x.team==='string'&&(typeof x.card==='string'||typeof x.evolved==='string'))
    .slice(-40).map(x=>Object.fromEntries(Object.entries({team:txt(x.team),card:txt(x.card),rarity:txt(x.rarity),evolved:txt(x.evolved),year:num(x.year),week:num(x.week)}).filter(([,v])=>v!==undefined)));
  // Card careers of your players: duels won and lost, highlight plays, card games, keyed by Dynasty Lab player id.
  const ci=v=>Number.isFinite(Number(v))?Math.max(0,Math.min(1e6,Math.round(Number(v)))):0;
  cs.players=Object.fromEntries(Object.entries(cs.players&&typeof cs.players==='object'&&!Array.isArray(cs.players)?cs.players:{})
    .filter(([k,v])=>k.length<64&&v&&typeof v==='object').slice(-800).map(([k,v])=>[k,{w:ci(v.w),l:ci(v.l),big:ci(v.big),games:ci(v.games)}]));
  cs.moments=(Array.isArray(cs.moments)?cs.moments:[]).filter(x=>x&&typeof x==='object'&&typeof x.text==='string').slice(-60)
    .map(x=>({year:ci(x.year),week:ci(x.week),kind:typeof x.kind==='string'?x.kind.slice(0,20):'moment',text:x.text.slice(0,200),...(x.playerId!=null?{playerId:String(x.playerId).slice(0,64)}:{})}));
  // Earned reward packs (cards drawn when earned, never rerolled) and the keys that make each one once-only.
  const D=globalThis.CallSheet?.data;
  const anyCard=id=>typeof id==='string'&&[D?.PLAYS,D?.CALLS,D?.TACTICS].some(t=>t&&Object.hasOwn(t,id)&&!t[id].signature);
  const packKeys=new Set();
  cs.rewardPacks=(Array.isArray(cs.rewardPacks)?cs.rewardPacks:[]).filter(x=>x&&typeof x==='object'&&typeof x.key==='string')
    .map(x=>({key:x.key.slice(0,60),year:ci(x.year),type:typeof x.type==='string'?x.type.slice(0,20):'reward',title:typeof x.title==='string'?x.title.slice(0,60):'Reward Pack',subtitle:typeof x.subtitle==='string'?x.subtitle.slice(0,160):'',cards:(Array.isArray(x.cards)?x.cards:[]).filter(anyCard).slice(0,6)}))
    .filter(x=>x.cards.length&&!packKeys.has(x.key)&&packKeys.add(x.key));
  cs.programPackKeys=[...new Set([...(Array.isArray(cs.programPackKeys)?cs.programPackKeys:[]),...(Array.isArray(cs.rewardKeys)?cs.rewardKeys:[]),...packKeys].filter(k=>typeof k==='string'&&/^(?:album:\w{1,32}|(?:booster|signing):\d{1,8})$/.test(k)))];
  cs.rewardKeys=(Array.isArray(cs.rewardKeys)?cs.rewardKeys:[]).filter(k=>typeof k==='string').map(k=>k.slice(0,60)).slice(-120);
  if(cs.gradeSnap!==undefined){const g=cs.gradeSnap;cs.gradeSnap=g&&typeof g==='object'&&g.grades&&typeof g.grades==='object'?{year:ci(g.year),grades:Object.fromEntries(Object.entries(g.grades).filter(([k,v])=>k.length<64&&Number.isFinite(Number(v))).slice(0,200).map(([k,v])=>[k,ci(v)]))}:undefined;if(!cs.gradeSnap)delete cs.gradeSnap}
  if(typeof cs.trackedAlbum!=='string'||!/^\w{1,32}$/.test(cs.trackedAlbum))delete cs.trackedAlbum;
  cs.cardStreak=ci(cs.cardStreak);
  if(cs.springStandout!==undefined){const x=cs.springStandout,str=v=>String(v??'').slice(0,60);cs.springStandout=x&&typeof x==='object'&&x.id!=null?{year:ci(x.year),roleId:str(x.roleId),role:str(x.role),id:str(x.id),name:str(x.name),starterId:str(x.starterId),starterName:str(x.starterName),score:str(x.score)}:null}
  cs.milestones=[...new Set((Array.isArray(cs.milestones)?cs.milestones:[]).filter(x=>['bowl_win','conf_title','unbeaten','national_title'].includes(x)))];
  cs.honors=Object.fromEntries(Object.entries(cs.honors&&typeof cs.honors==='object'?cs.honors:{}).filter(([k,v])=>k.length<64&&Number.isFinite(Number(v))).slice(0,200).map(([k,v])=>[k,ci(v)]));
  cs.schemeGrants=cleanStaffCards(cs.schemeGrants);
  cs.installFocus=typeof cs.installFocus==='string'&&cs.installFocus.length<60?cs.installFocus:null;
  const specialtyIds=Object.values(globalThis.CallSheet?.data?.FIELD_CALLS||{}).flat();
  if(cs.fieldStudy){
    const {teamId,progress,stamp}=cs.fieldStudy;
    cs.fieldStudy={teamId:String(teamId??'').slice(0,64),progress:specialtyIds.filter(id=>Array.isArray(progress)&&progress.includes(id)),stamp:String(stamp??'').slice(0,40)};
  }
  for(const kind of Object.keys(CARD_FILM_SAMPLES)){
    const key=kind+'Film',film=cs[key],review=cleanCardFilmReview(kind,film);
    if(review&&typeof film.teamId==='string'&&typeof film.gameId==='string'&&Number.isInteger(film.year)&&Number.isInteger(film.week)){
      cs[key]={...review,teamId:film.teamId.slice(0,64),gameId:film.gameId.slice(0,120),year:film.year,week:film.week};
    }else delete cs[key];
  }
  cs.filmLog=(Array.isArray(cs.filmLog)?cs.filmLog:[]).filter(x=>x&&typeof x==='object').slice(-3).map(x=>({year:ci(x.year),week:ci(x.week),plays:Object.fromEntries(Object.entries(x.plays&&typeof x.plays==='object'?x.plays:{}).filter(([k,v])=>k.length<60&&Number.isFinite(Number(v))).slice(0,60).map(([k,v])=>[k,ci(v)]))}));
  cs.lastWeekNews=(Array.isArray(cs.lastWeekNews)?cs.lastWeekNews:[]).filter(x=>x&&typeof x==='object'&&typeof x.team==='string').slice(0,60);
  // Season call ledgers for the recap: at most two seasons, bounded maps of counts.
  const cnum=v=>Number.isFinite(Number(v))?Math.round(Number(v)*10)/10:0;
  cs.seasonCalls=Object.fromEntries(Object.entries(cs.seasonCalls&&typeof cs.seasonCalls==='object'?cs.seasonCalls:{}).filter(([k,v])=>/^\d{4}$/.test(k)&&v&&typeof v==='object').slice(-2)
    .map(([k,v])=>[k,{games:ci(v.games),snaps:ci(v.snaps),mine:ci(v.mine),
      plays:Object.fromEntries(Object.entries(v.plays&&typeof v.plays==='object'?v.plays:{}).filter(([id,t])=>id.length<60&&t&&typeof t==='object').slice(0,80).map(([id,t])=>[id,{n:ci(t.n),yards:cnum(t.yards),stops:ci(t.stops),mine:ci(t.mine)}])),
      players:Object.fromEntries(Object.entries(v.players&&typeof v.players==='object'?v.players:{}).filter(([id,p])=>id.length<64&&p&&typeof p==='object').slice(0,150).map(([id,p])=>[id,{name:String(p.name||'').slice(0,60),w:ci(p.w),l:ci(p.l)}]))}]));
  const plan=cs.rivalryPrep;
  if(plan&&typeof plan.match==='string'&&plan.match.length<=240&&typeof plan.id==='string'&&plan.id.length<=64)cs.rivalryPrep={match:plan.match,id:plan.id};
  else delete cs.rivalryPrep;
  if(cs.opponentStudy!==undefined&&globalThis.CallSheet?.filmMemory)cs.opponentStudy=globalThis.CallSheet.filmMemory.cleanLedger(cs.opponentStudy);
  // Last three card meetings per opponent, with one studied call and at most two remembered catches per rivalry meeting.
  const fc=(o,keys)=>Object.fromEntries(keys.map(k=>[k,ci(o?.[k])]));
  cs.oppFilm=Object.fromEntries(Object.entries(cs.oppFilm&&typeof cs.oppFilm==='object'?cs.oppFilm:{}).filter(([k,v])=>k.length<64&&Array.isArray(v)).slice(-80)
    .map(([k,v])=>[k,v.filter(x=>x&&typeof x==='object').slice(-3).map(x=>{
      const rivalryPlay=cleanRivalryPlay(x.rivalryPlay),rivalryWin=cleanRivalryWin(x.rivalryWin);
      return{year:ci(x.year),week:ci(x.week),def:fc(x.def,['pressure','man','zone','total']),off:{...fc(x.off,['run','pass','total']),...(x.off?.thirdDown?{thirdDown:cleanThirdDownFilm(x.off.thirdDown)}:{})},
        ...(rivalryPlay?{rivalryPlay}:{}),...(rivalryWin?{rivalryWin}:{}),...(x.star&&typeof x.star==='object'&&x.star.id!=null&&typeof x.star.name==='string'?{star:{id:String(x.star.id).slice(0,64),name:x.star.name.slice(0,60),w:ci(x.star.w),l:ci(x.star.l)}}:{})};
    })]));
}

(function(){
  const CS=globalThis.CallSheet||{};
  const DEFAULT_SETTINGS={mode:'key',control:'offense',replays:'moments',fast:false,sound:true,integrations:{}};
  function cardMeta(){
    universe.callSheet??={version:CALL_SHEET_SAVE_VERSION,playbook:null,combos:[],settings:{...DEFAULT_SETTINGS,integrations:{}},games:0,seenHelp:false,ai:{}};
    universe.callSheet.schoolId??=selected()?.id;
    universe.callSheet.ai??={};universe.callSheet.newsLog??=[];universe.callSheet.players??={};universe.callSheet.moments??=[];universe.callSheet.settings??={...DEFAULT_SETTINGS,integrations:{}};universe.callSheet.settings.integrations??={};
    return universe.callSheet;
  }
  function switchProgram(previous,next){
    const m=universe?.callSheet;
    if(!m||!next)return {ok:true};
    const old=teamById(m.schoolId)??previous;
    if(!old||old.id===next.id){m.schoolId=next.id;return {ok:true}}
    if(m.activeBattle||m.pendingPostseason||universe.liveGameDay||v2InteractiveGameDay)
      return {ok:false,reason:'Finish the game in progress before changing programs.'};
    const ai=m.ai??={},vault=m.schoolVault??={};
    const incoming=ai[next.id]||CS.packs.newPlaybook(),ledger=cleanSchoolLedger(vault[next.id]);
    if(m.playbook){
      m.playbook.staffLoans=m.schemeGrants||{};
      ai[old.id]=m.playbook;
    }
    vault[old.id]=schoolCardLedger(m);
    for(const key of SCHOOL_CARD_FIELDS)delete m[key];
    for(const key of ['postseasonBattle','recordedBattleSeed','lastPostseasonGameId'])delete m[key];
    m.schoolId=next.id;m.playbook=incoming;
    m.schemeGrants=incoming.staffLoans||{};delete incoming.staffLoans;
    delete ai[next.id];delete vault[next.id];
    Object.assign(m,ledger);
    return {ok:true};
  }
  function userPlaybook(){const m=cardMeta();if(!m.playbook&&CS.packs)m.playbook=CS.packs.newPlaybook();return m.playbook}

  // ============================================================== 2. integration framework
  // An integration: {id, label, about, default:true, hooks:{launch, afterGame, weekTick}}.
  //   launch(ctx)    ctx = {cfg, g, home, away, me, opp, userSide}. Adjust the battle's launch config.
  //   afterGame(ctx) ctx = {b (the finished battle), userSide, me, opp, coached}. Feed results back.
  //   weekTick(ctx)  ctx = {week, year}. Runs after each simulated week.
  const INTEGRATIONS=[];
  function registerCardIntegration(x){if(!x?.id||INTEGRATIONS.some(i=>i.id===x.id))throw new Error(`Bad or duplicate card integration ${x?.id}`);INTEGRATIONS.push(x);return x}
  function integrationOn(x){const s=universe?.callSheet?.settings?.integrations?.[x.id];return s===undefined?x.default!==false:!!s}
  function runHook(name,ctx){
    for(const x of INTEGRATIONS){if(!x.hooks?.[name]||!integrationOn(x))continue;
      try{x.hooks[name](ctx)}catch(err){console.error(`Call Sheet integration "${x.id}" (${name}) failed:`,err)}}
    return ctx;
  }

  // Program edges: scheme fit (per side), this week's prep, home crowd, coordinator play-calling.
  const PROGRAM_EDGES=registerCardIntegration({id:'program-edges',label:'Program edges',about:'Your schemes, weekly prep, home crowd and play-callers give labeled bonuses in the duels.',
    hooks:{launch(ctx){
      const info=(team,opp,home)=>{
        const fam=side=>{try{const f=schemeFamiliarity(team,side);return Number.isFinite(Number(f))?Number(f):100}catch(err){return 100}};
        const wp=team.weeklyPrep,post=postseasonCoachingPrepFor(team,opp.name);
        const prep=post?[...(post.focuses||[])]:universe.phase==='regular'&&wp&&wp.opponent===opp.name&&wp.year===universe.year&&wp.week===universe.week?[...(wp.focuses||[])]:[];
        const cs=cardMeta(),current=cleanCoachPath(cs.coachPath,cs.games);
        const attack=(team.staff?.OC?.playCall||0)>=(team.staff?.DC?.playCall||0);
        const scheme=String(team.offScheme||'');
        const cpu=attack?['off',/pass|air|spread/i.test(scheme)?'boot':'zone','money']:['def',/press|man/i.test(team.defScheme||'')?'break':'gaps','stop'];
        const path=team===ctx.me?current:cpu.slice(0,current.length);
        return{familiarity:{off:fam('off'),def:fam('def')},prep,home,capacity:globalThis.DynastyFacilities?.stadiumCapacity?.(team)||team.stadiumCapacity||null,rivalry:!!ctx.cfg.rivalry,coaching:coachPathEffects(path)};
      };
      ctx.cfg.program={home:info(ctx.home,ctx.away,!ctx.cfg.neutral),away:info(ctx.away,ctx.home,false)};
    }}});

  // Signature cards follow their players: graduates retire to the Ring of Honor, transfers take theirs along.
  function careerLine(c={}){
    const out=[];if(c.passYds)out.push(`${c.passYds} pass yds`);if(c.rushYds>99)out.push(`${c.rushYds} rush yds`);if(c.recYds>99)out.push(`${c.recYds} rec yds`);
    if(c.sacks)out.push(`${c.sacks} sacks`);if(c.intDef||c.int)out.push(`${c.intDef||c.int} INT`);if(!out.length&&c.tackles)out.push(`${c.tackles} tackles`);
    return out.slice(0,2).join(' · ');
  }
  let loadingSignatureArchive=null;
  function syncSignatures(meta,me){
    if(!meta.playbook||!me)return[];
    const owners=new Map();for(const team of universe.teams)for(const p of team.roster||[])owners.set(String(p.id),{team,p});
    const books=[{team:me,pb:meta.playbook},...Object.entries(meta.ai||{}).map(([id,pb])=>({team:universe.teams.find(t=>String(t.id)===id),pb})).filter(x=>x.team&&x.team.id!==me.id)];
    const moves=[],seen=new Set(),lineups=new Map();let needsArchive=false;
    const roleFor=(p,team,old)=>{let lu=lineups.get(team.id);if(!lu){lu=CS.adapter.lineupFromTeam(team).lineup;lineups.set(team.id,lu)}
      return [...Object.entries(lu.off),...Object.entries(lu.def)].find(([,bp])=>bp.id===String(p.id))?.[0]||old||Object.keys(CS.adapter.POS_FALLBACK).find(r=>CS.adapter.POS_FALLBACK[r][0]===p.pos)};
    for(const {team,pb} of books)for(const pile of ['signatures','reserveSignatures']){
      pb[pile]=(pb[pile]||[]).filter(sg=>{
        const id=String(sg.playerId),owner=owners.get(id);
        if(owner?.team.id===team.id){
          if(seen.has(id))return false;seen.add(id);
          const role=roleFor(owner.p,team,sg.role);if(role&&sg.role)Object.assign(sg,CS.signatures.specFor(CS.adapter.toBattlePlayer(owner.p,role),sg));return true;
        }
        if(owner){
          const target=owner.team.id===me.id?meta.playbook:aiPlaybookFor(owner.team),role=roleFor(owner.p,owner.team,sg.role);
          const incoming=role?CS.signatures.specFor(CS.adapter.toBattlePlayer(owner.p,role),sg):sg;
          target.signatures??=[];target.reserveSignatures??=[];
          if(![...target.signatures,...target.reserveSignatures].some(x=>String(x.playerId)===id)){
            CS.signatures.remember(incoming,`${universe.year} · Transferred from ${team.name} to ${owner.team.name}.`);
            (target.signatures.length<(owner.team.id===me.id?(CS.signatures.slotsFor?CS.signatures.slotsFor(target):CS.signatures.SLOTS):2)?target.signatures:target.reserveSignatures).push(incoming);CS.signatures.register(incoming);
            (target.history??=[]).push({id:incoming.id,kind:'transfer-in',side:incoming.side,from:team.name});
          }
          (pb.history??=[]).push({id:sg.id,kind:'departed',side:sg.side,to:owner.team.name});
          if(team.id===me.id)moves.push({name:sg.name,how:'transfer',to:owner.team.name});
          if(owner.team.id===me.id)moves.push({name:sg.name,how:'arrived',from:team.name});
        }else if((universe.transferPortal||[]).some(x=>String(x.p?.id)===id)){
          // A portal entrant temporarily has no roster owner. Keep the signature until placement.
          return true;
        }else{
          const arch=(universe.playerArchive||[]).find(x=>String(x.id)===id);
          // Hot saves omit archived players until their separate archive is loaded.
          if(!arch&&archiveIsDeferred()){needsArchive=true;return true}
          if(arch){if(!(pb.ringOfHonor||[]).some(x=>String(x.playerId)===id))(pb.ringOfHonor??=[]).push({...sg,...(meta.players?.[id]?{cardCareer:cleanCardCareer(meta.players[id])}:{}),career:careerLine(arch.career),exit:arch.exitReason||'',year:arch.retiredYear||universe.year});
            if(team.id===me.id)moves.push({name:sg.name,how:'ring',exit:arch.exitReason||''});
          }else{(pb.history??=[]).push({id:sg.id,kind:'departed',side:sg.side});if(team.id===me.id)moves.push({name:sg.name,how:'left'})}
        }
        return false;
      });
    }
    if(needsArchive&&loadingSignatureArchive!==universe){
      const target=universe;loadingSignatureArchive=target;
      ensureArchiveLoaded().then(()=>{
        if(universe!==target||target.callSheet!==meta||selected()?.id!==me.id||archiveIsDeferred()||!integrationOn(SIGNATURE_LINK))return;
        syncSignatures(meta,me);autosaveAfter('game');
      }).catch(err=>console.warn('Signature archive unavailable; keeping cards until the next check.',err)).finally(()=>{
        if(loadingSignatureArchive===target)loadingSignatureArchive=null;
      });
    }
    return moves;
  }
  const SIGNATURE_LINK=registerCardIntegration({id:'signature-graduation',label:'Signature cards follow players',about:'Transfers bring their signatures to their new program; graduates retire to the Ring of Honor. Extra signatures stay in your collection.',
    hooks:{launch(ctx){ctx.cfg.moves=syncSignatures(cardMeta(),ctx.me)},weekTick(){syncSignatures(cardMeta(),selected())},offseason(){syncSignatures(cardMeta(),selected())}}});

  // Scouting fog: until your staff knows the opponent well, their players' ratings show as ranges.
  const FOG_LINK=registerCardIntegration({id:'scouting-fog',label:'Scouting fog',about:'Opponent ratings show as ranges until your film confidence is high. Scouting sharpens them.',
    hooks:{launch(ctx){
      ctx.cfg.scouting={confidence:filmConfidence(ctx.me,ctx.opp,ctx.g)};
    }}});
  // Postseason games after a layoff (bowls, playoff rounds, the title game; not the conference championship, which
  // follows the season directly) get an extra week of film: +6 confidence, within the staff formula's 94 ceiling.
  const PREP_WEEK=6,PREP_CAP=94;
  const prepWeekFor=g=>!!(g?.postseason&&g.stage&&g.stage!=='conference');
  function filmConfidence(me,opp,g=null){let confidence=70;try{const r=v0102WeeklyOpponentReport(me,opp);if(Number.isFinite(Number(r?.confidence)))confidence=Number(r.confidence)}catch(err){}
    return prepWeekFor(g)?Math.min(PREP_CAP,confidence+PREP_WEEK):confidence}
  // Coordinator and head coach hiring: show how a candidate would change the card battle's film read, as a band (the
  // ratings themselves stay letter grades). Uses Dynasty's own staff-confidence formula on a copy of the staff.
  const FILM_BAND=c=>{const f=CS.battle.filmFog(c);return f.exact?'High (exact grades)':f.spread===1?'Medium (one-point ranges)':'Low (wide ranges)'};
  function hireFilmEffect(o,c){
    if(!o||!c||!['OC','DC','HC'].includes(o.slot)||typeof v0102WeeklyStaffConfidence!=='function'||!integrationOn(FOG_LINK))return null;
    const t=T(o.schoolName)||selected();if(!t||t.id!==selected()?.id)return null;
    const now=v0102WeeklyStaffConfidence(t),staff={...t.staff,[o.slot]:{...(t.staff?.[o.slot]||{}),playCall:c.playCall,development:c.development}};
    const after=v0102WeeklyStaffConfidence({...t,staff}),a=FILM_BAND(now),b=FILM_BAND(after);
    return{now:a,after:b,change:Math.sign(after-now),text:a===b?`Card film read stays ${a}${after>now?', a little sharper':after<now?', a little blurrier':''}.`:`Card film read: ${a} → ${b}.`};
  }
  if(typeof candidateCardHTML==='function'){
    const candidateBase=candidateCardHTML;
    candidateCardHTML=function candidateCardWithFilm(o,c){
      const html=candidateBase(o,c);let fx=null;try{fx=hireFilmEffect(o,c)}catch(err){console.error(err)}
      // Right under the ratings row (Recruit · Develop · Evaluate · Call · Adapt).
      return fx?html.replace(/(· Adapt [^<]*<\/div>)/,`$1<div class="small cs-hire-film" data-film-change="${fx.change}">${escH(fx.text)}</div>`):html;
    };
  }
  // Before kickoff: how sharply you will see their grades, and what actually changes that (staff, not recruiting).
  function filmNote(me,opp,g=null){
    if(!me||!opp||!integrationOn(FOG_LINK))return null;const f=CS.battle.filmFog(filmConfidence(me,opp,g)),prep=prepWeekFor(g)?` · includes +${PREP_WEEK} postseason film`:'';
    return{...f,prep:!!prep,text:(f.exact?`Film ${f.confidence}% · exact grades`:`Film ${f.confidence}% · ranges (${f.nextAt}% ${f.nextAt===82?'= exact':'narrows them'})`)+prep};
  }

  // Practice reps: this week's prep focus trains the matching cards toward evolution.
  const PRACTICE={pass_protection:['deep_cross','pa_boot'],run_blocking:['inside_zone','outside_zone','power'],explosive_pass:['deep_cross','pa_boot'],
    run_fits:['run_fit','cover3'],coverage:['two_high','cover1'],pressure:['zone_pressure','cover1']};
  const PRACTICE_REPS=5;
  function practiceReps(team,opp){
    const post=postseasonCoachingPrepFor(team,opp.name),wp=post||team.weeklyPrep;
    if(!wp||wp.opponent!==opp.name||wp.year!==universe.year||(!post&&(universe.phase!=='regular'||wp.week!==universe.week)))return{};
    const out={};for(const f of wp.focuses||[])for(const root of PRACTICE[f]||[])out[root]=(out[root]||0)+PRACTICE_REPS;
    return out;
  }
  const PRACTICE_LINK=registerCardIntegration({id:'practice-reps',label:'Practice builds mastery',about:'Each week’s prep focus adds mastery reps to the matching cards.',
    hooks:{
      launch(ctx){ctx.cfg.practiceReps=practiceReps(ctx.me,ctx.opp)}, // a coached game: the battle adds them
      afterGame(ctx){if(ctx.coached)return;const pb=userPlaybook();for(const [root,n] of Object.entries(practiceReps(ctx.me,ctx.opp)))CS.evolution?.addReps(pb,root,n)}
    }});

  const FILM_PREP={
    protection:{
      focus:'pass_protection',name:'Pass Protection',title:'Protection film',area:'pass protection',archive:'cardProtection',
      trouble:s=>!!s&&(s.sacks>=2||s.attempts>=4&&s.lost>=3&&s.lost/s.attempts>=.4),
      evidence(s){
        const sacks=`${s.sacks} ${s.sacks===1?'sack':'sacks'}`;
        return s.attempts?`${s.lost}/${s.attempts} protection duels lost (${Math.round(s.lost/s.attempts*100)}%) and ${sacks}`:'no protection duels';
      },
      effect:opp=>`+1 Protection vs ${opp}`,
      mastery:'Deep Cross, PA Boot +5 reps',
      noSnaps:'No protection duels were played.',
    },
    runDefense:{
      focus:'run_fits',name:'Run Fits',title:'Run defense film',area:'run defense',archive:'cardRunDefense',
      trouble:s=>!!s&&s.attempts>=8&&(s.yards/s.attempts>=4.5||s.explosives>=2),
      evidence:s=>s.attempts?`${s.attempts} designed ${s.attempts===1?'run':'runs'} for ${s.yards} yards (${(s.yards/s.attempts).toFixed(1)} per carry), with ${s.explosives} gains of 10+`:'no designed runs',
      effect:opp=>`+1 Gate vs ${opp} runs`,
      mastery:'Run Fit, Cover 3 +5 reps',
      noSnaps:'No Run Fits bonus was applied.',
    }
  };
  function filmReviewText(kind,raw){
    const review=cleanCardFilmReview(kind,raw);if(!review)return '';
    const info=FILM_PREP[kind];
    const applied=review.prepared?`${info.name} prep applied on ${review.prepared} ${review.prepared===1?'snap':'snaps'}.`:`${info.name} prep was in the plan.`;
    if(review.before)return `${applied} Week ${review.fromWeek} had ${info.evidence(review.before)}. This game had ${info.evidence(review)}.`;
    if(review.prepared)return `${applied} ${info.evidence(review)}.`;
    if(review.planned)return `${applied} ${info.noSnaps}`;
    return info.trouble(review)?`Film flagged ${info.area}: ${info.evidence(review)}.`:'';
  }
  function cleanTurningPoints(list){
    return Array.isArray(list)?list.slice(0,5).filter(tp=>tp&&typeof tp==='object').map(tp=>({
      ...(Array.isArray(tp.practice)?{practice:tp.practice.slice(0,12).filter(o=>o&&typeof o.name==='string'&&typeof o.actual==='string')
        .map(o=>({name:o.name.slice(0,80),actual:o.actual.slice(0,110),detail:String(o.detail||'').slice(0,310)}))}:{}),
      snap:Number(tp.snap)||1,quarter:Number(tp.quarter)||1,down:Number(tp.down)||1,distance:Number(tp.distance)||10,
      playName:String(tp.playName||'Play'),defName:String(tp.defName||'Defense'),
      yards:Number(tp.yards)||0,swungBy:String(tp.swungBy||'Key snap'),result:String(tp.result||''),
      counterId:tp.counterId?String(tp.counterId):null,counterName:tp.counterName?String(tp.counterName):null
    })):[];
  }
  function latestTurningFilm(){
    const cs=universe?.callSheet,film=cs?.lastTurningPoints,teamId=String(selected()?.id);
    if(!film||film.year!==universe.year||!Array.isArray(film.points)||!film.points.length)return null;
    // V39 stored the owner on the accompanying prep film, even before the game archive is loaded.
    const owner=film.teamId??[cs.protectionFilm,cs.runDefenseFilm].find(f=>f?.gameId===film.gameId)?.teamId;
    if(owner!=null)return String(owner)===teamId?film:null;
    const game=(universe.gameArchive||[]).find(g=>g.id===film.gameId);
    return game?.classicDrive?.side&&String(game[game.classicDrive.side]?.id)===teamId?film:null;
  }
  function turningPracticeChoices(points){
    if(!upgradesOn()||universe.phase!=='regular'||universe.liveGameDay||deckEditsLocked())return new Map();
    const available=new Map(installable().filter(x=>x.need>x.reps).map(x=>[x.root,x]));
    return new Map(points.map(tp=>CS.evolution.rootOf(tp?.counterId)).filter(root=>available.has(root)).map(root=>[root,available.get(root)]));
  }
  function turningPointFilmHTML(points,interactive=false){
    const list=cleanTurningPoints(points);if(!list.length)return '';
    const choices=interactive?turningPracticeChoices(list):new Map(),focus=universe.callSheet?.installFocus;
    const prompt=choices.size?'<p class="cpn-foot">Pick one. Reps land at week’s end.</p>':'';
    const rows=list.map(tp=>{
      const root=CS.evolution.rootOf(tp.counterId),choice=choices.get(root);
      choices.delete(root);
      const name=escH(tp.counterName||cardName(tp.counterId));
      const preview=interactive&&tp.counterId?`<button type="button" class="cpn-link" data-try-turning-card="${escH(tp.counterId)}">Preview ${name}</button>`:'';
      const afterReps=choice?Math.min(choice.need,choice.reps+INSTALL_REPS):0;
      const readyText=choice&&afterReps>=choice.need?' · ready to evolve':'';
      const train=!choice?'':root===focus?`<span class="cpn-foot" data-turning-confirmed tabindex="-1">${escH(choice.name)} scheduled for +${INSTALL_REPS} mastery reps (${afterReps}/${choice.need}${readyText}) when you advance.</span>`:
        `<button type="button" class="cpn-link" data-train-turning-card="${escH(root)}">Train ${escH(choice.name)} (+${INSTALL_REPS} → ${afterReps}/${choice.need}${readyText})</button>`;
      const period=tp.quarter<=4?`Q${tp.quarter}`:tp.quarter===5?'OT':`OT${tp.quarter-4}`;
      const practice=tp.practice?.length?`<details class="cpn-what-if"><summary>Try a different call</summary>
        <p class="cpn-foot">Same players and rolls. Try a base call without extra tactics. The final stands.</p>
        ${tp.practice.map(p=>`<details><summary>${escH(p.name)}</summary><p class="cpn-foot"><b>${escH(p.actual)}</b> · ${escH(p.detail)}</p></details>`).join('')}</details>`:'';
      return `<li><b>${period} · ${tp.down}&amp;${tp.distance} · ${escH(tp.swungBy)}</b> · ${escH(tp.playName)} vs ${escH(tp.defName)} (${tp.yards>=0?'+':''}${tp.yards} yd)${practice}${preview||train?`<div class="cpn-film-actions">${preview}${train}</div>`:''}${preview?'<p class="cpn-foot cpn-practice-result" role="status" data-turning-status></p>':''}</li>`;
    }).join('');
    const previewNote=interactive&&!prompt?'<p class="cpn-foot" data-turning-preview-only>These clips are preview-only (cards are unequipped, maxed, or lack an evolution branch). <button type="button" class="cpn-link" data-focus-install-picker>Choose another card to practice</button></p>':'';
    return `<section${interactive?' id="turningPointFilm" tabindex="-1"':''} class="cpn-turning-film" aria-label="Turning-point drive film"><h3>Turning-point drive film</h3>${prompt}${previewNote}<ul>${rows}</ul></section>`;
  }
  function openTurningFilm(){
    if(!latestTurningFilm())return;
    document.getElementById('gameDialog')?.close();
    goToTab('deckroom');
    const film=document.querySelector('#deckroom #turningPointFilm');
    globalThis.DynastySubpages?.reveal(film);film?.focus();
  }
  // Keep the latest samples available when old game archives haven't been loaded yet.
  function recordCardFilm(record,film){
    const me=selected();
    if(!record?.id||!me)return {};
    const meta=cardMeta(),reviews={};
    for(const [kind,info] of Object.entries(FILM_PREP)){
      const sample=CARD_FILM_SAMPLES[kind](film?.own?.[kind]);if(!sample)continue;
      const key=kind+'Film',last=meta[key];
      if(last?.gameId!==record.id){
        const consecutive=last?.year===record.season&&last.teamId===String(me.id)&&last.week<record.week&&
          !(me.schedule||[]).some(g=>g.played&&g.week>last.week&&g.week<record.week);
        const review=sample.planned&&consecutive&&info.trouble(last)?{...sample,before:CARD_FILM_SAMPLES[kind](last),fromWeek:last.week}:sample;
        record[info.archive]=review;
        meta[key]={...review,gameId:record.id,teamId:String(me.id),year:record.season,week:record.week};
      }
      reviews[kind+'Review']=filmReviewText(kind,meta[key]);
    }
    const tp=cleanTurningPoints(film?.turningPoints);
    if(tp.length){
      record.turningPoints=tp;
      meta.lastTurningPoints={gameId:record.id,teamId:String(me.id),year:record.season,week:record.week,points:tp};
    }else if(meta.lastTurningPoints?.gameId!==record.id)delete meta.lastTurningPoints;
    return reviews;
  }
  function filmPrepChoice(kind){
    if(!Object.hasOwn(FILM_PREP,kind))return null;
    const info=FILM_PREP[kind],film=universe.callSheet?.[kind+'Film'],me=selected(),g=findUserGame();
    if(!g||!me||!info.trouble(film)||!integrationOn(PROGRAM_EDGES)||film.year!==universe.year||film.teamId!==String(me.id)||film.week>=g.week)return null;
    if((me.schedule||[]).some(game=>game.played&&game.week>film.week&&game.week<g.week))return null;
    const opp=T(g.home===me.name?g.away:g.home);if(!opp)return null;
    const focuses=v0102WeeklyApi.normalizeFocuses(v0102WeeklyPrepFor(me,opp.name)?.focuses);
    const already=focuses.includes(info.focus),full=focuses.length>=v0102WeeklyApi.MAX_POINTS;
    const locked=!!(universe.liveGameDay||v2InteractiveGameDay||universe.callSheet.activeBattle?.seed===battleSeed(g));
    return{me,opp,focuses,already,full,locked};
  }
  function applyFilmPrep(kind){
    const choice=filmPrepChoice(kind);
    if(!choice||choice.already||choice.full||choice.locked)return false;
    if(!v0102SetWeeklyPrep(choice.me,choice.opp,[...choice.focuses,FILM_PREP[kind].focus]))return false;
    autosaveAfter('game');return true;
  }

  // The facilities rating is already earned through Dynasty Lab's building projects.
  const FACILITY_LINK=registerCardIntegration({id:'facility-playbook',label:'Facilities support the playbook',about:'Facilities 75 unlock 16 play/tactic slots; 90 unlock 18 and a 4th active signature slot. Earned capacity stays unlocked.',
    hooks:{launch(ctx){syncProgramCapacity(ctx.me,userPlaybook());ctx.cfg.playbook=userPlaybook()},weekTick(){syncProgramCapacity(selected(),userPlaybook())},offseason(){syncProgramCapacity(selected(),userPlaybook())}}});
  function syncProgramCapacity(team,pb){if(team&&pb&&integrationOn(FACILITY_LINK))CS.program.syncCapacity(pb,team);return pb}
  function trainingFor(team,pb){
    const support={},roster=new Map((team.roster||[]).map(p=>[String(p.id),p])),lineup=gameLineup(team).lineup;
    for(const side of ['off','def'])for(const [role,bp] of Object.entries(lineup[side])){const p=roster.get(bp.id);if(p)support[role]=resolveDevelopmentCoaching(team,p).modifier}
    return CS.program.trainingRates(team,pb,support);
  }
  const STAFF_LINK=registerCardIntegration({id:'staff-mastery',label:'Coaches teach the playbook',about:'Coordinator development, coaching specialties and player relationships add up to 30% mastery on plays actually used.',
    hooks:{launch(ctx){ctx.cfg.trainingRates=trainingFor(ctx.me,userPlaybook())}}});
  const RECRUIT_LINK=registerCardIntegration({id:'playbook-recruiting',label:'Recruit with your playbook',about:'A recruit’s archetype strengths matching your active playbook add a small, visible contribution to the existing recruiting pitch.',hooks:{}});
  function playbookForTeam(team){const cs=universe?.callSheet;if(!cs)return null;return team.id===selected()?.id?cs.playbook:cs.ai?.[team.id]||null}
  function recruitingFit(team,recruit){
    const fit=CS.program.prospectFit(playbookForTeam(team),recruit);
    return{...fit,bonus:integrationOn(RECRUIT_LINK)?Math.round(Math.min(3,fit.bonus*(recruit.priority==='Scheme Fit'?1.2:1))*10)/10:0};
  }
  const pitchBreakdownBase=recruitPitchBreakdown;
  recruitPitchBreakdown=function recruitPitchWithPlaybook(team,recruit){
    const items=pitchBreakdownBase(team,recruit);if(!universe?.callSheet||!integrationOn(RECRUIT_LINK))return items;
    const fit=recruitingFit(team,recruit);if(fit.bonus>0)items.push(['Active playbook fit',fit.bonus]);return items;
  };

  // AI playbooks: every program on your schedule (and your rival) builds a playbook through the season.
  function aiSpec(team){const c=CS.adapter.coachFromTeam(team);return{passRate:c.passRate,discipline:c.discipline}}
  function aiPlaybookFor(team){const m=cardMeta(),pb=m.ai[team.id]??=CS.packs.newPlaybook();return syncProgramCapacity(team,pb)}
  function trackedPrograms(){
    const me=selected();if(!me)return[];
    const names=new Set((me.schedule||[]).map(g=>g.home===me.name?g.away:g.home));
    const rival=(me.protectedRivalIds||[])[0];
    return universe.teams.filter(t=>t!==me&&(names.has(t.name)||t.id===rival));
  }
  function takenLegendaries(exceptId){
    const m=cardMeta(),out=[...(m.playbook?.legendaries||[])];
    for(const [id,pb] of Object.entries(m.ai))if(String(id)!==String(exceptId))out.push(...(pb.legendaries||[]));
    // Existing program packs promise their exact IDs. Keep their unclaimed one-of-ones out
    // of subsequent draws and game-pack exchanges until the program pack is resolved.
    for(const desk of [m,...Object.values(m.schoolVault||{})])for(const p of desk.rewardPacks||[])
      for(const id of p.cards)if(CS.data.rarityOf(id)==='legendary')out.push(id);
    return out;
  }
  function aiWeek(team){
    const pb=aiPlaybookFor(team),spec=aiSpec(team),games=(team.w||0)+(team.l||0);
    let before=(pb.record.w||0)+(pb.record.l||0);
    // Old saves have no year stamp; a reset team record identifies their first new season.
    if((pb.recordYear!=null&&pb.recordYear!==universe.year)||games<before){pb.record={w:0,l:0};before=0}
    pb.recordYear=universe.year;
    if(games<=before)return null; // no new game this week
    const won=(team.w||0)>(pb.record.w||0);pb.record={w:team.w||0,l:team.l||0};
    const pack=CS.packs.openPack(pb,{won,seed:`ai:${universe.year}:${universe.week}:${team.id}`,worldTaken:takenLegendaries(team.id)});
    const news=[];
    if(pack.cards.length){
      const rng=DynastyRng.create(`aipick:${universe.year}:${universe.week}:${team.id}`);
      const pick=CS.world.aiPick(spec,pack,pb,rng);let over=CS.packs.applyPick(pb,pick).over,guard=0;
      while(over&&guard++<4){CS.world.aiCut(spec,pb,over);over=CS.packs.overCapacity(pb)}
      news.push({team:team.name,card:pick.id,rarity:pick.rarity});
    }
    for(const id of pb.off.base.concat(pb.def.base))CS.evolution.addReps(pb,CS.evolution.rootOf(id),4);
    const lineup=CS.adapter.lineupFromTeam(team).lineup,ready=CS.evolution.ready(pb,{lineup})[0];
    if(ready){const open=ready.options.filter(id=>!ready.locks?.[id]);
      if(open.length){const pick=open.length>1&&CS.world.fit(spec,open[1])>CS.world.fit(spec,open[0])?open[1]:open[0];CS.evolution.evolve(pb,ready.rootId,pick,{lineup});news.push({team:team.name,evolved:pick})}}
    return news;
  }
  registerCardIntegration({id:'ai-playbooks',label:'Opponents build playbooks',about:'Programs on your schedule open packs, pick by identity and evolve cards every week, and play you with them.',
    hooks:{
      weekTick(ctx){ctx.news=(ctx.news||[]).concat(...trackedPrograms().map(aiWeek).filter(Boolean))},
      launch(ctx){const pb=cardMeta().ai[ctx.opp.id];if(pb)ctx.cfg.oppPlaybook=JSON.parse(JSON.stringify(pb))}
    }});

  // ============================================================== 3. game day and simulated games
  // Postseason: the user's conference championship, bowl or playoff round, worked out exactly as the stage pairs it.
  const POST_PHASES=['confReady','bowlReady','playoffReady'];
  function postStageOf(label){return/National Championship/.test(label)?'title':/^(Round of 16|Quarterfinal|Semifinal)$/.test(label)?'playoff':/ Bowl$/.test(label)?'bowl':/ Championship$/.test(label)?'conference':null}
  function postGameFor(home,away,label,week){
    const me=selected();
    return{postseason:true,stage:postStageOf(label),label,week,home:home.name,away:away.name,homeId:home.id,awayId:away.id,conf:false,neutral:true,
      played:false,seed:`card:post:${universe.year}:${label}:${me.id}`};
  }
  function postseasonCardGame(){
    const me=selected();if(!me||!universe||!POST_PHASES.includes(universe.phase))return null;
    const mine=([a,b])=>a&&b&&(a.id===me.id||b.id===me.id);
    if(universe.phase==='confReady'){
      if(!allConfs().includes(me.conference))return null;const st=confStand(me.conference);
      return st.length>=2&&mine(st)?postGameFor(st[0],st[1],`${me.conference} Championship`,13):null;
    }
    if(universe.phase==='bowlReady'){
      const f=bowlField();for(let i=0;i+1<f.length;i+=2)if(mine([f[i],f[i+1]]))return postGameFor(f[i],f[i+1],bowlNameFor(i/2),13);
      return null;
    }
    const up=globalThis.DynastyGameEngineV2LabBridge?.playoffUpcoming?.();const pair=up?.pairs.find(mine);
    return pair?postGameFor(pair[0],pair[1],up.label,up.week):null;
  }
  // A postseason battle in progress (or finished, with its pack still to open) stays the current game until it closes.
  function openPostseasonBattle(){
    const cs=universe?.callSheet,pb=cs?.postseasonBattle;
    return pb&&pb.year===universe.year&&cs.activeBattle?.seed===pb.seed?pb:null;
  }
  function battleSeed(g){return g?.seed||`card:${universe.year}:${g?.week}:${selected().id}`}
  function currentCardGame(){
    const open=openPostseasonBattle();
    if(open){const home=teamById(open.homeId),away=teamById(open.awayId);if(home&&away)return{...postGameFor(home,away,open.label,open.week),played:universe.callSheet.recordedBattleSeed===open.seed}}
    if(universe&&POST_PHASES.includes(universe.phase))return postseasonCardGame();
    const next=findUserGame();if(next)return next;
    const me=selected(),key=universe?.callSheet?.activeBattle?.seed;
    return me&&key?(universe.schedule?.[universe.week]||[]).find(g=>(g.home===me.name||g.away===me.name)&&key===`card:${universe.year}:${g.week}:${me.id}`)||null:null;
  }
  function cardGameBlocker(){
    if(!universe||!selected())return'Start or load a dynasty first.';
    if(POST_PHASES.includes(universe.phase)||openPostseasonBattle()){
      const g=currentCardGame();
      if(!g)return universe.phase==='bowlReady'&&seedField().some(t=>t.id===selected().id)?'Your program is in the playoff. Sim the bowls to reach your first-round game.':'Your program has no postseason game to coach in this round.';
      if(hasPendingCareerChoice())return'Choose your next job before playing this game.';
      if(universe.liveGameDay)return'A Classic Game Day is in progress. Finish it first.';
      return null;
    }
    if(universe.phase!=='regular')return'There is no card game to coach right now.';
    const g=currentCardGame();if(!g)return'There is no game for your program this week.';
    if(g.played&&universe.callSheet?.activeBattle?.seed!==battleSeed(g))return'This week\'s game is already complete.';
    if(hasPendingCareerChoice())return'Choose your next job before playing this week.';
    if(hasPendingWeeklyDecisions())return'Make this week’s decisions first.';
    if(universe.liveGameDay)return'A Classic Game Day is in progress. Finish it first.';
    return null;
  }
  function battleWeather(c){
    if(!c||c.roof==='dome')return'clear';
    if(Number(c.precip)>0)return Number(c.temp)<=34?'snow':'rain';
    if(Number(c.wind)>=16)return'wind';
    return'clear';
  }
  // Eligibility comes from Dynasty Lab itself. The plain ID snapshot crosses the battle iframe boundary.
  // Keep spring practice separate: redshirts may practice, but cannot appear in a scheduled game.
  function availabilityFor(team){
    const roster=team.roster||[];
    return{
      unavailableIds:roster.filter(p=>!gameAvailable(p)).map(p=>String(p.id)),
      limitedIds:roster.filter(p=>p?.injury?.status==='limited').map(p=>String(p.id))
    };
  }
  function gameLineup(team){return CS.adapter.lineupFromTeam(team,availabilityFor(team))}
  function visitingRecruitsForGame(me,g){
    if(!me||!g||g.postseason||g.neutral||g.home!==me.name)return[];
    const ownerOf=globalThis.DynastyRecruitingActions?.visitWeekendOwner,pb=userPlaybook();
    const deckIds=[...(pb?.off?.base||[]),...(pb?.off?.wrinkles||[]),...(pb?.def?.base||[]),...(pb?.def?.wrinkles||[])];
    const byName=new Map(deckIds.map(id=>[CS.packs.cardDef(id)?.name,id]).filter(([n])=>n));
    return (universe?.recruits||[]).filter(r=>{
      if(!r?.visit||r.committed)return false;
      const vw=Number(r.visitWeek);if(vw!==g.week&&vw!==universe.week+1)return false;
      if(typeof ownerOf==='function'){const owner=ownerOf(r);if(owner!=null&&String(owner)!==String(me.id))return false}
      return true;
    }).sort((a,b)=>(b.stars||0)-(a.stars||0)).slice(0,3).map(r=>{
      const fit=recruitingFit(me,r),role=CS.adapter.POS_FALLBACK?.[r.pos]?.[0]||null;
      const side=role&&Object.hasOwn(CS.data.OFF_ROLES||{},role)?'off':'def';
      const playIds=(fit.plays||[]).map(n=>byName.get(n)).filter(Boolean);
      return{id:String(r.id),name:r.name,pos:r.pos,stars:r.stars||3,portraitSeed:r.portraitSeed||`rec-${r.id}`,role,side,playNames:fit.plays||[],playIds};
    });
  }
  // Use the same year, school and injury adjustment as the season audit.
  // A snap is evidence for this game. Only recording a final adds an appearance.
  function roleStakesFor(me){
    const open=[];
    for(const p of me.roster||[]){
      const q=p.promises?.find(q=>q.type==='EARLY_ROLE'&&q.status==='ACTIVE'&&q.schoolId===me.id&&q.firstSeason===universe.year);
      if(!q)continue;
      const expected=Math.min(q.expectedGames,Math.max(0,12-promiseInjuryWeeks(p,universe.year))),played=p.stats?.games||0;
      if(played<expected)open.push({id:String(p.id),name:p.name,pos:p.pos,expected,played});
    }
    return open.sort((a,b)=>(b.expected-b.played)-(a.expected-a.played));
  }
  function targetPlaysFor(me){
    const targets=(universe?.recruits||[]).filter(r=>r?.targeted&&!r.committed).slice(0,6);
    const out=new Set();for(const r of targets)for(const n of recruitingFit(me,r).plays||[])out.add(n);
    return [...out];
  }
  function applyVisitorBuzz(me,visitorBuzz,week,seed){
    if(!me||!Array.isArray(visitorBuzz)||!visitorBuzz.length)return;
    const meta=cardMeta();meta.visitorBuzzKeys??=[];
    const key=seed?`vis:${seed}`:`vis:${universe.year}:${week}`;
    if(meta.visitorBuzzKeys.includes(key))return;
    meta.visitorBuzzKeys.push(key);
    for(const v of visitorBuzz){
      if(!v?.hits)continue;
      const r=(universe?.recruits||[]).find(x=>String(x.id)===String(v.id)&&!x.committed);if(!r)continue;
      // Recruit interest is a single score for the controlled program.
      const before=Number(r.interest)||0;
      r.interest=clamp(Math.round((before+Math.min(3,v.hits*1.5))*10)/10,0,100);
      const gain=Math.round((r.interest-before)*10)/10;
      rewardMoment(`${v.name} (${v.stars}★ ${v.pos}) left his Week ${week} visit impressed (+${gain} interest).`);
    }
  }
  // Everything a battle needs for this week's game, from the dynasty, after every integration has had its say.
  function filmMemoryFor(side,year,week){return{history:cardMeta().opponentStudy,side,year,week}}
  function playerMilestonesFor(me){
    if(!me||!Array.isArray(me.roster)||typeof seasonScore!=='function')return{};
    const out={};
    const heisman=new Map();
    if((universe?.week||0)>=4&&typeof allActivePlayers==='function'){
      const top=allActivePlayers().filter(x=>x.p?.stats?.games>0).sort((a,b)=>seasonScore(b.p,b.t)-seasonScore(a.p,a.t)).slice(0,5);
      top.forEach((x,i)=>{if(x.t?.id===me.id)heisman.set(String(x.p.id),i+1)});
    }
    const rules={
      QB:[['passYds',[1000,2000,3000,4000],180,'yds','passing']],
      RB:[['rushYds',[500,1000,1500],120,'yds','rushing']],
      WR:[['recYds',[500,1000,1500],120,'yds','receiving']],
      TE:[['recYds',[500,1000,1500],120,'yds','receiving']],
      EDGE:[['sacks',[5,10,15],2,'sacks','sacks']],
      DT:[['sacks',[5,10,15],2,'sacks','sacks']],
      LB:[['sacks',[5,10,15],2,'sacks','sacks']]
    };
    for(const p of me.roster){
      const id=String(p.id),s=p.stats||{},rank=heisman.get(id)||null;
      let hit=null;
      for(const [stat,tiers,window,unit,kind] of rules[p.pos]||[]){
        const val=Number(s[stat])||0;
        const next=tiers.find(t=>val<t);
        if(next&&next-val<=window){hit={stat,value:val,target:next,unit,label:`${next.toLocaleString()} ${kind}`,heismanRank:rank};break}
        if(!next&&val>=tiers.at(-1)){hit={stat,value:val,target:0,unit,label:`${tiers.at(-1).toLocaleString()}+ ${kind}`,heismanRank:rank};break}
      }
      if(!hit&&rank)hit={stat:'passYds',value:0,target:0,unit:'',label:`Heisman #${rank}`,heismanRank:rank};
      if(hit)out[id]=hit;
    }
    return out;
  }
  function buildLaunch(){
    const g=currentCardGame(),home=T(g.home),away=T(g.away),me=selected(),meta=cardMeta(),seed=battleSeed(g);
    if(meta.activeBattle&&meta.activeBattle.seed!==seed)meta.activeBattle=null;
    if(g.postseason&&meta.postseasonBattle?.seed!==seed)meta.postseasonBattle={seed,year:universe.year,stage:g.stage,label:g.label,week:g.week,homeId:g.homeId,awayId:g.awayId};
    const opp=home.name===me.name?away:home,conditions=globalThis.DynastyGameConditions?.forGame({home,year:universe.year,week:g.week,...(g.neutral?{neutral:true}:{})})||null;
    const userSide=home.name===me.name?'home':'away';
    const homeOpener=userSide==='home'&&!g.postseason&&!g.neutral&&!(universe.schedule||[]).slice(0,g.week-1).some(games=>games?.some(game=>game.home===g.home&&!game.neutral));
    const seasonOpener=!homeOpener&&g.week===1&&!g.postseason;
    const stakes=CS.packs.packStakes({rivalry:(me.protectedRivalIds||[]).includes(opp.id),stage:g.stage||null});
    const cfg={home,away,userSide,week:g.week,season:universe.year,neutral:!!g.neutral,stage:g.stage||null,homeOpener,seasonOpener,
      visitors:visitingRecruitsForGame(me,g),roleStakes:roleStakesFor(me),targetPlays:targetPlaysFor(me),
      playerMilestones:playerMilestonesFor(me),
      walkoutStakes:stakes.elevated?stakes.text:'',
      label:g.postseason?g.label:`Week ${g.week} · ${g.conf?'Conference':'Non-conference'}`,record:{w:me.w||0,l:me.l||0},
      weather:battleWeather(conditions),conditions,rivalry:(me.protectedRivalIds||[]).includes(opp.id),
      venue:globalThis.DynastyVenue?.snapshot(home,{week:g.week,conditions,postseason:!!g.postseason,stage:g.stage,neutral:!!g.neutral,
        rivalry:(me.protectedRivalIds||[]).includes(opp.id),capacity:globalThis.DynastyFacilities?.stadiumCapacity?.(home),
        level:globalThis.DynastyFacilities?.level?.(home,'stadium')}),
      activeBattle:meta.activeBattle?.seed===seed?meta.activeBattle:null,playbook:meta.playbook,combos:meta.combos,settings:meta.settings,games:meta.games,seenHelp:meta.seenHelp,
      seed,moves:[],practiceReps:{},worldTaken:takenLegendaries(),program:{home:{enabled:false},away:{enabled:false}},
      filmMemory:filmMemoryFor(userSide,universe.year,g.week)};
    runHook('launch',{cfg,g,home,away,me,opp,userSide:cfg.userSide});
    applyRivalryPrep(cfg,opp);
    // Eligibility is a game rule, not an optional program bonus. Apply after hooks replace program info.
    for(const side of ['home','away'])cfg.program[side]={...cfg.program[side],...availabilityFor(cfg[side])};
    if(cfg.moves.length)try{autosaveAfter('game')}catch(err){}
    return cfg;
  }
  // A simulated week: your coordinators play the card battle with your playbook, then it records like any game.
  function simulateCardGame(cfg=buildLaunch()){
    const pb=userPlaybook(),AD=CS.adapter;
    CS.signatures.registerAll(pb);for(const p of Object.values(cardMeta().ai))CS.signatures.registerAll(p);
    const mine=CS.packs.decksOf(pb),theirs=cfg.oppPlaybook?CS.packs.decksOf(cfg.oppPlaybook):null;
    const team=(t,side)=>AD.battleTeam(t,side===cfg.userSide?mine:theirs,cfg.program?.[side]);
    const b=CS.battle.simulate({home:team(cfg.home,'home'),away:team(cfg.away,'away'),seed:`${cfg.seed}:sim`,user:cfg.userSide,headset:cardMeta().settings.headset,classicSide:cfg.userSide,weather:cfg.weather,conditions:cfg.conditions,rivalry:cfg.rivalry,rivalryPlan:cfg.rivalryPlan,filmMemory:cfg.filmMemory||filmMemoryFor(cfg.userSide,cfg.season,cfg.week)});
    return{cfg,b};
  }
  function simWithCardsOn(){return!!universe?.callSheet&&integrationOn(SIM_WITH_CARDS)&&!!globalThis.CallSheet?.battle}
  const SIM_WITH_CARDS=registerCardIntegration({id:'sim-with-cards',label:'Simulated games use your playbook',about:'Coordinators use your deck, evolutions and signatures in regular-season and postseason games, with mastery and card rewards.',hooks:{}});
  // Player stories: last game's card Player of the Game joins This Week's factual player stories. Reads the recorded
  // moment (6+ duels won); no new evidence and no rating is shown. Kept within the stories' own limit.
  function cardDuelStory(t){
    const cs=universe?.callSheet;if(!cs||!t||t.id!==selected()?.id||!integrationOn(PLAYER_STORY_LINK))return null;
    const m=[...(cs.moments||[])].reverse().find(x=>x.kind==='pog'&&x.year===universe.year);if(!m)return null;
    const last=Math.max(...(cs.moments||[]).filter(x=>x.year===universe.year&&Number.isFinite(x.week)).map(x=>x.week));
    if(m.week!==last||m.week<universe.week-1)return null; // only the most recent game, and only until the next one
    const p=(t.roster||[]).find(x=>String(x.id)===String(m.playerId));if(!p)return null;
    return{playerId:p.id,name:p.name,pos:p.pos,type:'card_duels',priority:93,title:`${p.name} — won the matchups`,summary:m.text.replace(/^Card Player of the Game: /,'Card battle, Week '+m.week+': '),tone:'good'};
  }
  const PLAYER_STORY_LINK=registerCardIntegration({id:'card-player-stories',label:'Card duels in player stories',about:'Last game’s card Player of the Game appears among This Week’s player stories.',hooks:{}});
  if(typeof v0102PlayerStories==='function'){
    const storiesBase=v0102PlayerStories;
    v0102PlayerStories=function v0102PlayerStoriesWithCards(t=selected()){
      const list=storiesBase(t);let extra=null;try{extra=cardDuelStory(t)}catch(err){console.error(err)}
      if(!extra||list.some(x=>String(x.playerId)===String(extra.playerId)))return list;
      return [...list,extra].sort((a,b)=>b.priority-a.priority||String(a.name).localeCompare(String(b.name))).slice(0,Math.max(list.length,5));
    };
  }
  // Card careers: every duel your players win or lose, and their highlight plays, from both coached and simulated games.
  function recordOppFilm(oppId,film,week,tally,record){
    if(oppId==null||!film||typeof film!=='object')return;const meta=cardMeta(),key=String(oppId),n=v=>Math.max(0,Math.min(999,Number(v)|0));
    const entry={year:universe.year,week:n(week),def:{pressure:n(film.def?.pressure),man:n(film.def?.man),zone:n(film.def?.zone),total:n(film.def?.total)},off:{run:n(film.off?.run),pass:n(film.off?.pass),total:n(film.off?.total)}};
    const thirdDown=cleanThirdDownFilm(film.off?.thirdDown);
    if(thirdDown)entry.off.thirdDown=thirdDown;
    // Their player who won the most duels against you (4+ wins), for rivalry history. Names come from the battle tally.
    const opp=teamById(oppId),theirs=new Set((opp?.roster||[]).map(p=>String(p.id)));
    const star=Object.entries(tally&&typeof tally==='object'?tally:{}).filter(([id,t])=>theirs.has(String(id))&&(t.w|0)>=4).sort((a,c)=>((c[1].w|0)-(c[1].l|0))-((a[1].w|0)-(a[1].l|0))||(c[1].w|0)-(a[1].w|0))[0];
    const me=selected(),play=cleanRivalryPlay(film.rivalryPlay);
    const observation=film.opponentStudy;
    if(observation?.offense?.school===String(me?.id)&&observation.defense?.school===key){
      meta.opponentStudy=CS.filmMemory.record(meta.opponentStudy,observation,universe.year,week);
    }
    if((me?.protectedRivalIds||[]).includes(oppId)){
      if(play&&theirs.has(play.id))entry.rivalryPlay=play;
      // The compact film ledger is available when permanent box scores are still deferred.
      const side=archivedMatchSide(record,me,opp);
      const won=side&&record.score?.[side]>record.score?.[side==='home'?'away':'home'];
      if(won){const memory=cleanRivalryWin(film.rivalryWin,String(me.id));if(memory)entry.rivalryWin=memory}
    }
    if(star)entry.star={id:String(star[0]).slice(0,64),name:String(star[1].name||'').slice(0,60),w:n(star[1].w),l:n(star[1].l)};
    meta.oppFilm??={};meta.oppFilm[key]=[...(meta.oppFilm[key]||[]),entry].slice(-3);
    addSeasonCalls(film,tally);
  }
  // The season's card battles, summed for the recap: this year and last. Counts only; validated on load.
  function addSeasonCalls(film,tally){
    const own=film?.own;if(!own)return;const meta=cardMeta(),y=String(universe.year),n=v=>Math.max(0,Number(v)|0);
    meta.seasonCalls??={};const L=meta.seasonCalls[y]??={games:0,snaps:0,mine:0,plays:{},players:{}};
    L.games++;L.snaps+=n(own.snaps);L.mine+=n(own.mine);
    for(const [id,t] of Object.entries(own.plays||{})){if(!CS.data?.PLAYS?.[id])continue;const r=L.plays[id]??={n:0,yards:0,stops:0,mine:0};r.n+=n(t.n);r.yards+=Number(t.yards)||0;r.stops+=n(t.stops);r.mine+=n(t.mine)}
    const mine=new Set((selected()?.roster||[]).map(p=>String(p.id)));
    for(const [id,t] of Object.entries(tally&&typeof tally==='object'?tally:{})){if(!mine.has(String(id)))continue;const r=L.players[id]??={name:String(t.name||'').slice(0,60),w:0,l:0};r.w+=n(t.w);r.l+=n(t.l)}
    for(const k of Object.keys(meta.seasonCalls))if(Number(k)<universe.year-1)delete meta.seasonCalls[k];
  }
  function addCardCareer(tally,week){
    const me=selected();if(!me||!tally||typeof tally!=='object')return;
    const meta=cardMeta(),mine=new Set((me.roster||[]).map(p=>String(p.id))),book=meta.players,ours=[];
    for(const [id,t] of Object.entries(tally)){if(!mine.has(String(id)))continue;ours.push([id,t]);
      const r=book[id]??={w:0,l:0,big:0,games:0};r.w+=t.w|0;r.l+=t.l|0;r.big+=t.big|0;r.games++}
    // Moments for the newsletter: the card Player of the Game and anyone with two or more highlight plays.
    if(week==null)return;const year=universe.year,add=m=>meta.moments.push({year,week,...m});
    const pog=ours.filter(([,t])=>t.w>=6).sort((a,b)=>(b[1].w-b[1].l)-(a[1].w-a[1].l)||b[1].big-a[1].big)[0];
    if(pog)add({kind:'pog',playerId:pog[0],text:`Card Player of the Game: ${pog[1].name} won ${pog[1].w} of ${pog[1].w+pog[1].l} duels${pog[1].big?` and made ${pog[1].big} highlight play${pog[1].big>1?'s':''}`:''}.`});
    for(const [id,t] of ours)if(t.big>=2&&(!pog||pog[0]!==id))add({kind:'big',playerId:id,text:`${t.name} made ${t.big} highlight plays.`});
    meta.moments=meta.moments.slice(-60);
  }
  const recordGameBase=recordV2GameLabResult;
  recordV2GameLabResult=function recordV2GameLabResultWithCards(options={}){
    let sim=null;
    if(!options.externalState&&simWithCardsOn()&&universe.phase==='regular'){
      const g=findUserGame();if(g&&!g.played){try{sim=simulateCardGame();sim.week=g.week;sim.ranks=rankSnapshot(sim.cfg.userSide==='home'?sim.cfg.away:sim.cfg.home);options={...options,externalState:sim.b.game}}catch(err){console.error('Card simulation failed; using the standard simulation.',err);sim=null}}
    }
    const out=recordGameBase(options);
    if(out?.ok&&universe?.callSheet)universe.callSheet.pregameSwap=null;
    if(sim&&out?.ok){completeSimCardGame(sim,out.record);try{markArchive(out.result?.gameId,{classic:simClassic(sim),moments:CS.battle.decidingMoments(sim.b)})}catch(err){console.error(err)}if(!options.advancingWeek)try{autosaveAfter('game')}catch(err){console.error(err)}}
    return out;
  };
  function completeSimCardGame(sim,record){
      const pb=userPlaybook(),breakout=CS.signatures.candidate(sim.b,sim.cfg.userSide,pb),me=selected(),oppSide=sim.cfg.userSide==='home'?'away':'home',opp=sim.cfg[oppSide];
      CS.evolution.recordReps(pb,sim.b.log,sim.cfg.userSide,sim.cfg.trainingRates||{});pb.gamesPlayed=(pb.gamesPlayed||0)+1;cardMeta().games++;
      const won=sim.b.game.score[sim.cfg.userSide]>sim.b.game.score[sim.cfg.userSide==='home'?'away':'home'];pb.record[won?'w':'l']++;
      CS.packs.awardAchievements(pb,sim.b,sim.cfg.userSide);
      // Sim delegates the pick to the same scheme-aware coordinator used by AI programs.
      const bonusChoice=CS.battle.evaluateGameObjectives(sim.b).filter(o=>o.done).length>=2;
      const pack=CS.packs.openPack(pb,{won,bonusChoice,rivalry:sim.cfg.rivalry,stage:sim.cfg.stage||null,favor:won?sim.cfg.packFavor:null,favorWhy:sim.cfg.packFavorWhy,seed:sim.cfg.seed,oppTendency:CS.battle.tendencyCounts(sim.b,oppSide),worldTaken:takenLegendaries()});
      let picked=null;if(pack.cards.length){const spec=aiSpec(me),pick=CS.world.aiPick(spec,pack,pb,DynastyRng.create(`${sim.cfg.seed}:pick`));picked=pick;CS.packs.applyPick(pb,pick);
        for(let over=CS.packs.overCapacity(pb);over;over=CS.packs.overCapacity(pb))CS.world.aiCut(spec,pb,over)}
      if(breakout){const sg=CS.signatures.breakoutCard(sim.b,sim.cfg.userSide,breakout,{season:universe.year,colors:sim.b.teams[sim.cfg.userSide].colors});if(CS.signatures.add(pb,sg).full){(pb.reserveSignatures??=[]).push(sg);pb.lastSignatureGame=pb.gamesPlayed;CS.signatures.register(sg)}}
      (cardMeta().moments??=[]).push({year:universe.year,week:sim.week,kind:'reward',text:`${sim.cfg.label}: ${pack.title}${picked?' — '+(CS.packs.cardDef(picked.id)?.name||picked.id)+' added to the collection':''}.`});
      try{addCardCareer(CS.battle.duelTally(sim.b),sim.week)}catch(err){console.error(err)}
      try{const film=CS.battle.callFilm(sim.b,sim.cfg.userSide);recordOppFilm(opp?.id,film,sim.week,CS.battle.duelTally(sim.b),record);recordCardFilm(record,film)}catch(err){console.error(err)}
      try{noteUsage(sim.b.game,sim.cfg.userSide)}catch(err){console.error(err)}
      {const us=sim.b.game.score[sim.cfg.userSide],them=sim.b.game.score[sim.cfg.userSide==='home'?'away':'home'];programAwards({won,us,them,postseason:!!sim.postseason,ranks:sim.ranks,oppName:opp?.name,opp})}
      runHook('afterGame',{b:sim.b,userSide:sim.cfg.userSide,me,opp,coached:false});
  }
  const simWeekBase=simWeek;
  simWeek=function simWeekWithCards(...args){
    if(universe?.setup?.completed===false)return simWeekBase.apply(this,args);
    const active=universe?.callSheet?.activeBattle,g=currentCardGame();
    if(active&&g&&active.seed===`card:${universe.year}:${g.week}:${selected().id}`){setStatus('Resume your card battle and finish its rewards before advancing the week.');return}
    // Your game first, as a card battle, under the same gate the week itself uses; the week then skips it.
    let cardResult=null;
    if(simWithCardsOn()&&universe.phase==='regular'){
      const gate=guidanceActionEligibility(args[0]===true?'simulate-season':'advance-week'),g=findUserGame();
      if(gate.allowed&&g&&!g.played&&!hasPendingCareerChoice()&&!universe.liveGameDay){
        try{cardResult=recordV2GameLabResult({advancingWeek:true}).result}catch(err){console.error('Card-simulated game was not recorded; the standard simulation will play it.',err)}
      }
    }
    const beforeWeek=universe.week,beforePhase=universe.phase,playedWeek=beforeWeek+1,playedYear=universe.year; // universe.week counts weeks completed; the schedule numbers from 1
    const out=simWeekBase.apply(this,args);
    if(cardResult&&Array.isArray(universe.latest)&&!universe.latest.some(r=>r?.gameId===cardResult.gameId))universe.latest.unshift(cardResult);
    const advanced=universe&&(universe.week!==beforeWeek||universe.year!==playedYear||universe.phase!==beforePhase);
    if(advanced&&universe.callSheet&&CS.packs)try{const ctx=runHook('weekTick',{week:playedWeek,year:playedYear});const cs=universe.callSheet;cs.lastWeekNews=ctx.news||[];cs.newsLog=(cs.newsLog||[]).concat(cs.lastWeekNews.map(n=>({...n,year:ctx.year,week:ctx.week}))).slice(-40);autosaveAfter('week')}catch(err){console.error(err)}
    try{paintCardProgram()}catch(err){console.error(err)}
    return out;
  };

  if(typeof v2PostseasonRecordMatch==='function'){
    const postseasonRecordBase=v2PostseasonRecordMatch;
    v2PostseasonRecordMatch=function postseasonWithCards(home,away,options={}){
      if(!simWithCardsOn()||!v2PostseasonUserMatch(home,away)||options.externalState)return postseasonRecordBase(home,away,options);
      const snapshot=v2PostseasonStageCapture();
      try{
      const me=selected(),userSide=home.id===me.id?'home':'away',opp=userSide==='home'?away:home,week=options.week??13;
      const conditions=globalThis.DynastyGameConditions?.forGame({home,year:universe.year,week,neutral:options.neutral!==false})||null;
      const cfg={home,away,userSide,week,season:universe.year,label:options.label||'Postseason',neutral:options.neutral!==false,stage:postStageOf(options.label||''),
        seed:`card:post:${universe.year}:${week}:${options.label||'post'}:${home.id}:${away.id}`,weather:battleWeather(conditions),conditions,
        playbook:userPlaybook(),practiceReps:{},moves:[],program:{home:{enabled:false},away:{enabled:false}},rivalry:(me.protectedRivalIds||[]).includes(opp.id)};
      runHook('launch',{cfg,g:{week,postseason:true,stage:cfg.stage},home,away,me,opp,userSide});
      applyRivalryPrep(cfg,opp);
      for(const side of ['home','away'])cfg.program[side]={...cfg.program[side],...availabilityFor(cfg[side])};
      const sim=simulateCardGame(cfg);sim.week=week;sim.postseason=true;sim.ranks=rankSnapshot(opp);
      const out=postseasonRecordBase(home,away,{...options,externalState:sim.b.game});
      if(out?.ok){completeSimCardGame(sim,out.record);out.record.cardBattle=true;const classic=simClassic(sim);if(classic)out.record.classicDrive=classic;try{out.record.cardMoments=cleanMoments(CS.battle.decidingMoments(sim.b))}catch(err){console.error(err)}}return out;
      }catch(err){v2PostseasonStageRestore(snapshot);throw err}
    };
    if(globalThis.__DL_TEST__)globalThis.__DL_TEST__.v2PostseasonRecordMatch=v2PostseasonRecordMatch;
  }

  // Coached postseason games. The finished battle's final state waits in callSheet.pendingPostseason; the stage itself then
  // runs through Dynasty Lab's transactional postseason path and records that state for the user's game in place of a
  // simulation. Card careers and the recorded flag are written inside the same transaction, so a rollback undoes them too
  // and the in-battle rewards (granted only after a successful record) can never be paid twice.
  if(typeof v2PostseasonExternalFor!=='undefined'){
    v2PostseasonExternalFor=function coachedPostseasonGame(home,away,options){
      const p=universe?.callSheet?.pendingPostseason;
      if(!p||p.year!==universe.year||p.label!==options.label||String(p.homeId)!==String(home.id)||String(p.awayId)!==String(away.id))return null;
      if(options.peek)return{state:true};
      return{state:JSON.parse(JSON.stringify(p.state)),onRecorded(out){
        const meta=cardMeta();if(out?.record){out.record.cardBattle=true;out.record.cardCoached=true;if(p.classic)out.record.classicDrive=p.classic;if(p.moments?.length)out.record.cardMoments=p.moments}
        try{addCardCareer(p.tally,options.week)}catch(err){console.error(err)}
        try{recordOppFilm(String(home.id)===String(selected().id)?away.id:home.id,p.film,options.week,p.tally,out?.record)}catch(err){console.error(err)}
        try{recordCardFilm(out?.record,p.film)}catch(err){console.error(err)}
        const side=String(home.id)===String(selected().id)?'home':'away',us=Number(p.state?.score?.[side])||0,them=Number(p.state?.score?.[side==='home'?'away':'home'])||0;
        try{noteUsage(p.state,side)}catch(err){console.error(err)}
        programAwards({won:us>them,us,them,postseason:true,ranks:p.ranks,oppName:p.oppName,opp:side==='home'?away:home});
        meta.recordedBattleSeed=p.seed;meta.lastPostseasonGameId=out?.result?.gameId||out?.record?.id||null;delete meta.pendingPostseason;
      }};
    };
    const STAGE_RUN={conference:()=>simConferenceChampionships(),bowl:()=>simBowls(),playoff:()=>simPlayoff(),title:()=>simPlayoff()};
    function recordPostseasonBattle(g,state,tally,key,moments,film,classic){
      const seed=key||g.seed;
      const oppTeam=teamById(String(g.homeId)===String(selected().id)?g.awayId:g.homeId);
      cardMeta().pendingPostseason={seed,classic,year:universe.year,label:g.label,homeId:g.homeId,awayId:g.awayId,ranks:rankSnapshot(oppTeam),oppName:oppTeam?.name||'',moments:cleanMoments(moments),state:JSON.parse(JSON.stringify(state)),tally:tally&&typeof tally==='object'?JSON.parse(JSON.stringify(tally)):{},film:film&&typeof film==='object'?JSON.parse(JSON.stringify(film)):null};
      v2PostseasonLastError=null;v2PostseasonPauseForUser=true;
      try{STAGE_RUN[g.stage]?.()}catch(err){console.error(err);v2PostseasonLastError=err}finally{v2PostseasonPauseForUser=false}
      const meta=cardMeta(); // a rolled-back stage replaces the universe object
      if(meta.recordedBattleSeed===seed){
        const gameId=meta.lastPostseasonGameId||null;
        const reviews=Object.fromEntries(Object.keys(FILM_PREP).map(kind=>{
          const film=meta[kind+'Film'];
          return[kind+'Review',film?.gameId===gameId?filmReviewText(kind,film):''];
        }));
        try{paintCardProgram()}catch(err){}
        return{ok:true,result:{gameId},...reviews};
      }
      return{ok:false,error:v2PostseasonLastError?.message||`The ${g.label} could not be recorded.`};
    }
    // While a postseason card battle is open, the stage waits for it: the battle records the user's game itself.
    const guardStage=(base,what,empty)=>function(...args){
      if(!v2PostseasonPauseForUser&&openPostseasonBattle()){setStatus(`Resume your card battle and finish its rewards before simulating the ${what}.`);return empty}
      return base.apply(this,args);
    };
    simConferenceChampionships=guardStage(simConferenceChampionships,'conference championships',undefined);
    simBowls=guardStage(simBowls,'bowls',[]);
    simPlayoff=guardStage(simPlayoff,'playoff',undefined);
    globalThis.__callSheetPostseason={game:()=>currentCardGame(),record:recordPostseasonBattle};
  }

  // The offseason: integrations can graduate, award and reset here (ctx = {year}).
  const runOffseasonBase=runOffseason;
  runOffseason=function runOffseasonWithCards(...args){
    const out=runOffseasonBase.apply(this,args);
    if(universe?.callSheet)try{runHook('offseason',{year:universe.year})}catch(err){console.error(err)}
    return out;
  };

  // ============================================================== 5. more ways to earn cards
  // Signing day and booster packs, coaching-tree cards, upset and milestone trick cards, Legacy signatures.
  // Everything here reads Dynasty Lab's own records (commitments, staff, fan support, rankings, retired numbers).
  const PROGRAM_REWARDS=registerCardIntegration({id:'program-cards',label:'Earn cards from your program',
    about:'Signing day and booster packs, coaching-tree cards from your coordinators, upset and milestone trick cards, and Legacy signatures for retired numbers.',
    hooks:{weekTick(ctx){boosterPack(ctx.year,ctx.week);schemeCards();checkAlbums()},offseason(){returnBorrowed();schemeCards();signingPack();legacyCards();checkAlbums()}}});
  const programRewardsOn=()=>!!universe?.callSheet&&integrationOn(PROGRAM_REWARDS);
  function rewardMoment(text){const meta=cardMeta();meta.moments.push({year:universe.year,week:universe.week|0,kind:'reward',text:text.slice(0,200)});meta.moments=meta.moments.slice(-60)}
  // Once-only program cards (tracked in pb.programCards).
  function grantProgramCard(id,why){
    const pb=userPlaybook();pb.programCards??=[];if(pb.programCards.includes(id))return false;
    CS.packs.grantCard(pb,id,{kind:'program',why});pb.programCards.push(id);
    rewardMoment(`${CS.packs.cardDef(id).name} added to your collection: ${why}.`);return true;
  }
  // Packs to open from the Card Program panel. One per key, ever.
  function queueRewardPack(key,pack){
    const meta=cardMeta();meta.rewardPacks??=[];meta.programPackKeys??=[];
    if(meta.programPackKeys.includes(key)||meta.rewardKeys?.includes(key)||meta.rewardPacks.some(p=>p.key===key)||!pack.cards.length)return false;
    meta.programPackKeys.push(key);
    meta.rewardPacks.push({key,year:universe.year,type:pack.type,title:pack.title,subtitle:pack.subtitle,cards:pack.cards});
    rewardMoment(`${pack.title} earned. Open it from Collection.`);return true;
  }
  function schemeWeights(team){
    const o=typeof OFF_SCHEMES!=='undefined'?OFF_SCHEMES[team.offScheme]:null,d=typeof DEF_SCHEMES!=='undefined'?DEF_SCHEMES[team.defScheme]:null,w={};
    if(o){if(o.pass>=.55){w.quick=1;w.deep=1}else{w.run=1.5;w.constraint=.5}}
    if(d){if(d.pressure>=80)w.pressure=1.5;if(d.coverage>=85){w.man=(w.man||0)+1;w.zone=(w.zone||0)+1}if(d.run>=85)w.pressure=(w.pressure||0)+.5}
    return w;
  }
  function boosterPack(year,week){
    const me=selected();if(!programRewardsOn()||!me||week<6||universe.phase!=='regular')return;
    const fan=Math.round(Number(me.fan_support)||60),n=fan>=70?4:3,bonusRare=fan>=85?.15:fan>=70?.06:0;
    const pack=CS.packs.rewardPack(userPlaybook(),{seed:`booster:${year}:${me.id}`,weights:schemeWeights(me),n,bonusRare,worldTaken:takenLegendaries(),type:'booster',title:'Booster Pack',
      subtitle:`Fan support ${fan}: ${fan>=85?'the boosters went big':fan>=70?'a solid booster drive':'a modest booster drive'} · pick 1 of ${n}`});
    queueRewardPack(`booster:${year}`,pack);
  }
  const POS_WEIGHTS={QB:{quick:1,deep:1,offTactic:.5},WR:{quick:1,deep:1},TE:{quick:.7,constraint:.7},RB:{run:1.2,constraint:.6},OT:{run:.8,offTactic:.6},OG:{run:1,offTactic:.4},C:{run:.8,offTactic:.6},
    EDGE:{pressure:1.2,defTactic:.3},DT:{pressure:1,defTactic:.3},LB:{pressure:.6,man:.6,defTactic:.3},CB:{man:1,zone:.6},S:{zone:1,man:.5}};
  // Dynasty enrollment and alumni records use recruitingMemory; retain older card-only records.
  const recruitmentOf=p=>p?.recruitingMemory??p?.recruitment;
  function signingPack(){
    const me=selected();if(!programRewardsOn()||!me)return;
    const signees=(me.roster||[]).filter(p=>String(recruitmentOf(p)?.schoolId)===String(me.id)&&Number(recruitmentOf(p)?.season)>=universe.year-1);
    if(!signees.length)return;
    const season=Math.max(...signees.map(p=>Number(recruitmentOf(p).season))),cls=signees.filter(p=>Number(recruitmentOf(p).season)===season),w={},count={};
    for(const p of cls){count[p.pos]=(count[p.pos]||0)+1;for(const [k,v] of Object.entries(POS_WEIGHTS[p.pos]||{}))w[k]=(w[k]||0)+v}
    const top=Object.entries(count).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([pos,n])=>`${n} ${pos}`).join(', ');
    const pack=CS.packs.rewardPack(userPlaybook(),{seed:`signing:${season}:${me.id}`,weights:w,n:4,bonusRare:Math.min(.12,cls.length/150),worldTaken:takenLegendaries(),type:'signing',title:'Signing Day Pack',
      subtitle:`Built around your ${cls.length} signee${cls.length===1?'':'s'} (${top}) · pick 1 of 4`});
    queueRewardPack(`signing:${season}`,pack);
    try{signingGoals(cls,me,season)}catch(err){console.error(err)}
  }
  // Signing day: for up to two signees whose public archetype fits your active playbook, name the signature they are
  // chasing and the breakout bar. A goal, not a grant; posted once per class.
  function signingGoals(cls,me,season){
    const meta=cardMeta(),key=`goal:${season}`;if((meta.rewardKeys||[]).includes(key))return;
    const picks=cls.map(p=>({p,fit:recruitingFit(me,p),role:battleRoleOf(p,me)?.role})).filter(x=>x.role&&x.fit.plays?.length)
      .sort((a,b)=>(Number(recruitmentOf(b.p)?.stars)||0)-(Number(recruitmentOf(a.p)?.stars)||0)||b.fit.plays.length-a.fit.plays.length).slice(0,2);
    for(const x of picks){
      const spec=CS.signatures.specFor(CS.adapter.toBattlePlayer(x.p,x.role)),name=CS.signatures.describe(spec)?.def?.name;if(!name)continue;
      meta.moments.push({year:universe.year,week:0,kind:'signing-goal',playerId:x.p.id,text:`Signed: ${x.p.name} (${x.p.pos}) fits your ${x.fit.plays.slice(0,2).join(' and ')} and is chasing ${name}. Breakout bar: ${CS.signatures.BREAKOUT.wins}+ duels at ${Math.round(CS.signatures.BREAKOUT.rate*100)}% in one game, or catch fire ${CS.signatures.BREAKOUT.fire} times.`});
    }
    meta.moments=meta.moments.slice(-60);(meta.rewardKeys??=[]).push(key);
  }
  function schemeCards(){
    const me=selected();if(!programRewardsOn()||!me?.staff)return;
    coachDepartures();
    const pb=userPlaybook(),grants=cardMeta().schemeGrants??={};
    for(const role of ['OC','DC']){
      const c=me.staff[role],id=CS.data.SCHEME_CARDS?.[c?.preferredScheme];
      if(!id||c?.id==null)continue;
      const def=CS.packs.cardDef(id),side=def.side,owned=[...pb[side].base,...pb[side].wrinkles,...(pb.reserve?.[side]?.wrinkles||[])].includes(id);
      const legacy=pb.programCards?.includes(id);
      if(legacy)pb.programCards=pb.programCards.filter(x=>x!==id);
      if(!grants[id]||!owned){
        if(!legacy||!owned){
          CS.packs.grantCard(pb,id,{kind:'staff',why:c.name||role});
          rewardMoment(`${c.name||role} brought ${def.name} to your collection. It travels with the coordinator.`);
        }
        grants[id]={coachId:c.id,name:c.name||role};
      }
    }
  }
  // A retired number passes a fainter Legacy signature to the current starter at that position (public depth chart).
  function legacyCards(){
    const me=selected();if(!programRewardsOn()||!me)return;
    const pb=userPlaybook();pb.legacies??=[];
    const lu=CS.adapter.lineupFromTeam(me).lineup,carded=new Set([...(pb.signatures||[]),...(pb.reserveSignatures||[])].map(x=>String(x.playerId)));
    for(const entry of me.retiredNumbers||[]){
      const legendId=String(entry.playerId);if(pb.legacies.includes(legendId))continue;
      const slot=[...Object.entries(lu.off),...Object.entries(lu.def)].find(([,bp])=>bp.pos===entry.pos&&!carded.has(String(bp.id))&&String(bp.id)!==legendId);
      const heir=slot&&(me.roster||[]).find(p=>String(p.id)===String(slot[1].id));if(!heir)continue;
      const legacy={playerId:legendId,name:String(entry.name||'a legend').slice(0,60),last:CS.signatures.lastName(entry.name||'Legend'),number:entry.number??null};
      const spec=CS.signatures.specFor(CS.adapter.toBattlePlayer(heir,slot[0]),{legacy,earned:`Legacy of #${entry.number??''} ${legacy.last}`,season:universe.year,provenance:[`${universe.year} · ${heir.name} inherited the retired number of ${legacy.name} at ${me.name}.`]});
      pb.signatures??=[];pb.reserveSignatures??=[];
      (pb.signatures.length<(CS.signatures.slotsFor?CS.signatures.slotsFor(pb):CS.signatures.SLOTS)?pb.signatures:pb.reserveSignatures).push(spec);CS.signatures.register(spec);
      (pb.history??=[]).push({id:spec.id,kind:'legacy',side:spec.side});pb.legacies.push(legendId);carded.add(String(heir.id));
      rewardMoment(`${heir.name} inherits the legacy of #${entry.number??''} ${legacy.name}: a Legacy signature card.`);
    }
  }
  // After any recorded card game (coached or simulated, regular season or postseason).
  // ranks: {opp, me} read before the game was recorded.
  function programAwards({won,us,them,postseason,ranks,oppName,opp}){
    try{nemesisMoments(opp,won)}catch(err){console.error(err)}
    if(!programRewardsOn())return[];
    const meta=cardMeta(),got=[];meta.cardStreak=won?(meta.cardStreak|0)+1:0;
    const upset=won&&ranks&&ranks.opp<=10&&(ranks.me>25||ranks.me-ranks.opp>=15);
    if(upset&&grantProgramCard('giant_killer',`upset No. ${ranks.opp} ${oppName||''}`.trim()))got.push('giant_killer');
    if(meta.cardStreak>=3&&grantProgramCard('flea_flicker','three straight wins'))got.push('flea_flicker');
    if(won&&them<=7&&grantProgramCard('bluff_zero',`held a winner to ${them} points`))got.push('bluff_zero');
    if(won&&postseason&&grantProgramCard('jet_reverse','a postseason win'))got.push('jet_reverse');
    const borrowed=won&&opp?borrowRivalCard(opp):null;if(borrowed)got.push(borrowed);
    try{checkAlbums()}catch(err){console.error(err)}
    return got;
  }
  // Rivalry stakes: beat your protected rival and hold one of their cards until next season.
  function borrowRivalCard(opp){
    const me=selected(),meta=cardMeta();if(!me||!(me.protectedRivalIds||[]).map(String).includes(String(opp.id)))return null;
    const key=`rival:${universe.year}:${opp.id}`;meta.rewardKeys??=[];if(meta.rewardKeys.includes(key))return null;
    const pb=userPlaybook(),theirs=meta.ai?.[opp.id],taken=takenLegendaries();
    const pool=theirs?['off','def'].flatMap(side=>[...theirs[side].wrinkles,...theirs[side].tactics]).filter(id=>{const c=CS.packs.cardDef(id);return c&&!c.signature&&CS.data.rarityOf(id)!=='legendary'&&!c.evolvedFrom}):[];
    const id=pool.length?pool[Math.floor(DynastyRng.create(key).next()*pool.length)]:CS.packs.rewardPack(pb,{seed:key,n:1,worldTaken:taken}).cards[0];
    if(!id)return null;meta.rewardKeys.push(key);
    CS.packs.grantCard(pb,id,{kind:'borrowed',why:opp.name});(pb.borrowed??=[]).push({id,from:String(opp.name).slice(0,60),year:universe.year});
    rewardMoment(`Rivalry won: you hold ${opp.name}'s ${CS.packs.cardDef(id).name} until next season.`);return id;
  }
  function removeSuppliedCopy(pb,id){
    const side=CS.packs.cardDef(id).side,deck=pb[side],reserve=CS.packs.ensureCollection(pb)[side];
    const pile=[reserve.wrinkles,reserve.tactics,deck.wrinkles,deck.tactics].find(list=>list.includes(id));
    if(pile)pile.splice(pile.indexOf(id),1);
    else{
      const slot=deck.base.indexOf(id);if(slot<0)return false;
      const candidates=[...deck.wrinkles,...reserve.wrinkles].filter(x=>!deck.base.includes(x));
      const replacement=candidates.find(x=>{
        const c=CS.packs.cardDef(x);
        return c&&!c.trick&&!c.signature&&deck.base.some((old,i)=>CS.packs.freeBaseCall(i===slot?x:old));
      });
      if(!replacement)return false;
      CS.packs.setBase(pb,side,slot,replacement);
      const source=[deck.wrinkles,reserve.wrinkles].find(list=>list.includes(id));
      source.splice(source.indexOf(id),1);
    }
    CS.packs.clearStaleOpener(pb);return true;
  }
  // Borrowed cards go back after the season: one copy, from wherever it sits (a base slot gets a stored play back).
  function returnBorrowed(){
    const pb=universe.callSheet?.playbook;if(!pb?.borrowed?.length)return;
    pb.borrowed=pb.borrowed.filter(x=>{
      if(x.year>=universe.year)return true;
      const id=CS.packs.awardedId(pb,x.id),c=CS.packs.cardDef(id);if(!c)return false;
      removeSuppliedCopy(pb,id);
      rewardMoment(`${c.name} went back to ${x.from} for the new season.`);return false;
    });
    CS.packs.clearStaleOpener(pb);
  }
  const rankSnapshot=opp=>({opp:Number(opp?.rank)||99,me:Number(selected()?.rank)||99});
  // The Card Program's reward packs: pick one card for the collection.
  function openRewardPack(gameKey){
    const meta=cardMeta(),pb=userPlaybook(),game=gameKey!=null;
    const pack=game?(pb.gamePacks||[]).find(p=>p.key===gameKey):(meta.rewardPacks||[])[0];if(!pack)return;
    if(meta.activeBattle){setStatus('Finish the current card battle before claiming a pack.');return}
    const trigger=document.activeElement,choices=game?CS.packs.gamePackChoices(pb,pack,takenLegendaries()):pack.cards.map(id=>({id:CS.packs.awardedId(pb,id)}));
    const dialog=document.createElement('dialog');dialog.id='rewardPack';dialog.setAttribute('aria-label',pack.title);
    const reduced=['reduced','instant'].includes(meta.settings.motion)||document.body.classList.contains('motion-reduced')||!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    dialog.classList.toggle('rp-no-motion',reduced);
    const UI=CS.playbookUI;UI.injectFaceCSS();UI.injectPackCSS();
    const target=pursuit(),fit=CS.packs.packFit(pb,choices,{game,target,reserveLimit:CALL_SHEET_RESERVE_LIMIT});
    const team=selected(),teamColors=[team?.primary,team?.secondary];
    const card=c=>{
      const destinations=c.kind==='upgrade'?['upgrade']:['deck','collection'];
      const actions=destinations.map(want=>{
        const full=CS.packs.rewardDestination(pb,c,game,CALL_SHEET_RESERVE_LIMIT,want)==='full';
        const label=want==='upgrade'?'Upgrade '+cardName(c.replaces):want==='deck'?(full?'Deck limit reached':'Add to deck'):(full?'Collection limit reached':'Add to collection');
        return `<button type="button" data-take="${escH(c.id)}" data-destination="${want}" aria-label="${escH(label+' · '+cardName(c.id))}"${full?' disabled':''}>${escH(label)}</button>`;
      }).join('');
      const note=c.exchangeFor?`Alternate for ${cardName(c.exchangeFor)}: ${c.why}`:c.why;
      const footer=`<small data-card-inventory>${escH(CS.packs.rewardPreview(pb,c))}</small>${fit?.id===c.id?`<small data-pack-fit="${escH(c.id)}"><b>Coach’s pick:</b> ${escH(fit.reason)}</small>`:target?.missing.includes(c.id)?`<small>For your ${escH(target.name)} album</small>`:''}${note?`<small>${escH(note)}</small>`:''}<div class="rp-actions">${actions}${game?`<button type="button" data-try-card="${escH(c.id)}" aria-label="${escH('Try '+cardName(c.id))}">Try this card</button>`:''}</div>`;
      return UI.faceHTML(c.id,{footer,teamColors});
    };
    dialog.innerHTML=`<style>#rewardPack{width:min(900px,94vw);padding:22px;border:1px solid #66592e;border-radius:16px;background:var(--cs-panel);color:var(--cs-text);font:var(--fs-3) var(--font-body)}#rewardPack::backdrop{background:var(--cs-page)}#rewardPack h2{margin:0 0 4px;color:var(--cs-gold)}
.rp-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin:16px 0;perspective:600px}.rp-cards[hidden]{display:none}.rp-cards .cs-face{animation:rpIn .21s ease-out both}.rp-cards .cs-face:nth-of-type(2){animation-delay:.05s}.rp-cards .cs-face:nth-of-type(3){animation-delay:.1s}.rp-cards .cs-face:nth-of-type(4){animation-delay:.15s}.rp-cards .cs-face:nth-of-type(5){animation-delay:.2s}
@keyframes rpIn{from{opacity:0;transform:rotateY(-80deg)}to{opacity:1;transform:none}}
.rp-hint{grid-column:1/-1;margin:0}.rp-actions{display:grid;gap:2px}.rp-actions button:disabled{opacity:.6;cursor:not-allowed}.rp-cards .cs-face button,#rewardPack [data-later]{margin-top:6px;padding:9px;border-radius:8px;border:1px solid #66592e;background:#2a2412;color:var(--cs-gold);cursor:pointer;font-weight:600}.rp-cards .cs-face button:focus-visible,#rewardPack [data-later]:focus-visible{outline:2px solid #ffd76a;outline-offset:2px}
.rp-no-motion .rp-cards .cs-face{animation:none!important}
@media(prefers-reduced-motion:reduce){.rp-cards .cs-face{animation:none!important}}</style>
      <h2>${escH(pack.title)}</h2><p>${game?`${pack.year} · ${escH(pack.source)}<br>`:''}${escH(pack.subtitle||'')}</p><p class="pack-school">${escH(team.name)}</p>${UI.packWrapperHTML(pack)}<button type="button" data-pack-instant>Open instantly</button><div class="rp-cards" hidden><p class="rp-hint">Add to deck to make a card available next game. Add to collection to keep it for later.${game?' Upgrades replace the original card.':''}</p>${choices.map(card).join('')}</div><p role="status" data-pack-status></p><button type="button" data-later>Open later</button>`;
    document.body.appendChild(dialog);
    const close=(claimed=false)=>{
      dialog.close();dialog.remove();paintCardProgram();
      const review=claimed&&document.querySelector('#latestPackPick [data-card-deck]');
      (review||document.querySelector(game?'[data-game-pack]':'[data-reward-pack]')||document.querySelector('#cardBinder [data-card-deck]')||trigger)?.focus?.();
    };
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
    dialog.querySelector('[data-later]').onclick=()=>close();
    const rip=dialog.querySelector('[data-rip]');
    UI.bindPackReveal(rip,dialog.querySelector('[data-pack-instant]'),{reduced,show:instant=>{
      if(!dialog.open)return;
      if(instant())dialog.classList.add('rp-no-motion');
      dialog.querySelector('.rp-cards').hidden=false;
      (dialog.querySelector('[data-take]:not(:disabled)')||dialog.querySelector('[data-later]')).focus({preventScroll:true});
    }});
    dialog.querySelectorAll('[data-try-card]').forEach(el=>el.onclick=()=>{
      const id=el.dataset.tryCard;
      dialog.querySelector('[data-pack-status]').textContent=pack.tryouts?.[id]||CS.battle.tryRewardCard({team:CS.adapter.battleTeam(selected(),null,availabilityFor(selected())),seed:pack.key},id);
    });
    dialog.querySelectorAll('[data-take]').forEach(el=>el.onclick=()=>{const r=game?takeGamePack(pack.key,el.dataset.take,el.dataset.destination):takeRewardCard(pack.key,el.dataset.take,el.dataset.destination);if(r.ok)close(true);else dialog.querySelector('[data-pack-status]').textContent=r.error});
    dialog.showModal();
  }
  function takeGamePack(key,id,want){
    if(cardMeta().activeBattle)return{ok:false,error:'Finish the current card battle before claiming a pack.'};
    const pb=userPlaybook(),pack=pb.gamePacks?.find(p=>p.key===key),r=CS.packs.claimGamePack(pb,key,id,takenLegendaries(),CALL_SHEET_RESERVE_LIMIT,want);if(!r.ok)return r;
    const outcome=`${pack.title}: ${cardName(id)} ${r.stored?'added to your collection (not in deck)':r.upgrade?'upgraded in your playbook':'added to your deck'}${r.finish?' ('+r.finish+' print)':''}.`;
    rewardMoment(outcome);setStatus(outcome);
    try{checkAlbums()}catch(err){console.error(err)}
    try{autosaveAfter('game')}catch(err){console.error(err)}
    return r;
  }
  function takeRewardCard(key,id,want='collection'){
    if(cardMeta().activeBattle)return{ok:false,error:'Finish the current card battle before claiming a pack.'};
    const meta=cardMeta(),i=(meta.rewardPacks||[]).findIndex(x=>x.key===key);if(i<0)return{ok:false,error:'That pack is already open.'};
    const pack=meta.rewardPacks[i],pb=userPlaybook();if(!pack.cards.some(raw=>CS.packs.awardedId(pb,raw)===id))return{ok:false,error:'That card is not in this pack.'};
    const destination=CS.packs.rewardDestination(pb,{id},false,CALL_SHEET_RESERVE_LIMIT,want);
    if(destination==='invalid')return{ok:false,error:'That option is not available for this card.'};
    if(destination==='full')return{ok:false,error:want==='deck'?'Your deck is full for this card type. Add it to your collection or choose another card.':'Your collection is full for this card type. Choose another card or keep the pack for later.'};
    const inDeck=destination==='active';
    CS.packs.grantCard(pb,id,{kind:pack.type||'reward',why:pack.title,inDeck});
    meta.rewardPacks.splice(i,1);
    const outcome=`${pack.title}: ${cardName(id)} added to your ${inDeck?'deck':'collection'}.`;
    rewardMoment(outcome);setStatus(outcome);
    try{checkAlbums()}catch(err){console.error(err)}
    try{autosaveAfter('game')}catch(err){console.error(err)}
    return{ok:true};
  }
  if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('click',e=>{const g=e.target.closest?.('[data-game-pack]');if(g)openRewardPack(g.dataset.gamePack);else if(e.target.closest?.('[data-reward-pack]'))openRewardPack()});

  // ============================================================== 6. recruiting and development, in cards
  // Nemesis recruits, visit pitches, camp auditions, portal arrivals with a card, Players of the Week breakouts,
  // mentors passing a signature down, and development stamps on player cards. Public data only: archetypes, the
  // depth chart, recruiting history, awards. Hidden true ratings are never read.
  const PEOPLE_LINK=registerCardIntegration({id:'people-cards',label:'Recruiting and development in cards',
    about:'Recruits who chose a rival play up against you, camp auditions settle close position battles, transfers bring a card, Players of the Week break out, mentors pass a signature down, and player cards show development stamps.',
    hooks:{
      launch(ctx){if(!peopleOn())return;const side=ctx.userSide==='home'?'away':'home',p=ctx.cfg.program??={home:{enabled:false},away:{enabled:false}};p[side]??={enabled:false};
        const conds=p[side].conds??={};for(const n of nemesesOn(ctx.opp,ctx.me))conds[n.p.id]=[{v:1,when:'money',src:`Nemesis: chose ${ctx.opp.name} over you`}]},
      weekTick(ctx){portalCards();potwBreakouts(ctx.week)},
      offseason(){gradeSnapshot();portalCards();mentorCards()}
    }});
  const peopleOn=()=>!!universe?.callSheet&&integrationOn(PEOPLE_LINK);
  const PURSUIT_LABEL={offer:'made a scholarship offer',visit:'arranged a campus visit',hosted:'hosted him on campus',inhome:'visited his family',contact:'recruited him'};
  function pursuitAgainst(p,team,me){
    const r=recruitmentOf(p);
    if(!r?.recruitId||!Number.isInteger(r.season)||r.season>universe.year||team?.id==null||me?.id==null||
      String(r.schoolId)!==String(team.id)||String(team.id)===String(me.id)||!Array.isArray(r.pursuit))return null;
    const receipt=r.pursuit.find(x=>x&&String(x.schoolId)===String(me.id)&&Object.hasOwn(PURSUIT_LABEL,x.action));
    return receipt?{receipt,season:r.season}:null;
  }
  // The money-down edge requires a real offer still out and a published final-five appearance.
  function isNemesis(p,team,me){return pursuitAgainst(p,team,me)?.receipt.finalist===true}
  function nemesesOn(team,me){
    if(!team||!me)return[];const lu=gameLineup(team).lineup,ids=new Set([...Object.values(lu.off),...Object.values(lu.def)].map(x=>String(x.id)));
    return(team.roster||[]).filter(p=>ids.has(String(p.id))&&isNemesis(p,team,me)).map(p=>({p}));
  }
  function nemesisMoments(opp,won){
    if(!won||!opp||!peopleOn())return;const meta=cardMeta();meta.rewardKeys??=[];
    for(const {p} of nemesesOn(opp,selected())){const key=`nemesis:${universe.year}:${p.id}`;if(meta.rewardKeys.includes(key))continue;meta.rewardKeys.push(key);
      rewardMoment(`Should've signed with us: you beat ${p.name}, who chose ${opp.name} over you.`)}
  }
  // Transfers who arrive bring one card from their old program's playbook (or one that suits their position).
  function portalCards(){
    const me=selected();if(!peopleOn()||!me)return;const meta=cardMeta(),pb=userPlaybook();meta.rewardKeys??=[];
    for(const p of me.roster||[]){
      const h=(p.transferHistory||[]).filter(x=>String(x.toSchoolId)===String(me.id)&&Number(x.season)>=universe.year-1).at(-1);if(!h)continue;
      const key=`portal:${p.id}:${h.season}`;if(meta.rewardKeys.includes(key))continue;meta.rewardKeys.push(key);
      const off=Object.values(CS.data.OFF_ROLES).includes(p.pos),side=off?'off':'def',theirs=meta.ai?.[h.fromSchoolId],taken=takenLegendaries();
      let id=null;
      if(theirs){const pool=[...theirs[side].wrinkles,...theirs[side].tactics].filter(x=>{const c=CS.packs.cardDef(x);return c&&!c.signature&&!(CS.data.rarityOf(x)==='legendary'&&taken.includes(x))});
        if(pool.length)id=pool[Math.floor(DynastyRng.create(`portal:${key}`).next()*pool.length)]}
      if(!id)id=CS.packs.rewardPack(pb,{seed:`portal:${key}`,weights:POS_WEIGHTS[p.pos]||{},n:1,worldTaken:taken}).cards[0];
      if(!id)continue;CS.packs.grantCard(pb,id,{kind:'portal',why:`${p.name} from ${h.fromSchool||'the portal'}`});
      rewardMoment(`${p.name} arrived from ${h.fromSchool||'the portal'} and brought ${CS.packs.cardDef(id).name} with him.`);
    }
    meta.rewardKeys=meta.rewardKeys.slice(-120);
  }
  function roleFor(p,team){const lu=CS.adapter.lineupFromTeam(team).lineup;return[...Object.entries(lu.off),...Object.entries(lu.def)].find(([,bp])=>String(bp.id)===String(p.id))?.[0]||battleRoleOf(p,team)?.role||null}
  function giveSignature(p,team,info,why){
    const pb=userPlaybook(),role=roleFor(p,team);if(!role)return null;
    const spec=CS.signatures.specFor(CS.adapter.toBattlePlayer(p,role),{season:universe.year,provenance:[`${universe.year} · ${team.name} · ${info.earned||why}.`],...info});
    pb.signatures??=[];pb.reserveSignatures??=[];
    (pb.signatures.length<(CS.signatures.slotsFor?CS.signatures.slotsFor(pb):CS.signatures.SLOTS)?pb.signatures:pb.reserveSignatures).push(spec);CS.signatures.register(spec);
    (pb.history??=[]).push({id:spec.id,kind:info.legacy?'legacy':'signature',side:spec.side,why});return spec;
  }
  const hasCard=(pb,id)=>[...(pb.signatures||[]),...(pb.reserveSignatures||[])].some(x=>String(x.playerId)===String(id));
  // Players of the Week on your roster break out with a signature card.
  function potwBreakouts(week){
    const me=selected(),rows=universe.weeklyHonors?.year===universe.year?universe.weeklyHonors.rows||[]:[];if(!peopleOn()||!me||!rows.length)return;
    const meta=cardMeta(),pb=userPlaybook();meta.rewardKeys??=[];
    for(const row of rows)for(const w of [row.off,row.def]){
      if(!w||String(w.teamId)!==String(me.id))continue;const key=`potw:${universe.year}:${row.week}:${w.playerId}`;if(meta.rewardKeys.includes(key))continue;meta.rewardKeys.push(key);
      const p=(me.roster||[]).find(x=>String(x.id)===String(w.playerId));if(!p||hasCard(pb,p.id))continue;
      if(giveSignature(p,me,{earned:`Player of the Week ${row.week}`},'Player of the Week'))rewardMoment(`${p.name} was Player of the Week and broke out with a signature card.`);
    }
  }
  // A graduating signature player hands a fainter version to the starter who replaces him at his position.
  function mentorCards(){
    const me=selected();if(!peopleOn()||!me)return;const pb=userPlaybook();pb.legacies??=[];
    const lu=CS.adapter.lineupFromTeam(me).lineup;
    for(const r of (pb.ringOfHonor||[]).filter(x=>Number(x.year)>=universe.year-1)){
      const id=`mentor:${r.playerId}`;if(pb.legacies.includes(id))continue;
      const slot=[...Object.entries(lu.off),...Object.entries(lu.def)].find(([,bp])=>bp.pos===r.pos&&!hasCard(pb,bp.id)&&String(bp.id)!==String(r.playerId));
      const heir=slot&&(me.roster||[]).find(p=>String(p.id)===String(slot[1].id));if(!heir)continue;
      pb.legacies.push(id);
      const legacy={playerId:String(r.playerId),name:String(r.name||'').slice(0,60),last:String(r.last||CS.signatures.lastName(r.name||'Mentor')),number:r.number??null};
      if(giveSignature(heir,me,{legacy,earned:`Mentored by ${legacy.name}`},'Mentor'))rewardMoment(`${legacy.name} graduated and passed his card down: ${heir.name} carries a Legacy signature.`);
    }
  }
  // Development stamps: card OVR when the season ended, compared on player cards after camp.
  function gradeSnapshot(){
    const me=selected();if(!peopleOn()||!me)return;const meta=cardMeta();
    if(meta.gradeSnap?.year===universe.year)return;
    const grades={};for(const p of me.roster||[]){const r=battleRoleOf(p,me);if(r)grades[p.id]=CS.adapter.toBattlePlayer(p,r.role).ovr}
    meta.gradeSnap={year:universe.year,grades};
  }
  function developmentStamp(p,t,ovr){
    const snap=universe.callSheet?.gradeSnap;if(!snap||t?.id!==selected()?.id||!(snap.year===universe.year||snap.year===universe.year-1))return null;
    const was=Number(snap.grades?.[p.id]);return Number.isFinite(was)&&was!==ovr?{was,now:ovr,year:snap.year}:null;
  }
  // Camp auditions: in a close position battle, the candidates trade card duels on their role's assignments.
  function campAudition(battle,team){
    const ids=battle.candidates.slice(0,2).map(c=>c.id),players=ids.map(id=>(team.roster||[]).find(p=>String(p.id)===String(id)));if(players.some(x=>!x))return null;
    const role=Object.keys(CS.adapter.ROLE_MAP).find(r=>CS.adapter.ROLE_MAP[r]===battle.roleId)||battleRoleOf(players[0],team)?.role;if(!role)return null;
    const duels=Object.values({...CS.data.PLAYS,...CS.data.CALLS}).flatMap(c=>Object.values(c.duels||{})).filter(d=>(d.off||[]).includes(role)||(d.def||[]).includes(role)).slice(0,24);
    if(!duels.length)return null;
    const bps=players.map(p=>CS.adapter.toBattlePlayer(p,role)),rng=DynastyRng.create(`audition:${universe.year}:${battle.phase}:${battle.roleId}:${ids.join(':')}`),wins=[0,0];
    for(let i=0;i<9;i++){const d=duels[i%duels.length],traits=(d.off||[]).includes(role)?d.ot:d.dt,g=bp=>traits.reduce((n,k)=>n+(bp.traits[k]||50),0)/traits.length;
      const m=Math.max(-3,Math.min(3,Math.round((g(bps[0])-g(bps[1]))/6))),chance=CS.data.WIN_CHANCE[String(m)];wins[rng.next()<chance?0:1]++}
    const w=wins[0]>=wins[1]?0:1;return{winnerId:ids[w],winner:players[w].name,score:`${wins[w]}–${wins[1-w]}`,loser:players[1-w].name};
  }
  if(typeof buildCampBattles==='function'){
    const buildCampBattlesBase=buildCampBattles;
    buildCampBattles=function buildCampBattlesWithCards(t,phase){
      const out=buildCampBattlesBase(t,phase);if(t?.id!==selected()?.id)return out;
      const ss=universe.callSheet?.springStandout;
      if(ss&&ss.year===universe.year&&String(phase).toLowerCase()==='spring'&&!out.some(x=>x.roleId===ss.roleId)&&(t.roster||[]).some(p=>String(p.id)===String(ss.id))){
        out.push({roleId:ss.roleId,label:`${ROLE_NAMES[ss.role]||ss.role} (spring game)`,candidates:[{id:ss.id,name:ss.name,score:100},{id:ss.starterId,name:ss.starterName,score:99}],recommended:ss.id,gap:1,phase:'Spring',cardAudition:{winnerId:ss.id,winner:ss.name,score:ss.score,loser:ss.starterName},auditionDecided:true});
      }
      if(!peopleOn())return out;
      for(const b of out){try{const a=campAudition(b,t);if(!a)continue;b.cardAudition=a;
        // Only a close battle (gap 5 or less) can swing on the audition, and only between the top two.
        if(b.gap<=5&&a.winnerId!==b.recommended&&b.candidates.slice(0,2).some(c=>c.id===a.winnerId)){b.recommended=a.winnerId;b.auditionDecided=true;
          const meta=cardMeta(),key=`audition:${universe.year}:${b.phase}:${b.roleId}`;meta.rewardKeys??=[];if(!meta.rewardKeys.includes(key)){meta.rewardKeys.push(key);rewardMoment(`${b.label||b.roleId} camp battle: ${a.winner} won the card audition ${a.score} over ${a.loser} and earns the staff's recommendation.`)}}}catch(err){console.error(err)}}
      return out;
    };
  }
  // Visit pitch: the three cards a recruit would star in, from his archetype's strengths.
  function visitPitchHTML(r,u){
    const fit=recruitingFit(u,r);if(!fit.plays.length)return'';
    return`<p class="cs-pcard-note"><b>Visit pitch:</b> show him ${escH(fit.plays.slice(0,3).join(', '))} — the cards in your playbook built on his strengths.</p>`;
  }

  // ============================================================== 7. card upgrades: install weeks, film wear, eras
  // Install focus: one card a week gets extra reps (and a fresh install clears opponents' film on it).
  // Film wear: a play you leaned on over your last three games gives opponents a labeled film edge on it.
  // Eras: each season the league leans one way; cards that fit get a half-point edge for every team.
  const ERAS=[
    {id:'option',name:'Option Era',about:'Run plays +0.5 on the Key duel',off:[{family:'run',duel:'K',v:.5}]},
    {id:'airraid',name:'Air Raid Era',about:'Quick passes +0.5 on the Key duel',off:[{family:'quick',duel:'K',v:.5}]},
    {id:'vertical',name:'Vertical Era',about:'Deep passes +0.5 on the Key duel',off:[{family:'deep',duel:'K',v:.5}]},
    {id:'misdirection',name:'Misdirection Era',about:'Constraint plays +0.5 on the Key duel',off:[{family:'constraint',duel:'K',v:.5}]},
    {id:'blitz',name:'Blitz Era',about:'Pressure calls +0.5 on Protection duels',def:[{pressureCall:true,flag:'protect',v:.5}]},
    {id:'single_wing',name:'Single Wing Era',about:'Run plays +0.5 at the point of attack',off:[{family:'run',duel:'G',v:.5}]},
    {id:'two_way',name:'Two-Way Era',about:'Duels with a versatile (8+) offensive player +0.5',off:[{flag:'versatile',v:.5}]}
  ];
  const UPGRADES=registerCardIntegration({id:'card-upgrades',label:'Install weeks, film wear and eras',
    about:'Pick a card to install each week for extra reps, opponents scout plays you overuse, and each season’s era favors one style of card for everyone.',
    hooks:{
      launch(ctx){if(!upgradesOn())return;const prog=ctx.cfg.program??={home:{enabled:false},away:{enabled:false}},era=eraFor(universe.year);
        for(const side of ['home','away']){prog[side]??={enabled:false};prog[side].era={off:(era.off||[]).map(e=>({...e,src:era.name})),def:(era.def||[]).map(e=>({...e,src:era.name}))}}
        const opp=ctx.userSide==='home'?'away':'home',worn=wornPlays();if(worn.length){prog[opp].extra??={off:[],def:[]};prog[opp].extra.def=(prog[opp].extra.def||[]).concat(worn.map(w=>({play:w.id,duel:'K',v:1,src:`Film on your ${w.name}`})))}},
      weekTick(ctx){installWeek(ctx)}
    }});
  const upgradesOn=()=>!!universe?.callSheet&&integrationOn(UPGRADES);
  function eraFor(year){return ERAS[Math.floor(DynastyRng.create(`era:${year}`).next()*ERAS.length)]}
  const WEAR_GAMES=3,WEAR_AT=30;
  function noteUsage(state,side){
    if(!upgradesOn()||!state?.events)return;const meta=cardMeta(),plays={};
    for(const e of state.events)if(e.card?.play&&e.team===side){const r=CS.evolution.rootOf(e.card.play);plays[r]=(plays[r]||0)+1}
    meta.filmLog=(meta.filmLog||[]).concat([{year:universe.year,week:universe.week|0,plays}]).slice(-WEAR_GAMES);
  }
  function wornPlays(){
    const totals={};for(const g of universe.callSheet?.filmLog||[])for(const [id,n] of Object.entries(g.plays||{}))totals[id]=(totals[id]||0)+n;
    return Object.entries(totals).filter(([,n])=>n>=WEAR_AT).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([id,n])=>({id,n,name:CS.packs.cardDef(id)?.name||id}));
  }
  function installable(){
    const pb=universe.callSheet?.playbook;if(!pb)return[];const EV=CS.evolution,out=[];
    const worn=new Set(wornPlays().map(w=>w.id));
    for(const side of ['off','def'])for(const id of new Set([...pb[side].base,...pb[side].wrinkles])){
      const r=EV.rootOf(id),progress=EV.progress(pb,id),pr=progress&&progress.reps<progress.need?progress:null;
      if((pr||worn.has(r))&&!out.some(x=>x.root===r))out.push({root:r,name:CS.packs.cardDef(r)?.name||r,...pr});
    }
    return out;
  }
  const INSTALL_REPS=6;
  // Learning shares the existing weekly practice slot. The first session survives a
  // change of focus. A player who earns the same card in a pack never gets a second copy here.
  function fieldStudies(){
    const pb=universe?.callSheet?.playbook,team=selected();
    if(!pb||!team||!upgradesOn())return [];
    const study=universe.callSheet.fieldStudy;
    return Object.entries(CS.data.FIELD_CALLS||{}).flatMap(([side,ids])=>{
      const owned=new Set([...pb[side].base,...pb[side].wrinkles,...(pb.reserve?.[side]?.wrinkles||[])]);
      return ids.filter(id=>!owned.has(id)).map(id=>({
        id,side,card:CS.packs.cardDef(id),started:study?.teamId===String(team.id)&&study.progress.includes(id),
        full:CS.packs.rewardDestination(pb,{id},false,CALL_SHEET_RESERVE_LIMIT,'collection')!=='stored'
      }));
    });
  }
  function studyWeek(meta,root,ctx){
    const teamId=String(selected().id),stamp=`${ctx.year}/${ctx.week}`;
    if(meta.fieldStudy?.teamId!==teamId)meta.fieldStudy={teamId,progress:[]};
    const study=meta.fieldStudy;
    if(study.stamp===stamp)return;
    const entry=fieldStudies().find(x=>x.id===root);
    if(!entry||entry.full){meta.installFocus=null;return}
    study.stamp=stamp;
    if(entry.started){
      CS.packs.grantCard(userPlaybook(),root,{kind:'practice',why:'Two weeks of practice',inDeck:false});
      study.progress=study.progress.filter(id=>id!==root);
      meta.installFocus=null;
      checkAlbums();
    }else study.progress.push(root);
    meta.lastInstallPayoff={teamId,year:universe.year,week:universe.week,root,name:entry.card.name,study:entry.started?2:1};
  }
  function studyHTML(){
    if(!upgradesOn())return '';
    const entries=fieldStudies(),focus=universe.callSheet.installFocus,selectedEntry=entries.find(x=>x.id===focus);
    const blocked=deckEditsLocked()||universe.phase!=='regular';
    const current=selectedEntry?`${selectedEntry.card.name} · ${selectedEntry.started?1:0}/2 weeks`:focus?`Training ${cardName(focus)}`:'Learn a new play';
    const info=blocked?(deckEditsLocked()?'Finish this battle to change practice.':'Choose during the regular season.'):'Two weekly practices earn one copy in Collection. This uses the same slot as training a play. You can switch and keep your progress.';
    return `<details class="cpn-fold cs-study" data-card-fold="study"><summary>Practice &nbsp; / &nbsp; ${escH(entries.length?current:'All specialty calls learned')}</summary>
      ${entries.length?`<p>${info}</p><div class="cs-study-options">${entries.map(({id,card,side,started,full})=>`<button type="button" data-study="${id}" aria-pressed="${id===focus}" ${blocked||full?'disabled':''}>
      <span>${side==='off'?'Offense':'Defense'} · ${card.cost} CMD</span><b>${escH(card.name)}</b>
      ${CS.playbookUI?.diagramSVG?.(id,card)||''}<small>${escH(card.text)}</small>
      <strong>${full?'Collection full':id===focus?'Selected · Pause':started?'Resume · 1/2 weeks':'Start practice'}</strong></button>`).join('')}</div>`:'<p>Use Build Deck to equip your calls.</p>'}
      <button type="button" class="cpn-link" data-focus-install-picker>Train a play you already own</button></details>`;
  }
  function installWeek(ctx={year:universe.year,week:universe.week}){
    if(!upgradesOn())return;const meta=cardMeta(),root=meta.installFocus;
    meta.pregameSwap=null;
    if(!root)return;
    const focus=installable().find(x=>x.root===root);
    if(!focus&&Object.values(CS.data.FIELD_CALLS||{}).flat().includes(root)){
      studyWeek(meta,root,ctx);return;
    }
    if(!focus){meta.installFocus=null;return}
    const before=focus.reps||0,gained=focus.need?INSTALL_REPS:0,after=focus.need?Math.min(focus.need,before+gained):0;
    const clearedWear=wornPlays().some(w=>w.id===root);
    if(focus.need)CS.evolution.addReps(userPlaybook(),root,INSTALL_REPS);
    if(!focus.need||before+INSTALL_REPS>=focus.need)meta.installFocus=null;
    for(const g of meta.filmLog||[])if(g.plays?.[root])g.plays[root]=0;
    meta.lastInstallPayoff={year:universe.year,week:universe.week,teamId:String(selected()?.id||''),root,name:focus.name,gained,before,after,need:focus.need||0,ready:!!(focus.need&&after>=focus.need),clearedWear};
  }
  function installPayoffHTML(){
    const p=universe?.callSheet?.lastInstallPayoff,me=selected();
    if(!p||!me||p.year!==universe.year||String(p.teamId)!==String(me.id))return '';
    if(p.study){
      const note=p.study===2?'Learned and added to Collection.':`1 of 2 weeks practiced.${universe.callSheet.installFocus===p.root?' One more week to learn it.':' Paused.'}`;
      return `<p class="cpn-last-card" id="lastInstallPayoff"><b>${escH(p.name)}</b> · ${note} ${p.study===2?`<button type="button" class="cpn-link" data-card-deck data-deck-focus="${escH(p.root)}">View in Build Deck</button>`:''}</p>`;
    }
    const detail=p.gained?`+${p.gained} reps (${p.after}/${p.need})${p.ready?' — ready to evolve!':` · ${p.need-p.after} to evolve`}`:'film wear cleared';
    const evolveBtn=p.ready?` <button type="button" class="cpn-link" data-card-deck data-deck-focus="${escH(p.root)}">Evolve in Playbook</button>`:'';
    return `<p class="cpn-last-card" id="lastInstallPayoff"><span>Film practice:</span> <b>${escH(p.name)}</b> ${escH(detail)}.${evolveBtn}</p>`;
  }
  function setInstallFocus(root){const meta=cardMeta();
    if(deckEditsLocked())return meta.installFocus;
    const learn=universe.phase==='regular'&&fieldStudies().some(x=>x.id===root&&!x.full);
    meta.installFocus=root&&(learn||installable().some(x=>x.root===root))?root:null;try{autosaveAfter('game')}catch(err){}return meta.installFocus}
  function installTip(){return upgradesOn()&&universe?.callSheet?.playbook?CS.evolution.installSuggestion(installable(),{worn:wornPlays(),perInstall:INSTALL_REPS}):null}
  function upgradesHTML(){
    if(!upgradesOn())return'';const era=eraFor(universe.year),list=installable(),focus=universe.callSheet.installFocus,worn=wornPlays();
    return`<div class="cpn-upgrades"><p class="cpn-foot"><b>${universe.year}: ${escH(era.name)}</b> · ${escH(era.about)} for every team.</p>
      ${installPayoffHTML()}
      ${(()=>{const tip=installTip();return tip&&tip.root!==focus?`<p class="cpn-foot cpn-install-tip" id="installTip"><b>Suggested install:</b> ${escH(tip.text)}</p>`:''})()}
      ${list.length?`<label class="cpn-foot">Practice this week: <select data-install ${deckEditsLocked()?'disabled':''}><option value="">None</option>${fieldStudies().some(x=>x.id===focus)?`<option value="${escH(focus)}" selected>Learning ${escH(cardName(focus))}</option>`:''}${list.map(x=>`<option value="${escH(x.root)}" ${x.root===focus?'selected':''}>${escH(x.name)} · ${x.need?`${x.reps}/${x.need} (+${INSTALL_REPS} reps)`:'rehearse to clear film wear'}</option>`).join('')}</select></label>`:''}
      ${worn.length?`<p class="cpn-foot">Opponents have film on ${worn.map(w=>escH(w.name)).join(' and ')} (Key −1). Mix it up, or install it again to reset.</p>`:''}</div>`;
  }
  if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('change',e=>{const el=e.target.closest?.('[data-install]');if(el){setInstallFocus(el.value||null);paintCardProgram()}});

  // ============================================================== 8. duel moments and collection albums
  const cleanMoments=m=>(Array.isArray(m)?m:[]).filter(x=>typeof x==='string').map(x=>x.slice(0,220)).slice(0,3);
  function simClassic(sim){
    return CS.battle.archivedDrive(sim.b,[sim.cfg.playbook,sim.cfg.oppPlaybook]);
  }
  function markArchive(gameId,{coached=false,moments,classic}={}){
    if(!gameId)return;const rec=(universe.gameArchive||[]).find(r=>r.id===gameId);if(!rec)return;
    if(classic)rec.classicDrive=classic;
    rec.cardBattle=true;if(coached)rec.cardCoached=true;const m=cleanMoments(moments);if(m.length)rec.cardMoments=m;
  }
  if(typeof gameSummaryHTML==='function'){
    const gameSummaryBase=gameSummaryHTML;
    gameSummaryHTML=function gameSummaryWithDuels(g){
      let html=gameSummaryBase(g);
      if(g?.classicDrive?.battle)html=`<p><button type="button" data-classic-drive="${escH(g.id)}">Replay the final drive</button> · Coach the original matchup from the spot where the drive began.</p>`+html;
      const film=Object.entries(FILM_PREP).map(([kind,info])=>{
        const review=filmReviewText(kind,g?.[info.archive]);
        return review?`<p class="cs-duel-moment"><strong>${info.title}</strong> · ${escH(review)}</p>`:'';
      }).join('');
      const tpHTML=turningPointFilmHTML(g?.turningPoints,false);
      if(!g?.cardMoments?.length&&!film&&!tpHTML)return html;
      const practice=tpHTML&&g.id===latestTurningFilm()?.gameId?'<button type="button" class="cpn-link" data-review-card-film>Review film in Playbook</button>':'';
      return html+`<h3>Card battle${g.cardCoached?' · coached':''}</h3>`+
        (g.cardMoments||[]).map(t=>`<p class="cs-duel-moment">${escH(t)}</p>`).join('')+film+tpHTML+practice;
    };
  }
  // Albums: themed sets across your collection. Evolved and upgraded cards count for the card they grew from.
  const ALBUMS=[
    {id:'ground',name:'Ground and Pound',cards:['inside_zone','outside_zone','power','draw','counter_trey','buck_sweep','wishbone_dive','power_lead'],weights:{run:3}},
    {id:'option',name:'Option Football',cards:['read_option','qb_draw','midline_option','rpo_bubble','triple_option','split_veer'],weights:{run:2,constraint:1}},
    {id:'single_wing',name:'Single Wing',cards:['spinner','buck_lateral','buck_sweep','counter_trey'],weights:{run:2,constraint:1}},
    {id:'west_coast',name:'West Coast',cards:['shallow_cross','curl_flat','stick','quick_slant','smash'],weights:{quick:3}},
    {id:'airraid',name:'Air Raid',cards:['quick_slant','stick','four_verts','choice_route','smash','dagger','deep_cross'],weights:{quick:2,deep:2}},
    {id:'trick',name:'Trick Bag',cards:['statue_left','hook_ladder','flea_flicker','jet_reverse'],weights:{constraint:3}},
    {id:'pressure',name:'Pressure Package',cards:['zone_pressure','sim_pressure','cover0','corner_blitz','fire_zone','wide_nine','forty_six','zone_blitz'],weights:{pressure:3}},
    {id:'coverage',name:'No Fly Zone',cards:['two_man','tampa2','cover2_trap','robber','cover4_match','man_free'],weights:{man:2,zone:2}},
    {id:'ring',name:'Ring of Honor',ring:3,weights:{}},
    {id:'history',name:'Program History',milestones:['bowl_win','conf_title','unbeaten','national_title'],weights:{}}
  ];
  function ownedCards(pb){
    const ids=new Set(),EV=CS.evolution;if(!pb)return ids;
    for(const side of ['off','def'])for(const id of [...pb[side].base,...pb[side].wrinkles,...pb[side].tactics,...(pb.reserve?.[side]?.wrinkles||[]),...(pb.reserve?.[side]?.tactics||[])]){ids.add(id);const c=CS.packs.cardDef(id);if(c?.evolvedFrom)ids.add(c.evolvedFrom);ids.add(EV.rootOf(id))}
    for(const root of Object.keys(pb.evolved||{}))ids.add(root);
    return ids;
  }
  function albumProgress(){
    const pb=universe.callSheet?.playbook,own=ownedCards(pb);
    const ms=universe.callSheet?.milestones||[];
    return ALBUMS.map(a=>a.milestones?{...a,have:a.milestones.filter(id=>ms.includes(id)).length,need:a.milestones.length,missing:[]}:a.ring?{...a,have:Math.min(a.ring,(pb?.ringOfHonor||[]).length),need:a.ring}:{...a,have:a.cards.filter(id=>own.has(id)).length,need:a.cards.length,missing:a.cards.filter(id=>!own.has(id))});
  }
  // An optional personal target. Reads existing ownership, staffing and milestones. Never changes a roll.
  function trackAlbum(id){
    if(id!=null&&(!programRewardsOn()||!ALBUMS.some(a=>a.id===id)))return false;
    if(id==null)delete cardMeta().trackedAlbum;else cardMeta().trackedAlbum=id;
    try{autosaveAfter('game')}catch(err){console.error(err)}return true;
  }
  function pursuit(){
    const meta=universe.callSheet;if(!programRewardsOn()||!meta.trackedAlbum)return null;
    const a=albumProgress().find(a=>a.id===meta.trackedAlbum);if(!a)return null;
    const routes=[],pack=[],missing=a.missing||[];
    if(a.have<a.need){
      if(a.ring)routes.push('Graduating players with signature cards join your Ring of Honor.');
      if(a.milestones)for(const [id,label] of MILESTONES)if(!meta.milestones?.includes(id))routes.push(label);
      for(const id of missing){
        const backgrounds=Object.entries(CS.data.SCHEME_CARDS).filter(([,card])=>card===id).map(([name])=>name);
        if(backgrounds.length)routes.push(cardName(id)+': a coordinator with a '+backgrounds.join(' or ')+' background.');
        else if(id==='flea_flicker')routes.push('Flea Flicker: win three straight card games.');
        else if(id==='jet_reverse')routes.push('Jet Reverse: win a postseason card game.');
        else if(CS.packs.POOL.some(c=>c.id===id))pack.push(cardName(id));
      }
      if(pack.length)routes.unshift('Look for '+pack.join(', ')+' in packs.');
    }
    return{id:a.id,name:a.name,have:a.have,need:a.need,missing,routes};
  }
  function pursuitHTML(){
    const a=pursuit();if(!a)return '';
    return `<section class="cpn-locker cpn-pursuit"><h3>Tracking: ${escH(a.name)} · ${a.have}/${a.need}</h3>
      ${a.have>=a.need?'<p>Album complete.</p>':a.routes.map(line=>`<p class="cpn-foot">${escH(line)}</p>`).join('')}<button type="button" class="cpn-link" data-track-album="">Stop tracking</button></section>`;
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest?.('[data-track-album]');if(!btn)return;
    const id=btn.dataset.trackAlbum||null;
    if(trackAlbum(id)){paintCardProgram();(document.querySelector('#cardBinder [data-track-album=""]')||document.querySelector('#cardBinder .cpn-albums summary'))?.focus?.()}
  });
  function checkAlbums(){
    if(!programRewardsOn())return[];const done=[];
    for(const a of albumProgress())if(a.have>=a.need){
      const pack=CS.packs.rewardPack(userPlaybook(),{seed:`album:${a.id}:${selected()?.id}`,weights:a.weights,n:4,bonusRare:.2,worldTaken:takenLegendaries(),type:'album',title:`${a.name} Album Pack`,subtitle:`You completed the ${a.name} album · pick 1 of 4`});
      if(queueRewardPack(`album:${a.id}`,pack))done.push(a.id);
    }
    return done;
  }
  // The Ring of Honor binder: graduated signature players' career cards, newest first.
  function ringHTML(){
    const ring=(universe.callSheet?.playbook?.ringOfHonor||[]).slice().reverse();if(!ring.length)return'';
    if(!IDX.archive)rebuildIndexes();else indexArchive();
    const canOpen=r=>!!r.playerId&&(IDX.archive?.has(r.playerId)||archiveIsDeferred());
    const team=selected(),teamColors=[team?.primary,team?.secondary];
    return`<details class="cpn-albums cpn-ring" data-card-fold="ring"><summary>Ring of Honor binder · ${ring.length}</summary><div class="cs-ring">${ring.slice(0,24).map(r=>`<article class="cs-face r-signature"><span class="cs-face-origin">${escH(String(r.exit||'graduated'))}</span><b class="cs-face-name">#${escH(r.number??'')} ${escH(r.name||'')}</b>${CS.playbookUI?.signatureIllustrationHTML?.(r,r.colors||teamColors)||''}<small class="cs-face-type">${escH([r.pos,r.archetype].filter(Boolean).join(' · '))}</small><p class="cs-face-text">${escH(r.career||'Career stats not recorded.')}</p>${provenanceHTML(r)}<span class="cs-face-rar">${escH(String(r.year||''))}</span>${canOpen(r)?`<button type="button" class="cpn-link" data-card-alumnus="${escH(r.playerId)}" aria-label="View career of ${escH(r.name||'player')}">View career</button>`:''}</article>`).join('')}</div></details>`;
  }
  function albumsHTML(){
    if(!programRewardsOn()||!universe.callSheet?.playbook)return'';const list=albumProgress(),complete=list.filter(a=>a.have>=a.need).length;
    return`<details class="cpn-albums" data-card-fold="albums" open><summary>Albums · ${complete}/${list.length} complete</summary>${list.map(a=>`<p class="cpn-foot cpn-album"><b>${a.have>=a.need?'✓ ':''}${escH(a.name)}</b> <span>${a.have}/${a.need}</span> <span>${a.missing?.length&&a.have<a.need?`Missing ${escH(a.missing.map(id=>CS.packs.cardDef(id)?.name||id).join(', '))}`:''}</span>${a.id===cardMeta().trackedAlbum?' <span>Tracking</span>':a.have<a.need?` <button type="button" class="cpn-link" data-track-album="${a.id}" aria-label="Track ${escH(a.name)}">Track album</button>`:''}</p>`).join('')}<p class="cpn-foot cpn-album-note" style="opacity:.75">Completing an album earns an Album Pack. Evolved cards count for the card they grew from.</p></details>`;
  }

  // ============================================================== 9. the card game is the game
  // Next, Game Day and the matchup's Open Game Day all coach your game as a card battle. Classic Game Day stays one
  // click away on the matchup card; Sim Week still lets your coordinators play it. Card Settings can turn this off.
  const CARD_DEFAULT=registerCardIntegration({id:'cards-default',label:'Card battles are your game day',
    about:'Card battles are how you play your games: Next and Game Day coach them as card battles, and the classic versions are hidden. Turn off to bring back Classic Game Day, Watch and the classic roster view.',hooks:{}});
  function cardGameIsDefault(){return!!universe&&!!selected()&&integrationOn(CARD_DEFAULT)&&!!globalThis.CallSheetBundle}
  // A game to coach right now (or a card battle to resume).
  function coachableGame(){
    if(!cardGameIsDefault()||cardGameBlocker())return null;const g=currentCardGame();if(!g)return null;
    const active=universe.callSheet?.activeBattle?.seed===battleSeed(g);return!g.played||active?{g,active}:null;
  }
  function nextLabel(){
    const c=coachableGame();if(!c)return null;if(c.active)return'Resume game';
    if(c.g.postseason)return`Next: Coach the ${c.g.label}`;
    return 'Play game';
  }
  function nextIsAdvance(btn){return btn&&!btn.disabled&&btn.dataset.openingPreseason!=='true'&&/^(?:Next: |Play game$|Resume game$)/.test(btn.textContent||'')}
  function labelNextButton(){
    const btn=document.querySelector('#hubAdvance');if(!btn)return;
    if(!btn.__cardObserver&&typeof MutationObserver==='function'){btn.__cardObserver=new MutationObserver(()=>{try{labelNextButton()}catch(err){}});btn.__cardObserver.observe(btn,{childList:true,characterData:true,subtree:true})}
    const h=cardGameIsDefault()&&!btn.disabled&&btn.dataset.openingPreseason!=='true'?weekHandoff():null;
    const handoff=staffKickoffLabel(h);
    if(handoff){
      const before=btn.__weekHandoff;
      const original=before&&before.label===btn.textContent?before.original:btn.textContent;
      btn.__weekHandoff={world:universe,key:h.key,label:handoff,original};
      if(btn.textContent!==handoff)btn.textContent=handoff;
      btn.title='Let your staff handle the listed duties and open this game. No other weeks will advance.';
      return;
    }
    if(btn.__weekHandoff){
      const old=btn.__weekHandoff;delete btn.__weekHandoff;
      if(btn.textContent===old.label)btn.textContent=old.original;
    }
    const label=nextIsAdvance(btn)?nextLabel():null;
    if(label&&btn.textContent!==label){btn.textContent=label;btn.title='Coach this game as a card battle. Sim Week (season controls) lets your coordinators play it instead.'}
  }
  if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('click',e=>{
    const t=e.target?.closest?.('#hubAdvance,#broadcastFeature [data-sports-tab="gamelab"]');if(!t)return;
    if(t.id==='hubAdvance'&&t.__weekHandoff){
      e.preventDefault();e.stopImmediatePropagation();
      if(t.textContent!==t.__weekHandoff.label){labelNextButton();return}
      runStaffKickoff(t.__weekHandoff);return;
    }
    if(t.id==='hubAdvance'&&!nextIsAdvance(t))return;
    if(!coachableGame())return;
    e.preventDefault();e.stopImmediatePropagation();openCardGameDay();
  },true);

  // ============================================================== 10. cards everywhere in the dynasty
  // Players and coaches appear as cards across Dynasty Lab: roster (card grid by default), Roles & Depth (starting
  // lineup), Recruiting (prospect cards from your scouting, never hidden ratings), Staff (coach cards and what they do in
  // a battle), Development (card growth), the matchup (their key players) and the newsletter (card moments).
  const CARD_PAGES=registerCardIntegration({id:'card-pages',label:'Player cards across the dynasty',
    about:'Roster, Lineup, Recruiting, Staff, Development, the matchup and the newsletter show players and coaches as cards.',hooks:{}});
  const pagesOn=()=>!!universe&&!!selected()&&integrationOn(CARD_PAGES)&&typeof document!=='undefined'&&typeof document.querySelector==='function';
  function savedBookFor(team){return String(team?.id)===String(selected()?.id)?universe.callSheet?.playbook:universe.callSheet?.ai?.[team?.id]}
  function cardOf(p,team){
    const pb=savedBookFor(team);
    return[...(pb?.signatures||[]),...(pb?.reserveSignatures||[])].find(x=>String(x.playerId)===String(p.id))||null;
  }
  // Specialists (kickers, punters) have no battle role but still get a card; card OVR does not depend on the role.
  const roleLabel=(role,p)=>role?(ROLE_NAMES[role]||role):({K:'Kicker',P:'Punter',LS:'Long snapper'}[p.pos]||`${p.pos} · special teams`);
  // Use the program’s actual uniform and jersey number. Portraits stay in the dossier.
  function uniformArt(p){
    const group={QB:[2,11,3],RB:[0,3,12],WR:[1,10,14],TE:[10,1,4],K:[7,9],P:[9,7],
      CB:[5,6,11],S:[6,11,5],LB:[15,6,4],EDGE:[15,13,4]}[p.pos]||[13,4,15];
    const number=p.jerseyNumber??'';
    const shot=group[(Number(number)||0)%group.length];
    return `<span class="nb-uniform">${CS.playbookUI?.photograph?.(shot)||''}
      <svg viewBox="0 0 110 88" aria-hidden="true">
        <path fill="var(--tc)" stroke="#071220" stroke-width="3" stroke-linejoin="round" d="M40 5Q55 10 70 5L95 12Q101 14 107 44L87 51L80 43L83 84H27L30 43L23 51L3 44Q9 14 15 12Z"/>
        <path fill="#071220" opacity=".42" d="M83 84L80 43L87 51L107 44L105 38L89 41L82 27L75 57L78 84ZM30 43L23 51L20 49L28 27L32 50Z"/>
        <path fill="none" stroke="#071220" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0 3.4" opacity=".6" d="M73 24V82M69.6 29V82M66.2 25V82M33 60V82M36.4 70V82"/>
        <path fill="none" stroke="#fff6dc" stroke-width="1.6" stroke-linecap="round" opacity=".6" d="M11 27Q13 17 17 15L37 9.5M31 22L30 38"/>
        <path fill="#071220" stroke="var(--tc2)" stroke-width="3" d="M41 6Q55 10 69 6Q67 15 55 21Q43 15 41 6Z"/>
        <path stroke="var(--tc2)" stroke-width="5" d="M6 32L26 39M104 32L84 39"/>
        <path stroke="#fff9" stroke-width="1.5" d="M5 38L24 45M105 38L86 45"/>
        <text x="55" y="67" text-anchor="middle" fill="white" stroke="#071220" stroke-width="3" paint-order="stroke" font-weight="800" font-size="47">${escH(number)}</text>
      </svg></span>`;
  }
  function miniCardHTML(p,team,{role=null,note='',year=false}={}){
    const r=role?{role}:battleRoleOf(p,team)||{role:null};
    const bp=CS.adapter.toBattlePlayer(p,r.role),sig=cardOf(p,team),stamp=developmentStamp(p,team,bp.ovr);
    const nem=selected()&&String(team.id)!==String(selected().id)&&isNemesis(p,team,selected());
    const badge=nem?'NEMESIS':sig?.legacy?'LEGACY':sig?'SIGNATURE':isWalkOn(p)&&r.role&&battleRoleOf(p,team)?.depth===0?'WALK-ON':'';
    return`<button type="button" class="cs-mini${sig?' sig':''}${nem?' nem':''}" data-card-player="${escH(p.id)}" style="--tc:${escH(team?.primary||'#2a3550')};--tc2:${escH(team?.secondary||'#e8e2d0')}" title="${escH(p.name)} · card OVR ${bp.ovr}">
      <span class="cs-mini-ovr">${bp.ovr}</span>${year?'<span class="roster-likeness">'+portraitTag(p,94,'card')+uniformArt(p)+'</span>':uniformArt(p)}<b>${escH(p.name)}</b><small>${escH(roleLabel(r.role,p))}</small><small>${escH(bp.archetype||p.pos)}</small>
      ${year?`<span class="cs-year">${escH(p.year||'')}</span>`:''}${badge?`<em>${badge}</em>`:''}${stamp?`<i class="${stamp.now>stamp.was?'up':'down'}">${stamp.now>stamp.was?'▲':'▼'} ${Math.abs(stamp.now-stamp.was)}</i>`:''}${note?`<small class="cs-mini-note">${escH(note)}</small>`:''}</button>`;
  }
  function prospectMiniHTML(r,u){
    const pe=prospectEstimate(r,u);if(!pe)return'';
    const fit=recruitingFit(u,r);
    const visiting=!!r.visit&&!r.committed&&Number(r.visitWeek)>=universe.week;
    return`<button type="button" class="cs-mini prospect" data-card-recruit="${escH(r.id)}" style="--tc:#24324f;--tc2:#8ea2d6" title="Range from your scouting (${Math.round(pe.conf)}% confidence)">
      <span class="cs-mini-ovr">${pe.lo===pe.hi?pe.lo:`${pe.lo}–${pe.hi}`}</span>${portraitTag(r,56,'card','recruit')}<b>${escH(r.name)}</b><small>${escH(ROLE_NAMES[pe.role]||pe.role)} · ${'★'.repeat(r.stars||0)}</small><small>${escH(pe.bp.archetype||r.pos)}</small>${visiting?`<em>VISIT WK ${r.visitWeek}</em>`:fit.bonus>=1?`<em>FIT +${fit.bonus}</em>`:''}</button>`;
  }
  function wireCards(host){
    if(!host)return;
    host.querySelectorAll('[data-card-player]').forEach(b=>b.onclick=()=>showPlayerProfile(b.dataset.cardPlayer));
    host.querySelectorAll('[data-card-recruit]').forEach(b=>b.onclick=()=>showRecruitProfile(b.dataset.cardRecruit));
    try{paintPortraits(host)}catch(err){}
    try{CS.playbookUI?.wireCardTilt?.(host)}catch(err){}
    injectMiniCardStyles();
  }
  function injectMiniCardStyles(){
    if(document.getElementById('cardMiniStyles'))return;
    const st=document.createElement('style');st.id='cardMiniStyles';st.textContent=`
.cs-cards{margin:12px 0}.cs-cards h4{margin:14px 0 6px;font:600 var(--fs-1) var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-soft)}
.cs-mini-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px}
.cs-mini{position:relative;display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 6px 7px;border-radius:12px;border:2px solid var(--tc2);background:linear-gradient(170deg,var(--tc),#0b0f1c 80%);color:var(--cs-text);text-align:center;cursor:pointer;font:var(--fs-1) var(--font-body);min-width:0}
.cs-mini:hover,.cs-mini:focus-visible{transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,0,0,.35)}
.cs-mini.sig{border-color:#ffd34d;box-shadow:0 0 0 1px #ffd34d}.cs-mini.nem{border-color:#ff5d5d}.cs-mini.prospect{border-style:dashed}
.cs-mini canvas{width:56px;height:56px;border-radius:8px}
.cs-mini-ovr{position:absolute;top:4px;left:7px;font:800 var(--fs-3) 'Barlow Condensed',Impact,system-ui;text-shadow:0 2px 0 rgba(0,0,0,.5)}
.cs-mini b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--fs-1);margin-top:2px}
.cs-mini small{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--cs-soft);font-size:var(--fs-1)}
.cs-mini em{margin-top:3px;padding:1px 6px;border-radius:999px;background:#ffd34d;color:var(--cs-dark);font:800 var(--fs-1) var(--font-body);letter-spacing:.06em;font-style:normal}
.cs-mini.nem em{background:#ff5d5d;color:var(--cs-text)}.cs-mini.prospect em{background:#8ea2d6;color:var(--cs-dark)}
.cs-mini i{position:absolute;top:5px;right:7px;font:800 var(--fs-1) var(--font-body);font-style:normal}.cs-mini i.up{color:var(--cs-good)}.cs-mini i.down{color:var(--cs-bad)}
#roster.cs-cards-view #rosterPositionBoard,#roster.cs-cards-view>.table-wrap{display:none!important}
.cs-ring{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin-top:8px}
.cs-view-toggle{display:inline-flex;gap:4px}.cs-view-toggle button[aria-pressed="true"]{outline:2px solid #ffd34d}
.cs-coach{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}.cs-coach article{padding:12px;border-radius:12px;border:1px solid var(--cs-line-strong);background:var(--cs-panel);color:var(--cs-text)}
.cs-coach article b{display:block;font-size:var(--fs-3)}.cs-coach article small{color:var(--cs-soft)}.cs-coach ul{margin:6px 0 0;padding-left:18px;font-size:var(--fs-2)}`;
    document.head.appendChild(st);
  }
  const POS_ORDER=['QB','RB','WR','TE','OT','OG','C','EDGE','DT','LB','CB','S','K','P'];
  // Roster: a card grid (default) or the classic table, filtered by the same position menu.
  function paintRosterCards(){
    const host=document.querySelector('#roster');if(!host)return;try{applyCardMode()}catch(err){}
    // Classic is Dynasty Lab's own roster layout (position board plus its folding full table), left untouched.
    let grid=host.querySelector('#rosterCards'),table=host.querySelector('.table-wrap'),board=host.querySelector('#rosterPositionBoard'),toggle=host.querySelector('#rosterViewToggle');
    if(!pagesOn()){grid?.remove();toggle?.remove();host.classList.remove('cs-cards-view');return}
    const meta=cardMeta(),view=meta.rosterView==='classic'&&!cardGameIsDefault()?'classic':'cards',me=selected(),f=document.querySelector('#positionFilter')?.value||'ALL';
    if(!toggle){host.querySelector('.section-head')?.insertAdjacentHTML('beforeend','<div id="rosterViewToggle" class="cs-view-toggle" role="group" aria-label="Roster view"><button type="button" data-roster-view="cards">Cards</button><button type="button" data-roster-view="classic">Classic</button></div>');toggle=host.querySelector('#rosterViewToggle');
      toggle.querySelectorAll('[data-roster-view]').forEach(b=>b.onclick=()=>{cardMeta().rosterView=b.dataset.rosterView;try{autosaveAfter('game')}catch(err){}paintRosterCards()})}
    toggle.querySelectorAll('[data-roster-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rosterView===view)));
    if(!grid){host.querySelector('.section-head')?.insertAdjacentHTML('afterend','<div id="rosterCards" class="cs-cards"></div>');grid=host.querySelector('#rosterCards')}
    // A class (not per-element hidden) so Dynasty Lab's own roster layer can render in any order underneath.
    host.classList.toggle('cs-cards-view',view==='cards');grid.hidden=view!=='cards';injectMiniCardStyles();if(view!=='cards')return;
    const lineup=gameLineup(me).lineup;
    const starters=new Map(['off','def'].flatMap(side=>Object.entries(lineup[side]).map(([role,p])=>[String(p.id),role])));
    const players=(me.roster||[]).filter(p=>f==='ALL'||p.pos===f);
    const groups=[...new Set([...POS_ORDER,...players.map(p=>p.pos)])].filter(pos=>players.some(p=>p.pos===pos));
    const previous=grid.querySelector('[data-roster-group]')?.value||'all',query=grid.querySelector('[data-roster-search]')?.value||'';
    grid.innerHTML=`<div class="cs-roster-tools"><input type="search" data-roster-search placeholder="Find a player or archetype" aria-label="Find a player or archetype">
      <select data-roster-group aria-label="Show players"><option value="all">All players</option><option value="watch">Pinned</option><option value="out">Unavailable</option><option value="starter">Card starters</option><option value="reserve">Backups &amp; specialists</option><option value="senior">Seniors</option><option value="under">Freshmen &amp; sophomores</option></select>
      <span role="status"></span></div>`+groups.map(pos=>{
      const list=players.filter(p=>p.pos===pos).map(p=>{
        const role=starters.get(String(p.id)),bp=CS.adapter.toBattlePlayer(p,role||battleRoleOf(p,me)?.role);
        const note=role?`Starter · ${role}`:p.injuryWeeks?`Out · ${p.injuryWeeks} wk`:p.redshirtActive?'Redshirt':!gameAvailable(p)?'Unavailable':'';
        return {p,html:miniCardHTML(p,me,{year:true,role,note}),ovr:bp.ovr};
      }).sort((a,b)=>b.ovr-a.ovr);
      return `<section class="cs-roster-group" data-pos="${escH(pos)}"><h4>${escH(pos)} · ${list.length}</h4><div class="cs-mini-row">${list.map(x=>x.html).join('')}</div></section>`;
    }).join('');
    const search=grid.querySelector('[data-roster-search]'),group=grid.querySelector('[data-roster-group]');
    const byId=new Map(players.map(p=>[String(p.id),p]));
    function filterCards(){
      const term=search.value.trim().toLowerCase(),mode=group.value;
      // Looking someone up searches the whole team, whichever unit is open.
      grid.classList.toggle('is-filtered',!!term||mode!=='all'||f!=='ALL');
      let count=0;
      for(const section of grid.querySelectorAll('.cs-roster-group')){
        let visible=0;
        for(const card of section.querySelectorAll('[data-card-player]')){
          const id=card.dataset.cardPlayer,p=byId.get(id);
          const following=notebookFollowing(me,'player',p);
          card.classList.toggle('nb-marked',following);
          const matches=mode==='all'||mode==='watch'&&following||mode==='out'&&!gameAvailable(p)||mode==='starter'&&starters.has(id)||mode==='reserve'&&!starters.has(id)||mode==='senior'&&p.year==='SR'||mode==='under'&&['FR','SO'].includes(p.year);
          card.hidden=!matches||!(card.textContent+' '+p.pos+' #'+(p.jerseyNumber??'')).toLowerCase().includes(term);
          if(!card.hidden)visible++;
        }
        section.hidden=!visible;section.dataset.visible=String(visible);
        section.style.setProperty('--position-width',Math.max(1,visible)*168-10+'px');
        section.querySelector('h4').textContent=`${section.dataset.pos} · ${visible}`;
        count+=visible;
      }
      grid.querySelector('[role=status]').textContent=count?`${count} of ${players.length} players`:'No match. Clear search or change filters.';
    }
    group.value=previous;search.value=query;
    group.onchange=search.oninput=filterCards;filterCards();
    wireCards(grid);
  }
  // Roles & Depth: your card starting lineup, exactly who the battle puts on the field.
  function paintDepthCards(){
    const host=document.querySelector('#depth'),grid=host?.querySelector('#depthGrid');if(!host||!grid)return;let box=host.querySelector('#depthCards');
    if(!pagesOn()){box?.remove();return}
    const me=selected(),lu=gameLineup(me).lineup,byId=new Map((me.roster||[]).map(p=>[String(p.id),p]));
    const row=side=>Object.entries(lu[side]).map(([role,bp])=>{const p=byId.get(String(bp.id));return p?miniCardHTML(p,me,{role}):''}).join('');
    if(!box){grid.insertAdjacentHTML('beforebegin','<div id="depthCards" class="cs-cards card"></div>');box=host.querySelector('#depthCards')}
    box.innerHTML=`<h3>Card lineup</h3><h4>Offense</h4><div class="cs-mini-row">${row('off')}</div><h4>Defense</h4><div class="cs-mini-row">${row('def')}</div>`;
    wireCards(box);
  }
  // Recruiting: prospect cards for your targets (or the top of the board), ranges from your scouting only.
  function paintProspectCards(){
    const host=document.querySelector('#recruiting');if(!host)return;let box=host.querySelector('#prospectCards');
    if(!pagesOn()){box?.remove();return}
    const me=selected(),targets=(universe.recruits||[]).filter(r=>r.targeted&&!r.committed),list=(targets.length?targets:(universe.recruits||[]).filter(r=>!r.committed)).slice().sort((a,b)=>(b.stars||0)-(a.stars||0)).slice(0,12);
    if(!list.length){box?.remove();return}
    if(!box){const head=host.querySelector('.section-head');(head||host.firstElementChild)?.insertAdjacentHTML('afterend','<div id="prospectCards" class="cs-cards card"></div>');box=host.querySelector('#prospectCards')}
    const open=box.querySelector('details.cpn-fold')?.open??true;
    box.innerHTML=`<details class="cpn-fold"${open?' open':''}><summary>${targets.length?'Your targets as cards':'Top prospects as cards'}</summary><div class="cs-mini-row">${list.map(r=>prospectMiniHTML(r,me)).join('')}</div></details>`;
    wireCards(box);
  }
  // Staff: coach cards, with what each coach does in a card battle.
  function paintStaffCards(){
    const host=document.querySelector('#staff');if(!host)return;let box=host.querySelector('#staffCards');
    if(!pagesOn()){box?.remove();return}
    const me=selected(),cmd=CS.adapter.staffCommand(me),pb=universe.callSheet?.playbook,teach=pb?trainingFor(me,pb):{};
    const roleName={HC:'Head coach',OC:'Offensive coordinator',DC:'Defensive coordinator',SC:'Strength coach',RC:'Recruiting coordinator'};
    const cards=['HC','OC','DC','SC','RC'].map(k=>[k,me.staff?.[k]]).filter(([,c])=>c).map(([k,c])=>{
      const lines=[],tree=CS.data.SCHEME_CARDS?.[c.preferredScheme];
      if(k==='OC')lines.push(cmd.off?'+1 offensive Command':'Command unlocks at 80');
      if(k==='DC')lines.push(cmd.def?'+1 defensive Command':'Command unlocks at 80');
      if((k==='OC'||k==='DC')&&tree){
        const holds=universe.callSheet.schemeGrants?.[tree];
        lines.push(holds&&String(holds.coachId)===String(c.id)?`${c.name} supplies one copy of ${cardName(tree)}. That copy leaves when he does.`:`Scheme card: ${cardName(tree)} (${c.preferredScheme})`);
      }
      if((k==='OC'||k==='DC')&&pb&&integrationOn(STAFF_LINK)){
        const side=k==='OC'?'off':'def',active=[...new Set([...pb[side].base,...pb[side].wrinkles])].map(id=>{
          const card=CS.packs.cardDef(id),root=card?.evolvedFrom||card?.upgradeOf||id;
          return{id,root,rate:Math.round((teach[root]||0)*100),reps:pb.mastery?.[root]||0};
        }).filter(x=>x.rate>0&&!pb.evolved?.[x.root]).sort((a,b)=>b.reps-a.reps||b.rate-a.rate);
        if(active.length)lines.push(`${cardName(active[0].id)} earns +${active[0].rate}% mastery on game reps.`);
      }
      if(k==='HC')lines.push(`Program schemes: ${me.offScheme} / ${me.defScheme}`);
      if(k==='RC')lines.push('Signing Day Pack is built from the class he lands');
      if(k==='SC')lines.push('Development stamps show what his camp work changed');
      const terms=c.contractYears?`${c.contractYears} yr${c.contractYears===1?'':'s'} left`:'';
      const key={HC:'adaptability',OC:'playCall',DC:'playCall',SC:'development',RC:'recruiting'}[k];
      const metric={HC:'Adaptability',OC:'Play calling',DC:'Play calling',SC:'Development',RC:'Recruiting'}[k];
      const effect=k==='OC'||k==='DC'?lines.shift():(c.preferredScheme||terms);
      return`<article><small>${escH(roleName[k]||k)}</small>
        <button type="button" data-nb-coach="${escH(c.id)}">${escH(c.name||'Vacant')}</button>
        <div class="nb-grade">${metric}<strong>${Number.isFinite(c[key])?escH(grade(c[key])):'—'}</strong></div>
        <span>${escH(effect)}</span><details><summary>Impact</summary><ul>${lines.map(x=>`<li>${escH(x)}</li>`).join('')}</ul></details></article>`});
    if(!box){const head=host.querySelector('.section-head');(head||host.firstElementChild)?.insertAdjacentHTML('afterend','<div id="staffCards" class="cs-cards card"></div>');box=host.querySelector('#staffCards')}
    box.innerHTML=`<div class="cs-coach">${cards.join('')}</div>`;injectMiniCardStyles();
    box.querySelectorAll('[data-nb-coach]').forEach(b=>b.onclick=()=>showCoachProfile(b.dataset.nbCoach));
  }
  // Development: players whose card OVR moved since the season ended.
  function paintGrowthCards(){
    const host=document.querySelector('#development');if(!host)return;let box=host.querySelector('#growthCards');
    if(!pagesOn()){box?.remove();return}
    const me=selected(),moved=(me.roster||[]).map(p=>{const r=battleRoleOf(p,me);if(!r)return null;const ovr=CS.adapter.toBattlePlayer(p,r.role).ovr,s=developmentStamp(p,me,ovr);return s?{p,d:s.now-s.was}:null}).filter(Boolean).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,12);
    if(!moved.length){box?.remove();return}
    if(!box){const head=host.querySelector('.section-head');(head||host.firstElementChild)?.insertAdjacentHTML('afterend','<div id="growthCards" class="cs-cards card"></div>');box=host.querySelector('#growthCards')}
    box.innerHTML=`<h3>Card growth since the season ended</h3><div class="cs-mini-row">${moved.map(x=>miniCardHTML(x.p,me)).join('')}</div>`;wireCards(box);
  }
  // This week's regular-season game is already recorded and no battle is open: the hub still lists it as "next up"
  // until the week advances, so the matchup card must not offer to coach it again.
  function weekGamePlayed(){
    const me=selected();if(!me||universe?.phase!=='regular'||universe.callSheet?.activeBattle)return false;
    return !!(universe.schedule?.[universe.week]||[]).find(x=>x.played&&(x.home===me.name||x.away===me.name));
  }
  function markPlayedMatchup(feature){
    const played=weekGamePlayed(),kicker=feature.querySelector('.broadcast-kicker');
    feature.classList.toggle('cs-week-played',played);
    if(kicker){if(played&&!kicker.dataset.csPlayed){kicker.dataset.csPlayed=kicker.textContent;kicker.textContent=kicker.textContent.replace(/NEXT MATCHUP/i,'FINAL RECORDED')}
      else if(!played&&kicker.dataset.csPlayed){delete kicker.dataset.csPlayed}}
    let note=feature.querySelector('#csPlayedNote');
    if(played&&!note){feature.querySelector('.broadcast-actions')?.insertAdjacentHTML('afterbegin','<p id="csPlayedNote" class="cs-played-note">Game complete. Advance the week to meet your next opponent.</p>');note=feature.querySelector('#csPlayedNote')}
    else if(!played)note?.remove();
    if(!document.getElementById('csPlayedStyles')){const st=document.createElement('style');st.id='csPlayedStyles';st.textContent='#broadcastFeature.cs-week-played [data-coach-cards],#broadcastFeature.cs-week-played [data-coach-live]{display:none!important}.cs-played-note{margin:0;color:var(--cs-text);font-size:var(--fs-2)}';document.head.appendChild(st)}
  }
  // Rivalry weeks remember the last card meeting: who on their side won the most duels against you, and whether that
  // player is still on their roster. Only for protected rivals, and only from a recorded card battle.
  function rivalryHistory(me,opp){
    if(!me||!opp||!(me.protectedRivalIds||[]).includes(opp.id))return null;
    const last=[...(universe.callSheet?.oppFilm?.[String(opp.id)]||[])].reverse().find(x=>x.rivalryPlay||x.star);if(!last)return null;
    const play=cleanRivalryPlay(last.rivalryPlay);
    if(play){
      const roster=opp.roster||[],still=roster.some(p=>String(p.id)===play.id),line=gameLineup(opp).lineup.off;
      const roles=CS.resolver.bracketOptions(line),returning=roles.find(o=>String(line[o.role].id)===play.id);
      const starter=line[play.role],realStarter=starter&&roster.some(p=>String(p.id)===String(starter.id));
      const target=returning?line[returning.role]:realStarter&&roles.some(o=>o.role===play.role)?starter:null;
      const archived=!still&&(universe.playerArchive||[]).find(p=>String(p.id)===play.id);
      const departure=/graduat/i.test(archived?.exitReason||'')?'graduated':'has left their roster';
      const change=returning?`${play.name} is back at ${returning.role}.`:
        `${play.name} ${still?'is still on their roster':departure}.${realStarter&&String(starter.id)!==play.id?' '+starter.name+' now starts at '+play.role+'.':''}`;
      const n=play.snaps.length,action=play.kind==='fourth'||play.kind==='third'?`caught ${n===2?'two':'a'} ${play.kind}-down conversion${n===2?'s':''}`:
        play.kind==='touchdown'?`caught ${n===2?'two touchdown passes':'a touchdown pass'}`:`caught ${n===2?'two passes':'a pass'} for 20+ yards`;
      return{...play,year:last.year,week:last.week,still,target:target?{id:String(target.id),name:target.name}:null,
        text:`${last.year}, Week ${last.week} · ${play.name} ${action} against you. ${change}`};
    }
    if(!last.star)return null;
    const s=last.star,still=(opp.roster||[]).some(p=>String(p.id)===String(s.id));
    return{...s,year:last.year,week:last.week,still,text:`Last card meeting (${last.year}${last.week?`, Week ${last.week}`:''}): ${s.name} won ${s.w} of ${s.w+s.l} duels against you${still?' and is still on their roster':' and has since left'}.`};
  }
  function rivalryMatch(g,opp){return JSON.stringify([universe.year,g.week,String(opp.id),g.stage||'regular'])}
  function archivedMatchSide(g,me,opp){
    if(g?.final!==true||me?.id==null||opp?.id==null)return null;
    const home=String(g.home?.id),away=String(g.away?.id),ours=String(me.id),theirs=String(opp.id);
    return home===ours&&away===theirs?'home':home===theirs&&away===ours?'away':null;
  }
  function rivalryWinFor(g,me,opp){
    if(!g||g.played||!opp||!(me?.protectedRivalIds||[]).includes(opp.id))return null;
    const before=(year,week)=>year<universe.year||year===universe.year&&week<g.week;
    const last=universe.callSheet?.oppFilm?.[String(opp.id)]?.findLast(x=>before(x.year,x.week));
    const memory=cleanRivalryWin(last?.rivalryWin);if(!memory||memory.teamId!==String(me.id))return null;
    const later=(year,week)=>before(year,week)&&(year>last.year||year===last.year&&week>last.week);
    // A more recent Classic Game Day also supersedes the card result. Use its event reference if the box score is deferred.
    if(universe.gameArchive?.some(x=>later(x.season,x.week)&&archivedMatchSide(x,me,opp)))return null;
    if(universe.events?.some(x=>(x.type==='GAME_COMPLETED'||x.type==='CHAMPIONSHIP_WON')&&later(x.season,x.week)&&
      x.schoolIds?.some(id=>String(id)===String(me.id))&&x.schoolIds?.some(id=>String(id)===String(opp.id))))return null;
    const play=CS.data.PLAYS[memory.play].name,combo=CS.data.COMBOS.find(c=>c.id===memory.combo);
    const label=`${play}${combo?' with '+combo.name:''}`;
    return {...memory,text:`Last rivalry win (${last.year}, Week ${last.week}): ${label} gained ${memory.yards} yards on ${memory.count} successful ${memory.count===1?'call':'calls'}. Their defense prepared for it.`};
  }
  function applyRivalryPrep(cfg,opp){
    const me=selected(),plan=universe.callSheet?.rivalryPrep;
    if(plan?.match===rivalryMatch(cfg,opp)){
      const rivalry=cfg.rivalry&&rivalryHistory(me,opp)?.target?.id===plan.id;
      if(rivalry||recruitingMatchupRows(me,opp).some(row=>row.id===plan.id&&row.bracket))
        cfg.program[cfg.userSide].rivalryBracketId=plan.id;
    }
    const memory=cfg.rivalry&&rivalryWinFor(cfg,me,opp);
    if(memory)cfg.rivalryPlan={side:cfg.userSide,play:memory.play};
  }
  function setMatchBracket(g,opp,id,enabled){
    const meta=universe.callSheet,match=rivalryMatch(g,opp);
    if(g.played||meta.activeBattle?.seed===battleSeed(g))return false;
    if(enabled)meta.rivalryPrep={match,id};
    else if(meta.rivalryPrep?.match===match&&meta.rivalryPrep.id===id)delete meta.rivalryPrep;
    else return false;
    autosaveAfter('game');return true;
  }
  function setRivalryPrep(enabled){
    const g=currentCardGame(),me=selected();if(!g||!me||g.played)return false;
    const opp=T(g.home===me.name?g.away:g.home),target=rivalryHistory(me,opp)?.target;
    return !!target&&setMatchBracket(g,opp,target.id,enabled);
  }
  function equippedBracket(){
    const pb=universe.callSheet?.playbook;
    return !!pb?.def?.tactics?.includes('bracket');
  }
  function setRecruitingBracket(id,enabled){
    const g=currentCardGame(),me=selected();if(!g||!me||g.played||enabled&&!equippedBracket())return false;
    const opp=T(g.home===me.name?g.away:g.home),row=recruitingMatchupRows(me,opp).find(x=>x.id===id&&x.bracket);
    return !!row&&setMatchBracket(g,opp,row.id,enabled);
  }
  function rivalryHistoryHTML(h,g,opp){
    if(!h)return '';
    if(!h.snaps)return `<p class="cpn-foot" id="rivalryHistory">${escH(h.text)}</p>`;
    const ord=['','1st','2nd','3rd','4th'],meta=universe.callSheet,plan=meta.rivalryPrep;
    const prepared=!!h.target&&plan?.id===h.target.id&&plan.match===rivalryMatch(g,opp);
    const rows=h.snaps.map(e=>`<li>${e.period>4?'OT'+(e.period-4):'Q'+e.period+' '+Math.floor(e.clock/60)+':'+String(e.clock%60).padStart(2,'0')} · ${ord[e.down]} &amp; ${e.distance} · ${escH(e.play)} · ${e.yards} yards</li>`).join('');
    const prep=h.target&&!g.played&&meta.activeBattle?.seed!==battleSeed(g)?`<button type="button" data-rivalry-prep aria-pressed="${prepared}">${prepared?'Clear prepared bracket':'Prepare bracket on '+escH(h.target.name)}</button><small> Sets the assignment when you play Bracket this game.</small>`:'';
    return `<details class="cpn-foot" id="rivalryHistory"><summary>${escH(h.text)}</summary><ol>${rows}</ol>${prep}</details>`;
  }
  function upcomingPracticeFilm(){
    const g=currentCardGame(),me=selected();
    if(!g||g.played||!me)return null;
    const opp=T(g.home===me.name?g.away:g.home);if(!opp)return null;
    const meetings=(universe.callSheet?.oppFilm?.[String(opp.id)]||[]).filter(m=>m.off?.thirdDown);
    const counts={};
    for(const m of meetings)for(const [id,n] of Object.entries(m.off.thirdDown))counts[id]=(counts[id]||0)+n;
    return {name:opp.short||opp.name,meetings:meetings.length,counts};
  }
  // Staff's pass estimate and the opponent's defensive call sheet.
  function opponentIdentityFor(me,opp){
    if(!me||!opp||!universe?.callSheet)return null;let pe=null;
    try{const r=v0102WeeklyOpponentReport(me,opp),est=r?.passEstimate??r?.metrics?.passEstimate;if(Number.isFinite(Number(est)))pe=Number(est)}catch(err){}
    // Read only: an opponent without a saved playbook uses the default one the AI would start from; nothing is written.
    return CS.packs.opponentIdentity(universe.callSheet.ai?.[opp.id]||CS.packs.newPlaybook(),{film:universe.callSheet.oppFilm?.[String(opp.id)]||null,passEstimate:pe,mine:universe.callSheet.playbook,name:opp.short||opp.name});
  }
  const MATCHUP_MEASURES={
    QB:['passYds','passing yard','passing yards'],RB:['rushYds','rushing yard','rushing yards'],
    WR:['recYds','receiving yard','receiving yards'],TE:['recYds','receiving yard','receiving yards'],
    EDGE:['sacks','sack','sacks'],DT:['tfl','tackle for loss','tackles for loss'],
    LB:['tackles','tackle','tackles'],CB:['passBreakups','pass breakup','pass breakups'],S:['intDef','interception','interceptions']
  };
  const MATCHUP_PREP={
    QB:'Pressure Package',RB:'Run Fits',WR:'Coverage',TE:'Coverage',OT:'Pressure Package',OG:'Pressure Package',C:'Pressure Package',
    EDGE:'Pass Protection',DT:'Pass Protection',LB:'Run Blocking',CB:'Explosive Passing',S:'Explosive Passing'
  };
  function recruitingMatchupRows(me,opp,lineup){
    if(!me||!opp||!peopleOn())return [];
    const lu=lineup||gameLineup(opp).lineup,bracket=new Set(CS.resolver.bracketOptions(lu.off).map(x=>x.role));
    const starters=new Map(Object.entries({...lu.off,...lu.def}).map(([role,p])=>[String(p.id),role]));
    return (opp.roster||[]).flatMap(p=>{
      const id=String(p.id),role=starters.get(id),history=role&&pursuitAgainst(p,opp,me);
      if(!history)return [];
      const games=p.stats?.games||0,[key,singular,plural]=MATCHUP_MEASURES[p.pos]||[],value=p.stats?.[key]||0;
      return [{id,name:p.name,role,label:roleLabel(role,p),season:history.season,action:PURSUIT_LABEL[history.receipt.action],
        games,performance:games?`${games} ${games===1?'game':'games'}${value>0?` · ${value} ${value===1?singular:plural}`:''}`:'No recorded appearances',
        bracket:bracket.has(role),prep:MATCHUP_PREP[p.pos]||null}];
    }).sort((a,b)=>Number(b.bracket)-Number(a.bracket)||b.games-a.games||a.name.localeCompare(b.name));
  }
  function recruitingMatchupHTML(rows,g,opp){
    if(g.played||!rows.length)return '';
    const meta=universe.callSheet,plan=meta.rivalryPrep,locked=meta.activeBattle?.seed===battleSeed(g),equipped=equippedBracket();
    const weeklyPrep=!g.postseason&&integrationOn(PROGRAM_EDGES);
    return `<section id="recruitingMatchup"><h5>Recruiting battles</h5>${rows.slice(0,2).map(row=>{
      const prepared=plan?.id===row.id&&plan.match===rivalryMatch(g,opp);
      let action='';
      if(!locked&&row.bracket){
        const label=prepared?'Clear bracket':'Prepare bracket';
        action=equipped||prepared
          ? `<button type="button" class="cpn-link" data-recruiting-bracket="${escH(row.id)}" aria-label="${label} on ${escH(row.name)}" aria-pressed="${prepared}">${label}</button> <small>Sets the assignment when you play Bracket.</small>`
          : '<button type="button" class="cpn-link" data-card-dynasty-tab="deckroom">Equip Bracket in Playbook</button>';
      }else if(!locked&&row.prep&&weeklyPrep){
        action=`<button type="button" class="cpn-link" data-card-dynasty-tab="gamelab">Review ${escH(row.prep)} prep</button>`;
      }
      return `<p class="cpn-foot"><button type="button" class="cpn-link" data-card-player="${escH(row.id)}">${escH(row.name)}</button> · ${escH(row.label)}<br>
        Your program ${escH(row.action)} in ${row.season}. He signed with ${escH(opp.name)}.<br>
        This season · ${escH(row.performance)}${action?`<br>${action}`:''}</p>`;
    }).join('')}</section>`;
  }
  function pregameSwapSuggestion(me,opp,g){
    if(!me||!opp||!g||g.played||g.postseason)return null;
    const meta=cardMeta(),seed=battleSeed(g);
    if(meta.pregameSwap&&meta.pregameSwap.seed===seed)return{active:true,...meta.pregameSwap};
    if(deckEditsLocked())return null;
    const pb=userPlaybook(),ident=opponentIdentityFor(me,opp);
    const preferSide=ident?.side==='off'||ident?.side==='def'?ident.side:'off';
    const sides=preferSide==='off'?['off','def']:['def','off'];
    for(const side of sides){
      for(const slot of ['wrinkles','tactics']){
        const deck=pb[side]?.[slot]||[],res=pb.reserve?.[side]?.[slot]||[];
        if(!deck.length||!res.length)continue;
        const addId=res.find(id=>!deck.includes(id))||res[0];
        const removeId=deck.find(id=>id!==addId);
        if(!addId||!removeId)continue;
        return{active:false,seed,side,slot,addId,removeId,addName:cardName(addId),removeName:cardName(removeId),reason:ident?.offLean&&ident.offLean!=='balanced'?`${opp.name} lean ${ident.offLean}`:`a look ${opp.name} has not seen`};
      }
    }
    return null;
  }
  function applyPregameSwap(){
    const g=currentCardGame(),me=selected(),opp=g&&me?T(g.home===me.name?g.away:g.home):null;
    if(!g||!opp||deckEditsLocked())return{ok:false,reason:'locked'};
    const meta=cardMeta();
    if(meta.pregameSwap)return{ok:false,reason:'already-swapped'};
    const s=pregameSwapSuggestion(me,opp,g);
    if(!s||s.active)return{ok:false,reason:'none'};
    const pb=userPlaybook(),deck=pb[s.side]?.[s.slot],res=pb.reserve?.[s.side]?.[s.slot];
    const di=deck?deck.indexOf(s.removeId):-1,ri=res?res.indexOf(s.addId):-1;
    if(di<0||ri<0)return{ok:false,reason:'missing'};
    deck.splice(di,1,s.addId);res.splice(ri,1,s.removeId);
    meta.pregameSwap={seed:s.seed,side:s.side,slot:s.slot,addId:s.addId,removeId:s.removeId,addName:s.addName,removeName:s.removeName,reason:s.reason};
    autosaveAfter('game')
    return{ok:true,swap:meta.pregameSwap};
  }
  function revertPregameSwap(){
    const meta=cardMeta(),sw=meta.pregameSwap;
    if(!sw)return{ok:false,reason:'none'};
    if(deckEditsLocked())return{ok:false,reason:'locked'};
    const pb=userPlaybook(),deck=pb[sw.side]?.[sw.slot],res=pb.reserve?.[sw.side]?.[sw.slot];
    if(!deck||!res){meta.pregameSwap=null;return{ok:false,reason:'missing'}}
    const di=deck.indexOf(sw.addId),ri=res.indexOf(sw.removeId);
    if(di<0||ri<0){meta.pregameSwap=null;return{ok:false,reason:'missing'}}
    deck.splice(di,1,sw.removeId);res.splice(ri,1,sw.addId);
    meta.pregameSwap=null;
    autosaveAfter('game')
    return{ok:true};
  }
  // The matchup: their four best starters as cards (nemeses marked).
  function paintMatchupCards(){
    const feature=document.querySelector('#broadcastFeature');if(!feature)return;let box=feature.querySelector('#matchupCards');
    // The matchup card is redrawn by its own presentation layer; repaint the strip whenever that wipes it.
    if(!feature.__cardsObs&&typeof MutationObserver==='function'){let queued=false;feature.__cardsObs=new MutationObserver(()=>{if(queued||feature.querySelector('#matchupCards')||!pagesOn())return;queued=true;(window.requestAnimationFrame||setTimeout)(()=>{queued=false;try{paintMatchupCards()}catch(err){}})});feature.__cardsObs.observe(feature,{childList:true})}
    const g=pagesOn()?currentCardGame():null,me=selected();
    try{markPlayedMatchup(feature)}catch(err){console.error(err)}
    if(!g){box?.remove();return}
    const opp=T(g.home===me.name?g.away:g.home);if(!opp){box?.remove();return}
    const lu=gameLineup(opp).lineup,byId=new Map((opp.roster||[]).map(p=>[String(p.id),p]));
    const top=[...Object.entries(lu.off),...Object.entries(lu.def)].map(([role,bp])=>({role,bp,p:byId.get(String(bp.id))})).filter(x=>x.p).sort((a,b)=>b.bp.ovr-a.bp.ovr).slice(0,4);
    if(!box){feature.insertAdjacentHTML('beforeend','<div id="matchupCards" class="cs-cards"></div>');box=feature.querySelector('#matchupCards')}
    const history=rivalryHistory(me,opp),rematch=rivalryWinFor(g,me,opp),ident=opponentIdentityFor(me,opp),film=filmNote(me,opp,g),stakes=CS.packs.packStakes({rivalry:(me.protectedRivalIds||[]).includes(opp.id),stage:g.stage||null});
    const recruiting=recruitingMatchupHTML(recruitingMatchupRows(me,opp,lu),g,opp),swap=pregameSwapSuggestion(me,opp,g),locked=deckEditsLocked();
    const swapHTML=swap?`<p class="cpn-foot" id="pregameSwap">${swap.active?`<b>Pregame swap active:</b> ${escH(swap.addName)} in for ${escH(swap.removeName)}. <button type="button" class="cpn-link" data-revert-pregame-swap${locked?' disabled':''}>Undo swap</button>`:`<b>Suggested swap:</b> ${escH(swap.addName)} for ${escH(swap.removeName)} (${escH(swap.reason)}). <button type="button" class="cpn-link" data-apply-pregame-swap>Swap for this game</button>`}</p>`:'';
    box.innerHTML=`<h4>${escH(opp.name)} · players to beat</h4>${stakes.elevated?`<p class="cpn-foot" id="packStakes"><b>${escH(stakes.text)}</b></p>`:''}${rivalryHistoryHTML(history,g,opp)}${recruiting}${rematch?`<p class="cpn-foot" id="rivalryWinFilm">${escH(rematch.text)}</p>`:''}${ident?`<p class="cpn-foot" id="opponentIdentity">${escH(ident.text)}</p>`:''}${swapHTML}${film?`<p class="cpn-foot" id="filmNote">${escH(film.text)}</p><details class="cs-tip"><summary aria-label="About film confidence">?</summary><p>Film confidence comes from your coordinators and head coach. It covers their grades and play forecasts.</p></details>`:''}<div class="cs-mini-row">${top.map(x=>miniCardHTML(x.p,opp,{role:x.role})).join('')}</div>`;wireCards(box);
    const applyBtn=box.querySelector('[data-apply-pregame-swap]');
    if(applyBtn)applyBtn.onclick=()=>{if(!applyPregameSwap().ok)return;paintMatchupCards();paintCardRoom();box.querySelector('[data-revert-pregame-swap]')?.focus()};
    const revertBtn=box.querySelector('[data-revert-pregame-swap]');
    if(revertBtn)revertBtn.onclick=()=>{if(!revertPregameSwap().ok)return;paintMatchupCards();paintCardRoom()};
    const prepButton=box.querySelector('[data-rivalry-prep]');
    if(prepButton)prepButton.onclick=()=>{
      if(!setRivalryPrep(prepButton.getAttribute('aria-pressed')!=='true'))return;
      paintMatchupCards();const details=box.querySelector('#rivalryHistory');if(details)details.open=true;
      box.querySelector('[data-rivalry-prep]')?.focus();
    };
    for(const button of box.querySelectorAll('[data-recruiting-bracket]'))button.onclick=()=>{
      const id=button.dataset.recruitingBracket;
      if(!setRecruitingBracket(id,button.getAttribute('aria-pressed')!=='true'))return;
      paintMatchupCards();
      [...box.querySelectorAll('[data-recruiting-bracket]')].find(b=>b.dataset.recruitingBracket===id)?.focus();
    };
  }
  // The newsletter: this season's card moments (packs, breakouts, legacies, nemeses, rewards).
  function paintNewsCards(){
    const host=document.querySelector('#newsletterBody');if(!host)return;let box=document.querySelector('#cardNews');
    const list=pagesOn()?(universe.callSheet?.moments||[]).filter(m=>m.year===universe.year).slice(-10).reverse():[];
    if(!list.length){box?.remove();return}
    if(!box){host.insertAdjacentHTML('beforebegin','<div id="cardNews" class="card cs-cards"></div>');box=document.querySelector('#cardNews')}
    const weeks=[...new Set(list.map(m=>m.week||0))].sort((a,b)=>b-a);
    box.innerHTML=weeks.map(w=>`<h3>${w?`Week ${w}`:'Preseason'}</h3><ul class="cpn-notes">${list.filter(m=>(m.week||0)===w).map(m=>`<li>${escH(m.text)}</li>`).join('')}</ul>`).join('');
  }
  if(typeof extendRender==='function'){
    extendRender('roster',()=>{try{paintRosterCards()}catch(err){console.error(err)}});
    extendRender('recruiting',()=>{try{paintProspectCards()}catch(err){console.error(err)}});
    extendRender('staff',()=>{try{paintStaffCards()}catch(err){console.error(err)}});
    extendRender('development',()=>{try{paintGrowthCards()}catch(err){console.error(err)}});
  }
  if(typeof renderDepth==='function'){const renderDepthBase=renderDepth;renderDepth=function renderDepthWithCards(...a){const out=renderDepthBase.apply(this,a);try{paintDepthCards()}catch(err){console.error(err)}return out}}
  if(typeof renderNewsletter==='function'){const renderNewsletterBase=renderNewsletter;renderNewsletter=function renderNewsletterWithCards(...a){const out=renderNewsletterBase.apply(this,a);try{paintNewsCards()}catch(err){console.error(err)}return out}}
  // The tab table captured its renderers when it was built, and other layers (table folding) wrap its entries: wrap
  // them again rather than replacing them, so every layer still runs on a tab switch.
  if(typeof TAB_RENDERERS==='object'&&TAB_RENDERERS)for(const [view,paint] of [['depth',paintDepthCards],['newsletter',paintNewsCards]]){
    const base=TAB_RENDERERS[view];if(typeof base!=='function')continue;
    TAB_RENDERERS[view]=function(){const out=base.apply(this,arguments);try{paint()}catch(err){console.error(err)}return out};
  }

  // ============================================================== 11. card mode hides the classic versions
  // With card battles as the game day (the default), the non-card versions are not shown at all: Classic Game Day,
  // Watch, the live classic coach, the matchup's Open Game Day duplicate, and the roster's Classic view. Turning
  // "Card battles are your game day" off in Card Settings brings every one of them back.
  function applyCardMode(){
    if(typeof document==='undefined'||typeof document.body?.classList?.toggle!=='function'||typeof document.createElement!=='function'||!document.head)return; // headless runs
    const on=cardGameIsDefault();document.body.classList.toggle('cs-card-mode',on);
    if(!document.getElementById('cardModeStyles')){const st=document.createElement('style');st.id='cardModeStyles';
      st.textContent=`body.cs-card-mode [data-coach-live],body.cs-card-mode #coachLiveGame,body.cs-card-mode #watchDetailedGame,body.cs-card-mode #broadcastFeature [data-sports-tab="gamelab"],body.cs-card-mode #rosterViewToggle{display:none!important}`;
      document.head.appendChild(st)}
    // Game Day page: lead with the card battle.
    const head=document.querySelector('#gamelab > .section-head');if(!head)return;
    const sub=head.querySelector('.muted'),row=head.querySelector('.button-row');
    if(sub){sub.dataset.classic??=sub.textContent;sub.textContent=on?'':sub.dataset.classic}
    let btn=row?.querySelector('[data-coach-cards]');
    if(!on){btn?.remove();return}
    if(!row)return;
    if(!btn){
      row.insertAdjacentHTML('afterbegin','<button type="button" class="bi-primary" data-coach-cards id="gamelabCoachCards"></button>');
      btn=row.querySelector('[data-coach-cards]');
    }
    btn.textContent=coachableGame()?.active?'Resume Battle':'Coach with Cards';
  }

  // ============================================================== 12. the dynasty's big moments, in cards
  // Bowl traditions theme the bowl pack, signature cards grow with honors (the Heisman chase), the rivalry trophy plays
  // in its game, coaching-tree cards leave with their coach, program milestones fill an album, walk-ons get a frame,
  // and the spring game gives everyone reps.
  const MOMENTS=registerCardIntegration({id:'dynasty-moments',label:'Bowl traditions, honors, trophies and the spring game',
    about:'Classic and modern bowls theme their packs, signature cards grow with honors, a held rivalry trophy plays in that game, coaching-tree cards leave with their coach, program milestones fill an album, and the spring game gives your players reps.',
    hooks:{
      launch(ctx){if(!momentsOn())return;
        const fav=bowlTheme(ctx.cfg.label,ctx.cfg.stage);if(fav){ctx.cfg.packFavor=fav.cards;ctx.cfg.packFavorWhy=fav.why}
        const t=trophyEdge(ctx.me,ctx.opp);if(t){const prog=ctx.cfg.program??={home:{enabled:false},away:{enabled:false}},side=ctx.userSide;prog[side]??={enabled:false};prog[side].extra??={off:[],def:[]};
          prog[side].extra.off=(prog[side].extra.off||[]).concat([t]);prog[side].extra.def=(prog[side].extra.def||[]).concat([t])}},
      weekTick(ctx){honorTiers();coachDepartures();programMilestones();walkOnBreakouts(ctx)},
      offseason(){honorTiers();coachDepartures();programMilestones();springGame()}
    }});
  const momentsOn=()=>!!universe?.callSheet&&integrationOn(MOMENTS);
  // Bowl traditions: older bowls hand out era cards, newer ones spread-era cards (alternating through the bowl list).
  const CLASSIC_CARDS=['spinner','buck_lateral','triple_option','split_veer','wishbone_dive','power_lead','draw'],MODERN_CARDS=['shallow_cross','curl_flat','four_verts','rpo_bubble','hb_wheel','quick_slant_plus'];
  function bowlTheme(label,stage){
    if(stage!=='bowl'||!label)return null;let h=0;for(const ch of String(label))h=(h*31+ch.charCodeAt(0))>>>0;
    return h%2?{cards:CLASSIC_CARDS,why:`${label} tradition: an old-school card`}:{cards:MODERN_CARDS,why:`${label}: a modern-game card`};
  }
  // The Heisman chase: a signature card's tier follows its player's honors (Players of the Week and season awards).
  function honorsFor(p,me){
    let n=0;for(const row of universe.weeklyHonors?.year===universe.year?universe.weeklyHonors.rows||[]:[])for(const w of [row.off,row.def])if(w&&String(w.playerId)===String(p.id)&&String(w.teamId)===String(me.id))n++;
    const past=cardMeta().honors?.[p.id]||0,awards=(p.awards||[]).length,national=(p.awards||[]).some(a=>/Player of the Year|Heisman/i.test(a.name||''));
    return{count:Math.max(n,past)+awards,national};
  }
  function honorTiers(){
    const me=selected();if(!momentsOn()||!me)return;const meta=cardMeta(),pb=userPlaybook();meta.honors??={};
    for(const sg of [...(pb.signatures||[]),...(pb.reserveSignatures||[])]){
      const p=(me.roster||[]).find(x=>String(x.id)===String(sg.playerId));if(!p)continue;
      const h=honorsFor(p,me);meta.honors[p.id]=Math.max(meta.honors[p.id]||0,h.count-(p.awards||[]).length);
      const tier=h.national||h.count>=5?3:h.count>=3?2:h.count>=1?1:0;
      if(tier>(sg.tier|0)){
        const honors=(p.awards||[]).map(a=>a.name).filter(Boolean);
        CS.signatures.remember(sg,`${universe.year} · ${honors.length?honors.slice(-3).join(', '):h.count+' recorded weekly honor'+(h.count===1?'':'s')}.`);
        sg.tier=tier;CS.signatures.register(sg);rewardMoment(`${p.name}'s card grows: ${tier>=3?'award winner':`${'★'.repeat(tier)} honored`}${tier>=3?' (+1 on its key duel)':''}.`)}
    }
  }
  // A held rivalry trophy: half a point on 3rd and 4th down in that game only, both ways.
  function trophyEdge(me,opp){
    const r=me?.rivalry;if(!r||!opp||String(r.rivalId)!==String(opp.id)||String(r.series?.holderId)!==String(me.id))return null;
    return{when:'money',duel:'K',v:.5,src:`${r.trophy||'The trophy'}: it lives in our building`};
  }
  // Coaching-tree cards leave with their coordinator and join his new program's playbook.
  function coachDepartures(){
    const me=selected();if(!momentsOn()||!me)return;const meta=cardMeta(),pb=userPlaybook(),grants=meta.schemeGrants??={};
    const sources=[[me,pb,grants]];
    for(const [teamId,other] of Object.entries(meta.ai||{})){
      if(!other.staffLoans||!Object.keys(other.staffLoans).length)continue;
      const team=universe.teams.find(t=>String(t.id)===teamId);if(team)sources.push([team,other,other.staffLoans]);
    }
    const moves=[];
    for(const [from,book,loans] of sources)for(const [id,g] of Object.entries(loans)){
      const employs=team=>Object.values(team.staff||{}).some(c=>c?.id!=null&&String(c.id)===String(g.coachId));
      if(employs(from))continue;
      delete loans[id];book.programCards=(book.programCards||[]).filter(x=>x!==id);
      if(!CS.packs.cardDef(id)||!removeSuppliedCopy(book,id))continue;
      moves.push({from,id,g,to:universe.teams.find(employs)});
    }
    // All departures are removed first so that simultaneous staff swaps conserve both loans.
    for(const {from,id,g,to} of moves){
      const card=CS.packs.cardDef(id);
      if(to){
        const target=to===me?pb:aiPlaybookFor(to),ledger=to===me?grants:(target.staffLoans??={});
        const pile=CS.data.TACTICS[id]?'tactics':'wrinkles',side=card.side;
        if(to!==me&&target[side][pile].length<target.capacity[pile])target[side][pile].push(id);
        else CS.packs.ensureCollection(target)[side][pile].push(id);
        ledger[id]=g;
      }
      if(from===me||to===me)rewardMoment(`${g.name} left ${from.name}${to?` for ${to.name}`:''} and took ${card.name} with him.`);
    }
  }
  // Program history: milestones your dynasty actually reached.
  const MILESTONES=[['bowl_win','First bowl win'],['conf_title','Conference title'],['unbeaten','Undefeated regular season'],['national_title','National title']];
  function programMilestones(){
    const me=selected();if(!momentsOn()||!me)return;const meta=cardMeta(),got=meta.milestones??=[];
    const add=(id,label)=>{if(got.includes(id))return;got.push(id);rewardMoment(`Program history: ${label}. Added to the Program History album.`)};
    if(me.bowlResult?.won&&me.bowlResult.year===universe.year)add('bowl_win','First bowl win');
    if(me.champ)add('conf_title','Conference title');
    if(universe.phase!=='regular'&&(me.w||0)>=12&&(me.l||0)===0)add('unbeaten','Undefeated regular season');
    if(universe.champion&&universe.champion===me.name)add('national_title','National title');
  }
  // Walk-ons who become starters get the Walk-On frame on their card.
  const isWalkOn=p=>{const stars=Number(recruitmentOf(p)?.stars);return /walk-on/i.test(String(p?.origin||''))||stars>0&&stars<=2};
  // A walk-on who earns a starting job can break out: a 10% chance each week until he gets his card (once ever).
  function walkOnBreakouts(ctx){
    const me=selected();if(!momentsOn()||!me||universe.phase!=='regular')return;const meta=cardMeta(),pb=userPlaybook();meta.rewardKeys??=[];
    for(const p of me.roster||[]){
      if(!isWalkOn(p)||battleRoleOf(p,me)?.depth!==0||hasCard(pb,p.id))continue;const key=`walkon:${p.id}`;if(meta.rewardKeys.includes(key))continue;
      if(DynastyRng.create(`walkon:${universe.year}:${ctx?.week??universe.week}:${p.id}`).next()>=.1)continue;
      meta.rewardKeys.push(key);if(giveSignature(p,me,{earned:'Walk-on to starter'},'Walk-on breakout'))rewardMoment(`${p.name} walked on and earned his spot. Now he has a signature card.`);
    }
  }
  // The trophy case: rivalry trophies you hold, as cards in the Card Program.
  function trophyCaseHTML(){
    const me=selected(),r=me?.rivalry;if(!momentsOn()||!r||String(r.series?.holderId)!==String(me.id))return'';
    const rival=universe.teams.find(t=>String(t.id)===String(r.rivalId));
    return`<details class="cpn-albums"><summary>Trophy case · 1</summary><div class="cs-ring"><article class="cs-face r-legendary"><span class="cs-face-origin">rivalry trophy</span><b class="cs-face-name">${escH(r.trophy||'Rivalry trophy')}</b><small class="cs-face-type">held over ${escH(rival?.name||'your rival')}</small><p class="cs-face-text">In our building. In the rivalry game: +½ on the Key duel on 3rd and 4th down, both ways.${r.series?.w!=null?` Series ${r.series.w}–${r.series.l}.`:''}</p></article></div></details>`;
  }
  // The spring game: first team against second team, a real card battle; everyone gets reps, a backup can shine.
  function springGame(){
    const me=selected();if(!momentsOn()||!me||universe.offseason?.phase!=='spring')return;const meta=cardMeta();
    if(meta.springGameYear===universe.year)return;meta.springGameYear=universe.year;
    try{
      const pb=userPlaybook();CS.signatures.registerAll(pb);
      const first=CS.adapter.battleTeam(me,CS.packs.decksOf(pb)),depth=JSON.parse(JSON.stringify(me.roleDepth||{}));
      for(const k of Object.keys(depth))if(Array.isArray(depth[k])&&depth[k].length>1)depth[k]=depth[k].slice(1);
      const second=CS.adapter.battleTeam({...me,roleDepth:depth,name:`${me.name} White`},CS.packs.decksOf(pb));second.name=`${me.name} White`;first.name=`${me.name} Blue`;
      const b=CS.battle.simulate({home:first,away:second,seed:`spring:${universe.year}:${me.id}`});
      for(const id of [...pb.off.base,...pb.def.base])CS.evolution.addReps(pb,CS.evolution.rootOf(id),3);
      const tally=CS.battle.duelTally(b),firstIds=new Set([...Object.values(first.lineup.off),...Object.values(first.lineup.def)].map(x=>String(x.id)));
      const star=Object.entries(tally).filter(([id])=>!firstIds.has(String(id))).sort((a,c)=>(c[1].w-c[1].l)-(a[1].w-a[1].l))[0];
      // A backup who outdueled the starter at his spot becomes a real camp recommendation (applied through camp).
      let rec='';
      if(star){const role=[...Object.entries(second.lineup.off),...Object.entries(second.lineup.def)].find(([,p])=>String(p.id)===String(star[0]))?.[0],starter=role?(first.lineup.off[role]||first.lineup.def[role]):null,st=starter?tally[starter.id]:null;
        if(role&&starter&&String(starter.id)!==String(star[0])&&(!st||(star[1].w-star[1].l)>(st.w-st.l))){meta.springStandout={year:universe.year,roleId:CS.adapter.ROLE_MAP[role]||role,role,id:star[0],name:star[1].name,starterId:starter.id,starterName:starter.name,score:`${star[1].w}–${star[1].l}`};rec=` He outdueled ${starter.name}, so the staff recommends him at ${ROLE_NAMES[role]||role} in spring camp`}}
      rewardMoment(`Spring game: Blue ${b.game.score.home}, White ${b.game.score.away}. Base plays +3 reps${star?`; ${star[1].name} stood out for the second team (${star[1].w}–${star[1].l} in duels)`:''}.${rec}`);
    }catch(err){console.error(err)}
  }

  // ============================================================== 4. the Card Program panel and settings
  // Two native Dynasty tabs, backed by the same playbook the battle actually draws.
  const escH=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cardName=id=>CS.packs?.cardDef?.(id)?.name||String(id||'').replace(/_/g,' ');
  const MODES=[['key','Key downs','You call 3rd downs, the red zone and the last two minutes. Coordinators run the rest with your cards.'],
    ['series','Series','Script 1st and 2nd down at each new set of downs, then call the key downs live.'],
    ['snap','Every snap','You call every play.'],['sim','Watch','Coordinators play the whole game with your cards.']];
  const CONTROLS=[['offense','Offense'],['both','Both sides'],['defense','Defense']];
  function newsHTML(n){
    const wk=n.week?`<small class="cpn-wk">Wk ${escH(n.week)}</small> `:'';
    if(n.evolved)return`<li class="cpn-news evolve">${wk}<b>${escH(n.team)}</b> evolved <span>${escH(cardName(n.evolved))}</span></li>`;
    return`<li class="cpn-news ${escH(n.rarity||'common')}">${wk}<b>${escH(n.team)}</b> pulled <span>${escH(cardName(n.card))}</span>${n.rarity&&n.rarity!=='common'?` <em>${escH(n.rarity)}</em>`:''}</li>`;
  }
  function postCoachHTML(){
    if(!POST_PHASES.includes(universe.phase))return'';const g=currentCardGame();
    return g&&!cardGameBlocker()?`<button type="button" class="cpn-btn" data-coach-cards data-coach-post>Coach the ${escH(g.label)} with Cards</button>`:'';
  }
  // A read-only bridge to the existing Dynasty Lab decisions, not another preparation system.
  function connectionsHTML(){
    const me=selected(),cs=universe?.callSheet,pb=cs?.playbook;if(!me||!pb)return'';
    const link=(tab,label)=>`<button type="button" class="cpn-link" data-card-dynasty-tab="${tab}">${label}</button>`;
    const active=!!cs.activeBattle,g=universe.phase==='regular'?currentCardGame():null;
    const opp=g&&!g.played?T(g.home===me.name?g.away:g.home):null;
    const reps=opp&&integrationOn(PRACTICE_LINK)?practiceReps(me,opp):{};
    const prep=active?'This battle’s roster, preparation and coaching are already locked in. Changes apply to a future game.':!opp?'Next regular-season opponent: preparation will appear when a game is scheduled.':!integrationOn(PRACTICE_LINK)?'Practice mastery is off in Card Settings.':Object.keys(reps).length?`${opp.name}: ${Object.entries(reps).map(([id,n])=>`${cardName(id)} +${n} reps`).join(' · ')}. Awarded with the game, not by opening this panel.`:`No matching practice reps set against ${opp.name}. Your existing preparation board trains cards as well as the team.`;
    const rates=integrationOn(STAFF_LINK)?trainingFor(me,pb):{};
    const teachers=['off','def'].map(side=>{const c=me.staff?.[side==='off'?'OC':'DC'];const roots=[...pb[side].base,...pb[side].wrinkles].map(id=>CS.packs.cardDef(id)).filter(Boolean).map(c=>c.evolvedFrom||c.upgradeOf||c.id);const n=Math.round(Math.max(0,...roots.map(id=>rates[id]||0))*100);return`${side==='off'?'Offensive':'Defensive'} staff${c?.name?` (${c.name})`:''}: ${n?`up to +${n}%`:'no extra'} mastery`;}).join(' · ');
    const unavailable=(me.roster||[]).filter(p=>Number(p.injuryWeeks)>0).length;
    return`<div class="cpn-connections" aria-label="Dynasty connections"><h4>Dynasty → Game Day</h4><div class="cpn-bridge-grid">
      <article><b>This week’s preparation</b><p>${escH(prep)}</p>${opp&&!active?link('gamelab','Scout & prepare'):''}</article>
      <article><b>Your people, your cards</b><p>${unavailable?`${unavailable} injured player${unavailable===1?' is':'s are'} unavailable. `:''}Lineup chooses the real players on the field. Redshirts, academic holds and this week’s sit decisions are respected. Camp gains change their duel traits, not a second bonus.</p>${link('depth','Set the lineup')}${link('development','Develop players')}</article>
      <article><b>Coaches teach what you call</b><p>${escH(teachers)}. Coordinator development and player coaching support contribute. Only cards used in games earn the coaching boost.</p>${link('staff','Manage staff')}</article>
      <article><b>Recruit for your playbook</b><p>${integrationOn(RECRUIT_LINK)?'Prospect cards show archetype fit with your active deck. Matching strengths contribute to the existing recruiting pitch, without revealing hidden ratings.':'Playbook recruiting is off in Card Settings; the normal recruiting pitch is unchanged.'}</p>${link('recruiting','Find your next playmaker')}</article>
    </div></div>`;
  }
  function offseasonRetools(){
    const pb=universe?.callSheet?.playbook,me=selected(),EV=CS.evolution;
    if(!pb||!me||!upgradesOn()||universe.phase!=='complete'||!['spring','fall','preseason'].includes(universe.offseason?.phase)||
       universe.callSheet.activeBattle||pb.retoolYear===universe.year)return[];
    const lineup=gameLineup(me).lineup,options=[];
    for(const [root,from] of Object.entries(pb.evolved||{})){
      const branches=EV.TREE[root];
      if(!branches?.some(([id])=>id===from))continue;
      const side=CS.data.PLAYS[root]?'off':'def',deck=pb[side],coach=me.staff?.[side==='off'?'OC':'DC'];
      if(!coach?.name||coach.leftSeason!=null||['RETIRED','DEPARTED','INACTIVE'].includes(String(coach.status).toUpperCase())||(coach.schoolId!=null&&String(coach.schoolId)!==String(me.id)))continue;
      const to=branches.find(([id])=>id!==from)[0],n=EV.NEEDS[to],player=lineup[side][n.role];
      if(!player||!(me.roster||[]).some(p=>String(p.id)===String(player.id))||EV.lockReason(to,lineup))continue;
      const copies=[...deck.base,...deck.wrinkles,...(pb.reserve?.[side]?.wrinkles||[])].filter(id=>id===from).length;
      if(!copies)continue;
      const base=deck.base.map(id=>id===from?to:id);
      if(new Set(base).size!==4||!base.some(CS.packs.freeBaseCall))continue;
      options.push({root,side,from,to,copies,coach:coach.name,player:player.name,need:n.label,rating:player.traits[n.trait],minimum:n.grade*10});
    }
    return options;
  }
  function retrainBranch(root,to){
    const choice=offseasonRetools().find(x=>x.root===root&&x.to===to);
    if(!choice)return false;
    const pb=userPlaybook(),{from,side}=choice;
    for(const pile of [pb[side].base,pb[side].wrinkles,pb.reserve?.[side]?.wrinkles||[]])
      for(let i=0;i<pile.length;i++)if(pile[i]===from)pile[i]=to;
    if(side==='off'&&pb.off.openingScript===from){
      if(CS.data.canScriptOpener(pb.off,to))pb.off.openingScript=to;else delete pb.off.openingScript;
    }
    if(side==='off')for(const plan of Object.values(pb.off.formations||{}))if(plan.play===from)plan.play=to;
    CS.packs.repairComboPlans(pb);
    pb.evolved[root]=to;pb.retoolYear=universe.year;
    const finish=pb.finishes?.[from];
    if(finish&&(!pb.finishes[to]||finish==='gold'))pb.finishes[to]=finish;
    (pb.history??=[]).push({id:to,from,side,kind:'retool',season:universe.year});
    rewardMoment(`${choice.coach} retrained ${cardName(from)} as ${cardName(to)} with ${choice.player}.`);
    autosaveAfter('game');return true;
  }
  function retoolHTML(){
    const choices=offseasonRetools();if(!choices.length)return'';
    return `<details class="cpn-fold" data-card-fold="retool"><summary>Offseason branch retraining</summary>
      <p class="cpn-foot">Your staff can retrain one branch this offseason. Every owned copy changes, including copies in your deck. You can keep your current playbook.</p>
      ${choices.map(o=>`<p><b>${escH(cardName(o.from))} → ${escH(cardName(o.to))}</b> · ${o.copies} ${o.copies===1?'copy':'copies'}<br>${escH(o.coach)} can teach ${escH(o.player)} (${escH(o.need)} ${o.rating}, requires ${o.minimum}).<br>${escH(CS.packs.cardDef(o.to).text.replace(/^EVOLVED · /,''))}<br><button type="button" class="cpn-link" data-retool-root="${escH(o.root)}" data-retool-to="${escH(o.to)}">Retrain as ${escH(cardName(o.to))}</button></p>`).join('')}</details>`;
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest?.('[data-retool-root]');if(!button)return;
    if(retrainBranch(button.dataset.retoolRoot,button.dataset.retoolTo)){paintCardRoom();setStatus('Your offseason branch has been retrained.')}
  });
  function openDynastyConnection(tab){
    if(!['deckroom','collection','gamelab','depth','development','staff','recruiting','season','program'].includes(tab))return;
    goToTab(tab);
    if(tab==='gamelab')document.querySelector('#v0102WeeklyCoaching')?.scrollIntoView?.({block:'start'});
  }
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-card-dynasty-tab]');if(b)openDynastyConnection(b.dataset.cardDynastyTab)});
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-review-card-film]'))openTurningFilm()});
  function deckEditsLocked(){const g=currentCardGame();return !!g&&cardMeta().activeBattle?.seed===battleSeed(g)}
  // This season in calls: the recap of every card battle so far (3+ games), from the season ledger.
  function seasonRecapHTML(){
    const r=CS.battle.seasonRecap?.(universe.callSheet?.seasonCalls?.[String(universe.year)]);if(!r)return'';
    return`<section class="cpn-season" id="seasonRecap"><h3>${universe.year} in calls</h3>${r.lines.map(l=>`<p class="cpn-foot">${escH(l)}</p>`).join('')}</section>`;
  }
  function filmPrepHTML(kind){
    const info=FILM_PREP[kind],film=universe.callSheet?.[kind+'Film'],me=selected();
    if(!film||film.teamId!==String(me?.id)||film.year!==universe.year)return '';
    const review=filmReviewText(kind,film);if(!review)return '';
    const choice=filmPrepChoice(kind);
    let action='';
    if(choice){
      const mastery=integrationOn(PRACTICE_LINK)?' · '+info.mastery:'';
      const effect=`1 prep point: ${info.effect(choice.opp.name)}${mastery}`;
      if(choice.already)action=`<p tabindex="-1" data-film-prep-confirmed="${kind}"><strong>${info.name} is in your weekly prep.</strong> ${escH(effect)}</p>`;
      else if(choice.locked)action='<p>Weekly prep is locked for the game in progress.</p>';
      else if(choice.full)action=`<p>${escH(effect)} Your prep points are allocated.</p><button type="button" class="cpn-link" data-card-dynasty-tab="gamelab">Review weekly prep</button>`;
      else action=`<p>${escH(effect)}</p><button type="button" class="cpn-btn" data-film-prep="${kind}">Practice ${info.name}</button>`;
    }else if(info.trouble(film)&&integrationOn(PROGRAM_EDGES)&&universe.phase==='regular'&&!findUserGame()&&universe.week<11){
      action='<p>Advance the week to apply this film to your next matchup.</p>';
    }
    return `<section class="cpn-film-prep" aria-labelledby="${kind}FilmTitle"><h3 id="${kind}FilmTitle">${info.title}</h3><p>${escH(review)}</p>${action}</section>`;
  }
  function deckCombosHTML(pb){
    if(!pb)return '';
    const offDeck=new Set([...(pb.off?.base||[]),...(pb.off?.wrinkles||[])]);
    const defDeck=new Set([...(pb.def?.base||[]),...(pb.def?.wrinkles||[])]);
    const offCol=new Set(pb.reserve?.off?.wrinkles||[]);
    const defCol=new Set(pb.reserve?.def?.wrinkles||[]);
    const roots=s=>new Set([...s].map(id=>CS.data.PLAYS[id]?.evolvedFrom||CS.data.CALLS[id]?.evolvedFrom||id));
    const oR=roots(offDeck),dR=roots(defDeck),oC=roots(offCol),dC=roots(defCol);
    const reqs={
      sell_the_sneak:['qb_sneak','te_pop_pass'],establish:['inside_zone','pa_boot'],shot_after_run:['inside_zone','deep_cross'],
      sell_the_slant:['quick_slant','deep_cross'],screen_the_heat:['screen'],counter_the_flow:['outside_zone','counter_trey'],
      rhythm_and_bruise:['quick_slant','inside_zone'],change_of_pace:['inside_zone','read_option'],
      red_zone_pa:['inside_zone','pa_boot'],two_minute_dagger:['quick_slant','deep_cross'],double_move_trap:['quick_slant','deep_cross'],
      show_and_bail:['zone_pressure','cover2'],wall_up:['run_fit'],bait_the_throw:['cover3','man_free'],heat_check:['zone_pressure'],zero_trap:['zone_pressure']
    };
    const armed=[],near=[];
    for(const c of CS.data.COMBOS){
      const need=reqs[c.id];if(!need)continue;
      const deck=c.side==='def'?dR:oR,col=c.side==='def'?dC:oC;
      const missing=need.filter(id=>!deck.has(id));
      if(!missing.length)armed.push(c);
      else if(missing.length===1&&col.has(missing[0]))near.push({c,card:cardName(missing[0])});
    }
    const armedBadges=armed.slice(0,6).map(c=>`<span class="cpn-combo-pill">${escH(c.name)}</span>`).join('');
    const nearNote=near.slice(0,2).map(n=>`Equip <b>${escH(n.card)}</b> to unlock <b>${escH(n.c.name)}</b>`).join(' · ');
    return `<section class="cpn-combos" aria-label="Deck combos"><h3>Deck Combos (${armed.length}/${CS.data.COMBOS.length} supported)</h3>${armedBadges?`<div class="cpn-combo-row">${armedBadges}</div>`:'<p class="cpn-foot">Add complementary plays to unlock combo chains.</p>'}${nearNote?`<p class="cpn-foot">1 card away in Collection: ${nearNote}</p>`:''}</section>`;
  }
  function learnClinic(id){
    const cs=cardMeta(),path=cleanCoachPath(cs.coachPath,cs.games);
    if(deckEditsLocked()||path.length>=CARD_CLINICS.length||!integrationOn(PROGRAM_EDGES))return false;
    const next=cleanCoachPath([...path,id],cs.games);
    if(next.length!==path.length+1)return false;
    cs.coachPath=next;autosaveAfter('game');return true;
  }
  function clinicHTML(cs,locked){
    const path=cleanCoachPath(cs.coachPath,cs.games),next=CARD_CLINICS[path.length];
    const learned=path.map((id,i)=>CARD_CLINICS[i].options.find(o=>o.id===id));
    const active=integrationOn(PROGRAM_EDGES),ready=active&&next&&cs.games>=next.games;
    const choices=ready?next.options.filter(o=>!o.parent||o.parent===path[0]):[];
    const status=!active?'Enable Program edges in Card Settings to use your coaching skills.':ready?'Choose one. This decision follows your career.':next?'Next choice after '+next.games+' card games. You have finished '+cs.games+'.':'Your coaching path is complete.';
    return `<details class="cpn-fold" data-card-fold="career"><summary>Coaching path · ${ready?'choose a specialty':path.length+' of 3'}</summary>
      ${learned.map(o=>`<p><b>${o.label}</b> · ${o.detail}</p>`).join('')}<p>${status}</p>
      <div class="cs-pair">${choices.map(o=>`<article class="cs-package"><h4>${o.label}</h4><p>${o.detail}</p><button type="button" class="cpn-link" data-card-clinic="${o.id}"${locked?' disabled':''}>Learn ${o.label}</button></article>`).join('')}</div>
      <p class="cpn-foot">Each choice is permanent. A rival coach gets the same number of specialties, selected to fit that staff.</p></details>`;
  }
  function formationChoices(pb){
    const me=selected();
    const team=CS.adapter.battleTeam(me,null,availabilityFor(me));
    return CS.battle.formationPlans(team,pb.off);
  }
  function formationHTML(pb,locked){
    if(!pb||!CS.formations)return '';
    const deck=pb.off,swap=cardName(deck.base[3]);
    const rows=formationChoices(pb).map(x=>{
      const label=CS.battle.GROUPINGS[x.group],disabled=locked||!x.available?' disabled':'';
      const planned=x.configured.player&&!x.player,role=CS.formations.positions[x.group];
      const players=x.players.map(p=>`<option value="${escH(p.id)}"${p.id===x.player?' selected':''}>${escH(p.name)} · ${escH(p.pos)}</option>`).join('');
      const calls=x.calls.map(id=>`<option value="${escH(id)}"${x.active===id?' selected':''}>${escH(cardName(id))} · ${CS.data.PLAYS[id].cost} CMD</option>`).join('');
      const alignment=Object.entries(x.lineup||{}).map(([r,p])=>r+' '+p.name).join(' · ');
      const note=!x.available?'Needs more eligible players. Auto uses a balanced lineup.':planned?'Your designated player is unavailable. The depth chart fills in.':x.active?cardName(x.active)+' moves out of the draw pile. '+swap+' sits in this formation.':'Keep '+swap+' or move a play from your draw pile.';
      return `<article class="cs-package"><h4>${escH(label)}</h4>
        <p>${escH(note)}</p><div class="cs-pair">
        <label>Slot · ${role}<select data-formation="${x.group}" data-assignment="player"${disabled}><option value="">By depth</option>${players}</select></label>
        <label>Fourth base call<select data-formation="${x.group}" data-assignment="play"${disabled}><option value="">${escH(swap)} · default</option>${calls}</select></label>
        </div>${alignment?`<p class="cpn-foot">${escH(alignment)}</p>`:''}</article>`;
    }).join('');
    return `<details class="cpn-fold cs-formations" data-card-fold="formations"><summary>Formation decks · ${Object.keys(CS.formations.sanitize(deck)).length} set</summary>
      <p>Choose a slot player and one call to keep on the wristband for each formation. Your other three base calls stay. Auto switches packages by situation, or change personnel before the snap.</p>
      <p class="cpn-foot">Each package uses one owned copy. Scripted openers, combo finishes, tactics and plays that need different personnel stay out of these slots.</p>${rows}</details>`;
  }
  function updateFormation(group,field,value){
    if(deckEditsLocked())return false;
    const pb=userPlaybook(),choice=formationChoices(pb).find(x=>x.group===group);
    if(!choice?.available||!['play','player'].includes(field))return false;
    if(value&&(field==='play'?!choice.calls.includes(value):!choice.players.some(p=>String(p.id)===value)))return false;
    const plans=CS.formations.sanitize(pb.off);
    plans[group]={...plans[group],[field]:value};
    pb.off.formations=CS.formations.sanitize(pb.off,plans);
    if(!Object.keys(pb.off.formations).length)delete pb.off.formations;
    autosaveAfter('game');return true;
  }
  function cardProgramHTML(){
    const cs=universe.callSheet,pb=cs.playbook,on=INTEGRATIONS.filter(integrationOn).length;
    const stat=(k,v)=>`<div><span>${k}</span><b>${v}</b></div>`;
    const stats=pb?stat('Card record',`${pb.record?.w||0}–${pb.record?.l||0}`)+stat('Packs',pb.packsOpened||0)+stat('Evolved',Object.keys(pb.evolved||{}).length)
      +stat('Ready to evolve',CS.evolution.ready({...pb}).length)+stat('Ring of Honor',(pb.ringOfHonor||[]).length):'<p class="muted">Play a card game to start your playbook.</p>';
    const teaching=pb&&integrationOn(STAFF_LINK)?trainingFor(selected(),pb):{},maxTeach=Math.round(Math.max(0,...Object.values(teaching))*100);
    // Match the editor's facility-adjusted limits without writing to the playbook on a read-only visit.
    const limits=pb?syncProgramCapacity(selected(),{capacity:{...pb.capacity},signatureSlots:pb.signatureSlots}):{};
    const active=pb?['off','def'].map(side=>`<article><b>${side==='off'?'Offense':'Defense'}</b><p>${pb[side].base.length}/4 base calls · ${pb[side].wrinkles.length}/${limits.capacity.wrinkles} plays · ${pb[side].tactics.length}/${limits.capacity.tactics} tactics</p><small>Base calls: ${pb[side].base.map(id=>escH(cardName(id))).join(' · ')}</small></article>`).join(''):'';
    const locked=deckEditsLocked();
    const coach=locked?'<button type="button" class="cpn-btn" data-coach-cards>Resume Battle</button>':postCoachHTML()||(coachableGame()?'<button type="button" class="cpn-link" data-coach-cards>Coach this game</button>':'');
    return`<div id="cardProgram" class="card cpn">
      <h2>Playbook</h2><details class="cs-tip"><summary aria-label="About base calls">?</summary><p>You hold four base calls; a formation can swap the fourth. Other plays and tactics come from separate piles.</p></details>
      <div class="cpn-actions"><button type="button" class="cpn-btn" data-card-deck${locked?' disabled':''}>Build Deck</button>${coach}${globalThis.CallSheetBundle?'<button type="button" data-quick-battle data-practice class="cpn-link">Practice Field</button><button type="button" id="deckDriveChallenges" class="cpn-link" data-drive-challenges aria-haspopup="dialog">Drive Challenges</button>':''}</div>
      ${locked?'<p class="cpn-foot">Your deck is locked for the current battle. Finish it before editing.</p>':''}
      ${formationHTML(pb,locked)}${clinicHTML(cs,locked)}
      ${studyHTML()}
      ${Object.keys(FILM_PREP).map(filmPrepHTML).join('')}
      ${turningPointFilmHTML(latestTurningFilm()?.points,true)}
      ${retoolHTML()}
      <h3>In your deck</h3><details class="cs-tip"><summary aria-label="About series draws">?</summary><p>A series draws up to 3 plays and 4 tactics. Facilities let you hold more, but a bigger pile draws your best cards less often.</p></details><div class="cpn-bridge-grid">${active}</div>${deckCombosHTML(pb)}<p class="cpn-foot"><b>Player signatures:</b> ${(pb?.signatures||[]).length}/${CS.signatures.slotsFor(limits)} across both sides</p>
      <p class="cpn-foot"><b>Opening script:</b> ${pb?.off.openingScript?escH(cardName(pb.off.openingScript)):'Normal draw'}</p>
      ${seasonRecapHTML()}
      <details class="cpn-fold" data-card-fold="training"><summary>Training &amp; roster connections</summary><p class="cpn-foot" data-card-connections>Facilities ${Math.round(selected().facilities||0)}${maxTeach?` · Coaching: up to +${maxTeach}% mastery on used cards`:""}<br>${escH(selected().offScheme)} / ${escH(selected().defScheme)}</p>
      ${upgradesHTML()}${connectionsHTML()}</details>
      <details class="cpn-fold" data-card-fold="record"><summary>Record &amp; settings</summary><button type="button" class="cpn-link" data-card-settings>Card Settings</button><div class="cpn-stats">${stats}</div>
      <p class="cpn-foot muted">${escH(MODES.find(m=>m[0]===cs.settings.mode)?.[1]||'Key downs')} · ${escH(CONTROLS.find(c=>c[0]===cs.settings.control)?.[1]||'Offense')} · ${on}/${INTEGRATIONS.length} connections on</p></details>
    </div>`;
  }
  function collectionHTML(){
    const cs=universe.callSheet,pb=cs.playbook,ui=CS.playbookUI;
    const team=selected(),teamColors=[team?.primary,team?.secondary];
    const recent=(pb.history||[]).findLast(entry=>typeof entry?.pack==='string'||['signing','booster','album','reward'].includes(entry?.kind));
    const recentId=recent&&CS.packs.awardedId(pb,recent.id),locked=deckEditsLocked();
    const crafts=CS.crafting?.preview(pb)||[];
    const craftHTML=crafts.length?`<details class="cpn-fold cpn-crafting" data-card-fold="crafting"><summary>Craft a sidegrade · ${crafts.filter(x=>x.available).length} ready</summary><p class="cpn-foot">Trade two spare cards for one new play or call. Only plain copies in your collection can be used. Your active deck, finishes and mastery choices stay intact.</p>${crafts.map(({recipe,available,output,reason,progress})=>`<article class="cpn-craft"><b>${escH(recipe.name)}</b><p>${recipe.inputs.map(i=>escH(cardName(i.id))).join(' + ')} → ${escH(output?.name||recipe.output)}</p><small>${escH(recipe.tradeoff)} · ${output.cost} CMD</small>
      ${progress?`<small>${escH(cardName(recipe.inputs[0].id))} mastery · ${progress.reps}/${progress.need} reps. The original can still evolve.</small>`:''}
      ${available&&!locked?`<details><summary>Review trade</summary><p>Use one copy of each ingredient. This cannot be undone.</p><button type="button" class="cpn-link" data-card-craft="${escH(recipe.id)}">Craft ${escH(recipe.name)}</button></details>`:`<small>${escH(locked?'Finish the active battle first.':reason)}</small>`}</article>`).join('')}</details>`:'';
    let latest='';
    // Use the actual inventory piles, not album roots (which include historic card IDs).
    CS.signatures.registerAll(pb);
    const binder=['off','def'].map(side=>{
      const deck=pb[side],extra=pb.reserve?.[side],copies=new Map();
      const inDeck=[...deck.base,...deck.wrinkles,...deck.tactics,...(pb.signatures||[]).filter(s=>s.side===side).map(s=>s.id)];
      const unselected=[...(extra?.wrinkles||[]),...(extra?.tactics||[]),...(pb.reserveSignatures||[]).filter(s=>s.side===side).map(s=>s.id)];
      for(const id of inDeck){const c=copies.get(id)||{owned:0,selected:0};c.owned++;c.selected++;copies.set(id,c)}
      for(const id of unselected){const c=copies.get(id)||{owned:0,selected:0};c.owned++;copies.set(id,c)}
      const picked=copies.get(recentId);
      if(picked){
        const name=escH(cardName(recentId)),location=picked.selected?`${picked.selected} in deck${picked.owned>picked.selected?` · ${picked.owned-picked.selected} in collection`:''}`:'In collection';
        latest=`<div id="latestPackPick" class="cpn-actions"><p class="cpn-last-card"><span>Latest pack pick</span> · <b>${name}</b> · ${location}</p><button type="button" class="cpn-link" data-card-deck data-deck-focus="${escH(recentId)}" aria-label="Review ${name} in Playbook"${locked?' disabled':''}>Review in Playbook</button></div>`;
      }
      const faces=[...copies].map(([id,c])=>ui.faceHTML(id,{printFinishes:pb.finishes||{},teamColors,footer:`<small>${c.owned} owned · ${c.selected} in deck${c.selected?' <span class="cpn-badge">Equipped</span>':''}</small>${provenanceHTML(CS.packs.cardDef(id)?.signature)}`})).join('');
      return `<details class="cpn-pile" data-card-fold="cards-${side}" open><summary>${side==='off'?'Offense':'Defense'} · ${inDeck.length+unselected.length} owned</summary>${faces?`<div class="cpn-faces">${faces}</div>`:'<p class="cpn-foot">No cards yet.</p>'}</details>`;
    }).join('');
    const log=(cs.newsLog||[]).slice().reverse().slice(0,8),packs=cs.rewardPacks||[],banked=pb.gamePacks||[];
    return `<div id="cardBinder" class="card cpn"><h2>Playbook</h2>
      ${banked.length?`<section class="cpn-locker"><h3>Saved game packs · ${banked.length}</h3><p class="cpn-foot">Open these between games. If a legendary gets claimed or an upgrade no longer fits, its slot offers a rare alternate.</p><button type="button" class="cpn-btn cpn-reward" data-game-pack="${escH(banked[0].key)}" ${cs.activeBattle?'disabled':''}>Open ${escH(banked[0].title)}</button> <span class="cpn-foot">${banked[0].year} · ${escH(banked[0].source)}</span></section>`:''}
      <div class="cpn-actions">${packs.length?`<button type="button" class="cpn-btn cpn-reward" data-reward-pack ${cs.activeBattle?'disabled':''}>Open ${escH(packs[0].title)}${packs.length>1?` (+${packs.length-1} more)`:''}</button>`:''}<button type="button" data-card-deck class="cpn-link"${locked?' disabled aria-describedby="collectionDeckLock"':''}>Build Deck</button>${locked?'<span id="collectionDeckLock" class="cpn-foot">Deck locked during active game</span>':''}</div>
      ${latest}${craftHTML}
      ${binder}${pursuitHTML()}${albumsHTML()}${ringHTML()}${trophyCaseHTML()}
      <div class="cpn-league"><h3>Around the League</h3>${log.length?`<ul class="cpn-feed">${log.map(newsHTML).join('')}</ul>`:'<p class="muted cpn-empty">Sim a week and opponents on your schedule start opening packs.</p>'}</div></div>`;
  }
  function paintCardRoom(){
    const host=document.getElementById(activeTab);if(!host||!universe||!selected())return;
    userPlaybook();injectCardProgramStyles();CS.playbookUI.injectFaceCSS();
    const folds=new Map([...host.querySelectorAll('[data-card-fold]')].map(el=>[el.dataset.cardFold,el.open]));
    host.innerHTML=activeTab==='deckroom'?cardProgramHTML():collectionHTML();
    try{CS.playbookUI?.wireCardTilt?.(host)}catch(err){}
    for(const btn of host.querySelectorAll('[data-card-alumnus]'))btn.onclick=()=>showPlayerProfile(btn.dataset.cardAlumnus);
    for(const btn of host.querySelectorAll('[data-card-clinic]'))btn.onclick=()=>{
      if(!learnClinic(btn.dataset.cardClinic))return;
      paintCardRoom();
      const panel=host.querySelector('[data-card-fold="career"]');
      if(panel){panel.open=true;panel.querySelector('summary')?.focus({preventScroll:true})}
      setStatus('Coaching specialty learned. See its effect in the matchup review.');
    };
    for(const input of host.querySelectorAll('[data-formation]'))input.onchange=()=>{
      const {formation,assignment}=input.dataset;
      const ok=updateFormation(formation,assignment,input.value);
      paintCardRoom();
      const panel=host.querySelector('.cs-formations');
      if(panel){panel.open=true;panel.querySelector(`[data-formation="${formation}"][data-assignment="${assignment}"]`)?.focus({preventScroll:true})}
      setStatus(ok?'Formation saved. The new package is ready for kickoff.':'That assignment is no longer available.');
    };
    for(const btn of host.querySelectorAll('[data-card-craft]'))btn.onclick=()=>{
      if(deckEditsLocked()||!CS.crafting)return;
      try{const made=CS.crafting.craft(universe.callSheet.playbook,btn.dataset.cardCraft);autosaveAfter('game');paintCardRoom();host.querySelector('.cpn-crafting')?.setAttribute('open','');setStatus(`${made.card.name} crafted and added to your collection.`)}catch(err){setStatus(err.message);paintCardRoom()}
    };
    for(const button of host.querySelectorAll('[data-film-prep]'))button.onclick=()=>{
      const kind=button.dataset.filmPrep;
      if(applyFilmPrep(kind)){paintCardRoom();host.querySelector(`[data-film-prep-confirmed="${kind}"]`)?.focus()}
    };
    for(const button of host.querySelectorAll('[data-try-turning-card]'))button.onclick=()=>{
      const id=button.dataset.tryTurningCard,out=button.closest('li')?.querySelector('[data-turning-status]');
      if(out)out.textContent=CS.battle.tryRewardCard({team:CS.adapter.battleTeam(selected(),null,availabilityFor(selected())),seed:`film:${universe.year}:${universe.week}:${id}`},id);
    };
    for(const button of host.querySelectorAll('[data-train-turning-card]'))button.onclick=()=>{
      const root=button.dataset.trainTurningCard;
      if(!turningPracticeChoices(latestTurningFilm()?.points||[]).has(root)||setInstallFocus(root)!==root)return;
      paintCardRoom();
      host.querySelector('[data-turning-confirmed]')?.focus();
    };
    for(const button of host.querySelectorAll('[data-study]'))button.onclick=()=>{
      const id=button.dataset.study;
      setInstallFocus(id===universe.callSheet.installFocus?null:id);
      paintCardRoom();
      host.querySelector(`[data-study="${id}"]`)?.focus({preventScroll:true});
    };
    for(const button of host.querySelectorAll('[data-focus-install-picker]'))button.onclick=()=>{
      const picker=host.querySelector('select[data-install]');
      globalThis.DynastySubpages?.reveal(picker);picker?.focus();
    };
    for(const el of host.querySelectorAll('[data-card-fold]'))if(folds.has(el.dataset.cardFold))el.open=folds.get(el.dataset.cardFold);
  }
  if(typeof TAB_RENDERERS==='object'){TAB_RENDERERS.deckroom=paintCardRoom;TAB_RENDERERS.collection=paintCardRoom}
  // This Week's Last Final card: add the recorded deciding snap from the game archive (same text as the final screen).
  // The card is redrawn wholesale by its own layer, so watch the dashboard and re-add the line when it returns.
  function paintDecidingSnap(){
    const host=document.querySelector('#dashboard #highlightsCard');if(!host||host.querySelector('#hlDecider'))return;
    const rec=(universe?.gameArchive||[]).find(r=>r.id===host.dataset.hlGame),t=rec?.cardMoments?.[0];
    const pay=host.querySelector('.hl-payoff');if(!pay)return;
    const decider=t&&/^(Deciding duel|Turning point)/.test(t)?`<small>Deciding snap</small><b>${escH(t.replace(/^(Deciding duel|Turning point): /,''))}</b>`:'';
    const review=host.dataset.hlGame&&host.dataset.hlGame===latestTurningFilm()?.gameId?'<button type="button" class="cpn-link" data-review-card-film>Review drive film</button>':'';
    if(decider||review)pay.insertAdjacentHTML('beforeend',`<div class="hl-consequence" id="hlDecider">${decider}${review}</div>`);
  }
  function watchDecidingSnap(){
    const dash=document.querySelector('#dashboard');if(!dash||dash.__deciderObs||typeof MutationObserver!=='function')return;
    dash.__deciderObs=new MutationObserver(()=>{try{paintDecidingSnap()}catch(err){}});dash.__deciderObs.observe(dash,{childList:true});
  }
  function saturdayVisitsText(me){
    const ownerOf=globalThis.DynastyRecruitingActions?.visitWeekendOwner;
    const guests=(universe.recruits||[]).filter(r=>{
      if(!r.visit||r.committed||r.visitWeek!==universe.week+1)return false;
      const owner=ownerOf?.(r);
      return !owner||owner===String(me.id);
    }).length;
    if(guests)return `${guests} priority guest${guests===1?'':'s'} this week`;
    const targets=(universe.recruits||[]).filter(r=>r.targeted&&!r.committed&&!r.funnel?.cut);
    const finalists=targets.filter(r=>r.funnel?.top3?.includes(me.name));
    if(finalists.length)return 'Top 3 for '+finalists.length+(finalists.length===1?' recruit':' recruits');
    return targets.length?targets.length+' active target'+(targets.length===1?'':'s'):'No visit booked';
  }
  extendRender('dashboard',()=>{
    const visits=document.querySelector('#cardDeskLink [data-rundown-visits]'),me=selected();
    if(visits&&me)visits.textContent=saturdayVisitsText(me);
  });
  function saturdayRundownHTML(withDeck){
    const me=selected();if(!me||!['regular','postseason'].includes(universe?.phase))return '';
    const g=currentCardGame(),opp=g?T(g.home===me.name?g.away:g.home):null;
    const pb=universe.callSheet?.playbook;
    const count=withDeck&&pb&&CS.playbookUI?.deckCounts?.(pb,'off');
    const oppCell=withDeck
      ?`<div class="cpn-rundown-cell"><span>Deck</span><b>${deckEditsLocked()?'In game':count?count.teamActive+' active cards':'Review cards'}</b><button type="button" class="cpn-link" data-card-dynasty-tab="deckroom">Playbook</button></div>`
      :g&&opp?`<div class="cpn-rundown-cell"><span>Opponent</span><b>${g.postseason?escH(g.label):`Week ${g.week} · ${g.home===me.name?'vs':'at'} ${escH(opp.name)}`}</b><button type="button" class="cpn-link" data-coach-cards>Coach with Cards</button></div>`
      :`<div class="cpn-rundown-cell"><span>Opponent</span><b>Week ${universe.week+1}</b><button type="button" class="cpn-link" data-card-dynasty-tab="gamelab">Game Plan</button></div>`;
    const visitCell=`<div class="cpn-rundown-cell"><span>Visits</span><b data-rundown-visits>${saturdayVisitsText(me)}</b><button type="button" class="cpn-link" data-card-dynasty-tab="recruiting">Recruiting</button></div>`;
    const starters=typeof roleDesignations==='function'?Object.values(roleDesignations(me).off||{}).concat(Object.values(roleDesignations(me).def||{})).filter(Boolean):[];
    const outCount=starters.filter(p=>typeof gameAvailable==='function'&&!gameAvailable(p)).length;
    const limCount=starters.filter(p=>p?.injury?.status==='limited').length;
    const battles=typeof guidanceStoredDecisions==='function'?guidanceStoredDecisions(me).filter(d=>d.type==='STARTER_CHALLENGE').length:0;
    const availText=outCount?`${outCount} starter${outCount===1?'':'s'} out${limCount?`, ${limCount} limited`:''}`:limCount?`${limCount} starter${limCount===1?'':'s'} limited`:battles?`${battles} starter battle${battles===1?'':'s'}`:'Starters healthy';
    const availCell=`<div class="cpn-rundown-cell"><span>Availability</span><b>${availText}</b><button type="button" class="cpn-link" data-card-dynasty-tab="depth">Lineup</button></div>`;
    const goals=(me.seasonGoals||[]).filter(x=>x.type!=='wager');
    const goalLine=goals[0]&&typeof seasonGoalStatus==='function'?seasonGoalStatus(me,goals[0]).progress:`${me.w||0}–${me.l||0}${me.rank?` · #${me.rank}`:''}`;
    const stakeCell=`<div class="cpn-rundown-cell"><span>Season goal</span><b>${escH(goalLine)}</b><button type="button" class="cpn-link" data-card-dynasty-tab="program">Program</button></div>`;
    return `<div class="cpn-rundown" aria-label="Saturday rundown">${oppCell}${visitCell}${availCell}${stakeCell}</div>`;
  }
  function quickWeekSummary(){
    const me=selected();if(!me)return null;
    const g=coachingDutyGame(me);if(universe.phase!=='regular'&&!g)return null;
    const opp=g?T(g.home===me.name?g.away:g.home):null;
    const pending=universe.phase==='regular'?guidanceStoredDecisions(me).filter(d=>d.type!=='WEEKLY_GAMEPLAN'):[];
    const prep=opp&&v0102WeeklyPrepFor(me,opp.name);
    const prepCount=(prep?.focuses||[]).length;
    const canKick=!!(g&&!g.played&&!cardGameBlocker()&&!deckEditsLocked());
    const canAdvance=!!(universe.phase==='regular'&&g?.played&&guidanceActionEligibility('advance-week',me).allowed);
    return {pendingDecisions:pending.length,prepCount,opponent:opp?.name||null,canKick,canAdvance};
  }
  // One live projection for the desk, the action button and all click guards.
  // Postseason uses the actual scheduled game. Byes and games already in
  // progress retain their existing navigation.
  function weekHandoff(){
    if(!universe)return null;
    const me=selected();
    if(!me||!canAssignCoach(me))return null;
    const g=coachingDutyGame(me),opponent=g&&!g.played?T(g.home===me.name?g.away:g.home):null;
    const plan=weeklyStaffPlan(me),prep=opponent&&v0102WeeklyPrepFor(me,opponent.name);
    const usePrep=!!(opponent&&plan.duties.prep&&!prep);
    const action={confReady:'conference-championships',bowlReady:'bowls',playoffReady:'playoff'}[universe.phase]||'detailed-game';
    const gate=guidanceActionEligibility(action,me);
    const canPlay=!!(cardGameIsDefault()&&opponent&&gate.phaseAllowed&&gate.blockers.every(x=>x.kind==='weekly_decisions')&&
      !plan.manual.length&&(plan.assigned.length||usePrep));
    const key=JSON.stringify([me.id,me.staff.HC.id,universe.year,universe.phase,universe.week,g?.week,g?.label,g?.home,g?.away,
      plan.duties,plan.assigned,plan.manual,prep?.focuses]);
    return {me,opponent,plan,prep,usePrep,canPlay,key};
  }
  function staffKickoffLabel(h){
    if(!h?.canPlay)return '';
    const count=h.plan.assigned.length;
    return count?'Delegate '+count+' & play':'Staff prep & play';
  }
  function staffWorkReceipt(result){
    if(!result)return 'This week changed. Review the current decisions.';
    const done=result.done.map(r=>r.label||r.title).join(' · ');
    const left=result.remaining.length;
    return [done?'Staff chose '+done+'.':'',left?'Review '+left+' unresolved '+(left===1?'choice':'choices')+' before kickoff.':''].filter(Boolean).join(' ');
  }
  function staffPrep(h){
    if(!h?.opponent||h.prep||!canAssignCoach(h.me))return false;
    if(universe.phase==='regular'){
      if(!v0102DelegateWeeklyPrep(h.me,h.opponent))return false;
    }else{
      const report=v0102WeeklyOpponentReport(h.me,h.opponent);
      if(!report||!setPostseasonCoachingPrep(h.me,h.opponent,report.recommendedFocuses))return false;
    }
    autosaveAfter('management');return true;
  }
  function runStaffKickoff(token){
    const h=weekHandoff();
    if(!h?.canPlay||token.world!==universe||token.key!==h.key||document.getElementById('cardGameDay')){
      setStatus('This week changed. Check your choices before kickoff.');render();return;
    }
    const ids=h.plan.assigned.map(d=>d.id);
    if(ids.length){
      const result=assignWeeklyWork(h.me,ids);
      if(!result||result.remaining.length||hasPendingWeeklyDecisions(h.me)){
        render();setStatus(staffWorkReceipt(result));return;
      }
    }
    // A manual plan always wins. Never open the field if staff cannot finish.
    if(h.usePrep&&!staffPrep(h)){render();setStatus('Prep still needs your review.');return}
    if(!h.usePrep)render();
    if(!coachableGame()){setStatus(cardGameBlocker()||'Review the upcoming game.');return}
    openCardGameDay();
  }
  function coachingControlsHTML(h,wasOpen){
    const {plan}=h,{duties}=plan;
    const styles=Object.entries(COACHING_STYLES).map(([id,p])=>`<button type="button" data-coaching-style="${id}" aria-pressed="${duties.style===id}">${p.label}</button>`).join('');
    const switches=Object.entries(COACHING_DUTIES).map(([id,label])=>`<label><input type="checkbox" data-coaching-duty="${id}"${duties[id]?' checked':''}>${label}</label>`).join('');
    const names={head:'You choose the lineup, answer requests and set prep.',play:'Your staff can clear the desk and prepare the matchup in one tap.',total:'You make every choice and manage your recruiting hours.',custom:'Your staff handles only the duties you check.'};
    return `<details class="coach-controls" data-coaching-controls ${wasOpen?'open':''}>
      <summary><span>Coaching</span> <b>${duties.label}</b></summary>
      <div class="coach-settings">
        <div role="group" aria-label="Coaching style" class="coach-styles">${styles}</div>
        <p aria-live="polite">${names[duties.style]}</p>
        <fieldset><legend>Staff duties</legend>${switches}</fieldset>
        <p>${universe.phase==='regular'?'Staff never promise a role or switch a player’s position. Recruiting uses only hours left when the week advances.':'Opponent prep follows each postseason matchup. Changes to other duties carry into next season.'}</p>
        <button type="button" class="cpn-link" data-coaching-done>Done</button>
      </div></details>`;
  }
  function handoffPreviewHTML(h){
    const {assigned}=h.plan;
    if(!assigned.length)return '';
    return `<details class="coach-preview"><summary>Staff picks · ${assigned.length}</summary><ul>${assigned.map(d=>`<li>${escH(d.title)} <b>${escH(d.label)}</b></li>`).join('')}</ul></details>`;
  }
  function weekStoryHTML(me){
    const story=oneMorePlayerStory(me),p=story&&me.roster?.find(p=>p.id===story.playerId);
    if(!p)return '';
    const portrait=portraitTag({id:escH(p.id)},52,'chip');
    return `<button type="button" data-week-player="${escH(p.id)}" class="cpn-link week-player">
      ${portrait}<span><small>${escH(story.eyebrow)}</small><b>${escH(story.headline)}</b>
      <span>${escH(story.detail)}</span></span><i aria-hidden="true">›</i></button>`;
  }
  function matchupReadHTML(h){
    if(!h?.opponent)return '';
    const {me,opponent,prep}=h;
    const report=v0102WeeklyOpponentReport(me,opponent);if(!report)return '';
    const share=report.passEstimate;
    const read=share>=56?'Expect passes on '+share+'% of plays':share<=44?'Expect runs on '+(100-share)+'% of plays':'Balanced · '+share+'% pass estimate';
    const focuses=prep?prep.focuses:report.recommendedFocuses;
    const names=v0102WeeklyApi.focusSummary(focuses||[]).map(x=>x.label).join(' + ');
    const status=prep?(names?'Prep set':'Prep cleared'):h.usePrep?'Prep at kickoff':'Try';
    const prepBtn=!prep&&!h.usePrep?'<button type="button" class="cpn-quick-btn" data-quick-delegate-prep>Use staff prep</button>':'';
    return `<div class="coach-scout"><div><small>Opponent scout</small><b>${read}</b>
      <span>${status}${names?(status==='Try'?' ':' · ')+escH(names):''}</span></div>${prepBtn}</div>`;
  }
  function quickSaturdayBarHTML(h,wasOpen){
    if(deckEditsLocked())return '';
    const sum=quickWeekSummary();if(!sum)return '';
    if(cardGameIsDefault()){
      if(!h)return '';
      const n=h.plan.pending.length,assigned=h.plan.assigned.length;
      const review=n&&h.canPlay?'<button type="button" class="cpn-quick-btn" data-review-week aria-label="Review decisions before delegating">Review</button>':'';
      const delegate=n&&!h.canPlay?`<button type="button" class="cpn-quick-btn" data-quick-delegate-decisions>${assigned?'Staff handles '+assigned:'Delegate '+n}</button>`:'';
      return `<div class="cpn-quick-week coach-huddle" aria-label="This week’s coaching">
        ${coachingControlsHTML(h,wasOpen)}<div class="coach-work">${review}${delegate}${handoffPreviewHTML(h)}</div>
      </div>${matchupReadHTML(h)}${weekStoryHTML(h.me)}`;
    }
    const decBtn=h&&sum.pendingDecisions?`<button type="button" class="cpn-quick-btn" data-quick-delegate-decisions>Delegate ${sum.pendingDecisions} decision${sum.pendingDecisions===1?"":"s"}</button>`:``;
    const prepBtn=h?.opponent?(h.prep?`<span class="cpn-quick-ok">✓ Prep set (${sum.prepCount})</span>`:`<button type="button" class="cpn-quick-btn" data-quick-delegate-prep>Apply Staff Prep</button>`):'';
    const cta=sum.canKick?`<button type="button" class="cpn-btn cpn-quick-go" data-coach-cards>Kickoff vs ${escH(sum.opponent)} →</button>`:sum.canAdvance?`<button type="button" class="cpn-btn cpn-quick-go" data-quick-advance>Next Saturday →</button>`:'';
    const controls=h?coachingControlsHTML(h,wasOpen):'';
    return `<div class="cpn-quick-week" aria-label="Quick Saturday Huddle">${controls}${decBtn}${prepBtn}${cta}</div>`;
  }
  function bindWeekActions(host,h){
    if(!host||!h)return;
    const world=universe;
    const live=()=>world===universe&&host.isConnected&&weekHandoff()?.key===h.key;
    const update=(button,choice,on)=>{
      if(!live()||!changeCoachingDuties(h.me,choice,on))return;
      const selector=button.dataset.coachingStyle?'[data-coaching-style="'+choice+'"]':'[data-coaching-duty="'+choice+'"]';
      render();labelNextButton();
      const panel=document.querySelector('#cardDeskLink [data-coaching-controls]');
      if(panel){panel.open=true;panel.querySelector(selector)?.focus({preventScroll:true})}
    };
    const settings=host.querySelector('[data-coaching-controls]');
    for(const b of host.querySelectorAll('[data-coaching-style]'))b.onclick=()=>update(b,b.dataset.coachingStyle);
    for(const b of host.querySelectorAll('[data-coaching-duty]'))b.onchange=()=>update(b,b.dataset.coachingDuty,b.checked);
    const done=host.querySelector('[data-coaching-done]');
    if(done)done.onclick=()=>{settings.open=false;settings.querySelector('summary').focus()};
    const review=host.querySelector('[data-review-week]');
    if(review)review.onclick=()=>{
      if(!live())return;
      const item=h.plan.pending.slice().sort((a,b)=>b.priority-a.priority)[0];
      if(item&&!globalThis.DynastyDecisionRoom?.open(item.id)){const decisions=document.querySelector('#weeklyDecisions');globalThis.DynastySubpages?.reveal(decisions);decisions?.scrollIntoView({block:'center'})}
    };
    const delegate=host.querySelector('[data-quick-delegate-decisions]');
    if(delegate){
      const preview=h.plan.assigned.length&&cardGameIsDefault()?h.plan.assigned.map(r=>r.label):
        h.plan.pending.map(d=>delegatedWeeklyOption(d,h.me)?.label);
      delegate.title=preview.filter(Boolean).join(' · ');
    }
    if(delegate)delegate.onclick=()=>{
      if(!live())return;
      const rows=cardGameIsDefault()&&h.plan.assigned.length?h.plan.assigned:h.plan.pending;
      const result=assignWeeklyWork(h.me,rows.map(d=>d.id));
      render();setStatus(staffWorkReceipt(result));
    };
    const prep=host.querySelector('[data-quick-delegate-prep]');
    if(prep)prep.onclick=()=>{if(!live())return;if(!staffPrep(h))setStatus('Check your prep before kickoff.');else render()};
    const player=host.querySelector('[data-week-player]');
    if(player){
      player.onclick=()=>{if(live()){const p=h.me.roster?.find(p=>String(p.id)===player.dataset.weekPlayer);if(p)showPlayerProfile(p.id)}};
      paintPortraits(player);
    }
  }
  function paintCardProgram(){
    if(typeof document==='undefined'||typeof document.getElementById!=='function'||typeof document.createElement!=='function')return;
    try{if(typeof document.querySelector==='function'){watchDecidingSnap();paintDecidingSnap()}}catch(err){console.error(err)}
    const dash=document.querySelector('#dashboard'),old=document.getElementById('cardDeskLink');
    if(dash&&universe&&!universe.callSheet&&selected()&&(cardGameIsDefault()||POST_PHASES.includes(universe.phase)&&postseasonCardGame()&&!cardGameBlocker()))cardMeta();
    if(cardGameIsDefault()&&universe?.callSheet&&!universe.callSheet.playbook)userPlaybook();
    if(!dash||!universe?.callSheet||!selected()){old?.remove();return}
    if(activeTab==='deckroom'||activeTab==='collection')paintCardRoom();
    const packs=(universe.callSheet.rewardPacks?.length||0)+(universe.callSheet.playbook?.gamePacks?.length||0);
    // One line on where last game's card went, read from the live deck (a later cut or edit is reflected).
    const won=CS.packs.lastGameCard?.(universe.callSheet.playbook),wonWhere=!won?'':won.status==='upgrade'?`replaced ${escH(won.replaced||'a card')} ${won.inDeck?'in your deck':'in your collection'}.`:won.status==='deck'?'is in your deck for next game.':won.status==='split'?`· ${won.inDeck} in your deck, ${won.inCollection} in your collection.`:'is in your collection, not your deck. Add it in Playbook.';
    const wonLine=won?`<p class="cpn-last-card" id="lastGameCard"><span>From ${escH(won.source)}:</span> <b>${escH(won.name)}</b> ${wonWhere}</p>`:'';
    let tipLine='';try{const tip=installTip();if(tip?.reason==='finish'&&!universe.callSheet.installFocus)tipLine=`<p class="cpn-last-card" id="installTipWeek">${escH(tip.text)}</p>`}catch(err){console.error(err)}
    const withDeck=cardGameIsDefault()&&universe.phase==='regular';
    const rundown=saturdayRundownHTML(withDeck);
    const deckLink=withDeck?'':'<button type="button" data-card-dynasty-tab="deckroom">Playbook</button>';
    const handoff=weekHandoff();
    const wasOpen=!!old?.querySelector('[data-coaching-controls]')?.open;
    const quickBar=quickSaturdayBarHTML(handoff,wasOpen);
    const payoffLine=installPayoffHTML();
    const movement=typeof notebookPeople==='function'?notebookHighlight(notebookPeople(selected())):'';
    const pinned=movement?`<button class="cpn-link nb-week" type="button" data-nb-week>${escH(movement)} ›</button>`:'';
    const shortcut=`<div id="cardDeskLink" class="card cpn-shortcut">${deckLink}${packs?`<button type="button" data-card-dynasty-tab="collection">${packs} unopened pack${packs===1?'':'s'}</button>`:''}${quickBar}${rundown}${pinned}${payoffLine}${wonLine}${tipLine}</div>`;
    if(old)old.outerHTML=shortcut;else dash.insertAdjacentHTML('beforeend',shortcut);
    bindWeekActions(dash.querySelector('#cardDeskLink'),handoff);
    const weeklyPin=dash.querySelector('[data-nb-week]');
    if(weeklyPin)weeklyPin.onclick=()=>globalThis.DynastyNotebook?.pinned();
    try{
      if(cardGameIsDefault()){
        const desk=dash.querySelector(':scope > .command-center');
        const feature=dash.querySelector(':scope > #broadcastFeature');
        const link=dash.querySelector('#cardDeskLink');
        const anchor=desk;
        if(anchor&&feature&&anchor.nextElementSibling!==feature)anchor.after(feature);
        // Keep the weekly action ahead of the shortcut so it fits on the first phone screen.
        const focus=desk?.querySelector(':scope > #weeklyDeskFocus');
        if(focus&&link&&focus.nextElementSibling!==link)focus.after(link);
        else if(!focus&&desk&&link&&desk.firstElementChild!==link)desk.prepend(link);
        else if(!desk&&feature&&link&&feature.nextElementSibling!==link)feature.after(link);
      }
    }catch(err){console.error(err)}
    try{labelNextButton()}catch(err){console.error(err)}
    try{paintMatchupCards()}catch(err){console.error(err)}
    // Postseason with the card default off: offer the coached game beside the briefing's primary "Next" button.
    try{const adv=document.querySelector('#hubAdvance'),btn=document.querySelector('#cardHubCoach'),g=!cardGameIsDefault()&&POST_PHASES.includes(universe.phase)&&!universe.callSheet.activeBattle?currentCardGame():null,label=g&&!cardGameBlocker()?`Coach the ${g.label} with Cards`:null;
      if(!label||!adv)btn?.remove();else if(btn)btn.textContent=label;else adv.insertAdjacentHTML('afterend',`<button type="button" id="cardHubCoach" class="${escH(adv.className)}" data-coach-cards style="margin-left:8px">${escH(label)}</button>`)}catch(err){console.error(err)}
    injectCardProgramStyles();
  }
  function injectCardProgramStyles(){
    if(document.getElementById('cardProgramStyles'))return;
    const st=document.createElement('style');st.id='cardProgramStyles';st.textContent=`
.cs-package,.cpn-craft{border-top:1px solid var(--cs-line);padding:14px 0}
.cs-package h4,.cpn-craft h4{margin:0;font-size:var(--fs-4);color:var(--cs-gold)}
.cpn .cs-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(215px,100%),1fr));gap:10px}
.cs-pair label{display:flex;flex-direction:column;gap:5px;min-width:0;font-size:var(--fs-2);font-weight:600;color:var(--cs-soft)}
.cs-pair select{color:var(--cs-text);background:var(--cs-panel);border:1px solid var(--cs-line-strong);border-radius:7px;padding:8px;min-height:44px;width:100%;min-width:0;font-size:var(--fs-3)}
.cpn-craft small{display:block;line-height:1.5;font-size:var(--fs-2);color:var(--cs-soft);margin:6px 0}
.cpn-craft button{min-height:44px}
.cpn-craft summary{cursor:pointer;min-height:44px;display:flex;align-items:center;text-decoration:underline;color:var(--cs-gold)}
.cpn{padding:clamp(16px,3vw,32px);border-radius:14px;background:var(--cs-page);color:var(--cs-text);border:1px solid var(--cs-line)}
.cpn h2{font-size:clamp(26px,4vw,40px);margin:4px 0;color:var(--cs-text);line-height:1.1}.cpn .eyebrow{color:var(--cs-gold);letter-spacing:.06em;font-size:var(--fs-1)}
.cpn h3{margin:22px 0 8px;font-size:var(--fs-4);color:var(--cs-text)}.cpn-intro{margin:5px 0 12px;color:var(--cs-text)}.cpn-actions,.cpn-shortcut{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.cpn-shortcut{padding:10px 14px}.cpn-rundown{flex-basis:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:4px 0 2px}.cpn-rundown-cell{background:rgba(255,255,255,.05);border:1px solid var(--cs-line-strong);border-radius:9px;padding:8px 10px;display:grid;gap:2px;min-width:0}.cpn-rundown-cell span{font-size:var(--fs-1);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-soft)}.cpn-rundown-cell b{font-size:var(--fs-2);color:var(--cs-text);overflow-wrap:anywhere}.cpn-rundown-cell .cpn-link{margin:2px 0 0;min-height:44px;text-align:left}@media(max-width:720px){.cpn-rundown{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:359px){.cpn-rundown{grid-template-columns:1fr}}
.cpn-quick-week{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:8px;margin-top:2px;border-top:1px solid var(--cs-line)}
.cpn-quick-label{font-size:var(--fs-1);font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--cs-gold)}
.cpn-quick-ok{font-size:var(--fs-2);color:var(--cs-good);font-weight:600}
.cpn-quick-btn{min-height:44px;padding:6px 12px;border-radius:8px;border:1px solid var(--cs-line-strong);background:var(--cs-panel);color:var(--cs-text);font-size:var(--fs-2);font-weight:600;cursor:pointer}
.cpn-quick-btn:hover{border-color:#e3b04b}
.cpn-quick-go{margin-left:auto;min-height:44px;font-size:var(--fs-2)}
@media(max-width:600px){.cpn-quick-go{margin-left:0}}.cpn-last-card{margin:0;flex:1 1 260px;color:var(--cs-text)}.cpn-last-card span{color:var(--cs-mute)}.cpn-last-card b{color:var(--cs-text)}.cpn-actions{margin:8px 0 16px}.cpn-actions button:disabled{opacity:.55;cursor:not-allowed}
.cpn-faces,.cpn .cs-ring{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,166px),1fr));gap:16px;padding:12px 8px 6px 0}
.cpn-fold,.cpn-pile,.cpn-albums{border-top:1px solid var(--cs-line-strong);padding:4px 0}.cpn .cpn-fold:first-of-type{margin-top:20px}.cpn details summary{cursor:pointer;font-weight:600;padding:12px 0;min-height:44px}.cpn .cpn-league{margin-top:22px}.cpn .cpn-album{display:grid;grid-template-columns:150px 40px minmax(0,1fr) auto;gap:4px 12px;align-items:center;margin:0;padding:2px 0;border-top:1px solid var(--cs-line)}@media(max-width:600px){.cpn .cpn-album{grid-template-columns:minmax(0,1fr) auto auto;padding:8px 0}.cpn .cpn-album>span:nth-of-type(2){grid-column:1/-1;grid-row:2}}.cpn .cs-face{min-width:0;overflow-wrap:anywhere}
.cpn-connections{margin:16px 0}.cpn-connections h4{margin:0 0 8px;color:var(--cs-text)}.cpn-bridge-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px}.cpn-bridge-grid article{background:rgba(255,255,255,.06);border:1px solid var(--cs-line-strong);border-radius:10px;padding:12px}.cpn-bridge-grid p{font-size:var(--fs-2);line-height:1.5;color:var(--cs-soft);margin:6px 0}.cpn-link{min-height:44px;margin:4px 8px 0 0;padding:6px 0;background:none;border:0;color:var(--cs-gold);text-decoration:underline;font:inherit;font-size:var(--fs-2);cursor:pointer}.cpn-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:12px}
.cpn-btn{background:#ffd34d;color:var(--cs-dark);border:0;border-radius:999px;padding:8px 14px;font-weight:800;cursor:pointer}
.cpn-badge{display:inline-block;margin-left:4px;padding:1px 6px;border-radius:999px;border:1px solid #8a7432;background:#ffd34d1f;color:var(--cs-gold);font:600 var(--fs-1)/1.3 sans-serif;letter-spacing:.06em;text-transform:uppercase}
.cpn-btn:focus-visible,#cardSettings :focus-visible{outline:3px solid #9fe3ff;outline-offset:2px}
.cpn-film-prep{padding:12px 14px;margin:12px 0 16px;border:1px solid #6b603d;border-radius:10px;background:#e7c76b12}.cpn-film-prep h3{margin:0 0 6px;font-size:var(--fs-4)}.cpn-film-prep p{margin:5px 0 8px;line-height:1.45}.cpn-film-prep button{min-height:44px}
.cpn-what-if{padding:6px 10px;border:1px solid var(--cs-line-strong);border-radius:8px;margin-top:8px}.cpn-what-if summary{cursor:pointer;min-height:40px;line-height:1.3;padding:9px 2px;font-weight:600}.cpn-what-if details{border-top:1px solid #65758266}.cpn-what-if p{margin:2px 0 8px}
.cpn-turning-film{scroll-margin-top:60px}.cpn-turning-film ul{padding-inline-start:20px}.cpn-turning-film li+li{margin-top:10px}.cpn-film-actions{display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap}.cpn-practice-result:empty{margin:0}
.cpn-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin:12px 0}
.cpn-stats div{background:rgba(255,255,255,.06);border-radius:10px;padding:8px 10px}
.cpn-stats span{display:block;font-size:var(--fs-1);color:var(--cs-soft)}.cpn-stats b{font-size:var(--fs-4)}
.cpn-feed{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:4px}
.cpn-news{padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.05);font-size:var(--fs-2)}
.cpn-news span{font-weight:600}.cpn-wk{color:var(--cs-mute);font-size:var(--fs-1);margin-right:4px}.cpn-news em{font-style:normal;font-size:var(--fs-1);text-transform:uppercase;letter-spacing:.06em;margin-left:4px}
.cpn-news.rare{border-color:#4da3ff}.cpn-news.rare em{color:var(--cs-soft)}
.cpn-news.legendary{border-color:#ffb81c;background:linear-gradient(90deg,rgba(255,184,28,.22),rgba(255,255,255,.04))}.cpn-news.legendary em{color:var(--cs-gold)}
.cpn-combos{margin:14px 0 6px;padding:12px 14px;border:1px solid var(--cs-line-strong);border-radius:10px;background:rgba(255,255,255,.04)}.cpn-combos h3{margin:0 0 8px;font-size:var(--fs-3)}
.cpn-combo-row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}.cpn-combo-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;border:1px solid #8a7432;background:#ffd34d1a;color:var(--cs-gold);font:600 var(--fs-1)/1.2 sans-serif}
.cpn-news.evolve{border-color:#b26bff}
.cpn .muted{color:var(--cs-soft)}.cpn-foot{margin:10px 0 0;font-size:var(--fs-1)}
@media(max-width:720px){.cpn .eyebrow,.cpn .cpn-stats span,.cpn .cpn-foot,.cs-mini small,.cs-mini em,.cs-coach small{font-size:var(--fs-1)!important}}
#cardSettings{position:fixed;inset:0;z-index:2147482000;background:rgba(4,6,14,.72);display:flex;align-items:center;justify-content:center;padding:16px}
#cardSettings .cps{background:var(--cs-page);color:var(--cs-text);border:1px solid var(--cs-line);border-radius:16px;max-width:560px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:20px}
#cardSettings h2{margin:0 0 4px;color:var(--cs-text)}#cardSettings fieldset{border:0;margin:14px 0 0;padding:0}
#cardSettings legend{font-weight:800;margin-bottom:6px;color:var(--cs-gold);font-size:var(--fs-1);letter-spacing:.06em;text-transform:uppercase}
#cardSettings label.opt{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.05);margin-bottom:6px;cursor:pointer}
#cardSettings label.opt small{display:block;color:var(--cs-soft)}
#cardSettings .seg{display:flex;gap:6px;flex-wrap:wrap}#cardSettings .seg label.opt{flex:1;min-width:110px;margin:0}
#cardSettings .cps-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
#cardSettings .cps-actions button{border-radius:999px;padding:9px 16px;font-weight:800;cursor:pointer;border:1px solid var(--cs-line-strong);background:transparent;color:var(--cs-text)}
#cardSettings .cps-actions button.go{background:#ffd34d;color:var(--cs-dark);border-color:#ffd34d}
@media (prefers-reduced-motion:no-preference){.cpn-news.legendary{animation:cpnGlow 2.4s ease-in-out infinite alternate}@keyframes cpnGlow{to{box-shadow:0 0 14px rgba(255,184,28,.45)}}}`;
    document.head.appendChild(st);
  }
  let settingsReturn=null;
  function openCardSettings(){
    if(!universe||!selected())return;
    closeCardSettings(false);const s=cardMeta().settings;settingsReturn=document.activeElement;
    const radio=(name,val,label,sub,checked)=>`<label class="opt"><input type="radio" name="${name}" value="${val}"${checked?' checked':''}><span>${escH(label)}${sub?`<small>${escH(sub)}</small>`:''}</span></label>`;
    const box=(name,label,sub,checked)=>`<label class="opt"><input type="checkbox" name="${escH(name)}"${checked?' checked':''}><span>${escH(label)}${sub?`<small>${escH(sub)}</small>`:''}</span></label>`;
    const headset=CS.battle.headsetSettings(s.headset);
    const el=document.createElement('div');el.id='cardSettings';
    el.innerHTML=`<form class="cps" role="dialog" aria-modal="true" aria-labelledby="cpsTitle">
      <h2 id="cpsTitle">Card Settings</h2><p class="muted" style="margin:0;color:var(--cs-soft)">Saved with this dynasty.</p>
      <fieldset><legend>How much you call</legend>${MODES.map(m=>radio('mode',m[0],m[1],m[2],s.mode===m[0])).join('')}</fieldset>
      <fieldset><legend>You coach</legend><div class="seg">${CONTROLS.map(c=>radio('control',c[0],c[1],'',s.control===c[0])).join('')}</div></fieldset>
      <fieldset><legend>Key Moments headset</legend>${CS.battle.HEADSET_RULES.map(({id,label})=>box('headset:'+id,label,'',headset[id])).join('')}</fieldset>
      <fieldset><legend>Game feel</legend><div class="seg">${box('fast','Fast animations','',s.fast)}${box('sound','Sound','',globalThis.DynastySound?.enabled??s.sound!==false)}</div></fieldset>
      <fieldset><legend>Dynasty connections</legend>${INTEGRATIONS.map(x=>box('int:'+x.id,x.label,x.about,integrationOn(x))).join('')}</fieldset>
      <div class="cps-actions"><button type="button" data-cps-cancel>Cancel</button><button type="submit" class="go">Save</button></div></form>`;
    document.body.appendChild(el);injectCardProgramStyles();
    const form=el.querySelector('form');
    form.addEventListener('submit',e=>{e.preventDefault();
      const f=new FormData(form),meta=cardMeta();
      meta.settings.mode=f.get('mode')||meta.settings.mode;meta.settings.control=f.get('control')||meta.settings.control;
      meta.settings.headset=Object.fromEntries(CS.battle.HEADSET_RULES.map(({id})=>[id,f.has('headset:'+id)]));
      meta.settings.fast=f.has('fast');meta.settings.sound=f.has('sound');
      globalThis.DynastySound?.setEnabled(meta.settings.sound);
      for(const x of INTEGRATIONS)meta.settings.integrations[x.id]=f.has('int:'+x.id);
      try{autosaveAfter('game')}catch(err){console.error(err)}
      closeCardSettings(false);try{applyCardMode()}catch(err){}paintCardProgram();document.querySelector('#cardProgram [data-card-settings]')?.focus();try{setStatus('Card settings saved.')}catch(err){}
    });
    el.querySelector('[data-cps-cancel]').addEventListener('click',()=>closeCardSettings(true));
    el.addEventListener('click',e=>{if(e.target===el)closeCardSettings(true)});
    el.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();closeCardSettings(true)}
      if(e.key==='Tab'){const f=[...form.querySelectorAll('input,button')],first=f[0],last=f[f.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
    });
    form.querySelector('input:checked,input')?.focus();
  }
  function closeCardSettings(restore){
    const el=document.getElementById('cardSettings');if(!el)return;el.remove();
    if(restore&&settingsReturn?.isConnected)settingsReturn.focus();settingsReturn=null;
  }

  // ---------------------------------------------------------------- every player has a card
  // The player page shows his battle card: the role he plays in the card game, his archetype ability, the seven
  // grades the duels use, his conditions, and his card career (duels won and lost, highlight plays).
  const ROLE_NAMES={QB:'Quarterback',RB:'Running back',X:'X receiver',Z:'Z receiver',SLOT:'Slot',TE:'Tight end',LT:'Left tackle',LG:'Left guard',C:'Center',RG:'Right guard',RT:'Right tackle',
    RUSH:'Rush end',SET:'Set end',NT:'Nose tackle',DT3:'3-technique',MIKE:'Mike linebacker',WILL:'Will linebacker',FCB:'Field corner',BCB:'Boundary corner',NICKEL:'Nickel',FS:'Free safety',BOXS:'Box safety'};
  function battleRoleOf(p,t){
    const AD=CS.adapter;if(!AD)return null;let best=null;
    for(const [role,slot] of Object.entries(AD.ROLE_MAP)){const i=(t?.roleDepth?.[slot]||[]).indexOf(p.id);if(i>=0&&(!best||i<best.depth))best={role,depth:i}}
    if(best)return best;
    const role=Object.keys(AD.ROLE_MAP).find(r=>(AD.POS_FALLBACK[r]||[])[0]===p.pos)||Object.keys(AD.ROLE_MAP).find(r=>(AD.POS_FALLBACK[r]||[]).includes(p.pos));
    return role?{role,depth:null}:null;
  }
  function duelsForRole(role){
    const D=CS.data,labels=new Map();if(!D)return[];
    for(const pl of Object.values(D.PLAYS).concat(Object.values(D.CALLS||{}))){if(pl.signature||pl.evolvedFrom)continue;
      for(const d of Object.values(pl.duels||{}))if((d.off||[]).includes(role)||(d.def||[]).includes(role))labels.set(d.label,(labels.get(d.label)||0)+1)}
    return[...labels.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);
  }
  // Use the same final definition as game day, without registering a prospect's card in the catalog.
  function signatureStory({spec,projection,status='',archived=false,ownTeam=false,teamColors}){
    if(!spec){
      if(!projection?.role||!universe.callSheet)return'';
      spec=CS.signatures.specFor(projection);
    }
    if(!spec.role||!spec.template||!['string','number'].includes(typeof spec.playerId))return'';
    const {def,kind}=CS.signatures.describe(spec);
    const flags={qbRead:'QB read',protect:'protection',run:'run',separation:'separation',release:'release'};
    const defensive=spec.side==='def';
    const effect=def.effects?.map(e=>{
      const target=defensive&&e.flag==='protect'?'pass protection':flags[e.flag]||e.flag;
      return `+${e.v} ${defensive?'against the offense’s':'on'} ${target}${e.duel?(' '+({G:'Gate',K:'Key',F:'Finish'}[e.duel]||e.duel)):''} duels`;
    }).join(' · ');
    const line=kind==='play'?(def.pass?`A deep pass to the ${ROLE_NAMES[def.target]?.toLowerCase()||def.target}.`:`A designed run for the ${ROLE_NAMES[def.carrier]?.toLowerCase()||def.carrier}.`):
      `${kind==='call'?'Defensive call':spec.side==='off'?'Offensive tactic':'Defensive tactic'}${effect?' · '+effect:''}.`;
    const how=!status?(CS.signatures.breakoutGoal?.()||'A breakout at this role can earn it.'):archived?'':status==='In collection'?(ownTeam?'Select it under Build Deck → Signatures to put it in your deck.':'Stored, not in the game deck.'):'Only playable with him on the field at '+(ROLE_NAMES[spec.role]?.toLowerCase()||spec.role)+'.';
    const earned=status&&spec.earned?`Earned: ${spec.earned}${spec.season?' · '+spec.season:''}.`:'';
    const art=status?CS.playbookUI?.signatureIllustrationHTML?.(spec,teamColors):'';
    return `${art||''}<aside class="cs-signature-story"><small>${escH(status||'Possible signature')}</small><strong>${escH(def.name)}</strong><p>${escH(line)}</p>${def.matchupText?`<p class="cs-signature-matchup">${escH(def.matchupText)}</p>`:''}${earned||how?`<p>${escH([earned,how].filter(Boolean).join(' '))}</p>`:''}${status?provenanceHTML(spec):''}</aside>`;
  }
  function provenanceHTML(spec){
    if(!spec)return'';
    const history=CS.signatures.cardHistory(spec.provenance);
    if(!history.length&&spec.earned)history.push([spec.season,spec.earned].filter(Boolean).join(' · '));
    if(spec.year&&spec.exit)history.push(`${spec.year} · ${spec.exit}.`);
    if(!history.length)return'';
    return `<details class="cs-card-history"><summary>Card history</summary><ul>${history.map(line=>`<li>${escH(line)}</li>`).join('')}</ul></details>`;
  }
  function signingLine(p){
    const r=recruitmentOf(p);if(!r?.season||r.schoolId==null)return'';
    const school=teamById(r.schoolId);if(!school)return'';
    const stars=Number(r.stars);return `Signed with ${school.name} · ${r.season}${Number.isInteger(stars)&&stars>=1&&stars<=5?` · ${stars}-star recruit`:''}.`;
  }
  function cardCareerHTML(c){
    const pct=c&&c.w+c.l?Math.round(c.w*100/(c.w+c.l)):null;
    return c?`<div class="cs-pcard-career"><div><span>Duels</span><b>${c.w}–${c.l}</b>${pct==null?'':`<small>${pct}% won</small>`}</div><div><span>Highlight plays</span><b>${c.big}</b></div><div><span>Card games</span><b>${c.games}</b></div></div>`:'';
  }
  function alumniCardHTML(p){
    const cs=universe.callSheet;if(!cs)return'';
    const school=universe.teams.find(t=>t.name===p.lastTeam),lastBook=school?savedBookFor(school):null;
    let honor=null;
    for(const book of new Set([lastBook,cs.playbook,...Object.values(cs.ai||{})])){
      honor=book?.ringOfHonor?.find(x=>String(x.playerId)===String(p.id));if(honor)break;
    }
    const career=cleanCardCareer(honor?.cardCareer)||cleanCardCareer(cs.players?.[p.id]);
    if(!honor&&!career)return'';
    const signed=signingLine(p),end=[p.lastTeam,p.exitReason,p.retiredYear].filter(Boolean).join(' · ');
    return `<section id="alumniBattleCard" class="cs-alumni" aria-label="Alumni career card"><span class="eyebrow">${honor?'Ring of Honor':'Card career'}</span><h3>${escH(p.name)}</h3><p>${escH(end)}</p>${signed?`<p>${escH(signed)}</p>`:''}${honor?signatureStory({spec:honor,status:'Retired signature',archived:true,teamColors:honor.colors||[school?.primary,school?.secondary]}):''}${cardCareerHTML(career)||'<p>Card duel totals were not recorded.</p>'}</section>`;
  }
  function profileCard(hit){
    if(!hit||hit.portal)return'';
    return hit.active?playerCardHTML(hit.p,hit.team):alumniCardHTML(hit.p);
  }
  function playerCardHTML(p,t){
    const AD=CS.adapter,D=CS.data;if(!AD||!D)return'';
    const r=battleRoleOf(p,t)||{role:null,depth:null};
    const bp=AD.toBattlePlayer(p,r.role),cs=universe.callSheet,career=cs?.players?.[String(p.id)];
    const ownerBook=savedBookFor(t),sig=cardOf(p,t);
    const status=sig?(ownerBook.signatures?.includes(sig)?'In deck':'In collection'):'';
    const signed=signingLine(p);
    const strong=new Set(D.STYLE_TRAITS[bp.archetype]||[]),ability=D.SIGNATURES[bp.archetype]?.text||'';
    const depth=r.depth===0?'Starter':r.depth!=null?`No. ${r.depth+1} on the depth chart`:'Not on the depth chart';
    const development=t.id===selected()?.id?CS.program.developmentImpact(p,r.role,cs?.playbook):null;
    const duels=duelsForRole(r.role);
    const when={late:'4th quarter',money:'3rd & 4th down',any:'every snap'};
    const stamp=peopleOn()?developmentStamp(p,t,bp.ovr):null,nemesis=peopleOn()&&selected()&&t.id!==selected().id&&isNemesis(p,t,selected());
    return`<section class="cs-pcard${sig?' sig':''}" id="playerBattleCard" aria-label="Battle card">
      <div class="cs-pcard-face" style="--tc:${escH(t?.primary||'#2a3550')};--tc2:${escH(t?.secondary||'#e8e2d0')}">
        <div class="cs-pcard-top"><span class="cs-pcard-ovr">${bp.ovr}</span><span class="cs-pcard-num">#${escH(bp.number)}</span></div>
        ${portraitTag(p,112,'card')}
        <strong>${escH(p.name)}</strong><span>${escH(roleLabel(r.role,p))}</span><em>${escH(bp.archetype||'')}</em>
        ${sig?'<b class="cs-pcard-badge">SIGNATURE CARD</b>':''}
      </div>
      <div class="cs-pcard-body">
        <span class="eyebrow">BATTLE CARD</span>
        <h3>${escH(roleLabel(r.role,p))} · ${escH(depth)}</h3>
        ${ability?`<p class="cs-pcard-ability"><b>${escH(bp.archetype)}:</b> ${escH(ability)}</p>`:''}
        ${signatureStory({spec:sig,projection:bp,status,ownTeam:t.id===selected()?.id,teamColors:[t.primary,t.secondary]})}
        ${signed?`<p class="cs-pcard-note">${escH(signed)}</p>`:''}
        ${development?`<p class="cs-pcard-note"><b>${escH(development.phase)} ${development.year}: ${escH(development.trait)} +${development.gain}</b>${development.plays.length?` · Helps ${escH(development.plays.join(', '))}`:' · Applied through his current battle traits'}. No extra bonus is stacked.</p>`:''}
        ${stamp?`<p class="cs-pcard-note"><b>Development stamp: card OVR ${stamp.was} → ${stamp.now}</b> since the ${stamp.year} season ended.</p>`:''}
        ${nemesis?`<p class="cs-pcard-note"><b>NEMESIS:</b> he had you in his final five and chose ${escH(t.name)}. He plays up against you on 3rd and 4th down.</p>`:''}
        ${duels.length?`<p class="cs-pcard-duels">Fights in: ${duels.map(x=>`<span>${escH(x)}</span>`).join('')}</p>`:''}
        <div class="cs-pcard-traits">${D.TRAITS.map(k=>`<div class="${strong.has(k)?'key':''}"><span>${k==='iq'?'IQ':escH(k)}</span><i style="--v:${Math.max(0,Math.min(100,bp.traits[k]))}%"></i><b>${Math.round(bp.traits[k]/10)}</b></div>`).join('')}</div>
        ${bp.cond.length?`<div class="cs-pcard-cond">${bp.cond.map(c=>`<span class="${c.v>0?'up':'down'}">${c.v>0?'+1':'−1'} ${escH(c.src)} <small>${when[c.when]}</small></span>`).join('')}</div>`:''}
        ${cardCareerHTML(cleanCardCareer(career))||'<p class="cs-pcard-note muted">No card games yet. His duels are counted once he plays one.</p>'}
        <p class="cs-pcard-note muted">Duel grades are his ratings ÷ 10 (key traits in gold). Conditions come from his health, wear, composure, morale and position.</p>
      </div></section>`;
  }
  function injectPlayerCardStyles(){
    if(document.getElementById('cardPlayerStyles'))return;
    CS.playbookUI?.injectFaceCSS?.();
    const st=document.createElement('style');st.id='cardPlayerStyles';st.textContent=`
.cs-pcard{display:grid;grid-template-columns:180px minmax(0,1fr);gap:16px;margin:0 0 16px;padding:14px;border-radius:14px;background:var(--cs-panel);color:var(--cs-text);border:1px solid var(--cs-line-strong)}
.cs-signature-story,.cs-alumni{min-width:0;overflow-wrap:anywhere}.cs-signature-story{background:var(--cs-raised);color:var(--cs-text);padding:9px 12px;margin:8px 0;border-radius:8px}.cs-signature-story small,.cs-signature-story strong{display:block}.cs-signature-story small,.cs-alumni .eyebrow{color:var(--cs-gold);font-weight:600}.cs-signature-story p,.cs-alumni p{font-size:var(--fs-2);line-height:1.4;margin:3px 0}.cs-alumni{background:var(--cs-panel);color:var(--cs-text);border:1px solid #625234;border-radius:12px;padding:16px;margin-bottom:14px}.cs-alumni h3{margin:4px 0;color:var(--cs-text)}
:is(.cs-pcard-body,.cs-alumni)>.cs-signature-illustration{height:76px;margin-top:8px;border:1px solid #8b7445;border-radius:6px}
.cs-pcard.sig{border-color:#ffd34d;box-shadow:0 0 0 1px #ffd34d,0 0 24px rgba(255,211,77,.2)}
.cs-pcard-face{position:relative;border-radius:12px;padding:10px;background:linear-gradient(170deg,var(--tc),#0b0f1c 82%);border:2px solid var(--tc2);display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px}
.cs-pcard.sig .cs-pcard-face{border-color:#ffd34d}
.cs-pcard-face canvas{width:112px;height:112px;border-radius:10px}
.cs-pcard-top{align-self:stretch;display:flex;justify-content:space-between;align-items:center}
.cs-pcard-ovr{font:800 var(--fs-5) 'Barlow Condensed',Impact,system-ui;color:var(--cs-text);text-shadow:0 2px 0 rgba(0,0,0,.5)}
.cs-pcard-num{font:800 var(--fs-3) 'Barlow Condensed',Impact,system-ui;background:rgba(0,0,0,.45);padding:2px 7px;border-radius:6px}
.cs-pcard-face strong{font:800 var(--fs-4) 'Barlow Condensed',Impact,system-ui;margin-top:4px;color:var(--cs-text)}
.cs-pcard-face span{font-size:var(--fs-1);color:var(--cs-text)}.cs-pcard-face em{font-style:normal;font-size:var(--fs-1);color:var(--cs-gold);font-weight:600}
.cs-pcard-badge{margin-top:6px;font-size:var(--fs-1);letter-spacing:.06em;background:#ffd34d;color:var(--cs-dark);padding:3px 8px;border-radius:999px}
.cs-pcard-body h3{margin:2px 0 6px;color:var(--cs-text);font-size:var(--fs-4)}.cs-pcard-body .eyebrow{color:var(--cs-soft);letter-spacing:.06em;font-size:var(--fs-1)}
.cs-pcard-ability{margin:0 0 8px;font-size:var(--fs-2);color:var(--cs-text)}.cs-pcard-ability b{color:var(--cs-gold)}
.cs-pcard-duels{margin:0 0 8px;font-size:var(--fs-1);color:var(--cs-soft)}.cs-pcard-duels span{display:inline-block;margin:2px 4px 0 0;padding:2px 8px;border-radius:999px;background:rgba(63,193,255,.14);color:var(--cs-text)}
.cs-pcard-traits{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:4px 14px}
.cs-pcard-traits div{display:grid;grid-template-columns:86px 1fr 22px;gap:6px;align-items:center;font-size:var(--fs-1);text-transform:capitalize;color:var(--cs-text)}
.cs-pcard-traits div.key span{color:var(--cs-gold);font-weight:600}
.cs-pcard-traits i{height:6px;border-radius:3px;background:rgba(255,255,255,.12);position:relative;overflow:hidden}
.cs-pcard-traits i::after{content:'';position:absolute;inset:0;width:var(--v);background:linear-gradient(90deg,#3fc1ff,#7dffb0)}
.cs-rcard .cs-pcard-traits i::before{content:'';position:absolute;top:0;bottom:0;left:var(--lo);width:calc(var(--v) - var(--lo));background:repeating-linear-gradient(90deg,rgba(255,255,255,.55) 0 3px,transparent 3px 6px);z-index:1}
.cs-rcard .cs-pcard-traits i::after{width:var(--lo)}
.cs-rcard .cs-pcard-traits div{grid-template-columns:86px 1fr 46px}.cs-rcard .cs-pcard-traits b{white-space:nowrap}
.cs-rcard .cs-pcard-face{background:linear-gradient(170deg,#3a2f6b,#0b0f1c 82%);border-style:dashed}
.cs-pcard-traits b{text-align:right;color:var(--cs-text)}
.cs-pcard-cond{margin-top:8px;display:flex;flex-wrap:wrap;gap:4px}
.cs-pcard-cond span{font-size:var(--fs-1);padding:3px 8px;border-radius:6px;background:rgba(255,90,90,.15);color:var(--cs-bad)}.cs-pcard-cond span.up{background:rgba(61,255,134,.13);color:var(--cs-good)}
.cs-pcard-cond small{opacity:.75}
.cs-pcard-career{margin-top:10px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.cs-pcard-career div{background:rgba(255,255,255,.06);border-radius:10px;padding:7px 10px}.cs-pcard-career span{display:block;font-size:var(--fs-1);color:var(--cs-soft)}
.cs-pcard-career b{font-size:var(--fs-4);color:var(--cs-text)}.cs-pcard-career small{display:block;font-size:var(--fs-1);color:var(--cs-good)}
.cs-pcard-career p{grid-column:1/-1;margin:0}.cs-pcard .muted{color:var(--cs-soft)}.cs-pcard-note{font-size:var(--fs-1);margin:8px 0 0}
@media (max-width:640px){.cs-pcard{grid-template-columns:minmax(0,1fr)}.cs-pcard-face{max-width:220px;justify-self:center;width:100%}}`;
    document.head.appendChild(st);
  }
  if(typeof showPlayerProfile==='function'){
    const showPlayerProfileBase=showPlayerProfile;
    showPlayerProfile=function showPlayerProfileWithCard(id){
      const add=()=>{try{
        if(typeof document==='undefined'||typeof document.getElementById!=='function')return;
        const hit=findPlayer(id),host=$('#playerDialogBody');if(!hit||!host||host.querySelector('#playerBattleCard,#alumniBattleCard'))return;
        const html=profileCard(hit);if(!html)return;
        injectPlayerCardStyles();host.insertAdjacentHTML('afterbegin',html);if(hit.active)paintPortraits(host.querySelector('#playerBattleCard'));
      }catch(err){console.error(err)}};
      const out=showPlayerProfileBase(id);
      if(out&&typeof out.then==='function')return out.then(v=>{add();return v});
      add();return out;
    };
  }

  // ---------------------------------------------------------------- the weekly newsletter
  // Dynasty Lab's newsletter gets a Call Sheet section for the week: your card moments and the packs your
  // opponents opened. Read-only over the card save.
  if(typeof renderNewsletter==='function'){
    const renderNewsletterBase=renderNewsletter;
    renderNewsletter=function renderNewsletterWithCards(...args){
      const out=renderNewsletterBase.apply(this,args);
      try{
        const cs=universe?.callSheet,body=typeof document!=='undefined'&&typeof document.getElementById==='function'?$('#newsletterBody'):null;
        if(cs&&body&&!body.querySelector('#newsCallSheet')){
          const [season,week]=String($('#newsWeek')?.value||'').split('|').map(Number);
          const moments=(cs.moments||[]).filter(m=>m.year===season&&m.week===week);
          const pulls=(cs.newsLog||[]).filter(n=>n.year===season&&n.week===week);
          if(moments.length||pulls.length)body.insertAdjacentHTML('beforeend',`<div class="card" id="newsCallSheet"><div class="eyebrow">CALL SHEET</div><h3>Card battle notes</h3>
            ${moments.map(m=>`<div class="news-item"><div class="${m.kind==='pog'?'strong':''}">${escH(m.text)}</div>${m.playerId?`<button type="button" class="linkish" data-player="${escH(m.playerId)}">Battle card</button>`:''}</div>`).join('')}
            ${pulls.length?`<div class="news-item"><div class="strong">Opponents' packs</div><div class="compact muted">${pulls.map(n=>`${escH(n.team)} ${n.evolved?`evolved ${escH(cardName(n.evolved))}`:`pulled ${escH(cardName(n.card))}${n.rarity&&n.rarity!=='common'?` (${escH(n.rarity)})`:''}`}`).join(' · ')}</div></div>`:''}</div>`);
          try{attachPlayerLinks()}catch(err){}
        }
      }catch(err){console.error(err)}
      return out;
    };
    if(typeof TAB_RENDERERS==='object'&&TAB_RENDERERS)TAB_RENDERERS.newsletter=renderNewsletter;
  }

  // ---------------------------------------------------------------- recruit cards
  // A recruit's card shows what he would bring to the card game: his projected role and archetype ability, his
  // grades as scouted ranges (never the true values), how much of your playbook runs through his duels, and how
  // he compares with your current starter. Ranges narrow as your scouting confidence rises.
  // A prospect as your scouts see him: estimated traits widened by scouting confidence, and the card OVR range.
  function prospectEstimate(r,u){
    const AD=CS.adapter,D=CS.data;if(!AD||!D||!r||!u)return null;
    const role=Object.keys(AD.ROLE_MAP).find(x=>(AD.POS_FALLBACK[x]||[])[0]===r.pos)||Object.keys(AD.ROLE_MAP).find(x=>(AD.POS_FALLBACK[x]||[]).includes(r.pos));if(!role)return null;
    // Use the same domain ranges the recruiting board publishes. They estimate related traits,
    // so label a mobility read as mobility, never as a measured speed rating.
    const rows=scoutingDomainView(r,u,true).filter(x=>x.key!=='upside');
    const weights=new Map(scoutingDefs(r).map(([key,label,w])=>[key,w]));
    const byTrait={},low={},high={},est={},scout=Number(r.scout)||60;
    for(const trait of D.TRAITS){
      const best=rows.filter(x=>weights.get(x.key)?.[trait]>0)
        .sort((a,b)=>weights.get(b.key)[trait]-weights.get(a.key)[trait])[0];
      const range=best?[best.low,best.high]:[Math.max(20,scout-16),Math.min(99,scout+16)];
      if(best)byTrait[trait]={...best,weight:weights.get(best.key)[trait]};
      low[trait]=range[0];high[trait]=Math.min(99,range[1]);est[trait]=Math.round((low[trait]+high[trait])/2);
    }
    const conf=rows.length?avg(rows.map(x=>x.confidence)):0;
    const publicPlayer={id:r.id,name:r.name,pos:r.pos,style:r.style,portraitSeed:r.portraitSeed};
    const battle=traits=>AD.toBattlePlayer({...publicPlayer,...traits},role);
    const bp=battle(est),strong=new Set(D.STYLE_TRAITS[bp.archetype]||[]);
    return{role,conf,low,high,byTrait,domains:rows,bp,strong,lo:battle(low).ovr,hi:battle(high).ovr};
  }
  function branchForecast(pb,r,pe,lineup){
    if(!pb||!integrationOn(RECRUIT_LINK))return'';
    const EV=CS.evolution,options=[];
    for(const side of ['off','def'])for(const root of new Set([...pb[side].base,...pb[side].wrinkles].map(EV.rootOf))){
      if(pb.evolved?.[root])continue;
      for(const [branch] of EV.TREE[root]||[]){
        const n=EV.NEEDS[branch],scout=pe.byTrait[n.trait];
        if(CS.adapter.POS_FALLBACK[n.role]?.[0]!==r.pos||!scout||scout.weight<.5)continue;
        const starter=lineup[side][n.role],rating=Number(starter?.traits?.[n.trait]);
        const gate=n.grade*10,blocked=!Number.isFinite(rating)||rating<gate;
        const shot=scout.high>=gate;
        options.push({branch,n,scout,starter,rating,gate,blocked,shot});
      }
    }
    options.sort((a,b)=>Number(b.blocked&&b.shot)-Number(a.blocked&&a.shot)||Number(b.blocked)-Number(a.blocked)||b.scout.weight-a.scout.weight);
    if(!options.length)return'';
    const {branch,n,scout,starter,rating,gate,blocked,shot}=options[0];
    const current=starter?`${starter.name} has ${rating} ${n.trait}, ${blocked?'below':'meeting'} the ${gate} needed.`:`The ${n.label} requirement is ${gate}.`;
    const forecast=shot?'He could qualify at this spot after signing.':'His current projection falls short.';
    return `<p class="cs-pcard-note" data-branch-forecast><b>${escH(cardName(branch))} branch</b> · ${escH(current)} ${escH(scout.label)} scouting range ${scout.low}–${scout.high} (${escH(scoutingConfidenceLabel(scout.confidence).toLowerCase())} confidence). ${forecast} Confirm his ${escH(n.trait)} in camp.</p>`;

  }
  // One sentence comparing the prospect's possible signature with the deck you run now. Switching decks can change
  // it; the player's projection never does. A preview only: no card is granted until a breakout earns it.
  function prospectDeckFit(bp){
    if(!bp?.role||!universe?.callSheet||!CS.signatures?.deckFit)return null;
    const spec=CS.signatures.specFor(bp),pb=universe.callSheet.playbook;
    return CS.signatures.deckFit(spec,pb?.off||CS.data.DEFAULT_DECKS?.off);
  }
  function prospectDeckFitHTML(bp){
    const f=prospectDeckFit(bp);return f?`<p class="cs-pcard-note" data-deck-fit="${escH(f.fit)}"><b>With your current deck:</b> ${escH(f.text)}</p>`:'';
  }
  function prospectJobsHTML(r,pe){
    if(!integrationOn(RECRUIT_LINK))return '';
    const jobs=CS.program.prospectJobs(universe.callSheet?.playbook,r.pos,pe);
    if(!jobs.length)return '';
    const rows=jobs.map(j=>{
      const details=j.opposingPlay?`against ${j.opposingPlay} · contest “${j.label}”`:j.label;
      return `<li><b>${escH(j.name)}</b> · ${escH(ROLE_NAMES[j.role]||j.role)} · ${escH(details)}
        <br><small>Projected ${j.low}–${j.high}/99 for ${escH(j.traits.map(t=>t==='iq'?'IQ':t).join(' + '))}</small></li>`;
    }).join('');
    return `<div class="cs-pcard-note" data-prospect-jobs><b>Jobs in your playbook</b><ul>${rows}</ul></div>`;
  }
  // Give the scout report a camp assignment tied to an equipped call. These are trial roles, not depth changes.
  function prospectPlanHTML(r,pe){
    const pb=universe.callSheet?.playbook;if(!pb||!integrationOn(RECRUIT_LINK))return '';
    const {PLAYS,CALLS,OFF_ROLES}=CS.data;
    const scout=key=>pe.domains.find(domain=>domain.key===key);
    const favors=(strength,other)=>scout(strength)?.low>scout(other)?.high;
    const activePlays=[...pb.off.base,...pb.off.wrinkles].map(id=>PLAYS[id]).filter(play=>play&&!play.signature);
    let plan;
    if(r.pos==='TE'&&(pe.bp.archetype==='Inline Mauler'||favors('blocking','receiving'))){
      const play=activePlays.find(play=>play.duels?.G?.off?.includes('TE')&&(play.family==='run'||play.duels.G.protect));
      if(play)plan={id:'inline-tight-end',role:'Inline blocker',domain:'blocking',
        action:`Try him at inline tight end on ${play.name}. If you have a second tight end, pair them in 12 personnel.`};
    }else if(r.pos==='QB'&&(pe.strong.has('speed')||favors('mobility','accuracy'))){
      const play=activePlays.find(play=>(play.evolvedFrom||play.upgradeOf||play.id)==='read_option');
      if(play)plan={id:'option-quarterback',role:'Option quarterback',domain:'mobility',
        action:`Try him at quarterback in Lineup and compare his ${play.name} forecast with your current starter’s.`};
    }else if(r.pos==='WR'&&(pe.bp.archetype==='Vertical Glider'||favors('separation','hands'))){
      const play=activePlays.find(play=>play.family==='deep'&&OFF_ROLES[play.target]==='WR');
      if(play)plan={id:'deep-receiver',role:'Deep target',domain:'separation',
        action:`Try him at ${ROLE_NAMES[play.target]} in Lineup and target him on ${play.name}.`};
    }else if(r.pos==='EDGE'&&(['Pocket Wrecker','Speed Bender','Chaos Rusher'].includes(pe.bp.archetype)||favors('rush','discipline'))){
      const call=[...pb.def.base,...pb.def.wrinkles].map(id=>CALLS[id]).find(call=>call?.pressure>0&&call.counters.some(family=>family==='quick'||family==='deep'));
      if(call)plan={id:'rush-end',role:'Pass-rush end',domain:'rush',
        action:`Try him at rush end in Lineup, then evaluate him on ${call.name} in passing situations.`};
    }
    if(!plan)return '';
    const read=scout(plan.domain);
    if(!read)return '';
    const confidence=scoutingConfidenceLabel(read.confidence).toLowerCase();
    return `<p class="cs-pcard-note" data-prospect-plan="${plan.id}"><b>Camp role · ${escH(plan.role)}</b> ${escH(plan.action)}<br><small>Scouted ${escH(read.label)} ${read.low}–${read.high} · ${escH(confidence)} confidence</small></p>`;
  }
  function prospectChalkFitHTML(r,u){
    const pb=universe?.callSheet?.playbook,fit=recruitingFit(u,r);
    if(!pb||!fit?.plays?.length)return '';
    const deckIds=[...(pb.off?.base||[]),...(pb.off?.wrinkles||[]),...(pb.def?.base||[]),...(pb.def?.wrinkles||[])];
    const byName=new Map(deckIds.map(id=>[CS.packs.cardDef(id)?.name,id]).filter(([n])=>n));
    const chips=fit.plays.slice(0,3).map(name=>{
      const id=byName.get(name),def=id&&CS.packs.cardDef(id),svg=def?(CS.playbookUI?.diagramSVG(id,def)||''):'';
      return `<span class="cs-fit-chip">${svg}<b>${escH(name)}</b></span>`;
    }).join('');
    const grade=fit.bonus>=2?'A+ Scheme Fit':fit.bonus>=1?'Strong Fit':'Playbook Fit';
    const visiting=r.visit&&!r.committed&&Number(r.visitWeek)>=universe.week?`<span class="cs-visit-tag">★ Visiting Wk ${r.visitWeek}</span>`:'';
    return `<div class="cs-fit-plays"><div class="cs-fit-head"><span class="cs-fit-grade">${escH(grade)}${fit.bonus?` · +${fit.bonus}`:''}</span>${visiting}</div><div class="cs-fit-row">${chips}</div></div>`;
  }
  // The recruiting board's dossier: point at the card that lives in the full profile.
  function recruitDossierCardHTML(id){
    const r=universe?.recruits?.find(x=>String(x.id)===String(id)),u=selected();if(!r||!u||!pagesOn())return'';
    const pe=prospectEstimate(r,u);if(!pe)return'';
    const spec=CS.signatures.specFor(pe.bp),name=CS.signatures.describe(spec)?.def?.name,f=prospectDeckFit(pe.bp);
    return`<div class="rw-card-hint" id="rwCardHint"><span class="eyebrow">CARD PREVIEW · PROSPECT</span><p>${name?`Possible signature <b>${escH(name)}</b> after a breakout. `:''}${f?escH(f.text):''}</p>${prospectChalkFitHTML(r,u)}${prospectPlanHTML(r,pe)}${prospectJobsHTML(r,pe)}</div>`;
  }
  function recruitCardHTML(r,u){
    const AD=CS.adapter,D=CS.data;if(!AD||!D||!r||!u)return'';
    const pe=prospectEstimate(r,u);if(!pe)return'';const {role,conf,bp,strong,lo,hi}=pe;
    const offense=role in (D.OFF_ROLES||{}),pb=universe.callSheet?.playbook;
    const deck=offense&&pb?[...pb.off.base,...pb.off.wrinkles]:[],inPlay=id=>Object.values(D.PLAYS[id]?.duels||{}).some(d=>(d.off||[]).includes(role)||(d.def||[]).includes(role));
    const usage=offense?(deck.length?`In ${deck.filter(inPlay).length} of the ${deck.length} plays in your playbook`:''):(()=>{const all=Object.values(D.PLAYS).filter(p=>!p.signature&&!p.evolvedFrom);return`Fights in ${Math.round(all.filter(p=>inPlay(p.id)).length*100/Math.max(1,all.length))}% of the plays offenses run`})();
    const lineup=gameLineup(u).lineup,starter=lineup[offense?'off':'def'][role];
    const cmp=starter?(lo>starter.ovr?`Projects ahead of your starter ${starter.name} (${starter.ovr}) right away.`:hi<starter.ovr?`Behind your starter ${starter.name} (${starter.ovr}) for now; a development project.`:`Neck and neck with your starter ${starter.name} (${starter.ovr}).`):'You have no starter at this spot.';
    const ability=D.SIGNATURES[bp.archetype]?.text||'',duels=duelsForRole(role),fit=recruitingFit(u,r);
    return`<section class="cs-pcard cs-rcard" id="recruitBattleCard" aria-label="Recruit battle card">
      <div class="cs-pcard-face" style="--tc:${escH(u.primary||'#2a3550')};--tc2:${escH(u.secondary||'#e8e2d0')}">
        <div class="cs-pcard-top"><span class="cs-pcard-ovr">${lo===hi?lo:`${lo}–${hi}`}</span><span class="cs-pcard-num">${'★'.repeat(r.stars||0)}</span></div>
        ${portraitTag(r,112,'card','recruit')}
        <strong>${escH(r.name)}</strong><span>${escH(ROLE_NAMES[role]||role)}</span><em>${escH(bp.archetype||'')}</em>
        <b class="cs-pcard-badge">PROSPECT</b>
      </div>
      <div class="cs-pcard-body">
        <span class="eyebrow">PROSPECT CARD · SCOUTING ${Math.round(conf)}%</span>
        <h3>Projects as: ${escH(ROLE_NAMES[role]||role)}</h3>
        ${prospectChalkFitHTML(r,u)}
        ${prospectPlanHTML(r,pe)}
        ${signatureStory({projection:bp})}
        ${prospectJobsHTML(r,pe)}
        ${branchForecast(pb,r,pe,lineup)}
        ${prospectDeckFitHTML(bp)}
        ${peopleOn()?visitPitchHTML(r,u):''}
        ${fit.plays.length?`<p class="cs-pcard-note"><b>Fits your active playbook:</b> ${escH(fit.plays.join(', '))}${fit.bonus?` · +${fit.bonus} to your recruiting pitch`:""}. Based on his archetype, not hidden ratings.</p>`:''}
        ${ability?`<p class="cs-pcard-ability"><b>${escH(bp.archetype)}:</b> ${escH(ability)}</p>`:''}
        ${duels.length?`<p class="cs-pcard-duels">Fights in: ${duels.map(x=>`<span>${escH(x)}</span>`).join('')}</p>`:''}
        <div class="cs-pcard-traits">${D.TRAITS.map(k=>{const a=pe.low[k],b=pe.high[k],g=v=>Math.floor(v/10);return`<div class="${strong.has(k)?'key':''}"><span>${k==='iq'?'IQ':escH(k)}</span><i style="--v:${b}%;--lo:${a}%"></i><b>${g(a)===g(b)?g(a):`${g(a)}–${g(b)}`}</b></div>`}).join('')}</div>
        <div class="cs-pcard-career"><div style="grid-column:1/-1"><span>In your card game</span><b style="font-size:var(--fs-3)">${escH(cmp)}</b>${usage?`<small>${escH(usage)}</small>`:''}</div></div>
        <p class="cs-pcard-note muted">Projected traits use related scouting domains. Scouting narrows those ranges. Card OVR uses the roster formula.</p>
      </div></section>`;
  }
  if(typeof showRecruitProfile==='function'){
    const showRecruitProfileBase=showRecruitProfile;
    showRecruitProfile=function showRecruitProfileWithCard(id){
      const out=showRecruitProfileBase(id);
      try{
        if(typeof document!=='undefined'&&typeof document.getElementById==='function'){
          const r=universe.recruits.find(x=>x.id===id),host=$('#recruitDialogBody');
          if(r&&host&&!host.querySelector('#recruitBattleCard')){const html=recruitCardHTML(r,selected());if(html){injectPlayerCardStyles();host.insertAdjacentHTML('afterbegin',html);paintPortraits(host.querySelector('#recruitBattleCard'))}}
        }
      }catch(err){console.error(err)}
      return out;
    };
  }
  const renderBase=render;
  render=function renderWithCardProgram(...args){
    if(universe?.setup?.completed===false)return;
    const out=renderBase.apply(this,args);
    try{applyCardMode()}catch(err){console.error(err)}
    try{paintCardProgram()}catch(err){console.error(err)}
    return out;
  };
  if(typeof document!=='undefined')document.addEventListener('click',e=>{
    if(e.target.closest('[data-card-settings]'))openCardSettings();
    const trigger=e.target.closest('[data-card-deck]');if(!trigger)return;
    if(deckEditsLocked()){setStatus('Finish your current card battle before changing the deck.');return}
    const origin=trigger.closest('#cardBinder, #cardProgram, #cardDeskLink')?.id||'cardProgram',focusId=trigger.dataset.deckFocus;
    CS.playbookUI.open(syncProgramCapacity(selected(),userPlaybook()),{
      focusId,maxStored:CALL_SHEET_RESERVE_LIMIT,maxUnusedSignatures:CALL_SHEET_UNUSED_SIGNATURE_LIMIT,
      team:CS.adapter.battleTeam(selected(),null,availabilityFor(selected())),practiceFilm:upcomingPracticeFilm(),
      onSave:pb=>{cardMeta().playbook=normalizeCardPlaybook(pb);autosaveAfter('game');paintCardProgram()},
      onClose:()=>{
        if(trigger.isConnected){trigger.focus();return}
        const buttons=[...(document.getElementById(origin)?.querySelectorAll('[data-card-deck]')||[])];
        (buttons.find(button=>button.dataset.deckFocus===focusId)||buttons[0])?.focus();
      }
    });
  });

  function driveDialog(trigger,id,title,backLabel,mode){
    const dialog=document.createElement('dialog');
    dialog.id=id;dialog.setAttribute('aria-label',title);
    dialog.style.cssText='box-sizing:border-box;margin:auto;padding:0;width:100%;height:100dvh;max-width:none;max-height:none;border:0;background:var(--cs-page);color:var(--cs-text)';
    const bar=document.createElement('div');
    bar.style.cssText='height:48px;box-sizing:border-box;display:flex;align-items:center;padding:0 12px;border-bottom:1px solid var(--cs-line);background:#111725';
    const back=document.createElement('button');
    back.type='button';back.textContent=backLabel;back.onclick=()=>dialog.close();bar.append(back);
    back.style.cssText='height:40px;padding:0 14px;border:1px solid var(--cs-line-strong);border-radius:7px;background:var(--cs-raised);color:inherit;font:600 var(--fs-2) var(--font-body);cursor:pointer';
    const frame=document.createElement('iframe');
    frame.dataset[mode]='true';frame.dataset.returnLabel=backLabel;frame.title=title;
    frame.style.cssText='display:block;border:0;width:100%;height:calc(100% - 48px)';
    dialog.addEventListener('close',()=>{
      dialog.remove();
      const returnTo=trigger?.id?document.getElementById(trigger.id):trigger;
      returnTo?.focus();
    },{once:true});
    dialog.append(bar,frame);
    return {dialog,back,frame};
  }
  function showDriveDialog(dialog,frame){
    frame.srcdoc=globalThis.CallSheetBundle;
    document.body.append(dialog);dialog.showModal();
  }
  // Replays get a separate iframe and a read-only host. An active weekly game can stay suspended.
  function openClassicDrive(id,trigger){
    const game=universe.gameArchive?.find(row=>row.id===id);
    if(!game?.classicDrive?.battle||!globalThis.CallSheetBundle)return;
    const {dialog,frame}=driveDialog(trigger,'classicDriveHost','Classic game final drive','Back to Game Center','classicDrive');
    const finalScore=`${game.away.name} ${game.score.away} · ${game.home.name} ${game.score.home}`;
    const config={classicDrive:game.classicDrive,finalScore,label:`${game.season} · Final drive`,userSide:game.classicDrive.side,seenHelp:true};
    globalThis.__callSheetClassic={launch:()=>config,close:()=>dialog.close()};
    dialog.addEventListener('close',()=>{delete globalThis.__callSheetClassic},{once:true});
    showDriveDialog(dialog,frame);
  }
  function wireDynastyBridge(dialog,frame){
    frame.addEventListener('startdynasty',ev=>{
      dialog.close();
      const offScheme=ev?.detail?.offScheme;
      setTimeout(()=>globalThis.DynastyLabNewDynastySetup?.open?.({offScheme}),0);
    },{once:true});
  }
  function openDriveChallenges(trigger,launchMode=null){
    if(!globalThis.CallSheetBundle||document.getElementById('driveChallengeHost'))return;
    const backLabel=trigger.closest('#titleScreen')?'Back to Title':'Return to Dynasty';
    const label=launchMode==='drive'?'Play One Drive':launchMode==='gauntlet'?'Saturday Gauntlet':'Drive Challenges';
    const {dialog,back,frame}=driveDialog(trigger,'driveChallengeHost',label,backLabel,'driveChallenges');
    if(launchMode)frame.dataset.launchMode=launchMode;
    back.id='driveChallengeBack';
    frame.addEventListener('closechallenge',()=>dialog.close(),{once:true});
    wireDynastyBridge(dialog,frame);
    showDriveDialog(dialog,frame);
  }
  function openQuickBattle(trigger){
    if(!globalThis.CallSheetBundle||document.getElementById('quickBattleHost'))return;
    const practice=trigger.hasAttribute('data-practice');
    const {dialog,frame}=driveDialog(trigger,'quickBattleHost',practice?'Practice Field':'Quick Battle',trigger.closest('#titleScreen')?'Back to Title':'Return to Dynasty','quickBattle');
    if(practice)frame.dataset.practice='true';
    wireDynastyBridge(dialog,frame);
    showDriveDialog(dialog,frame);
  }
  document.addEventListener('click',event=>{
    const oneDrive=event.target.closest?.('[data-one-drive]');
    if(oneDrive){openDriveChallenges(oneDrive,'drive');return}
    const gauntlet=event.target.closest?.('[data-gauntlet]');
    if(gauntlet){openDriveChallenges(gauntlet,'gauntlet');return}
    const quickBattle=event.target.closest?.('[data-quick-battle]');
    if(quickBattle){openQuickBattle(quickBattle);return}
    const challenge=event.target.closest?.('[data-drive-challenges]');
    if(challenge){openDriveChallenges(challenge);return}
    const button=event.target.closest?.('[data-classic-drive]');
    if(button)openClassicDrive(button.dataset.classicDrive,button);
  });
  let host=null,battleInvoker=null;
  globalThis.__callSheetDynasty={
    launch:buildLaunch,
    committedPlaybook:()=>JSON.parse(JSON.stringify(userPlaybook())),
    rewardContext:()=>({worldTaken:takenLegendaries(),pursuit:pursuit()}),
    record(state,tally,moments,film,classic,extras){
      const key=cardMeta().activeBattle?.seed;
      if(key&&cardMeta().recordedBattleSeed===key)return{ok:true};
      const pg=currentCardGame();
      if(pg?.postseason){if(pg.played)return{ok:true};return globalThis.__callSheetPostseason.record(pg,state,tally,key,moments,film,classic)}
      try{const g=findUserGame(),week=g?.week,me=selected(),userSide=g&&g.home===me.name?'home':'away',opp=g?T(userSide==='home'?g.away:g.home):null,ranks=rankSnapshot(opp);
        const out=recordGameBase({externalState:state});if(!out?.ok)return out;
        try{addCardCareer(tally,week)}catch(err){console.error(err)}try{recordOppFilm(opp?.id,film,week,tally,out.record)}catch(err){console.error(err)}if(key)cardMeta().recordedBattleSeed=key;
        try{if(extras?.visitorBuzz?.length)applyVisitorBuzz(me,extras.visitorBuzz,week,key)}catch(err){console.error(err)}
        let reviews={};try{reviews=recordCardFilm(out.record,film)}catch(err){console.error(err)}
        try{markArchive(out?.result?.gameId,{coached:true,moments,classic})}catch(err){console.error(err)}
        try{noteUsage(state,userSide)}catch(err){console.error(err)}
        try{const us=Number(state?.score?.[userSide])||0,them=Number(state?.score?.[userSide==='home'?'away':'home'])||0;programAwards({won:us>them,us,them,postseason:false,ranks,oppName:opp?.name,opp})}catch(err){console.error(err)}
        return{ok:true,result:out.result,...reviews}}
      catch(err){console.error(err);return{ok:false,error:err.message||String(err)}}
    },
    save(data,{explicit=false}={}){
      Object.assign(cardMeta(),JSON.parse(JSON.stringify(data)));
      if(explicit){sessionCheckpointVersion++;return saveBrowser()}
      try{autosaveAfter('game')}catch(err){console.error(err)}
    },
    close(message,{reviewFilm=false}={}){
      const appEl=document.getElementById('app');if(appEl)appEl.inert=false;
      host?.remove();host=null;document.body.classList.remove('cs-open');
      try{
        render();if(typeof message==='string')setStatus(message);
        if(reviewFilm)openTurningFilm();
        else if(globalThis.DynastySubpages?.view('dashboard')==='game'&&(currentCardGame()?.played??true)){
          // The Game page has nothing left to start. Desk holds the result and the button for the next week.
          globalThis.DynastySubpages.show('dashboard','desk');document.querySelector('#hubAdvance')?.focus?.();
        }
        else{(battleInvoker?.isConnected?battleInvoker:document.querySelector('[data-coach-cards]'))?.focus?.()}
      }catch(err){console.error(err)}
      battleInvoker=null;
    }
  };
  function openCardGameDay(){
    const existing=document.getElementById('cardGameDay');
    if(existing){existing.querySelector('iframe')?.focus?.();return}
    const why=cardGameBlocker();if(why){setStatus(why);return}
    if(!globalThis.CallSheetBundle){setStatus('The card battle is unavailable in this build.');return}
    if(POST_PHASES.includes(universe.phase)){
      const h=weekHandoff();
      if(h?.usePrep&&!staffPrep(h)){setStatus('Check your postseason prep before kickoff.');return}
    }
    battleInvoker=document.activeElement;
    host=document.createElement('div');host.id='cardGameDay';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Call Sheet card battle');
    host.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#07090f';
    const frame=document.createElement('iframe');frame.title='Call Sheet card battle';frame.style.cssText='width:100%;height:100%;border:0;display:block';
    frame.srcdoc=globalThis.CallSheetBundle;host.appendChild(frame);
    const appEl=document.getElementById('app');if(appEl)appEl.inert=true;
    document.body.appendChild(host);document.body.classList.add('cs-open');frame.focus();
  }
  globalThis.DynastyRecruitCard={dossierHTML:id=>{try{return recruitDossierCardHTML(id)}catch(err){console.error(err);return''}}};
  if(typeof document!=='undefined'&&document.head&&typeof document.createElement==='function'&&!document.getElementById('rwCardHintStyles')){const st=document.createElement('style');st.id='rwCardHintStyles';st.textContent='.rw-card-hint{margin:12px 0;padding:10px 12px;border:1px dashed #8ea2d6aa;border-radius:10px;background:var(--cs-panel)}.rw-card-hint p{margin:4px 0;color:var(--cs-text);font-size:var(--fs-2);line-height:1.4}.rw-card-hint small{color:var(--cs-mute)}.cs-fit-plays{margin:8px 0;display:grid;gap:6px}.cs-fit-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.cs-fit-grade{padding:2px 8px;border-radius:999px;background:#ffd34d22;border:1px solid #ffd34d88;color:var(--cs-gold);font:800 var(--fs-1)/1.2 var(--font-body)}.cs-visit-tag{padding:2px 8px;border-radius:999px;background:#9f8eff26;border:1px solid #9f8eff99;color:var(--cs-text);font:800 var(--fs-1)/1.2 var(--font-body)}.cs-fit-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:6px}.cs-fit-chip{display:grid;gap:3px;padding:5px;border-radius:7px;border:1px solid var(--cs-line);background:var(--cs-panel);text-align:center}.cs-fit-chip .cs-face-diagram{height:30px;margin:0}.cs-fit-chip b{font-size:var(--fs-1);color:var(--cs-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';document.head.appendChild(st)}
  globalThis.DynastyCardGameDay={switchProgram,signingGoals:(season=universe.year)=>{const me=selected();const cls=(me.roster||[]).filter(p=>String(recruitmentOf(p)?.schoolId)===String(me.id)&&Number(recruitmentOf(p)?.season)===season);return signingGoals(cls,me,season)},seasonRecap:()=>CS.battle.seasonRecap(universe.callSheet?.seasonCalls?.[String(universe.year)]),hireFilmEffect,setRivalryPrep,rivalryHistory:()=>{const g=currentCardGame(),me=selected(),opp=g&&me?T(g.home===me.name?g.away:g.home):null;return opp?rivalryHistory(me,opp):null},opponentIdentity:()=>{const g=currentCardGame(),me=selected(),opp=g&&me?T(g.home===me.name?g.away:g.home):null;return opp?opponentIdentityFor(me,opp):null},packStakes:()=>{const g=currentCardGame(),me=selected(),opp=g&&me?T(g.home===me.name?g.away:g.home):null;return opp?CS.packs.packStakes({rivalry:(me.protectedRivalIds||[]).includes(opp.id),stage:g.stage||null}):null},filmNote:()=>{const g=currentCardGame(),me=selected();return g&&me?filmNote(me,T(g.home===me.name?g.away:g.home),g):null},installTip,cardProgramHTML:()=>cardProgramHTML(),recruitDeckFit:id=>{const r=universe?.recruits?.find(x=>String(x.id)===String(id)),pe=r&&selected()?prospectEstimate(r,selected()):null;return pe?{fit:prospectDeckFit(pe.bp),ovr:[pe.lo,pe.hi],archetype:pe.bp.archetype}:null},open:openCardGameDay,blocker:cardGameBlocker,weather:battleWeather,
    applyFilmPrep,applyProtectionPrep:()=>applyFilmPrep('protection'),setRecruitingBracket,pregameSwapSuggestion,applyPregameSwap,revertPregameSwap,quickWeekSummary,
    recruitingMatchup:()=>{
      const g=currentCardGame(),me=selected(),opp=g&&me?T(g.home===me.name?g.away:g.home):null;
      if(!opp||g.played)return {rows:[],html:''};
      const rows=recruitingMatchupRows(me,opp);return {rows,html:recruitingMatchupHTML(rows,g,opp)};
    },
    syncSignatures:()=>syncSignatures(cardMeta(),selected()),
    meta:()=>universe?.callSheet?JSON.parse(JSON.stringify(universe.callSheet)):null,
    integrations:()=>INTEGRATIONS.map(x=>({id:x.id,label:x.label,about:x.about,on:integrationOn(x)})),
    setIntegration(id,on){cardMeta().settings.integrations[id]=!!on;try{applyCardMode()}catch(err){}},
    learnClinic,formationChoices,updateFormation,connectionsHTML,openDynastyConnection,retrainBranch,offseasonRetools,recruitingFit,trainingFor,syncProgramCapacity,programAwards,takeRewardCard,takeGamePack,miniCard:(id)=>{const h=findPlayer(id);return h?miniCardHTML(h.p,h.team):''},prospectMini:(id)=>prospectMiniHTML(universe.recruits.find(x=>x.id===id),selected()),applyCardMode,cardGameIsDefault,coachableGame,nextLabel,eraFor,wornPlays,setInstallFocus,fieldStudies,installable,noteUsage,installWeek,addRingForTest:entry=>{if(!globalThis.__DL_TEST__)return;const pb=userPlaybook();(pb.ringOfHonor??=[]).push({id:`sig_${entry.playerId}`,...entry})},returnBorrowed,albumProgress,trackAlbum,pursuit,checkAlbums,markArchive,trophyCaseHTML,walkOnBreakouts,bowlTheme,honorTiers,trophyEdge,coachDepartures,programMilestones,springGame,isWalkOn,rewards:{booster:boosterPack,signing:signingPack,scheme:schemeCards,legacy:legacyCards,portal:portalCards,potw:potwBreakouts,mentor:mentorCards,snapshot:gradeSnapshot},isNemesis,campAudition,register:registerCardIntegration,openSettings:openCardSettings,paint:paintCardProgram,news:()=>JSON.parse(JSON.stringify(universe?.callSheet?.newsLog||[])),recruitCard:(id)=>recruitCardHTML(universe.recruits.find(x=>x.id===id),selected()),playerCard:(id)=>profileCard(findPlayer(id)),launch:()=>buildLaunch(),enable:()=>{cardMeta();userPlaybook()}};
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-coach-cards]')){openCardGameDay();return}
    if(e.target.closest('[data-quick-advance]')){document.querySelector('#hubAdvance')?.click()}
  });
})();
