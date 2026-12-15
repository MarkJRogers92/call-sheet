const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('../tools/harness');

// v0.14.1: Program Lab's season-by-season chart, drawn from the tenure records the game already keeps.
async function setup(seed){
 const e=loadEngine({seed});e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
 return e;
}
const tenureWith=(u,seasons)=>{u.tenure={startYear:2027,school:'Chicago Metropolitan',seasons,ended:null,closed:false}};
const row=(year,w,expected,after,extra={})=>({year,w,l:12-w,expected,after,champ:false,confChamp:false,...extra});

test('the trend chart waits for two seasons',async()=>{
 const e=await setup(9951),u=e.universe;
 tenureWith(u,[]);
 assert.match(e.programTrendsHTML(),/Complete two seasons to see the trend\./);
 tenureWith(u,[row(2027,8,8,60)]);
 assert.match(e.programTrendsHTML(),/Complete two seasons/);
 assert.doesNotMatch(e.programTrendsHTML(),/<svg/);
});

test('the trend chart draws wins, expectation and confidence with an accessible summary',async()=>{
 const e=await setup(9952),u=e.universe;
 tenureWith(u,[row(2027,6,8,48),row(2028,9,8,62,{confChamp:true}),row(2029,12,9,80,{champ:true})]);
 const html=e.programTrendsHTML();
 assert.equal((html.match(/class="trend-bar/g)||[]).length,3,'one bar per season');
 assert.equal((html.match(/class="trend-exp"/g)||[]).length,3,'one expectation marker per season');
 assert.equal((html.match(/class="trend-dot"/g)||[]).length,3,'one confidence point per season');
 assert.match(html,/trend-bar is-conf/,'a conference title is marked');
 assert.match(html,/trend-bar is-champ/,'a national title is marked');
 assert.match(html,/aria-label="Wins by season: 2027 6 \(expected 8\), 2028 9 \(expected 8\), 2029 12 \(expected 9\)\."/);
 assert.match(html,/2028: administration confidence 62/,'each point has a tooltip');
});

test('only the last ten seasons are drawn, and out-of-range values stay inside the chart',async()=>{
 const e=await setup(9953),u=e.universe;
 tenureWith(u,Array.from({length:14},(_,i)=>row(2027+i,i%13,8,i%2?120:-10)));
 const html=e.programTrendsHTML();
 assert.equal((html.match(/class="trend-bar/g)||[]).length,10);
 assert.doesNotMatch(html,/NaN|undefined|Infinity/);
 const ys=[...html.matchAll(/class="trend-dot" cx="[\d.]+" cy="([\d.-]+)"/g)].map(m=>Number(m[1]));
 assert.ok(ys.every(y=>y>=0&&y<=130),'confidence points are clamped into the chart');
});

test('postseason win totals retain their proportions above twelve wins',async()=>{
 const e=await setup(9954);
 tenureWith(e.universe,[row(2027,12,8,60,{l:2}),row(2028,15,8,70,{l:0}),row(2029,17,10,80,{l:0,champ:true})]);
 const html=e.programTrendsHTML();
 const heights=[...html.matchAll(/class="trend-bar[^\"]*"[^>]*height="([\d.]+)"/g)].map(m=>Number(m[1]));
 assert.equal(heights.length,3);
 assert.ok(heights[0]<heights[1]&&heights[1]<heights[2],'12, 15 and 17 wins must have distinct increasing heights');
 assert.ok(Math.abs(heights[0]/heights[2]-12/17)<.002,'bar heights remain proportional to the win totals');
 assert.ok(heights.every(h=>h>=0&&h<=92),'all bars fit the chart');
});

test('pinned recruits roll into a staff-visible player baseline without changing other teams',()=>{
 const src=require('node:fs').readFileSync(require.resolve('../notebook.js'),'utf8');
 const context={};
 require('node:vm').runInNewContext(src.slice(0,src.indexOf('function notebookToggle(')),context);
 const r={id:'r2',name:'A Rookie',pos:'QB',interest:47.5,trueNow:95,upside:99};
 const p={id:'p3',name:r.name,pos:'QB',perceived:70.2,trueNow:95};
 const t={notebook:[context.notebookEntry('recruit',r,2027,1)]},other={};
 assert.equal(context.notebookChange(t.notebook[0],{...r,interest:52}).delta,4);
 assert.equal(context.notebookChange(t.notebook[0],null),null);
 assert.equal(context.notebookFollowing(t,'recruit',{...r,name:'A different recruit'}),false);
 context.notebookEnrollment(other,r,p,2027,14);
 assert.deepEqual(other,{});
 context.notebookEnrollment(t,r,p,2027,14);
 const saved=JSON.parse(JSON.stringify(t));
 assert.ok(context.notebookFollowing(saved,'player',p));
 assert.equal(context.notebookFollowing(saved,'recruit',r),false);
 assert.equal(saved.notebook[0].baseline,70);
 assert.equal(context.notebookChange(saved.notebook[0],{...p,perceived:68}).delta,-2);
 assert.doesNotMatch(JSON.stringify(saved),/trueNow|upside|95|99/);
 assert.equal(context.notebookHighlight([{pin:saved.notebook[0],p}]),'');
 assert.equal(context.notebookHighlight([{pin:saved.notebook[0],p:{...p,perceived:72}}]),'A Rookie · staff grade +2 since pinning');
});

test('signing day links a pinned prospect to the enrolled roster ID exactly once',async()=>{
 const e=loadEngine({seed:20046,fullRuntime:true});
 e.setUserTeam('Chicago Metropolitan');await e.loadSchools();e.initUniverse();
 const u=e.universe,t=u.teams.find(team=>team.name==='Chicago Metropolitan'),r=u.recruits[0];
 t.notebook=[{kind:'recruit',id:r.id,name:r.name,pos:r.pos,year:u.year,week:1,baseline:r.interest}];
 r.committed=t.name;u.phase='complete';
 e.offseasonEnrollment();
 const pin=t.notebook[0],p=t.roster.find(player=>player.id===pin.id);
 assert.ok(p);
 assert.equal(pin.kind,'player');
 assert.equal(p.name,r.name);
 assert.equal(pin.baseline,Math.round(p.perceived));
 e.offseasonEnrollment();
 assert.deepEqual(t.notebook,[pin]);
});
