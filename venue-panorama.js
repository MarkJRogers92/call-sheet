// Original vector stadium illustration. The school determines the architecture, the game the light.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.DynastyVenue=factory();
})(typeof window==='object'?window:globalThis,function(){
'use strict';

const repeat=(count,draw)=>Array.from({length:count},(_,index)=>draw(index)).join('');
const bounded=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(n,max)):0;
const color=(value,fallback)=>typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value)?value:fallback;
const round=n=>Math.round(n*10)/10;
const ink='#0b192e',white='#fffbea';
const path=(d,fill,attrs='')=>`<path d="${d}" fill="${fill}" ${attrs}/>`;
const line=(d,stroke,width=1,opacity=1)=>path(d,'none',`stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"`);
const rect=(x,y,w,h,fill,opacity=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" opacity="${opacity}"/>`;

let nextVenue=0;
function render(options={}){
  const {id=0,prefix,colors=[],weather,night,rivalry,postseason}=options;
  const school=Array.from(String(id)).reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,0);
  const name=(typeof prefix==='string'&&/^[a-z][\w-]{0,63}$/i.test(prefix)?prefix:'venue'+school+'-'+(++nextVenue))+'-';
  const url=key=>`url(#${name+key})`;
  const use=(key,transform='')=>`<use href="#${name+key}" transform="${transform}"/>`;
  const pair=key=>use(key)+use(key,'translate(900 0) scale(-1 1)');
  const gradient=(key,stops,radial=false)=>{
    const tag=radial?'radialGradient':'linearGradient';
    return `<${tag} id="${name+key}" ${radial?'':'x2="0" y2="1"'}>`+
      stops.map(([offset,tint,opacity=1])=>`<stop offset="${offset}" stop-color="${tint}" stop-opacity="${opacity}"/>`).join('')+
      `</${tag}>`;
  };
  const pattern=(key,w,h,body)=>`<pattern id="${name+key}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${body}</pattern>`;
  const main=color(colors?.[0],'#164674'),accent=color(colors?.[1],'#fcbc45');
  const level=bounded(options.level,10),capacity=bounded(options.capacity,120000);
  const big=rivalry||postseason,elite=level>=3||capacity>=68000;
  const dome=weather==='dome',snow=weather==='snow',rain=weather==='rain';
  const overcast=rain||snow||weather==='cloudy',dark=night||dome;
  const trim=postseason?'#ffce56':accent;
  const sky=dark?['#040d25','#1d3873','#d57685']:overcast?
    ['#465f7d','#99b4c2','#f8e8d7']:['#1763aa','#62bfd9','#ffdf9b'];
  const roof=school%4;
  const lift=Math.round(Math.min(28,capacity/5500+level*2));
  const top=64-lift,back=116-Math.round(lift/3);
  const lampX=214+school%45,lampY=39+school%13;

  // Offset patches of shirts and highlights keep the seating rows visible at banner size.
  const whiteout=options.crowd==='whiteout',sections=options.crowd==='sections';
  const shirts=whiteout?[white,white,'#c5d3de',white,main,white,white]:[main,white,main,accent,'#bbcdd5',main,ink,main,accent];
  const crowd=pattern('crowd',76,24,rect(0,0,76,24,whiteout?'#bbcdd5':main)+(sections?rect(0,0,38,24,accent):'')+rect(0,0,76,24,ink,whiteout?.19:.47)+
    repeat(6,row=>line(`M0 ${row*4+3.5}h76`,ink,1.2,.6)+
      repeat(19,col=>{
        const i=(row*19+col+school)%113;
        const tint=sections&&i%4?col<10?accent:main:shirts[((i*i+11*i)%113)%shirts.length];
        return rect(col*4+i%2,row*4+i%3*.4,2+i%2,1.4+i%3*.5,tint);
      })));
  const defs=[
    gradient('sky',[[0,sky[0]],[.55,sky[1]],[1,sky[2]]]),
    gradient('glow',[[0,white,1],[.12,'#fffbcd',.86],[.46,'#fff3c1',.3],[1,'#ffdb9d',0]],true),
    gradient('shade',[[0,ink,.72],[.34,ink,.03],[.8,ink,.08],[1,ink,.48]]),
    gradient('beam',[[0,white,.36],[1,white,0]]),
    gradient('grass',[[0,dark?'#82c267':'#b3ce58'],[.35,dark?'#39865a':'#62a746'],[1,dark?'#07413b':'#22603f']]),
    gradient('edge',[[.38,ink,0],[1,ink,.44]],true),
    crowd,
    // The same printed dots as the rest of the artwork, heaviest at the edges of the frame.
    pattern('dots',7,7,`<circle cx="3.5" cy="3.5" r="1.55" fill="${ink}"/>`),
    gradient('fall',[[.3,'#000'],[1,'#fff']],true),
    `<mask id="${name}tone">${rect(0,0,900,260,url('fall'))}</mask>`,
    pattern('glass',12,9,rect(0,0,12,9,ink)+rect(1,1,10,6,dark?'#f8d898':'#70adc4')+path('M1 1h8L2 7H1Z',white,'opacity=".24"')),
    pattern('lamps',6,5,rect(0,0,6,5,'#557189')+rect(.6,.5,4.8,4,dark||big?white:'#e7ecdf')),
    `<g id="${name}flag">`+line('M0 1v-21',ink,1.2)+path('M0-20C7-23 12-15 21-19L18-14 21-10C12-7 8-15 0-11Z',main)+
      path('M0-19C7-22 12-14 20-18L19-16C12-12 6-20 0-17Z',trim)+'</g>',
    `<g id="${name}ball" transform="rotate(-28)">`+
      path('M-21 0Q0-22 21 0Q0 22-21 0Z',main,`stroke="${white}" stroke-width="2"`)+
      line('M-14-6q4 6 0 12M14-6q-4 6 0 12',trim,3)+line('M-8-1H8M-4-4v6M0-4v6M4-4v6',white,1.7)+'</g>'
  ];
  let skyArt=rect(0,145,900,115,'#547565')+rect(0,0,900,145,url('sky'));
  if(dome){
    skyArt+=path('M0 0H900V110Q450-20 0 110Z','#23374e')+
      repeat(17,i=>line(`M${i*78-174} 0L${i*57-6} 126`,'#60768b',5))+
      repeat(4,i=>line(`M0 ${i*26+50}Q450 ${i*26-99} 900 ${i*26+50}`,ink,10));
  }else{
    if(!overcast&&!night){
      const x=school%2?336:564;
      skyArt+=rect(x-112,-47,224,224,url('glow'))+`<circle cx="${x}" cy="65" r="17" fill="${white}"/>`;
    }
    skyArt+=repeat(5,i=>{
      const x=i*205-145+school%41,y=13+(i*23+school)%62;
      return path(`M${x} ${y}l78-4 29-7 47 1 25 5 65 2-35 3-86 1-38 4Z`,overcast?'#263b58':white,`opacity="${night ? .08 : overcast ? .26 : .45}"`);
    });
    // A different distant silhouette is visible through each open end of the bowl.
    skyArt+=school%3===0?
      repeat(24,i=>{
        const h=18+((i*i*3+school*i)%47);
        return rect(170+i*24,135-h,23,h,sky[0],.6)+rect(174+i*24,130-h,10,5,sky[0],.6);
      }):path('M0 124L165 81 213 92 271 66 330 100 376 87 450 116 552 81 582 91 625 59 730 102 827 63 900 93V137H0Z',sky[0],'opacity=".55"');
  }

  // The outer and inner ends of each deck follow the same quadratic curve.
  const band=(left,right,depthLeft,depthRight,tint)=>path(
    `M-3 ${left}Q220 ${right} 451 ${right}v${depthRight}Q220 ${right+depthRight} -3 ${left+depthLeft}Z`,tint);
  let stand=band(top,back,144-top+62,179-back,ink)+
    band(top,back,117-top,143-back,url('crowd'))+
    band(133,149,60,22,url('crowd'));
  for(let i=0;i<7;i++){
    const t=(i+.42)/7,x=round(450*t),a=(1-t)**2;
    const start=round(back+(top-back)*a),foot=round(171+22*a);
    stand+=path(`M${x} ${start}l4 0L${x-23} ${foot}h-9Z`,'#84919a','opacity=".85"')+
      path(`M${x-23} ${foot}v-8h13v8Z`,ink);
  }
  stand+=band(top,back,194-top,172-back,url('shade'))+
    band(top-4,back-3,5,4,ink)+band(top-4,back-3,2,1,trim)+
    band(115,141,19,9,ink)+band(117,142,9,4,main)+
    band(126,146,2,1,trim)+band(191,170,15,9,ink)+band(191,170,3,1,white);
  if(elite)stand+=band(86,125,12,7,ink)+band(88,126,7,4,url('glass'));
  if(!dome)stand+=repeat(5,i=>{
    const x=52+i*69,y=round(back+(top-back)*(1-x/450)**2);
    return use('flag',`translate(${x} ${y}) scale(${i%2 ? .72 : .93})`);
  });
  const span=150+school%59+level*5;
  if(roof===0||dome){
    stand+=path(`M0 0H20L${span} 72 0 ${top+28}Z`,ink)+line(`M0 0L${span} 72 0 ${top+27}`,trim,4)+
      repeat(7,i=>line(`M${i*24} ${i*10}L${i*18} ${top+27-i}`,'#566778',2));
  }else if(roof===1){
    stand+=repeat(4,i=>{
      const x=i*55,y=top+13*i;
      return path(`M${x} ${y}l27-41 33 56Z`,i%2?'#e8dbc0':'#f8f5e4')+
        line(`M${x} ${y}l27-41v-9m0 9l33 56`,ink,2);
    });
  }else if(roof===2){
    stand+=path(`M0 ${top-29}L${span} 75v21L0 ${top+22}Z`,ink)+
      path(`M0 ${top-21}L${span-4} 79v11L0 ${top+10}Z`,url('glass'))+
      line(`M0 ${top-29}L${span} 75`,trim,5);
  }else{
    stand+=line(`M0 ${top+12}Q105 -48 ${span} 92`,ink,7)+
      line(`M0 ${top+12}Q105 -48 ${span} 92`,trim,3)+
      repeat(8,i=>{
        const t=(i+1)/10,u=1-t;
        const x=round(210*u*t+span*t*t),y=round((top+12)*u*u-96*u*t+92*t*t);
        const foot=round(back+(top-back)*(1-x/450)**2);
        return line(`M${x} ${y}V${foot}`,ink,1.7);
      });
  }
  defs.push(`<g id="${name}stand">${stand}</g>`);
  const bankWidth=elite?90:66;
  const lights=line('M-6 80L-3 8H3L6 80M-6 65L5 50 -4 36 4 23 -4 11',ink,3)+
    `<g transform="rotate(9)">`+rect(-bankWidth/2-3,-13,bankWidth+6,26,ink)+
    rect(-bankWidth/2,-10,bankWidth,20,url('lamps'))+'</g>';
  defs.push(`<g id="${name}tower" transform="translate(${lampX} ${lampY})">${lights}</g>`);
  const boardWidth=92+Math.floor(level)*6+(big?21:0)+school%18;
  const boardY=back-27-(elite?6:0);
  const code=/^[A-Z0-9]{2,4}$/.test(options.code||'')?options.code:null;
  const mark=code?`<text y="7" text-anchor="middle" fill="#fff" stroke="#0d172a" stroke-width="3" paint-order="stroke" font-size="19" font-weight="900" font-family="system-ui">${code}</text>`:use('ball','scale(1.13)');
  const banners=(count,direction,tint)=>repeat(Math.floor(bounded(count,6)),i=>
    path(`M${round(direction*(boardWidth/2+17+i*19)-8)} 28h16v29l-8-5-8 5Z`,tint,'stroke="#0b192e" stroke-width="1.3"'));
  const board=`<g transform="translate(450 ${boardY})">`+
    rect(-boardWidth/2+7,-19,boardWidth-14,47,ink)+rect(-boardWidth/2,-23,boardWidth,46,ink)+
    rect(-boardWidth/2+3,-20,boardWidth-6,40,main)+rect(-boardWidth/2+3,-20,boardWidth-6,3,trim)+
    [1,-1].map(sign=>`<g transform="scale(${sign} 1)">`+
      repeat(3,i=>path(`M${boardWidth/2-4-10*i} -14l-11 15 11 15h-7l-11-15 11-15Z`,trim,`opacity="${.95-i*.22}"`))+
      (dome?'':use('flag',`translate(${boardWidth/2-9} -23) scale(${sign} 1)`))+'</g>').join('')+
    mark+banners(options.pennants,-1,'#ffcf62')+banners(options.traditions,1,accent)+'</g>';

  // Project the field markings onto the ground plane. Equally spaced yards contract toward the posts.
  const project=(yard,across=0)=>{
    const scale=1/(1-yard*.014);
    return `${round(450+across*154*scale)} ${round(156+24*scale)}`;
  };
  const strip=(a,b,w=1)=>`M${project(a,-w)}L${project(a,w)} ${project(b,w)} ${project(b,-w)}Z`;
  let field=path('M-120 226L296 180H604L1020 226V264H-120Z',url('grass'))+
    path(strip(0,10),main)+path(strip(0,10),ink,'opacity=".3"');
  for(let yard=10;yard<60;yard+=5){
    if(yard%10===0)field+=path(strip(yard,yard+5),ink,'opacity=".105"');
    field+=path(strip(yard,yard+.23),white,'opacity=".87"');
  }
  for(const sign of [-1,1]){
    field+=path(`M${project(0,sign)}L${project(57,sign)} ${project(57,sign*1.04)} ${project(0,sign*1.04)}Z`,white);
    for(const hash of [.24,.92]){
      field+=path(repeat(50,i=>{const yard=10+i,x=hash*sign;
        return `M${project(yard,x)}L${project(yard,x+.036*sign)} ${project(yard+.23,x+.036*sign)} ${project(yard+.23,x)}Z`;
      }),white,'opacity=".9"');
    }
  }
  field+=`<g transform="translate(450 236) scale(3.65 1.14)">${use('ball')}</g>`+
    path('M0 187L380 181 174 204 238 200 0 250Z',ink,'opacity=".34"')+
    line('M450 180V159M432 108V159H468V108',ink,4,.52)+
    line('M450 180V159M432 108V159H468V108','#ffdb4c',2.5)+rect(447,170,6,11,main);

  let effects='';
  defs.push(`<g id="${name}flare" transform="translate(${lampX} ${lampY})">`+
    path('M-26 0L-202 186H211L27 0Z',url('beam'),`opacity="${dark ? .57 : .14}"`)+
    rect(-97,-90,194,180,url('glow'),dark||big ? .96 : .48)+
    line('M-100 0H100',white,1,.6)+'</g>');
  effects+=pair('flare')+rect(0,0,900,260,url('edge'))+`<g mask="${url('tone')}">${rect(0,0,900,260,url('dots'),.6)}</g>`;
  if(big){
    defs.push(pattern('confetti',173,109,repeat(18,i=>
      path(`M${(i*57)%173} ${(i*i*11)%109}l${i%2?3:-2} 4 2-1-2-4Z`,[white,main,trim][i%3]))));
    effects+=rect(0,0,900,174,url('confetti'),.91);
  }
  if(snow||rain){
    defs.push(pattern('weather',131,107,repeat(44,i=>{
      const x=(i*61)%131,y=(i*i*31)%107;
      return snow?`<circle cx="${x}" cy="${y}" r="${.6+i%4*.34}" fill="#fff"/>`:
        line(`M${x} ${y}l-3 10`,'#cee8ff',.7+i%2*.45);
    })));
    effects+=rect(0,0,900,260,snow?'#dcefff':'#1c3559',.23)+rect(0,0,900,260,url('weather'),snow ? .88 : .48);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs.join('')}</defs>${skyArt}${pair('tower')}${pair('stand')}${board}${field}${effects}</svg>`;
}

// Pass only the public appearance of a campus across the game-day frame.
function snapshot(home={},options={}){
 const {week=1,rivalry=false,postseason=false,conditions=null,neutral=false}=options;
 const id=home.id??home.name??0;
 const venueId=neutral?'bowl-'+String(options.stage||week):id;
 const numeric=String(venueId).split('').reduce((n,ch)=>(Math.imul(n,31)+ch.charCodeAt(0))>>>0,0);
 const extras=neutral?{}:{...globalThis.DynastyHeritage?.venue?.(home),...options};
 return {id:venueId,crowd:extras.crowd,code:extras.code,pennants:extras.pennants,traditions:extras.traditions,colors:neutral?['#273855','#d6a559']:[home.primary||home.colors?.[0],home.secondary||home.colors?.[1]],
  capacity:neutral?80000:options.capacity??home.stadiumCapacity??0,level:neutral?3:options.level??0,rivalry:!!rivalry,postseason:!!postseason,
  weather:conditions?.sky||options.weather||'clear',night:!!(rivalry||postseason||(numeric+Number(week))%3===0)};
}
return {render,snapshot};
});
