// Call Sheet slice: card faces. Plays get procedurally drawn chalk diagrams; rarity sets the frame.
(function(root){
'use strict';
const D=root.CallSheet.data;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const FAM={run:'#6fd25a',quick:'#3fc1ff',deep:'#c07bff',constraint:'#ff9a3c',zone:'#3fc1ff',man:'#ff5a5a',pressure:'#ff9a3c'};
const TACTIC_ART={audible:'megaphone',timeout_settle:'stopwatch',film_tell:'film-reel'};
// Both calls show the same back crossing the QB before the ball goes inside or boots left.
function chalk(role,points,extra={}){
  const d=points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
  return {role,points,d,...extra};
}
const mesh=chalk('RB',[[62,45],[56,44],[50,40]],{mesh:true});
const concepts={
  inside_zone:[mesh,{d:'M50 40 Q52 34 54 29 L53 17'}],
  outside_zone:[chalk('RB',[[50,42],[60,42],[72,38],[80,33],[82,22]])],
  pa_boot:[mesh,chalk('QB',[[50,40],[42,43],[29,40],[25,37]]),chalk('receiver',[[84,36],[84,25],[34,13]],{receiver:true})],
  rpo_bubble:[mesh,chalk('receiver',[[68,36],[72,39],[80,39],[92,33]],{receiver:true})]
};
for(const [id,tracks] of Object.entries(D.DIAGRAMS.tracks)){
  concepts[id]=tracks.map(([role,points])=>chalk(role,points));
}
function pairRoutes(card){return concepts[card.evolvedFrom||card.upgradeOf||card.id]}
const ROUTES={
  ...D.DIAGRAMS.routes,
  qb_sneak:'M50 41 L50 36 L48 30',te_pop_pass:'M50 42 L50 37 M68 36 L67 29 Q65 25 55 18',power:'M44 36 L57 36 M50 42 L54 18',read_option:'M50 38 Q34 36 26 18 M50 38 L57 22',
  quick_slant:'M78 34 L78 30 L60 18',stick:'M66 34 L66 22 L60 22',deep_cross:'M82 34 L82 24 L20 8',vertical_shot:'M16 34 L16 2',
  quick_out:'M16 36 L16 23 L6 23',out_and_up:'M16 36 L16 23 L9 23 L9 4',
  screen:'M50 40 L28 40 M44 34 L28 28',draw:'M50 42 L50 40 L50 16',
  four_verts:'M16 34 L16 2 M34 34 L34 4 M66 34 L66 4 M84 34 L84 2',statue_left:'M50 42 L44 44 L22 30 L14 8'
};
for(const [id,parts] of Object.entries(concepts))ROUTES[id]=parts.map(part=>part.d).join(' ');
ROUTES.inside_zone_plus=ROUTES.inside_zone;ROUTES.quick_slant_plus=ROUTES.quick_slant;ROUTES.pa_boot_plus=ROUTES.pa_boot;
const DEF={...D.DIAGRAMS.def,two_high:[[30,6],[70,6]],cover1:[[50,4]],cover3:[[20,8],[50,6],[80,8]],run_fit:[[50,18],[36,22],[64,22]],zone_pressure:[[50,6]],cover0:[],sim_pressure:[[50,6]],two_man:[[28,6],[72,6]],robber:[[50,16],[50,4]],bear:[[50,6]],corner_blitz:[[50,6]],cover2_trap:[[28,6],[72,6]],midnight_mirage:[[28,6],[72,6]]};
const RUSH={...D.DIAGRAMS.rush,zone_pressure:[[36,24,44,36],[64,24,56,36]],cover0:[[30,22,42,36],[50,20,50,36],[70,22,58,36],[18,26,36,36]],sim_pressure:[[40,22,46,36]],bear:[[44,24,46,35],[56,24,54,35]],corner_blitz:[[10,30,36,36]],midnight_mirage:[[36,24,44,36],[64,24,56,36]]};
function diagram(id,side){
  let s=`<svg class="card-scheme" viewBox="0 0 100 48" aria-hidden="true">`;
  for(const x of [10,30,50,70,90])s+=`<line x1="${x}" y1="0" x2="${x}" y2="48" stroke="rgba(255,255,255,.06)"/>`;
  s+=`<line x1="0" y1="34" x2="100" y2="34" stroke="rgba(255,255,255,.3)" stroke-dasharray="2 3"/>`;
  for(const x of [38,44,50,56,62])s+=`<circle cx="${x}" cy="37.5" r="2.6" fill="none" stroke="#efe6d2" stroke-width="1.3"/>`;
  for(const [x,y] of [[50,43],[16,36],[84,36],[68,36]])s+=`<circle cx="${x}" cy="${y}" r="2.4" fill="none" stroke="#efe6d2" stroke-width="1.3"/>`;
  if(side==='off'){
    const pair=pairRoutes(D.PLAYS[id]||{id});
    if(pair?.some(part=>part.mesh))s+='<circle cx="62" cy="45" r="2" fill="none" stroke="#efe6d2" stroke-width="1.3"/>';
    for(const part of pair||[{d:ROUTES[id]||''}]){
      s+=`<path d="${part.d}" fill="none" stroke="${part.mesh?'#efe6d2':'#ffe066'}" stroke-width="2" stroke-linecap="round" ${part.mesh?'stroke-dasharray="1.5 1.5"':'marker-end="url(#ah)" filter="url(#gl)"'}/>`;
    }
  }else{
    for(const x of [41,47,53,59])s+=`<text x="${x-2.2}" y="31" font-size="6.5" font-weight="900" fill="#ff6b5e">✕</text>`;
    for(const [x,y] of DEF[id]||[])s+=`<circle cx="${x}" cy="${y}" r="4.2" fill="none" stroke="#ff6b5e" stroke-width="1.6"/>`;
    for(const [x1,y1,x2,y2] of RUSH[id]||[])s+=`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#ffb03c" stroke-width="2" marker-end="url(#ah2)"/>`;
  }
  return s+`<defs><filter id="gl" filterUnits="userSpaceOnUse" x="0" y="0" width="100" height="48"><feGaussianBlur stdDeviation=".8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <marker id="ah" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#ffe066"/></marker>
  <marker id="ah2" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#ffb03c"/></marker></defs></svg>`;
}
function def(id){return D.PLAYS[id]||D.CALLS[id]||D.TACTICS[id]}
// Real faces from Dynasty Lab's deterministic portrait renderer, when it's loaded.
function paintPortrait(cv,p,colors,size=96){
  try{const DP=window.DynastyPortraits;if(!DP)return false;
    DP.renderPlayerPortrait({portraitSeed:p.portraitSeed||`cs-${p.playerId||p.id}-${p.name}`,pos:p.pos,jerseyNumber:p.number,height:p.height,weight:p.weight},{primary:colors?.[0]||'#2a3550',secondary:colors?.[1]||'#e8e2d0'},cv,{size,frame:'card',pixelRatio:Math.min(2,window.devicePixelRatio||1)});
    cv.style.width=cv.style.height=`${size}px`;return true}catch(e){return false}
}
function signaturePortrait(spec){
  return `<div class="sigart"><canvas class="sigface" width="58" height="58"></canvas><div class="signum">#${esc(spec.number)}<small>${esc(spec.role)}</small></div></div>`;
}
function tacticEquipment(id){
  return Object.hasOwn(TACTIC_ART,id)?`<span class="tactic-equipment" data-equipment="${TACTIC_ART[id]}" aria-hidden="true"></span>`:'';
}
function tacticArt(c){
  const equipment=tacticEquipment(c.id);
  if(equipment)return `<div class="ticon ticon-equipment">${equipment}</div>`;
  const glyph=root.CallSheet.playbookUI?.diagramSVG?.(c.id,c);
  return `<div class="ticon">${glyph||esc(c.icon)}</div>`;
}
// Reuse the bundled, team-tinted uniforms. Keep the live route separate from the artwork.
function callArt(c,colors,route,actor){
  const pos=c.box?(c.pressure?'EDGE':c.shell===2?'S':c.coverage==='man'?'CB':'LB')
    :c.quickKick?'':c.id==='power'||c.id==='inside_zone'?'OG':c.pass?(c.family==='deep'?'QB':actor?.pos||({TE:'TE',RB:'RB'}[c.target])||'WR')
    :c.carrier==='QB'||c.id==='read_option'?'QB':'RB';
  if(!pos)return route;
  const ui=root.CallSheet.playbookUI;
  const art=ui?.signatureIllustrationHTML?.(c.signature||{pos,template:pos==='QB'&&!c.pass?'qb_keeper':null},colors);
  if(!art)return route;
  ui.injectFaceCSS();
  return `<span class="call-art" aria-hidden="true">${art}${route}</span>`;
}
function kindOf(id){return D.PLAYS[id]?'play':D.CALLS[id]?'call':'tactic'}
// opts: {cost, base, blocked, selected, notch, why, small, compact}
function card(id,opts={}){
  const c=def(id),kind=kindOf(id),rarity=D.rarityOf(id),fam=c.family||'',side=c.side;
  const el=document.createElement('button');el.type='button';
  // Where a card came from, as a ribbon: Legacy, coaching tree, two-minute drill, trick, weather or milestone.
  const weather=(c.matchups||[]).some(m=>['rain','snow','wind'].includes(m.when)),origin=c.legacy?'legacy':c.program?'coaching tree':c.era?({single_wing:'single wing',option:'option era',west_coast:'west coast',blitz:'blitz era'}[c.era]||c.era.replace(/_/g,' ')):c.drill?'two-minute drill':c.special?'special teams':c.trick?'trick':weather?'weather':id==='giant_killer'?'milestone':'';
  const fin=opts.finish!==undefined?opts.finish:(root.SliceCards?.finishOf?.(id)||null);
  el.className=`card k-${kind} r-${rarity}${fin?' f-'+fin:''}${c.legacy?' r-legacy':''}${origin?' o-'+origin.replace(/[^a-z]+/g,'-'):''}${opts.selected?' sel':''}${opts.blocked?' blocked':''}${c.info?' info':''}${opts.small?' small':''}`;
  if(opts.selected!==undefined&&!c.info)el.setAttribute('aria-pressed',String(!!opts.selected));
  el.dataset.id=id;el.style.setProperty('--fam',FAM[fam]||'#e5c766');
  let type;
  if(kind==='play')type=`${fam}${c.trick?' · trick':''}${c.maxDistance?' · short yardage':id==='te_pop_pass'?' · sneak counter':opts.base?' · base':''}`;
  else if(kind==='call')type=`${c.coverage} · ${c.box} box${c.pressure?` · ${c.pressure===2?'all-out':'blitz'}`:''}${c.trick?' · trick':''}`;
  else type=c.info?'info · plays now':'tactic';
  const sg=c.signature,faceUI=root.CallSheet.playbookUI,illustration=sg&&faceUI?.signatureIllustrationHTML?.(sg,opts.teamColors);
  if(illustration){faceUI.injectFaceCSS();el.classList.add('has-signature-illustration')}
  const art=sg?illustration||signaturePortrait(sg):kind==='tactic'?tacticArt(c):callArt(c,opts.teamColors,diagram(c.evolvedFrom||c.upgradeOf||id,side));
  el.innerHTML=`<span class="frame"></span><span class="cost">${opts.cost??c.cost}</span>
    <span class="cname">${esc(c.name)}</span><span class="art">${art}</span><span class="ctype">${esc(type)}</span>
    <span class="ctext">${esc(String(c.text).replace(/^(EVOLVED|COACHING TREE|TRICK|TWO-MINUTE DRILL|OPTION ERA|SINGLE WING|WEST COAST|46|ZONE BLITZ|IRON MAN) · /,'').replace(/^LEGACY of #\S* [^·]*· /,''))}</span>${opts.why?`<span class="cwhy">${esc(opts.why)}</span>`:''}${opts.notch?`<span class="notch">${esc(typeof opts.notch==='string'?opts.notch:'COUNTERS THEIR READ')}</span>`:''}${opts.setupPip?`<span class="setup-pip">${esc(opts.setupPip)}</span>`:''}${opts.synergy?`<span class="tactic-syn">${esc(opts.synergy)}</span>`:''}
    ${origin?`<span class="origin">${esc(origin)}</span>`:''}${fin?`<span class="finish">${fin==='gold'?'GOLD':'FOIL'}</span>`:''}${rarity!=='common'?`<span class="rar">${rarity==='evolved'?'evolved · '+esc(c.branch||''):rarity==='signature'?'signature · '+esc(sg.archetype):rarity}</span>`:''}${opts.mastery?`<span class="mbar ${opts.mastery.reps>=opts.mastery.need?'full':''}" title="Reps toward evolution"><i style="width:${Math.min(100,opts.mastery.reps/opts.mastery.need*100)}%"></i></span>`:''}<span class="shine"></span>`;
  const player=sg&&sg.number!=null&&sg.number!==''?`, ${sg.pos||sg.role} #${sg.number}`:'';
  el.setAttribute('aria-label',`${c.name}${player}, costs ${opts.cost??c.cost}. ${c.text}${opts.why?' '+opts.why:''}`);
  if(illustration){
    const img=el.querySelector('.cs-signature-sculpt');
    const showPortrait=()=>{
      el.classList.remove('has-signature-illustration');
      el.querySelector('.art').innerHTML=signaturePortrait(sg);
      paintPortrait(el.querySelector('.sigface'),sg,opts.teamColors||sg.colors,58);
    };
    if(img.complete&&!img.naturalWidth)showPortrait();
    else img.addEventListener('error',showPortrait,{once:true});
  }else if(sg)paintPortrait(el.querySelector('.sigface'),sg,opts.teamColors||sg.colors,58);
  // 3D tilt and moving shine.
  el.addEventListener('pointermove',e=>{if(root.SliceFX?.reduce||e.pointerType==='touch')return;const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;el.style.setProperty('--rx',`${(.5-y)*14}deg`);el.style.setProperty('--ry',`${(x-.5)*16}deg`);el.style.setProperty('--sx',`${x*100}%`);el.style.setProperty('--sy',`${y*100}%`)});
  el.addEventListener('pointerleave',()=>{el.style.setProperty('--rx','0deg');el.style.setProperty('--ry','0deg')});
  return el;
}
root.SliceCards={card,callArt,diagram,pairRoutes,routeFor:card=>ROUTES[card.evolvedFrom||card.upgradeOf||card.id],def,kindOf,FAM,esc,paintPortrait,tacticEquipment};
})(window);
