// Recruiting Desk (v0.15.0). Scouting hours tell you how good a prospect is; recruiting hours are how
// you win him. Each week the staff has a budget of hours, spent per recruit on calls, pitches,
// scholarship offers and visits. Targets nobody works start to cool, so the board is an allocation
// problem instead of a free list.
//
// The rules live in a pure factory (testable in Node). The browser branch below wires them into the
// engine through three small hooks app.js already exposes (recruitEffort, userMayCommit and the
// existing recruitPitch / advanceRecruiting / scheduleVisit functions) and adds the desk UI.
function makeRecruitingActionSystem(env){
 'use strict';
 const COSTS={call:2,pitch:3,offer:2,visit:5,inhome:8,keep:2,followup:4};
 const LABELS={call:'Call',pitch:'Pitch',offer:'Offer',visit:'Campus Visit',inhome:'In-Home Visit',keep:'Check-in',followup:'Head coach follow-up'};
 const FOLLOW_UP={boost:6,interest:3,relationship:4};
 // Calibrated against full seasons: a board that is only called and offered when ripe lands about what
 // passive targeting used to, an idle board lands a little less, and a board worked with pitches and
 // in-homes on the winnable targets lands clearly more. Calls and pitches shrink inside a single week
 // so one recruit cannot soak up the whole budget.
 const CALL_INTEREST=[1,1,0,0],CALL_RELATIONSHIP=[2,1,1,0];
 const PITCH_BASE=4,PITCH_REPEAT_TOPIC=.35,PITCH_NEXT=.7,PITCH_OFF_PRIORITY=.4;
 const OFFER={interest:2,relationship:2,boost:3},INHOME={interest:5,relationship:4,boost:4,minInterest:45,minWeek:5};
 const WITHDRAW={interest:-6,relationship:-5};
 const GRACE_WEEKS=1,WARM_WEEKS=1;
 // Motivations. His stated priority is on the card. Beyond it he has a second priority worth 70% as
 // much when you pitch it, and about three in ten have a dealbreaker: an area where, if your program
 // is below the floor, he will not commit and your whole pitch drags. Both stay hidden until contact
 // uncovers them. They are derived from a hash of the recruit, so they draw no gameplay randomness.
 const SECOND_AT=2,DEALBREAKER_AT=4,DEALBREAKER_RATE=30,DEALBREAKER_FLOOR=50,SECOND_FIT=.7,DEALBREAKER_PITCH=-6;
 function hash(v){let h=2166136261>>>0;for(const ch of String(v??'')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
 // Timelines are private readiness, not appointments. Identity/year hashes provide stable personality
 // and weekly uncertainty without consuming gameplay randomness or changing when a card is inspected.
 const TOP_WIDE=5,TOP_NARROW=3,DECIDE_NOISE=4;
 // The final weekly recruiting pass. A public date after it could never arrive, so none is set.
 const LAST_WEEK=Number.isInteger(env.lastRecruitingWeek)?env.lastRecruitingWeek:12;
 // Flip defense: a check-in on a recruit who has committed to you answers the moves aimed at him and holds him for two weeks.
 const KEEP={relationship:2,boost:8,boostFade:4,fromWeek:5};
 // Rival programs stand with him on the strength of their pitch. You also stand on the work you have put
 // in, which is what his interest measures: well above 40% it counts for you, well below it against you.
 const INTEREST_PIVOT=55,INTEREST_WEIGHT=.45;
 // A recruit keeps a program that has offered and that he truly likes on his list, whatever its rank.
 const SAFETY_INTEREST=65;
 // Staff send an offer once a target is this warm, so a target they are working still has a place on his list.
 const STAFF_OFFER_AT=55;
 function universe(){return env.getUniverse()}
 const clamp=(v,a,b)=>env.clamp(v,a,b);

 // ---------- hours ----------
 function hoursBudgetFor(t){
  const rc=t?.staff?.RC||{},hc=t?.staff?.HC||{};
  // A Football Operations building adds hours (v0.16); with none built the budget is the original 30-60.
  const extra=env.hoursBonus?Math.max(0,Math.round(env.hoursBonus(t)||0)):0;
  return clamp(Math.round(12+(rc.recruiting||60)*.38+(hc.recruiting||60)*.10+(t?.resources??60)*.06)+extra,30,60+extra);
 }
 // Pure read: a stale or missing week reads as unspent without writing anything.
 function weekInfo(t){
  const u=universe(),budget=hoursBudgetFor(t),old=t?.recruitingWeek;
  const spent=old&&old.year===u.year&&old.week===u.week?clamp(Math.round(old.spent||0),0,budget):0;
  return{year:u.year,week:u.week,budget,spent};
 }
 function ensureWeek(t){
  const cur=weekInfo(t),old=t.recruitingWeek;
  if(!old||old.year!==cur.year||old.week!==cur.week)t.recruitingWeek=cur;else Object.assign(old,cur);
  return t.recruitingWeek;
 }
 function hoursLeft(t){const w=weekInfo(t);return Math.max(0,w.budget-w.spent)}
 function isActive(){const u=universe();return u.phase==='regular'||(u.phase==='preseason'&&u.week===0)}

 // ---------- per-recruit records ----------
 function blank(){return{season:universe().year,offered:false,offerWeek:null,inHome:false,lastWorkedWeek:null,graceWeek:null,week:null,history:[],contacts:0,known:{secondary:false,dealbreaker:false}}}
 function record(r,t,create=true){
  const u=universe(),key=String(t.id),old=r?.recruitingActions?.[key];
  if(old&&old.season===u.year){old.history=Array.isArray(old.history)?old.history:[];old.contacts??=0;old.known??={secondary:false,dealbreaker:false};return old}
  if(!create)return blank();
  r.recruitingActions??={};return(r.recruitingActions[key]=blank());
 }
 // Counters that only mean something inside one week.
 function weekState(rec){
  const wk=universe().week;
  if(!rec.week||rec.week.week!==wk){
   // A busy week can roll the previous conversation out of the ten-entry history.
   if(rec.week?.calls||rec.week?.pitchCount||rec.week?.inHome)rec.priorConversation=rec.week.week;
   rec.week={week:wk,calls:0,pitches:{},pitchCount:0,hours:0};
  }
  return rec.week;
 }
 function workedThisWeek(r,t){const rec=record(r,t,false);return rec.lastWorkedWeek===universe().week}

 // ---------- offers ----------
 function offerLimit(t){return Math.max(10,Math.round(env.scholarshipCapacity(t)*1.6))}
 function offersOut(recruits,t){
  const u=universe(),key=String(t.id);let n=0;
  for(const r of recruits||[]){const x=r?.recruitingActions?.[key];if(x&&x.season===u.year&&x.offered&&!r.committed&&!(r.funnel&&r.funnel.season===u.year&&r.funnel.cut))n++}
  return n;
 }
 function hasOffer(r,t){return!!record(r,t,false).offered}

 // A priority weekend reserves one of three spaces at an upcoming home game.
 // The per-school action record carries it through saves and preserves the visit receipt.
 const WEEKEND_CAP=3,PAIR_PITCH=2,RIVALRY_PITCH=2;
 const VISIT_FOCUSES=[
  {id:'balanced',label:'Full campus tour',topics:[]},
  {id:'early_role',label:'Early playing time',topics:['Early Role']},
  {id:'scheme_fit',label:'Scheme & development',topics:['Scheme Fit','Development']},
  {id:'campus_nil',label:'Campus & NIL',topics:['Campus Life','NIL']}
 ];
 function visitFocusInfo(id){return VISIT_FOCUSES.find(f=>f.id===id)||VISIT_FOCUSES[0]}
 function visitFocusFit(t,r,focusId){
  const focus=visitFocusInfo(focusId);
  if(!focus.topics.length)return{...focus,bonus:0,tag:'Steady'};
  const {primary,secondary}=intel(r,t);
  const avgStrength=focus.topics.reduce((s,topic)=>s+topicStrength(t,r,topic),0)/focus.topics.length;
  const matchBoost=focus.topics.some(topic=>topic===primary||topic===secondary)?6:0;
  const score=avgStrength+matchBoost;
  if(score>=68)return{...focus,bonus:1.5,tag:'Strong fit'};
  if(score>=52)return{...focus,bonus:0.6,tag:'Solid'};
  return{...focus,bonus:-0.8,tag:'Thin pitch'};
 }
 function syncScheduledVisit(t,r,focusId){
  if(!t||!r||!Number.isInteger(r.visitWeek))return null;
  const rec=record(r,t,true);
  const prev=rec.visitWeekend;
  rec.visitedScheduled=true;
  rec.visitWeekend={week:r.visitWeek,focus:focusId||prev?.focus||'balanced',receipt:prev?.week===r.visitWeek?prev.receipt??null:null};
  return rec.visitWeekend;
 }
 function visitWeekend(r,t){
  const rec=r?.recruitingActions?.[String(t?.id)];
  return t&&rec?.season===universe().year?rec.visitWeekend??null:null;
 }
 function weekendOwner(r){
  if(!r?.visitWeek)return undefined;
  return Object.keys(r?.recruitingActions||{}).find(id=>{
   const plan=visitWeekend(r,{id});
   return plan&&plan.week===r.visitWeek;
  });
 }
 function weekendGuest(r,t,week){
  if(r.visit!==true||r.visitWeek!==week)return false;
  const plan=visitWeekend(r,t);
  return !!plan&&plan.week===week&&!plan.receipt;
 }
 function visitDates(t,r){
  if(!t||!isActive())return[];
  const u=universe();
  const guests=new Map();
  for(const recruit of u.recruits||[]){
   if(recruit===r||recruit.committed||funnelState(recruit)?.cut||!weekendGuest(recruit,t,recruit.visitWeek))continue;
   const group=guests.get(recruit.visitWeek)||[];
   group.push({id:recruit.id,name:recruit.name,pos:recruit.pos});
   guests.set(recruit.visitWeek,group);
  }
  return (t.schedule||[]).filter(g=>!g.played&&g.home===t.name&&g.week>u.week&&g.week<=LAST_WEEK)
   .map(g=>({week:g.week,opponent:g.away,rival:!!env.isRivalry?.(t,g),guests:guests.get(g.week)||[]}))
   .sort((a,b)=>a.week-b.week);
 }
 function visitPair(a,b){
  const line=pos=>pos==='OT'||pos==='OG'||pos==='C';
  if((a==='QB'&&b==='WR')||(a==='WR'&&b==='QB'))return 'QB/WR pairing';
  if((a==='RB'&&line(b))||(b==='RB'&&line(a)))return 'OL/RB pairing';
  return null;
 }
 const CAPTAIN_HOST_PITCH=0.8,PRO_BOWL_ALUM_PITCH=1.2,ACTIVE_PRO_ALUM_PITCH=0.6;
 const VISIT_OFF_POS=new Set(['QB','RB','WR','TE','OT','OG','C']);
 function visitHostsFor(t,r){
  if(!t||!r)return{captain:null,proAlum:null,captainBonus:0,proAlumBonus:0};
  const lr=globalThis.DynastyLockerRoom;
  const caps=env.getCaptains?env.getCaptains(t):(lr?.captains?.(t)||[]);
  const pers=env.getPersonality||lr?.personality;
  const leaders=(caps||[]).filter(p=>p&&(!pers||pers(p)==='Leader'));
  const wantOff=VISIT_OFF_POS.has(r.pos);
  const cap=leaders.find(p=>VISIT_OFF_POS.has(p.pos)===wantOff)||leaders[0]||null;
  const captain=cap?{id:cap.id,name:cap.name,pos:cap.pos}:null;
  const schoolInfo=env.getProSchool?env.getProSchool(t):globalThis.DynastyNfl?.school?.(t.name);
  const pros=(schoolInfo?.top||[]).map(x=>x?.c||x).filter(c=>c&&c.active&&c.pos===r.pos)
   .sort((a,b)=>(b.proBowls||0)-(a.proBowls||0)||(b.legacy||0)-(a.legacy||0));
  const topPro=pros[0]||null;
  const proAlum=topPro?{id:topPro.id,name:topPro.name,pos:topPro.pos,proBowls:topPro.proBowls||0,proBowl:(topPro.proBowls||0)>0,bonus:(topPro.proBowls||0)>0?PRO_BOWL_ALUM_PITCH:ACTIVE_PRO_ALUM_PITCH}:null;
  return{captain,proAlum,captainBonus:captain?CAPTAIN_HOST_PITCH:0,proAlumBonus:proAlum?proAlum.bonus:0};
 }
 function prepareWeekend(t){
  if(!t)return new Map();
  const u=universe(),game=(t.schedule||[]).find(g=>g.home===t.name&&g.week===u.week&&g.played);
  const rows=new Map();
  for(const r of u.recruits||[]){
   if(!weekendGuest(r,t,u.week))continue;
   const reason=r.committed?`Committed to ${r.committed} before the visit`:funnelState(r)?.cut?
    'Cut your program before the visit':!game?'The home game was unavailable':null;
   const plan=visitWeekend(r,t);
   rows.set(r.id,{r,plan,reason,opponent:game?.away??null,rival:!!game&&!!env.isRivalry?.(t,game),pair:null,hosts:reason?null:visitHostsFor(t,r),pitch:null,before:r.interest});
  }
  const attendees=[...rows.values()].filter(row=>!row.reason);
  for(const row of attendees){
   row.pair=attendees.filter(other=>other!==row).map(other=>visitPair(row.r.pos,other.r.pos)).find(Boolean)??null;
  }
  // Withdrawn guests cannot receive the legacy visit boost during their recruiting pass.
  for(const {r,reason} of rows.values())if(reason){r.visit=false;r.visitWeek=null}
  return rows;
 }
 function weekendPitch(rows,r,t,base){
  const owner=weekendOwner(r),row=rows?.get(r.id);
  if(!owner)return base;
  if(owner!==String(t.id)||!row||row.reason)return 0;
  const focus=visitFocusFit(t,r,row.plan?.focus);
  row.focus=focus;
  const hostBonus=(row.hosts?.captainBonus||0)+(row.hosts?.proAlumBonus||0);
  row.pitch=Math.max(1,Math.round((base+(row.pair?PAIR_PITCH:0)+(row.rival?RIVALRY_PITCH:0)+focus.bonus+hostBonus)*10)/10);
  return row.pitch;
 }
 function finishWeekend(rows){
  const results=[];
  for(const row of rows.values()){
   const {r,plan,reason,opponent,rival,pair,hosts,pitch,before,focus}=row;
   const attended=pitch!==null;
   const result={id:r.id,name:r.name,week:plan.week,opponent,attended,reason:reason??(attended?null:'The visit never ran'),
    pitch:pitch??0,rivalBonus:attended&&rival?RIVALRY_PITCH:0,pair:attended?pair:null,pairBonus:attended&&pair?PAIR_PITCH:0,
    captainHost:attended&&hosts?.captain?hosts.captain:null,captainBonus:attended?(hosts?.captainBonus||0):0,
    proAlumHost:attended&&hosts?.proAlum?{id:hosts.proAlum.id,name:hosts.proAlum.name,pos:hosts.proAlum.pos,proBowls:hosts.proAlum.proBowls,proBowl:hosts.proAlum.proBowl}:null,
    proAlumBonus:attended?(hosts?.proAlumBonus||0):0,
    focusId:attended&&focus?focus.id:plan.focus||'balanced',focusLabel:attended&&focus?focus.label:visitFocusInfo(plan.focus).label,focusBonus:attended&&focus?focus.bonus:0,
    interest:attended?r.interest:null,interestDelta:attended?r.interest-before:null};
   plan.receipt=result;results.push(result);
  }
  return results;
 }
 function cancelWeekend(r,t){
  const owner=weekendOwner(r),plan=visitWeekend(r,t);
  if(!plan||owner!==String(t.id)||r.visitWeek<=universe().week||!r.visit||plan.receipt)return{ok:false,reason:'There is no upcoming priority visit to cancel.'};
  const rec=record(r,t,true);delete rec.visitWeekend;delete rec.visitedScheduled;
  if(Array.isArray(rec.history))rec.history=rec.history.filter(x=>x.kind!=='visit');
  r.visitWeek=null;r.visit=false;
  return{ok:true,label:'Visit cancelled',note:'The booking hours were already spent.'};
 }

 // ---------- pitching ----------
 function topicStrength(t,r,topic){
  switch(topic){
   case'Prestige':return t.prestige;
   case'NIL':return t.nil;
   case'Development':return t.development;
   case'Early Role':return clamp(Math.round((90-env.unitStrength(t,r.pos))*2.2),0,100);
   case'Coaching':return Math.round(((t.staff?.HC?.loyalty??60)+(t.staff?.RC?.recruiting??60))/2);
   case'Academics':return t.academics;
   case'Scheme Fit':return clamp(Math.round(env.schemeFit(t,r)),0,100);
   case'Winning':{const g=(t.w||0)+(t.l||0);return g?Math.round(t.w/g*100):Math.round((t.prestige||50)*.8)}
   case'Stay Close':return clamp(Math.round(100-env.distance(t,r)/12),0,100);
   case'Campus Life':return Math.round(((t.fan_support??60)+(t.facilities??60))/2);
  }
  return 50;
 }
 // Universes that predate the desk keep their in-flight targets exactly as they were, so they have
 // no hidden motivations either.
 function motivesOn(){return!universe().recruitingActions?.migrated}
 function motivesFor(r){
  const others=env.priorities.filter(p=>p!==r.priority),second=others[hash(`${r.id}|second`)%others.length];
  const rest=others.filter(p=>p!==second),deal=hash(`${r.id}|deal`)%100<DEALBREAKER_RATE?rest[hash(`${r.id}|dealtopic`)%rest.length]:null;
  return{primary:r.priority,secondary:second,dealbreaker:deal};
 }
 // The dealbreaker bites whether or not he has told you about it.
 function dealbreakerUnmet(r,t){
  if(!motivesOn())return null;
  const topic=motivesFor(r).dealbreaker;if(!topic)return null;
  const strength=topicStrength(t,r,topic);
  return strength<DEALBREAKER_FLOOR?{topic,strength,floor:DEALBREAKER_FLOOR}:null;
 }
 // `actual` is what a pitch really does; the menu only knows what he has told you.
 function fitFor(r,t,topic,{actual=false}={}){
  if(topic===r.priority)return 1;
  if(motivesOn()&&topic===motivesFor(r).secondary&&(actual||record(r,t,false).known.secondary))return SECOND_FIT;
  return PITCH_OFF_PRIORITY;
 }
 const pitchFactor=strength=>clamp((strength-40)/35,-.6,1.4);
 function pitchLabel(delta){return delta>=6?'Strong':delta>=3?'Good':delta>=1?'Modest':delta===0?'Flat':'Risky'}
 function pitchProjection(r,t,topic,opts={}){
  const rec=record(r,t,false),strength=topicStrength(t,r,topic),fit=fitFor(r,t,topic,opts);
  const wk=rec.week&&rec.week.week===universe().week?rec.week:{pitchCount:0,pitches:{}};
  let m=Math.pow(PITCH_NEXT,wk.pitchCount);if(wk.pitches[topic])m*=PITCH_REPEAT_TOPIC;
  const delta=Math.round(PITCH_BASE*fit*pitchFactor(strength)*m);
  const m2=motivesOn()?motivesFor(r):{},k=rec.known;
  return{topic,strength,fit,delta,label:pitchLabel(delta),priority:topic===r.priority,
   secondary:!!k.secondary&&topic===m2.secondary,dealbreaker:!!k.dealbreaker&&!!m2.dealbreaker&&topic===m2.dealbreaker};
 }
 function pitchOptions(r,t){
  return env.priorities.map(topic=>pitchProjection(r,t,topic)).sort((a,b)=>b.delta-a.delta||b.strength-a.strength);
 }
 // What contact has taught you. Two contacts open his second priority, four settle whether he has a
 // dealbreaker, and a campus or in-home visit shows you both at once.
 function learn(rec,r,kind,topic){
  const out=[];if(!motivesOn())return out;
  const m=motivesFor(r),k=rec.known,visit=kind==='visit'||kind==='inhome';
  rec.contacts++;
  if(!k.secondary&&(rec.contacts>=SECOND_AT||visit||(kind==='pitch'&&topic===m.secondary))){k.secondary=true;out.push(`His second priority is ${m.secondary}.`)}
  if(!k.dealbreaker&&(rec.contacts>=DEALBREAKER_AT||visit||(kind==='pitch'&&m.dealbreaker&&topic===m.dealbreaker))){
   k.dealbreaker=true;out.push(m.dealbreaker?`${m.dealbreaker} is a dealbreaker for him.`:'He has no dealbreakers.');
  }
  return out;
 }
 // For the desk: only ever what he has actually told you.
 function intel(r,t){
  if(!motivesOn())return{on:false,primary:r.priority};
  const m=motivesFor(r),rec=record(r,t,false),k=rec.known,unmet=dealbreakerUnmet(r,t);
  return{on:true,primary:m.primary,
   secondary:k.secondary?m.secondary:null,secondaryIn:k.secondary?0:Math.max(1,SECOND_AT-rec.contacts),
   dealbreaker:k.dealbreaker?(m.dealbreaker?{topic:m.dealbreaker,strength:topicStrength(t,r,m.dealbreaker),floor:DEALBREAKER_FLOOR,met:!unmet}:{none:true}):null,
   dealbreakerIn:k.dealbreaker?0:Math.max(1,DEALBREAKER_AT-rec.contacts)};
 }
 // A dealbreaker he has told you about that your program does not clear.
 function knownBlock(r,t){
  const i=intel(r,t);return i.dealbreaker&&i.dealbreaker.topic&&!i.dealbreaker.met?i.dealbreaker:null;
 }

 // The head coach can personally follow up once per prospect and once per week.
 // Staff may make the introductions. Booking a future visit does not count as meeting him.
 function coachSlot(t){
  const w=t?.recruitingWeek,u=universe();
  return w?.year===u.year&&w.week===u.week?w.followUp:null;
 }
 function followUpReason(r,t,rec){
  const u=universe(),w=u.week;
  if(rec.followUp)return 'The head coach already followed up with him this season.';
  if(w>=LAST_WEEK)return 'The final recruiting update is over.';
  if(!r.targeted)return 'Add him to your board first.';
  const block=knownBlock(r,t);
  if(block)return `Your program must meet his ${block.topic} requirement first.`;
  const slot=coachSlot(t);
  if(slot)return `The head coach spent this week’s follow-up on ${slot.name}.`;
  const receipt=rec.visitWeekend?.receipt;
  const hosted=receipt?.attended&&receipt.week<=w&&receipt.week>=w-1;
  const recent=week=>Number.isInteger(week)&&week<w&&week>=w-2;
  const conversation=h=>['call','pitch','inhome'].includes(h.kind);
  // Earlier saves only have the rolling ten-action history.
  const talked=recent(rec.priorConversation)||rec.history.some(h=>recent(h.week)&&conversation(h));
  if(u.phase!=='regular'||w<1||(!hosted&&!talked)){
   if(w===LAST_WEEK-1)return 'No recent conversation or campus visit. This is the final week.';
   if(!rec.offered)return 'Make a scholarship offer and talk with him to set up a follow-up next week.';
   if(rec.history.some(h=>h.week===w&&conversation(h)))return 'You made contact. You can follow up in either of the next two weeks.';
   return 'Call or pitch this week to unlock a follow-up for the next two weeks. A completed priority visit also qualifies.';
  }
  if(!rec.offered)return 'Make a scholarship offer first.';
  return null;
 }
 function closingBoost(r,rec){
  const saved=rec?.followUp,u=universe();
  if(saved?.plan!=='close'||!rec.offered||!r.targeted||r.committed||funnelState(r)?.cut)return 0;
  // The engine increments the week BEFORE ranking the programs. Expire after that ranking.
  return u.week===saved.week||(u.week===saved.week+1&&funnelState(r)?.lastWeek!==u.week)?FOLLOW_UP.boost:0;
 }
 function trustGains(r,t){
  const interest=r.interest||0,relationship=r.relationship||0;
  const territory=env.territoryBonus?.(r,t)||0;
  return{dI:Math.min(100,Math.round(interest+FOLLOW_UP.interest+territory))-interest,
   dR:Math.min(100,relationship+FOLLOW_UP.relationship)-relationship};
 }
 // Public board/desk preview. Use perform(r,t,'followup',{plan:'close'|'trust'}) to spend.
 function followUp(r,t){
  const check=availability(r,t,'followup'),rec=r&&t?record(r,t,false):null,saved=rec?.followUp;
  return{ok:check.ok,reason:check.reason||null,cost:COSTS.followup,used:!!saved,spentOn:coachSlot(t)?.name||null,
   active:!!closingBoost(r,rec),boost:FOLLOW_UP.boost,trust:check.ok?trustGains(r,t):null,receipt:saved?{...saved}:null};
 }

 // ---------- availability / perform ----------
 function narrowingAdvice(r,t){
  const none=text=>({kind:null,text});
  if(!r||!t)return none('Choose a prospect first.');
  if(r.committed)return none('His commitment is already decided. Look at your backup options.');
  if(funnelState(r)?.cut)return none('He has cut your program. Work a backup rather than spending more hours here.');
  const block=knownBlock(r,t);
  if(block)return none(`His disclosed ${block.topic} requirement is not met. A contact cannot fix that; consider a backup.`);
  const action=(kind,topic)=>({kind,topic:topic||null,label:LABELS[kind]+(topic?`: ${topic}`:''),cost:COSTS[kind],text:'This improves your pursuit but does not guarantee a place on his list.'});
  if(!hasOffer(r,t)){const a=availability(r,t,'offer');return a.ok?action('offer'):none(`${a.reason} Consider a backup if you cannot make room.`)}
  const best=pitchOptions(r,t).find(p=>p.delta>0&&availability(r,t,'pitch',{topic:p.topic}).ok);
  if(best)return action('pitch',best.topic);
  if(availability(r,t,'inhome').ok)return action('inhome');
  const rec=record(r,t,false),calls=rec.week?.week===universe().week?rec.week.calls:0;
  if((calls||0)<2&&availability(r,t,'call').ok)return action('call');
  return none(hoursLeft(t)<COSTS.call?'No useful recruiting hours remain this week. Keep a backup ready.':'No useful immediate response is available. Keep a backup ready; repeated contacts have diminishing returns.');
 }
 function availability(r,t,kind,opts={}){
  if(!COSTS[kind])return{ok:false,reason:'Unknown recruiting action.'};
  if(!r||!t)return{ok:false,reason:'No recruit selected.'};
  const u=universe();
  if(!isActive())return{ok:false,reason:'Recruiting hours are available during the season and the preseason.'};
  if(kind==='keep'){
   if(r.committed!==t.name)return{ok:false,reason:'Check-ins are for recruits who have committed to you.'};
   if(u.week<KEEP.fromWeek)return{ok:false,reason:`Flip season opens in week ${KEEP.fromWeek}; there is nothing to defend yet.`};
  }else if(r.committed)return{ok:false,reason:`${r.name} has already committed${r.committed===t.name?' to you':' elsewhere'}.`};
  const f=funnelState(r);
  if(kind!=='keep'&&f&&f.cut)return{ok:false,reason:`${r.name} cut ${t.name} from his Top ${f.cut.at==='top5'?TOP_WIDE:TOP_NARROW} in week ${f.cut.week}.`};
  const block=env.challengeBlock?.(t,r);if(block)return{ok:false,reason:block};
  if(env.recruitBlocked&&env.recruitBlocked(t,r))return{ok:false,reason:`${r.name} will not consider ${t.name} again.`};
  const rec=record(r,t,false),left=hoursLeft(t);
  let cost=COSTS[kind],visitDate=null;
  if(kind==='followup'){
   const reason=followUpReason(r,t,rec);
   if(reason)return{ok:false,reason};
   if(opts.plan!=null&&!['close','trust'].includes(opts.plan))return{ok:false,reason:'Choose a closing pitch or build trust.'};
   if(opts.plan==='trust'&&r.interest>=100&&r.relationship>=100)return{ok:false,reason:'Interest and relationship are already at 100.'};
  }
  if(kind==='offer'){
   if(rec.offered)return{ok:false,reason:'A scholarship offer is already out.'};
   const limit=offerLimit(t),out=offersOut(u.recruits,t);
   if(out>=limit)return{ok:false,reason:`You have ${out} of ${limit} offers out. Withdraw one first.`};
  }
  if(kind==='inhome'){
   if(!rec.offered)return{ok:false,reason:'Offer a scholarship before an in-home visit.'};
   if(rec.inHome)return{ok:false,reason:'The in-home visit is already done.'};
   if(u.week<INHOME.minWeek)return{ok:false,reason:`In-home visits open in week ${INHOME.minWeek}.`};
   if((r.interest||0)<INHOME.minInterest)return{ok:false,reason:`He has to be at ${INHOME.minInterest}% interest before the family opens the door.`};
  }
  if(kind==='visit'){
   const owner=weekendOwner(r);
   if(owner&&owner!==String(t.id))return{ok:false,reason:'Another program booked this priority visit.'};
   if(visitWeekend(r,t)?.receipt?.attended)return{ok:false,reason:'The campus visit is already complete.'};
   if(opts.visitWeek!=null){
    visitDate=visitDates(t,r).find(d=>d.week===opts.visitWeek);
    if(!visitDate)return{ok:false,reason:'Choose an upcoming home game.'};
    if(visitDate.guests.length>=WEEKEND_CAP)return{ok:false,reason:'This priority weekend is full.'};
    if(r.visitWeek){
     if(!r.visit||r.visitWeek<=u.week)return{ok:false,reason:'The campus visit is already complete.'};
     if(owner===String(t.id))cost=0;
    }
   }else if(r.visitWeek)return{ok:false,reason:'A campus visit is already scheduled.'};
  }
  if(kind==='pitch'&&opts.topic&&!env.priorities.includes(opts.topic))return{ok:false,reason:'Unknown pitch topic.'};
  if(cost>left)return{ok:false,reason:`Only ${left} recruiting hour${left===1?'':'s'} left this week; this costs ${cost}.`};
  return{ok:true,cost,left,visitDate};
 }
 function pushHistory(rec,row){rec.history.push(row);if(rec.history.length>10)rec.history.splice(0,rec.history.length-10)}
 function perform(r,t,kind,opts={}){
  const check=availability(r,t,kind,opts);if(!check.ok)return check;
  if(kind==='followup'&&!opts.plan)return{ok:false,reason:'Choose a closing pitch or build trust.'};
  const u=universe();
  if(kind==='visit'&&check.visitDate&&!check.cost){
   env.scheduleVisit(r,check.visitDate.week);
   syncScheduledVisit(t,r,opts.focus);
   return{ok:true,kind,label:'Priority visit updated',cost:0,remaining:hoursLeft(t),note:`Week ${r.visitWeek} vs ${check.visitDate.opponent}.`};
  }
  if(kind!=='keep')env.ensureTargeted(r,t);
  const rec=record(r,t,true),wk=weekState(rec);
  let dI=0,dR=0,topic=null,note='';
  if(kind==='call'){
   const i=Math.min(wk.calls,CALL_INTEREST.length-1);dI=CALL_INTEREST[i];dR=CALL_RELATIONSHIP[i];wk.calls++;
   note=wk.calls>1?'Another call this week means less each time.':'';
  }else if(kind==='pitch'){
   topic=opts.topic&&env.priorities.includes(opts.topic)?opts.topic:pitchOptions(r,t)[0].topic;
   const proj=pitchProjection(r,t,topic,{actual:true});dI=proj.delta;dR=dI>0?Math.max(1,Math.round(2*proj.fit)):0;
   wk.pitchCount++;wk.pitches[topic]=(wk.pitches[topic]||0)+1;
   const hidden=proj.fit===SECOND_FIT&&topic!==r.priority&&!rec.known.secondary;
   note=`${proj.label} pitch on ${topic}${proj.priority?' — it is what he cares about':hidden?' — it landed better than expected':''}.`;
  }else if(kind==='offer'){
   rec.offered=true;rec.offerWeek=u.week;dI=OFFER.interest;dR=OFFER.relationship;note='Scholarship offer is out.';
  }else if(kind==='inhome'){
   rec.inHome=true;wk.inHome=true;dI=INHOME.interest;dR=INHOME.relationship;note='The family hosted your staff.';
  }else if(kind==='followup'){
   if(opts.plan==='close'){
    topic='Closing pitch';note=`+${FOLLOW_UP.boost} pitch through the next recruiting update.`;
   }else{
    topic='Build trust';({dI,dR}=trustGains(r,t));
   }
   rec.followUp={week:u.week,plan:opts.plan,dI,dR};
  }else if(kind==='visit'){
   env.scheduleVisit(r,check.visitDate?.week);dR=2;note=`Visit set for week ${r.visitWeek}.`;
   if(check.visitDate)syncScheduledVisit(t,r,opts.focus);else rec.visitedScheduled=true;
  }else if(kind==='keep'){
   rec.keptWeek=u.week;dR=KEEP.relationship;note='He knows you are still in his corner.';
  }
  // Staff assignments: a contact that gains interest gains more in the territory of a strong recruiter.
  const territory=kind!=='followup'&&dI>0&&env.territoryBonus?env.territoryBonus(r,t)||0:0;
  if(territory){dI+=territory;note=`${note?note+' ':''}Territory bonus from your ${r.homeRegion} recruiter.`}
  if(dI)r.interest=clamp(Math.round((r.interest||0)+dI),1,100);
  if(dR){r.relationship=clamp((r.relationship||0)+dR,0,100);if(dR>0&&env.growRecruiterRelationship)env.growRecruiterRelationship(r,t,dR)}
  const week=ensureWeek(t);week.spent+=check.cost;
  if(kind==='followup')week.followUp={id:r.id,name:r.name};
  rec.lastWorkedWeek=u.week;wk.hours+=check.cost;rec.hours=(rec.hours||0)+check.cost;
  const reveals=learn(rec,r,kind,topic);
  const answered=answerRivals(r,kind);
  noteSpend(t,kind,check.cost,answered);
  pushHistory(rec,{week:u.week,kind,cost:check.cost,topic,dI,dR});
  return{ok:true,kind,label:LABELS[kind],cost:check.cost,remaining:hoursLeft(t),dI,dR,topic,note,reveals,answered};
 }
 function withdrawOffer(r,t){
  if(!r||!t)return{ok:false,reason:'No recruit selected.'};
  if(r.committed)return{ok:false,reason:`${r.name} has already committed.`};
  const rec=record(r,t,false);if(!rec.offered)return{ok:false,reason:'There is no offer to withdraw.'};
  rec.offered=false;rec.offerWeek=null;rec.withdrawn=true;env.releaseBid?.(r,t);
  r.interest=clamp(Math.round((r.interest||0)+WITHDRAW.interest),1,100);r.relationship=clamp((r.relationship||0)+WITHDRAW.relationship,0,100);
  pushHistory(rec,{week:universe().week,kind:'withdraw',cost:0,topic:null,dI:WITHDRAW.interest,dR:WITHDRAW.relationship});
  return{ok:true,dI:WITHDRAW.interest,dR:WITHDRAW.relationship};
 }

 // ---------- what the engine asks ----------
 // How many weeks it has been since this recruit was last worked, as of `playedWeek`.
 function weeksSinceWorked(r,t,playedWeek,{stamp=false}={}){
  const rec=record(r,t,stamp);
  let last=rec.lastWorkedWeek;
  if(last==null){
   if(rec.graceWeek==null){if(!stamp)return 0;rec.graceWeek=playedWeek}
   last=rec.graceWeek;
  }
  return Math.max(0,playedWeek-last);
 }
 function effortFromSince(since){
  if(since<=GRACE_WEEKS-1)return{state:'worked',relScale:.75,bumpScale:.75,noiseScale:1,freeze:false,cool:0,relDecay:0};
  if(since<=GRACE_WEEKS-1+WARM_WEEKS)return{state:'warm',relScale:.4,bumpScale:.4,noiseScale:1,freeze:false,cool:0,relDecay:0};
  return{state:'cooling',relScale:0,bumpScale:0,noiseScale:.5,freeze:true,cool:1+Math.min(2,Math.floor((since-2)/2)),relDecay:1};
 }
 // Called inside the weekly pass, after the week counter has moved on, so the week just played is week-1.
 function effort(r,t){return effortFromSince(weeksSinceWorked(r,t,universe().week-1,{stamp:true}))}
 // The same question asked now: what happens to him if the week were played as it stands?
 function previewEffort(r,t){return effortFromSince(weeksSinceWorked(r,t,universe().week))}
 // An offer is necessary, and so is clearing his dealbreaker if he has one, told or not.
 function mayCommit(r,t){return!!t&&!env.challengeBlock?.(t,r)&&hasOffer(r,t)&&!dealbreakerUnmet(r,t)&&!funnelState(r)?.cut}
 // How hard a recent check-in holds a commitment against a flip: full the weeks right after, half after that.
 function keepBoost(r,t){
  const k=record(r,t,false).keptWeek;if(k==null)return 0;
  const age=universe().week-k;return age<=1?KEEP.boost:age===2?KEEP.boostFade:0;
 }
 // Standing bonus to the pitch the program makes, so offers and visits compete against rival programs.
 // An unmet dealbreaker drags it down for as long as it stands.
 function pitchBoost(r,t){
  const x=r?.recruitingActions?.[String(t?.id)];if(!x||x.season!==universe().year)return 0;
  return(x.offered?OFFER.boost:0)+(x.inHome?INHOME.boost:0)+closingBoost(r,x)+(dealbreakerUnmet(r,t)?DEALBREAKER_PITCH:0);
 }

 // ---------- rival reactions ----------
 // Programs that are close to winning a recruit you are working react to what you do: they offer,
 // then host him, then visit the family. A move you have not answered adds to that program's pitch
 // for him, fading over a few weeks, which feeds the same race the weekly pass already runs. Only
 // recruits you have worked get rival activity, so the rest of the class is untouched. Everything is
 // decided from a hash of (recruit, week, program), so no gameplay randomness is drawn.
 const RIVAL_KINDS=['offer','visit','inhome'];
 const RIVAL_HEAT={offer:3,visit:5,inhome:7};
 const RIVAL_BASE={offer:3,visit:4,inhome:4},RIVAL_MIN_WEEK={offer:1,visit:3,inhome:6},RIVAL_LOOKS=3,RIVAL_MATCH_BONUS=5,RIVAL_STAR_BONUS=4;
 const RIVAL_FULL_AGE=1,RIVAL_FADE_AGE=3,RIVAL_KEEP=12;
 // What answers what: your offer answers theirs, a visit (or in-home) answers a visit, only an in-home answers an in-home.
 const ANSWERS={offer:['offer','keep'],visit:['visit','inhome','keep'],inhome:['inhome','keep']};
 const RIVAL_VERB={offer:'offered',visit:'is hosting him',inhome:'is visiting the family'};
 function rivalState(r){const w=r?.rivalWatch;return w&&w.season===universe().year?w:null}
 function rivalEnsure(r){const u=universe();if(!r.rivalWatch||r.rivalWatch.season!==u.year)r.rivalWatch={season:u.year,stages:{},events:[]};return r.rivalWatch}
 // `answered` holds the week it was answered, which can be 0 in the opening preseason, so never test it for truthiness.
 const isAnswered=ev=>ev.answered!==false&&ev.answered!=null;
 const eventAge=ev=>universe().week-ev.week;
 const eventWeight=ev=>{const a=eventAge(ev);return a<=RIVAL_FULL_AGE?1:a<=RIVAL_FADE_AGE?.5:0};
 // Pitch points a program has added against you for this recruit right now.
 function rivalHeat(r,teamName){
  const w=rivalState(r);if(!w)return 0;
  let h=0;for(const ev of w.events)if(ev.team===teamName&&!isAnswered(ev))h+=ev.heat*eventWeight(ev);
  return h;
 }
 // Interest he loses to the weekly pass for every live move you have not answered: a rival offer or
 // visit makes him wonder about you. Heat alone moved the race by under a point a week, which is too
 // quiet to be a decision; this is the part you can feel on the board.
 function rivalPressure(r){
  const w=rivalState(r);if(!w)return 0;
  let n=0;for(const ev of w.events)if(!isAnswered(ev))n+=Math.round(ev.heat*eventWeight(ev)*.5);
  return n;
 }
 function answeredAlready(r,t,kind){
  const rec=record(r,t,false);
  return kind==='offer'?!!rec.offered:kind==='visit'?(!!rec.offered&&(!!r.visitWeek||!!rec.inHome)):!!rec.inHome;
 }
 function addRivalEvent(r,t,team,kind){
  const u=universe(),w=rivalEnsure(r),idx=RIVAL_KINDS.indexOf(kind);if(idx<0)return null;
  w.stages[team]=Math.max(w.stages[team]||0,idx+1);
  const ev={id:`${r.id}|${team}|${kind}`,team,kind,week:u.week,heat:RIVAL_HEAT[kind],answered:!r.committed&&answeredAlready(r,t,kind)?u.week:false};
  w.events.push(ev);
  while(w.events.length>RIVAL_KEEP){
   const i=w.events.findIndex(e=>isAnswered(e)||eventAge(e)>RIVAL_FADE_AGE);w.events.splice(i>=0?i:0,1);
  }
  return ev;
 }
 // One roll per worked recruit per week, for one of his closest rivals, on that rival's next step.
 function generateRivals(recruits,t){
  const u=universe(),made=[];
  for(const r of recruits||[]){
   // Your own commitments draw interest from rivals once flip season opens.
   if(r.committed){if(r.committed!==t.name||u.week<KEEP.fromWeek)continue}else if(!r.targeted)continue;
   const rec=record(r,t,false);if(rec.lastWorkedWeek==null)continue;
   const top=env.topRivals(r,t,RIVAL_LOOKS);if(!top.length)continue;
   const w=rivalEnsure(r);
   // Each close rival rolls on its own next step; a recruit gets at most one new move a week.
   for(const pick of top){
    const stage=w.stages[pick]||0;if(stage>=RIVAL_KINDS.length)continue;
    const kind=RIVAL_KINDS[stage];if(u.week<RIVAL_MIN_WEEK[kind])continue;
    const p=RIVAL_BASE[kind]+(answeredAlready(r,t,kind)?RIVAL_MATCH_BONUS:0)+((r.stars||3)>=4?RIVAL_STAR_BONUS:0);
    if(hash(`${r.id}|${u.year}|${u.week}|${pick}|roll`)%100>=p)continue;
    made.push(addRivalEvent(r,t,pick,kind));break;
   }
  }
  return made;
 }
 function answerRivals(r,kind){
  const w=rivalState(r);if(!w)return 0;let n=0;
  for(const ev of w.events)if(!isAnswered(ev)&&ANSWERS[ev.kind].includes(kind)){ev.answered=universe().week;n++}
  return n;
 }
 // Newest first, with where each one stands.
 function rivalMoves(r){
  const w=rivalState(r);if(!w)return[];
  return w.events.map(ev=>({team:ev.team,kind:ev.kind,week:ev.week,heat:ev.heat,verb:RIVAL_VERB[ev.kind],answerWith:r.committed?['keep']:ANSWERS[ev.kind].filter(k=>k!=='keep'),
   state:isAnswered(ev)?'answered':eventAge(ev)>RIVAL_FADE_AGE?'lapsed':'live',cost:Math.round(ev.heat*eventWeight(ev)*10)/10})).reverse();
 }
 function liveMoves(r){return rivalMoves(r).filter(m=>m.state==='live')}
 function unansweredMoves(recruits,t){
  const out=[];
  for(const r of recruits||[]){if(r.committed?r.committed!==t.name:!r.targeted)continue;const m=liveMoves(r);if(m.length)out.push({recruit:r,moves:m})}
  return out;
 }

 // ---------- private recruiting timelines ----------
 function funnelOn(){return true}
 function timelineProfile(r){
  const seed=`${universe().rng?.seed??0}|${universe().year}|${r.id}|timeline-v2`;
  const roll=tag=>hash(`${seed}|${tag}`);
  const threshold=56+roll('threshold')%37+((r.stars||3)>=4?4:0);
  return{seed,threshold,tempo:(roll('tempo')%15)-7,
   wide:.43+(roll('wide')%17)/100,narrow:.70+(roll('narrow')%17)/100,public:roll('public')%100<23,
   patient:threshold>=78};
 }
 function funnelState(r){const f=r?.funnel;return f&&f.season===universe().year?f:null}
 function ensureFunnel(r){
  const u=universe(),old=funnelState(r);
  if(old?.version===2)return old;
  // Old Top 5/3 cuts and completed decisions are facts. A formerly visible deadline is not an
  // announcement in the new system. Keep the facts, retire only the synthetic countdown.
  r.funnel={version:2,season:u.year,readiness:0,lastWeek:null,top5:old?.top5||null,top3:old?.top3||null,
   cut:old?.cut||null,decided:old?.decided||null,announcement:null};
  return r.funnel;
 }
 function standings(r,t){
  const bonus=((r.interest||0)-INTEREST_PIVOT)*INTEREST_WEIGHT;
  return env.rankTeams(r,t).map(x=>x.name===t.name?{...x,score:x.score+bonus}:x).sort((a,b)=>b.score-a.score);
 }
 function eligible(r,t,name){return env.canTake(name)&&(!env.wants||env.wants(name,r))&&(name!==t.name||mayCommit(r,t))}
 function timingRead(r,t,f,ranked,profile){
  const w=universe().week,possible=ranked.filter(x=>eligible(r,t,x.name)),leader=possible[0],gap=leader?leader.score-(possible[1]?.score??leader.score-12):0;
  const visitDone=!!f.visitCompleted||(Number.isInteger(r.visitWeek)&&r.visitWeek>0&&r.visitWeek<=w);
  const inHome=Object.values(r.recruitingActions||{}).some(x=>x.season===universe().year&&x.inHome);
  const visits=(visitDone?5:0)+(inHome?3:0);
  const fit=leader?clamp((leader.score-85)*.22,-7,7):-10,clarity=leader?clamp(gap*1.1-4,-4,8):-5;
  const uncertainty=hash(`${profile.seed}|week|${w}`)%9-4;
  const readiness=Math.max(0,(w-2)*8.5+profile.tempo+fit+clarity+visits+uncertainty);
  return{readiness,leader:leader?.name||null,gap,visitDone,pendingVisit:Number.isInteger(r.visitWeek)&&r.visitWeek>w,possible};
 }
 // Cuts follow independently varied readiness bands, not "three weeks until a decision".
 function applyCuts(r,t,f,ranked,profile){
  const w=universe().week,ratio=f.readiness/profile.threshold;
  // A list published before you showed any interest does not shut you out of his recruitment.
  // You are only cut when you were pursuing him (on your board or holding your offer).
  const involved=r.targeted||hasOffer(r,t);
  const note=kind=>{if(involved&&!f.cut&&!f[kind].includes(t.name))f.cut={week:w,at:kind}};
  const keepsYou=()=>hasOffer(r,t)&&(r.interest||0)>=SAFETY_INTEREST&&!dealbreakerUnmet(r,t);
  const pick=(names,size)=>{const list=names.slice(0,size);if(!list.includes(t.name)&&names.includes(t.name)&&keepsYou())list[Math.min(size-1,list.length)]=t.name;return list};
  // Late interest: a program that arrives after his Top 5 is out can still earn a place with an
  // offer and real interest, until he narrows to his finalists. It takes his fifth spot.
  if(involved&&f.top5&&!f.top3&&!f.cut&&!f.top5.includes(t.name)&&keepsYou()){f.top5=[...f.top5.slice(0,TOP_WIDE-1),t.name];f.added={week:w,at:'top5'}}
  if(!f.top5&&w>=3&&ratio>=profile.wide){f.top5=pick(ranked.map(x=>x.name),TOP_WIDE);note('top5')}
  if(!f.top3&&f.top5&&w>=4&&ratio>=profile.narrow){f.top3=pick(ranked.map(x=>x.name).filter(n=>f.top5.includes(n)),TOP_NARROW);note('top3')}
 }
 function decide(r,t,ranked){
  const f=ensureFunnel(r),u=universe(),finalists=f.top3||f.top5||ranked.slice(0,TOP_NARROW).map(x=>x.name);
  const score=n=>ranked.find(x=>x.name===n)?.score??-1e9;
  const noise=n=>(hash(`${timelineProfile(r).seed}|${n}|decide`)%(DECIDE_NOISE*2+1))-DECIDE_NOISE;
  const order=finalists.filter(n=>eligible(r,t,n)).sort((a,b)=>(score(b)+noise(b))-(score(a)+noise(a)));
  for(const name of [...order,...ranked.map(x=>x.name).filter(n=>!finalists.includes(n)&&eligible(r,t,n))]){
   if(env.commit(r,name)){const fallback=!finalists.includes(name);f.decided={team:name,week:u.week,...(fallback?{fallback:true}:{})};return{team:name,won:name===t.name,finalists,fallback,listed:finalists.includes(t.name),offered:hasOffer(r,t)}}
  }
  return null;
 }
 function runFunnel(recruits,t){
  const out={decided:[],cut:[]};if(!t)return out;
  const u=universe(),w=u.week;
  for(const r of recruits||[]){
   if(r.committed)continue;
   const had=funnelState(r)?.cut,f=ensureFunnel(r);
   if(f.lastWeek===w)continue;
   // A reopened recruitment gets a fresh list and at least one week to hear from schools. Do not
   // undo the engine's decommitment by recommitting him in the same advance.
   const justReopened=(u.decommitLog||[]).some(e=>e.id===r.id&&e.year===u.year&&e.week===w&&!e.to);
   if(f.decided||justReopened){f.lastWeek=w;f.decided=null;f.top5=null;f.top3=null;f.cut=null;f.announcement=null;f.signingDay=false;f.reopenedWeek=w;continue}
   const profile=timelineProfile(r),ranked=standings(r,t),read=timingRead(r,t,f,ranked,profile);
   f.lastWeek=w;
   f.readiness=read.readiness;if(read.visitDone)f.visitCompleted=true;f.context=read.pendingVisit?'visit':read.gap<8?'competition':profile.patient?'patient':'fit';
   applyCuts(r,t,f,ranked,profile);
   if(r.targeted&&!had&&f.cut&&f.cut.week===w)out.cut.push(r);
   // On the first load of a midseason legacy save, spread the transition over a few advances.
   // Never let importing or inspecting it trigger a mass commitment immediately.
   const migration=u.recruitingActions?.timelineMigrationWeek;
   if(u.recruitingActions?.timelineMigrationYear===u.year&&Number.isInteger(migration)&&w<=migration+hash(`${profile.seed}|migration`)%3)continue;
   if(w<5)continue;
   // He pushed his decision past the regular season; signing day settles it.
   if(f.signingDay)continue;
   const notice=w+2+hash(`${profile.seed}|notice`)%2;
   if(profile.public&&!f.announcement&&notice<=LAST_WEEK&&f.readiness>=profile.threshold-12){
    f.announcement={week:notice,announcedAt:w,postponed:false,reason:null,leader:read.leader};
   }
   const a=f.announcement;
   if(a?.week!=null){
    // A date past the last recruiting week (saved by v0.29.0) comes due on the final pass.
    if(w<a.week&&w<LAST_WEEK)continue;
    const changed=a.leader&&read.leader!==a.leader;
    const close=read.gap<8&&hash(`${profile.seed}|delay`)%100<18;
    if(!a.postponed&&(read.pendingVisit||(changed&&f.readiness<profile.threshold+5)||close||f.readiness<profile.threshold)){
     const later=w+1+hash(`${profile.seed}|delay-length`)%2;a.postponed=true;
     if(later>LAST_WEEK){a.week=null;f.signingDay=true;a.reason='He has pushed his decision to signing day.';continue}
     a.week=later;
     a.reason=read.pendingVisit?'He wants to finish his scheduled visit.':changed?'The schools at the top of his list have changed.':close?'He is still weighing a close race.':'He wants more time to be sure of his fit.';
     continue;
    }
   }
   if(f.readiness<profile.threshold){
    if(a?.postponed&&a.week!=null&&w>=a.week){a.week=null;a.reason='He has reopened his timeline while he weighs his options.'}
    continue;
   }
   const res=decide(r,t,ranked);
   if(res&&r.targeted)out.decided.push({recruit:r,...res});
   if(!res&&a?.week!=null){a.week=null;a.reason='His available scholarship options changed, so he has reopened his timeline.'}
  }
  return out;
 }
 // All uncommitted prospects use this process. The core's old weekly lottery cannot bypass it,
 // even when a coach adds or removes a prospect from the board.
 function holds(r,t){return!!t&&!r.committed}
 // Public information only. No private threshold, probability or countdown escapes this adapter.
 function funnelStatus(r,t){
  const f=funnelState(r),a=f?.version===2?f.announcement:null;
  const stage=r.committed?'decided':f?.cut?'cut':f?.top3?'top3':f?.top5?'top5':'open';
  const close=(r.relationship||0)>=55;
  const waiting=!r.committed&&!!f?.signingDay;
  const profile=timelineProfile(r),near=close&&!waiting&&f?.version===2&&f.readiness>=profile.threshold-12;
  const pending=Number.isInteger(r.visitWeek)&&r.visitWeek>universe().week;
  const clue=r.committed?'Committed':a?.week!=null?`Announced week ${a.week}`:waiting?'Waiting for signing day':pending?'Taking visits':near?'A decision could come soon':f?.top3?'Weighing his finalists':f?.top5?'Narrowing his list':'Exploring his options';
  const detail=!close?null:f?.context==='visit'?'He wants to finish his visits before settling on a school.':f?.context==='competition'?'He is comparing closely matched schools.':f?.context==='patient'?'He prefers to take his time and be sure.':'Finding the right fit is bringing him closer to a choice.';
  // v0.31: a prospect on your board who is close to his next cut. Qualitative only: which list is coming and
  // whether your visible standing (an offer, interest of 65 or more) holds a place; never a week or a number.
  const narrowing=narrowingFor(r,t,f,profile);
  return{on:true,stage,top5:f?.top5||null,top3:f?.top3||null,cut:f?.cut||null,announcedWeek:a?.week??null,
   announcement:a?{week:a.week,announcedAt:a.announcedAt,postponed:a.postponed,reason:a.reason}:null,clue,detail,
   soon:!r.committed&&!f?.cut&&((a?.week!=null&&a.week<=universe().week+1)||near),narrowing};
 }
 const NARROWING_MARGIN=.12;
 function narrowingFor(r,t,f,profile){
  if(!t||!r?.targeted||r.committed||f?.version!==2||f.cut||f.signingDay||!Number.isFinite(f.readiness))return null;
  const ratio=f.readiness/profile.threshold;
  const list=!f.top5&&ratio>=profile.wide-NARROWING_MARGIN?'top5':f.top5&&!f.top3&&f.top5.includes(t.name)&&ratio>=profile.narrow-NARROWING_MARGIN?'top3':null;
  if(!list)return null;
  const offered=hasOffer(r,t),interested=(r.interest||0)>=SAFETY_INTEREST;
  // Interest and offers are on the card already; a hidden dealbreaker is never revealed here.
  return{list,offered,interested,safe:offered&&interested};
 }
 function narrowingWithoutYou(recruits,t){
  const out=[];
  for(const r of recruits||[]){if(!r?.targeted||r.committed)continue;const n=funnelStatus(r,t).narrowing;if(n&&!n.safe)out.push({recruit:r,...n})}
  return out.sort((a,b)=>(a.recruit.nationalRank||1e9)-(b.recruit.nationalRank||1e9));
 }
 function decisionsDue(recruits,t,within=1){
  const w=universe().week,out=[];
  for(const r of recruits||[]){
   if(!r.targeted||r.committed)continue;
   const s=funnelStatus(r,t);if(s.cut)continue;
   if(s.announcedWeek!=null?s.announcedWeek<=w+within:s.soon)out.push({recruit:r,announcedWeek:s.announcedWeek,clue:s.clue});
  }
  return out.sort((a,b)=>(a.announcedWeek??Infinity)-(b.announcedWeek??Infinity)||String(a.recruit.id).localeCompare(String(b.recruit.id)));
 }

 // ---------- the season's ledger and the week's news ----------
 // What the desk did over the year, kept on the program so the season review can tell it straight.
 const LEDGER_KEEP=40;
 function readLedger(t){const l=t?.recruitingSeason;return l&&l.year===universe().year?l:null}
 function ledger(t){
  const y=universe().year;
  if(!t.recruitingSeason||t.recruitingSeason.year!==y)t.recruitingSeason={year:y,hours:0,budget:0,actions:{},won:[],lost:[],cut:[],flipped:[],rivalMoves:0,answered:0};
  return t.recruitingSeason;
 }
 const who=r=>({id:r.id,name:r.name,pos:r.pos,stars:r.stars||0});
 const keepLast=(list,x)=>{list.push(x);if(list.length>LEDGER_KEEP)list.splice(0,list.length-LEDGER_KEEP)};
 function noteSpend(t,kind,cost,answered){const l=ledger(t);l.hours+=cost;l.actions[kind]=(l.actions[kind]||0)+1;l.answered+=answered||0}
 // One weekly pass: what the funnel did, which commitments flipped away, how many rival moves appeared.
 // Returns this week's entries so the news can be built from exactly what was recorded.
 function noteWeek(t,{decided=[],cut=[],flipped=[],rivalMoves=0}={}){
  const l=ledger(t),w=universe().week,out={won:[],lost:[],cut:[],flipped:[]};
  l.budget+=hoursBudgetFor(t);l.rivalMoves+=rivalMoves;
  for(const d of decided){
   const base={...who(d.recruit),week:w};
   if(d.won){keepLast(l.won,base);out.won.push(base)}
   else{const x={...base,team:d.team,listed:!!d.listed,offered:!!d.offered,fallback:!!d.fallback};keepLast(l.lost,x);out.lost.push(x)}
  }
  for(const r of cut){
   const f=funnelState(r),at=f?.cut?.at||'top5';
   const x={...who(r),week:w,at,list:(f?.[at]||[]).filter(n=>n!==t.name).slice(0,5)};keepLast(l.cut,x);out.cut.push(x);
  }
  for(const {recruit,to} of flipped){const x={...who(recruit),week:w,team:to||null};keepLast(l.flipped,x);out.flipped.push(x)}
  return out;
 }
 // Why a recruit went elsewhere, in the plainest terms the records support.
 function lostWhy(x){
  if(x.fallback)return'None of his finalists had room, so he took the best program that did.';
  if(!x.listed)return'You were not on his final list.';
  if(!x.offered)return'You were on his final list, but you never made him an offer.';
  return`You were on his final list and he chose ${x.team}.`;
 }
 const starsOf=x=>'★'.repeat(x.stars||0);
 // Hub items for the week just played. Commitments to you already have their own "COMMITMENT" item.
 function newsItems(t){
  const last=t?.recruitingLastWeek,u=universe();
  if(!last||last.year!==u.year||last.week!==u.week-1||!last.funnel)return[];
  const f=last.funnel,items=[],label=x=>`${starsOf(x)} ${x.pos} ${x.name}`.trim();
  for(const x of f.lost||[])items.push({type:'bad-news',tab:'recruiting',recruit:x.id,kicker:'LOST',importance:46+(x.stars||0)*4,main:`${label(x)} chose ${x.team}`,sub:lostWhy(x)});
  for(const x of f.cut||[])items.push({type:'alert',tab:'recruiting',recruit:x.id,kicker:'CUT',importance:40+(x.stars||0)*3,main:`${label(x)} cut you from his Top ${x.at==='top3'?3:5}`,sub:x.list?.length?`His list: ${x.list.join(', ')}`:'You are out for the season.'});
  for(const x of last.flipped||[])items.push({type:'bad-news',tab:'recruiting',recruit:x.id,kicker:'FLIPPED',importance:64+(x.stars||0)*3,main:`${label(x)} flipped${x.team?` to ${x.team}`:''}`,sub:'A rival moved on a commitment. Check in on commitments from week 5.'});
  return items;
 }
 // The year in one place, for the season review. Null when the desk did nothing.
 function deskSummary(t){
  const l=readLedger(t);if(!l||(!l.hours&&!l.won.length&&!l.lost.length&&!l.cut.length&&!l.flipped.length))return null;
  const best=list=>list.slice().sort((a,b)=>b.stars-a.stars||a.week-b.week)[0]||null;
  const bw=best(l.won),bl=best(l.lost);
  return{hours:l.hours,budget:l.budget,actions:{...l.actions},won:l.won.length,lost:l.lost.length,cut:l.cut.length,flipped:l.flipped.length,
   rivalMoves:l.rivalMoves,answered:Math.min(l.answered,l.rivalMoves),neverOffered:l.lost.filter(x=>x.listed&&!x.offered).length,
   biggestWin:bw,biggestLoss:bl?{...bl,why:lostWhy(bl)}:null};
 }

 // ---------- board status ----------
 function status(r,t){
  const rec=record(r,t,false),u=universe(),open=!r.committed;
  const worked=rec.lastWorkedWeek===u.week,pe=open&&r.targeted?previewEffort(r,t):null,blocked=knownBlock(r,t);
  return{
   offered:!!rec.offered,inHome:!!rec.inHome,worked,blocked,rivals:open||r.committed===t.name?liveMoves(r):[],cut:!!funnelState(r)?.cut,
   cooling:!!pe&&!worked&&pe.state==='cooling',
   warm:!!pe&&!worked&&pe.state==='warm',
   ready:open&&r.targeted&&!rec.offered&&!blocked&&(r.interest||0)>=68,
   history:rec.history.slice(-3).reverse()
  };
 }
 function workload(recruits,t){
  const targets=(recruits||[]).filter(r=>r?.targeted&&!r.committed);
  let worked=0,cooling=0,ready=0,rivals=0;
  for(const r of targets){const s=status(r,t);if(s.worked)worked++;if(s.cooling)cooling++;if(s.ready)ready++;rivals+=s.rivals.length}
  // A commitment under pressure is part of the same list: it is the one you cannot afford to ignore.
  for(const r of recruits||[])if(r?.committed===t.name)rivals+=liveMoves(r).length;
  return{targets:targets.length,worked,cooling,ready,rivals,offersOut:offersOut(recruits,t),offerLimit:offerLimit(t),left:hoursLeft(t),budget:hoursBudgetFor(t)};
 }

 // ---------- staff work ----------
 // What the staff does when told to work the board: warm everyone, hand out the offers that are ripe,
 // then spend what is left on the best-fitting pitches. It never books visits or in-homes; those are
 // yours to call. Fully deterministic, so it consumes no gameplay randomness.
 function staffPlan(recruits,t,{maxOffers=4,maxPitches=3}={}){
  const policy=['balanced','stars','upside','regional'].includes(t?.recruitingPolicy)?t.recruitingPolicy:'balanced';
  const score=r=>policy==='stars'?(r.stars||0)*100-(r.nationalRank||1e9)*.01:policy==='upside'?(r.scoutUp||r.scout||0)-(r.stars||0)*5:policy==='regional'?((t.pipelines?.[r.homeRegion]||0)*.15+(env.territoryBonus?.(r,t)||0)*5)-(r.nationalRank||1e9)*.01:-(r.nationalRank||1e9);
  const targets=(recruits||[]).filter(r=>r?.targeted&&!r.committed&&!funnelState(r)?.cut).sort((a,b)=>score(b)-score(a));
  const done={calls:0,pitches:0,offers:0,keeps:0,hours:0};
  const run=(r,kind,opts)=>{const out=perform(r,t,kind,opts);if(out.ok){done.hours+=out.cost;if(kind==='call')done.calls++;else if(kind==='keep')done.keeps++;else if(kind==='pitch')done.pitches++;else if(kind==='offer')done.offers++}return out.ok};
  // A commitment with a rival circling is the first thing worth two hours.
  for(const r of recruits||[])if(r?.committed===t.name&&liveMoves(r).length)run(r,'keep');
  let n=0;
  // Staff do not offer a recruit who has told them they cannot clear his dealbreaker.
  // A rival's offer is worth answering sooner than an interest threshold would suggest.
  const rivalOffered=r=>liveMoves(r).some(m=>m.kind==='offer');
  // A recruit who has put you on his list cannot choose you without an offer, and two hours is cheap for that.
  const onHisList=r=>{const f=funnelState(r);return!!f&&!f.cut&&(f.top3||f.top5||[]).includes(t.name)};
  for(const r of targets){if(n>=maxOffers)break;if(!hasOffer(r,t)&&!knownBlock(r,t)&&((r.interest||0)>=STAFF_OFFER_AT||((r.interest||0)>=40&&rivalOffered(r))||onHisList(r))&&run(r,'offer'))n++}
  for(const r of targets)if(!workedThisWeek(r,t))run(r,'call');
  let p=0;
  for(const r of targets){
   if(p>=maxPitches)break;
   const best=pitchOptions(r,t)[0];
   if(best&&best.delta>=4&&run(r,'pitch',{topic:best.topic}))p++;
  }
  return done;
 }

 // ---------- automation ----------
 // "Staff handle recruiting": every week, before it plays, the staff spend whatever hours the coach
 // left unspent using the staff plan. The coach can still act first and the staff fill in around it.
 function isAuto(u){return!!u?.recruitingActions?.auto}
 function setPolicy(t,policy){if(!t||!['balanced','stars','upside','regional','portal'].includes(policy))return false;t.recruitingPolicy=policy;return policy}
 function setAuto(u,on){
  if(!u)return false;
  u.recruitingActions??={version:1,year:u.year,week:u.week};
  u.recruitingActions.auto=!!on;return u.recruitingActions.auto;
 }

 // ---------- one-time migration ----------
 // A save from before the Recruiting Desk has targets that were committing on interest alone.
 // Treat those as already offered so nothing in flight changes under the player.
 function grandfather(u,t){
  // Without a controlled program there is nothing to grandfather yet; try again on the next load.
  if(!u||u.recruitingActions||!t)return false;
  u.recruitingActions={version:1,year:u.year,week:u.week,migrated:true};
  for(const r of u.recruits||[]){
   if(!r.targeted||r.committed)continue;
   const rec=record(r,t,true);rec.offered=true;rec.offerWeek=u.week;rec.grandfathered=true;
  }
  return true;
 }

 return{COSTS,LABELS,INHOME,OFFER,WEEKEND_CAP,VISIT_FOCUSES,visitFocusFit,visitHostsFor,syncScheduledVisit,visitWeekend,visitWeekendOwner:weekendOwner,visitDates,prepareWeekend,weekendPitch,finishWeekend,cancelWeekend,
  hoursBudgetFor,weekInfo,ensureWeek,hoursLeft,isActive,record,weekState,workedThisWeek,followUp,
  offerLimit,offersOut,hasOffer,topicStrength,motivesFor,dealbreakerUnmet,intel,knownBlock,pitchProjection,pitchOptions,narrowingAdvice,availability,perform,withdrawOffer,
  effort,previewEffort,effortFromSince,weeksSinceWorked,mayCommit,pitchBoost,status,workload,staffPlan,isAuto,setAuto,setPolicy,funnelOn,funnelState,funnelStatus,narrowingWithoutYou,runFunnel,holds,decisionsDue,keepBoost,noteWeek,newsItems,deskSummary,rivalHeat,rivalPressure,addRivalEvent,generateRivals,answerRivals,rivalMoves,liveMoves,unansweredMoves,grandfather};
}

if(typeof module==='object'&&module.exports){
 module.exports={makeRecruitingActionSystem};
}else{
 const recruitingActions=makeRecruitingActionSystem({
  getUniverse:()=>universe,clamp,priorities:PRIORITIES,
  hoursBonus:t=>globalThis.DynastyFacilities&&t&&t.name===$('#userTeam')?.value?globalThis.DynastyFacilities.hoursBonus(t):0,
  scholarshipCapacity:t=>scholarshipCapacity(t),
  releaseBid:(r,t)=>releaseRecruitNil(r,t),
  unitStrength:(t,pos)=>unitCached(t,pos),
  schemeFit:(t,r)=>recruitSchemeFit(t,r),
  distance:(t,r)=>recruitDistance(t,r),
  challengeBlock:(t,r)=>dynastyRecruitAllowed(t,r)?null:UNDERDOG_RULE,
  recruitBlocked:(t,r)=>recruitBlocked(t,r),
  growRecruiterRelationship:(r,t,gain)=>growRecruiterRelationship(r,t,gain),
  ensureTargeted:(r,t)=>{if(!r.targeted)r.targeted=true;firstRecruitEvaluation(r,t)},
  scheduleVisit:(r,week)=>scheduleVisitBeforeRecruitingActions(r,week),
  isRivalry:(t,g)=>isRivalryGame(t,g),
  // Every program ranked by how it stands with him this week: the pitch it makes (rival heat and your own
  // offers and visits included), plus the pull a recruit on your board feels toward you.
  rankTeams:(r,t)=>{
   // Reuse the core's stable real shortlist and this week's explored leader. Only widen to the
   // whole league if those schools cannot offer a place; 2,800 prospects need not re-rank 120
   // schools every week. Include existing finalists so a published list is never lost to caching.
   const names=new Set([...recruitAiList(r).map(x=>x.name),r.leader,t.name,...(r.funnel?.top5||[]),...(r.funnel?.top3||[])]);
   let pool=universe.teams.filter(x=>names.has(x.name)&&!recruitBlocked(x,r));
   if(!pool.some(x=>x.id!==t.id&&canTakeCommit(x.name)&&aiWantsRecruit(x,r)))pool=universe.teams.filter(x=>!recruitBlocked(x,r));
   return pool.map(x=>({name:x.name,score:recruitPitch(x,r)+(x.id===t.id?(r.relationship||0)*.12:0)})).sort((a,b)=>b.score-a.score);
  },
  canTake:name=>canTakeCommit(name),
  wants:(name,r)=>aiWantsRecruit(T(name),r),
  territoryBonus:(r,t)=>t?.name===$('#userTeam')?.value?globalThis.DynastyStaffAssignments?.recruitBonus(r,t)||0:0,
  commit:(r,name)=>commitRecruit(r,name),
  // The programs closest to winning him, other than yours, by the pitch they would make on their own.
  topRivals:(r,t,n)=>universe.teams.filter(x=>x.id!==t.id&&!recruitBlocked(x,r)&&canTakeCommit(x.name))
   .map(x=>({name:x.name,score:recruitPitchBeforeRecruitingActions(x,r)})).sort((a,b)=>b.score-a.score).slice(0,n).map(x=>x.name)
 });
 globalThis.DynastyRecruitingActions=recruitingActions;
 // Null when the staff have recruiting, so the weekly reminder to spend hours stays quiet.
 // For the weekly reminder: how many live rival moves are on the board, and who they are on.
 globalThis.DynastyRecruitingRivals=t=>{
  if(!t||!universe?.recruits)return null;
  const rows=recruitingActions.unansweredMoves(universe.recruits,t);
  return{count:rows.reduce((n,x)=>n+x.moves.length,0),names:rows.slice(0,3).map(x=>x.recruit.name)};
 };
 // The week's recruiting news for the This Week list, and the year's summary for the season review.
 globalThis.DynastyRecruitingNews=t=>t?recruitingActions.newsItems(t):[];
 globalThis.DynastyRecruitingSeason=t=>t?recruitingActions.deskSummary(t):null;
 // Recruits who pick a school on this advance or the next.
 globalThis.DynastyRecruitingDecisions=t=>{
  if(!t||!universe?.recruits)return null;
  const rows=recruitingActions.decisionsDue(universe.recruits,t,1);
  return{count:rows.length,names:rows.slice(0,3).map(x=>x.recruit.name),unoffered:rows.filter(x=>!recruitingActions.hasOffer(x.recruit,t)).length};
 };
 // v0.31: board prospects close to a cut that your offer and interest would not yet survive.
 globalThis.DynastyRecruitingNarrowing=t=>{
  if(!t||!universe?.recruits)return null;
  const rows=recruitingActions.narrowingWithoutYou(universe.recruits,t);
  return{count:rows.length,names:rows.slice(0,3).map(x=>x.recruit.name),unoffered:rows.filter(x=>!x.offered).length};
 };
 globalThis.DynastyRecruitingWeek=t=>t&&!recruitingActions.isAuto(universe)?recruitingActions.weekInfo(t):null;

 // --- engine hooks ---
 recruitEffort=function(r,t){
  const e=recruitingActions.effort(r,t);
  if(e.state==='cooling')passCooled.push(r.id);
  const pressure=recruitingActions.rivalPressure(r);
  return pressure?{...e,cool:e.cool+pressure}:e;
 };
 userMayCommit=function(r,t){return recruitingActions.mayCommit(r,t)};
 recruitHolds=function(r,u){return recruitingActions.holds(r,u)};
 recruitKeepBoost=function(r,u){return recruitingActions.keepBoost(r,u)};
 let passCooled=[];
 const recruitPitchBeforeRecruitingActions=recruitPitch;
 recruitPitch=function(t,r){
  const base=recruitPitchBeforeRecruitingActions(t,r);
  if(!r.recruitingActions&&!r.rivalWatch)return base;
  // Your edge only exists for you; a rival's heat only for that rival.
  const boost=recruitingActions.pitchBoost(r,t)+recruitingActions.rivalHeat(r,t.name);
  return boost?base+boost:base;
 };
 // A campus visit costs hours; cancelling one is free but gives nothing back.
 const scheduleVisitBeforeRecruitingActions=scheduleVisit;
 scheduleVisit=function(r){
  const t=selected();
  if(r.visitWeek){
   if(!recruitingActions.visitWeekendOwner(r))return scheduleVisitBeforeRecruitingActions(r);
   const res=recruitingActions.cancelWeekend(r,t);
   setStatus(res.ok?res.note:res.reason);
   if(res.ok)autosaveAfter('management');
   return;
  }
  const res=recruitingActions.perform(r,t,'visit');
  setStatus(res.ok?`${res.label}: ${r.name}. ${res.note} ${res.remaining} recruiting hour${res.remaining===1?'':'s'} left.`:res.reason);
 };
 const scheduledVisitPitchBeforeRecruitingActions=scheduledVisitPitch;
 let settlingWeekend=null;
 scheduledVisitPitch=function(r,t,game){
  return recruitingActions.weekendPitch(settlingWeekend,r,t,scheduledVisitPitchBeforeRecruitingActions(r,t,game));
 };
 const advanceRecruitingBeforeRecruitingActions=advanceRecruiting;
 advanceRecruiting=function(){
  const t=selected(),playedWeek=universe.week-1;passCooled=[];
  // Existing commitments still get flip pressure; visits and this week's work update before readiness.
  const held=t?new Set(universe.recruits.filter(r=>r.committed===t.name).map(r=>r.id)):null;
  const weekend=recruitingActions.prepareWeekend(t),oldWeek=t?.recruitingLastWeek;
  let out;settlingWeekend=weekend;
  try{out=advanceRecruitingBeforeRecruitingActions()}finally{settlingWeekend=null}
  // v0.34: the funnel and rival moves ask every program's scholarship limit for every prospect. Rosters cannot change
  // here either (commitments fill classes, not rosters), so the pass's capacity cache covers them too.
  let funnel,rivalMoves=0;passCapacity=new Map();
  try{funnel=recruitingActions.runFunnel(universe.recruits,t);if(t)rivalMoves=recruitingActions.generateRivals(universe.recruits,t).length}finally{passCapacity=null}
  if(t){
   for(const r of funnel.cut)releaseRecruitNil(r,t);
   // The hours ledger still describes the week just played, because the counter has already moved on.
   const w=t.recruitingWeek&&t.recruitingWeek.year===universe.year&&t.recruitingWeek.week===playedWeek?t.recruitingWeek:null;
   const visits=recruitingActions.finishWeekend(weekend);
   const priorVisits=oldWeek?.year===universe.year&&oldWeek.week===playedWeek?oldWeek.visits||[]:[];
   t.recruitingLastWeek={year:universe.year,week:playedWeek,spent:w?w.spent:0,budget:recruitingActions.hoursBudgetFor(t),cooled:passCooled.slice(0,12),cooledCount:passCooled.length,rivalMoves,
    funnel:null,flipped:[],visits:[...priorVisits,...visits]};
   // Your commitments that left during the pass, then everything the week did, recorded once.
   const flipped=universe.recruits.filter(r=>held.has(r.id)&&r.committed!==t.name).map(r=>({recruit:r,to:r.committed}));
   const week=recruitingActions.noteWeek(t,{decided:funnel.decided,cut:funnel.cut,flipped,rivalMoves});
   t.recruitingLastWeek.funnel={won:week.won,lost:week.lost,cut:week.cut};t.recruitingLastWeek.flipped=week.flipped;
  }
  return out;
 };
 // Universes created from here on never need the migration; only saves that predate the desk do.
 const initUniverseBeforeRecruitingActions=initUniverse;
 initUniverse=function(...args){
  const out=initUniverseBeforeRecruitingActions(...args);
  if(universe)universe.recruitingActions??={version:1,year:universe.year,week:universe.week,timelineVersion:2};
  return out;
 };
 const normalizeUniverseBeforeRecruitingActions=normalizeUniverse;
 normalizeUniverse=function(){
  const out=normalizeUniverseBeforeRecruitingActions();
  try{
   recruitingActions.grandfather(universe,selected());
   if(universe?.recruitingActions&&universe.recruitingActions.timelineVersion!==2){
    universe.recruitingActions.timelineVersion=2;
    universe.recruitingActions.timelineMigrationWeek=universe.week;
    universe.recruitingActions.timelineMigrationYear=universe.year;
   }
  }catch{}
  return out;
 };
 // The staff work the board before a week plays when the coach has handed recruiting over, and
 // always when the whole season is being simulated (that already hands decisions to the staff).
 const simWeekBeforeRecruitingActions=simWeek;
 simWeek=function(skipDecisions=false){
  if(recruitingActions.isActive()){
   const t=selected(),skipping=skipDecisions===true;
   if(t&&(skipping||recruitingActions.isAuto(universe))&&guidanceActionEligibility(skipping?'simulate-season':'advance-week').allowed){if(typeof staffBuildBoard==='function')staffBuildBoard(t);recruitingActions.staffPlan(universe.recruits,t)}
  }
  return simWeekBeforeRecruitingActions(skipDecisions);
 };
 // The opening preseason is its own step; hand it over too.
 const beginSeasonBeforeRecruitingActions=beginSeason;
 beginSeason=function(...args){
  const t=selected();
  if(t&&openingPreseason()&&recruitingActions.isActive()&&recruitingActions.isAuto(universe)){if(typeof staffBuildBoard==='function')staffBuildBoard(t);recruitingActions.staffPlan(universe.recruits,t)}
  return beginSeasonBeforeRecruitingActions(...args);
 };

 // --- desk UI ---
 const raEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const raRecruit=id=>(universe.recruits||[]).find(x=>String(x.id)===String(id))||null;
 const hoursText=n=>`${n} hour${n===1?'':'s'}`;
 function visitReceiptText(r){
  if(!r.attended)return `${r.reason}.`;
  const focusBit=r.focusBonus?`${r.focusBonus>0?'+':''}${r.focusBonus} ${r.focusLabel||'visit focus'}`:null;
  const capBit=r.captainHost&&r.captainBonus?`Hosted by Leader captain ${r.captainHost.pos} ${r.captainHost.name} (+${r.captainBonus})`:null;
  const proBit=r.proAlumHost&&r.proAlumBonus?`Met ${r.proAlumHost.proBowl?`active Pro Bowl ${r.proAlumHost.pos} alum`:`active pro ${r.proAlumHost.pos} alum`} ${r.proAlumHost.name} (+${r.proAlumBonus})`:null;
  const extras=[r.rivalBonus?`+${r.rivalBonus} rivalry`:null,r.pairBonus?`+${r.pairBonus} ${r.pair}`:null,capBit,proBit,focusBit].filter(Boolean);
  const change=`${r.interestDelta>0?'+':''}${r.interestDelta}`;
  return `+${r.pitch} visit pitch${extras.length?' ('+extras.join(', ')+')':''}. Interest ${r.interest}% (${change} points over the week).`;
 }
 function weekendRecapHTML(t){
  const last=t.recruitingLastWeek,rows=last?.year===universe.year?last.visits||[]:[];
  if(!rows.length)return'';
  return `<section class="ra-weekend-recap" aria-label="Last recruiting weekend"><span class="eyebrow">WEEK ${rows[0].week} VISITS</span>
   <ul>${rows.map(r=>`<li><b>${raEsc(r.name)}</b> · ${raEsc(visitReceiptText(r))}</li>`).join('')}</ul></section>`;
 }
 function weekendGuestsHTML(date){
  const names=date?.guests.map(g=>`${raEsc(g.pos)} ${raEsc(g.name)}`)||[];
  return names.length?`Also booked ${names.join(', ')}.`:'No other priority guests booked for this date.';
 }
 function weekendPlannerHTML(r,t){
  const plan=recruitingActions.visitWeekend(r,t),receipt=plan?.receipt;
  if(receipt?.attended)return `<p class="ra-visit-report"><b>Week ${receipt.week} visit</b> · ${raEsc(visitReceiptText(receipt))}</p>`;
  if(!recruitingActions.isActive()||(r.visitWeek&&r.visitWeek<=universe.week)||recruitingActions.funnelState(r)?.cut)return'';
  const dates=recruitingActions.visitDates(t,r),cap=recruitingActions.WEEKEND_CAP;
  if(!dates.length)return'';
  const initial=dates.find(d=>d.week===plan?.week)||dates.find(d=>d.guests.length<cap);
  const check=initial?recruitingActions.availability(r,t,'visit',{visitWeek:initial.week}):null;
  const hint=plan&&!receipt?` · booked Week ${plan.week}`:'';
  const focusId=plan?.focus||'balanced';
  const focusOpts=recruitingActions.VISIT_FOCUSES.map(f=>{
   const fit=recruitingActions.visitFocusFit(t,r,f.id);
   const delta=fit.bonus?` ${fit.bonus>0?'+':''}${fit.bonus}`:'';
   return `<option value="${f.id}" ${f.id===focusId?'selected':''}>${raEsc(f.label)} (${raEsc(fit.tag)}${delta})</option>`;
  }).join('');
  const label=r.visitWeek?'Update priority visit':`Book priority visit · ${recruitingActions.COSTS.visit}h`;
  const hosts=recruitingActions.visitHostsFor(t,r);
  const hostNote=[hosts.captain?`Leader captain ${hosts.captain.pos} ${hosts.captain.name} (+${hosts.captainBonus})`:null,hosts.proAlum?`${hosts.proAlum.proBowl?'Pro Bowl':'Active pro'} ${hosts.proAlum.pos} alum ${hosts.proAlum.name} (+${hosts.proAlumBonus})`:null].filter(Boolean).join(' · ');
  return `<details class="ra-weekend" ${plan&&!receipt?'open':''}><summary>Plan a recruiting weekend${hint}</summary>
   <p>Host up to ${cap} per home game. A QB/WR or OL/RB pair gets +2 pitch each. Rivalries add +2. Focus estimates use current team strengths and known priorities.</p>
   ${hostNote?`<p class="small">Available hosts: ${raEsc(hostNote)}</p>`:''}
   <div class="ra-weekend-controls"><label>Home date
    <select data-ra-visit-date>${dates.map(d=>`<option value="${d.week}" ${d===initial?'selected':''} ${d.guests.length>=cap?'disabled':''}>Week ${d.week} vs ${raEsc(d.opponent)}${d.rival?' · rivalry':''} · ${d.guests.length}/${cap} other guests</option>`).join('')}</select></label>
    <label>Visit pitch focus
     <select data-ra-visit-focus="${raEsc(r.id)}">${focusOpts}</select></label>
    <button type="button" data-ra-action="plan-weekend" data-ra-recruit="${raEsc(r.id)}" ${check?.ok?'':'disabled'}>${label}</button>
    ${plan&&!receipt?`<button type="button" data-ra-action="cancel-weekend" data-ra-recruit="${raEsc(r.id)}">Cancel priority visit</button>`:''}
   </div><small data-ra-weekend-guests>${initial?weekendGuestsHTML(initial):'Priority groups are full.'}</small>
   <small data-ra-weekend-status>${check?.ok||!check?'':raEsc(check.reason)}</small>
   ${receipt?`<p class="ra-visit-report">Week ${receipt.week} · ${raEsc(visitReceiptText(receipt))}</p>`:''}
  </details>`;
 }
 function chipsHTML(r,t){
  const s=recruitingActions.status(r,t),out=[];
  if(s.blocked)out.push(`<span class="ra-chip ra-warn" title="Your ${raEsc(s.blocked.topic)} is ${s.blocked.strength}; he needs ${s.blocked.floor}.">Dealbreaker: ${raEsc(s.blocked.topic)}</span>`);
  if(s.rivals.length){const m=s.rivals[0];out.push(`<span class="ra-chip ra-warn">${raEsc(m.team)} ${raEsc(m.verb)}${s.rivals.length>1?` +${s.rivals.length-1}`:''}</span>`)}
  if(s.offered)out.push('<span class="ra-chip ra-ok">Offer out</span>');
  if(s.inHome)out.push('<span class="ra-chip ra-ok">In-home done</span>');
  if(s.ready)out.push('<span class="ra-chip ra-hot">Warm target — needs an offer</span>');
  if(s.worked)out.push('<span class="ra-chip ra-ok">Worked this week</span>');
  else if(s.cooling)out.push('<span class="ra-chip ra-warn">Cooling — not worked</span>');
  else if(s.warm)out.push('<span class="ra-chip">Warm — work him this week</span>');
  return out.join('');
 }
 // What the programs chasing him have done, and what answering would take.
 function rivalHTML(r){
  const moves=recruitingActions.rivalMoves(r).slice(0,4);if(!moves.length)return'';
  const need=m=>m.answerWith.map(k=>`${recruitingActions.LABELS[k]} (${recruitingActions.COSTS[k]}h)`).join(' or ');
  const rows=moves.map(m=>{
   const what=`${raEsc(m.team)} ${raEsc(m.verb)} · wk ${m.week}`;
   const tail=m.state==='live'?`<em>Unanswered — costing you about ${Math.max(1,Math.round(m.cost*.5))} interest a week and adding to their pitch. Answer with ${raEsc(need(m))}.</em>`:m.state==='answered'?'<em>Answered.</em>':'<em>Faded.</em>';
   return`<div class="ra-rival ra-${m.state}"><b>${what}</b>${tail}</div>`;
  }).join('');
  return`<div class="ra-rivals"><span class="eyebrow">RIVAL WATCH</span>${rows}</div>`;
 }
 // Only ever what he has told you. Contacts uncover his second priority and whether he has a dealbreaker.
 function motivesHTML(r,t){
  const i=recruitingActions.intel(r,t);if(!i.on)return'';
  const more=n=>`<i title="Calls, pitches and offers each count; a campus or in-home visit shows you at once.">not yet — ${n} more contact${n===1?'':'s'}</i>`;
  let deal,warn=false;
  if(!i.dealbreaker)deal=more(i.dealbreakerIn);
  else if(i.dealbreaker.none)deal='none';
  else{const d=i.dealbreaker;warn=!d.met;deal=`${raEsc(d.topic)} — your ${d.strength}, he needs ${d.floor}${d.met?' (you clear it)':' (you do not)'}`}
  return`<div class="ra-motives"><span><b>Cares most about</b>${raEsc(i.primary)}</span><span><b>Second priority</b>${i.secondary?raEsc(i.secondary):more(i.secondaryIn)}</span><span class="${warn?'ra-warn-text':''}"><b>Dealbreaker</b>${deal}</span></div>`;
 }
 // When he decides, who is on his list, and where you stand. Read-only.
 function funnelHTML(r,t){
  const f=recruitingActions.funnelStatus(r,t);if(!f.on)return'';
  const names=list=>list.map(n=>n===t.name?'<b class="ra-you">You</b>':raEsc(n)).join(' · ');
  const cells=[`<span><b>Recruitment</b>${raEsc(f.clue)}${f.announcedWeek==null?'<small>No public decision date</small>':''}</span>`];
  if(f.announcement?.reason)cells.push(`<span><b>Timing update</b>${raEsc(f.announcement.reason)}</span>`);
  if(f.detail)cells.push(`<span><b>From your relationship</b>${raEsc(f.detail)}</span>`);
  if(f.cut)cells.push(`<span class="ra-warn-text"><b>His list</b>Cut you from his Top ${f.cut.at==='top5'?5:3} in week ${f.cut.week}</span>`);
  else{
   if(f.top3)cells.push(`<span><b>His Top 3</b>${names(f.top3)}</span>`);
   else if(f.top5)cells.push(`<span><b>His Top 5</b>${names(f.top5)}</span>`);
   if(!f.top5)cells.push('<span><b>His list</b>Still open</span>');
   else if(r.targeted&&!f.top3&&!f.top5.includes(t.name))cells.push('<span class="ra-warn-text"><b>Not on his list</b>An offer and strong interest can still earn a spot before he narrows to his finalists.</span>');
   else if(r.targeted&&f.top3&&!f.top3.includes(t.name))cells.push('<span class="ra-warn-text"><b>Not a finalist</b>He would only turn to you if his finalists run out of room.</span>');
   const n=f.narrowing;
   if(n&&!n.safe){const which=n.list==='top5'?'naming his Top 5':'naming his finalists';
    const advice=recruitingActions.narrowingAdvice(r,t);
    const response=advice.kind?`<button type="button" class="ra-next-action" data-ra-action="${raEsc(advice.kind)}" data-ra-recruit="${raEsc(r.id)}"${advice.topic?` data-ra-topic-choice="${raEsc(advice.topic)}"`:''}>${raEsc(advice.label)} · ${advice.cost}h</button>`:'';
    cells.push(`<span class="ra-warn-text"><b>Narrowing his list</b>He is close to ${which}. ${raEsc(advice.text)}${response}</span>`)}
  }
  const offer=!f.cut&&r.targeted&&!recruitingActions.hasOffer(r,t)?'<small class="ra-warn-text">He cannot choose you without a scholarship offer.</small>':'';
  return`<div class="ra-funnel">${cells.join('')}</div>${offer}`;
 }
 // A recruit who has committed to you: rivals work on him in flip season, and a check-in holds him.
 function careHTML(r,t){
  const w=recruitingActions.weekInfo(t),left=recruitingActions.hoursLeft(t),a=recruitingActions.availability(r,t,'keep');
  const kept=recruitingActions.record(r,t,false).keptWeek,recent=kept!=null&&universe.week-kept<=2,live=recruitingActions.liveMoves(r).length>0;
  const chips=[r.challenger?`<span class="ra-chip ra-warn">Wavering — ${raEsc(r.challenger)} is closing</span>`:'<span class="ra-chip ra-ok">Solid</span>',recent?`<span class="ra-chip ra-ok">Checked in week ${kept}</span>`:''].join('');
  const open=universe.week>=5;
  return`<section class="recruiting-desk ra-care" data-recruiting-desk="${raEsc(r.id)}"><div class="ra-head"><div><span class="eyebrow">COMMITMENT</span><strong>Committed to you · ${left} / ${w.budget} hours left</strong></div><div class="ra-chips">${chips}</div></div>${rivalHTML(r)}<div class="ra-actions"><button type="button" class="${a.ok&&live?'ra-answer':''}" data-ra-action="keep" data-ra-recruit="${raEsc(r.id)}" ${a.ok?'':`disabled title="${raEsc(a.reason)}"`}>Check in · ${recruitingActions.COSTS.keep}h</button></div><small class="muted">${open?'Flip season is on: rivals keep working on committed players. A check-in answers every move aimed at him and holds him for two weeks.':'Flip season opens in week 5; there is nothing to defend yet.'}</small></section>`;
 }
 function followUpHTML(r,t,rec){
  if(!recruitingActions.isActive()||recruitingActions.funnelState(r)?.cut||(!r.targeted&&!rec.followUp))return'';
  const f=recruitingActions.followUp(r,t),receipt=f.receipt;
  const gains=x=>[`+${x.dI} interest`,`+${x.dR} relationship`].join(' · ');
  if(receipt){
   const result=receipt.plan==='trust'?gains(receipt):f.active?`+${f.boost} pitch through the next update`:'Closing pitch ended';
   return `<div class="ra-followup" role="status"><b>Head coach follow-up used</b> · ${raEsc(result)}</div>`;
  }
  if(!f.ok)return `<div class="ra-followup"><b>Head coach follow-up (${f.cost}h)</b> · ${raEsc(f.reason)}</div>`;
  const common=`type="button" data-ra-action="followup" data-ra-recruit="${raEsc(r.id)}"`;
  const full=!f.trust.dI&&!f.trust.dR;
  return `<section class="ra-followup ra-followup-ready" aria-label="Head coach follow-up">
   <b>Head coach follow-up · ${f.cost}h</b>
   <small>Choose one recruit this week. You can follow up with him only once this season.</small>
   <div class="ra-followup-choices">
    <button ${common} data-ra-plan="close">Closing pitch<small>+${f.boost} pitch for the next update only</small></button>
    <button ${common} data-ra-plan="trust" ${full?'disabled':''}>Build trust<small>${full?'Both already at 100':raEsc(gains(f.trust))}</small></button>
   </div>
  </section>`;
 }
 function deskHTML(id){
  if(!universe?.teams)return'';
  const r=raRecruit(id),t=selected();if(!r||!t)return'';
  if(r.committed)return r.committed===t.name?careHTML(r,t):'';
  const w=recruitingActions.weekInfo(t),left=recruitingActions.hoursLeft(t),A=kind=>recruitingActions.availability(r,t,kind);
  const live=recruitingActions.liveMoves(r),answers=kind=>live.some(m=>m.answerWith.includes(kind));
  const btn=(kind,label)=>{const a=A(kind),ans=a.ok&&answers(kind);return`<button type="button" class="${ans?'ra-answer':''}" data-ra-action="${kind}" data-ra-recruit="${raEsc(r.id)}" ${a.ok?(ans?'title="Answers a rival move"':''):`disabled title="${raEsc(a.reason)}"`}>${label} · ${recruitingActions.COSTS[kind]}h</button>`};
  const opts=recruitingActions.pitchOptions(r,t);
  const tag=o=>o.priority?' (his priority)':o.secondary?' (also matters)':o.dealbreaker?' (dealbreaker)':'';
  const select=`<select data-ra-topic="${raEsc(r.id)}" aria-label="Pitch topic">${opts.map(o=>`<option value="${raEsc(o.topic)}">${raEsc(o.topic)}${tag(o)} — ${o.label}</option>`).join('')}</select>`;
  const rec=recruitingActions.record(r,t,false);
  const withdraw=rec.offered&&!r.committed?`<button type="button" class="ra-quiet" data-ra-action="withdraw" data-ra-recruit="${raEsc(r.id)}" title="Takes the offer back. He cools toward you.">Withdraw offer</button>`:'';
  const hist=recruitingActions.status(r,t).history.map(h=>`<span>W${h.week}: ${raEsc(h.kind==='withdraw'?'Offer withdrawn':recruitingActions.LABELS[h.kind]+(h.topic?' · '+h.topic:''))}${h.dI?` · ${h.dI>0?'+':''}${h.dI} interest`:''}</span>`).join('');
  return`<section class="recruiting-desk" data-recruiting-desk="${raEsc(r.id)}"><div class="ra-head"><div><span class="eyebrow">RECRUITING DESK</span><strong>${left} / ${w.budget} hours left this week</strong></div><div class="ra-chips">${chipsHTML(r,t)}</div></div>${motivesHTML(r,t)}${funnelHTML(r,t)}${rivalHTML(r)}<div class="ra-actions">${btn('call','Call')}<span class="ra-pitch">${select}${btn('pitch','Pitch')}</span>${btn('offer','Offer')}${btn('visit','Visit')}${btn('inhome','In-Home')}${withdraw}<button type="button" data-ra-terms="${raEsc(r.id)}">NIL terms · ${currentBid(r,t)?currentBid(r,t).amount+' held':nilRemaining(t)+' left'}</button></div>
   ${followUpHTML(r,t,rec)}${weekendPlannerHTML(r,t)}${hist?`<div class="ra-history">${hist}</div>`:''}<small class="muted">A weak pitch can cost interest. He needs a scholarship offer to commit.</small><div class="ra-desk-staff">${staffControlsHTML(recruitingActions.workload(universe.recruits,t))}</div></section>`;
 }
 function announce(res,r){
  const t=selected();
  if(!res.ok){setStatus(res.reason);return}
  const learned=(res.reveals||[]).map(x=>`Learned: ${x}`).join(' ');
  if(learned)res.note=`${res.note||''} ${learned}`.trim();
  const d=[res.dI?`${res.dI>0?'+':''}${res.dI} interest`:'',res.dR?`${res.dR>0?'+':''}${res.dR} relationship`:''].filter(Boolean).join(', ');
  setStatus(`${res.label||'Offer withdrawn'}: ${r.name}.${d?` ${d}.`:''} ${res.note||''} ${hoursText(recruitingActions.hoursLeft(t))} left this week.`.replace(/\s+/g,' ').trim());
 }
 function bindDesk(root=document){
  root.querySelectorAll?.('[data-ra-terms]').forEach(b=>b.onclick=()=>{
   if(!b.closest('#recruitDialog'))showRecruitProfile(b.dataset.raTerms);
   const panel=document.querySelector('#recruitDialog .recruit-nil-offer');
   if(panel){panel.tabIndex=-1;panel.focus({preventScroll:true});panel.scrollIntoView({block:'center'})}
  });
  root.querySelectorAll?.('[data-ra-action]').forEach(b=>{
   if(b.dataset.raBound)return;b.dataset.raBound='1';
   b.onclick=e=>{
    e.preventDefault();e.stopPropagation();
    const r=raRecruit(b.dataset.raRecruit),t=selected(),kind=b.dataset.raAction;if(!r||!t)return;
    const dialog=b.closest?.('#recruitDialog');
    let res;
    if(kind==='withdraw'){if(!confirm(`Withdraw the scholarship offer to ${r.name}? He will cool toward your program.`))return;res=recruitingActions.withdrawOffer(r,t)}
    else if(kind==='plan-weekend'){
     const host=b.closest('.ra-weekend');
     const week=Number(host?.querySelector('[data-ra-visit-date]')?.value);
     const focus=host?.querySelector('[data-ra-visit-focus]')?.value||'balanced';
     res=recruitingActions.perform(r,t,'visit',{visitWeek:week,focus});
    }
    else if(kind==='cancel-weekend')res=recruitingActions.cancelWeekend(r,t);
    else if(kind==='followup')res=recruitingActions.perform(r,t,kind,{plan:b.dataset.raPlan});
    else{const topic=kind==='pitch'?(b.dataset.raTopicChoice||b.parentElement?.querySelector('select')?.value):undefined;res=recruitingActions.perform(r,t,kind,{topic})}
    if(res.ok)autosaveAfter('management');
    announce(res,r);
    renderRecruiting();
    if(dialog&&res.ok){const d=$('#recruitDialog');if(d?.open)d.close();showRecruitProfile(r.id)}
   };
  });
  root.querySelectorAll?.('[data-ra-visit-date]').forEach(select=>{
   select.onchange=()=>{
    const host=select.closest('.ra-weekend'),button=host.querySelector('[data-ra-action="plan-weekend"]');
    const r=raRecruit(button.dataset.raRecruit),t=selected(),week=Number(select.value);
    const check=recruitingActions.availability(r,t,'visit',{visitWeek:week});
    button.disabled=!check.ok;
    host.querySelector('[data-ra-weekend-guests]').innerHTML=weekendGuestsHTML(check.visitDate);
    host.querySelector('[data-ra-weekend-status]').textContent=check.ok?'':check.reason;
   };
  });
  root.querySelectorAll?.('[data-ra-visit-focus]').forEach(select=>{
   select.onchange=()=>{
    const r=raRecruit(select.dataset.raVisitFocus),t=selected();
    if(!r||!t)return;
    const plan=recruitingActions.visitWeekend(r,t);
    if(plan&&!plan.receipt){plan.focus=select.value;autosaveAfter('management')}
   };
  });
 }
 // Staff controls: a one-off "work the board now" and the standing hand-over.
 function staffControlsHTML(work){
  const auto=recruitingActions.isAuto(universe);
  const policy=selected()?.recruitingPolicy||'balanced';
  return`<div class="ra-staff"><label class="ra-auto" title="Each week, before it plays, the staff spend any recruiting hours you left unused."><input type="checkbox" data-ra-auto ${auto?'checked':''}><span>Staff handle recruiting</span></label><label class="ra-policy">Staff focus <select data-ra-policy aria-label="Staff recruiting focus"><option value="balanced" ${policy==='balanced'?'selected':''}>Balanced board</option><option value="stars" ${policy==='stars'?'selected':''}>National stars</option><option value="upside" ${policy==='upside'?'selected':''}>Development upside</option><option value="regional" ${policy==='regional'?'selected':''}>Regional pipeline</option><option value="portal" ${policy==='portal'?'selected':''}>Portal rebuild</option></select></label><label class="ra-policy">NIL authority <select data-ra-nil aria-label="Staff NIL authority"><option value="coach">Coach only</option><option value="recruits" ${selected()?.nilAllocation==='recruits'?'selected':''}>Staff may offer</option></select></label><button type="button" data-ra-staff ${work.left&&work.targets?'':'disabled'}>Work the board now</button></div>`;
 }
 // Up to four recruits with a live rival move, each one a button that opens his card.
 function rivalListHTML(){
  const rows=recruitingActions.unansweredMoves(universe.recruits,selected()).slice(0,4);if(!rows.length)return'';
  return`<details class="ra-nav-rivals"><summary>${rows.length} rival move${rows.length===1?'':'s'} to answer</summary><div>${rows.map(x=>`<button type="button" class="ra-rival-row" data-rwid="${raEsc(x.recruit.id)}"><b>${raEsc(x.recruit.name)}</b><small>${x.recruit.committed?'Committed · ':''}${raEsc(x.moves[0].team)} ${raEsc(x.moves[0].verb)}${x.moves.length>1?` +${x.moves.length-1}`:''}</small></button>`).join('')}</div></details>`;
 }
 // Recruits about to pick a school, each one a button that opens his card.
 function decisionListHTML(){
  const t=selected(),rows=recruitingActions.decisionsDue(universe.recruits,t,1).slice(0,4);if(!rows.length)return'';
  return`<div class="ra-nav-rivals"><span class="eyebrow">DECIDING SOON</span>${rows.map(x=>{const r=x.recruit,offered=recruitingActions.hasOffer(r,t);return`<button type="button" class="ra-rival-row" data-rwid="${raEsc(r.id)}"><b>${raEsc(r.name)}</b><small>${raEsc(x.clue)}${offered?'':' · no offer from you yet'}</small></button>`}).join('')}</div>`;
 }
 function navHTML(){
  // The workspace paints once at page load, before any dynasty exists.
  if(!universe?.teams)return'';
  const t=selected();if(!t||!recruitingActions.isActive())return'';
  const work=recruitingActions.workload(universe.recruits,t),auto=recruitingActions.isAuto(universe);
  return`<div class="ra-nav"><strong>${work.left} / ${work.budget}h left</strong><small>${work.worked}/${work.targets} worked${!auto&&work.cooling?` · ${work.cooling} cooling`:''}${work.ready?` · ${work.ready} ready for an offer`:''} · ${work.offersOut}/${work.offerLimit} offers</small>${weekendRecapHTML(t)}${decisionListHTML()}${rivalListHTML()}${staffControlsHTML(work)}${auto?'<small>Staff never book visits.</small>'+(selected()?.nilAllocation==='recruits'?'<details class="cs-tip"><summary aria-label="About staff recruiting">?</summary><p>Staff use your remaining hours. They can offer NIL and hold back '+(selected().recruitingPolicy==='portal'?'half the pool for transfers.':'two units for retention.')+'</p></details>':''):''}</div>`;
 }
 // A short line for a prospect card when a rival has made a move he has not been answered on.
 function badgeHTML(id){
  if(!universe?.teams)return'';
  const r=raRecruit(id),t=selected();if(!r||!t||(r.committed&&r.committed!==t.name))return'';
  const m=recruitingActions.liveMoves(r)[0];
  if(m)return`<small class="ra-rival-badge">⚑ ${r.committed?'Committed · ':''}${raEsc(m.team)} ${raEsc(m.verb)}</small>`;
  if(r.committed||!r.targeted||!recruitingActions.funnelOn())return'';
  const f=recruitingActions.funnelStatus(r,selected());
  if(f.cut)return'<small class="ra-rival-badge">✂ Cut you from his list</small>';
  if(f.narrowing&&!f.narrowing.safe)return`<small class="ra-rival-badge">⚠ Narrowing his list${f.narrowing.offered?' · interest below 65':' · no offer from you'}</small>`;
  return`<small class="ra-decision-badge">${raEsc(f.clue)}</small>`;
 }
 globalThis.DynastyRecruitingDesk={html:deskHTML,nav:navHTML,badge:badgeHTML,recruit:raRecruit,team:()=>selected(),bind:root=>{bindDesk(root);bindStaff(root)}};
 // What the funnel did last week: who chose you, who chose someone else, who cut you.
 function funnelLine(last){
  const f=last?.funnel;if(!f)return'';
  const bits=[],name=x=>raEsc(typeof x==='string'?x:x.name);
  if(f.won?.length)bits.push(`${f.won.map(name).join(', ')} committed to you`);
  if(f.lost?.length)bits.push(`${f.lost.map(x=>`${name(x)} chose ${raEsc(x.team)}`).join(', ')}`);
  if(f.cut?.length)bits.push(`${f.cut.map(name).join(', ')} cut you from his list`);
  return bits.length?` Decisions: ${bits.join('; ')}.`:'';
 }
 function stripHTML(t){
  const w=recruitingActions.weekInfo(t),work=recruitingActions.workload(universe.recruits,t),last=t.recruitingLastWeek;
  const lastWeek=last&&last.year===universe.year?`<small>Last week: ${last.spent} of ${last.budget} hours spent${last.cooledCount?` · ${last.cooledCount} target${last.cooledCount===1?'':'s'} cooled (${last.cooled.map(id=>raEsc(raRecruit(id)?.name||'')).filter(Boolean).slice(0,4).join(', ')}${last.cooledCount>4?'…':''})`:' · nobody cooled'}.${funnelLine(last)}</small>`:'';
  return`<div class="recruiting-hours-strip"><strong>Recruiting Hours</strong><span>${work.left} / ${w.budget} left this week</span><small>${work.targets} active target${work.targets===1?'':'s'} · ${work.worked} worked this week · ${work.cooling} cooling · ${work.ready} ready for an offer · ${work.offersOut}/${work.offerLimit} offers out</small><small>Call ${recruitingActions.COSTS.call} · Pitch ${recruitingActions.COSTS.pitch} · Offer ${recruitingActions.COSTS.offer} · Visit ${recruitingActions.COSTS.visit} · In-Home ${recruitingActions.COSTS.inhome} hours. Unused hours do not carry over. A target nobody works for two weeks starts to cool.</small>${lastWeek}${weekendRecapHTML(t)}${staffControlsHTML(work)}</div>`;
 }
 function staffWorkBoard(){
  const out=recruitingActions.staffPlan(universe.recruits,selected());
  if(out.hours)autosaveAfter('management');
  setStatus(out.hours?`Staff worked the board: ${out.calls} call${out.calls===1?'':'s'}, ${out.pitches} pitch${out.pitches===1?'':'es'}, ${out.offers} offer${out.offers===1?'':'s'} (${hoursText(out.hours)}).`:'The staff had nothing to add this week.');
  renderRecruiting();
 }
 function toggleAuto(on){
  recruitingActions.setAuto(universe,on);
  autosaveAfter('management');
  setStatus(on?'Staff now handle recruiting. Each week they spend any hours you leave unused; you can still act first.':'Recruiting is back in your hands. Targets nobody works will cool.');
  renderRecruiting();
 }
 function bindStaff(root){
  root.querySelectorAll?.('[data-ra-staff]').forEach(b=>{if(b.dataset.raBound)return;b.dataset.raBound='1';b.onclick=e=>{e.preventDefault();staffWorkBoard()}});
  root.querySelectorAll?.('[data-ra-auto]').forEach(b=>{if(b.dataset.raBound)return;b.dataset.raBound='1';b.onchange=()=>toggleAuto(b.checked)});
  root.querySelectorAll?.('[data-ra-nil]').forEach(b=>{if(b.dataset.raBound)return;b.dataset.raBound='1';b.onchange=()=>{
   selected().nilAllocation=b.value==='recruits'?'recruits':'coach';
   document.querySelectorAll('[data-ra-nil]').forEach(other=>other.value=b.value);
   autosaveAfter('management');setStatus(b.value==='recruits'?'Delegated staff can reserve NIL and keep room for retention.':'Only you can reserve new NIL offers.');
  }});
  root.querySelectorAll?.('[data-ra-policy]').forEach(b=>{if(b.dataset.raBound)return;b.dataset.raBound='1';b.onchange=()=>{recruitingActions.setPolicy(selected(),b.value);document.querySelectorAll('[data-ra-policy]').forEach(other=>other.value=b.value);autosaveAfter('management');setStatus(`Staff focus set to ${b.options[b.selectedIndex]?.text||'Balanced board'}.`)}});
 }
 // The summary card is hidden, so the strip gets its own host under the mode switch. Workspace mode
 // shows the same numbers in its sidebar, so the strip only appears in Table mode.
 function renderRecruitingHours(){
  if(!universe?.teams)return;
  const t=selected();if(!t||!recruitingActions.isActive()){$('#raStrip')?.remove();return}
  let host=$('#raStrip');
  if(!host){
   const anchor=$('#rwSwitch')||$('#recruiting > .section-head');if(!anchor)return;
   host=document.createElement('div');host.id='raStrip';anchor.after(host);
  }
  host.innerHTML=stripHTML(t);bindStaff(host);
 }
 extendRender('recruiting',renderRecruitingHours);
 const showRecruitProfileBeforeRecruitingActions=showRecruitProfile;
 showRecruitProfile=function(id){
  showRecruitProfileBeforeRecruitingActions(id);
  const body=$('#recruitDialogBody'),r=raRecruit(id);
  if(r&&body&&!body.querySelector?.('.recruiting-desk')){const html=deskHTML(id);if(html){body.insertAdjacentHTML?.('afterbegin',html);bindDesk(body)}}
 };
}
if(typeof window!=='undefined'&&window.__DL_TEST__)window.__DL_TEST__.setStaffRecruiting=on=>{universe.recruitingActions={version:1,year:universe.year,week:universe.week,...(universe.recruitingActions||{}),auto:!!on};render();return universe.recruitingActions.auto};
