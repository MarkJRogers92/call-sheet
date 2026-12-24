/* Call Sheet portrait art v2. The save format and identity generator stay at v1. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./renderer-v1.js'));
  else root.DynastyPortraits = factory(root.DynastyPortraits);
})(typeof window !== 'undefined' ? window : this, function(v1) {
  'use strict';
  const RENDERER_VERSION = 2;
  const cache = new v1.PortraitCache();
  const clamp = (n,min,max) => Math.min(max, Math.max(min,n));
  const frames = {profile:1, card:1.015, list:1.24, icon:1.32};
  const ink = '#0a101e', gold = '#ffe3ac', cool = '#98ceff';

  function prepare(player={}, school={}, options={}) {
    const year = {FR:1, SO:2, JR:3, SR:4, GR:5}[player.year] || Number(player.year) || 1;
    const years = player.eligibilityUsed ?? clamp(year-1,0,5);
    const age = player.age ?? 18 + Number(years) + (player.redshirtUsed ? 1 : 0);
    return v1.prepare({...player,age,jerseyNumber:player.jerseyNumber ?? player.number}, school, options);
  }

  function mix(a,b,f) {
    const x=parseInt(a.slice(1),16), y=parseInt(b.slice(1),16);
    const channel = shift => Math.round(((x>>shift)&255)*(1-f)+((y>>shift)&255)*f);
    return '#'+(0x1000000+channel(16)*65536+channel(8)*256+channel(0)).toString(16).slice(1);
  }

  // The cut corners are part of the jersey lettering. No font download or text metrics required.
  const digits = [
    'M5 0H21L26 5V32L21 37H5L0 32V5Z M8 7V30H18V7Z',
    'M4 6L12 0H18V30H24V37H3V30H10V10L4 13Z',
    'M0 5L5 0H21L26 5V17L21 22H8V30H26V37H0V20L5 15H18V7H8V11H0Z',
    'M0 0H21L26 5V15L22 18L26 21V32L21 37H0V30H18V22H6V15H18V7H0Z',
    'M0 0H8V16H17V0H25V37H17V23H0Z',
    'M0 0H26V7H8V14H21L26 19V32L21 37H0V30H18V21H0Z',
    'M5 0H25V7H8V14H21L26 19V32L21 37H5L0 32V5Z M8 21V30H18V21Z',
    'M0 0H26V7L13 37H4L17 7H0Z',
    'M5 0H21L26 5V15L22 18L26 21V32L21 37H5L0 32V21L4 18L0 15V5Z M8 7V15H18V7Z M8 22V30H18V22Z',
    'M5 0H21L26 5V32L21 37H1V30H18V23H5L0 18V5Z M8 7V16H18V7Z'
  ];

  function paint(a,canvas,pixels,frame) {
    canvas.width=canvas.height=pixels;
    const ctx=canvas.getContext('2d');
    if(!ctx) throw new Error('Canvas 2D unavailable');
    const zoom=frames[frame], scale=pixels/256;
    ctx.setTransform(scale*zoom,0,0,scale*zoom,pixels/2,scale*(1-zoom)*88);
    ctx.lineJoin='round';ctx.lineCap='round';
    const grad=(g,colors)=>{
      colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
      return g;
    };
    const lin=(x,y,X,Y,...colors)=>grad(ctx.createLinearGradient(x,y,X,Y),colors);
    const glow=(x,y,r,...colors)=>grad(ctx.createRadialGradient(x,y,0,x,y,r),colors);
    function shape(path,color,line,width=1) {
      const p=typeof path==='string'?new Path2D(path):path;
      if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke(p)}
      if(color){ctx.fillStyle=color;ctx.fill(p,'evenodd')}
      return p;
    }
    const stroke=(path,color,width)=>shape(path,null,color,width);
    function dot(x,y,r,color,h=r) {
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,h,0,0,Math.PI*2);ctx.fill();
    }
    function both(draw) {
      for(const side of [-1,1]){
        ctx.save();ctx.scale(side,1);draw(side);ctx.restore();
      }
    }
    const f=a.identity, rt=a.rareTraits, random=v1.rng(f.seed,'v2-features');
    const jersey=a.neutral?'#445566':a.primary, trim=a.neutral?'#c6d3df':a.secondary;
    const dark=mix(jersey,ink,.62), shade=mix(jersey,ink,.32), silk=mix(jersey,'#e3efff',.27);
    const skin=v1.SKIN[a.skin], lit=mix(skin,'#ffd8a7',.27), hot=mix(skin,'#ffdfb9',.53);
    const mid=mix(skin,'#772e25',.32), shadow=mix(skin,'#361827',.52);
    const deep=mix(skin,'#190f1d',.77), contour=mix(skin,'#140d17',.92);
    const hair=mix(v1.HAIR_COLORS[a.hairColor],ink,.18), low=mix(hair,ink,.66);
    const shine=mix(hair,'#ffe8bd',.27), glint=mix(hair,'#ffeaca',.55);
    const h=a.hair, w=f.width+8+[0,2,2,-2,1,-1][f.shape]+a.mass*3;
    const jaw=Math.min(w-2, w*.77+(f.jaw-31)*.85+[0,4,2,-3,0,-4][f.shape]+a.mature*2);
    const chin=4+f.chin*.69+[1,3,0,0,1,-2][f.shape];
    const neck=Math.min(w-2,14+a.neck*1.29);
    const eyeX=w*.425+(f.eyes-16)*.95, eyeY=92+(random()-.5)*5;
    const noseY=118+random()*6, mouthY=137+random()*5, mouth=11+f.mouth*.56;
    const tilt=random()*.085-.0425, corner=1.5-random()*5, asym=random()*2-1;
    const detailed=pixels>=96;

    // Dark press backdrop. Two banks of raking light and a coarse screen behind the silhouette.
    ctx.fillStyle=glow(-20,117,168,mix(a.background,trim,.53),mix(a.background,jersey,.25),ink);
    ctx.fillRect(-130,-1,260,258);
    shape('M-128 0H-27L-128 152Z M44 184L128 57V96L75 184Z','#dceaff0b');
    stroke('M-128 160L-19 0M53 172L128 60',gold+'42',1);
    if(detailed){
      ctx.fillStyle='#e5efff18';ctx.beginPath();
      for(let y=8;y<172;y+=8)for(let x=66;x<128;x+=8){
        const r=.25+Math.sin(y/55)*.8;
        for(const side of [-1,1]){
          const px=side*(x+(y%16?4:0));
          ctx.moveTo(px+r,y);ctx.arc(px,y,r,0,Math.PI*2);
        }
      }
      ctx.fill();
    }

    function uniform() {
      const pad=179-a.padRise-a.trapRise, shoulder=104+(a.shoulders-80)*.35;
      both(side=>{
        const cap=side<0?silk:jersey;
        const panel=shape(`M-1 157L39 ${pad-12} Q65 ${pad-3} ${shoulder} ${pad+4}
          Q132 ${pad+9} 139 205 L140 265H-1Z`,
          lin(25,pad,36,263,cap,side<0?jersey:shade,dark),ink,4);
        ctx.clip(panel);
        shape(`M35 ${pad-13} Q71 ${pad-1} 114 ${pad+5} L138 198 103 191 73 189Z`,side<0?'#eff7ff32':'#fff5ea17');
        shape(`M47 ${pad-8} Q78 ${pad+4} 89 213 L79 208 89 254 67 221 70 196Z`,dark+'96');
        shape('M70 202 Q101 197 131 206L137 214Q101 203 78 207Z',trim);
        shape('M82 211 Q100 208 133 217L138 221Q112 214 85 214Z',trim+'d0');
        shape('M90 218L133 228 117 231 101 252Z M53 213L67 231 54 251Z',ink+'49');
        stroke(`M52 ${pad-8} Q66 ${pad+14} 80 193 L95 256`,dark,3);
        stroke(`M53 ${pad-8} Q67 ${pad+14} 81 193 L96 256`,'#fafaff47',1);
        stroke(`M39 ${pad-10} Q65 ${pad-1} ${shoulder} ${pad+6} Q121 ${pad+9} 130 196`,side<0?gold+'e0':cool+'a8',2.5);
        if(detailed){
          ctx.fillStyle=ink+'36';ctx.beginPath();
          for(let y=219;y<260;y+=5)for(let x=37;x<130;x+=5)ctx.rect(x+y%2*2,y,1.5,1.8);
          ctx.fill();
        }
      });
      // Neck, trapezius, cast shadow and the layered V of the ribbed collar.
      const n=neck;
      ctx.save();
      ctx.clip(shape(`M${-n} 113H${n}L${n+1} 152Q${n+2} 161 51 170L0 203 -51 170Q${-n-2} 161 ${-n-1} 152Z`,
        lin(-n,165,n,154,lit,mid,shadow,deep),contour,3));
      shape(`M${-n} 131Q-21 175 0 174Q24 176 ${n+2} 153V116H${-n}Z`,deep);
      shape(`M${-n} 147L-6 191 -35 168Z`,hot+'6d');
      shape('M36 147L8 192 30 180Z M-19 172L-3 187 -15 182Z',contour+'a1');
      ctx.restore();
      shape('M-54 163Q-52 183 -9 211H9Q52 183 54 163L42 160Q35 174 0 192Q-35 174 -42 160Z',lin(-45,170,45,179,trim,mix(trim,ink,.4),trim),dark,5);
      shape('M-44 164Q-36 177 0 198Q36 177 44 164Q37 181 0 205Q-37 181 -44 164Z',dark);
      shape('M-7 197H7L6 207 0 211 -6 207Z',dark,trim,1.5);
      shape('M-4 200H4L0 206Z',gold);
      // The close-up frames end at the collar. Do not show a sliver of the number.
      if(frame==='list'||frame==='icon')return;
      // Use light or midnight lettering even when both school colours are very similar.
      const value=parseInt(jersey.slice(1),16);
      const bright=(value>>16)*.30+((value>>8)&255)*.59+(value&255)*.11>157;
      const thread=bright?ink:'#fff8ea';
      ctx.save();
      ctx.translate(a.number.length===2?-29:-13,215);
      ctx.scale(1,.89);
      for(const digit of a.number){
        stroke(digits[digit],dark,4.5);
        shape(digits[digit],thread,trim,2.5);
        ctx.translate(32,0);
      }
      ctx.restore();
    }
    uniform();
    ctx.save();
    ctx.translate(0,94);ctx.rotate(tilt);
    const headScale=(f.length+72+[0,-4,-1,5,2,3][f.shape])/142;
    ctx.scale(w/51,headScale);
    ctx.translate(0,-94);
    const J=jaw*51/w, C=chin*51/w;
    const crown='M-50 90C-56 46 -36 24 0 24C36 24 56 46 50 90';
    const outline=crown+`L49 111L${J} 144Q${J-1} 149 ${C+3} 162Q${C} 165 ${C-3} 165H${3-C}Q${-C} 165 ${-C-3} 162Q${1-J} 149 ${-J} 144L-49 111Z`;

    // Longer cuts have a second silhouette behind the neck and ears.
    if([12,13,15,16,17,21].includes(h)){
      const back=v1.rng(f.seed,'v2-back');
      both(side=>{
        const len=({12:190,13:157,15:174,16:141,17:186,21:136})[h];
        const locks=h===12||h===13;
        if(!locks){
          const end=len-7;
          shape(`M28 32Q65 45 57 100C55 115 71 ${end-16} 51 ${end}
            L53 ${end-12}Q46 ${end-1} 34 ${end+1}Q48 ${end-15} 33 ${end-24}Z`,
            lin(33,95,62,94,low,hair,low),low,2);
          for(let k=0;k<9;k++){
            const x=36+k*2.55;
            shape(`M${x} 71Q${x+1} 89 ${x-2} 105T${x-3} ${end-6-back()*12} Q${x+5} 130 ${x} 108Z`,k%3?shine+'73':low);
          }
          return;
        }
        for(let k=0;k<(h===13?3:6);k++){
          const x=(h===13?47:34)+k*4.6, end=len-back()*22, curl=3;
          const path=`M${x-8} 48 Q${x+10} 73 ${x} 110 C${x-curl} 136 ${x+curl} ${end-21} ${x+2} ${end}`;
          stroke(path,low,9);
          stroke(path,side<0?hair:mix(hair,low,.44),6);
          stroke(path,side<0?shine+'9a':cool+'30',1.6);
          for(let y=100;y<end-4;y+=6)stroke(`M${x-2} ${y}l5 3`,low+'9a',1.7);
        }
      });
    }
    both(side=>{
      ctx.translate(48,85);
      ctx.scale((f.ear+(rt.prominentEars?3:0))/6.4,1);
      shape('M-4 8Q7 -5 12 2Q16 6 11 19L7 33Q4 39 -3 36Z',side<0?mid:shadow,contour,2.7);
      shape('M0 10Q9 0 10 8L8 18Q9 9 4 12L5 19 1 27 -2 24Z',deep);
      stroke('M2 6Q12 -3 12 9',side<0?hot:cool+'aa',1.7);
      if(a.earringStyle===3||a.earringStyle===(side<0?1:2)){
        dot(3,33,2.8,deep);dot(3,32,2.2,a.earringTone?gold:'#efefff');dot(2,31,.9,'#ffffff');
      }
    });
    ctx.save();
    ctx.clip(shape(outline,glow(-20,76,99,lit,skin,mid,deep),contour,4));
    // Sculpt the cheekbones, temple, chin and forehead in the same light as the pads.
    shape('M-55 55L-25 28 11 41 23 57 6 72 -13 77 -35 71 -47 85Z',
      glow(-20,59,40,hot+'bd',lit+'00'));
    shape('M11 29Q40 52 32 68L17 78 29 98 16 115 27 134 19 156 8 166H53V23Z',
      lin(16,86,54,90,shadow+'47',shadow+'dc',deep));
    shape('M-52 68L-42 87 -47 105 -28 119 -24 136 -47 126Z',shadow+'73');
    shape('M-48 102L-36 95 -18 100 -12 113 -24 117 -42 112Z',lin(-29,100,-30,119,mid,hot,lit+'07'));
    shape('M-49 111L-26 123 -21 139 -11 151 -26 147 -47 131Z',mid+'85');
    shape('M11 111L32 101 46 104 38 112 21 119Z',lin(21,105,34,119,lit+'b0',mid+'11'));
    shape('M48 107L35 121 23 126 17 117 28 135 19 152 29 146 52 129Z',deep+'65');
    shape(`M-49 128Q-35 147 -20 151L-11 157 12 155 23 149 38 139 43 132 48 171H-50Z`,shadow+'85');
    shape('M-14 155Q-8 148 7 151L14 157 5 162 -10 161Z',glow(-4,151,14,lit,mid+'10'));
    shape(`M-52 56L-47 70 -48 109 ${3-J} 144 ${-C} 162 -53 149Z`,gold+'96');
    shape(`M52 52L46 78 47 109 ${J-4} 143 ${C} 161 56 146Z`,cool+'68');
    if(a.freckles){
      const spots=v1.rng(f.seed,'v2-freckles');
      for(let i=0;i<49;i++)dot(spots()*73-36,103+spots()*11,.32+spots()*.6,deep+'77');
    }
    if(rt.scar){
      ctx.save();ctx.scale(rt.side,1);
      stroke('M30 101L36 117',deep+'95',1.5);
      stroke('M29 101L35 116',hot+'a2',1);
      ctx.restore();
    }
    if(rt.beautyMark)dot(rt.side*30,119,1.4,deep);
    // Set both eyes from a single set of proportions, with a small asymmetric lift.
    const slant=random()*4-2, openness=2.35+random()*1.45, lift=random()*4-1.6;
    const gaze=(random()-.5)*1.15, arch=1+random()*5;
    const mouthFullness=.76+random()*.54;
    const iris=['#5c3824','#87734d','#546b6b','#607693'][f.eyeColor];
    const brow=mix(hair,contour,.56), thickness=(rt.heavyBrows?3:1.5)+f.brow*.73;
    both(side=>{
      ctx.translate(eyeX*51/w,eyeY+side*asym);
      const length=8.2+(f.eyeSize-3)*1.3;
      shape('M-19 -10L-8 -16 14 -17 23 -10 14 3 5 9 -10 7 -15 12 -14 1Z',
        glow(-2,-5,22,deep,shadow,mid+'00'));
      shape(`M-12 3Q-2 10 13 4Q5 12 -6 8Z`,shadow+'b5');
      stroke(`M-9 -4Q1 ${-9-lift*.5} 11 ${-4-slant}`,deep+'ad',1.15);
      ctx.save();
      ctx.scale(length/10,1);
      const eye=shape(`M-10 1Q-3 ${-openness-1.5} 4 ${-openness+.5}L10 ${-slant}Q4 ${openness+1.7} -5 ${openness*.76}Z`,
        lin(0,-3,0,4,'#947d71','#fff4e6','#c2a597'),deep,1.65);
      ctx.clip(eye);
      ctx.translate(gaze*side,0);
      dot(-.5,0,4.5,contour);dot(-.5,.3,3.5,iris);dot(-.5,-.3,2.35,'#090d15');
      dot(-.5-side*1.45,-1.35,.8,'#fffdeb');
      ctx.restore();
      shape(`M-11 1Q-3 ${-openness-4.8} 5 ${-openness-1}L13 ${-slant-.5} 9 ${1-slant}Q-1 ${-openness-2.8} -11 1Z`,contour);
      ctx.translate(0,-8-lift-side*asym);
      shape(`M-15 -2L-13 ${-thickness} 6 ${-thickness-arch} 13 ${-thickness-arch+1} 20 0 10 ${1-arch} -9 2 -14 2Z`,brow);
      stroke(`M-9 ${-thickness}L9 ${-thickness-arch+1}`,shine+'65',1);
      if(rt.eyebrowCut&&rt.side===side)stroke('M9 -10L6 -2',skin,2.3);
    });
    if(a.eyeBlackStyle)both(()=>{
      ctx.translate(22,eyeY+10);
      shape(['','M-9 0L15 -3 15 3 -7 6Z','M-10 1L16 -4 10 3 12 12 4 6 -6 7Z',
        'M-10 0L17 -4 14 1 -9 4Z M-7 6L14 3 12 5 -6 8Z'][a.eyeBlackStyle],ink+'db');
    });

    ctx.save();
    ctx.translate(0,noseY);
    const nose=f.nose+4.7;
    ctx.scale(nose/11,1);
    shape('M-6 -29L-2 -37 4 -25 6 -11 12 -3 12 1 3 6 -5 4 -10 1Z',
      lin(-8,-8,12,-10,skin+'00',mid,shadow,deep));
    shape('M-5 -28L-2 -31 1 -14 5 -5 0 -2 -7 -5 -3 -17Z',
      lin(1,-30,0,-3,skin+'00',lit,hot));
    shape('M-12 0Q-11 -6 -6 -6L-2 -2 4 -2 9 -4 12 0 6 3 1 5 -3 4Z',shadow);
    shape('M-11 -1Q-8 -10 -2 -5L3 -4 1 -1 -4 0 -7 -2Z',lit);
    both(()=>shape('M4 2Q6 -2 10 0L9 2 5 3Z',contour));
    stroke('M-4 -5L-1 -5',hot,1.9);
    shape('M-2 5L2 5 4 11 -1 10Z',shadow+'bf');
    ctx.restore();

    ctx.save();
    ctx.translate(0,mouthY);
    ctx.scale(mouth/20,mouthFullness);
    const l=corner+asym, r=corner-asym;
    const split=`M-20 ${l}Q-14 0 -6 -.7L0 0 5 -.7Q14 0 20 ${r}`;
    shape(split+`Q12 6 5 6L-5 6Q-13 5 -20 ${l}Z`,lin(-14,4,16,3,mix(mid,'#af5548',.4),mix(lit,'#bc635d',.32),shadow));
    shape(split+`Q10 -3 4 -4L0 -3 -5 -4Z`,mix(shadow,'#6a3031',.26));
    stroke(split,contour,1.45);
    shape('M-12 6Q-3 8 12 6L6 10 -4 10Z',shadow+'b3');
    stroke('M-7 3Q-3 4 1 3',hot+'bf',1.3);
    dot(-19,l,1.35,deep);dot(19,r,1.35,deep);
    ctx.restore();
    const beard=mix(hair,deep,.4), fuzz=v1.rng(f.seed,'v2-beard');
    if(a.beard===1||a.beard>=5){
      const full=a.beard===6, edge=full?117:126, opacity=a.beard===1?.26:full?.98:.83;
      ctx.save();
      ctx.globalAlpha=clamp(opacity*rt.beardDensity,0,1);
      const beardLine=`M-52 91Q-44 ${edge} -24 134L-19 144 -10 149 0 147 10 149 19 144 24 134Q44 ${edge} 52 91V172H-52Z`;
      ctx.clip(shape(beardLine,lin(-38,136,41,144,beard,hair,low,beard,low)));
      if(detailed)for(let k=0;k<170;k++){
        const x=fuzz()*91-45,y=111+fuzz()*54;
        stroke(`M${x} ${y}l${-x*.04} ${2+fuzz()*3}`,k%3?low+'85':shine+'99',.8+fuzz());
      }
      ctx.restore();
    }
    if([2,3,5,6].includes(a.beard))both(()=>{
      ctx.translate(0,mouthY);
      shape('M0 -7L6 -10Q20 -8 23 3L16 -1 4 -5 1 -4Z',beard);
      for(let i=2;i<16;i+=3)stroke(`M${i} ${-8+i*.15}l4 3`,shine+'8c',1);
    });
    if(a.beard===3||a.beard===4){
      ctx.save();ctx.translate(0,mouthY);
      shape(a.beard===3?'M-18 1L-9 14 -4 11 -6 8H6L4 11 9 14 18 1 14 25 0 30 -14 25Z':
        'M-10 11L0 14 10 11 17 24 0 31 -17 24Z',lin(-16,18,16,18,hair,beard,low));
      for(let i=-12;i<12;i+=3)stroke(`M${i} ${14+fuzz()*6}l${-i/4} 8`,shine+'8f',1.5);
      ctx.restore();
    }
    ctx.restore();
    if(a.beard===6){
      shape(`M${-J-3} 133Q-27 160 0 162Q27 160 ${J+3} 133L${J} 151L18 169Q0 174 -18 169L${-J} 151Z`,
        lin(-42,148,28,169,hair,beard,low));
      for(let k=-17;k<=17;k+=2)stroke(`M${k} ${159+fuzz()*7}l${-k*.07} 5`,shine+'5b',1.1);
    }

    // Sculpt the crown first, then layer the cut's distinctive silhouette and strand direction.
    const strands=v1.rng(f.seed,'v2-strands');
    const cap=lin(-48,30,47,63,shine,hair,hair,low);
    if(h!==18){
      const fade=[0,1,2,6,7,9,10,14,19,20,23].includes(h);
      shape('M-51 92C-58 39 -36 21 0 21S58 39 51 92L46 89 42 66 33 54Q-1 51 -33 54L-42 66 -46 89Z',
        fade?lin(0,27,0,90,hair,hair,mix(skin,low,.72),shadow+'57'):cap);
      stroke('M-51 69Q-53 24 -6 22',glint+'bd',2);
      if(rt.widowPeak)shape('M-19 50L0 60 19 50Z',hair);
    }

    function coil(x,y,r,litSide) {
      ctx.save();ctx.translate(x,y);ctx.scale(r/10,r/10);
      ctx.rotate(strands()*2-1);
      shape('M-9 3Q-13 -3 -6 -7Q-2 -12 3 -9Q11 -10 10 -2Q14 5 6 8Q0 13 -5 8Z',
        litSide?hair:mix(hair,low,.4),low+'bb',1.5);
      shape('M-9 2Q-10 -8 -2 -7Q4 -11 7 -4Q1 -8 -3 -3L-4 -5Z',litSide?shine:hair);
      shape('M-4 5Q4 9 5 0L2 2 1 -2Q-1 2 -4 5Z',low+'af');
      if(detailed)stroke('M-7 -3Q-6 -7 -2 -7',litSide?glint+'cc':shine+'9c',1.3);
      ctx.restore();
    }
    function sweptPart() {
      const center=h===17||h===21, flow=h===4;
      if(center)both(side=>{
        shape('M0 30Q-1 12 23 15Q62 17 57 72L50 96Q49 59 25 58Q4 52 0 39Z',
          lin(0,27,36,70,low,side<0?shine:hair,hair,low),low,2);
        for(let i=0;i<10;i++){
          const y=21+i*2.1;
          stroke(`M3 ${y+6}Q${34-i} ${y-21} ${55-i*.6} ${61+i*2}`,i%3===0?low+'ad':shine+'90',1+strands());
        }
        shape('M2 36Q12 55 34 55Q14 58 4 48L0 43Z',low);
      });
      else {
        if(strands()<.5)ctx.scale(-1,1);
        shape('M-49 65Q-61 24 -33 22L-38 19Q-23 10 2 17Q28 5 42 30L47 26Q54 49 39 62Q33 42 18 47Q-8 59 -36 53Z',
          lin(-20,14,-10,58,low,shine,hair,low),low,2.2);
        for(let i=0;i<13;i++){
          const x=-44+i*6.4;
          const path=flow?`M${x} ${42+strands()*8}Q${x-7} 17 ${x+13} ${18+strands()*5}`:
            `M${-50+i*1.5} ${37+i*1.5}Q${-16+i} ${i*3-3} ${26+strands()*5} ${33+strands()*9}`;
          stroke(path,i%3===1?low+'a4':shine+'a9',1+strands()*1.6);
        }
        if(!flow)shape('M23 30Q35 35 39 55L34 48 30 37Z',glint+'bc');
      }
    }

    ctx.save();
    // Keep the hairline in place on taller skulls while allowing headroom for tall cuts.
    const compress=Math.max(0,headScale-1)*1.68+(h===8?.09:0);
    ctx.translate(0,58*compress);ctx.scale(1,1-compress);
    if([3,4,17,21].includes(h))sweptPart();
    else if([5,6,7,8,15,16,22].includes(h)){
      const large=h===8, loose=[5,15,16,22].includes(h);
      const rx=large?61:h===6?42:h===7?45:49;
      const ry=large?47:h===6?22:30;
      const cy=large?57:h===6?42:43;
      ctx.save();
      ctx.clip(new Path2D('M-80 0H80V86Q52 82 38 60Q0 48 -38 60Q-52 82 -80 86Z'));
      dot(0,cy,rx,cap,ry);
      ctx.restore();
      const count=large?39:loose?18:27;
      for(let k=0;k<count;k++){
        const phi=k*2*Math.PI/count;
        const x=Math.cos(phi)*rx, y=cy+Math.sin(phi)*ry;
        const fringe=53+Math.abs(x)*.23+(loose?6:0);
        const r=loose?9+strands()*5:5+strands()*4;
        coil(x,Math.max(r+4,Math.min(y,fringe)-strands()*3),r,x<16);
      }
      for(let k=0;k<20;k++){
        const x=(strands()-.5)*rx*1.6;
        coil(x,Math.max(15,cy-ry*.82+strands()*ry*.94),5+strands()*6,x<16);
      }
    }else if(h===13||h===14){
      for(let k=-5;k<=5;k++){
        const x=k*8.5, y=51+k*k*.52;
        const path=`M${x*.74} ${23+k*k*.37} Q${x*1.3} 35 ${x} ${y}`;
        stroke(path,mid,10);stroke(path,low,8);stroke(path,hair,5);
        for(let j=0;j<6;j++)stroke(`M${x*(.8+j*.045)-2} ${y-j*4}l4 -3`,shine+'af',1.5);
      }
    }else if([10,11,12].includes(h)){
      for(let row=0;row<2;row++)for(let k=-5;k<=5;k++){
        const x=k*8.4+strands()*3, y=16+Math.abs(k)*2+row*12+strands()*6;
        const len=Math.min(73-y,(h===10?15:h===11?27:33)+strands()*10);
        const end=x+strands()*14-7;
        const path=`M${x*.85} ${y}Q${x+strands()*11-5} ${y+5} ${end} ${y+len}`;
        stroke(path,low,11);stroke(path,hair,8);
        stroke(path,x<9?shine+'aa':shine+'49',2.5);
        if(detailed)for(let j=5;j<len;j+=6)stroke(`M${x+(end-x)*j/len-2} ${y+j}l4 -2`,low+'a2',1.2);
      }
    }else if(h!==18){
      const top=({0:23,1:16,2:13,9:7,19:8,20:15,23:19})[h];
      const radius=h===19?21:h===9?39:h===20?43:46;
      const flat=h===9||h===20;
      if(h!==0){
        ctx.save();ctx.scale(radius/44,1);
        const crownPath=flat?`M-43 54L-42 ${top+5}Q-41 ${top} -35 ${top}H35Q42 ${top} 42 ${top+6}L43 54Q0 51 -43 54Z`:
          `M-44 54Q-46 ${top} -9 ${top}H9Q46 ${top} 44 54Q0 51 -44 54Z`;
        ctx.clip(shape(crownPath,lin(-20,top,0,58,shine,hair,low)));
        for(let i=0;i<66;i++){
          const x=strands()*88-44,y=top+strands()*34;
          stroke(`M${x} ${y}l${strands()*4-1} ${strands()*8+2}`,i%3?low+'59':shine+'9d',.9+strands()*1.4);
        }
        ctx.restore();
      }
      if(detailed)for(let i=0;i<120;i++){
        const x=(strands()*2-1)*(radius-4),y=25+Math.abs(x)*.32+strands()*14;
        dot(x,y,.35+strands(),i%2?low+'7a':shine+'83');
      }
    }
    ctx.restore();

    if(a.headbandStyle){
      const band=[trim,jersey,'#ede9df'][a.headbandTone];
      const y=a.headbandStyle===1?64:60;
      shape(`M-52 ${y}Q0 ${y-7} 52 ${y}L51 74Q0 68 -51 74Z`,
        lin(-52,61,50,70,mix(band,'#ffffff',.5),band,mix(band,ink,.6)),deep,2);
      stroke('M-48 72Q-2 66 46 72','#ffffff6d',1);
    }
    ctx.restore();
    // The printed finish the rest of the artwork has: ink dots that swell toward the shaded side.
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.fillStyle=ink+'6b';ctx.beginPath();
    for(let row=0;row<43;row++)for(let col=18;col<43;col++){
      const x=col*6+(row%2?3:0),y=row*6+3,r=(x-100)/156*2.3;
      ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
    }
    ctx.fill();
    return canvas;
  }

  function request(player,school,options) {
    const a=prepare(player,school,options);
    const size=clamp(Number(options.size)||256,32,1024);
    const pixels=Math.round(size*clamp(Number(options.pixelRatio)||1,1,3));
    const frame=Object.hasOwn(frames,options.frame)?options.frame:'profile';
    const key=JSON.stringify([RENDERER_VERSION,a,pixels,frame]);
    return {a,key,pixels,frame};
  }
  function getCacheKey(player,school,options={}) {
    return request(player,school,options).key;
  }
  function renderPlayerPortrait(player,school,canvas,options={}) {
    const {a,key,pixels,frame}=request(player,school,options);
    const hit=cache.get(key);
    if(hit){
      canvas.width=canvas.height=pixels;
      canvas.getContext('2d').drawImage(hit,0,0);
    }else{
      paint(a,canvas,pixels,frame);
      if(typeof document!=='undefined'){
        const copy=document.createElement('canvas');
        copy.width=copy.height=pixels;
        copy.getContext('2d').drawImage(canvas,0,0);
        cache.set(key,copy);
      }
    }
    return a;
  }
  return {...v1,RENDERER_VERSION,prepare,getCacheKey,renderPlayerPortrait,cache};
});
