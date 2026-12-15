'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle');
const Ro=require('../forks/call-sheet/core/roster');
const E=require('../game-engine-v2');

function game(possession='home'){
 const b=B.create({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:'inside-pressure',user:'home',mode:'snap',control:'both'});
 E.startGame(b.game);
 Object.assign(b.game,{possession,down:1,distance:10,fieldPosition:25});
 B.advance(b);return b;
}
function affordable(req){
 return [...new Set(req.options.plays.filter(p=>!p.blocked&&p.cost<=req.options.command&&
   !p.card.quickKick&&!['kneel','spike'].includes(p.id)).map(p=>p.id))];
}
for(const possession of ['home','away']){
 test('Film Room keeps actual '+(possession==='home'?'offense':'defense')+' choices, rolls and scores intact',()=>{
   const b=game(possession),req=b.pending,choices=affordable(req),before=B.load(B.save(b));
   const play=possession==='home'?'inside_zone':choices[0];
   const action={type:'call',play,tactics:[]};
   B.submit(b,{...action,coachingReview:{estimate:'test'}});
   B.submit(before,action);
   const clips=B.filmClips(b);
   assert.equal(clips.length,1);assert.equal(clips[0].offense,possession==='home');
   const clip=clips[0],available=choices.filter(id=>id!==play);
   assert.ok(available.length>=2);
   assert.deepEqual(clip.plays.map(p=>p.id),available);
   const checkpoint=B.save(b);
   const resumed=B.load(checkpoint);
   for(const p of clip.plays){
     const trial=B.tryFilmCall(b,clip.index,p.id);
     assert.equal(trial.name,p.name);assert.ok(trial.actual&&!trial.actual.includes('undefined'));
     assert.deepEqual(B.tryFilmCall(resumed,clip.index,p.id),trial);
     assert(!JSON.stringify(trial).includes('rng'));
   }
   assert.equal(B.tryFilmCall(b,clip.index,play),null);
   assert.equal(B.tryFilmCall(b,-1,available[0]),null);
   assert.equal(B.tryFilmCall(b,clip.index,'constructor'),null);
   assert.equal(B.save(b),checkpoint,'a trial cannot spend Command or change upcoming draws');
   for(const key of ['game','box','players','workload','log','pending','hands','rng','piles','tend','telemetry']){
     assert.deepEqual(b[key],before[key],key);
   }
   assert.deepEqual(B.filmClips(before),[]);
 });
}
test('a full game keeps the latest decision and at most four earlier clips, with archival practice available',()=>{
 const b=game();let count=0;
 for(let i=0;b.pending&&i<250;i++){
   const req=b.pending;
   if(req.kind!=='snap'){B.submit(b,req.kind==='fourth'?{choice:req.recommended}:{type:'auto'});continue}
   const choices=affordable(req),n=b.log.length;
   if(choices.length<2){B.submit(b,{type:'auto'});continue}
   B.submit(b,{type:'call',play:choices[i%choices.length],tactics:[],coachingReview:{}});
   const entries=B.filmClips(b),e=b.log[n];
   if(e?.type==='snap'&&!e.penalty&&e.userCalled){
     count++;assert.equal(entries[0].index,n);
   }
   if(e?.penalty)assert(!entries.some(c=>c.index===n));
   assert(entries.length<=5);
 }
 assert.equal(b.game.status,'final');assert.ok(count>30);
 const clips=B.filmClips(b);assert.equal(clips.length,5);assert.equal(new Set(clips.map(c=>c.index)).size,5);
 const saved=B.save(b),tp=B.callFilm(b).turningPoints;
 assert.equal(tp.length,5);assert(tp.some(t=>t.practice?.length));
 assert.ok(JSON.stringify(b.filmReel).length<30000);
 assert.equal(B.save(b),saved);
});
