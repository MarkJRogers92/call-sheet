'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {IDBFactory,IDBObjectStore}=require('fake-indexeddb');
const {create,SLOT_IDS,IRONMAN_SLOT}=require('../storage.js');
const snapshot=(step,id='a'.repeat(32))=>({version:'0.53.0',userTeam:'Frost Bay',savedAt:'2027-09-02',
 universe:{teams:[{id:1,name:'Frost Bay'}],year:2027,week:1,...(step!==undefined?{ironman:{id,version:1,step}}:{})}});
function fixture(){
 const indexedDB=new IDBFactory(),open=slot=>create({indexedDB,slot});
 return {ordinary:open('main'),iron:open(IRONMAN_SLOT),other:open(IRONMAN_SLOT)};
}
test('Ironman is an explicit isolated fourth slot with no rename, branches or foreign stamps',async()=>{
 const {ordinary,iron}=fixture();
 assert.deepEqual(SLOT_IDS,['main','dynasty-2','dynasty-3']);
 const saved=await ordinary.save(snapshot(),{gameAdditions:[{id:'ordinary-game'}]});
 assert.equal((await iron.listSlots()).length,3);
 assert.deepEqual((await ordinary.listSlots({includeIronman:true}))[3],{slot:'ironman',label:'Ironman',empty:true});
 for(const d of [snapshot(),snapshot(0),snapshot(2),snapshot(1,'bad'),snapshot(1.1)])await assert.rejects(iron.save(d),/Ironman/);
 const malformed=snapshot(1);malformed.universe.ironman.extra=1;
 await assert.rejects(iron.save(malformed),/Ironman/);
 await assert.rejects(ordinary.save(snapshot(1)),/Ironman/);
 await assert.rejects(ordinary.save(snapshot(),{replaceIronman:true}),/Ironman/);
 await assert.rejects(iron.rename('Slot 1'),/cannot be renamed/);
 const first=await iron.save(snapshot(1),{additions:[{id:'alum'}]});
 assert.equal(first.meta.ironmanStep,1);assert.equal(first.meta.ironmanId,'a'.repeat(32));
 assert.deepEqual((await ordinary.listSlots({includeIronman:true}))[3],first.meta);
 await assert.rejects(iron.save(snapshot(1)),/Ironman/);
 for(const d of [snapshot(1),snapshot(3),snapshot(2,'b'.repeat(32))])await assert.rejects(iron.save(d,{expectedRevision:first.revision}),/Ironman/);
 assert.equal((await ordinary.load()).revision,saved.revision);
 assert.deepEqual(await ordinary.readGames(saved.gameRef),[{id:'ordinary-game'}]);
 assert.deepEqual(await iron.readArchive(first.archiveRef),[{id:'alum'}]);
});
test('only one tab can win a concurrent start or continue, and typed replacement needs the current revision',async()=>{
 const {iron,other}=fixture();
 const onlyWinner=async work=>{
  const outcomes=await Promise.allSettled([work(iron,1),work(other,2)]);
  assert.deepEqual(outcomes.map(s=>s.status).sort(),['fulfilled','rejected']);
  assert.match(outcomes.find(s=>s.reason).reason.message,/Ironman/);
  return outcomes.find(s=>s.value).value;
 };
 const first=await onlyWinner((store,i)=>store.save(snapshot(1),{additions:[{id:'a'+i}]}));
 const options={expectedRevision:first.revision,archiveRef:first.archiveRef,gameRef:first.gameRef};
 const second=await onlyWinner((store,i)=>store.save(snapshot(2),{...options,gameAdditions:[{id:'g'+i}]}));
 assert.equal((await iron.readGames(second.gameRef)).length,1);
 assert.equal(second.archiveRef.id,first.archiveRef.id);
 const next=snapshot(1,'b'.repeat(32)),replace={replaceIronman:true,expectedRevision:second.revision};
 for(const bad of [{...replace,replaceIronman:'yes'},{...replace,replaceIronman:false},{...replace,expectedRevision:first.revision},{...replace,archiveRef:first.archiveRef}]){
  await assert.rejects(other.save(next,bad),/Ironman/);
 }
 await assert.rejects(iron.save(snapshot(1),replace),/Ironman/);
 const fresh=await iron.save(next,replace);
 assert.equal(fresh.meta.ironmanStep,1);assert.equal(fresh.meta.ironmanId,next.universe.ironman.id);
 await assert.rejects(other.readArchive(first.archiveRef),/replaced|changed/);
 await assert.rejects(other.readGames(second.gameRef),/replaced|changed/);
 await assert.rejects(other.save(snapshot(3),{expectedRevision:second.revision}),/Ironman/);
 assert.equal((await iron.load()).revision,fresh.revision);
});
test('failed checkpoint commits neither future state nor history and retries the same step',async()=>{
 const {iron}=fixture(),first=await iron.save(snapshot(1),{gameAdditions:[{id:'played'}]});
 const options={expectedRevision:first.revision,archiveRef:first.archiveRef,gameRef:first.gameRef,gameAdditions:[{id:'new'}]};
 const original=IDBObjectStore.prototype.put;
 try{
  IDBObjectStore.prototype.put=function(...args){if(this.name==='meta')throw new Error('Quota exhausted');return original.apply(this,args)};
  await assert.rejects(iron.save(snapshot(2),options),/Quota/);
 }finally{IDBObjectStore.prototype.put=original}
 assert.deepEqual((await iron.load()).universe.ironman,snapshot(1).universe.ironman);
 assert.deepEqual(await iron.readGames(first.gameRef),[{id:'played'}]);
 assert.equal((await iron.listSlots({includeIronman:true}))[3].ironmanStep,1);
 const retry=await iron.save(snapshot(2),options);
 assert.deepEqual(await iron.readGames(retry.gameRef),[{id:'played'},{id:'new'}]);
});

test('missing chunk refs cannot clear Ironman history, but a full offseason compaction can rewrite every game',async()=>{
 const {iron}=fixture(),first=await iron.save(snapshot(1),{additions:[{id:'alumnus'}],gameAdditions:[{id:'a'},{id:'b'}]});
 const opts={expectedRevision:first.revision,archiveRef:first.archiveRef};
 await assert.rejects(iron.save(snapshot(2),{...opts,archiveRef:null,gameRef:first.gameRef}),/archived careers/);
 await assert.rejects(iron.save(snapshot(2),opts),/archived games/);
 await assert.rejects(iron.save(snapshot(2),{...opts,rewriteGames:true,gameAdditions:[{id:'b'}]}),/archived games/);
 const compact=await iron.save(snapshot(2),{...opts,rewriteGames:true,gameAdditions:[{id:'a',slim:true},{id:'b'}]});
 assert.deepEqual(await iron.readGames(compact.gameRef),[{id:'a',slim:true},{id:'b'}]);
 assert.deepEqual(await iron.readArchive(compact.archiveRef),[{id:'alumnus'}]);
});
