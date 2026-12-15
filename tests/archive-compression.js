'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory}=require('fake-indexeddb');
const {create,encodeArchiveChunk,decodeArchiveChunk}=require('../storage');
const row=i=>({id:'player-'+i,name:'Player '+i,seasonHistory:Array.from({length:12},(_,j)=>({year:2020+j,team:'Chicago Metropolitan',passingYards:i*3+j,awards:['Conference honor']}))});
const rows=()=>Array.from({length:128},(_,i)=>row(i));
const snapshot=()=>({version:'1.3.0',savedAt:'2026-12-15',userTeam:'Chicago Metropolitan',universe:{year:2030,teams:[]}});
async function dbOpen(factory){return new Promise((resolve,reject)=>{const r=factory.open('CallSheetDB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function read(db,store,key){return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).get(key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)})}
async function put(db,store,key,value){return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value,key);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)})}

test('cold chunks round-trip, retain legacy arrays, and reject damaged compressed bytes',async()=>{
 const original=rows(),packed=await encodeArchiveChunk(original);
 assert.equal(packed.codec,'gzip-json-v1');
 assert.ok(packed.bytes.byteLength < packed.rawBytes*.4,'repetitive history saves meaningful space');
 assert.deepEqual(await decodeArchiveChunk(packed),original);
 assert.deepEqual(await decodeArchiveChunk(original),original);
 const damaged={...packed,bytes:packed.bytes.slice(0)};new Uint8Array(damaged.bytes)[12]^=255;
 await assert.rejects(decodeArchiveChunk(damaged),/damaged/);
 await assert.rejects(decodeArchiveChunk({...packed,rawBytes:1}),/damaged/);
 await assert.rejects(decodeArchiveChunk({...packed,count:127}),/damaged/);
 await assert.rejects(decodeArchiveChunk({...packed,rawBytes:100000000}),/damaged/);
});

test('small and non-JSON values stay in structured-clone arrays',async()=>{
 assert.ok(Array.isArray(await encodeArchiveChunk([row(0)])));
 const original=rows();original[0].extra=undefined;
 assert.ok(Array.isArray(await encodeArchiveChunk(original)));
 original[0].extra=new Date();
 assert.ok(Array.isArray(await encodeArchiveChunk(original)));
 original[0].extra={toJSON(){return 'changed'}};
 assert.ok(Array.isArray(await encodeArchiveChunk(original)));
 delete original[0].extra;
 original[0].seasonHistory.extra='preserve this property';
 assert.ok(Array.isArray(await encodeArchiveChunk(original)));
 delete original[0].seasonHistory.extra;
 const compression=globalThis.CompressionStream;
 try{globalThis.CompressionStream=undefined;assert.ok(Array.isArray(await encodeArchiveChunk(rows())))}
 finally{globalThis.CompressionStream=compression}
});

test('mixed history remains lazy, atomic and revision protected across versions',async()=>{
 const indexedDB=new IDBFactory(),store=create({indexedDB}),original=rows();
 const first=await store.save(snapshot(),{additions:[row(999)],gameAdditions:[{id:'g1'}]});
 assert.equal((await store.load()).storageVersion,3);
 const second=await store.save(snapshot(),{expectedRevision:first.revision,archiveRef:first.archiveRef,gameRef:first.gameRef,additions:original});
 assert.equal((await store.load()).storageVersion,4);
 assert.ok(second.meta.archiveBytes<Buffer.byteLength(JSON.stringify(original))*.5);
 assert.deepEqual(await store.readArchive(first.archiveRef),[row(999)]);
 assert.deepEqual(await store.readArchive(second.archiveRef),[row(999),...original]);
 assert.deepEqual(await store.readGames(second.gameRef),[{id:'g1'}]);
 await assert.rejects(store.save(snapshot(),{expectedRevision:first.revision,archiveRef:first.archiveRef,gameRef:first.gameRef,additions:original}),/Another tab/);
 const third=await store.save(snapshot(),{expectedRevision:second.revision,archiveRef:second.archiveRef,gameRef:second.gameRef});
 assert.equal((await store.load()).storageVersion,4);
 assert.equal(third.meta.archiveBytes,second.meta.archiveBytes);
 assert.equal(third.meta.gameBytes,second.meta.gameBytes);
 const db=await dbOpen(indexedDB);
 try{
  const chunk=await read(db,'archives','main:1');assert.equal(chunk.codec,'gzip-json-v1');
  await put(db,'archives','main:1',{...chunk,count:1});
  await assert.rejects(store.readArchive(third.archiveRef),/damaged/);
  assert.deepEqual(await store.readGames(third.gameRef),[{id:'g1'}]);
 }finally{db.close()}
});

test('a pending save uses the original player and game lists for both chunks and counts',async()=>{
 const store=create({indexedDB:new IDBFactory()});
 const players=rows(),games=rows(),expectedPlayers=players.slice(),expectedGames=games.slice();
 const writing=store.save(snapshot(),{additions:players,gameAdditions:games});
 // The caller can reuse the outer arrays while the stream is still draining.
 players.pop();games.push(row(999));
 const saved=await writing;
 assert.equal(saved.archiveRef.count,expectedPlayers.length);
 assert.equal(saved.gameRef.count,expectedGames.length);
 assert.deepEqual(await store.readArchive(saved.archiveRef),expectedPlayers);
 assert.deepEqual(await store.readGames(saved.gameRef),expectedGames);
});
