// One-snap lessons. Each rep gets a fresh, seeded engine instance. No campaign,
// award store or host bridge is passed in, even when a saved Quick Battle exists.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('../core/battle'),require('../core/data'));
  else root.CallSheet.practice=factory(root.CallSheet.battle,root.CallSheet.data,root.SliceCards);
})(typeof window==='object'?window:globalThis,function(B,D,cards){
'use strict';

const front=[
  ['cover1','Play tight man coverage with one safety deep.'],
  ['run_fit','Bring eight defenders close to the line to stop a run.'],
  ['sim_pressure','Hide an extra rusher until the snap.']
];
const drills=[
  {name:'Move the chains',scoutPlay:'run_fit',tab:'Short yardage',id:'four_minute_offense',
    goal:'Gain three yards for a new set of downs.',
    hint:'The defense crowded the line. Power pulls a guard across to help. Compare its first-down chance with the free runs.',
    calls:[
      ['inside_zone','Read the opening between the tackles.'],
      ['power','Pull a guard across the line to clear a lane.'],
      ['outside_zone','Race the defenders to the sideline.']
    ]},
  {name:'Buy time to throw',scoutPlay:'cover0',tab:'Pass rush',id:'need_six',
    goal:'Pick up ten yards before the rush gets home.',
    hint:'A deep route takes time. Try it once with Max Protect and once without. Watch the first matchup.',
    calls:[
      ['deep_cross','Cross behind the linebackers.','max_protect'],
      ['quick_slant','Throw inside on a short break.'],
      ['vertical_shot','Send a receiver straight downfield.','max_protect']
    ]},
  {name:'Plug the middle',scoutPlay:'power',tab:'Goal line',id:'goal_line_stand',
    goal:'Keep them out of the end zone for one snap. Expect a downhill run.',
    hint:'The box is the area near the line. A loaded box puts more defenders there and makes the first block harder.',
    calls:front},
  {name:'Beat the fake',scoutPlay:'pa_boot',tab:'Play action',id:'goal_line_stand',alternate:true,
    goal:'Prevent a touchdown again. This time they’ll fake the handoff and throw.',
    hint:'The quarterback needs time to sell the fake. Surprise him with an extra rusher while he turns his back.',
    calls:front},
  {name:'Split the safeties',scoutPlay:'two_high',tab:'New plays',stage:1,seed:'film-15',
    goal:'Gain ten yards from their 19. Try any of the four new offensive plays on loan.',
    hint:'Two safeties are playing deep. Mills Post sends a receiver between them while a shorter route draws one safety down.'},
  {name:'Stop the screen',scoutPlay:'screen',tab:'New calls',stage:4,seed:'film-5',
    goal:'Hold them under ten yards in overtime. Try four new defensive calls on loan.',
    hint:'The offense wants you to blitz so they can throw over the rush. Peel Blitz keeps a defender with the running back.'}
];

function prepare(index){
  const drill=drills[index];
  const battle=drill.id?B.createChallenge(drill.id,{alternate:!!drill.alternate}):
    B.createGauntlet({stage:drill.stage,playbook:'lockdown_blitz',seed:drill.seed});
  const req=battle.pending;
  // A lesson promises a particular opponent. Script that side of this isolated
  // practice rep even if the live coordinator would now choose another call.
  const side=req.role==='off'?'def':'off';
  if(battle.snap[side]?.play!==drill.scoutPlay){
    battle.snap[side]={play:drill.scoutPlay,tactics:[]};
    battle.snap[side+'Info']=[];
  }
  let calls=drill.calls;
  if(!calls){
    // These four borrowed cards replace the practice hand for just this snap.
    // Rebuild legal options with the usual cost, personnel and situation rules.
    const ids=D.FIELD_CALLS[req.role];
    battle.hands[req.side].wrinkles=[...ids];
    req.options=(req.role==='off'?B.offOptions:B.defOptions)(battle,req.side);
    calls=ids.map(id=>[id,(D.PLAYS[id]||D.CALLS[id]).text]);
  }
  const choices=calls.map(([id,note,tactic])=>{
    const play=req.options.plays.find(p=>p.id===id&&!p.blocked&&p.cost<=req.options.command);
    if(!play)throw new Error('Practice call unavailable: '+id);
    const forecast=B.quickForecast(battle,req,{play:id});
    // Limit lessons to one applicable tactic. The live sheet checks both fit and cost.
    const option=tactic&&B.quickTactics(battle,req,{play:id}).find(row=>
      req.options.tactics.some(t=>t.slot===row.slot&&t.id===tactic));
    return {id,name:play.card.name,note,cost:play.cost,forecast,
      tactic:option?{id:tactic,name:option.name,cost:option.cost,forecast:option.with}:null};
  });
  function snap(play,addTactic=false){
    const choice=choices.find(c=>c.id===play);
    if(!choice||addTactic&&!choice.tactic)throw new Error('Choose an available practice call.');
    if(battle.pending!==req)throw new Error('Start another rep first.');
    const tactics=addTactic?[choice.tactic.id]:[];
    B.submit(battle,{type:'call',play,tactics});
    const event=battle.log.find(e=>e.type==='snap'&&e.userCalled);
    const verdict=B.snapVerdict(event,battle.user);
    const touchdown=event.score[event.offSide]>event.sit.score[event.offSide];
    const converted=touchdown||(!event.turnover&&event.yards>=event.sit.distance);
    const success=!event.penalty&&(req.role==='off'?converted:!converted);
    const reached=event.duelResults?.[0]?.won?3:1;
    const duels=(event.duelResults||[]).slice(0,reached).map((d,i)=>({
      name:event.duels[i].label,won:d.won===(req.role==='off')
    }));
    return {success,duels,name:choice.name+(addTactic?' + '+choice.tactic.name:''),
      opponent:req.role==='off'?D.CALLS[event.call].name:D.PLAYS[event.play].name,
      result:verdict?.result||event.text,detail:verdict?.detail||'Run the drill again to compare calls.'};
  }
  return {drill,role:req.role,situation:req.situation,command:req.options.command,choices,snap};
}

const style=`
.practice{width:min(100%,780px);min-width:0;margin:auto;background:var(--cs-panel);color:var(--cs-text);border:1px solid var(--cs-line-strong);border-top:4px solid #eeb454;padding:clamp(12px,3vw,26px);text-align:left;line-height:1.4}
.practice button{border-radius:4px;min-height:44px;line-height:1.2;touch-action:manipulation}
.practice button:focus-visible,.practice summary:focus-visible{outline:3px solid #ffe49a;outline-offset:2px}
.practice button:hover:enabled{border-color:#edc27e}
.practice .pf-header,.practice .pf-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.practice .pf-header strong,.practice .pf-label{font:800 var(--fs-3)/1.2 var(--cond);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-gold)}
.practice .pf-header button,.practice .pf-action{padding:8px 14px;border:1px solid var(--cs-line-strong);font-weight:600}
.practice .pf-nav{display:grid;grid-template-columns:repeat(6,1fr);margin:12px 0 18px;border-block:1px solid var(--cs-line)}
.practice .pf-nav button{font:600 var(--fs-3)/1.1 var(--cond);border-bottom:3px solid transparent;border-radius:0;padding:6px;color:var(--cs-soft)}
.practice .pf-nav button[aria-current]{border-color:#f1bf63;color:var(--cs-gold);background:var(--cs-raised)}
.practice h1{font:800 clamp(30px,5vw,44px)/1 var(--cond);color:var(--cs-text);margin:6px 0}
.practice p{margin:7px 0}
.practice .pf-state{font:600 var(--fs-3)/1.25 var(--cond);color:var(--cs-soft)}
.practice .pf-state strong{color:var(--cs-gold);letter-spacing:.06em;text-transform:uppercase}
.practice .pf-choices,.practice .pf-duels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}
.practice .pf-loans{grid-template-columns:repeat(4,minmax(0,1fr))}
.practice .pf-choices button{display:grid;grid-template-rows:auto auto 1fr auto;padding:12px;text-align:left;background:var(--cs-raised);border:1px solid var(--cs-line-strong);gap:6px}
.practice .pf-choices button[aria-pressed=true]{background:var(--cs-raised);border-color:#f0bb58;box-shadow:inset 0 0 0 1px #f0bb58}
.practice .pf-choices strong,.practice .pf-duels b{font:800 22px/1.05 var(--cond)}
.practice .card-scheme{width:100%;height:68px;background:var(--cs-panel);border-radius:3px;display:block}
.practice .pf-choices span,.practice .pf-muted{font:var(--fs-2)/1.4 var(--font-body);color:var(--cs-soft)}
.practice .pf-choices b,.practice .pf-row b{color:var(--cs-gold);font:600 var(--fs-3)/1.2 var(--cond)}
.practice details{padding:8px 0}
.practice summary{cursor:pointer;color:var(--cs-gold);font-weight:600}
.practice .pf-foot{border-top:1px solid var(--cs-line-strong);margin-top:10px;padding-top:12px}
.practice .pf-primary{background:#edb659;border-color:#edb659;color:var(--cs-dark);font-weight:800}
.practice .pf-primary:hover:enabled{background:#f7ca7b}
.practice .pf-primary:disabled{background:var(--cs-raised);border-color:transparent;color:var(--cs-soft);cursor:default}
.practice .pf-tactic{display:flex;align-items:center;gap:8px;cursor:pointer;padding:8px 0}
.practice input{width:19px;height:19px;flex:none;accent-color:#f0bf69}
.practice .pf-duels div{display:grid;gap:4px;padding:12px 8px;background:var(--cs-raised);border-top:3px solid currentColor}
.practice .pf-win{color:var(--cs-good)}
.practice .pf-loss{color:var(--cs-bad)}
.practice .pf-duels b{color:var(--cs-text)}
.practice .pf-duels span{font:600 var(--fs-3)/1.2 var(--cond);text-transform:uppercase;letter-spacing:.06em}
@media(max-width:750px){
 .practice .pf-loans{grid-template-columns:repeat(2,minmax(0,1fr))}
 .practice .pf-nav{grid-template-columns:repeat(3,1fr);margin:8px 0 12px}
 .practice .pf-nav button{min-height:40px;font-size:var(--fs-3)}
}
@media(max-width:570px){
 .practice .pf-choices{grid-template-columns:1fr;gap:6px;margin:8px 0}
 .practice .pf-choices button{grid-template-rows:auto auto;grid-template-columns:64px 1fr;column-gap:8px;row-gap:3px;padding:8px}
 .practice .card-scheme{grid-row:1/3;height:100%}
 .practice .pf-choices strong,.practice .pf-duels b{font-size:var(--fs-4)}
 .practice .pf-choices b{grid-column:2}
 .practice .pf-choices span{grid-column:2}
 .practice .pf-loans .card-scheme{grid-row:1/3}
 .practice .pf-loans span{grid-column:1/-1;grid-row:3}
 .practice .pf-loans b{grid-row:2}
 .practice .pf-row{gap:6px}
 .practice .pf-duels{gap:4px}
 .practice .pf-duels div{padding:8px 5px;overflow-wrap:anywhere}
 .practice .pf-duels span{font-size:var(--fs-2)}
}
`;

function open(modal,exit){
  const {esc,diagram}=cards;
  let index=0,rep;
  const one=sel=>modal.querySelector(sel);
  const odds=f=>f.first[0]===f.first[1]?f.first[0]+'%':f.first.join('–')+'%';
  function render(content){
    const {role,situation:s}=rep;
    const clock=s.period>4?'OT':'Q'+s.period+' · '+Math.floor(s.clock/60)+':'+String(s.clock%60).padStart(2,'0');
    const down=['','1st','2nd','3rd','4th'][s.down];
    modal.innerHTML=`<style>${style}</style><section class="practice" aria-label="Practice Field">
      <div class="pf-header"><strong>Practice Field</strong><button type="button" id="back">Exit practice</button></div>
      <nav class="pf-nav" aria-label="Choose a drill">${drills.map((d,i)=>`<button type="button" data-drill="${i}" ${i===index?'aria-current="step"':''}>${i+1} · ${esc(d.tab)}</button>`).join('')}</nav>
      <div class="pf-state"><strong>${role==='off'?'Offense':'Defense'}</strong> · ${down} &amp; ${s.field+s.distance===100?'goal at the '+s.distance:s.distance} · ${clock} · You ${s.score.home}–${s.score.away}</div>
      ${content}
      <p class="pf-muted">One snap per drill. Same setup on retry. No saves or rewards.</p>
    </section>`;
    modal.classList.add('on');
    modal.scrollTop=0;
    one('#back').onclick=exit;
    for(const tab of modal.querySelectorAll('[data-drill]'))tab.onclick=()=>start(Number(tab.dataset.drill));
    one('h1').focus({preventScroll:true});
  }
  function start(i,last=null){
    index=i;rep=prepare(index);
    const {drill,choices,role,command}=rep;
    const off=role==='off';
    const label=off?'first down':choices[0].forecast.goal==='touchdown'?'TD allowed':'1st down allowed';
    render(`<h1 tabindex="-1">${esc(drill.name)}</h1><p>${esc(drill.goal)}</p>
      ${last?`<p class="pf-muted">Last attempt · ${esc(last.name)} · ${esc(last.result)}</p>`:''}
      <div class="pf-choices${drill.id?'':' pf-loans'}" role="group" aria-label="Choose one call">${choices.map(c=>`
        <button type="button" data-rep-call="${c.id}" aria-pressed="false">
          ${diagram(c.id,role)}<strong>${esc(c.name)}</strong><span>${esc(c.note)}</span>
          <b>${odds(c.forecast)} ${label} · ${c.cost||'Free'}${c.cost?' cmd':''}</b>
        </button>`).join('')}</div>
      <p class="pf-muted">${off?'Higher is better. Estimates use the defense you can see.':'Lower is better. Estimates use general tendencies, before this drill’s scouting tip.'} Command pays for calls and tactics.</p>
      <details><summary>Coach’s hint</summary><p>${esc(drill.hint)}</p></details>
      <div id="pfTactic"></div>
      <div class="pf-row pf-foot"><span id="pfForecast" role="status">Pick a call · ${command} command</span><button type="button" class="pf-action pf-primary" id="practiceSnap" disabled>${off?'Snap the ball':'Run defense'}</button></div>`);
    const buttons=modal.querySelectorAll('[data-rep-call]');
    for(const button of buttons)button.onclick=()=>{
      const choice=choices.find(c=>c.id===button.dataset.repCall),t=choice.tactic;
      for(const other of buttons)other.setAttribute('aria-pressed',String(button===other));
      one('#pfTactic').innerHTML=t?`<label class="pf-tactic"><input type="checkbox" id="addProtection"><span><b>${esc(t.name)} · ${t.cost} command</b><br>Keep an extra blocker. +2 protection, −1 on the final matchup.</span></label>`:'';
      const checkbox=one('#addProtection');
      const forecast=()=>{
        const used=choice.cost+(checkbox?.checked?t.cost:0);
        one('#pfForecast').innerHTML=`<b>${odds(checkbox?.checked?t.forecast:choice.forecast)} ${label}</b> · ${used}/${command} command`;
      };
      if(checkbox)checkbox.onchange=forecast;
      forecast();
      const snap=one('#practiceSnap');
      snap.disabled=false;
      snap.onclick=()=>review(rep.snap(choice.id,!!checkbox?.checked),last);
    };
  }
  function review(outcome,last){
    const {success,name,opponent,result,detail,duels}=outcome;
    const done=index===drills.length-1;
    render(`<p class="pf-label">${esc(name)} vs ${esc(opponent)}</p>
      <h1 tabindex="-1"><span class="${success?'pf-win':'pf-loss'}">${success?'Goal met':'Goal missed'}</span> · ${esc(result)}</h1>
      <p>${esc(detail)}</p>
      <div class="pf-duels">${['Gate','Key','Finish'].map((stage,i)=>{
        const d=duels[i];
        return `<div class="${!d?'pf-muted':d.won?'pf-win':'pf-loss'}"><span>${stage} · ${!d?'Skipped':d.won?'Won':'Lost'}</span><b>${esc(d?.name||'—')}</b></div>`;
      }).join('')}</div>
      <p class="pf-muted">If the offense loses the first matchup (the Gate), the play ends early. Your odds can improve without guaranteeing a win.</p>
      ${last?`<p>Previous · ${esc(last.name)} · ${esc(last.result)}</p>`:''}
      <div class="pf-row pf-foot"><button type="button" class="pf-action" id="practiceRetry">Retry drill</button>
        <button type="button" class="pf-action pf-primary" id="practiceNext">${done?'Finish practice':'Next drill'}</button></div>`);
    one('#practiceRetry').onclick=()=>start(index,outcome);
    one('#practiceNext').onclick=done?exit:()=>start(index+1);
  }
  start(0);
}
return {drills,prepare,open};
});
