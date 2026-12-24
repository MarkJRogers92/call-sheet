// Shared pregame collection/deck editor for the sandbox and Dynasty Lab.
(function(root){
'use strict';
// Card faces shared by the deck editor and the dynasty's reward packs: rarity frame, origin ribbon, cost bubble.
const escF=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function originOf(id,c){const weather=(c.matchups||[]).some(m=>['rain','snow','wind'].includes(m.when));return c.legacy?'legacy':c.program?'coaching tree':c.era?({single_wing:'single wing',option:'option era',west_coast:'west coast',blitz:'blitz era'}[c.era]||c.era.replace(/_/g,' ')):c.drill?'two-minute drill':c.special?'special teams':c.trick?'trick':weather?'weather':id==='giant_killer'?'milestone':''}
// Print finishes come from the collection being shown (the deck editor sets it while open).
let finishes=null;
function faceClass(id,printFinishes=finishes){const {packs:P,data:D}=root.CallSheet,c=P.cardDef(id)||{},o=originOf(id,c),f=printFinishes?.[id];return`cs-face r-${D.rarityOf(id)}${c.legacy?' r-legacy':''}${o?' o-'+o.replace(/[^a-z]+/g,'-'):''}${f?' f-'+f:''}`}
function originHTML(id){const c=root.CallSheet.packs.cardDef(id)||{},o=originOf(id,c);return o?`<span class="cs-face-origin">${escF(o)}</span>`:''}
function cleanText(t){return String(t||'').replace(/^(EVOLVED|COACHING TREE|TRICK|TWO-MINUTE DRILL|OPTION ERA|SINGLE WING|WEST COAST|46|ZONE BLITZ|IRON MAN) · /,'').replace(/^LEGACY of #\S* [^·]*· /,'')}
function cardType(card){
  if(card.box)return (card.coverage==='man'?'Man':'Zone')+(card.pressure?' blitz':' coverage');
  return ({run:'Run',quick:'Quick pass',deep:'Deep pass',constraint:'Misdirection'})[card.family]||'Tactic';
}
const SIGNATURE_POSES={
  qb_audible:'qb',qb_keeper:'qb-keeper',rb_express:'rb',rb_wheel:'rb',
  wr_special:'wr',te_seam:'te',ol_wall:'ol',dl_unleashed:'dl',
  lb_hunt:'lb',cb_island:'cb',s_robber:'s'
};
// An alignment sets the play. The player's roster position sets the illustration.
const POSITION_POSES={QB:'qb',RB:'rb',WR:'wr',TE:'te',OT:'ol',OG:'ol',C:'ol',EDGE:'dl',DT:'dl',LB:'lb',CB:'cb',S:'s'};
// Each row of the two 3x3 contact sheets is a group of related concepts.
// Select by football action, and use another angle if that shot is already in hand.
const SHOTS={
  run:[0,12,9,3,13],quick:[1,10,11,3],deep:[2,10,11,1],constraint:[3,11,9,0],
  man:[5,14,6],zone:[6,14,5],pressure:[4,15,13],tactic:[8,17,16]
};
const ACTION_SHOT={
  qb_sneak:13,inside_zone:0,outside_zone:9,read_option:3,power:12,power_lead:13,guard_trap:13,
  pa_boot:2,quick_slant:1,quick_out:10,stick:11,deep_cross:10,vertical_shot:2,screen:0,draw:3,
  jet_reverse:9,counter_trey:12,dagger:2,four_verts:10,quick_kick:7,fake_punt:7,fake_field_goal:7,
  rpo_bubble:3,cover1:5,cover3:6,two_high:14,cover0:4,run_fit:13,zone_pressure:15,
  seal_block:13,max_protect:13,spy:5,press:14,film_tell:17,identify_protection:15,onside_kick:7
};
const POSITION_SHOT={qb:2,'qb-keeper':11,rb:0,wr:10,te:1,ol:13,dl:4,lb:6,cb:5,s:14};
function photograph(n){
  return `<span class="cs-film" aria-hidden="true" data-shot="${n}" style="--film:var(--film-${n<9?'a':'b'});--column:${1-n%3};--row:${1-Math.floor(n%9/3)}"></span>`;
}
function callArtHTML(c,diagram,used){
  const key=c.evolvedFrom||c.upgradeOf||c.id;
  const family=c.pressure>0?'pressure':c.family||c.coverage||'tactic';
  const group=SHOTS[family]||SHOTS.tactic;
  const first=ACTION_SHOT[key]??group[0];
  const shot=used?.has(first)?group.find(n=>!used.has(n))??first:first;
  used?.add(shot);
  return `<span class="call-art" aria-hidden="true">${photograph(shot)}${diagram||''}</span>`;
}
function signatureIllustrationHTML(spec,teamColors){
  if(!spec)return '';
  const pos=Object.hasOwn(POSITION_POSES,spec.pos)?POSITION_POSES[spec.pos]:null;
  const template=Object.hasOwn(SIGNATURE_POSES,spec.template)?SIGNATURE_POSES[spec.template]:null;
  const pose=pos==='qb'&&template==='qb-keeper'?template:pos||template||(spec.role==='QB'?'qb':null);
  if(!pose)return '';
  const color=teamColors?.[0]||spec.colors?.[0];
  const primary=/^#[\da-f]{6}$/i.test(color)?color:'#283e62';
  const number=spec.number==null||spec.number===''?'':`#${escF(spec.number)}`;
  return `<span class="cs-signature-illustration" data-signature-pose="${pose}" style="--signature-primary:${primary}">
    ${photograph(POSITION_SHOT[pose])}
    <span class="cs-signature-label">${number}<small>${escF(spec.pos||spec.role)}</small></span>
  </span>`;
}
const DIAG_FAM={run:'#f5b841',quick:'#38d9f5',deep:'#ff6b6b',constraint:'#4ce0a0',zone:'#38d9f5',man:'#ff6b6b',pressure:'#ff9a3c'};
const DIAG_ROUTES={
  inside_zone:'M50 40 Q52 34 54 29 L53 16',outside_zone:'M50 42 L62 40 L76 34 L82 20',
  power:'M42 36 L58 36 M50 42 L54 16',counter_trey:'M48 42 L60 40 L44 26 L42 15',counter:'M48 42 L60 40 L44 26 L42 15',
  qb_sneak:'M50 41 L50 36 L48 28',te_pop_pass:'M50 42 L50 37 M68 36 L67 29 Q65 25 55 16',
  quick_slant:'M78 34 L78 29 L58 16',stick:'M66 34 L66 21 L58 21',
  pa_boot:'M50 40 L38 42 L26 37 M84 36 L84 24 L34 12',rpo_bubble:'M68 36 L74 39 L84 38 L94 31',
  deep_cross:'M82 34 L82 23 L18 7',vertical_shot:'M16 34 L16 3',
  quick_out:'M16 36 L16 22 L5 22',out_and_up:'M16 36 L16 22 L9 22 L9 4',
  screen:'M50 40 L26 40 M44 34 L26 27',draw:'M50 42 L50 39 L50 15',
  read_option:'M50 38 Q34 36 24 17 M50 38 L57 20',triple_option:'M50 39 L38 35 L28 17 M50 39 L64 33 L74 17',
  four_verts:'M16 34 L16 3 M34 34 L34 5 M66 34 L66 5 M84 34 L84 3',
  statue_left:'M50 42 L44 44 L22 30 L14 8',flea_flicker:'M50 42 L50 47 L22 32 L18 6',
  jet_sweep:'M16 36 L48 39 L78 34 L86 18',jet_reverse:'M84 36 L52 39 L22 32 L14 16',
  mesh:'M16 34 L34 22 L72 22 M84 34 L66 22 L28 22',dagger:'M22 34 L22 10 M78 34 L78 20 L38 18',
  smash:'M16 34 L16 26 L8 26 M32 34 L32 18 L18 9',choice_route:'M78 34 L78 20 L62 12 M78 20 L92 14',
  buck_sweep:'M50 42 L68 38 L80 20',midline_option:'M50 41 L50 22 M50 41 L38 24',
  goal_line:'M44 36 L56 36 M50 42 L52 18'
};
const DIAG_DEF={two_high:[[16,8],[39,8],[61,8],[84,8]],cover1:[[50,5]],cover3:[[20,9],[50,7],[80,9]],run_fit:[[50,18],[36,22],[64,22]],zone_pressure:[[50,7]],cover0:[],sim_pressure:[[50,7]],two_man:[[28,7],[72,7]],robber:[[50,16],[50,5]],bear:[[50,7]],corner_blitz:[[50,7]],cover2_trap:[[28,7],[72,7]],midnight_mirage:[[28,7],[72,7]],cover4_match:[[18,8],[39,8],[61,8],[82,8]],double_eagle:[[50,16],[34,20],[66,20]],fire_zone:[[24,9],[50,7],[76,9]],wide_nine:[[28,7],[72,7]],man_free:[[50,6]],bluff_zero:[[30,7],[70,7]]};
const DIAG_RUSH={zone_pressure:[[36,24,44,35],[64,24,56,35]],cover0:[[30,22,42,35],[50,20,50,35],[70,22,58,35],[18,26,36,35]],sim_pressure:[[40,22,46,35]],bear:[[44,24,46,35],[56,24,54,35]],corner_blitz:[[10,30,36,35]],midnight_mirage:[[36,24,44,35],[64,24,56,35]],fire_zone:[[24,22,38,35],[66,22,56,35]],wide_nine:[[24,25,38,35],[76,25,62,35]],bluff_zero:[[34,23,44,35],[66,23,56,35]]};
// Draw each route with its own tip, including multi-option plays. Local geometry
// avoids marker IDs colliding when the same call appears in two parts of a page.
function routeInk(d,col){
  return d.split(/(?=M)/).map(part=>{
    const pts=part.match(/-?[\d.]+/g)?.map(Number)||[];
    const [a,b,x,y]=pts.slice(-4);
    if(pts.length<4)return '';
    const angle=Math.round(Math.atan2(y-b,x-a)*180/Math.PI);
    return `<path class="cs-route" pathLength="1" d="${part}" fill="none" stroke="${col}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(${x} ${y}) rotate(${angle})" d="M2 0 -4 -3 -3 0 -4 3Z" fill="${col}"/>`;
  }).join('');
}
function diagramSVG(id,card){
  const c=card||root.CallSheet?.packs?.cardDef?.(id)||{};
  if(c.signature)return '';
  const rootId=c.evolvedFrom||c.upgradeOf||id,art=root.CallSheet.data?.DIAGRAMS;
  if(!c.family&&!c.box){
    // Tactic schematic badge
    const accent=c.info?'#38d9f5':c.side==='def'?'#ff857a':'#f5c95c';
    const glyph=c.info?'M18 24 Q50 8 82 24 Q50 40 18 24 Z M50 24 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0'
      :c.side==='def'?'M50 8 L76 16 V28 C76 38 50 44 50 44 C50 44 24 38 24 28 V16 Z'
      :'M54 8 L34 26 H48 L44 42 L68 22 H53 Z';
    return `<svg class="cs-face-diagram is-tactic" viewBox="0 0 100 48" aria-hidden="true"><rect width="100" height="48" rx="6" fill="#0d171c"/><line x1="0" y1="24" x2="100" y2="24" stroke="rgba(255,255,255,.06)"/><path d="${glyph}" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  const fam=c.family||(c.pressure>0?'pressure':c.coverage==='man'?'man':'zone');
  const col=DIAG_FAM[fam]||'#f5c95c';
  let s=`<svg class="cs-face-diagram" viewBox="-1 -3 102 53" aria-hidden="true">`;
  for(const y of [6,18,30,42])s+=`<path d="M4 ${y}H96" stroke="#ffffff" stroke-opacity=".11" stroke-width=".6"/>`;
  s+='<path d="M3 34H97" stroke="#bedcf1" stroke-dasharray="1 2" stroke-width=".7" opacity=".65"/>';
  for(const x of [38,44,50,56,62])s+=`<circle cx="${x}" cy="37.5" r="2" fill="#0b121a" stroke="#f1f2eb" stroke-width="1.25"/>`;
  if(c.side!=='def'){
    const d=art?.routes?.[id]||DIAG_ROUTES[id]||art?.routes?.[rootId]||DIAG_ROUTES[rootId]||(c.family==='run'?'M50 42 L54 17':c.family==='deep'?'M18 34 L18 6 M82 34 L82 14 L52 8':'M76 34 L76 26 L56 16');
    for(const [x,y] of [[50,43],[16,36],[84,36]])s+=`<circle cx="${x}" cy="${y}" r="2" fill="#efe6d2" opacity=".85"/>`;
    s+=routeInk(d,col);
  }else{
    for(const x of [41,47,53,59])s+=`<text x="${x-2}" y="31" font-size="6" font-weight="900" fill="#ff7466">x</text>`;
    const shells=art?.def?.[id]||DIAG_DEF[id]||art?.def?.[rootId]||DIAG_DEF[rootId]||(c.shell===2?[[28,7],[72,7]]:c.shell===0?[]:[[50,6]]);
    for(const [x,y] of shells)s+=`<circle cx="${x}" cy="${y}" r="${c.coverage==='zone'?5.5:3.5}" fill="${c.coverage==='zone'?'rgba(56,217,245,.14)':'none'}" stroke="${col}" stroke-width="1.5"/>`;
    if(rootId==='cover4_match')for(const [x,y] of shells)s+=routeInk(`M${x} ${y+5} L${x+(x<50?-5:5)} ${y+12}`,col);
    const rush=art?.rush?.[id]||DIAG_RUSH[id]||art?.rush?.[rootId]||DIAG_RUSH[rootId]||(c.pressure>0?[[36,23,44,35],[64,23,56,35]]:[]);
    for(const [x1,y1,x2,y2] of rush)s+=routeInk(`M${x1} ${y1} L${x2} ${y2}`,'#ffb03c');
  }
  return s+`</svg>`;
}
function masteryBarHTML(pb,id){
  const EV=root.CallSheet?.evolution;if(!pb||!EV?.progress)return '';
  const p=EV.progress(pb,id);if(!p||p.evolved||!p.need)return '';
  const pct=Math.max(0,Math.min(100,Math.round((p.reps/p.need)*100)));
  const ready=p.reps>=p.need,close=!ready&&(p.need-p.reps)<=2;
  return `<div class="cs-mastery-bar${ready?' is-ready':close?' is-close':''}" title="${ready?'Ready to evolve!':`${p.reps}/${p.need} reps to evolve`}"><i style="width:${pct}%"></i><span>${ready?'EVOLVE READY':`${p.reps}/${p.need} reps`}</span></div>`;
}
function faceHTML(id,{footer='',printFinishes=finishes,teamColors,playbook=null}={}){
  const {packs:P,data:D}=root.CallSheet,c=P.cardDef(id)||{},r=D.rarityOf(id);
  const type=cardType(c)+(c.trick?' · once per game':'');
  const fam=c.family||(c.pressure>0?'pressure':c.coverage||'tactic');
  const sig=signatureIllustrationHTML(c.signature,teamColors);
  const art=sig||callArtHTML(c,diagramSVG(id,c));
  const bar=playbook?masteryBarHTML(playbook,id):'';
  return`<article class="${faceClass(id,printFinishes)}" data-face="${escF(id)}" data-fam="${escF(fam)}"><span class="cs-face-cost">${c.cost??0}</span>${originHTML(id)}<b class="cs-face-name">${escF(c.name||id)}</b>${art}<small class="cs-face-type">${escF(type)}</small><p class="cs-face-text">${escF(cleanText(c.text))}</p>${bar}${r!=='common'?`<span class="cs-face-rar">${escF(r)}</span>`:''}${footer}</article>`;
}
function wireCardTilt(container){
  if(!container||container.__csTiltWired||typeof root.matchMedia!=='function')return;
  const reduced=root.matchMedia('(prefers-reduced-motion: reduce)')?.matches||root.document?.documentElement?.classList.contains('motion-reduced');
  const hover=root.matchMedia('(hover: hover)')?.matches;
  if(reduced||!hover)return;
  container.__csTiltWired=true;
  const sel='.cs-face.r-rare,.cs-face.r-legendary,.cs-face.r-evolved,.cs-face.r-signature,.cs-face.r-legacy,.cs-face.f-foil,.cs-face.f-gold,.fan .card.r-rare,.fan .card.r-legendary,.fan .card.r-evolved,.fan .card.r-signature,.fan .card.f-foil,.fan .card.f-gold,.cs-mini.sig,.cs-pcard-face';
  let active=null;
  container.addEventListener('pointermove',e=>{
    const el=e.target.closest?.(sel);
    if(!el){if(active){active.style.removeProperty('--rx');active.style.removeProperty('--ry');active.style.removeProperty('--gx');active.style.removeProperty('--gy');active=null}return}
    if(active&&active!==el){active.style.removeProperty('--rx');active.style.removeProperty('--ry');active.style.removeProperty('--gx');active.style.removeProperty('--gy')}
    active=el;
    const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
    const nx=(e.clientX-r.left)/r.width,ny=(e.clientY-r.top)/r.height;
    el.style.setProperty('--rx',`${((0.5-ny)*9).toFixed(2)}deg`);
    el.style.setProperty('--ry',`${((nx-0.5)*11).toFixed(2)}deg`);
    el.style.setProperty('--gx',`${Math.round(nx*100)}%`);
    el.style.setProperty('--gy',`${Math.round(ny*100)}%`);
  });
  container.addEventListener('pointerleave',()=>{
    if(!active)return;
    active.style.removeProperty('--rx');active.style.removeProperty('--ry');active.style.removeProperty('--gx');active.style.removeProperty('--gy');
    active=null;
  });
}
const FACE_CSS=`.cs-face{position:relative;display:flex;flex-direction:column;gap:4px;padding:12px 12px 22px;border:1px solid var(--cs-line);border-top:3px solid var(--fam-accent,var(--cs-line-strong));border-radius:12px;background:var(--cs-raised);color:var(--cs-text);text-align:left;transition:transform .14s ease,box-shadow .14s ease}
.cs-face:hover{transform:translateY(-2px) perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));box-shadow:0 10px 22px rgba(0,0,0,.42)}
.cs-face::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .16s ease;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.18),transparent 58%)}
.cs-face:is(.r-rare,.r-legendary,.r-evolved,.r-signature,.r-legacy,.f-foil,.f-gold):hover::before{opacity:1}
.cs-mastery-bar{position:relative;height:13px;border-radius:999px;background:var(--cs-panel);border:1px solid var(--cs-line);overflow:hidden;margin-top:4px}
.cs-mastery-bar i{display:block;height:100%;background:linear-gradient(90deg,#2a7e72,#4ce0a0);transition:width .25s ease}
.cs-mastery-bar.is-close i{background:linear-gradient(90deg,#b07d1a,#ffd84d)}
.cs-mastery-bar.is-ready i{background:linear-gradient(90deg,#4ce0a0,#ffe066)}
.cs-mastery-bar span{position:absolute;inset:0;display:grid;place-items:center;font:800 8.5px/1 var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-text);text-shadow:0 1px 2px rgba(0,0,0,.8)}
.cs-face[data-fam="run"]{--fam-accent:#f5b841}.cs-face[data-fam="quick"],.cs-face[data-fam="zone"]{--fam-accent:#38d9f5}.cs-face[data-fam="deep"],.cs-face[data-fam="man"]{--fam-accent:#ff6b6b}.cs-face[data-fam="constraint"],.cs-face[data-fam="pressure"]{--fam-accent:#4ce0a0}
.cs-face-diagram{width:100%;height:46px;display:block;border-radius:6px;border:1px solid rgba(255,255,255,.1);margin:2px 0;background:#102921}
.cs-face.r-rare{border-color:#ffd84d;background:linear-gradient(170deg,#3a2f12,#161a22 70%)}
.cs-face.r-legendary{border:2px solid transparent;background:linear-gradient(170deg,#24123a,#101522 70%) padding-box,linear-gradient(120deg,#ff7a7a,#ffe066,#7af0a0,#7ad0ff,#d09bff) border-box}
.cs-face.r-evolved{border-color:#3cf0c0;background:linear-gradient(170deg,#0f3a33,#101826 70%)}
.cs-face.r-signature{border:2px solid #ffd84d;background:linear-gradient(160deg,#1a1408,#050505 60%,#1a1408)}
.cs-face.r-legacy{border:2px solid #9fc3ff;background:var(--cs-panel)}
.cs-face.f-foil{box-shadow:0 0 0 1px #9ad8ff,0 0 14px rgba(224,176,255,.35)}.cs-face.f-foil::after{content:'FOIL';position:absolute;right:10px;bottom:5px;font:800 9px var(--font-body);letter-spacing:.06em;color:var(--cs-dark);background:linear-gradient(90deg,#9ad8ff,#e0b0ff,#a6ffd8);padding:1px 5px;border-radius:6px}
.cs-face.f-gold{box-shadow:0 0 0 2px #e5b53a,0 0 18px rgba(229,181,58,.45)}.cs-face.f-gold::after{content:'GOLD';position:absolute;right:10px;bottom:5px;font:800 9px var(--font-body);letter-spacing:.06em;color:var(--cs-dark);background:linear-gradient(90deg,#ffe58a,#c8901a);padding:1px 5px;border-radius:6px}
.cs-face-cost{position:absolute;right:-7px;top:-7px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:var(--cs-dark);background:radial-gradient(circle at 35% 30%,#fff3b0,#e5b53a)}
.cs-face-origin{align-self:flex-start;margin:-12px 0 2px -12px;padding:2px 8px;border-radius:12px 0 10px 0;font:800 10px var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-dark);background:#e5c766}
.cs-face.o-legacy .cs-face-origin{background:#9fc3ff}.cs-face.o-coaching-tree .cs-face-origin{background:#7ad0a6}.cs-face.o-two-minute-drill .cs-face-origin{background:#ff9f5a}.cs-face.o-trick .cs-face-origin{background:linear-gradient(90deg,#ff7a7a,#ffe066)}.cs-face.o-weather .cs-face-origin{background:#8fd3ff}.cs-face.o-milestone .cs-face-origin{background:#d09bff}
.cs-face-name{font-size:var(--fs-3);padding-right:14px}.cs-face-type{color:var(--cs-soft);text-transform:capitalize;font-size:var(--fs-1)}.cs-face-text{margin:0;color:var(--cs-soft);font-size:var(--fs-2);flex:1}
.cs-face-rar{position:absolute;left:12px;bottom:5px;font:800 10px var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-gold)}
.cs-face.r-legendary .cs-face-rar{background:linear-gradient(90deg,#ff7a7a,#ffe066,#7af0a0,#7ad0ff,#d09bff);-webkit-background-clip:text;background-clip:text;color:transparent}.cs-face.r-evolved .cs-face-rar{color:var(--cs-good)}.cs-face.r-legacy .cs-face-rar{color:var(--cs-text)}
`;
function injectFaceCSS(doc=document){if(doc.getElementById('csFaceStyles'))return;const st=doc.createElement('style');st.id='csFaceStyles';st.textContent=FACE_CSS;doc.head.appendChild(st)}
const PACK_CSS=`.cs-pack{--pack-light:#f9d68a;--pack-dark:#78552d;--pack-ink:#1d1207;position:relative;display:block;isolation:isolate;width:168px;height:238px;padding:0;margin:20px auto 26px;border:0;border-radius:5px;background:transparent;color:var(--pack-light);cursor:pointer;perspective:600px}
.cs-pack[data-skin="rivalry"]{--pack-light:#ffc2a8;--pack-dark:#853032;--pack-ink:#260d14}
.cs-pack[data-skin="film"],.cs-pack[data-skin="signing"]{--pack-light:#bbdfef;--pack-dark:#3b697f;--pack-ink:#102231}
.cs-pack[data-skin="conference"],.cs-pack[data-skin="bowl"],.cs-pack[data-skin="playoff"]{--pack-light:#d4dce6;--pack-dark:#626f81;--pack-ink:#151f2f}
.cs-pack[data-skin="album"]{--pack-light:#e1caef;--pack-dark:#76608b;--pack-ink:#20112d}
.pack-school{font:600 var(--fs-2)/1.3 var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--cs-gold);margin:8px auto 0;text-align:center}
.pack-shortcuts:empty{display:none}
.pack-shortcuts{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:0 auto 12px}
.pack-shortcuts button,#rewardPack [data-pack-instant]{min-height:44px;color:var(--cs-gold);background:var(--cs-raised);padding:8px 16px;border:1px solid var(--cs-line-strong);border-radius:7px;cursor:pointer;font:600 var(--fs-2) var(--font-body)}
#rewardPack [data-pack-instant]{display:block;margin:0 auto 12px}
.cs-pack:focus-visible,.pack-shortcuts button:focus-visible,#rewardPack [data-pack-instant]:focus-visible{outline:3px solid #fff1bd;outline-offset:5px}
#rv .slot:not(.chosen) .front .card.r-legendary,#rewardPack .rp-cards .cs-face.r-legendary{box-shadow:0 0 0 2px #ffd66e,0 0 28px #ffc84a75}
#rv .slot:not(.chosen) .front .card.r-evolved,#rewardPack .rp-cards .cs-face.r-evolved{box-shadow:0 0 0 2px #78ffce,0 0 25px #3ceeb175}
#rewardPack [data-card-inventory]{display:block;margin:6px 0;color:var(--cs-soft);font:600 var(--fs-2)/1.35 var(--font-body)}
.cs-pack:disabled{cursor:default}
.cs-pack-body,.cs-pack-seal{position:absolute;inset:0;pointer-events:none;background:var(--cs-pack-image,none) center/100% 100% no-repeat,linear-gradient(117deg,#141823 1%,var(--pack-dark) 34%,var(--pack-light) 51%,var(--pack-dark) 70%,#141823 99%);background-blend-mode:luminosity;mask:var(--cs-pack-image,linear-gradient(#000,#000)) center/100% 100% no-repeat;border-radius:5px}
.cs-pack-seal{clip-path:polygon(0 0,100% 0,100% 9%,86% 10%,71% 8%,57% 10%,37% 9%,19% 11%,0 9%);transform-origin:50% 8%}
.cs-pack-body{clip-path:polygon(0 9%,19% 11%,37% 9%,57% 10%,71% 8%,86% 10%,100% 9%,100% 100%,0 100%);transform-origin:50% 65%;display:flex;align-items:center;justify-content:center}
.cs-pack-body::before,.cs-pack-seal::before{content:'';position:absolute;inset:0;background:linear-gradient(125deg,#fff3 2%,transparent 28%,var(--pack-dark) 65%,#0004);mix-blend-mode:multiply}
.cs-pack-body::after,.cs-pack-seal::after{content:'';position:absolute;inset:0 0 auto;height:8%;border-bottom:1px solid #fff6;background:repeating-linear-gradient(90deg,#0002 0 2px,#fff3 2px 3px),linear-gradient(#fff4,transparent 72%,#0006)}
.cs-pack-body::after{inset:auto 0 0;border-top:1px solid #fff6;border-bottom:0}
.cs-pack-label{position:relative;width:85%;padding:11px 4px 12px;line-height:1;background:linear-gradient(115deg,#111827,var(--pack-ink));border:1px solid currentColor;box-shadow:0 0 0 3px #0c121ba6,0 5px 18px #0006;text-align:center;text-transform:uppercase}
.cs-pack-brand,.cs-pack-label b{display:block}
.cs-pack-brand{font:800 10px/1 var(--font-body);letter-spacing:.06em;margin-bottom:7px}
.cs-pack-label b{font:800 22px/.98 var(--cond,'Arial Narrow',system-ui,sans-serif);letter-spacing:.025em;color:var(--cs-text);overflow-wrap:anywhere}
.cs-pack:hover:not(:disabled) .cs-pack-label,.cs-pack:focus-visible .cs-pack-label{box-shadow:0 0 0 3px #0c121ba6,0 0 20px var(--pack-dark)}
.cs-pack-open{position:absolute;top:74%;left:0;right:0;z-index:1;font:800 10px/1 var(--font-body);letter-spacing:.06em;text-transform:uppercase;width:max-content;margin:auto;padding:6px 9px;border-radius:3px;background:var(--cs-panel);color:var(--cs-text)}
.cs-pack:disabled .cs-pack-open{visibility:hidden}
@media(max-height:565px){.cs-pack{width:136px;height:189px;margin-block:14px 18px}.cs-pack-label b{font-size:var(--fs-4)}}`;
function injectPackCSS(doc=document){if(doc.getElementById('csPackStyles'))return;const st=doc.createElement('style');st.id='csPackStyles';st.textContent=PACK_CSS;doc.head.appendChild(st)}
function packWrapperHTML(pack,{battle=false}={}){
  const title=String(pack.title||'Reward Pack'),label=title.replace(/\s+Pack$/i,'');
  return `<button type="button" class="cs-pack" ${battle?'id="pk"':'data-rip'} data-skin="${escF(pack.type)}" aria-label="Open ${escF(title)}"><span class="cs-pack-body" aria-hidden="true"><span class="cs-pack-label"><span class="cs-pack-brand">Call Sheet</span><b>${escF(label)}</b></span></span><span class="cs-pack-seal" aria-hidden="true"></span><span class="cs-pack-open" aria-hidden="true">Open pack</span></button>`;
}
async function peelPack(button,{reduced=false,speed=1}={}){
  button.disabled=true;
  if(reduced||typeof button.animate!=='function')return;
  const seal=button.querySelector('.cs-pack-seal').animate([
    {transform:'none',opacity:1},{transform:'translate(12px,-14px) rotateX(40deg) rotate(9deg)',opacity:1,offset:.38},{transform:'translate(76px,-48px) rotateX(65deg) rotate(26deg)',opacity:0}
  ],{duration:250*speed,easing:'ease-out',fill:'forwards'});
  const body=button.querySelector('.cs-pack-body').animate([
    {transform:'none',opacity:1},{transform:'scaleX(.95) rotate(-2deg)',opacity:1,offset:.28},{transform:'translateY(22px) scale(.94) rotate(-4deg)',opacity:0}
  ],{duration:295*speed,easing:'ease-in-out',fill:'forwards'});
  await Promise.allSettled([seal.finished,body.finished]);
}
// One shortcut handles both the sealed pack and an active reveal. It never
// chooses a destination. Keep the skip local so the next snap still animates.
function bindPackReveal(button,quick,{reduced=false,speed=1,onStart,show,deal}){
  let started=false,instant=reduced;
  const open=async skip=>{
    if(started||button.disabled)return;
    started=true;instant=instant||skip;
    onStart?.();
    quick.textContent='Skip reveal';
    quick.onclick=()=>{
      instant=true;
      for(const a of button.getAnimations?.({subtree:true})||[])a.finish();
      for(const a of deal?.getAnimations?.({subtree:true})||[]){
        if(Number.isFinite(a.effect?.getComputedTiming().endTime))a.finish();
      }
    };
    if(!instant)quick.focus({preventScroll:true});
    await peelPack(button,{reduced:instant,speed});
    if(!button.isConnected)return;
    button.remove();
    await show(()=>instant);
    quick.remove();
  };
  button.onclick=()=>open(false);
  quick.onclick=()=>open(true);
}
// Presets store selections, never a second collection. Loading reconciles against today's inventory.
const copyDeck=x=>JSON.parse(JSON.stringify(x));
function validPreset(p){
  return p&&typeof p.name==='string'&&p.name.trim()&&['off','def'].every(side=>p[side]&&['base','wrinkles','tactics'].every(pile=>Array.isArray(p[side][pile])&&p[side][pile].every(id=>typeof id==='string')));
}
function presetList(pb){return(Array.isArray(pb.deckPresets)?pb.deckPresets:[]).filter(validPreset).slice(0,8).map(p=>({...p,name:p.name.trim().slice(0,40)}))}
function savePreset(pb,name){
  name=String(name||'').trim().slice(0,40);if(!name)throw new Error('Give this preset a name.');
  const presets=presetList(pb),i=presets.findIndex(p=>p.name.toLowerCase()===name.toLowerCase());
  if(i<0&&presets.length>=8)throw new Error('Delete a preset first (8 maximum).');
  const entry={name,off:copyDeck(pb.off),def:copyDeck(pb.def)};
  pb.deckPresets=presets;if(i<0)presets.push(entry);else presets[i]=entry;
}
function loadPreset(pb,index){
  const preset=pb.deckPresets?.[index],{data:D,packs:P}=root.CallSheet;
  if(!Number.isInteger(index)||!validPreset(preset))throw new Error('Choose a valid saved preset.');
  const next=copyDeck(pb);P.ensureCollection(next);
  const changes=[],name=id=>P.cardDef(id)?.name||id;
  function current(id){
    const nextId=P.awardedId(pb,id);
    if(nextId!==id)changes.push(`${name(id)} now uses ${name(nextId)}.`);
    return nextId;
  }
  for(const side of ['off','def']){
    const d=copyDeck(preset[side]),table=side==='off'?D.PLAYS:D.CALLS;
    const baseOK=id=>Object.hasOwn(table,id)&&!table[id].trick&&!table[id].signature;
    const free=P.freeBaseCall;
    if(d.base.length!==4||new Set(d.base).size!==4||!d.base.every(baseOK)||!d.base.some(free))throw new Error('Preset needs four valid base calls, including a free unrestricted call.');
    for(const pile of ['wrinkles','tactics']){
      if(d[pile].length>pb.capacity[pile])throw new Error('Preset exceeds your current deck capacity.');
      const catalog=pile==='wrinkles'?table:D.TACTICS;
      if(!d[pile].every(id=>Object.hasOwn(catalog,id)&&catalog[id].side===side&&!catalog[id].signature))throw new Error('A preset card is not available in this catalog.');
      const available=[...(pile==='wrinkles'?pb[side].base:[]),...pb[side][pile],...next.reserve[side][pile]];
      const take=id=>{const i=available.indexOf(id);if(i<0)return false;available.splice(i,1);return true};
      if(pile==='wrinkles'){
        const requested=d.base.map(current),selected=[];
        d.base=requested.map(id=>{
          if(!selected.includes(id)&&take(id)){selected.push(id);return id}
          return null;
        });
        for(const [slot,id] of d.base.entries())if(!id){
          const needFree=!selected.some(free),choices=available.filter(x=>baseOK(x)&&!selected.includes(x));
          const replacement=choices.find(x=>!needFree||free(x));
          if(!replacement)throw new Error('No owned replacement can keep this preset’s four base calls playable.');
          take(replacement);selected.push(replacement);d.base[slot]=replacement;
          changes.push(`Base slot ${slot+1} uses ${name(replacement)} in place of ${name(requested[slot])}.`);
        }
        if(!d.base.some(free))throw new Error('Choose a free unrestricted base call before loading this preset.');
      }
      d[pile]=d[pile].map(current).filter(id=>{
        if(take(id))return true;
        changes.push(`${name(id)} is unavailable. One ${pile==='wrinkles'?'play':'tactic'} slot is open for an owned replacement.`);return false;
      });
      next.reserve[side][pile]=available;
    }
    next[side]=d;
    if(side==='off'&&d.openingScript){d.openingScript=current(d.openingScript);if(!D.canScriptOpener(d,d.openingScript))delete d.openingScript}
  }
  pb.off=next.off;pb.def=next.def;pb.reserve=next.reserve;
  P.repairComboPlans(pb);
  return [...new Set(changes)];

}
function deckAdvice(pb,lineup=null,side='off'){
  const {data:D,resolver:R}=root.CallSheet;
  if(side==='def'){
    const calls=[...new Set([...pb.def.base,...pb.def.wrinkles])].map(id=>D.CALLS[id]).filter(Boolean);
    const runBox=calls.filter(c=>c.box==='loaded').length,cov=calls.filter(c=>c.coverage==='zone'&&c.shell>=2).length,total=calls.length;
    return{identity:total&&runBox/total>=.5?'Run-stuffing':total&&cov/total>=.5?'Coverage-first':'Balanced',warnings:[],suggestions:[]};
  }
  const off=lineup?.off||lineup;
  const plays=[...new Set([...pb.off.base,...pb.off.wrinkles])].map(id=>D.PLAYS[id]).filter(Boolean);
  const usable=plays.filter(p=>!off||!R.playBlocked(p,off)),warnings=[],suggestions=[];
  const cheap=p=>p.pass&&p.cost<=1&&!p.fourthOnly&&!p.thirdOnly;
  if(!usable.some(cheap)){
    warnings.push('No low-cost passing answer in your active plays.');
    const alt=(pb.reserve?.off?.wrinkles||[]).map(id=>D.PLAYS[id]).find(p=>p&&cheap(p)&&(!off||!R.playBlocked(p,off)));
    if(alt)suggestions.push(`Consider adding ${alt.name} to your deck for a low-cost passing option.`);
  }
  if(off)for(const p of plays){const reason=R.playBlocked(p,off);if(reason)warnings.push(`${p.name}: ${reason}.`)}
  for(const id of new Set(pb.off.tactics)){
    const t=D.TACTICS[id];if(!t?.needs||t.special)continue;
    // Without a lineup, don't pretend to assess personnel requirements.
    if(!off)continue;
    if(!usable.some(p=>!R.tacticBlocked(t,p,off))){
      warnings.push(`${t.name} has no compatible play with this lineup.`);
      const alt=(pb.reserve?.off?.wrinkles||[]).map(id=>D.PLAYS[id]).find(p=>p&&!R.playBlocked(p,off)&&!R.tacticBlocked(t,p,off));
      if(alt)suggestions.push(`Try adding ${alt.name} to give ${t.name} a partner.`);
      else suggestions.push(`Consider removing ${t.name} from the deck until your plays or personnel fit it.`);
    }
  }
  const runs=plays.filter(p=>p.family==='run').length,total=plays.length;
  return{identity:total&&runs/total>=.6?'Run-heavy':total&&runs/total<=.25?'Pass-first':'Balanced',warnings,suggestions:[...new Set(suggestions)].slice(0,3)};
}
// Ground the opener in the user's own depth chart. No opponent call, forecast or hidden rating here.
// The first hand is sampled without replacement. If a legal script misses the
// hand, the engine substitutes it for the top draw, leaving the other slots intact.
function firstHandChance(pb,side,id,lineup=null){
  const {data:D,resolver:R}=root.CallSheet,deck=pb[side],card=D.TACTICS[id]||D.PLAYS[id]||D.CALLS[id];
  if(!card||card.side!==side||card.special)return 0;
  if(deck.base.includes(id))return 1;
  const tactic=!!D.TACTICS[id],pile=tactic?'tactics':'wrinkles';
  const draws=[...deck[pile],...(pb.signatures||[]).filter(s=>s.side===side&&s.pile===pile).map(s=>s.id)].filter(x=>!D.TACTICS[x]?.special);
  const n=draws.length,count=draws.filter(x=>x===id).length,hand=Math.min(n,tactic?D.RULES.tacticHand:D.RULES.wrinkleRow);
  if(!count||!hand)return 0;
  function allFrom(eligible,total,k){
    let p=1;for(let i=0;i<k;i++){if(i>=eligible)return 0;p*=(eligible-i)/(total-i)}return p;
  }
  const chance=1-allFrom(n-count,n,hand);
  const opener=deck.openingScript,off=lineup?.off||lineup;
  if(tactic||side!=='off'||!D.canScriptOpener(deck,opener)||off&&R.playBlocked(D.PLAYS[opener],off))return chance;
  if(id===opener)return 1;
  const scripts=draws.filter(x=>x===opener).length;
  return Math.max(0,chance-count/n*allFrom(n-count-scripts,n-1,hand-1));
}
// Keep copies shared by both decks in the same physical slots. A one-for-one swap
// changes exactly that slot in every deal, even if the editor appended the new card.
function pairedDrawSlots(saved,draft){
  const remaining=[...draft];
  const slots=saved.map(id=>{
    const index=remaining.indexOf(id);
    return {saved:id,draft:index<0?null:remaining.splice(index,1)[0]};
  });
  for(const slot of slots)if(!slot.draft&&remaining.length)slot.draft=remaining.shift();
  return slots.concat(remaining.map(id=>({saved:null,draft:id})));
}
const PRACTICE_THREATS=['deep_cross','screen'];
function thirdDownHands(saved,draft,lineup,team=null,unit='off',practiceFilm=null,useFilm=true){
  if(!lineup?.off||!lineup?.def)return [];
  const {battle:B,data:D,packs:P,resolver:R}=root.CallSheet;
  const decks={saved:P.decksOf(saved),draft:P.decksOf(draft)},slots={};
  for(const pile of ['wrinkles','tactics']){
    const cards=side=>decks[side][unit][pile].filter(id=>!D.TACTICS[id]?.special);
    slots[pile]=pairedDrawSlots(cards('saved'),cards('draft'));
  }
  const situation={down:3,distance:7,field:45,period:2,clock:480};
  const call=D.CALLS.cover3,command=2,projections=new Map();
  // Dress the personnel Auto uses on this down in a real game (four wide on 3rd & 7 when depth allows), so plays the
  // game would block there are not counted and the package's own edges apply. Without depth, the game stays in 11 too.
  const dressed={off:{...lineup.off},def:lineup.def};
  let grouping='11';
  if(team){
    const practiceTeam={...team,lineup:dressed};
    if(team.packageStarters)practiceTeam.packageStarters={...team.packageStarters};
    grouping=B.dressPackage({game:{...situation,fieldPosition:situation.field},teams:{home:practiceTeam},box:{home:{plays:2}}},'home');
  }
  const recorded=unit==='def'&&practiceFilm?Object.entries(practiceFilm.counts||{}):[];
  const eligible=recorded.filter(([id,n])=>{
    if(!Number.isInteger(n)||n<1||!Object.hasOwn(D.PLAYS,id))return false;
    const play=D.PLAYS[id];return !play.quickKick&&!play.drill&&!play.setupPlay&&!R.playBlocked(play,dressed.off,situation);
  }).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,2);
  const usingFilm=useFilm&&eligible.length===2;
  const threats=usingFilm?eligible.map(([id])=>id):PRACTICE_THREATS;
  function project(card,tactic){
    const key=JSON.stringify([card.id,tactic?.id]);
    if(!projections.has(key)){
      const ctx={...dressed,grouping,read:'auto',weather:'clear',situation};
      const tactics=tactic?[tactic.id]:[];
      if(unit==='off'){
        const snap=R.buildSnap({...ctx,play:card,call,offTactics:tactics});
        projections.set(key,{chance:R.evaluate(snap,situation).first});
      }else{
        // Commit the same coverage and tactic against both threats before ranking the call.
        const stops=threats.map(id=>{
          const snap=R.buildSnap({...ctx,play:D.PLAYS[id],call:card,defTactics:tactics});
          return 1-R.evaluate(snap,situation).first;
        });
        projections.set(key,{chance:Math.min(...stops),stops});
      }
    }
    return projections.get(key);
  }
  const out=Array.from({length:10},(_,index)=>{
    const hands={saved:{},draft:{}};
    for(const [pile,limit] of [['wrinkles',D.RULES.wrinkleRow],['tactics',D.RULES.tacticHand]]){
      const rng=root.DynastyRng.create('third-and-seven:'+index+':'+pile);
      const order=slots[pile].map(slot=>({slot,priority:rng.next()})).sort((a,b)=>a.priority-b.priority);
      for(const side of ['saved','draft'])hands[side][pile]=order.map(item=>item.slot[side]).filter(Boolean).slice(0,limit);
    }
    for(const side of ['saved','draft']){
      const hand=hands[side];
      const state={game:{...situation,fieldPosition:situation.field},decks:{home:decks[side]},
        teams:{home:{lineup:dressed},away:{lineup:dressed}},hands:{home:{...hand,role:unit,command,onceUsed:[]}}};
      const options=unit==='off'?B.offOptions(state,'home'):B.defOptions(state,'home');
      const calls=new Map();
      for(const p of options.plays){
        if(calls.has(p.id)||p.blocked||p.cost>command)continue;
        let best={id:p.id,cost:p.cost,...project(p.card),tactic:null};
        for(const t of options.tactics){
          const cost=p.cost+t.cost;
          if(t.card.info||cost>command)continue;
          const blocked=unit==='off'?R.tacticBlocked(t.card,p.card,dressed.off):R.signatureBlocked(t.card,dressed.def);
          if(blocked)continue;
          const result=project(p.card,t.card);
          if(result.chance>best.chance||result.chance===best.chance&&cost<best.cost)best={id:p.id,cost,...result,tactic:t.id};
        }
        calls.set(p.id,best);
      }
      hand.calls=[...calls.values()].sort((a,b)=>b.chance-a.chance||a.cost-b.cost);
    }
    return hands;
  });
  out.grouping=grouping;
  if(unit==='def'){
    out.threats=threats;
    if(practiceFilm)out.film={name:practiceFilm.name,meetings:practiceFilm.meetings,eligible,usingFilm,
      sample:recorded.reduce((sum,[,n])=>sum+n,0)};
  }
  return out;
}
function thirdDownHTML(hands,unit){
  const name=id=>escF(root.CallSheet.packs.cardDef(id)?.name||id);
  const pct=x=>Math.round(100*x)+'%';
  const defense=unit==='def';
  const metric=defense?'weaker matchup stop chance':'best conversion';
  function report(h){
    const best=h.calls[0];
    const odds=!best?'':defense?hands.threats.map((id,i)=>pct(best.stops[i])+' stop vs '+name(id)).join(' · '):pct(best.chance)+' to convert';
    return (best?`<b>${name(best.id)}${best.tactic?' + '+name(best.tactic):''}</b> · ${odds} · ${best.cost} Command`:'No affordable call')+
      `<small>Play draws · ${h.wrinkles.map(name).join(', ')||'None'}<br>Tactic draws · ${h.tactics.map(name).join(', ')||'None'}${defense?'':'<br>Calls at 30% or better · '+(h.calls.filter(c=>c.chance>=.3).map(c=>name(c.id)).join(', ')||'None')}</small>`;
  }
  const personnel=root.CallSheet.battle.GROUPINGS[hands.grouping];
  const score=side=>defense?pct(hands.reduce((total,h)=>total+(h[side].calls[0]?.chance||0),0)/hands.length):hands.filter(h=>h[side].calls.filter(c=>c.chance>=.3).length>=2).length+'/10';
  const film=hands.film;
  let source='';
  if(film){
    const opponent=escF(film.name);
    if(film.eligible.length===2){
      const calls=film.eligible.map(([id,n])=>name(id)+' ×'+n).join(' · ');
      source=`<label>Practice opponent<select data-practice-source><option value="film" ${film.usingFilm?'selected':''}>${opponent} film</option><option value="standard" ${!film.usingFilm?'selected':''}>Standard drill</option></select></label>`;
      if(film.usingFilm)source+=`<p>${opponent} ran ${film.sample} recorded third-down snaps in ${film.meetings} prior card meeting${film.meetings===1?'':'s'}. ${calls}. Your scout-team offense runs these plays for the drill.</p>`;
    }else source=`<p>${opponent} film has fewer than two different third-down plays your scout team can run here. This drill uses the standard pair.</p>`;
  }
  return `${source}<p>${defense?'Your defense faces '+hands.threats.map(name).join(' and ')+' from the offense’s 45. Each hand uses one defensive call and tactic against both plays.':'Your offense faces your defense in Cover 3 at your 45.'} Each sample gives you a fresh hand, two Command left, and up to one non-info tactic per call. Base calls and available player discounts apply.</p>
    <p>Auto personnel on offense: <b>${escF(personnel)}</b>.${!defense&&hands.grouping==='10'?' Plays that need an inline tight end are left out, as in a game.':''}</p>
    <p><b>${defense?'Average stop chance against the tougher matchup':'Hands with two or more calls at 30% or better to convert'}</b><br>Saved ${score('saved')} · Draft ${score('draft')}</p>
    <p>Change a card to replay these draws before saving.</p>
    ${hands.map((h,i)=>`<details><summary>Hand ${i+1} · ${metric} ${pct(h.saved.calls[0]?.chance||0)} → ${pct(h.draft.calls[0]?.chance||0)}</summary><p>Saved · ${report(h.saved)}</p><p>Draft · ${report(h.draft)}</p></details>`).join('')}`;
}
function comboPlanHTML(deck,side){
  const {data:D}=root.CallSheet,plans=D.comboPlanOptions(deck,side);
  const chosen=plans.find(o=>o.id===deck.comboPlan?.id&&o.play===deck.comboPlan.play);
  return `<section><h3>Installed combo</h3><label>Combo and payoff card<select id="installedCombo" aria-describedby="comboPlanRules">
    <option value="">None</option>${plans.map(p=>`<option value="${escF(p.id+':'+p.play)}"${p===chosen?' selected':''}>${escF(p.name)} · ${escF(p.playName)}</option>`).join('')}</select></label>
    <p class="de-muted" id="comboPlanRules">Complete the setup, then spend ${D.RULES.comboDrawCost} Command to draw the payoff from your deck or discard. Once per drive.</p>
    ${chosen?`<p>${escF(chosen.how)}.</p>`:''}</section>`;
}
function openingScriptHTML(deck,lineup){
  const {data:D,resolver:R}=root.CallSheet;
  const choices=[...new Set(deck.wrinkles)].filter(id=>D.canScriptOpener(deck,id));
  const selected=choices.includes(deck.openingScript)?D.PLAYS[deck.openingScript]:null,off=lineup?.off||lineup;
  let assignment='',heading='Your key matchup';
  if(selected&&off){
    const blocked=R.playBlocked(selected,off),key=selected.duels.K;
    if(blocked){assignment=blocked+'. You would draw normally.';heading='Personnel check'}
    else assignment=key.label+': '+key.off.map(role=>(off[role]?.name||role)+' ('+role+')').join(' & ')+' · '+key.ot.join(' + ')+'.';
  }
  return `<section><h3>Opening script</h3><label>First-series play<select id="openingScript" aria-describedby="openingRules${assignment?' openingPersonnel':''}"><option value="">Normal draw (no script)</option>${choices.map(id=>`<option value="${escF(id)}" ${selected?.id===id?'selected':''}>${escF(D.PLAYS[id].name)} · ${D.PLAYS[id].cost} Command</option>`).join('')}</select></label>
  ${assignment?`<p id="openingPersonnel"><b>${heading}</b> · ${escF(assignment)}</p>`:''}
  <p id="openingRules" class="de-muted">Reserve one of your three play draws for your first set of downs on offense. It costs the usual Command and you can call something else. If your lineup can’t run it, you draw normally.</p></section>`;
}
// Small, deliberate packages rather than random rerolls. No receipt, unlock, or new copy is created.
const GAME_PLANS={
  off:{
    ground:{name:'Run & play-action',edge:'Keep an extra run in your base four. Use Seal Block to open a lane, then show run and throw off play-action.',cost:'Fewer deep throws; a stacked box can force you away from the run.',base:['inside_zone','outside_zone','power','quick_slant'],plays:['pa_boot','read_option','screen'],tactics:['seal_block','hard_count','motion'],opener:'pa_boot'},
    air:{name:'Vertical passing',edge:'Keep a crossing route on call and script a deep throw. Max Protect buys time for long routes.',cost:'Deep throws need time and Command. Max Protect also takes a receiver out of the route.',base:['quick_slant','stick','deep_cross','inside_zone'],plays:['vertical_shot','screen','pa_boot'],tactics:['max_protect','route_adjust','motion'],opener:'vertical_shot'}
  },
  def:{
    shell:{name:'Two-high coverage',edge:'Keep extra coverage calls in your base four. Bracket their best receiver or disguise the coverage.',cost:'Choosing a light box leaves fewer defenders against the run.',base:['two_high','two_man','cover3','cover1'],plays:['robber','sim_pressure','zone_pressure'],tactics:['bracket','disguise','film_tell']},
    heat:{name:'Pressure front',edge:'Keep extra rushers on call. Draw a heavy front for short yardage or blitz without deep help.',cost:'An all-out blitz leaves receivers without deep safety help if the rush misses.',base:['run_fit','zone_pressure','sim_pressure','cover1'],plays:['cover0','bear','robber'],tactics:['identify_protection','press','disguise']}
  }
};
const storageBlock=(r,limit)=>['wrinkles','tactics'].find(p=>r[p].length>limit)||null;
function previewPlan(pb,side,key,maxStored=Infinity){
  const spec=GAME_PLANS[side]?.[key];if(!spec)return null;
  const {packs:P,data:D}=root.CallSheet,d=pb[side],r=pb.reserve?.[side]||{};
  const pool=[...d.base,...d.wrinkles,...(r.wrinkles||[])],ts=[...d.tactics,...(r.tactics||[])];
  const rootOf=id=>{const c=P.cardDef(id);return c?.evolvedFrom||c?.upgradeOf||id};
  const take=(pool,root)=>{const i=pool.findIndex(id=>rootOf(id)===root);return i<0?null:pool.splice(i,1)[0]};
  const base=spec.base.map(id=>take(pool,id));if(base.some(id=>!id)||new Set(base).size!==4||!base.some(P.freeBaseCall))return null;
  const draw=(pool,want,limit)=>{const list=[];for(let copy=0;copy<2;copy++)for(const target of want){if(list.length>=limit)return list;const got=take(pool,target);if(got)list.push(got)}return list};
  const deck={...d,base,wrinkles:draw(pool,spec.plays,pb.capacity.wrinkles),tactics:draw(ts,spec.tactics,pb.capacity.tactics)};
  if(!spec.plays.every(target=>deck.wrinkles.some(id=>rootOf(id)===target))||!spec.tactics.every(target=>deck.tactics.some(id=>rootOf(id)===target)))return null;
  if(side==='off'){const opener=deck.wrinkles.find(id=>rootOf(id)===spec.opener);if(D.canScriptOpener(deck,opener))deck.openingScript=opener;else delete deck.openingScript}
  const reserve={...r,wrinkles:pool,tactics:ts};return{deck,reserve,storageBlock:storageBlock(reserve,maxStored)};
}
// Count copies, not distinct card faces. Team signatures use one shared pool outside the two regular decks.
function deckCounts(pb,side){
  const group=pile=>({active:pb[side][pile].length,limit:pb.capacity[pile],stored:pb.reserve?.[side]?.[pile]?.length||0});
  const plays=group('wrinkles'),tactics=group('tactics');
  const sigLimit=root.CallSheet.signatures.slotsFor?root.CallSheet.signatures.slotsFor(pb):root.CallSheet.signatures.SLOTS;
  const signatures={active:pb.signatures?.length||0,limit:sigLimit,stored:pb.reserveSignatures?.length||0};
  const sides=['off','def'],regularCount=s=>pb[s].base.length+pb[s].wrinkles.length+pb[s].tactics.length;
  const sideLimit=4+plays.limit+tactics.limit,teamActive=sides.reduce((n,s)=>n+regularCount(s),signatures.active);
  const teamStored=sides.reduce((n,s)=>n+(pb.reserve?.[s]?.wrinkles?.length||0)+(pb.reserve?.[s]?.tactics?.length||0),signatures.stored);
  return{plays,tactics,signatures,regular:regularCount(side),sideLimit,teamActive,teamLimit:sideLimit*2+signatures.limit,teamStored,teamOwned:teamActive+teamStored};
}
// One entry per owned card in a draw group. The alphabetical order does not depend on selection.
// Base slots are a different kind of selection: a base copy is not counted as a draw copy.
function ownedRows(active,unused){
  const rows=new Map(),add=(id,selected)=>{if(!rows.has(id))rows.set(id,{id,inDeck:0,owned:0});
    const r=rows.get(id);r.owned++;if(selected)r.inDeck++};
  active.forEach(id=>add(id,true));unused.forEach(id=>add(id,false));
  const name=id=>root.CallSheet.packs.cardDef(id)?.name||id;
  return [...rows.values()].sort((a,b)=>name(a.id).localeCompare(name(b.id),'en')||a.id.localeCompare(b.id,'en'));
}
// Trade one physical copy without changing pile sizes. A new book has no reserves,
// so offer promotions to the four base slots alongside collection swaps.
function playSwaps(pb,side='off',lineup=null,film=null){
  const {data:D,packs:P,resolver:R}=root.CallSheet,off=side==='off',deck=pb[side],stored=pb.reserve?.[side]?.wrinkles||[];
  const catalog=off?D.PLAYS:D.CALLS,players=lineup?.off||lineup;
  const eligible=id=>{
    const p=Object.hasOwn(catalog,id)&&catalog[id];
    return p&&!p.signature&&!p.drill&&!p.trick&&!p.thirdOnly&&!p.fourthOnly&&!p.quickKick&&!p.setupPlay&&!p.maxDistance&&
      (!off||!players||!R.playBlocked(p,players));
  };
  const roles=id=>!eligible(id)?[]:off?[catalog[id].family]:catalog[id].counters;
  const count=(ids,role)=>ids.filter(id=>roles(id).includes(role)).length;
  const active=[...deck.base,...deck.wrinkles],options=[];
  const labels={run:'runs',quick:'quick passes',deep:'deep passes',constraint:'misdirection'};
  // Only use recorded third downs from previous meetings, never the opponent's current hand.
  const prior=!off&&Object.entries(film?.counts||{}).filter(([id,n])=>Object.hasOwn(D.PLAYS,id)&&Number.isInteger(n)&&n>0)
    .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
  const threat=prior&&D.PLAYS[prior[0]];
  for(const add of new Set([...stored,...deck.wrinkles])){
    if(deck.base.includes(add)||!eligible(add)||deck.openingScript===add||deck.comboPlan?.play===add)continue;
    const base=deck.wrinkles.includes(add),pool=base?deck.base:deck.wrinkles;
    const targets=roles(add),gap=targets.find(f=>!count(active,f)),onFilm=threat&&targets.includes(threat.family);
    if(!targets.length)continue;
    const missingBase=targets.find(f=>!count(deck.base,f));
    // Prefer replacing a blocked call or an extra copy. Avoid giving away the only
    // answer to another family when we can keep it.
    let best=null;
    for(const remove of new Set(pool)){
      if(!Object.hasOwn(catalog,remove)||catalog[remove].signature||remove===deck.openingScript||remove===deck.comboPlan?.play)continue;
      const next={...deck,base:[...deck.base],wrinkles:[...deck.wrinkles]};
      const reserve=[...stored];
      const from=base?next.wrinkles:reserve,to=base?next.base:next.wrinkles;
      from[from.indexOf(add)]=remove;to[to.indexOf(remove)]=add;
      if(!next.base.some(P.freeBaseCall))continue;
      const duplicate=active.filter(id=>id===remove).length>1;
      if(deck.comboPlan&&!base&&!duplicate&&!D.validComboPlan(next,side,deck.comboPlan))continue;
      const lost=roles(remove).filter(f=>!targets.includes(f)&&count(base?pool:active,f)===1);
      const blocked=off&&players&&R.playBlocked(catalog[remove],players);
      const rank=lost.length?3:blocked?0:duplicate?1:2;
      if(!best||rank<best.rank)best={remove,rank,deck:next,reserve,lost};
    }
    if(!best)continue;
    const focus=gap||onFilm&&threat.family||missingBase||targets[0];
    const role=(off?'':'Defend ')+labels[focus];
    let reason=gap?(off?'Your regular plays lack ':'Your regular calls have no counter for ')+labels[gap]+'.':
      base?'Move this play into your base four so you can call it without a draw.':'Bring this play in from your collection without making your draw pile larger.';
    if(onFilm)reason+=' '+(film.name||'Your opponent')+' ran '+threat.name+' '+prior[1]+' time'+(prior[1]===1?'':'s')+' on recorded third downs.';
    if(best.lost.length)reason+=' You’ll lose your only '+(base?'base ':'')+(off?'option for ':'counter to ')+labels[best.lost[0]]+'.';
    const priority=gap?0:onFilm?1:!base?2:missingBase?3:4;
    options.push({...best,add,base,priority,reason,role:role[0].toUpperCase()+role.slice(1)});
  }
  const redundant=o=>Number(o.base&&o.deck.wrinkles.includes(o.add));
  return options.sort((a,b)=>a.priority-b.priority||a.rank-b.rank||redundant(a)-redundant(b)||catalog[a.add].cost-catalog[b.add].cost||a.add.localeCompare(b.add));
}
function swapPreviewHTML(pb,side,lineup,options,selected,undo,open){
  const {packs:P}=root.CallSheet;
  if(!options.length&&!undo)return '';
  const choice=options.find(x=>x.add===selected)||options[0],name=id=>escF(P.cardDef(id).name);
  const title=undo?'Swap in draft':choice.priority===0?'Find a swap · '+choice.role:'Find a swap';
  let preview='';
  if(undo)preview=`<p><b>${name(undo.add)}</b> replaced ${name(undo.remove)} in your draft. Save to keep it.</p><button type="button" data-swap-undo>Undo swap</button>`;
  else{
    const {add,remove,base}=choice,trial={...pb,[side]:choice.deck};
    const chance=(book,id)=>Math.round(100*firstHandChance(book,side,id,lineup))+'%';
    const row=(id,to)=>`<div class="de-swap-row">${diagramSVG(id)}<div><strong>${name(id)}</strong><small>${to} · ${cardType(P.cardDef(id))} · ${P.cardDef(id).cost} Command</small></div><b>${chance(pb,id)} → ${chance(trial,id)}</b></div>`;
    preview=`<label>Try an owned play<select data-swap-pick>${options.map(o=>`<option value="${escF(o.add)}" ${o===choice?'selected':''}>${o.role} · ${name(o.add)}</option>`).join('')}</select></label>
      <p>${escF(choice.reason)} ${escF(cleanText(P.cardDef(add).text))}</p>
      <small>First hand · before → after</small>
      ${row(add,base?'To base':'To draw pile')}${row(remove,base?'To draw pile':'To collection')}
      <button type="button" data-swap-try>Try swap</button> <small>Only changes this draft.</small>`;
  }
  return `<details data-swap-coach ${open?'open':''}><summary>${title}</summary><div class="de-swap">${preview}</div></details>`;
}
const EDITOR_CSS=`
#deckEditor{width:min(940px,calc(100vw - 40px));height:min(850px,92vh);height:min(850px,92dvh);max-width:none;max-height:none;padding:0;border:1px solid var(--cs-line-strong);border-radius:16px;background:var(--cs-panel);color:var(--cs-text);font:var(--fs-3)/1.45 var(--font-body);text-align:left;box-shadow:0 18px 80px #0008;overflow:hidden;z-index:2147483646}
#deckEditor[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}#deckEditor::backdrop{background:var(--cs-page)}
#deckEditor *,#deckEditor{box-sizing:border-box}#deckEditor h2,#deckEditor h3,#deckEditor h4,#deckEditor p{margin:0;color:inherit;letter-spacing:normal;text-transform:none}#deckEditor h2{font:750 clamp(22px,4vw,31px)/1.15 var(--font-body)}#deckEditor h3{font:600 var(--fs-4)/1.25 var(--font-body)}#deckEditor p{line-height:1.45}#deckEditor h4{font:600 var(--fs-3)/1.25 var(--font-body)}
#deckEditor .de-head,#deckEditor .de-body,#deckEditor .de-foot{padding:18px 24px}
#deckEditor .de-head{background:var(--cs-panel);border-bottom:1px solid var(--cs-line)}
#deckEditor .de-top{display:flex;align-items:center;justify-content:space-between;gap:12px}
#deckEditor .de-total{color:var(--cs-soft);margin:5px 0 12px;font-size:var(--fs-2);font-variant-numeric:tabular-nums}
#deckEditor .de-type-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
#deckEditor button,#deckEditor input,#deckEditor select{font:600 var(--fs-2)/1.2 var(--font-body);text-transform:none;letter-spacing:normal;text-shadow:none;box-shadow:none;border-radius:7px;background:var(--cs-raised);border:1px solid var(--cs-line-strong);color:var(--cs-text);padding:8px 12px;max-width:100%;min-width:0;cursor:pointer;min-height:36px}
#deckEditor button:hover:not(:disabled){border-color:#b0c1d2}#deckEditor :focus-visible{outline:3px solid #88d2ff;outline-offset:2px}
#deckEditor button:disabled{opacity:1;color:var(--cs-mute);background:var(--cs-panel);border-color:var(--cs-line);cursor:not-allowed}
#deckEditor .de-side-nav{display:flex;padding:3px;border:1px solid var(--cs-line-strong);border-radius:9px;background:var(--cs-panel);gap:2px}
#deckEditor [data-side]{background:transparent;border:0;color:var(--cs-soft);min-height:32px}#deckEditor [data-side][aria-pressed=true]{background:#364457;color:var(--cs-text)}
#deckEditor [data-category]{display:flex;justify-content:space-between;align-items:center;gap:4px;padding:8px 10px;background:var(--cs-panel);color:var(--cs-soft);border-color:var(--cs-line-strong)}
#deckEditor [data-category][aria-pressed=true]{border-color:#dfbc62;color:var(--cs-gold);background:#312d22}
#deckEditor [data-type-count]{font:600 var(--fs-2)/1.1 ui-monospace,monospace;white-space:nowrap;color:inherit}
#deckEditor .de-body{overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;min-height:0}
#deckEditor #de-hand-report small{display:block;margin-top:3px;color:var(--cs-soft)}#deckEditor [data-hand-test]{margin-top:10px}
#deckEditor .de-sub{margin:4px 0 13px;font-size:var(--fs-2);color:var(--cs-soft)}#deckEditor .de-grid,#deckEditor .de-cards,#deckEditor .de-base{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#deckEditor .de-card{border:1px solid var(--cs-line);border-radius:10px;background:var(--cs-raised);padding:12px 14px;display:flex;flex-direction:column;gap:7px;min-width:0}
#deckEditor .de-card[data-selected=true]{border-left:3px solid #80bfae;padding-left:12px}
#deckEditor .de-card-title{display:flex;align-items:baseline;justify-content:space-between;gap:6px}#deckEditor .de-card-title h4{min-width:0;overflow-wrap:anywhere}#deckEditor .de-card small{font-size:var(--fs-1);color:var(--cs-soft)}
#deckEditor [data-copy-count]{font-size:var(--fs-1);font-weight:600;color:var(--cs-good);white-space:nowrap}#deckEditor [data-selected=false] [data-copy-count]{color:var(--cs-soft)}
#deckEditor .de-card .de-text{color:var(--cs-soft);font-size:var(--fs-2);flex:1}
#deckEditor .de-card-actions{display:flex;gap:6px;flex-wrap:wrap}
#deckEditor .de-card-actions button{font-size:var(--fs-2)}#deckEditor [data-move=add]:not(:disabled),#deckEditor [data-sig-equip]:not(:disabled){color:var(--cs-good);border-color:#588e7e;background:#203c35}
#deckEditor .de-card .de-edition{color:var(--cs-gold);font-weight:600}#deckEditor .de-base label{padding:12px;border:1px solid var(--cs-line);border-radius:9px;background:var(--cs-raised)}
#deckEditor label{display:grid;gap:5px;color:var(--cs-soft);font:600 var(--fs-2)/1.3 var(--font-body);text-transform:none;letter-spacing:normal}#deckEditor select,#deckEditor input{width:100%}
#deckEditor .de-banner{padding:8px 10px;margin:0 0 11px;border-left:3px solid #e1bd63;background:var(--cs-raised);color:var(--cs-gold);font-size:var(--fs-2)}
#deckEditor details{margin:12px 0;background:transparent}#deckEditor summary{cursor:pointer;color:var(--cs-gold);font-weight:600}
#deckEditor [data-swap-coach]{margin:0 0 12px;border-block:1px solid var(--cs-line)}
#deckEditor [data-swap-coach] summary{padding:8px 0;font-size:var(--fs-2);color:var(--cs-gold)}
#deckEditor .de-swap{background:var(--cs-panel);padding:12px;overflow-wrap:anywhere;font-size:var(--fs-2);color:var(--cs-text)}
#deckEditor .de-swap p{margin:8px 0;color:var(--cs-soft)}#deckEditor .de-swap small{color:var(--cs-soft);font-size:var(--fs-1)}
#deckEditor .de-swap-row{display:grid;grid-template-columns:70px 1fr auto;align-items:center;gap:9px;padding:8px 0;border-top:1px solid var(--cs-line)}
#deckEditor .de-swap-row small{display:block}#deckEditor .de-swap-row b{white-space:nowrap;font-variant-numeric:tabular-nums}
#deckEditor .de-swap-row svg{width:100%;height:auto;margin:0}#deckEditor .de-swap-row:first-of-type b{color:var(--cs-gold)}
#deckEditor .de-swap button{background:#ffda83;color:var(--cs-dark);border-color:#ffda83}
@media(max-width:460px){#deckEditor .de-swap-row{grid-template-columns:1fr auto;gap:5px}#deckEditor .de-swap-row svg{display:none}#deckEditor .de-swap button{width:100%}}
#deckEditor [data-more-options]{padding:12px 0 0;border-top:1px solid var(--cs-line);margin-top:20px}
#deckEditor [data-more-options] section,#deckEditor [data-more-options] details{margin:15px 0}#deckEditor [data-more-options] p{margin:7px 0;color:var(--cs-soft);font-size:var(--fs-2)}#deckEditor [data-more-options] button{margin:5px 0}
#deckEditor .de-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid var(--cs-line);background:var(--cs-panel)}
#deckEditor [data-deck-status]{font-size:var(--fs-2);color:var(--cs-good)}#deckEditor [data-deck-status][data-error=true]{color:var(--cs-gold)}
#deckEditor .de-suggest{margin:8px 0 0;padding:8px 11px;border:1px solid #ffdb7299;border-radius:9px;background:#2a2410;color:var(--cs-text);font-size:var(--fs-2);line-height:1.4}#deckEditor .de-save-actions{display:flex;gap:7px;flex-shrink:0}#deckEditor [data-save]{background:#ffdb72;color:var(--cs-dark);border-color:#ffdb72}
@media(max-width:650px){#deckEditor{width:calc(100vw - 12px);height:94vh;height:94dvh;border-radius:12px}#deckEditor .de-head,#deckEditor .de-body,#deckEditor .de-foot{padding:12px}
#deckEditor .de-side-nav button{font-size:var(--fs-2);padding:6px 8px}#deckEditor .de-type-nav{gap:4px}
#deckEditor [data-category]{display:grid;justify-content:center;justify-items:center;gap:4px;font-size:var(--fs-1);padding:6px 2px;min-height:44px}
#deckEditor .de-grid,#deckEditor .de-cards,#deckEditor .de-base{grid-template-columns:minmax(0,1fr)}
#deckEditor .de-card-actions button,#deckEditor .de-save-actions button,#deckEditor select,#deckEditor [data-side]{min-height:44px}
#deckEditor .de-foot{flex-wrap:wrap;gap:6px}#deckEditor .de-save-actions{margin-left:auto}#deckEditor .de-foot [data-deck-status]{flex:1 1 110px;font-size:var(--fs-1)}}
@media(max-width:720px){#deckEditor button,#deckEditor input,#deckEditor select,#deckEditor [data-side],#deckEditor [data-category]{min-height:44px}#deckEditor summary{display:list-item;min-height:44px;align-content:center}}
@media(max-width:360px){#deckEditor h2{font-size:20px}#deckEditor .de-top{gap:5px}#deckEditor .de-side-nav{padding:1px}#deckEditor .de-side-nav button{padding:5px}#deckEditor .de-body{scrollbar-gutter:auto}}
`;
function open(pb,{onSave=()=>{},onClose=()=>{},team=null,lineup=team?.lineup||null,maxStored=Infinity,maxUnusedSignatures=Infinity,suggest=null,practiceFilm=null,focusId=null}={}){
  injectFaceCSS();finishes=pb?.finishes||null;
  const {packs:P,data:D,signatures:S}=root.CallSheet,draft=copyDeck(pb),esc=escF;
  P.ensureCollection(draft);S.registerAll(draft);draft.signatures??=[];draft.reserveSignatures??=[];draft.deckPresets=presetList(draft);
  let side='off',category='wrinkles',planKey='',presetChanges=[],repairingPreset=null,showHands=false,useFilm=true;
  // A suggested swap is staged in the draft only; Save keeps it, Cancel discards it with everything else.
  let staged=null;
  if(suggest?.remove&&suggest?.add){const deck=draft.off.wrinkles,res=draft.reserve.off.wrinkles,i=deck.indexOf(suggest.remove),j=res.indexOf(suggest.add);
    if(i>=0&&j>=0){deck.splice(i,1);res.splice(j,1);deck.push(suggest.add);res.push(suggest.remove);staged=suggest}}
  let focusBase=-1;
  const target=focusId&&P.cardDef(focusId);
  if(target?.side==='off'||target?.side==='def'){
    side=target.side;
    category=target.signature?'signatures':Object.hasOwn(D.TACTICS,focusId)?'tactics':'wrinkles';
    const deck=draft[side];
    if(category==='wrinkles'&&!deck.wrinkles.includes(focusId)&&!draft.reserve[side].wrinkles.includes(focusId)){
      focusBase=deck.base.indexOf(focusId);
      if(focusBase>=0)category='base';
    }
  }
  const dialog=document.createElement('dialog');dialog.id='deckEditor';dialog.setAttribute('aria-labelledby','de-title');
  dialog.innerHTML=`<style>${EDITOR_CSS}</style><div class="de-head"><div class="de-top"><h2 id="de-title">Choose your cards</h2>
    <div class="de-side-nav" role="group" aria-label="Choose a side"><button type="button" data-side="off">Offense</button><button type="button" data-side="def">Defense</button></div></div>
    <p class="de-total" data-deck-total></p>
    <div class="de-type-nav" role="group" aria-label="Card types. Counts show copies in deck and their limit."></div>${staged?`<p class="de-suggest" data-suggested-swap><b>Staged from last game:</b> −1 ${esc(staged.removeName||staged.remove)}, +1 ${esc(staged.addName||staged.add)}. ${esc(staged.why||'')} Save deck to keep it, or Cancel to change nothing.</p>`:''}</div>
    <div class="de-body"></div><div class="de-foot"><div data-deck-status role="status" aria-live="polite"></div>
    <div class="de-save-actions"><button type="button" data-cancel>Cancel</button><button type="button" data-save>Save deck</button></div></div>`;
  document.body.appendChild(dialog);
  const $=s=>dialog.querySelector(s),body=$('.de-body'),close=()=>{dialog.close();dialog.remove();onClose()};
  const snapKey=d=>JSON.stringify({off:d.off,def:d.def,reserve:d.reserve,signatures:d.signatures,reserveSignatures:d.reserveSignatures,deckPresets:d.deckPresets});
  const initialSnap=snapKey(draft),isDirty=()=>snapKey(draft)!==initialSnap;
  let swaps=[],swapPick='',undoSwap=null;
  let handCacheKey='',handCache=[];
  const status=(msg,error=false)=>{const el=$('[data-deck-status]');el.textContent=msg;el.dataset.error=String(error)};
  const cardName=(id)=>P.cardDef(id)?.name||id;
  const titleOf={wrinkles:'Plays',tactics:'Tactics',base:'Base calls',signatures:'Signatures'};
  const categories=Object.keys(titleOf),nounOf={wrinkles:'play',tactics:'tactic',signatures:'signature'};
  const cardNames=ids=>{const groups=new Map();ids.forEach(id=>groups.set(id,(groups.get(id)||0)+1));return [...groups].map(([id,n])=>esc(cardName(id))+(n>1?' ×'+n:'')).join(' · ')||'None'};
  const info=id=>{const c=P.cardDef(id);return `<b>${esc(c.name)}</b><small>${c.cost} Command · ${cardType(c)}</small><p>${esc(cleanText(c.text))}</p>`};
  const tooManyUnusedSignatures=()=>draft.reserveSignatures.length>maxUnusedSignatures;
  function invalidDraft(){
    const over=P.overCapacity(draft);if(over){
      const n=draft[over.side][over.pile].length-draft.capacity[over.pile];
      return{side:over.side,category:over.pile,msg:`Remove ${n} ${nounOf[over.pile]}${n===1?'':'s'} before saving. This type is over its deck limit.`};
    }
    const under=P.underMinimum?.(draft);if(under){
      const n=under.min-draft[under.side][under.pile].length;
      return{side:under.side,category:under.pile,msg:`Add ${n} ${under.side==='off'?'offensive':'defensive'} ${nounOf[under.pile]}${n===1?'':'s'} before saving. Minimum ${under.min} ${nounOf[under.pile]}s per side.`};
    }
    for(const s of ['off','def']){
      const pile=storageBlock(draft.reserve[s],maxStored);if(pile){const n=draft.reserve[s][pile].length-maxStored;
        return{side:s,category:pile,msg:`Add ${n} ${s==='off'?'offensive':'defensive'} ${nounOf[pile]}${n===1?'':'s'} to the deck before saving. Only ${maxStored} copies of this type can stay outside it.`};}
    }
    const excessSignatures=draft.signatures.length-S.slotsFor(draft);
    if(excessSignatures>0)return{side,category:'signatures',msg:`Remove ${excessSignatures} ${excessSignatures===1?'signature':'signatures'} before saving. The team shares ${S.slotsFor(draft)} slots.`};
    if(tooManyUnusedSignatures())return{side,category:'signatures',msg:`Too many signatures outside the deck (maximum ${maxUnusedSignatures}). Add one back before saving.`};
    return null;
  }
  function render({reset=false,focus=null}={}){
    const prevScroll=reset?0:body.scrollTop;
    const swapOpen=!!$('[data-swap-coach]')?.open;
    if(undoSwap&&undoSwap.snapshot!==snapKey(draft))undoSwap=null;
    const moreOpen=!!$('[data-more-options]')?.open,advancedOpen=!!$('[data-deck-advice]')?.open,plansOpen=!!$('[data-plans]')?.open,presetName=$('#deckPresetName')?.value||'';
    P.repairComboPlans(draft);
    const deck=draft[side],reserve=draft.reserve[side],sideName=side==='off'?'Offense':'Defense',adjective=side==='off'?'offensive':'defensive';
    const c=deckCounts(draft,side),group={wrinkles:c.plays,tactics:c.tactics,base:{active:deck.base.length,limit:4},signatures:c.signatures},g=group[category];
    $('[data-deck-total]').textContent=`${c.teamActive} / ${c.teamLimit} cards in deck across both sides`;
    dialog.querySelectorAll('[data-side]').forEach(b=>b.setAttribute('aria-pressed',String(side===b.dataset.side)));
    $('.de-type-nav').innerHTML=categories.map(k=>`<button type="button" data-category="${k}" aria-pressed="${category===k}" aria-label="${k==='signatures'?'Team signatures':sideName+' '+titleOf[k]}: ${group[k].active} of ${group[k].limit}${k==='base'?' required':' maximum'}"><span>${titleOf[k]}</span><span data-type-count="${k}">${group[k].active} / ${group[k].limit}</span></button>`).join('');
    const shared=category==='signatures',heading=shared?'Team signatures':category==='base'?sideName+' base calls':'Owned '+adjective+' '+titleOf[category].toLowerCase();
    const full=g.active>=g.limit,noun=nounOf[category],unused=group[category].stored||0;
    const note=category==='base'?'Exactly 4 different calls, always available. Swap a call below; its old card takes the new card’s place. Keep one free call with no special requirements.':
      shared?`Pick up to ${g.limit} across the whole team. These use no regular slots. You can only play a signature when its player is on the field.`:
      `Keep ${P.MIN_CAPACITY[category]}–${g.limit} copies in the deck. Removed copies stay in your collection.`;
    const wrong=invalidDraft();
    const warning=wrong&&wrong.category===category&&(shared||side===wrong.side)?wrong.msg:full&&unused>0&&noun?`All ${g.limit} slots are in use. Remove one ${noun} from the deck before adding another.`:'';
    const undo=undoSwap?.side===side?undoSwap:null;
    swaps=category==='wrinkles'&&!undo?playSwaps(draft,side,lineup,practiceFilm):[];
    const coach=category==='wrinkles'?swapPreviewHTML(draft,side,lineup,swaps,swapPick,undo,swapOpen):'';
    const help=`<h3 id="de-list-title" tabindex="-1">${heading}</h3><p class="de-sub">${note}</p>${warning?`<p class="de-banner" id="de-limit-note">${esc(warning)}</p>`:''}${coach}`;
    function tile(id,inDeck,owned,sg=null){
      const def=P.cardDef(id),baseAlso=category==='wrinkles'&&deck.base.includes(id);
      const unavailable=sg&&lineup&&root.CallSheet.resolver.signatureBlocked(def,lineup[sg.side]||{});
      const probability=book=>Math.round(100*firstHandChance(book,sg?.side||side,id,lineup));
      const access=unavailable?esc(unavailable):def.special?'Special teams · available in its game situation':`First ${(sg?.side||side)==='off'?'offensive':'defensive'} series · saved ${probability(pb)}% → draft ${probability(draft)}%`;
      const edition=[originOf(id,def),D.rarityOf(id)!=='common'&&D.rarityOf(id),draft.finishes?.[id]].filter(Boolean).join(' · ');
      const control=(add,disabled)=>`<button type="button" ${sg?(add?'data-sig-equip':'data-sig-store')+'="'+esc(id)+'"':'data-move="'+(add?'add':'remove')+'"'} aria-label="${add?'Add one':'Remove one'} ${esc(def.name)} ${add?'to':'from'} deck"${disabled?' disabled':''}${add&&full&&warning?' aria-describedby="de-limit-note"':''}>${add?'Add to deck':'Remove from deck'}</button>`;
      return `<article class="de-card" data-fam="${esc(def.family||(def.pressure?'pressure':def.coverage||'tactic'))}" data-owned-card="${esc(id)}" data-selected="${inDeck>0}" tabindex="-1"><div class="de-card-title"><h4>${esc(def.name)}</h4><span data-copy-count title="${owned} owned in this type">${inDeck} of ${owned} in deck</span></div>${signatureIllustrationHTML(sg,team?.colors)||callArtHTML(def,diagramSVG(id,def))}
        <small>${sg?esc(sg.name)+' · '+esc(sg.role)+' · ':''}${def.cost} Command · ${cardType(def)}${baseAlso?' · Also in base':''}${edition?' · <span class="de-edition">'+esc(edition)+'</span>':''}</small>
        <p class="de-text">${esc(cleanText(def.text))}</p><small data-draw-chance>${access}</small><div class="de-card-actions">${inDeck<owned?control(true,full):''}${inDeck?control(false,false):''}</div></article>`;
    }
    let list='';
    if(category==='base'){
      const table=side==='off'?D.PLAYS:D.CALLS,owned=ownedRows([...deck.base,...deck.wrinkles],reserve.wrinkles).map(r=>r.id);
      list=`<div class="de-base">${deck.base.map((id,i)=>`<label>Base call ${i+1}<select data-base="${i}" aria-label="Base call ${i+1}">${owned.filter(x=>!table[x]?.trick&&!table[x]?.signature).map(x=>{const dup=x!==id&&deck.base.includes(x),wouldLoseFree=!deck.base.map((old,j)=>j===i?x:old).some(P.freeBaseCall);return `<option value="${esc(x)}"${x===id?' selected':''}${dup||wouldLoseFree?' disabled':''}>${esc(cardName(x))} · ${table[x].cost} Command${dup?' (already a base call)':wouldLoseFree?' (keep a free call)':''}</option>`}).join('')}</select></label>`).join('')}</div>`;
    }else if(shared){
      const all=[...draft.signatures,...draft.reserveSignatures],rows=ownedRows(draft.signatures.map(s=>s.id),draft.reserveSignatures.map(s=>s.id));
      list=rows.length?`<div class="de-grid">${rows.map(r=>tile(r.id,r.inDeck,r.owned,all.find(s=>s.id===r.id))).join('')}</div>`:'<p class="de-banner">No signatures yet. Player breakouts can earn them; you don’t need one to play.</p>';
    }else{
      const rows=ownedRows(deck[category],reserve[category]);
      list=rows.length?`<div class="de-grid">${rows.map(r=>tile(r.id,r.inDeck,r.owned)).join('')}</div>`:`<p class="de-banner">You don’t own any ${adjective} ${titleOf[category].toLowerCase()} yet.</p>`;
    }
    const plan=previewPlan(draft,side,planKey,maxStored),spec=GAME_PLANS[side][planKey],advice=deckAdvice(draft,lineup,side);
    const ready=root.CallSheet.evolution?.ready(draft,{lineup})||[];
    if(showHands){
      const hk=JSON.stringify([draft.off,draft.def,draft.signatures,side,useFilm]);
      if(hk!==handCacheKey){handCache=thirdDownHands(pb,draft,lineup,team,side,practiceFilm,useFilm);handCacheKey=hk}
    }
    body.innerHTML=help+(presetChanges.length?`<aside class="de-banner" data-preset-repair><b>Preset repairs</b><ul>${presetChanges.map(note=>`<li>${esc(note)}</li>`).join('')}</ul>Save deck to keep these selections and update the repaired preset.</aside>`:'')+list+(lineup?.off&&lineup?.def?`<section><button type="button" data-hand-test aria-expanded="${showHands}" aria-controls="de-hand-report">Test ten third-and-seven ${side==='def'?'defensive ':''}hands</button><div id="de-hand-report" ${showHands?'':'hidden'}>${showHands?thirdDownHTML(handCache,side):''}</div></section>`:'')+`<details data-more-options ${moreOpen?'open':''}><summary>More deck options${ready.length?' · '+ready.length+' ready to evolve':''}</summary>
    <p>Each series, draw up to ${D.RULES.wrinkleRow} extra plays and ${D.RULES.tacticHand} tactics. Base calls are always available. Special-teams tactics trigger in their own situations instead of being drawn.</p>
    ${side==='off'?openingScriptHTML(deck,lineup):''}
    ${comboPlanHTML(deck,side)}
<details data-plans ${plansOpen?'open':''}><summary>Try a different ${adjective} build</summary>
<p class="de-muted">Preview a tighter draw pile using cards you already own. Only ${sideName.toLowerCase()} changes.</p>
<label>Game plan<select data-plan><option value="">Choose a build to preview</option>${Object.entries(GAME_PLANS[side]).map(([key,p])=>`<option value="${key}" ${key===planKey?'selected':''}>${p.name}</option>`).join('')}</select></label>
${spec?(plan?`<div data-plan-preview><p><b>${spec.name}</b> · ${spec.edge}</p><p><b>Tradeoff:</b> ${spec.cost}</p><p><b>Base:</b> ${cardNames(plan.deck.base)}<br><b>Play draws:</b> ${cardNames(plan.deck.wrinkles)}<br><b>Tactic draws:</b> ${cardNames(plan.deck.tactics)}${side==='off'?`<br><b>Opener:</b> ${plan.deck.openingScript?cardNames([plan.deck.openingScript]):'Normal draw'}`:''}</p>
<p class="de-muted">${plan.reserve.wrinkles.length} play copies and ${plan.reserve.tactics.length} tactic copies will stay out of the deck. All signatures stay as they are.</p>
${plan.storageBlock?`<small>This build would leave out more than ${maxStored} ${plan.storageBlock==='wrinkles'?'plays':'tactics'}. Keep more copies in the deck by choosing cards yourself.</small>`:'<button type="button" data-plan-apply>Use this build</button><small>You can adjust it before you save.</small>'}</div>`:'<p>This build needs cards that are missing from your collection or do not fit the current limits. Your deck is unchanged.</p>'):''}</details>
<details data-deck-advice ${advancedOpen?'open':''}><summary>Deck advice &amp; presets</summary><h3>${esc(advice.identity)} · your ${adjective} identity</h3><p class="de-muted">${lineup?'Advice uses your current lineup.':'Personnel advice appears when a lineup is available.'} These are suggestions, not automatic changes.</p>${advice.warnings.map(x=>`<p>${esc(x)}</p>`).join('')}${advice.suggestions.map(x=>`<p class="de-muted">${esc(x)}</p>`).join('')}
<label>Preset name<input id="deckPresetName" maxlength="40" placeholder="Power run, Balanced, Two-minute…"></label><button type="button" data-preset-save>Save current selections as preset</button>
<p class="de-muted">Presets include offense and defense. Changes are kept only when you choose Save deck. Reusing a name replaces that preset.</p>
${(draft.deckPresets||[]).map((p,i)=>`<div><b>${esc(p.name)}</b> <button type="button" data-preset-load="${i}">Load ${esc(p.name)}</button> <button type="button" data-preset-delete="${i}" aria-label="Delete preset ${esc(p.name)}">Delete</button></div>`).join('')}</details>
${ready.map(r=>`<section><h3>Ready to evolve · ${esc(P.cardDef(r.rootId).name)}</h3><p class="de-muted">Your practice and game reps earned a playbook branch. It takes effect when you save this deck.</p><div class="de-cards">${r.options.map(id=>`<article class="${faceClass(id)}">${originHTML(id)}${info(id)}${r.locks?.[id]?`<small class="de-lock">🔒 ${esc(r.locks[id])}</small><button type="button" disabled>Locked</button>`:`<button type="button" data-evolve="${r.rootId}:${id}">Choose ${esc(P.cardDef(id).name)}</button>`}</article>`).join('')}</div></section>`).join('')}

<details><summary>Achievements · ${draft.achievements.length}/${P.ACHIEVEMENTS.length}</summary>${P.ACHIEVEMENTS.map(a=>`<p><b>${draft.achievements.includes(a.id)?'✓ ':''}${esc(a.name)}</b> — ${esc(a.how)}<small>Reward: ${esc(P.cardDef(a.reward).name)} · added to your collection once</small></p>`).join('')}</details>
<details><summary>More cards to discover</summary><p class="de-muted">Win or lose, every completed game awards a choice pack. Achievements unlock specific cards. Repeated use evolves plays; player breakouts create signatures.</p><div class="de-cards">${P.POOL.filter(c=>c.side===side&&![...deck.base,...deck.wrinkles,...deck.tactics,...reserve.wrinkles,...reserve.tactics].includes(c.id)).map(c=>`<article class="${faceClass(c.id)}">${originHTML(c.id)}${info(c.id)}<small>${esc(c.rarity)} · Pack reward</small></article>`).join('')}</div></details>

    </details>`;
    $('#deckPresetName').value=presetName;body.scrollTop=prevScroll;
    $('[data-save]').textContent=isDirty()?'Save changes':'Save deck';
    if(focus){const el=$(focus);el?.focus({preventScroll:true});if(el?.closest('[data-swap-coach]'))el.scrollIntoView({block:'nearest'})}
  }
  const at=(sel,id)=>sel+'="'+String(id).replace(/["\\]/g,'\\$&')+'"]';
  const focusCard=(id,action,isSig)=>{
    const row=$(at('[data-owned-card',id));
    const same=row?.querySelector(isSig?(action==='add'?'[data-sig-equip]':'[data-sig-store]'):'[data-move="'+action+'"]');
    (same&&!same.disabled?same:row?.querySelector('button:not(:disabled)')||row)?.focus({preventScroll:true});
  };
  const act=(fn,ok,focus)=>{try{fn();render();const wrong=invalidDraft();status(wrong?.msg||ok,!!wrong)}catch(e){render();status(e.message,true)}if(focus)focus()};
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.hasAttribute('data-side')){side=b.dataset.side;if(category==='signatures')category='wrinkles';planKey='';render({reset:true,focus:at('[data-side',side)});status(invalidDraft()?.msg||'Ready to play.',!!invalidDraft());return}
    if(b.hasAttribute('data-category')){category=b.dataset.category;render({reset:true,focus:at('[data-category',category)});status(invalidDraft()?.msg||'Ready to play.',!!invalidDraft());return}
    if(b.hasAttribute('data-hand-test')){showHands=!showHands;render({focus:'[data-hand-test]'});return}
    if(b.hasAttribute('data-swap-try')){
      const choice=swaps.find(o=>o.add===$('[data-swap-pick]').value);if(!choice)return;
      const {add,remove}=choice,deck=draft[side],reserve=draft.reserve[side].wrinkles;
      draft[side]=choice.deck;draft.reserve[side].wrinkles=choice.reserve;
      undoSwap={side,deck,reserve,add,remove,snapshot:snapKey(draft)};
      render({focus:'[data-swap-undo]'});status(invalidDraft()?.msg||'Swap in draft.',!!invalidDraft());return;
    }
    if(b.hasAttribute('data-swap-undo')&&undoSwap?.side===side&&undoSwap.snapshot===snapKey(draft)){
      draft[side]=undoSwap.deck;draft.reserve[side].wrinkles=undoSwap.reserve;undoSwap=null;
      render({focus:'[data-swap-try]'});status(invalidDraft()?.msg||'Swap undone.',!!invalidDraft());return;
    }
    if(b.hasAttribute('data-cancel')){close();return}
    if(b.hasAttribute('data-save')){const wrong=invalidDraft();if(wrong){side=wrong.side;category=wrong.category;render({reset:true,focus:'#de-list-title'});status(wrong.msg,true);return}if(repairingPreset&&draft.deckPresets.includes(repairingPreset))savePreset(draft,repairingPreset.name);onSave(draft);close();return}
    const sig=b.hasAttribute('data-sig-store')||b.hasAttribute('data-sig-equip');
    if(b.dataset.move||sig){
      const add=sig?b.hasAttribute('data-sig-equip'):b.dataset.move==='add',id=b.closest('[data-owned-card]').dataset.ownedCard;
      act(()=>{if(sig){const from=add?draft.reserveSignatures:draft.signatures,to=add?draft.signatures:draft.reserveSignatures,i=from.findIndex(s=>s.id===id);if(i<0||add&&to.length>=S.slotsFor(draft))throw Error('No signature slot available.');to.push(from.splice(i,1)[0])}
        else{const list=add?draft.reserve[side][category]:draft[side][category];P.moveCard(draft,side,category,list.indexOf(id),add)}},
        `${cardName(id)} ${add?'added to':'removed from'} deck.`,()=>focusCard(id,add?'add':'remove',sig));return;
    }
    if(b.hasAttribute('data-plan-apply')){const plan=previewPlan(draft,side,planKey,maxStored);if(!plan||plan.storageBlock)return;const name=GAME_PLANS[side][planKey].name;draft[side]=plan.deck;draft.reserve[side]=plan.reserve;planKey='';category='wrinkles';presetChanges=[];repairingPreset=null;render({reset:true,focus:'#de-list-title'});status(name+' selected. Save deck to keep it.');return}
    if(b.hasAttribute('data-preset-save')){act(()=>savePreset(draft,$('#deckPresetName').value),'Preset saved in this draft.',()=>$('[data-preset-save]')?.focus({preventScroll:true}));return}
    if(b.hasAttribute('data-preset-load')){const i=Number(b.dataset.presetLoad);act(()=>{presetChanges=loadPreset(draft,i);repairingPreset=presetChanges.length?draft.deckPresets[i]:null},'Preset selected.',()=>$(at('[data-preset-load',String(i)))?.focus({preventScroll:true}));return}
    if(b.hasAttribute('data-preset-delete')){act(()=>{const [removed]=draft.deckPresets.splice(Number(b.dataset.presetDelete),1);if(removed===repairingPreset){repairingPreset=null;presetChanges=[]}},'Preset removed from this draft.',()=>$('[data-preset-save]')?.focus({preventScroll:true}));return}
    if(b.dataset.evolve){const [from,to]=b.dataset.evolve.split(':');act(()=>root.CallSheet.evolution.evolve(draft,from,to,{lineup}),cardName(to)+' selected. Save deck to keep it.',()=>$('[data-more-options] summary')?.focus({preventScroll:true}));return}
  });
  dialog.addEventListener('change',e=>{
    const el=e.target;
    if(el.hasAttribute('data-swap-pick')){swapPick=el.value;render({focus:'[data-swap-pick]'});return}
    if(el.hasAttribute('data-practice-source')){useFilm=el.value==='film';render({focus:'[data-practice-source]'});return}
    if(el.hasAttribute('data-plan')){planKey=el.value;render({focus:'[data-plan]'});status(invalidDraft()?.msg||'Ready to play.',!!invalidDraft());return}
    if(el.hasAttribute('data-base')){const i=Number(el.dataset.base),id=el.value;act(()=>P.setBase(draft,side,i,id),`Base call ${i+1}: ${cardName(id)}.`,()=>$(at('[data-base',String(i)))?.focus({preventScroll:true}));return}
    if(el.id==='openingScript'){act(()=>P.setOpeningScript(draft,el.value),'Opening script updated.',()=>$('#openingScript')?.focus({preventScroll:true}));return}
    if(el.id==='installedCombo'){
      const [id,play]=el.value.split(':');
      act(()=>P.setComboPlan(draft,side,id?{id,play}:null),'Installed combo updated.',()=>$('#installedCombo')?.focus({preventScroll:true}));
    }
  });
  render();wireCardTilt(dialog);const initialIssue=invalidDraft();status(initialIssue?.msg||'Ready to play.',!!initialIssue);dialog.showModal();
  if(target)$(focusBase>=0?at('[data-base',focusBase):at('[data-owned-card',focusId))?.focus();
  return dialog;
}
root.CallSheet.playbookUI={thirdDownHands,firstHandChance,openingScriptHTML,presetList,savePreset,loadPreset,deckAdvice,deckCounts,ownedRows,previewPlan,playSwaps,open,faceHTML,faceClass,diagramSVG,masteryBarHTML,wireCardTilt,injectFaceCSS,injectPackCSS,packWrapperHTML,peelPack,bindPackReveal,photograph,callArtHTML,signatureIllustrationHTML};
})(typeof window==='object'?window:globalThis);
