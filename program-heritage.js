// A uniform belongs to its school. No new economy, unlock currency or weekly task.
function makeProgramHeritage(env){
 'use strict';
 const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
 const safeName=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=40&&!/[<>"\u0000-\u001f]/.test(v);
 const helmets=['school','white','trim'],stripes=['classic','double','clean'],crowds=['school','whiteout','sections'];
 const codeOK=v=>typeof v==='string'&&/^[A-Z0-9]{2,4}$/.test(v);
 function read(t){
  const d=t?.identity||{},name=(t?.name||'Home').trim();
  const letters=name.replace(/[^a-z0-9]/gi,'').toUpperCase().slice(0,3);
  return {primary:hex(t?.primary)?t.primary:'#12355B',secondary:hex(t?.secondary)?t.secondary:'#6CB4EE',
   code:codeOK(d.code)?d.code:letters.length>=2?letters:'FC',
   stadium:safeName(d.stadium)?d.stadium:(name.split(' ')[0].slice(0,30)+' Field'),
   helmet:helmets.includes(d.helmet)?d.helmet:'school',stripe:stripes.includes(d.stripe)?d.stripe:'classic',
   crowd:crowds.includes(d.crowd)?d.crowd:'school'};
 }
 function design(t,input){
  if(!t||!input)return{ok:false,reason:'Choose a school first.'};
  const d={...read(t),...input};
  if(!hex(d.primary)||!hex(d.secondary))return{ok:false,reason:'Choose two valid uniform colors.'};
  if(!safeName(d.stadium))return{ok:false,reason:'Give your stadium a name up to 40 characters without markup.'};
  const code=String(d.code||'').trim().toUpperCase();
  if(!codeOK(code))return{ok:false,reason:'Use two to four letters or digits for the scoreboard.'};
  if(!helmets.includes(d.helmet)||!stripes.includes(d.stripe)||!crowds.includes(d.crowd))return{ok:false,reason:'Choose a listed uniform and crowd pattern.'};
  const value={...d,code,stadium:d.stadium.trim()};
  return{ok:true,value};
 }
 function apply(t,input){
  const result=design(t,input);
  if(!result.ok)return result;
  const {primary,secondary,code,stadium,helmet,stripe,crowd}=result.value;
  t.primary=primary;t.secondary=secondary;
  t.identity={version:1,code,stadium,helmet,stripe,crowd};
  return result;
 }
 function colorsFor(id){
  const u=env.getUniverse(),t=u?.teams?.find(x=>String(x.id)===String(id));
  if(!t||(!t.identity&&!u.leagueTemplate))return null;
  const d=read(t);
  return [d.primary,d.secondary,hex(t.accent)?t.accent:null];
 }
 function honors(t){
  const u=env.getUniverse(),won=new Set();
  for(const h of u?.history||[]){
   if(h.type!=='season')continue;
   const record=(h.records||[]).find(r=>r.schoolId!=null&&String(r.schoolId)===String(t.id));
   const matches=h.championId!=null?String(h.championId)===String(t.id):record?record.name===h.champion:
    h.champion===t.name&&!(h.records||[]).some(r=>r.name===h.champion&&r.schoolId!=null);
   if(matches)won.add(h.year);
  }
  const traditions=u?.teams?.includes(t)?env.traditions?.(t)||[]:[];
  return{titles:[...won].sort((a,b)=>b-a),traditions:traditions.map(x=>({name:x.name,detail:x.detail,since:t.traditions?.since?.[x.key]??null}))};
 }
 function venue(t){
  if(!t||!env.getUniverse()?.teams?.includes(t))return{};
  const d=read(t),h=honors(t);
  return {crowd:d.crowd,code:t.identity?d.code:'',pennants:h.titles.length,traditions:h.traditions.length};
 }
 return{read,design,apply,colorsFor,honors,venue};
}
if(typeof module==='object'&&module.exports)module.exports={makeProgramHeritage};
else{
 const heritage=makeProgramHeritage({getUniverse:()=>universe,traditions:t=>globalThis.DynastyTraditions?.active(t)||[]});
 globalThis.DynastyHeritage=heritage;
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const jersey=(d,number)=>{
  const shell=d.helmet==='white'?'#ecefe9':d.helmet==='trim'?d.secondary:d.primary;
  const stripe=d.stripe==='clean'?'':`<path d="M12 65L42 77M135 77L166 65" stroke="${d.secondary}" stroke-width="8"/>${d.stripe==='double'?'<path d="M10 72L39 84M138 84L168 72" stroke="#f6f1df" stroke-width="4"/>':''}`;
  return `<svg viewBox="0 0 230 165" aria-hidden="true" class="ph-kit">
   <defs><linearGradient id="ph-fall" x1=".25" x2=".8" y2="1"><stop offset=".4"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="ph-shade" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#ph-fall)"/></mask><pattern id="ph-dots" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="2.5" cy="2.5" r="1.5" fill="#071220"/></pattern></defs>
   <ellipse cx="117" cy="151" rx="103" ry="10" fill="#09121e" opacity=".48"/>
   <g transform="translate(0 2)">
    <path d="M30 34 67 18Q89 32 110 18L150 33 172 81 138 94 132 80 135 148Q87 157 42 148L45 80 39 94 4 81Z" fill="${d.primary}" stroke="#081624" stroke-width="4"/>
    <path d="M30 34 67 18 89 41 110 18 150 33 172 81 138 94 132 80 135 148Q87 157 42 148L45 80 39 94 4 81Z" fill="url(#ph-dots)" mask="url(#ph-shade)"/>
    <path d="M34 42L62 27" fill="none" stroke="#fff6dc" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    <path d="M66 19Q88 30 112 19L89 45Z" fill="#101824" stroke="${d.secondary}" stroke-width="5"/>
    <path d="M47 53L42 103M128 53L134 103" stroke="#0004" stroke-width="4"/>${stripe}
    <text x="88" y="63" fill="#fff" stroke="#152235" stroke-width="2.5" paint-order="stroke" font-size="14" font-weight="900" text-anchor="middle">${h(d.code)}</text>
    <text x="88" y="125" fill="#fff9e9" stroke="#061829" stroke-width="4" paint-order="stroke" font-family="Barlow Condensed,Impact,sans-serif" font-size="74" font-weight="900" text-anchor="middle">${h(number)}</text>
   </g>
   <g transform="translate(105 76)">
    <path d="M14 53C4 12 35 -3 62 1Q105 5 102 43L89 46 84 67 72 71 57 62 26 64Z" fill="${shell}" stroke="#0a1726" stroke-width="4"/>
    <path d="M15 53C4 12 35 -3 62 1Q105 5 102 43L89 46 84 67 72 71 57 62 26 64Z" fill="url(#ph-dots)" mask="url(#ph-shade)"/>
    <path d="M22 34Q26 13 48 9" fill="none" stroke="#fff6dc" stroke-width="4" stroke-linecap="round" opacity=".7"/>
    ${d.stripe==='clean'?'':`<path d="M54 2Q89 3 94 39" fill="none" stroke="${d.helmet==='trim'?d.primary:d.secondary}" stroke-width="${d.stripe==='double'?9:5}"/>`}
    <path d="M76 39L104 38 90 49 85 63Z" fill="#0c1523"/>
    <path d="M65 47L114 54 116 71Q96 76 81 70L69 55M88 49L98 74M68 52L115 62" fill="none" stroke="#b4c1cc" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="60" cy="52" r="4" fill="#23313b" stroke="#c2cbd4" stroke-width="2"/>
    <text x="43" y="38" font-family="Barlow Condensed,Impact,sans-serif" font-style="italic" font-weight="900" font-size="25" fill="#fff" stroke="#0b182d" stroke-width="3" paint-order="stroke">${h(d.code[0])}</text>
   </g></svg>`;
 };
 function heritageView(t,d){
  const F=globalThis.DynastyFacilities,campus=F?.stadiumGrowth(t),honors=heritage.honors(t);
  const seat=campus?campus.capacity.toLocaleString()+' seats':'Home field';
  const snap=globalThis.DynastyVenue?.snapshot({...t,...d},{...heritage.venue(t),code:d.code,crowd:d.crowd,level:campus?.level,capacity:campus?.capacity,week:1});
  const illustration=snap?globalThis.DynastyVenue.render({...snap,prefix:'heritageVenue'}):'';
  const player=t.roster?.find(p=>p.id===t.roleDepth?.QB1?.[0])||t.roster?.[0];
  const patch=honors.titles.length?`<span class="ph-patch">★ ${h(honors.titles[0])} National champions</span>`:'';
  return `<div class="ph-scene">${illustration}${jersey(d,player?.jerseyNumber??1)}
   <div class="ph-plaque">${patch}<div class="eyebrow">${h(seat)} · ${h(campus?.levelName||'Campus')}</div><h3>${h(d.stadium)}</h3></div></div>
   ${honors.traditions.length?`<div class="ph-traditions">${honors.traditions.map(x=>`<span><b>${h(x.name)}</b> · ${h(x.detail)}${x.since?` · since ${h(x.since)}`:''}</span>`).join('')}</div>`:''}`;
 }
 function renderHeritage(){
  const t=selected(),host=$('#programHeritage');if(!t||!host)return;
  const d=heritage.read(t),wasOpen=!!host.querySelector('details')?.open;
  const select=(label,key,choices)=>`<label>${label}<select name="${key}">${Object.entries(choices).map(([k,text])=>`<option value="${k}" ${d[key]===k?'selected':''}>${text}</option>`).join('')}</select></label>`;
  host.innerHTML=`<div class="ph-preview">${heritageView(t,d)}</div>
   <details ${wasOpen?'open':''}><summary>Design your home field &amp; uniforms</summary>
   <form class="ph-form"><label class="ph-name">Stadium name<input name="stadium" maxlength="40" required value="${h(d.stadium)}"></label>
    <label>Scoreboard<input name="code" minlength="2" maxlength="4" pattern="[A-Za-z0-9]{2,4}" required value="${d.code}"></label>
    <label>Jersey<input type="color" name="primary" value="${d.primary}"></label>
    <label>Trim<input type="color" name="secondary" value="${d.secondary}"></label>
    ${select('Helmet','helmet',{school:'Team color',trim:'Trim color',white:'White'})}
    ${select('Sleeve stripes','stripe',{classic:'Single stripe',double:'Double stripe',clean:'Solid'})}
    ${select('Student section','crowd',{school:'School colors',sections:'Striped stands',whiteout:'Whiteout'})}
    <div class="ph-actions"><button type="submit" class="bi-primary">Save school colors</button><button type="reset">Undo preview</button>
     <span class="small muted" role="status">Your school keeps this uniform if you move.</span></div>
   </form></details>`;
  const form=host.querySelector('.ph-form');if(!form?.elements)return;
  const preview=host.querySelector('.ph-preview'),status=form.querySelector('[role=status]');
  const inputs=()=>Object.fromEntries(new FormData(form));
  form.oninput=()=>{
   const result=heritage.design(t,inputs());status.textContent=result.ok?'Preview only. Save to wear this uniform.':result.reason;
   if(result.ok)preview.innerHTML=heritageView(t,result.value);
  };
  form.onreset=()=>{preview.innerHTML=heritageView(t,heritage.read(t));status.textContent='Preview cleared.'};
  form.onsubmit=e=>{
   e.preventDefault();if(t!==selected())return;
   const result=heritage.apply(t,inputs());if(!result.ok){status.textContent=result.reason;return}
   globalThis.DynastyProgramBranding?.applyRoot(t.id);
   for(const canvas of document.querySelectorAll?.('canvas[data-portrait-painted]')||[])delete canvas.dataset.portraitPainted;
   autosaveAfter('management');render();setStatus(`${t.name} will play at ${result.value.stadium}.`);
   const saved=host.querySelector('[role=status]');if(saved)saved.textContent='Saved for this school.';
   host.querySelector('button[type=submit]')?.focus?.({preventScroll:true});
  };
 }
 const beforeHeritage=TAB_RENDERERS.program;
 TAB_RENDERERS.program=()=>{beforeHeritage();renderHeritage()};
}
