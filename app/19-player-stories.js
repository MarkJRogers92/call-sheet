// Player relationships live with the people who earned them. No view rolls the dice.
function receiverRequest(t,excluded=new Set()){
  if(universe.week%4!==1||!findUserGame()||t!==selected()||playerInteractionWindow(t)>=3)return null;
  const starter=roleStarter(t,'SLOT'),field=['X','Z','SLOT'].map(role=>roleStarter(t,role)?.id);
  if(!starter)return null;
  const candidates=t.roster.filter(p=>p.pos==='WR'&&gameAvailable(p)&&weeklyPlayerPlan(p)?.role!=='limited'&&!field.includes(p.id)&&
    !excluded.has(p.id)&&!playerInteractionRecent(p)&&!p.trial&&
    (p.stats?.snaps||0)<universe.week*15&&p.lastTrial?.season!==universe.year);
  const p=candidates.sort((a,b)=>practiceCase(b)-practiceCase(a))[0];
  if(!p)return null;
  return decisionRecord('RECEIVER_TRIAL',t,p.id,p.name+' wants the slot',
    '“Give me a series with the ones. I can get open.” '+(p.stats?.snaps||0)+' snaps and '+(p.stats?.targets||0)+' targets so far. '+starter.name+' has the job.',
    [decisionOption('trial','Promise 12 snaps','Start him in the slot this week. Targets are up to the quarterback. Breaking your word costs trust.'),
    decisionOption('staff','Let the staff choose','Try him if practice is close. No minimum or promise.',true),
    decisionOption('decline','Keep '+starter.name,'Give a straight answer. Keep the current rotation and accept a small morale hit.')],
    {source:'PLAYER',playerId:p.id,starterId:starter.id},96);
}
function practiceCase(p){
  // Keep the competition open. Only recent form, training and the visible staff grade count.
  const form=p.storyForm?.season===universe.year?p.storyForm.edge:0;
  return (p.perceived||50)+form+(p.trainingFocus==='Technique'?1:0)+Math.round(((p.work||60)-65)/15);
}
function setReceiverTrial(t,p,d,choice){
  if(p.trial||d.resolved||p.pos!=='WR'||!['staff','trial','decline'].includes(choice))return false;
  const starter=roleStarter(t,'SLOT'),order=t.roleDepth.SLOT;
  const rotate=gameAvailable(p)&&weeklyPlayerPlan(p)?.role!=='limited'&&(choice==='trial'||(choice==='staff'&&(!starter||practiceCase(p)>=practiceCase(starter)-6)));
  p.trial={decisionId:d.id,teamId:t.id,season:d.season,week:d.week,choice,rotate,starterId:starter?.id};
  if(rotate){
    p.trial.original=[...order];
    t.roleDepth.SLOT=[p.id,...order.filter(id=>id!==p.id)];
  }
  if(choice==='decline')p.morale=clamp((p.morale??70)-2,15,99);
  return true;
}
function storyMoment(p,text,game){
  const row={season:game?.season??universe.year,week:game?.week??universe.week,text};
  if(game)row.gameId=game.id;
  p.moments=[...(Array.isArray(p.moments)?p.moments:[]).slice(-7),row];
}
function settleReceiver(t,p,game,s,shared){
  const trial=p.trial;
  if(!trial||trial.teamId!==t.id||trial.season!==game.season||trial.week+1!==game.week||game.phase!=='regular')return;
  // Only unwind our own change. Preserve a later manual edit or a changed roster.
  if(trial.original){
    const applied=[p.id,...trial.original.filter(id=>id!==p.id)];
    if(applied.length===t.roleDepth.SLOT.length&&applied.every((id,i)=>t.roleDepth.SLOT[i]===id))t.roleDepth.SLOT=trial.original;
  }
  const snaps=s.snaps||0,targets=s.targets||0,blowout=Math.abs(game.score.home-game.score.away)>=24;
  const unavailable=!gameAvailable(p)||weeklyPlayerPlan(p)?.role==='limited'||game.injuries?.some(i=>i.playerId===p.id);
  const relief=blowout&&snaps<12&&snaps>=6;
  const status=trial.choice==='decline'?'Role unchanged':unavailable&&snaps<12?'Excused · unavailable':
    trial.choice==='staff'?(snaps>=6?'Staff gave him a look':'Staff held the rotation'):
    snaps>=12?'Promise kept':relief?'Shortened rotation · excused':'Promise broken';
  const change=status==='Promise kept'?5:status==='Promise broken'?-7:status==='Staff gave him a look'?1:0;
  const prior=p.staffTrust??70;
  p.staffTrust=clamp(prior+change,0,100);
  const delta=p.staffTrust-prior;
  const connection=shared?.qb?' · '+shared.qb.name+' timing '+shared.value+'/3':'';
  const count=(n,unit)=>n+' '+unit+(n===1?'':'s');
  const trustChange=delta===0?'trust unchanged':'trust '+(delta>0?'+':'')+delta;
  const text=status+' · '+count(snaps,'snap')+', '+count(targets,'target')+' · '+trustChange+connection;
  const staffManaged=trial.choice==='staff';
  p.lastTrial={decisionId:trial.decisionId,season:game.season,gameId:game.id,status,snaps,targets,delta,staffManaged,text};
  storyMoment(p,text,game);
  game.roleResult={playerId:p.id,staffManaged,text};
  delete p.trial;
}
function noteTiming(t,p,pairs,game,line){
  const pair=pairs?.filter(x=>x.id===p.id&&x.live>=6).sort((a,b)=>b.live-a.live)[0];
  const qb=pair&&t.roster.find(x=>x.id===pair.qb&&x.pos==='QB');
  if(!qb)return null;
  const bonds=(Array.isArray(p.timing)?p.timing:[]).filter(x=>t.roster.some(r=>r.id===x.qbId));
  const previous=bonds.find(x=>x.qbId===qb.id);
  // Quick and old detailed games know one receiving line, but not individual throwers.
  // Attribute that evidence only to the most-used live pair. Empty reps build familiarity once.
  const targets=pair.targets??line.targets??0;
  const connected=pair.catches??(line.receptions||line.recYds||0);
  const gain=connected?1:targets>=4?-1:previous?0:1;
  const value=clamp((previous?.value||0)+gain,0,3);
  p.timing=[{qbId:qb.id,name:qb.name,value,season:game.season},...bonds.filter(x=>x.qbId!==qb.id)].slice(0,2);
  if(value===3&&previous?.value!==3){
    storyMoment(p,'Found a rhythm with '+qb.name+' · +1 on late-down separation',game);
    if(!p.friend||!t.roster.some(x=>x.id===p.friend.id)){
      p.friend={id:qb.id,name:qb.name};
      qb.friends=[...(Array.isArray(qb.friends)?qb.friends:[]).filter(x=>x.id!==p.id).slice(-1),{id:p.id,name:p.name}];
      storyMoment(qb,'Extra reps with '+p.name+' turned into a friendship',game);
    }
  }
  return {qb,value};
}
function updatePlayerForm(p,s,game){
  const attempts=p.pos==='QB'?s.passAtt:p.pos==='RB'?s.rushAtt:s.targets;
  const isPasser=p.pos==='QB',isBack=p.pos==='RB';
  const previous=p.storyForm?.season===game.season?p.storyForm:null;
  if(!['WR','TE','QB','RB'].includes(p.pos))return;
  let signal=0;
  if(attempts>=(isPasser?12:isBack?6:3)){
    const yards=(isPasser?s.passYds:isBack?s.rushYds:s.recYds)||0,rate=yards/attempts;
    signal=rate>=(isPasser?8:isBack?5:9)?1:rate<(isPasser?5:isBack?3:4)?-1:0;
  }
  if(!previous&&!signal)return;
  const edge=signal&&signal===previous?.signal?signal:0;
  p.storyForm={season:game.season,signal,edge};
  if(edge!==(previous?.edge||0)){
    const unit=isPasser?'pass':isBack?'carry':'target';
    storyMoment(p,edge?(edge>0?'Breakout':'Slump')+' · two games of '+(edge>0?'strong':'low')+' yards per '+unit:'Back to even · recent form cleared',game);
  }
}
// Legacy quick sim assigns the skill rotation from the same played downs as its box.
// Detailed mode counts the personnel on each legal snap. Neither uses targets as reps.
function legacySkillUnit(t){
  const qb=roleStarter(t,'QB1')||starter(t,'QB');
  const players=['X','Z','SLOT','TE1'].map(role=>roleStarter(t,role)).filter(gameAvailable);
  return {qb,receivers:[...new Set(players)],pairs:[]};
}
function legacySnap(unit,qb,target,live,count=1){
  if(!qb||!gameAvailable(qb)||!count)return;
  qb.stats.snaps=(qb.stats.snaps||0)+count;
  const field=unit.receivers.slice();
  if(target&&['WR','TE'].includes(target.pos)&&!field.includes(target)&&gameAvailable(target)){
    const i=field.findLastIndex(p=>p.pos===target.pos);
    if(i<0)field.push(target);else field[i]=target;
  }
  for(const p of field){
    p.stats.snaps=(p.stats.snaps||0)+count;
    let pair=unit.pairs.find(x=>x.id===p.id&&x.qb===qb.id);
    if(!pair){pair={id:p.id,qb:qb.id,snaps:0,live:0};unit.pairs.push(pair)}
    pair.snaps+=count;if(live)pair.live+=count;
  }
}
function legacyQuickRotation(t,s,opp){
  if(t!==selected())return null;
  const unit=legacySkillUnit(t),n=s.plays||0,margin=s.pts-opp.pts;
  const backup=rotationAt(t,'QB',1),reserve=rotationAt(t,'WR',3);
  const rest=backup?Math.round(n*(margin>=35?.32:margin>=21?.2:0)):0;
  const relief=reserve&&!unit.receivers.includes(reserve)?Math.floor(n/6):0;
  legacySnap(unit,unit.qb,null,true,Math.max(0,n-rest-relief));
  legacySnap(unit,unit.qb,reserve,Math.abs(margin)<24,relief);
  legacySnap(unit,backup,null,false,rest);
  return unit.pairs;
}
function recordPlayerStories(t,game,side,pairs){
  if(!t||t.id!==game[side]?.id||game.storiesRecorded)return;
  game.storiesRecorded=true;
  const lines=new Map(game.playerStats[side].map(row=>[row.id,row.stats]));
  for(const p of t.roster){
    const s=lines.get(p.id)||{};
    if(s.starts&&p.stats?.starts===1&&!(p.career?.starts>0)&&!(p.seasonHistory||[]).some(r=>r.stats?.starts))storyMoment(p,'First start · '+t.name,game);
    if(game.formerPlayers?.some(x=>x.id===p.id))storyMoment(p,'Faced his old team · '+game.formerPlayers.find(x=>x.id===p.id).formerSchool,game);
    if(p.pos==='WR'||p.pos==='TE'){
      const shared=noteTiming(t,p,pairs,game,s);
      if(p.trial)settleReceiver(t,p,game,s,shared);
    }
    updatePlayerForm(p,s,game);
  }
  if(game.phase==='regular')recordPositionRoom(t,game,lines);
}
function recordPositionRoom(t,game,lines){
  // A few sustained relationships, never a full matrix of the roster.
  for(const pos of ['QB','WR','RB','TE']){
    const group=t.roster.filter(p=>p.pos===pos&&gameAvailable(p)).sort((a,b)=>practiceCase(b)-practiceCase(a));
    const veteran=group.find(p=>['JR','SR','GR'].includes(p.year)&&lines.get(p.id)?.starts);
    const understudy=group.find(p=>['FR','SO'].includes(p.year)&&!lines.get(p.id)?.starts);
    if(veteran&&understudy){
      const old=understudy.mentor,continuing=old?.id===veteran.id&&old.season===game.season;
      const weeks=(continuing?old.weeks:0)+1;
      understudy.mentor={id:veteran.id,name:veteran.name,season:game.season,weeks};
      if(weeks===3)storyMoment(understudy,veteran.name+' took him under his wing · small camp boost',game);
    }
    const incumbent=group.find(p=>lines.get(p.id)?.starts);
    const challenger=group.find(p=>!lines.get(p.id)?.starts);
    if(!incumbent||!challenger||Math.abs(incumbent.perceived-challenger.perceived)>7)continue;
    const edge=clamp(practiceCase(challenger)-practiceCase(incumbent)+(lines.get(challenger.id)?.snaps>=8?1:0),-6,6);
    for(const [p,rival,margin] of [[incumbent,challenger,-edge],[challenger,incumbent,edge]]){
      p.competition={id:rival.id,name:rival.name,season:game.season,week:game.week,margin};
    }
  }
}
function playerStoryHTML(p,t){
  const h=gameEscape,lines=[],moments=Array.isArray(p.moments)?p.moments:[];
  if(juniorRead(p.recruitingMemory))lines.push('Junior film · '+juniorRead(p.recruitingMemory));
  const onTeam=id=>t?.roster?.some(x=>x.id===id);
  if(p.trial&&t?.id===p.trial.teamId)lines.push(p.trial.choice==='trial'?'This week · promised 12 snaps':p.trial.rotate?'Staff trial in the slot':'No change to the rotation');
  if(p.storyForm?.season===universe.year&&p.storyForm.edge)lines.push(p.storyForm.edge>0?'In form · +1 on money downs':'Slump · −1 on money downs');
  for(const x of Array.isArray(p.timing)?p.timing:[])if(onTeam(x.qbId))lines.push(x.name+' · timing '+x.value+'/3'+(x.value===3?' · +1 on late-down separation':''));
  if(p.friend&&onTeam(p.friend.id))lines.push('Film partner · '+p.friend.name);
  const friends=(Array.isArray(p.friends)?p.friends:[]).filter(x=>onTeam(x.id));
  if(friends.length)lines.push('Film partners · '+friends.map(x=>x.name).join(' and '));
  if(p.mentor?.season===universe.year&&onTeam(p.mentor.id))lines.push(p.mentor.name+' · mentor for '+p.mentor.weeks+' weeks');
  if(p.competition?.season===universe.year&&onTeam(p.competition.id)&&universe.week<=p.competition.week+1){
    const m=p.competition.margin;
    lines.push('Competing with '+p.competition.name+' · '+(m===0?'even':Math.abs(m)+(m>0?' ahead':' behind'))+' in practice');
  }
  const pin=t?.notebook?.find(x=>x.kind==='player'&&x.id===p.id);
  if(pin?.trust!=null)lines.push('Since pinning · trust '+((p.staffTrust??70)-pin.trust>=0?'+':'')+((p.staffTrust??70)-pin.trust));
  if(!lines.length&&!moments.length)return '';
  return '<section class="story-file"><span class="eyebrow">Player story</span>'+lines.map(x=>'<p>'+h(x)+'</p>').join('')+
    (moments.length?'<details><summary>'+h(moments.at(-1).text)+'</summary>'+moments.slice().reverse().map((x,i)=>'<div><small>'+h(x.season)+(x.week?' · W'+h(x.week):' · Camp')+'</small>'+(i?'<p>'+h(x.text)+'</p>':'')+(x.gameId?gameLink(x.gameId,'Box score','Box Score'):'')+'</div>').join('')+'</details>':'')+'</section>';
}
