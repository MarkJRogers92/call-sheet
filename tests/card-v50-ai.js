'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../forks/call-sheet/core/battle'),D=require('../forks/call-sheet/core/data'),R=require('../forks/call-sheet/core/resolver'),Ro=require('../forks/call-sheet/core/roster');
test('both coordinators finish a seeded game with legal plays, formations and tactics',()=>{
 const b=B.simulate({home:Ro.preset('ground'),away:Ro.preset('aerial'),seed:'v50-ai-legal'});
 assert.equal(b.game.status,'final');const snaps=b.log.filter(e=>e.type==='snap'&&!e.penalty);
 assert.ok(snaps.length>50);
 for(const e of snaps){
  const off=B.snapLineup(b,e,'off'),def=B.snapLineup(b,e,'def'),play=D.PLAYS[e.play],call=D.CALLS[e.call];
  assert.ok(play,`legal offensive call ${e.play}`);assert.ok(call,`legal defensive call ${e.call}`);
  assert.equal(new Set(Object.values(off).map(p=>p.id)).size,Object.keys(off).length,'no offensive player occupies two roles');
  assert.equal(R.playBlocked(play,off,e.sit),null,`${e.play} has eligible personnel`);
  assert.ok(e.offTactics.every(id=>D.TACTICS[id]?.side==='off'&&!D.TACTICS[id]?.info));
  assert.ok(e.defTactics.every(id=>D.TACTICS[id]?.side==='def'&&!D.TACTICS[id]?.info));
  for(const id of e.offTactics)assert.equal(R.tacticBlocked(D.TACTICS[id],play,off),null,`${id} fits ${e.play}`);
  for(const id of e.defTactics)assert.equal(R.signatureBlocked(D.TACTICS[id],def),null,`${id} fits the defense`);
 }
});
