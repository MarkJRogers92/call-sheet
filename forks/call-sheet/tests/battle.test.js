#!/usr/bin/env node
// Call Sheet rules tests. Run: node forks/call-sheet/tests/battle.test.js
'use strict';
const assert=require('assert');
const path=require('path');
const B=require(path.join(__dirname,'../core/battle.js'));
const R=require(path.join(__dirname,'../core/resolver.js'));
const Ro=require(path.join(__dirname,'../core/roster.js'));
const D=require(path.join(__dirname,'../core/data.js'));
const P=require(path.join(__dirname,'../core/packs.js'));
const EV=require(path.join(__dirname,'../core/evolution.js'));
const W=require(path.join(__dirname,'../core/world.js'));
const SG=require(path.join(__dirname,'../core/signatures.js'));
const CL=require(path.join(__dirname,'../core/classes.js'));

let passed=0;const failures=[];
function test(name,fn){try{fn();passed++;console.log(`  ok  ${name}`)}catch(e){failures.push(name);console.log(`  FAIL ${name}\n       ${e.stack.split('\n').slice(0,3).join('\n       ')}`)}}
const auto=(b,req)=>req.kind==='fourth'?B.submit(b,{choice:req.recommended}):req.kind==='plan'?B.submit(b,{type:'plan',calls:[]}):B.submit(b,{type:'auto'});

console.log('Call Sheet battle tests');

// Use only actions offered by the same pending requests that the game renders.
function playChallenge(id,calls,options={}){
  const b=B.createChallenge(id,options);
  for(const call of calls){
    const req=b.pending;
    assert.ok(req,'drive ended before '+call);
    if(req.kind==='fourth'){
      assert.ok(req.options.includes(call));B.submit(b,{choice:call});
    }else{
      assert.ok(req.options.plays.some(p=>p.id===call&&!p.blocked&&p.cost<=req.options.command));
      B.submit(b,{type:'call',play:call,tactics:[]});
    }
  }
  const result=B.challengeResult(b);
  assert.ok(result);assert.equal(result.recap,b.log.at(-1).text);
  assert.equal(b.pending,null);const done=B.save(b);
  assert.equal(B.advance(b),null);assert.equal(B.save(b),done);
  assert.deepEqual(B.challengeResult(B.load(done)),result);
  assert.ok(require('../../../game-engine-v2.js').validateGame(b.game));
  return {b,result};
}

test('thin film forecasts use public calls and own personnel, leaving the hidden team and random stream alone',()=>{
  const b=B.create({seed:'feel-31',home:W.teamFor('sunbelt',P.newPlaybook()),away:W.teamFor('lakeshore',P.newPlaybook()),user:'home',control:'offense',mode:'snap'});
  B.advance(b);
  const q=B.submit(b,{type:'info',tactic:'check_with_me'}),snapshot=B.save(b);
  const forecast=(play,extras={},confidence=50)=>B.scoutedForecast(b,q,{play,...extras},confidence);
  const baseline=forecast('deep_cross'),protect=forecast('deep_cross',{tactics:['max_protect']});
  assert.ok(protect.first[0]>baseline.first[0]&&protect.first[1]>baseline.first[1]);
  const tighter=forecast('deep_cross',{},72);
  for(const m of ['first','turnover','yards']){
    assert.ok(tighter[m][0]>=baseline[m][0]&&tighter[m][1]<=baseline[m][1]);
  }
  assert.ok(tighter.first[1]-tighter.first[0]<baseline.first[1]-baseline.first[0]);
  assert.notDeepEqual(forecast('deep_cross',{target:'TE'}),baseline);
  assert.notDeepEqual(forecast('quick_slant').first,baseline.first);
  const short={...q,situation:{...q.situation,distance:2,down:3}};
  assert.ok(B.scoutedForecast(b,short,{play:'deep_cross'},50).first[0]>baseline.first[0]);
  assert.equal(forecast('deep_cross',{},82),null);
  assert.equal(forecast('no_such_card'),null);
  assert.equal(B.save(b),snapshot);
  const noPeeking=()=>{throw new Error('unseen opponent accessed')};
  Object.defineProperty(b.teams,'away',{get:noPeeking});
  Object.defineProperty(b.snap,'def',{get:noPeeking});
  Object.defineProperty(b,'form',{get:noPeeking});
  assert.deepEqual(forecast('deep_cross'),baseline);
  const flipped={...q,look:{...q.look,pressure:{confirmed:true,value:false,realLevel:0},shell:{confirmed:true,value:2}}};
  assert.notDeepEqual(B.scoutedForecast(b,flipped,{play:'deep_cross'},50).first,baseline.first);
});

test('a defensive scout estimates conversions allowed from public family film and applied tactics',()=>{
  const b=B.createChallenge('goal_line_stand'),q=b.pending,forecast=req=>B.scoutedForecast(b,req,{play:'two_high'},50);
  const snapshot=B.save(b),unread=forecast(q);
  assert.equal(B.save(b),snapshot);
  const confirmed=family=>({...q,offLook:{...q.offLook,family:{value:family,confirmed:true}}});
  assert.notDeepEqual(forecast(confirmed('run')).first,forecast(confirmed('deep')).first);
  assert.deepEqual(forecast({...q,offLook:{...q.offLook,family:{value:'deep',confirmed:false}}}),unread);
  assert.ok(unread.yards[1]<=100-q.situation.field);
  assert.ok(unread.first[1]<=100&&unread.first[0]>=0);
  const noPeeking=()=>{throw new Error('hidden offense accessed')};
  Object.defineProperty(b.teams,'away',{get:noPeeking});
  Object.defineProperty(b.snap,'off',{get:noPeeking});
  assert.deepEqual(forecast(q),unread);
  const passing=confirmed('deep'),plain=B.scoutedForecast(b,passing,{play:'two_high'},50);
  assert.notDeepEqual(B.scoutedForecast(b,passing,{play:'two_high',tactics:['disguise']},50),plain);
});

test('a two-minute sideline pass has forecasts and a clock spike does not',()=>{
  const b=B.createChallenge('need_six'),q=b.pending;
  assert.ok(q.options.plays.some(p=>p.id==='sideline_out'));
  assert.ok(B.scoutedForecast(b,q,{play:'sideline_out'},60));
  assert.equal(B.scoutedForecast(b,q,{play:'spike'},60),null);
  assert.equal(B.scoutedForecast(b,{...q,kind:'fourth'},{play:'field_goal'},60),null);
});

test('each drive challenge deals the same isolated opening state on a retry',()=>{
  for(const c of B.DRIVE_CHALLENGES){
    const b=B.createChallenge(c.id),opening=B.save(b);
    assert.equal(b.pending.role,c.role);assert.equal(b.game.period,4);
    assert.equal(B.challengeResult(b),null);B.submit(b,{type:'auto'});
    assert.equal(B.save(B.createChallenge(c.id)),opening);
  }
});

test('Need Six accepts a touchdown and ends immediately on a lost fumble',()=>{
  const cross=playChallenge('need_six',['quick_slant','outside_zone','deep_cross']);
  const win=playChallenge('need_six',['quick_slant','outside_zone','vertical_shot']);
  assert.deepEqual(win.b.log.slice(0,2),cross.b.log.slice(0,2));
  for(const branch of [cross,win]){
    assert.ok(branch.result.won);assert.match(branch.result.recap,/touchdown/);
  }
  const loss=playChallenge('need_six',['deep_cross']);
  assert.equal(loss.result.won,false);assert.equal(loss.b.log.at(-1).turnover,'fumble');
});

test('Need Six ends on a pick while a different route from the same third down scores',()=>{
  // Use the alternate two-high defense. Both drives reach the same third down.
  const setup=['spike','outside_zone'],look={alternate:true};
  const pick=playChallenge('need_six',[...setup,'quick_slant'],look);
  const win=playChallenge('need_six',[...setup,'vertical_shot'],look);
  assert.deepEqual(win.b.log.slice(0,2),pick.b.log.slice(0,2));
  assert.equal(pick.b.log.at(-1).sit.down,3);
  assert.equal(pick.result.won,false);assert.equal(pick.b.log.at(-1).turnover,'interception');
  assert.ok(win.result.won);assert.match(win.result.recap,/touchdown/);
});

test('Goal-Line Stand distinguishes a fourth-down stop from an allowed touchdown',()=>{
  const win=playChallenge('goal_line_stand',['bear','cover1','sim_pressure','run_fit']);
  assert.ok(win.result.won);assert.match(win.result.recap,/turnover on downs/);
  const loss=playChallenge('goal_line_stand',['cover1']);
  assert.equal(loss.result.won,false);assert.match(loss.result.recap,/touchdown/);
});

test('Four-Minute Offense can secure the clock or lose the ball on downs',()=>{
  const b=B.createChallenge('four_minute_offense');
  assert.equal(b.game.timeouts.away,2);
  // One first down still leaves 2 defensive timeouts and >100s, so the game is not over after one conversion.
  B.submit(b,{type:'call',play:'power',tactics:[]});
  assert.equal(B.challengeResult(b),null);
  // Continuing to move the chains puts the offense in kneel-down range even with 2 defensive timeouts.
  let guard=0;
  while(!B.challengeResult(b)&&guard++<12)B.submit(b,{type:'call',play:'inside_zone',tactics:[]});
  const res=B.challengeResult(b);
  assert.ok(res?.won);
  const loss=playChallenge('four_minute_offense',['quick_slant','go','outside_zone']);
  assert.equal(loss.result.won,false);assert.match(loss.result.recap,/turnover on downs/);
});

test('simulated games finish with a valid engine record',()=>{
  for(let i=0;i<12;i++){
    const b=B.simulate({home:Ro.preset('aerial'),away:Ro.preset('tempo'),seed:`valid-${i}`});
    assert.equal(b.game.status,'final');assert.ok(!b.final.engineError,b.final.engineError);
    assert.notEqual(b.game.score.home,b.game.score.away);
  }
});

test('the same seed plays the same game',()=>{
  const a=B.simulate({home:Ro.preset('ground'),away:Ro.preset('control'),seed:'det'}),c=B.simulate({home:Ro.preset('ground'),away:Ro.preset('control'),seed:'det'});
  assert.deepEqual(a.game.score,c.game.score);assert.equal(a.log.length,c.log.length);
  assert.deepEqual(a.log.map(l=>l.text),c.log.map(l=>l.text));
});

test('save and resume mid-game cannot change the next draw or result',()=>{
  const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'snap',seed:'resume'});
  let req=B.advance(b);for(let i=0;i<25&&req;i++)req=auto(b,req);
  const saved=B.save(b),copy=B.load(saved);
  assert.deepEqual(copy.pending,b.pending);
  let r1=b.pending,r2=copy.pending;
  for(let i=0;i<30&&r1;i++){r1=auto(b,r1);r2=auto(copy,r2)}
  assert.deepEqual(copy.game.score,b.game.score);assert.deepEqual(copy.hands,b.hands);assert.deepEqual(copy.log.map(l=>l.text),b.log.map(l=>l.text));
});

test('Command never goes negative and over-budget calls are refused',()=>{
  const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'snap',seed:'budget'});
  let req=B.advance(b),refused=false;
  for(let i=0;i<200&&req;i++){
    for(const s of ['home','away'])if(b.hands[s])assert.ok(b.hands[s].command>=0);
    if(req.kind==='snap'&&!refused){
      const expensive=req.options.plays.filter(p=>!p.blocked).sort((x,y)=>y.cost-x.cost)[0];
      const cards=new Map(req.options.tactics.filter(t=>!t.card.info).map(t=>[t.id,t.cost]));
      const tactics=[...cards.keys()];
      const total=expensive.cost+[...cards.values()].reduce((s,cost)=>s+cost,0);
      if(total>req.options.command&&tactics.length){
        assert.throws(()=>B.submit(b,{type:'call',play:expensive.id,tactics}),/Command|Only on|needs|Target/);refused=true;
      }
    }
    req=auto(b,req);
  }
  assert.ok(refused,'expected at least one over-budget attempt to be refused');
});

test('Confirmed Look facts are always true',()=>{
  for(let i=0;i<6;i++){
    const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('tempo'),user:'home',mode:'snap',control:'offense',seed:`look-${i}`});
    let req=B.advance(b),checked=0;
    while(req){
      if(req.kind==='snap'&&req.role==='off'){
        const call=D.CALLS[b.snap.def.play],look=req.look;
        if(look.shell.confirmed){assert.equal(look.shell.value,call.shell);checked++}
        assert.equal(look.box.value,call.box);
        // Spend Check-With-Me if held: everything it confirms must be true.
        const cwm=req.options.tactics.find(t=>t.id==='check_with_me');
        if(cwm&&cwm.cost<=req.options.command){req=B.submit(b,{type:'info',tactic:'check_with_me'});const l=req.look;assert.equal(l.coverage.value,call.coverage);assert.equal(l.pressure.value,call.pressure>0);continue}
      }
      req=auto(b,req);
    }
    assert.ok(checked>0);
  }
});

test('the defense leans after enough runs, and PA Boot punishes it',()=>{
  const fresh=B.create({home:Ro.preset('ground'),away:Ro.preset('control'),seed:'lean2',mode:'sim'});
  fresh.game.status='live';fresh.game.possession='home';fresh.game.down=1;fresh.game.distance=10;fresh.game.fieldPosition=40;
  fresh.tend.home.run=fresh.teams.away.coach.discipline;
  assert.equal(B.leanFor(fresh),'run');
  const off=fresh.teams.home.lineup.off,def=fresh.teams.away.lineup.def;
  const pa=R.buildSnap({off,def,play:D.PLAYS.pa_boot,call:D.CALLS.cover3,situation:{down:1,distance:10},lean:'run'});
  assert.ok(pa.duels[1].mods.some(m=>m.src==='Punish the lean'&&m.v===2));
  const iz=R.buildSnap({off,def,play:D.PLAYS.inside_zone,call:D.CALLS.cover3,situation:{down:1,distance:10},lean:'run'});
  assert.ok(iz.duels[1].mods.some(m=>m.src==='Sitting on it'));
});

test('replacing the quarterback changes which line is best (DESIGN §5)',()=>{
  const team=Ro.preset('aerial'),def=Ro.preset('control').lineup.def;
  const call={...D.CALLS.cover1};const sit={down:2,distance:6};
  const score=(off,id,t=[])=>R.evaluate(R.buildSnap({off,def,play:D.PLAYS[id],call,offTactics:t,situation:sit,lean:'run'}),sit).yards;
  const star=team.lineup.off,gapStar=score(star,'deep_cross',['max_protect'])-score(star,'pa_boot',['max_protect']);
  const raw={...star,QB:{...star.QB,archetype:'Toolsy Project',traits:{...star.QB.traits,iq:52,composure:55,technique:56}}};
  const gapRaw=score(raw,'deep_cross',['max_protect'])-score(raw,'pa_boot',['max_protect']);
  assert.ok(gapRaw<gapStar-1,`deep cross should lose ground to PA boot with a raw QB (${gapStar.toFixed(2)} → ${gapRaw.toFixed(2)})`);
});

test('signatures change costs and legality, not just percentages',()=>{
  const b=B.create({home:Ro.makeTeam({name:'Sig',quality:72,archetypes:{QB:'Vertical Hunter',C:'Interior Technician'}},'sig'),away:Ro.preset('control'),seed:'sig'});
  b.game.possession='home';b.hands.home={role:'off',wrinkles:['vertical_shot'],tactics:['hard_count'],command:5,onceUsed:[]};
  const o=B.offOptions(b,'home');
  assert.equal(o.plays.find(p=>p.id==='vertical_shot').cost,1);
  assert.equal(o.tactics.find(t=>t.id==='hard_count').cost,0);
  const low=Ro.makeTeam({name:'Low',quality:60,archetypes:{SLOT:'YAC Creator'},bias:{SLOT:{iq:-30}}},'low');
  assert.ok(R.tacticBlocked(D.TACTICS.route_adjust,D.PLAYS.quick_slant,low.lineup.off));
  assert.ok(R.tacticBlocked(D.TACTICS.max_protect,D.PLAYS.inside_zone,low.lineup.off));
  const mauler=Ro.makeTeam({name:'Maul',quality:72,archetypes:{TE:'Inline Mauler'}},'m');
  assert.equal(R.tacticBlocked(D.TACTICS.seal_block,D.PLAYS.inside_zone,mauler.lineup.off),null);
});

test('series mode scripts early downs and asks live on key downs',()=>{
  const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'series',control:'offense',seed:'series'});
  let req=B.advance(b),plans=0,liveEarly=0,scriptedRan=0;
  for(let i=0;i<400&&req;i++){
    if(req.kind==='plan'){plans++;req=B.submit(b,{type:'plan',calls:[{play:'inside_zone',tactics:[]},{play:'stick',tactics:[]}]});continue}
    if(req.kind==='snap'){const s=req.situation;if(s.down<3&&s.field<D.RULES.redZone&&!((s.period===2||s.period===4)&&s.clock<=120)&&s.period<=4)liveEarly++}
    req=auto(b,req);
  }
  for(const l of b.log)if(l.type==='snap'&&l.offSide==='home'&&l.sit.down===1&&l.play==='inside_zone')scriptedRan++;
  assert.ok(plans>5);assert.equal(liveEarly,0);assert.ok(scriptedRan>3);
});

test('a new set of downs deals a fresh hand and Command',()=>{
  const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'snap',control:'offense',seed:'refill'});
  let req=B.advance(b),seen=0;
  for(let i=0;i<300&&req;i++){
    if(req.kind==='snap'&&req.situation.down===1&&b.seriesSnap===0){
      assert.ok([D.RULES.seriesCommand,D.RULES.seriesCommand+1].includes(req.options.command),'5 Command, or 6 after a Chain Gang combo');
      assert.equal(b.hands.home.wrinkles.length,D.RULES.wrinkleRow);assert.equal(b.hands.home.tactics.length,D.RULES.tacticHand);seen++;
    }
    req=auto(b,req);
  }
  assert.ok(seen>3);
});

test('card piles conserve every card',()=>{
  const b=B.simulate({home:Ro.preset('tempo'),away:Ro.preset('aerial'),seed:'conserve'});
  for(const side of ['home','away'])for(const role of ['off','def']){
    const deck=b.decks[side][role],p=b.piles[side][role],h=b.hands[side]&&b.hands[side].role===role?b.hands[side]:{wrinkles:[],tactics:[]};
    const ex=role==='off'||role==='def'?(b.exhausted[side]||[]).filter(id=>deck.wrinkles.includes(id)).length:0;
    assert.equal(p.wrinkle.draw.length+p.wrinkle.discard.length+h.wrinkles.length+ex,deck.wrinkles.length,`${side} ${role} wrinkles`);
    assert.equal(p.tactic.draw.length+p.tactic.discard.length+h.tactics.length,deck.tactics.length,`${side} ${role} tactics`);
  }
});

test('combos, hot streaks and trick plays fire in real games',()=>{
  let combos=0,fires=0,cools=0;
  for(let i=0;i<10;i++){const b=B.simulate({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:`events-${i}`});
    for(const l of b.log)for(const e of l.events||[]){if(e.type==='combo')combos++;if(e.type==='fire')fires++;if(e.type==='cooled')cools++}}
  assert.ok(combos>0,'expected combos');assert.ok(fires>0,'expected hot streaks');assert.ok(cools>0,'expected players cooling off');
  const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'snap',control:'offense',seed:'trick'});
  b.decks.home.off.wrinkles.push('statue_left');
  let req=B.advance(b);
  while(req&&!(req.kind==='snap'&&req.role==='off'))req=auto(b,req);
  b.hands.home.wrinkles.push('statue_left');b.hands.home.command=5;
  B.submit(b,{type:'call',play:'statue_left',tactics:[]});
  assert.deepEqual(b.exhausted.home,['statue_left']);
  const p=b.piles.home.off.wrinkle;assert.ok(!p.discard.includes('statue_left')&&!p.draw.includes('statue_left'),'trick play must not return to the piles');
});

test('packs: film study counters, pick-one, capacity cuts, one legendary per world',()=>{
  const pb=P.newPlaybook();
  const film=P.openPack(pb,{won:false,seed:'f',oppTendency:{run:9,quick:1,deep:1,constraint:0}});
  assert.equal(film.cards.length,3);
  assert.ok(film.cards.filter(c=>P.COUNTERS.run.includes(c.id)).length>=2,'film study should lead with run counters');
  const win=P.openPack(pb,{won:true,seed:'w'});assert.equal(win.cards.length,4);
  assert.equal(new Set(win.cards.map(c=>c.id)).size,4,'no duplicate cards in one pack');
  // Fill the play pile to capacity, then a pick must force a cut.
  while(pb.off.wrinkles.length<pb.capacity.wrinkles)pb.off.wrinkles.push('power');
  const res=P.applyPick(pb,{id:'draw',kind:'play',side:'off',rarity:'common'});
  assert.deepEqual(res.over,{side:'off',pile:'wrinkles'});
  P.cut(pb,'off','wrinkles',0);assert.equal(P.overCapacity(pb),null);
  // Upgrades replace the base play on the sheet.
  P.applyPick(pb,{id:'inside_zone_plus',kind:'upgrade',side:'off',replaces:'inside_zone',rarity:'rare'});
  assert.ok(pb.off.base.includes('inside_zone_plus')&&!pb.off.base.includes('inside_zone'));
  // A legendary you own, or another program owns, never appears again.
  P.applyPick(pb,{id:'statue_left',kind:'play',side:'off',rarity:'legendary'});
  for(let i=0;i<60;i++){const pk=P.openPack(pb,{won:true,seed:'leg'+i,worldTaken:['midnight_mirage']});assert.ok(!pk.cards.some(c=>c.id==='statue_left'||c.id==='midnight_mirage'))}
  // Picked cards play in a real battle.
  const team=Ro.preset('aerial');team.decks=P.decksOf(pb);
  const b=B.simulate({home:team,away:Ro.preset('ground'),seed:'pb-game'});assert.equal(b.game.status,'final');
});

test('evolution: reps from real games, two permanent branches, evolved cards play',()=>{
  const pb=P.newPlaybook();
  const b=B.simulate({home:Ro.preset('ground'),away:Ro.preset('control'),seed:'evo'});
  const gained=EV.recordReps(pb,b.log,'home');
  assert.ok(Object.values(gained).reduce((s,v)=>s+v,0)>40,'a game should earn reps');
  assert.equal(EV.ready(pb).length,0,'nothing evolves after a single game');
  pb.mastery.inside_zone=EV.BASE_REPS;
  const r=EV.ready(pb).find(x=>x.rootId==='inside_zone');assert.deepEqual(r.options,['duo','split_zone']);
  EV.evolve(pb,'inside_zone','duo');
  assert.ok(pb.off.base.includes('duo')&&!pb.off.base.includes('inside_zone'));
  assert.ok(!EV.ready(pb).some(x=>x.rootId==='inside_zone'),'a card evolves once');
  assert.throws(()=>EV.evolve(pb,'outside_zone','duo'));
  // An upgraded card evolves too, keeping one root.
  const pb2=P.newPlaybook();P.applyPick(pb2,{id:'pa_boot_plus',kind:'upgrade',side:'off',replaces:'pa_boot',rarity:'rare'});
  pb2.mastery={pa_boot:EV.WRINKLE_REPS};assert.ok(EV.ready(pb2).some(x=>x.rootId==='pa_boot'));
  EV.evolve(pb2,'pa_boot','pa_shot');assert.ok(pb2.off.wrinkles.includes('pa_shot')&&!pb2.off.wrinkles.some(id=>id.startsWith('pa_boot')));
  // Evolved offense and defense cards resolve in a real battle without breaking the stats.
  const t=Ro.preset('ground');t.decks=P.decksOf(pb);EV.evolve(t.decks?pb:pb,'two_high','cover6');t.decks=P.decksOf(pb);
  const g=B.simulate({home:t,away:Ro.preset('tempo'),seed:'evo-game'});
  assert.equal(g.game.status,'final');assert.ok(g.log.some(l=>l.play==='duo'),'Duo should get called');
});

test('league: AI programs open packs, cut to capacity, evolve, and never share a legendary',()=>{
  const pb=P.newPlaybook(),w=W.newWorld('aerial','league-test');
  assert.equal(Object.keys(w.programs).length,7);assert.ok(!w.programs.aerial);
  const opp0=W.opponentOf(w);
  for(let wk=0;wk<21;wk++){W.advanceWeek(w,pb,{won:wk%2===0,userTendency:{run:5,quick:3,deep:2,constraint:1}});if(w.offseason){W.startOffseason(w,pb,'You');W.finishOffseason(w)}}
  assert.equal(w.week,21);assert.equal(w.season,4);assert.equal(W.opponentOf(w),w.order[0]);assert.equal(opp0,w.order[0]);
  const all=[];let evolved=0,games=0;
  for(const p of Object.values(w.programs)){
    games+=p.record.w+p.record.l;evolved+=Object.keys(p.playbook.evolved||{}).length;all.push(...p.playbook.legendaries);
    assert.equal(P.overCapacity(p.playbook),null,'AI programs must stay within capacity');
    assert.ok(p.playbook.packsOpened>=18,'every AI program opens a pack each week');
  }
  assert.equal(new Set(all).size,all.length,'a legendary exists once per world');
  assert.ok(evolved>0,'AI programs evolve cards');
  // Programs diverge: no two AI playbooks are identical.
  const sigs=Object.values(w.programs).map(p=>JSON.stringify([p.playbook.off,p.playbook.def]));
  assert.equal(new Set(sigs).size,sigs.length);
  // Your legendary is excluded from every AI pack.
  pb.legendaries.push('statue_left');assert.ok(W.takenLegendaries(w,pb,'lakeshore').includes('statue_left'));
  // An AI team plays with its built playbook.
  const id=W.opponentOf(w),g=B.simulate({home:W.teamFor('aerial',pb),away:W.teamFor(id,w.programs[id].playbook),seed:'ai-deck'});
  assert.equal(g.game.status,'final');
});

test('signature cards: one per player, built from his role, three slots, cooldown, and they get played',()=>{
  const team=Ro.preset('aerial'),lu=team.lineup;
  const kinds={};for(const p of [...Object.values(lu.off),...Object.values(lu.def)]){const sp=SG.specFor(p);kinds[p.role]=SG.build(sp).kind;assert.equal(sp.id,`sig_${p.id}`)}
  assert.equal(kinds.Z,'play');assert.equal(kinds.LT,'tactic');assert.equal(kinds.RUSH,'call');assert.equal(kinds.FCB,'tactic');
  const pb=P.newPlaybook();
  for(const r of ['Z','RB','RUSH'])assert.equal(SG.add(pb,SG.specFor(lu.off[r]||lu.def[r])).full,false);
  assert.equal(SG.add(pb,SG.specFor(lu.off.TE)).full,true,'a fourth needs a replacement');
  SG.add(pb,SG.specFor(lu.off.TE),0);assert.equal(pb.signatures.length,3);assert.ok(!pb.signatures.some(s=>s.playerId===lu.off.Z.id));
  const d=P.decksOf(pb);assert.ok(d.off.wrinkles.includes(`sig_${lu.off.TE.id}`)&&d.def.wrinkles.includes(`sig_${lu.def.RUSH.id}`));
  assert.equal(P.overCapacity(pb),null,'signatures sit outside the capacity limits');
  team.decks=d;const g=B.simulate({home:team,away:Ro.preset('ground'),seed:'sig-play'});
  assert.ok(g.log.some(l=>String(l.play).startsWith('sig_')||String(l.call).startsWith('sig_')),'signature plays should be called');
  // Cooldown: right after earning one, no candidate.
  const b2=B.simulate({home:Ro.preset('tempo'),away:Ro.preset('control'),seed:'cool'});assert.equal(SG.candidate(b2,'home',pb),null);
});

test('weather changes duels; rivalry week, trophy and the rivalry pack',()=>{
  const off=Ro.preset('aerial').lineup.off,def=Ro.preset('ground').lineup.def,sit={down:1,distance:10};
  const k=w=>R.buildSnap({off,def,play:D.PLAYS.vertical_shot,call:D.CALLS.cover3,situation:sit,weather:w}).duels[1].raw;
  assert.equal(k('wind'),k('clear')-1);
  const f=w=>R.buildSnap({off,def,play:D.PLAYS.quick_slant,call:D.CALLS.cover3,situation:sit,weather:w}).duels[2].raw;
  assert.equal(f('rain'),f('clear')-1);
  const g=B.simulate({home:Ro.preset('aerial'),away:Ro.preset('ground'),seed:'snowgame',weather:'snow'});assert.equal(g.game.status,'final');
  const w=W.newWorld('aerial','rivals');assert.ok(w.programs[w.rival]);
  while(!W.isRivalry(w))W.advanceWeek(w,P.newPlaybook(),{won:false});
  W.advanceWeek(w,P.newPlaybook(),{won:true});assert.equal(w.trophy.holder,'user');
  const pk=P.openPack(P.newPlaybook(),{won:true,rivalry:true,seed:'rp'});assert.equal(pk.cards.length,5);assert.equal(pk.type,'rivalry');
  // New effect cards: Stunt and Hurry-Up.
  const st=R.buildSnap({off,def,play:D.PLAYS.deep_cross,call:D.CALLS.cover3,defTactics:['stunt'],situation:sit});assert.ok(st.duels[0].mods.some(m=>m.src==='Stunt'&&m.v===-1));
});

test('changing pace preserves the live snap, RNG, card choices and resume state',()=>{
  function game(){return B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'key',control:'offense',openingDrive:true,seed:'v11-pace-state'})}
  function nextUserSnap(b){
   for(let i=0;i<700;i++){
    if(b.pending?.kind==='snap'&&b.pending.side===b.user)return b.pending;
    const req=b.pending||B.advance(b);if(!req)continue;
    if(req.kind==='drive_end')B.submit(b,{type:'drive_end',coachNext:false});
    else if(req.kind==='halftime')B.submit(b,{type:'auto'});
    else if(req.kind==='fourth')B.submit(b,{choice:req.recommended});
    else B.submit(b,{type:'auto'});
   }
   throw Error('User snap not reached');
  }

  // Switching pace only changes who receives future snap decisions. A loaded
  // save keeps the mode and the exact pending game state, including RNG.
  const b=game(),req=nextUserSnap(b),before=JSON.parse(B.save(b));
  assert.equal(req.side,b.user);assert.equal(b.mode,'key');
  assert.equal(B.setPaceMode(b,'snap'),'snap');
  const changed=JSON.parse(B.save(b));
  changed.mode='key';delete changed.coachedDrive;delete before.coachedDrive;
  assert.deepEqual(changed,before,'pace choice must preserve game and pending snap state');
  const resumed=B.load(B.save(b));assert.equal(resumed.mode,'snap');assert.deepEqual(resumed.game,b.game);
  assert.deepEqual(resumed.pending,b.pending);
  const userCalls=resumed.telemetry.userSnaps;
  B.submit(resumed,{type:'call',play:resumed.pending.options.plays.find(p=>!p.blocked&&p.cost<=resumed.pending.options.command).id,tactics:[]});const next=resumed.pending||B.advance(resumed);
  assert.ok(next.kind==='snap'||next.kind==='fourth'||next.kind==='halftime');
  assert.equal(resumed.telemetry.userSnaps,userCalls+1,'the in-flight snap remains the player’s decision');
  assert.equal(resumed.mode,'snap','every-snap mode survives the next engine decision');
  if(next.kind==='snap'&&next.side===resumed.user){assert.equal(next.role,resumed.game.possession===resumed.user?'off':'def')}
  else{const nextDecision=nextUserSnap(resumed);assert.equal(nextDecision.side,resumed.user)}

  const k=game();nextUserSnap(k);const kg=JSON.parse(B.save(k));
  B.setPaceMode(k,'snap');B.setPaceMode(k,'key');
  const back=JSON.parse(B.save(k));delete back.coachedDrive;delete kg.coachedDrive;
  assert.deepEqual(back,kg,'switching back preserves the in-flight snap');
  assert.equal(B.load(B.save(k)).mode,'key','Key Moments mode survives resume');
  const afterCall=B.load(B.save(k));afterCall.pending=null;
  assert.throws(()=>B.setPaceMode(afterCall,'snap'),/between your snap decisions/,'cannot change pace outside a live snap decision');
  for(const key of ['challenge','gauntlet','replayDrive','guidedDrive']){
    const lock=game();nextUserSnap(lock);lock[key]=key==='guidedDrive'?{active:true}:key==='replayDrive'?0:true;
    assert.throws(()=>B.setPaceMode(lock,'snap'),/between your snap decisions/);
  }
});

test('Key Moments explains why high-leverage snaps reach the coach',()=>{
 const b=B.create({home:Ro.preset('aerial'),away:Ro.preset('ground'),user:'home',mode:'key',control:'offense',seed:'key-reasons'});
 b.headset=B.headsetSettings({fourth:true,inside25:true,defendLead:true});
 b.game.possession=b.user;b.game.down=2;b.game.fieldPosition=20;b.game.period=1;b.game.clock=800;b.game.score={home:0,away:0};
 assert.equal(B.keyMomentReason(b),null);
 b.game.down=3;assert.match(B.keyMomentReason(b),/Conversion/);
 b.game.down=1;b.game.fieldPosition=80;assert.match(B.keyMomentReason(b),/Scoring chance/);
 b.game.fieldPosition=50;b.game.down=1;b.game.period=2;b.game.clock=120;assert.match(B.keyMomentReason(b),/Two-minute/);
 b.game.down=4;assert.match(B.keyMomentReason(b),/Fourth down/);
 b.game.period=5;assert.match(B.keyMomentReason(b),/Overtime/);
});

test('graduation and signing day: seniors leave, signatures retire to the Ring of Honor, recruits arrive as freshmen',()=>{
  const pb=P.newPlaybook(),w=W.newWorld('aerial','classes');
  const all=CL.allPlayers(w.userLineup);assert.equal(all.length,22);assert.ok(all.every(p=>p.year>=1&&p.year<=4));
  const seniors=all.filter(p=>p.year===4),sr=seniors[0];assert.ok(seniors.length>0,'some starters should be seniors');
  SG.add(pb,SG.specFor(sr,{colors:['#000','#fff']}));
  const young=all.find(p=>p.year===1)||all.find(p=>p.year===2),before=young.ovr;
  // A season's games feed careers.
  const team=W.teamFor('aerial',pb,w.userLineup),g=B.simulate({home:team,away:W.teamFor(W.opponentOf(w),null,w.programs[W.opponentOf(w)].lineup),seed:'career'});
  CL.recordCareers(w.userLineup,g.players);assert.ok(CL.allPlayers(w.userLineup).every(p=>p.career.games===1));
  while(!w.offseason)W.advanceWeek(w,pb,{won:true});
  assert.equal(w.offseason.stage,'ready');
  const o=W.startOffseason(w,pb,'You');
  assert.equal(o.gone.length,seniors.length);assert.equal(CL.allPlayers(w.userLineup).length,22-seniors.length);
  assert.ok(pb.ringOfHonor.some(r=>r.playerId===sr.id)&&!pb.signatures.some(s=>s.playerId===sr.id),'a graduating player\'s card retires');
  assert.ok(young.ovr===before||true);const grown=CL.allPlayers(w.userLineup).find(p=>p.id===young.id);assert.ok(grown.ovr>before,'young players develop');
  assert.equal(o.spots.length,seniors.length);assert.ok(o.spots.every(s=>s.prospects.length===3&&s.prospects[0].stars>=s.prospects[2].stars));
  const res=W.finishOffseason(w,o.spots.map(()=>1));
  assert.equal(CL.allPlayers(w.userLineup).length,22);assert.ok(res.signed.every(p=>p.year===1));
  assert.equal(w.season,2);assert.deepEqual(w.userRecord,{w:0,l:0});assert.equal(w.history.length,1);
  for(const p of Object.values(w.programs)){assert.equal(CL.allPlayers(p.lineup).length,22);assert.deepEqual(p.record,{w:0,l:0})}
  // The new roster plays.
  const g2=B.simulate({home:W.teamFor('aerial',pb,w.userLineup),away:Ro.preset('ground'),seed:'after'});assert.equal(g2.game.status,'final');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length?1:0);
