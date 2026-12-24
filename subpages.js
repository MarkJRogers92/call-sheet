// One job per screen. This is the single map of the sidebar: each item owns a few short pages, and each
// page names the blocks it shows. Blocks are never moved or rebuilt. They are tagged, and the ones that
// belong to another page are hidden, so every module keeps the ids and insertion points it relies on.
(function(){
  'use strict';

  // [tab, view, label]. The first view of a tab is its default: any block nobody lists lands there.
  const NAV=[
    {key:'week',group:'Week',label:'This Week',icon:'dashboard',pages:[['dashboard','desk','Desk'],['dashboard','game','Game'],['dashboard','stories','Stories'],['dashboard','people','People'],['dashboard','staff','Staff report']]},
    {key:'prep',group:'Week',label:'Game Prep',icon:'gamelab',pages:[['gamelab','prep','Prep'],['gamelab','matchup','Matchup'],['gamelab','situations','Situations'],['gamelab','last','Last game'],['gamelab','log','Play-by-play']]},
    {key:'playbook',group:'Week',label:'Playbook',icon:'deckroom',pages:[['deckroom','deck','Deck'],['deckroom','practice','Practice'],['collection','offense','Offense cards'],['collection','defense','Defense cards'],['collection','albums','Albums']]},
    {key:'roster',group:'Team',label:'Roster',icon:'roster',pages:[['roster','offense','Offense'],['roster','defense','Defense & kicking'],['roster','locker','Locker room']]},
    {key:'lineup',group:'Team',label:'Lineup',icon:'depth',pages:[['depth','offense','Offense'],['depth','defense','Defense'],['depth','roles','All roles'],['depth','cards','Card lineup']]},
    {key:'training',group:'Team',label:'Training',icon:'development',pages:[['development','plans','Plans'],['development','files','Player files'],['development','camp','Camp']]},
    {key:'staff',group:'Team',label:'Staff',icon:'staff',pages:[['staff','coaches','Coaches'],['staff','impact','Game impact'],['staff','contracts','Contracts & schemes'],['staff','assignments','Assignments'],['staff','tree','Coaching tree']]},
    {key:'recruiting',group:'Build',label:'Recruiting',icon:'recruiting',pages:[['recruiting','board','Board'],['recruiting','targets','Targets'],['recruiting','needs','Needs'],['recruiting','class','Class'],['recruiting','rising','Next class'],['recruiting','map','Map']]},
    {key:'offseason',group:'Build',label:'Offseason',icon:'offseason',pages:[['offseason','watch','Watch list'],['offseason','portal','Portal'],['offseason','report','Report']]},
    {key:'program',group:'Program',label:'Program',icon:'program',pages:[['program','overview','Overview'],['program','boosters','Campus & boosters'],['program','conference','Conference'],['program','identity','Identity'],['program','settings','Settings']]},
    {key:'career',group:'Program',label:'Career',icon:'legacy',pages:[['program','career','Career'],['program','honors','Trophies'],['program','pros','Pros & classes'],['legacy','legacy','Legacy']]},
    {key:'league',group:'League',label:'League',icon:'season',pages:[['season','schedule','Schedule'],['season','standings','Standings'],['season','rankings','Rankings'],['stats','leaders','Leaders'],['stats','team','Team stats']]},
    {key:'news',group:'League',label:'News',icon:'newsletter',pages:[['newsletter','headlines','Headlines'],['newsletter','cards','Card notes']]},
    {key:'history',group:'League',label:'History',icon:'history',pages:[['history','seasons','Seasons'],['history','archive','Archive'],['history','hall','Hall of fame'],['records','awards','Awards & draft'],['records','books','Record books']]}
  ];

  // A block matches when it is, or contains, one of the selectors. `inside` lists containers whose own
  // children are split too. `both` lists blocks that stay up on more than one view.
  const BLOCKS={
    dashboard:{inside:['.command-center'],both:{'#highlightsCard':['desk','game']},views:{
      game:['#broadcastFeature'],
      stories:['#playersOfWeek','#weeklyWorldBriefing','#saturdayDeskLink','#storylinesCard'],
      people:['#v0102PlayerStories','#seasonStoryRail','#rivalWatch'],
      staff:['#weeklyDeskDetails']}},
    // A live game stays on screen beside the scouting page it can call up.
    gamelab:{inside:['#gamedayEventHero'],both:{'#v2InteractiveGameDay:has([data-v2-gameday-prep])':['prep','matchup']},views:{
      matchup:['.event-kicker','.event-matchup','#v2MatchupIntelligence','#nextGameCard'],
      situations:['#situationalPlaybook'],
      last:['.event-recent','#v2PlanReceipt','#v2GameDayRecap','#detailedBox','#keyMatchups'],
      log:['#detailedLog']}},
    deckroom:{inside:['#cardProgram'],both:{'.eyebrow,h2,.cpn-intro,.cpn-actions':['deck','practice']},views:{
      practice:['[data-card-fold="career"]','[data-card-fold="study"]','.cpn-film-prep','#turningPointFilm','[data-card-fold="retool"]']}},
    collection:{inside:['#cardBinder'],both:{'.eyebrow,h2,.cpn-intro,.cpn-actions,.cpn-locker:not(.cpn-pursuit)':['offense','defense','albums']},views:{
      offense:['[data-card-fold="cards-off"]'],
      defense:['[data-card-fold="cards-def"]'],
      albums:['.cpn-crafting','.cpn-albums','.cpn-pursuit','.cpn-league']}},
    roster:{inside:['#rosterCards'],both:{'.cs-roster-tools,#rosterPositionBoard,.table-wrap,.fold-toggle':['offense','defense']},views:{
      defense:['[data-pos="EDGE"]','[data-pos="DT"]','[data-pos="LB"]','[data-pos="CB"]','[data-pos="S"]','[data-pos="K"]','[data-pos="P"]'],locker:['#lockerRoom']}},
    depth:{inside:['#depthFormationBoard','#depthFormationBoard .rd-formations'],both:{'.rd-depth-note':['offense','defense']},views:{
      offense:['.rd-offense'],defense:['.rd-defense'],cards:['#depthCards'],
      roles:['#depthGrid','#offPackages','[data-fold-toggle="#depthGrid"]']}},
    development:{views:{files:['#developmentVisualLab','#positionChangePlayer'],camp:['#growthCards','#developmentResults','#campReport']}},
    staff:{views:{impact:['#staffCards'],contracts:['#staffList'],assignments:['#staffAssignments','#schemeFitLeaders'],tree:['#coachingTree','#coachHistoryList']}},
    recruiting:{views:{
      targets:['#prospectCards','#staffRecruitShortlist'],needs:['#recruitingNeeds'],
      class:['#signingClassFeature','#signingDay','#classSummary','#recruitingHistory'],rising:['#risingClass'],map:['#recruitMap']}},
    program:{views:{
      boosters:['#facilitiesBoosters'],conference:['#conferenceOutlook'],
      identity:['#programHeritage','#programDNA','#traditions','#retiredNumbers'],
      settings:['#gameSettings','#programEditNotice','#programEditor'],
      career:['#careerContract','#careerHistory','#careerMilestones','#coachRivals'],
      honors:['#trophyCase'],pros:['#proPipeline','#arcClasses','#programTrends']}},
    offseason:{views:{portal:['.portal-shell'],report:['#offseasonReport','#movementLog']}},
    season:{views:{standings:['#confStandings'],rankings:['#postseasonRace','#top15']}},
    stats:{views:{team:['#teamStatTable']}},
    newsletter:{views:{cards:['#cardNews']}},
    history:{inside:['#historyIndex'],views:{archive:['#archiveSearch','#gameHistoryList','#playerStoryHistory','#conferenceTable'],hall:['#coachIndexList','#hallOfFameList']}},
    records:{views:{books:['#nationalRecords']}},
    legacy:{views:{}}
  };
  // Titles, return links and time-limited notices stay up on every page of their tab.
  const ALWAYS='.section-head,.guidance-return-context,#announcementDesk,#offseasonCareerNotice,#detailedGateNote';

  const VIEWS=new Map(),ITEM=new Map();
  for(const item of NAV)for(const [tab,view,label] of item.pages){
    if(!VIEWS.has(tab))VIEWS.set(tab,[]);
    VIEWS.get(tab).push(view);ITEM.set(tab+'/'+view,{item,label});
  }
  const current=new Map([...VIEWS].map(([tab,views])=>[tab,views[0]]));
  const root=tab=>document.getElementById(tab);
  const has=(tab,view)=>!!VIEWS.get(tab)?.includes(view);

  function containers(tab){
    const host=root(tab);if(!host)return[];
    return[host,...(BLOCKS[tab]?.inside||[]).map(sel=>host.querySelector(sel)).filter(Boolean)];
  }
  // Views a direct child of one of the containers belongs to; null means "all of them".
  function viewsOf(tab,node,roots){
    const rules=BLOCKS[tab],views=VIEWS.get(tab);
    if(node.parentElement===roots[0]&&node.matches(ALWAYS))return null;
    if(roots.includes(node)){
      const out=new Set();
      for(const child of node.children){const list=viewsOf(tab,child,roots);if(!list)return null;list.forEach(v=>out.add(v))}
      return out.size?[...out]:[views[0]];
    }
    for(const [sel,list] of Object.entries(rules.both||{}))if(node.matches(sel))return list;
    for(const [view,sels] of Object.entries(rules.views))if(sels.some(sel=>node.matches(sel)||node.querySelector(sel)))return[view];
    return[views[0]];
  }
  function apply(tab){
    const host=root(tab);if(!host||!BLOCKS[tab])return;
    const view=current.get(tab),roots=containers(tab);
    host.dataset.view=view;
    // Season notices are inserted right after the masthead. Last game's result and the week's own card stay above them.
    if(tab==='dashboard'){
      let last=host.querySelector(':scope > .program-masthead');
      for(const node of [host.querySelector(':scope > #highlightsCard'),roots[1]])if(last&&node){if(last.nextElementSibling!==node)last.after(node);last=node}
    }
    for(const box of roots)for(const node of box.children){
      const list=viewsOf(tab,node,roots),off=!!list&&!list.includes(view);
      if(node.hasAttribute('data-view-off')!==off)node.toggleAttribute('data-view-off',off);
    }
  }
  // A page with nothing to show yet (no trophies, no camp) is left out of the row until it has something.
  const live=node=>!node.hidden&&(node.childElementCount>0||node.textContent.trim()!=='')&&!node.querySelector('[data-empty="1"]');
  const opened=new Set();
  function available(tab,view){
    if(!has(tab,view))return false;
    // Most tabs are filled in when first opened, so an unopened one cannot say what it holds.
    if(view===VIEWS.get(tab)[0]||!opened.has(tab))return true;
    const roots=containers(tab);
    for(const box of roots)for(const node of box.children){
      if(roots.includes(node))continue;
      const list=viewsOf(tab,node,roots);
      if(!list||list.length>1||list[0]!==view)continue;
      if(live(node))return true;
    }
    return false;
  }
  const changed=()=>document.dispatchEvent(new CustomEvent('dynasty:view'));
  function show(tab,view){
    if(!VIEWS.has(tab))return false;
    current.set(tab,has(tab,view)?view:VIEWS.get(tab)[0]);
    if(root(tab)?.classList.contains('active'))opened.add(tab);
    apply(tab);changed();return true;
  }
  function open(tab,view){
    // The app's own tab button does the switching; it always lands on the first page, so pick the page after.
    if(document.querySelector('.tab.active')?.id!==tab)document.querySelector(`.tabs button[data-tab="${tab}"]`)?.click();
    return show(tab,view);
  }
  // Bring any block on screen: pick a page of its tab that shows it, then open the folds around it.
  function reveal(el){
    const host=el?.closest?.('main > .tab');if(!host||!BLOCKS[host.id])return false;
    const tab=host.id,roots=containers(tab);let views=null;
    for(let node=el;node&&node!==host;node=node.parentElement)if(roots.includes(node.parentElement)){
      const list=viewsOf(tab,node,roots);
      if(list)views=views?views.filter(v=>list.includes(v)):list;
    }
    if(views?.length&&!views.includes(current.get(tab)))show(tab,views[0]);
    for(let node=el.parentElement;node&&node!==host;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
    return true;
  }

  // Modules add and rebuild their blocks at any time. Tag them in the same step, before the browser paints.
  let queued=false;
  const observer=new MutationObserver(records=>{
    const tabs=new Set();
    for(const record of records){const tab=record.target.closest?.('main > .tab');if(tab)tabs.add(tab.id)}
    tabs.forEach(apply);
    if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;changed()})}
  });
  for(const tab of Object.keys(BLOCKS)){
    const host=root(tab);if(!host)continue;
    apply(tab);observer.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }

  window.DynastySubpages=Object.freeze({
    NAV,show,open,reveal,available,has,
    view:tab=>current.get(tab),
    itemFor:(tab,view=current.get(tab))=>ITEM.get(tab+'/'+view)?.item||null,
    tabs:()=>[...VIEWS.keys()],
    // For checks: which views a block is shown on.
    viewsFor:el=>{const host=el?.closest?.('main > .tab');if(!host)return[];const before=current.get(host.id);const out=VIEWS.get(host.id).filter(v=>{current.set(host.id,v);apply(host.id);return !el.closest('[data-view-off]')});current.set(host.id,before);apply(host.id);return out}
  });
})();
