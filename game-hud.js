// Game HUD v1 — presentation only. Adds a "Playbook" command menu (Ctrl/Cmd+K or /),
// number-key group switching, a sliding group indicator and section entry transitions.
// It navigates only through the existing goToTab / tab buttons and never reads or writes save state.
(function(){
  'use strict';
  if(document.body.dataset.gameHud==='1')return;
  document.body.dataset.gameHud='1';

  const groupsNav=document.querySelector('.tab-groups');
  const tabsNav=document.querySelector('.tabs');
  if(!groupsNav||!tabsNav)return;

  // Mirrors TAB_GROUPS in app.js (app scope is not global).
  const GROUP_TABS={home:['dashboard','newsletter'],program:['program','roster','depth','development','staff','offseason'],recruiting:['recruiting'],season:['gamelab','season','stats'],world:['history','records','legacy'],cards:['deckroom','collection']};
  const ICONS={deckroom:'▤',collection:'▦',dashboard:'◆',program:'⚑',history:'⌛',roster:'☰',depth:'⇅',development:'▲',recruiting:'★',gamelab:'⚙',season:'▦',stats:'∑',newsletter:'✉',staff:'♟',offseason:'↻',records:'♛',legacy:'✦'};
  const HINTS={deckroom:'Build your deck, set your opening script & check roster fit',collection:'Browse owned cards, reward packs & albums',dashboard:'This week’s opponent, choices & news',program:'Identity, budget & facilities',history:'Archive & program legacy',roster:'Full player list',depth:'Roles and depth chart',development:'Training plans & camp',recruiting:'Board, scouting & signing class',gamelab:'Game plan & matchup',season:'Schedule & standings',stats:'Leaders & team stats',newsletter:'Weekly headlines',staff:'Coordinators & schemes',offseason:'Transitions & portal',records:'Awards & record book',legacy:'Achievements, records & hall of fame'};
  const titleOpen=()=>{const t=document.querySelector('#titleScreen');return !!t&&!t.hidden&&getComputedStyle(t).display!=='none'};
  const typing=el=>!!el&&(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  const groupButtons=()=>[...groupsNav.querySelectorAll('button[data-group]')];

  function entries(){
    return groupButtons().flatMap(g=>{
      const ids=GROUP_TABS[g.dataset.group]||[];
      return ids.map(id=>{const b=tabsNav.querySelector(`button[data-tab="${id}"]`);return b&&{id,group:g.firstChild.textContent.trim(),label:b.textContent.trim()}}).filter(Boolean);
    });
  }
  function go(id){
    const g=Object.keys(GROUP_TABS).find(k=>GROUP_TABS[k].includes(id));
    groupsNav.querySelector(`button[data-group="${g}"]`)?.click();
    tabsNav.querySelector(`button[data-tab="${id}"]`)?.click();
  }

  // ---- Sliding group indicator + number keys ----
  const bar=document.createElement('span');
  bar.className='hud-group-bar';bar.setAttribute('aria-hidden','true');
  groupsNav.append(bar);
  function moveBar(){
    const a=groupsNav.querySelector('button.active');
    if(!a||!a.offsetWidth){bar.style.opacity='0';return}
    bar.style.opacity='1';
    bar.style.width=a.offsetWidth+'px';
    bar.style.transform=`translate(${a.offsetLeft}px,${a.offsetTop+a.offsetHeight-3}px)`;
  }
  groupButtons().forEach((b,i)=>{
    const k=document.createElement('kbd');k.className='hud-key';k.textContent=String(i+1);k.setAttribute('aria-hidden','true');
    b.append(k);
  });

  // ---- Playbook trigger ----
  const trigger=document.createElement('button');
  trigger.type='button';trigger.className='hud-playbook-trigger';
  trigger.setAttribute('aria-haspopup','dialog');
  const mac=/Mac/i.test(navigator.platform);
  trigger.setAttribute('aria-keyshortcuts',mac?'Meta+K':'Control+K');
  trigger.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6.6" cy="6.6" r="4.7"/><path d="m10 10 4 4"/></svg> Search <kbd>'+(mac?'⌘':'Ctrl')+' K</kbd>';
  const pauseBtn=document.createElement('button');
  pauseBtn.type='button';pauseBtn.className='hud-pause-trigger';pauseBtn.setAttribute('aria-label','Open pause menu (Esc)');pauseBtn.title='Menu (Esc)';
  pauseBtn.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.5" height="12" rx=".8"/><rect x="9.5" y="2" width="3.5" height="12" rx=".8"/></svg>';pauseBtn.addEventListener('click',()=>openPause());
  function placeTrigger(){
    const top=document.querySelector('.client-shell-ready .topbar');
    const host=top&&(top.querySelector('.client-status')||top);
    if(host&&trigger.parentNode!==host){host.append(trigger,pauseBtn);trigger.classList.add('in-topbar')}
    else if(!trigger.parentNode)groupsNav.after(trigger);
  }
  placeTrigger();setTimeout(placeTrigger,300);

  // ---- Playbook dialog ----
  const overlay=document.createElement('div');
  overlay.className='hud-playbook';overlay.hidden=true;
  overlay.innerHTML=`<div class="hud-playbook-card" role="dialog" aria-modal="true" aria-labelledby="hudPlaybookTitle">
    <header><span class="hud-eyebrow">SEARCH</span><strong id="hudPlaybookTitle">Find a player, coach or page</strong></header>
    <input type="search" class="hud-playbook-search" placeholder="Search sections, programs, players, coaches…" aria-label="Search sections, programs, players and coaches" autocomplete="off">
    <ul class="hud-playbook-list" role="listbox" aria-label="Sections"></ul>
    <footer><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>1</kbd>–<kbd>6</kbd> groups</span><span><kbd>Esc</kbd> close · pause</span></footer>
  </div>`;
  document.body.append(overlay);
  const input=overlay.querySelector('input'),list=overlay.querySelector('ul');
  let items=[],cursor=0,returnFocus=null,searchCache={q:'',rows:[]};

  function render(){
    const q=input.value.trim().toLowerCase();
    const sectionItems=entries().filter(e=>!q||`${e.label} ${e.group} ${HINTS[e.id]||''}`.toLowerCase().includes(q)).map(e=>({...e,kind:'tab'}));
    // v0.12.10: the same box answers "who is this?", not only "where do I go?".
    const encyclopedia=globalThis.DynastyEncyclopedia;
    if(q!==searchCache.q){searchCache={q,rows:(q.length<2||!encyclopedia)?[]:encyclopedia.search(q,{limit:4}).slice(0,6)}}
    const entityRows=searchCache.rows;
    // A name beats a loose hint-text hit: typing a person or program should open them.
    items=entityRows.map(r=>({kind:r.kind,id:r.id,label:r.name,meta:r.meta,group:'Result',row:r})).concat(sectionItems);
    cursor=Math.min(cursor,Math.max(0,items.length-1));
    const current=tabsNav.querySelector('button.active')?.dataset.tab||null;
    list.replaceChildren(...items.map((e,i)=>{
      const li=document.createElement('li');
      const isTab=e.kind==='tab';
      li.setAttribute('role','option');li.id='hudOpt'+i;li.dataset.tab=isTab?e.id:'';
      li.dataset.kind=e.kind;
      li.setAttribute('aria-selected',String(i===cursor));
      li.className=(i===cursor?'is-cursor ':'')+(isTab&&e.id===current?'is-current':'');
      li.innerHTML='<span class="hud-icon" aria-hidden="true"></span><span class="hud-copy"><strong></strong><small></small></span><span class="hud-chip"></span>';
      li.querySelector('.hud-icon').textContent=isTab?(ICONS[e.id]||'•'):(e.kind==='team'?'⚑':e.kind==='coach'?'♟':'●');
      li.querySelector('strong').textContent=e.label;
      li.querySelector('small').textContent=isTab?(HINTS[e.id]||''):(e.meta||'');
      li.querySelector('.hud-chip').textContent=isTab?(e.id===current?'ON FIELD':e.group.toUpperCase()):e.kind.toUpperCase();
      li.addEventListener('mousemove',()=>{if(cursor!==i){cursor=i;render()}});
      li.addEventListener('click',()=>pick(i));
      return li;
    }));
    if(!items.length){const li=document.createElement('li');li.className='hud-empty';li.textContent='Nothing matches that search.';list.append(li)}
    input.setAttribute('aria-activedescendant',items.length?'hudOpt'+cursor:'');
    list.querySelector('.is-cursor')?.scrollIntoView?.({block:'nearest'});
  }
  function open(){
    if(titleOpen()||!overlay.hidden)return;
    returnFocus=document.activeElement;
    overlay.hidden=false;input.value='';cursor=0;searchCache={q:'',rows:[]};render();
    requestAnimationFrame(()=>{overlay.classList.add('is-open');input.focus()});
  }
  function close(){
    overlay.classList.remove('is-open');overlay.hidden=true;
    returnFocus?.focus?.();
  }
  function pick(i){const e=items[i];if(!e)return;close();if(e.kind==='tab')go(e.id);else globalThis.DynastyEncyclopedia?.open(e.row)}

  input.addEventListener('input',()=>{cursor=0;render()});
  overlay.addEventListener('keydown',ev=>{
    const n=Math.max(1,items.length);
    if(ev.key==='ArrowDown'){ev.preventDefault();cursor=(cursor+1)%n;render()}
    else if(ev.key==='ArrowUp'){ev.preventDefault();cursor=(cursor-1+n)%n;render()}
    else if(ev.key==='Enter'){ev.preventDefault();pick(cursor)}
    else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();close()}
    else if(ev.key==='Tab'){ev.preventDefault();input.focus()}
  });
  overlay.addEventListener('mousedown',ev=>{if(ev.target===overlay)close()});
  trigger.addEventListener('click',open);

  document.addEventListener('keydown',ev=>{
    if(ev.defaultPrevented||document.querySelector('.ceremony[aria-modal="true"]'))return;
    if(!pause.hidden){if(ev.key==='Escape'){ev.preventDefault();closePause()}return}
    if(!overlay.hidden||titleOpen()||document.querySelector('dialog[open]'))return;
    if(ev.key==='Escape'&&!typing(ev.target)){ev.preventDefault();openPause();return}
    if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();open();return}
    if(typing(ev.target)||ev.metaKey||ev.ctrlKey||ev.altKey)return;
    if(ev.key==='/'){ev.preventDefault();open();return}
    const n=Number(ev.key);
    if(n>=1&&n<=groupButtons().length)groupButtons()[n-1].click();
  });

  // ---- Esc pause menu ----
  const pause=document.createElement('div');
  pause.className='hud-pause';pause.hidden=true;
  pause.innerHTML=`<div class="hud-pause-card" role="dialog" aria-modal="true" aria-labelledby="hudPauseTitle">
    <span class="hud-eyebrow">TIMEOUT</span><strong id="hudPauseTitle" class="hud-pause-title">Front Office</strong>
    <div class="hud-pause-meta"></div>
    <nav class="hud-pause-menu" aria-label="Pause menu"></nav>
    <small class="hud-pause-foot">Esc to resume</small></div>`;
  document.body.append(pause);
  const pauseMenu=pause.querySelector('nav');
  const ACTIONS=[
    ['Resume','▶',()=>{}],
    ['Playbook','⌕',()=>setTimeout(open,30)],
    ['Save Dynasty','💾',()=>document.querySelector('#saveBrowser')?.click(),'#saveBrowser'],
    ['Load Save','⤓',()=>document.querySelector('#loadBrowser')?.click(),'#loadBrowser'],
    ['Export Save','⇪',()=>document.querySelector('#exportSave')?.click(),'#exportSave'],
    ['Title Screen','⏏',()=>document.querySelector('#newUniverse')?.click(),'#newUniverse']];
  function openPause(){
    returnFocus=document.activeElement;
    const txt=sel=>document.querySelector(sel)?.textContent?.trim()||'';
    pause.querySelector('.hud-pause-title').textContent=txt('#teamName')||'Front Office';
    pause.querySelector('.hud-pause-meta').textContent=[txt('#recordBig'),txt('#rankLine'),txt('#weekLine')].filter(Boolean).join(' · ');
    pauseMenu.replaceChildren(...ACTIONS.filter(a=>!a[3]||document.querySelector(a[3]+':not([hidden])')).map(([label,icon,fn],i)=>{
      const b=document.createElement('button');b.type='button';b.className='hud-pause-item';b.style.setProperty('--i',i);
      b.innerHTML='<span aria-hidden="true"></span><strong></strong>';
      b.firstChild.textContent=icon;b.lastChild.textContent=label;
      b.addEventListener('click',()=>{closePause(false);fn()});
      return b;
    }));
    pause.hidden=false;requestAnimationFrame(()=>{pause.classList.add('is-open');pauseMenu.firstChild?.focus()});
  }
  function closePause(restore=true){pause.classList.remove('is-open');pause.hidden=true;if(restore)returnFocus?.focus?.()}
  pause.addEventListener('mousedown',ev=>{if(ev.target===pause)closePause()});
  pause.addEventListener('keydown',ev=>{
    const bs=[...pauseMenu.children],i=bs.indexOf(document.activeElement);
    if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();bs[(i+(ev.key==='ArrowDown'?1:-1)+bs.length)%bs.length]?.focus()}
    else if(ev.key==='Tab'){ev.preventDefault();bs[(i+(ev.shiftKey?-1:1)+bs.length)%bs.length]?.focus()}
  });

  // ---- Toasts mirroring the save-status line ----
  const toasts=document.createElement('div');
  toasts.className='hud-toasts';toasts.setAttribute('role','status');toasts.setAttribute('aria-live','polite');
  document.body.append(toasts);
  const statusLine=document.querySelector('#saveStatus');
  let lastStatus=statusLine?.textContent?.trim()||'';
  // The header already says the season has begun; a toast on top of the content adds nothing.
  const ROUTINE_STATUS=/^Season begun\. Week \d+ is ready\.?$| accepted\. Your (?:dynasty|commissioner universe) is saved and ready for /i;
  function toast(text){
    const t=document.createElement('div');t.className='hud-toast';
    const ok=/sav|load|export|import/i.test(text)&&!/fail|could not|error/i.test(text);
    if(/fail|could not|error/i.test(text))t.classList.add('is-bad');else if(ok)t.classList.add('is-good');
    t.innerHTML='<span aria-hidden="true"></span><p></p>';
    t.firstChild.textContent=t.classList.contains('is-bad')?'!':ok?'✓':'•';t.lastChild.textContent=text;
    // One toast at a time: a stack of routine confirmations covered the board on phones.
    toasts.replaceChildren(t);
    setTimeout(()=>t.classList.add('is-leaving'),2600);setTimeout(()=>t.remove(),3000);
  }
  if(statusLine)new MutationObserver(()=>{
    const v=statusLine.textContent.trim();
    if(v&&v!==lastStatus&&!titleOpen()){if(!/^Week \d+ final: /.test(v)&&!splash(v)&&!ROUTINE_STATUS.test(v))toast(v);tick(v)}
    lastStatus=v;
  }).observe(statusLine,{childList:true,characterData:true,subtree:true});

  // ---- Career splash. Routine finals stay in the weekly recap. ----
  const reduced=()=>document.body.classList.contains('motion-reduced')||!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function splash(text){
    const m=text.match(/^Took the (.+?) job\./);if(!m)return false;
    const kind='job',big='NEW ERA',sub=`Welcome to ${m[1]}`;
    document.querySelector('.hud-splash')?.remove();
    const el=document.createElement('div');
    el.className='hud-splash is-'+kind;el.setAttribute('role','status');
    el.innerHTML='<div class="hud-splash-band"><span class="hud-eyebrow"></span><strong></strong><small></small></div>';
    el.querySelector('.hud-eyebrow').textContent=kind==='job'?'CAREER MOVE':(document.querySelector('#teamName')?.textContent?.trim()||'FINAL SCORE').toUpperCase();
    el.querySelector('strong').textContent=big;el.querySelector('small').textContent=sub;
    document.body.append(el);
    setTimeout(()=>el.classList.add('is-leaving'),2400);setTimeout(()=>el.remove(),2900);
    return true;
  }

  // ---- Broadcast ticker of this session's headlines ----
  const ticker=document.createElement('div');
  ticker.className='hud-ticker';ticker.setAttribute('aria-label','Session headlines');
  ticker.innerHTML='<span class="hud-ticker-tag">LIVE</span><div class="hud-ticker-track"><div class="hud-ticker-reel"></div></div>';
  const reel=ticker.querySelector('.hud-ticker-reel');const feed=[];
  function tick(text){
    if(/^(Saved|Loaded|Exported)/.test(text)||/^Season begun|^Decision recorded:|accepted\. Your dynasty is saved/i.test(text)||feed.includes(text))return;
    feed.unshift(text);feed.length=Math.min(feed.length,8);
    const top=document.querySelector('.topbar');if(top&&!ticker.isConnected)top.after(ticker);
    reel.replaceChildren(...[...feed,...feed].map(t=>{const s=document.createElement('span');s.textContent=t;return s}));
    reel.style.setProperty('--dur',Math.max(18,feed.join(' ').length/7)+'s');
  }

  // ---- Status bar: animated record/rank, rank movement, week flip ----
  const rankNum=t=>{const m=String(t).match(/#(\d+)/);return m?Number(m[1]):null};
  function flash(el,dir){el.classList.remove('hud-up','hud-down','hud-pulse');void el.offsetWidth;el.classList.add(dir>0?'hud-up':dir<0?'hud-down':'hud-pulse')}
  function weekFlip(label){
    const show=()=>{
      document.querySelector('.hud-weekflip')?.remove();
      const el=document.createElement('div');el.className='hud-weekflip';el.setAttribute('aria-hidden','true');
      el.innerHTML='<div><small>NOW ENTERING</small><strong></strong></div>';el.querySelector('strong').textContent=label.toUpperCase();
      document.body.append(el);setTimeout(()=>el.remove(),1500);
    };
    if(reduced()||document.querySelector('.hud-intro'))return;
    document.querySelector('.hud-splash')?setTimeout(show,2900):show();
  }
  const watched=new WeakSet();
  function watchStatus(){
    const rec=document.querySelector('[data-client-record]'),rank=document.querySelector('[data-client-rank]'),week=document.querySelector('[data-client-week]');
    if(rec&&!watched.has(rec)){watched.add(rec);let last=rec.textContent;new MutationObserver(()=>{const v=rec.textContent;if(v===last)return;
      const w=a=>Number((a.match(/^(\d+)/)||[])[1]||0);flash(rec,w(v)>w(last)?1:w(v)===w(last)?-1:0);last=v}).observe(rec,{childList:true,characterData:true,subtree:true})}
    if(rank&&!watched.has(rank)){watched.add(rank);let last=rank.textContent;
      // A new season's preseason poll is not a move from last season's final poll; reset the baseline.
      const seasonOf=()=>(document.querySelector('[data-client-week]')?.textContent.match(/\b(20\d\d)\b/)||[])[1]||'';let season=seasonOf();
      const badge=document.createElement('span');badge.className='hud-rank-move';badge.hidden=true;rank.after(badge);
      new MutationObserver(()=>{const v=rank.textContent;if(v===last)return;const a=rankNum(last),b=rankNum(v),now=seasonOf();last=v;
        if(now!==season){season=now;badge.hidden=true;return}
        if(a!=null&&b!=null&&a!==b){const up=b<a;badge.hidden=false;badge.className='hud-rank-move '+(up?'is-up':'is-down');badge.textContent=(up?'▲':'▼')+Math.abs(a-b);flash(rank,up?1:-1)}
        else if(b==null)badge.hidden=true;
      }).observe(rank,{childList:true,characterData:true,subtree:true})}
    if(week&&!watched.has(week)){watched.add(week);let last=week.textContent;new MutationObserver(()=>{const v=week.textContent;if(v===last)return;
      const year=x=>(x.match(/\b(20\d\d)\b/)||[])[1];if(year(v)&&year(v)!==year(last)){const badge=document.querySelector('.hud-rank-move');if(badge)badge.hidden=true}
      const m=v.match(/Week \d+|Bowl[^·]*|Playoff[^·]*|Offseason|Preseason/i);if(m&&!titleOpen()&&!last.includes(m[0]))weekFlip(m[0].trim());last=v}).observe(week,{childList:true,characterData:true,subtree:true})}
  }
  watchStatus();setTimeout(watchStatus,500);new MutationObserver(watchStatus).observe(document.body,{childList:true});

  // ---- Game-day intro (first appearance of a live scoreboard) ----
  const introduced=new Set();let armed=0;
  document.addEventListener('click',ev=>{if(ev.target.closest?.('[data-v2-gameday-start]'))armed=Date.now()},true);
  function maybeIntro(){
    const board=document.querySelector('.v2-gameday-scoreboard');
    if(!board||reduced())return;
    const away=board.querySelector('.away'),home=board.querySelector('.home');
    const names=[away,home].map(t=>t?.querySelector('span:not(.team-logo)')?.textContent?.trim()||'');
    const key=names.join('|')+'|'+(document.querySelector('[data-client-week]')?.textContent||'');
    if(!names[0]||introduced.has(key)||Date.now()-armed>4000)return;
    introduced.add(key);
    const el=document.createElement('div');el.className='hud-intro';el.setAttribute('role','status');
    el.innerHTML='<div class="hud-intro-side away"></div><div class="hud-intro-vs">VS</div><div class="hud-intro-side home"></div><small class="hud-intro-tag">KICKOFF</small>';
    [[away,'.away',names[0]],[home,'.home',names[1]]].forEach(([src,sel,name])=>{
      const side=el.querySelector('.hud-intro-side'+sel);
      const logo=src.querySelector('.team-logo, img, svg, [class*="logo"]');if(logo)side.append(logo.cloneNode(true));
      const n=document.createElement('strong');n.textContent=name;side.append(n);
    });
    document.body.append(el);setTimeout(()=>el.classList.add('is-leaving'),1900);setTimeout(()=>el.remove(),2400);
  }
  new MutationObserver(maybeIntro).observe(document.querySelector('#app')||document.body,{childList:true,subtree:true});

  // ---- Section entry transitions + indicator sync ----
  let last=document.querySelector('.tab.active');
  const obs=new MutationObserver(()=>{
    moveBar();
    const now=document.querySelector('.tab.active');
    if(now&&now!==last){
      last=now;
      now.classList.remove('hud-enter');void now.offsetWidth;now.classList.add('hud-enter');
    }
  });
  obs.observe(groupsNav,{subtree:true,attributes:true,attributeFilter:['class']});
  document.querySelectorAll('.tab').forEach(t=>obs.observe(t,{attributes:true,attributeFilter:['class']}));
  document.addEventListener('animationend',ev=>{if(ev.target.classList?.contains('hud-enter'))ev.target.classList.remove('hud-enter')});
  window.addEventListener('resize',moveBar);
  requestAnimationFrame(moveBar);
  setTimeout(moveBar,400);
})();
