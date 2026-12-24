// Help follows the selected desk. Navigation never advances time or spends hours.
(()=>{
  'use strict';
  const header=document.getElementById('clientStatus');
  if(!header)return;
  const find=selector=>document.querySelector(selector);
  const text=selector=>find(selector)?.textContent.trim()||'';
  const guide=document.createElement('dialog');
  guide.id='coachGuide';
  guide.setAttribute('aria-labelledby','cgHeading');
  guide.innerHTML=`<header><div><small>Coach’s guide</small><h2 id="cgHeading"></h2></div>
      <button type="button" data-dismiss>Close</button></header>
    <div class="cg-content"><p id="cgTip"></p><div id="cgActions"></div>
    <label for="cgFind">Football and game terms</label>
    <input type="search" id="cgFind" placeholder="Search for blitz, hours, CMD…" autocomplete="off">
    <div id="cgTerms"></div></div>`;
  document.body.append(guide);
  const trigger=document.createElement('button');
  trigger.type='button';trigger.id='coachHelp';trigger.innerHTML='<span>Help </span>?';
  trigger.title='Coach’s guide (?)';trigger.setAttribute('aria-label','Help ? Open coach’s guide');
  trigger.setAttribute('aria-haspopup','dialog');
  header.insertBefore(trigger,header.querySelector('.hud-pause-trigger'));
  const pages={
    dashboard:['This week','Use the gold button to review any required decisions, then play or advance. Staff can take care of the optional work.'],
    roster:['Who should start?', 'Compare players at the same position. The large number is the card rating. The starter label follows the game lineup, so a highly rated backup can still be sitting out. Make changes in Roles & Depth.','depth'],
    depth:['Who takes the field?', 'Check the starting cards before kickoff. A player can cover another position. If someone is out, use the depth chart to give his replacement the first opportunity.','roster'],
    recruiting:['Where should I spend hours?', 'Look at next year’s openings first. Quick Film narrows the scouting range. Target players, offer a scholarship and pitch a priority your school can deliver. An offer is required to sign.','roster'],
    deckroom:['What should I bring?', 'Start with four base calls you trust. Build Deck lets you test swaps before saving. A smaller draw pile makes a particular play easier to draw. Use Practice to earn a new call over two weeks.','collection'],
    collection:['Where did my card go?', 'A card in your collection is yours. To draw it during games, add it to the active deck in Build Deck. A signature also needs its player on the field.','deckroom'],
    development:['Where will reps matter?', 'Look for a returning player behind a senior. Pick a training focus that improves the traits he will use when he takes over.','depth'],
    staff:['Who handles what?', 'Your coordinators affect available plays and Command. Check their cards before making a coaching change. Recruiting staff can spend unused hours at the end of the week.','recruiting'],
    program:['Where should I invest?', 'Compare your roster to the season goals before spending. Facilities can raise your deck limits. Extra slots are optional.','deckroom'],
    offseason:['Who is coming back?', 'Review departing starters and transfer decisions before advancing past a deadline. Use This Week to find the next required choice.','roster'],
    gamelab:['How do I call a play?', 'Start with Key moments. Read the yardage needed and compare the estimates on the cards. Select a call to see its matchup. Snap plays it. Staff call delegates that snap.','deckroom'],
    newsletter:['What changed?', 'Review the latest results and player stories. Check This Week for decisions you need to make before the next game.','season'],
    season:['Planning the schedule','Look for upcoming home dates before booking a campus visit. The weekly briefing is where you move the calendar forward.','recruiting'],
    stats:['Reading the numbers','Compare production with playing time. A low total can reflect a player’s spot in the rotation. Check who is actually starting.','depth'],
    history:['Looking back','Use Search to find a player, coach or program by name. Compare team results across seasons in the archive.','records'],
    records:['Reading the record book','Check which season and program a record belongs to before comparing it to this year’s stats.','stats'],
    legacy:['Your coaching career','Review the milestones you’ve earned and follow former players. History keeps the wider league record.','history']
  };
  const terms=[
    ['Command (CMD)','Your spending limit for calls and tactics. Leave some for later downs. A new set of downs refreshes the budget.'],
    ['First down / sticks','Reach the yellow line to get four fresh downs. At the goal line, the percentage estimates a touchdown.'],
    ['Yards and percentages','These are scouting estimates. A high average gain can come from a few long plays. On third down compare conversion chances too. On defense lower opponent chances are better.'],
    ['Base calls, plays and tactics','Base calls stay available. Other plays come from a draw pile. A tactic changes a matchup or reveals a clue. It costs the Command printed on it.'],
    ['Gate, Key and Finish','The first matchup gets the play started. The next one decides whether it works. Winning the last can turn a gain into a big play. A lost early matchup can end it.'],
    ['Man and zone','Man defenders follow players. Use crossing routes to make them chase. Zone defenders guard areas. Look for seams between them.'],
    ['Shell / high safeties','One-high means one deep safety. Two-high means two. Two deep safeties can leave fewer defenders near the line. A shown look can be a disguise.'],
    ['Box and blitz','The box is the area near the line. A light box can invite a run. A blitz sends extra pressure. Quick throws and screens can beat a rush.'],
    ['X, slot and personnel','X is an outside receiver. The slot lines up inside. Personnel changes which players fill those roles. Check the names before spending tactics.'],
    ['Scout vs. recruit hours','Film and evaluations improve your information. Calls, offers, pitches and visits use a separate recruiting budget. Hours refresh each week.'],
    ['Interest, confidence and race','Interest measures how much he likes you. Confidence measures how much you know. Race rank compares your pitch with other schools. None is a signing probability.'],
    ['Head coach follow-up','Offer a scholarship and start a conversation. A prior call or pitch in the last two weeks or a recent priority visit can unlock a follow-up. Spend four hours on one player to close now or build trust.'],
    ['Roster needs and seniors','The projected gap counts returning players and commitments against your roster target. An unsigned prospect still leaves an opening.'],
    ['Training and play mastery','Train an owned play to earn reps or clear film wear. Learning a new play uses that same weekly slot. A learned card waits in Collection until you equip it.'],
    ['Save and resume','Use Dynasty & Saves in the side menu for slots and exports. Export a backup to move between browsers or sites. Quick Battle has its own progress.']
  ];
  const local=s=>guide.querySelector(s),search=local('#cgFind');
  function glossary(){
    const query=search.value.trim().toLowerCase(),result=local('#cgTerms');
    result.replaceChildren();
    for(const [name,desc] of terms){
      if(query&&!(name+' '+desc).toLowerCase().includes(query))continue;
      const item=document.createElement('details'),title=document.createElement('summary'),p=document.createElement('p');
      title.textContent=name;p.textContent=desc;item.open=!!query;item.append(title,p);result.append(item);
    }
    if(!result.childElementCount)result.textContent='No matching term. Try a shorter search or clear the box.';
  }
  function open(){
    if(document.getElementById('app')?.hidden||find('dialog[open],.hud-playbook:not([hidden]),.hud-pause:not([hidden]),#cardGameDay'))return;
    const key=find('#app .tab.active')?.id||'dashboard';
    const [heading,tip,link]=pages[key]||pages.dashboard;
    const next=text('#hubAdvance'),focus=text('#weeklyDeskFocus h3');
    local('#cgHeading').textContent=heading;
    local('#cgTip').textContent=key==='dashboard'&&next?`${focus?focus+'. ':''}${tip}`:tip;
    const actions=local('#cgActions');actions.replaceChildren();
    function action(label,handler){
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.onclick=()=>{guide.close();handler()};actions.append(button);return button;
    }
    action(key==='dashboard'?'Show next step':'This week',()=>{
      if(key!=='dashboard')find('#clientRail [data-client-tab="dashboard"]')?.click();
      window.DynastySubpages?.show('dashboard','desk');
      requestAnimationFrame(()=>{const button=find('#hubAdvance');button?.scrollIntoView({block:'center'});button?.focus({preventScroll:true})});
    });
    if(link){
      const button=find(`#clientRail [data-client-tab="${link}"]`);
      if(button)action(button.textContent.trim(),()=>button.click());
    }
    const practice=action('Practice Field',()=>{});
    practice.setAttribute('data-quick-battle','');practice.setAttribute('data-practice','');
    search.value='';glossary();guide.showModal();guide.scrollTop=0;
  }
  search.oninput=glossary;
  local('[data-dismiss]').onclick=()=>guide.close();
  trigger.onclick=open;
  document.addEventListener('keydown',event=>{
    if(event.key!=='?'||event.metaKey||event.ctrlKey||event.altKey||event.target.closest('input,select,textarea,[contenteditable]'))return;
    open();
  });
})();
