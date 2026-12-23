'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle');
const R=require('../forks/call-sheet/core/resolver');
const D=require('../forks/call-sheet/core/data');
const Ro=require('../forks/call-sheet/core/roster');
const E=require('../game-engine-v2');
function halftime(control='both'){
 const b=B.create({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:'study-half',user:'home',control,mode:'snap',coachingWindows:true});
 E.startGame(b.game);
 Object.assign(b.game,{period:3,clock:900,possession:'away',down:1,distance:10,fieldPosition:25});
 b.period=2;
 const rush={type:'snap',offSide:'away',defSide:'home',sit:{period:2},duelResults:[{won:true}],play:'power',yards:8};
 b.log.push(rush,{...rush,yards:4},{...rush,penalty:{dead:true},yards:92},{...rush,sit:{period:3}},{...rush,play:'quick_slant'});
 return b;
}
test('halftime uses first-half snaps only and a genuine defensive commitment trades a matching Key for a counter',()=>{
 const b=halftime(),req=B.advance(b),before=B.save(b);
 assert.deepEqual(req.reads.map(x=>[x.id,x.count,x.yards]),[['read:run',2,12]]);
 assert.throws(()=>B.submit(b,{type:'halftime',adjustment:'read:quick'}),/tendency/);
 assert.equal(B.save(b),before);
 const next=B.submit(b,{type:'halftime',adjustment:'read:run'});
 assert.equal(next.lean,'run');assert.equal(next.halfRead.family,'run');
 assert.equal(B.load(B.save(b)).pending.halfRead.family,'run');
 const off=b.teams.away.lineup.off,def=b.teams.home.lineup.def;
 const key=(play,call)=>R.buildSnap({off,def,play:D.PLAYS[play],call:D.CALLS[call],situation:next.situation,lean:next.lean}).duels[1].mods;
 assert(key('inside_zone','cover3').some(m=>m.src==='Sitting on it'&&m.v===-1));
 assert(!key('inside_zone','two_high').some(m=>m.src==='Sitting on it'));
 assert(key('pa_boot','cover3').some(m=>m.src==='Punish the lean'&&m.v===2));
 b.game.drive++;b.snap=null;b.pending=null;b.seriesKey=null;
 const later=B.advance(b);assert.equal(later.halfRead,undefined);assert.notEqual(later.lean,'run');
 const offense=halftime('offense');assert.deepEqual(B.advance(offense).reads,[]);
});
test('two productive carries set up one play-action reward across an intervening pass',()=>{
 const b=halftime();B.advance(b);
 const req=B.submit(b,{type:'halftime',adjustment:null});
 const plays=['inside_zone','quick_slant','power','quick_slant','quick_slant'];
 const results=plays.map((id,i)=>({family:D.PLAYS[id].family,yards:[4,12,5,3,9][i]}));
 const d={key:`${b.game.drive}:away`,plays,fams:results.map(r=>r.family),calls:[],results};
 b.drive=d;
 assert.equal(req.role,'def');assert.equal(D.establishProgress(d),2);
 assert.equal(B.comboFor(b,D.PLAYS.pa_boot).id,'establish');
 assert.equal(B.comboFor(b,D.PLAYS.pa_boot_plus).id,'establish');
 assert.equal(B.comboFor(b,D.PLAYS.vertical_shot).id,'sell_the_slant','the last two slants still set up their own counter');
 b.comboLog={away:{2:['establish']}};
 assert.equal(B.comboFor(b,D.PLAYS.pa_boot),null);
 d.results[0].yards=3;assert.equal(D.establishProgress(d),1);
 assert.equal(D.establishProgress({results:[{family:'run',yards:6},...d.results.slice(1,4),{family:'quick',yards:5},{family:'deep',yards:8}]}),1);
 assert.equal(D.establishProgress({results:[{family:'run',yards:6},...Array(4).fill({family:'quick',yards:15})]}),0);
 assert.equal(D.establishProgress({fams:['run','run']}),2);
});

test('only engaged front defenders take the extra work on a running back carry',()=>{
 const b=B.create({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:'inside-pressure',user:'home',mode:'snap',control:'both'});
 E.startGame(b.game);Object.assign(b.game,{possession:'home',down:1,distance:10,fieldPosition:25});
 const req=B.advance(b);
 assert.equal(req.role,'off');assert(req.options.plays.some(p=>p.id==='inside_zone'&&!p.blocked));
 B.submit(b,{type:'call',play:'inside_zone',tactics:[]});
 const e=b.log.find(e=>e.type==='snap');assert(e&&!e.penalty);
 for(const [role,id] of Object.entries(e.lineups.def))assert.equal(b.workload[id],['NT','DT3'].includes(role)?1.5:1,role);
 for(const id of Object.values(e.lineups.off))assert.equal(b.workload[id],1);
 assert.deepEqual(B.load(B.save(b)).workload,b.workload);
});
test('backs facing two high safeties have extra room and a man-covered checkdown is less reliable',()=>{
 const off=Ro.preset('ground').lineup.off,def=Ro.preset('aerial').lineup.def,situation={down:1,distance:10,field:25};
 const match=(id,c)=>R.buildSnap({off,def,play:D.PLAYS[id],call:D.CALLS[c],situation});
 const light=match('inside_zone','two_high'),heavy=match('inside_zone','run_fit');
 assert(light.duels[1].mods.some(m=>m.src==='Room at the second level'&&m.v===.5));
 assert(!heavy.duels[1].mods.some(m=>m.src==='Room at the second level'));
 assert(R.evaluate(light,situation).yards>R.evaluate(heavy,situation).yards);
 const outlet=match('deep_cross','cover1').checkdown;
 assert(outlet);assert.equal(outlet.p,D.WIN_CHANCE[String(outlet.margin)]*.3*.64);
});
test('halftime weather shift surfaces on halftimeRequest and crowdCue fires on 3rd-down road snaps',()=>{
 // Find a seed whose seeded weather2 roll triggers a clear->rain shift under wind>=12.
 let seed='';
 for(let i=0;i<40;i++){const s=`wx-${i}`;if(require('../rng').create(`${s}:weather2`).next()<.2){seed=s;break}}
 assert.ok(seed);
 const b=B.create({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed,user:'home',control:'both',mode:'snap',coachingWindows:true,weather:'clear',conditions:{roof:'open',temp:55,wind:14,precip:0}});
 E.startGame(b.game);
 Object.assign(b.game,{period:3,clock:900,possession:'home',down:1,distance:10,fieldPosition:25});
 b.period=2;
 const req=B.advance(b);
 assert.equal(req.kind,'halftime');
 assert.equal(req.weatherShift?.to,'rain');
 assert.equal(B.load(B.save(b)).pending.weatherShift.to,'rain');
 const off=B.create({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:'crowd-cue',user:'away',control:'both',mode:'snap'});
 off.teams.home.edges={off:[],def:[{thirdDown:true,flag:'protect',v:0.5,src:'Hostile crowd'}]};
 E.startGame(off.game);Object.assign(off.game,{possession:'away',down:3,distance:7,fieldPosition:35});
 const r3=B.advance(off);
 assert.equal(B.crowdCue(off,r3)?.hostile,true);
 assert.equal(B.crowdCue(off,{...r3,situation:{...r3.situation,down:4}}),null,'the crowd edge never applies on fourth down');
 off.game.down=1;off.snap=null;off.pending=null;off.seriesKey=null;
 const r1=B.advance(off);
 assert.equal(B.crowdCue(off,r1),null);
});
