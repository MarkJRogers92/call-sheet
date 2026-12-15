// A short, optional first offensive drive. Only presentation controls change, never the football or RNG.
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./battle.js'):root.CallSheet.battle);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CallSheet.onboarding=api;
})(typeof window==='object'?window:globalThis,function(B){
'use strict';
function eligible(save){return !save?.seenHelp&&!(save?.games>0)&&!save?.settings?.guidedDriveDone}
function start(b){
  if(!b?.user||b.guidedDrive)return false;
  b.guidedDrive={active:true,done:false,mode:b.mode,control:b.control,drive:null};
  b.mode='snap';b.control='offense';
  return true;
}
function skip(b){
  const guide=b?.guidedDrive;if(!guide?.active)return false;
  b.mode=guide.mode;b.control=guide.control;guide.active=false;guide.done=true;
  return true;
}
// Call after advance/submit and on resume. The engine may already have simulated the opposing possession;
// its monotonically increasing drive number still tells us the guided possession ended.
function update(b){
  const guide=b?.guidedDrive;if(!guide?.active)return false;
  if(b.game.status==='final')return skip(b);
  if(guide.drive==null){
    if(b.pending?.side===b.user&&(b.pending.role==='off'||b.pending.kind==='fourth')&&b.game.possession===b.user)guide.drive=b.game.drive;
    return false;
  }
  return b.game.drive!==guide.drive||b.game.possession!==b.user?skip(b):false;
}
function hint(req,playId){
  if(req?.kind!=='snap'||req.role!=='off')return'';
  if(!playId){
    const box=req.look?.box;
    const cue=box?.confirmed&&box.value==='loaded'?' They have loaded the box: runs face a tougher Gate, so compare a pass.':box?.confirmed&&box.value==='light'?' The light box gives runs help at the Gate.':'';
    return 'Pick a play card, then read the matchup before you snap.'+cue;
  }
  // Use the offered card itself, including evolved/custom cards; never inspect the hidden defensive call.
  const play=req.options?.plays?.find(p=>p.id===playId)?.card;
  const cues=[];
  if(play){
    cues.push(play.name+': '+(play.text||'Read its Gate, Key and Finish matchups.'));
    const fit=B.callReason(req,play);if(fit)cues.push(fit);
    if(cues.length===1&&play.duels?.G)cues.push('Start with '+play.duels.G.label.toLowerCase()+' at the Gate; compare those players before committing.');
  }
  cues.push('Add a tactic if it helps and fits your Command budget, or snap without one. Good odds are not a guarantee.');
  return cues.join(' ');
}
// The short sheet and Hint compare the same public ranges. The helper has no
// access to the battle, hidden play, opponent ratings, or random stream.
function coachPick(req,choices){
  if(req?.kind!=='snap'||!req.situation)return null;
  const offers=new Map(req.options?.plays?.map(o=>[o.id,o]));
  const legal=choices.filter(c=>{
    const o=offers.get(c.id);
    return c.forecast&&o&&!o.blocked&&o.cost<=req.options.command&&c.id!=='spike'&&!o.card?.quickKick;
  });
  if(!legal.length)return null;
  const defense=req.role==='def',goal=legal[0].forecast.goal==='touchdown';
  const odds=req.situation.down>=3||goal;
  const score=c=>{
    const pair=c.forecast[odds?'first':'yards'];
    return (defense?-1:1)*(pair[0]+pair[1])/2;
  };
  const [first,other]=legal.sort((a,b)=>score(b)-score(a)||offers.get(a.id).cost-offers.get(b.id).cost);
  const close=!!other&&Math.abs(score(first)-score(other))<(odds?4:1);
  const metric=goal?'touchdown chance':odds?'conversion chance':'yards';
  return {first,other,odds,close,objective:defense?'Limit their '+metric:odds?'Maximize your '+metric:'Gain yards on an early down'};
}
// A short, glanceable trade-off instead of another row of numbers. Prioritize
// evidence from this down over general football advice or optional tactics.
function callNote(req,choice,card,setup){
  if(!card)return '';
  if(card.quickKick)return 'Trade possession for field position';
  if(choice.id==='spike')return 'Stop the clock at the cost of a down';
  if(/IF THEY RUN/.test(choice.badge||''))return 'Bonus only if they run';
  if(setup?.nextCall?.id===choice.id){
    const needsFive=setup.id==='rhythm_and_bruise';
    return (needsFive?'Gain 5+ to set up ':'Build toward ')+setup.playName;
  }
  if(req.role==='def'){
    const family=req.offLook?.family;
    if(family?.confirmed&&card.counters?.includes(family.value))return 'Counters the confirmed '+({run:'run',quick:'short pass',deep:'deep pass'}[family.value]||'call');
    if(card.pressure>0)return card.shell===0?'Rush hard with no deep safety':'Hurry the throw, risk a quick pass';
    if(card.box==='loaded')return 'Extra bodies against the run';
    if(card.shell===2)return 'Cover deep, concede space underneath';
    if(card.coverage==='man')return 'Challenge receivers one on one';
    return 'Keep the play in front of you';
  }
  const seen=k=>req.look?.[k]?.confirmed?req.look[k].value:null;
  const id=card.evolvedFrom||card.upgradeOf||choice.id;
  if(seen('lean')&&card.punishes===seen('lean')&&!(seen('pressure')&&card.pass&&id!=='screen')){
    return {run:'Use their run read against them',quick:'Go behind the short coverage',deep:'Exploit the space underneath'}[seen('lean')]||'Counter their read';
  }
  if(choice.badge?.startsWith('COMBO READY'))return 'Cash in the setup this snap';
  if(id==='screen')return seen('pressure')?'Let the rush run past the ball':'Invite the rush, risk a bluff';
  if(id==='pa_boot')return seen('box')==='loaded'?'Fake the run into a crowded box':'Sell the run before throwing';
  if(card.family==='run'){
    if(seen('box')==='light')return 'Attack the light front';
    if(seen('box')==='loaded')return 'Expect traffic at the line';
    if(req.situation?.distance<=2)return 'Fight for the short gain';
    return 'Make them respect the run';
  }
  if(card.family==='deep'){
    if(seen('shell')===2)return 'Two safeties limit the deep ball';
    if(seen('shell')===0)return 'Test the open field behind them';
    return seen('pressure')?'A long windup against the blitz':'Needs time for the route to open';
  }
  if(card.family==='quick')return seen('coverage')==='man'?'Win the release against tight coverage':seen('pressure')?'Get it out before the rush':'A short throw with room to run';
  return choice.tradeoff||'Make the defense change direction';
}
// Only the optional opening drive shows the inline lesson. Select, inspect,
// then commit. The rest of the game keeps the same quick sheet.
function driveTip(b,req,playId){
  if(!b?.guidedDrive?.active||req?.kind!=='snap'||req.role!=='off')return '';
  const {down,distance}=req.situation||{};
  if(playId){
    const pick=req.options?.plays?.find(o=>o.id===playId);
    const budget=req.options.command;
    if(pick&&budget===pick.cost)return 'Snap spends your last Command. A first down refills it.';
    return 'Check the route on the field. Tap Snap to run it, or choose another card.';
  }
  if(req.setupCue?.playName)return req.setupCue.playName+' can use your setup. Check the yards you still need.';
  if(down>=3&&distance)return 'You need '+distance+(distance===1?' yard':' yards')+'. Compare the conversion chances on your cards.';
  if(b.log?.some(e=>e.type==='snap'&&e.userCalled))return 'Command pays for plays and tactics. Save some for the next down.';
  return 'Pick a card to see its route. You can change your mind before the snap.';
}
return{eligible,start,update,skip,hint,coachPick,callNote,driveTip};
});
