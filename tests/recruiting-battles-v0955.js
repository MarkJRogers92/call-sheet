const {test}=require('node:test');const assert=require('node:assert/strict');const {makeRecruitingBattleSystem}=require('../recruiting-battles');
test('priority push is limited to three recruits per week and expires with the week',()=>{const s=makeRecruitingBattleSystem(),t={id:1,name:'A'},u={year:2027,week:3,phase:'regular',recruits:[]};for(let i=0;i<4;i++)u.recruits.push({id:`R${i}`,targeted:true,recruitingFocus:{}});for(let i=0;i<3;i++)assert.equal(s.toggleFocus(u.recruits[i],t,u,3).ok,true);const blocked=s.toggleFocus(u.recruits[3],t,u,3);assert.equal(blocked.ok,false);assert.equal(s.focusCount(u.recruits,t,u),3);u.week=4;assert.equal(s.focusCount(u.recruits,t,u),0);assert.equal(s.focusBoost(u.recruits[0],t,u),0)});
test('priority push rejects recruits committed elsewhere',()=>{const s=makeRecruitingBattleSystem(),t={id:1,name:'A'},u={year:2027,week:3,phase:'regular',recruits:[]},r={id:'R',name:'Target',targeted:true,committed:'B',recruitingFocus:{}};u.recruits=[r];const out=s.toggleFocus(r,t,u,3);assert.equal(out.ok,false);assert.match(out.reason,/committed elsewhere/)});
test('race summary reports user rank and gap without hidden ratings',()=>{const s=makeRecruitingBattleSystem(),rows=[{t:{id:2,name:'B'},score:90},{t:{id:1,name:'A'},score:87},{t:{id:3,name:'C'},score:70}],r=s.raceSummary(rows,1);assert.equal(r.rank,2);assert.equal(r.gap,-3);assert.match(r.label,/Neck-and-neck/)});
test('rivalryRecruitNudge fires only when both rivals contend and rival watch renders Recruiting H2H',()=>{
 const s=makeRecruitingBattleSystem();
 const t={id:1,name:'Alpha',rivalry:{rivalId:2,series:{lastResult:'W',streak:2}}};
 const rival={id:2,name:'Beta',rivalry:{rivalId:1,series:{lastResult:'L',streak:-2}}};
 const r={id:'R1',name:'Star WR',pos:'WR',stars:4,committed:null,targeted:true,funnel:{top5:['Alpha','Beta']}};
 const nudge=s.rivalryRecruitNudge(t,r,[t,rival],1);
 assert.equal(nudge.bonus,1.5);
 assert.equal(nudge.label,'Rivalry win over Beta');
 assert.equal(s.rivalryRecruitNudge(t,{...r,funnel:{top5:['Alpha']}},[t,rival],1),null);
 const rw=require('../rival-watch');
 const html=rw.cardHTML({year:2027,rival:{team:{id:2,name:'Beta',w:5,l:2},coach:{name:'Coach B',recruiting:70,playCall:70,development:70,evaluation:70},series:{w:1,l:0,streak:1,recruitWins:2,recruitLosses:1,lastRecruitWin:{year:2027,name:'Star WR',pos:'WR',stars:4,won:true}},racesLed:[]}});
 assert.match(html,/Recruiting H2H.*2-1/);
 assert.match(html,/You beat them for WR Star WR/);
});
