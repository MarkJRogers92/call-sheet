'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {test, beforeEach, afterEach} = require('node:test');
const {createDesktopStorage, CHUNK_SIZE} = require('../desktop/storage.js');

let root, store;
const size = value => Buffer.byteLength(JSON.stringify(value));
const snapshot = (year = 2050, extra = {}) => ({
  version: '1.1', savedAt: '2026-12-15T00:00:00.000Z', userTeam: 'Example',
  universe: {year, week: 4, phase: 'regular', teams: [{id: 1, name: 'Example', w: 2, l: 1}], ...extra},
});
const rows = (kind, n) => Array.from({length: n}, (_, i) => ({
  id: kind + i, name: 'Zoë 🏈 ' + i, nested: {scores: [i, null, 3], label: '北'},
}));
const file = (slot, kind, id, index = 0) =>
  path.join(root, slot, kind, id, String(index).padStart(8, '0') + '.json');

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'callsheet-cold-history-'));
  store = createDesktopStorage({rootDir: root});
});
afterEach(async () => { await fs.rm(root, {recursive: true, force: true}); });

test('chunk accounting matches JSON byte sizes and restores exact plain rows', async () => {
  const careers = rows('P', CHUNK_SIZE * 2 + 5), games = rows('G', CHUNK_SIZE + 1);
  const snap = snapshot();
  const first = await store.save({slot: 'main', snapshot: snap, options: {additions: careers, gameAdditions: games}});
  assert.equal(first.meta.coreBytes, size(snap));
  assert.equal(first.meta.archiveBytes, size(careers));
  assert.equal(first.meta.gameBytes, size(games));
  const archiveFile = file('Dynasty 1', 'history', first.archiveRef.id);
  const original = await fs.readFile(archiveFile, 'utf8');
  assert.deepEqual(JSON.parse(original), careers.slice(0, CHUNK_SIZE));
  const extra = rows('extra', 3);
  const second = await store.save({slot: 'main', snapshot: snapshot(2051), options: {
    expectedRevision: first.revision, archiveRef: first.archiveRef, gameRef: first.gameRef, additions: extra,
  }});
  assert.equal(second.meta.archiveBytes, size(careers) + size(extra));
  assert.equal(await fs.readFile(archiveFile, 'utf8'), original);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: second.archiveRef}), [...careers, ...extra]);
  assert.deepEqual(await store.readGames({slot: 'main', ref: second.gameRef}), games);
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'Dynasty 1', 'dynasty.json'), 'utf8')).formatVersion, 1);
});

test('v2 and v3 plain chunks remain readable and inline archives stay out of the core size', async () => {
  const careers = rows('P', 130), games = rows('G', 2);
  const snap = snapshot(2050, {playerArchive: careers, gameArchive: games});
  const first = await store.save({slot: 'main', snapshot: snap, options: {additions: careers, gameAdditions: games}});
  assert.equal(first.meta.coreBytes, size(snapshot()));
  const dynasty = path.join(root, 'Dynasty 1', 'dynasty.json');
  const legacy = JSON.parse(await fs.readFile(dynasty, 'utf8'));
  legacy.core.storageVersion = 2;
  delete legacy.core.gameRef;
  await fs.writeFile(dynasty, JSON.stringify(legacy));
  const loaded = await store.load({slot: 'main'});
  assert.equal(loaded.storageVersion, 2);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: loaded.archiveRef}), careers);
  const upgraded = await store.save({slot: 'main', snapshot: snapshot(2051), options: {
    expectedRevision: loaded.revision, archiveRef: loaded.archiveRef, gameAdditions: games,
  }});
  assert.equal((await store.load({slot: 'main'})).storageVersion, 3);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: upgraded.archiveRef}), careers);
  assert.deepEqual(await store.readGames({slot: 'main', ref: upgraded.gameRef}), games);
});

test('failed commit and stale writer leave the previous checkpoint and its chunks intact', async () => {
  const careers = rows('P', 130), games = rows('G', 4);
  const first = await store.save({slot: 'main', snapshot: snapshot(), options: {additions: careers, gameAdditions: games}});
  let fail = true;
  const faulty = createDesktopStorage({rootDir: root, fsModule: {...fs, rename: async (from, to) => {
    if (fail && to.endsWith('/dynasty.json')) { fail = false; throw new Error('interrupted'); }
    return fs.rename(from, to);
  }}});
  const payload = {slot: 'main', snapshot: snapshot(2051), options: {
    expectedRevision: first.revision, archiveRef: first.archiveRef, gameRef: first.gameRef,
    additions: rows('new', 2), gameAdditions: rows('newG', 1),
  }};
  await assert.rejects(faulty.save(payload), /interrupted/);
  assert.equal((await store.load({slot: 'main'})).revision, first.revision);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: first.archiveRef}), careers);
  assert.deepEqual(await store.readGames({slot: 'main', ref: first.gameRef}), games);
  const next = await faulty.save(payload);
  await assert.rejects(store.save(payload), /another desktop save/i);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: next.archiveRef}), [...careers, ...payload.options.additions]);
});

test('Ironman still requires the next step and corrupt chunks fail closed', async () => {
  const stamp = step => ({version: 1, id: 'a'.repeat(32), step});
  const snap = snapshot(2050, {ironman: stamp(1)});
  const careers = rows('P', 130), games = rows('G', 130);
  const first = await store.save({slot: 'ironman', snapshot: snap, options: {additions: careers, gameAdditions: games}});
  await assert.rejects(store.save({slot: 'ironman', snapshot: snap, options: {
    expectedRevision: first.revision, archiveRef: first.archiveRef, gameRef: first.gameRef,
  }}), /Ironman/);
  const second = await store.save({slot: 'ironman', snapshot: snapshot(2050, {ironman: stamp(2)}), options: {
    expectedRevision: first.revision, archiveRef: first.archiveRef, gameRef: first.gameRef,
  }});
  assert.deepEqual(await store.readGames({slot: 'ironman', ref: second.gameRef}), games);
  await fs.writeFile(file('Ironman', 'games', second.gameRef.id), '{broken');
  await assert.rejects(store.readGames({slot: 'ironman', ref: second.gameRef}), /missing or damaged/i);
  assert.equal((await store.load({slot: 'ironman'})).revision, second.revision);
});

test('large repetitive history chunks compress to .json.gz, keep v3 readable, and reject corrupt gz or future versions', async () => {
  const small = rows('small', 3);
  const first = await store.save({slot: 'main', snapshot: snapshot(2050), options: {additions: small}});
  assert.equal((await store.load({slot: 'main'})).storageVersion, 3);

  const big = Array.from({length: CHUNK_SIZE}, (_, i) => ({
    id: `big-${i}`,
    name: `Player ${i}`,
    seasonHistory: Array.from({length: 10}, (_, y) => ({
      year: 2040 + y, team: 'Chicago Metropolitan', passingYards: i * 10 + y, awards: ['Conference honor'],
    })),
  }));
  const bigGames = Array.from({length: CHUNK_SIZE}, (_, i) => ({
    id: `G-big-${i}`,
    week: i % 12,
    home: {name: 'Chicago Metropolitan', score: 28},
    away: {name: 'Wisconsin Commonwealth', score: 21},
    drives: Array.from({length: 8}, (_, d) => ({drive: d + 1, yards: 35, result: 'TD', note: 'Repeated drive summary'})),
  }));
  const second = await store.save({slot: 'main', snapshot: snapshot(2051), options: {
    expectedRevision: first.revision, archiveRef: first.archiveRef, gameRef: first.gameRef,
    additions: big, gameAdditions: bigGames,
  }});
  assert.equal((await store.load({slot: 'main'})).storageVersion, 4);
  assert.ok(second.meta.archiveBytes < size(big) * 0.5, 'compressed archive saves >50% space');
  assert.ok(second.meta.gameBytes < size(bigGames) * 0.5, 'compressed games save >50% space');
  const gzArchive = file('Dynasty 1', 'history', second.archiveRef.id, 1) + '.gz';
  const gzGame = file('Dynasty 1', 'games', second.gameRef.id, 0) + '.gz';
  assert.ok((await fs.stat(gzArchive)).size > 0);
  assert.ok((await fs.stat(gzGame)).size > 0);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: second.archiveRef}), [...small, ...big]);
  assert.deepEqual(await store.readGames({slot: 'main', ref: second.gameRef}), bigGames);

  // Appending another small plain chunk keeps storageVersion 4 and preserves both formats.
  const tail = rows('tail', 2);
  const third = await store.save({slot: 'main', snapshot: snapshot(2052), options: {
    expectedRevision: second.revision, archiveRef: second.archiveRef, gameRef: second.gameRef, additions: tail,
  }});
  assert.equal((await store.load({slot: 'main'})).storageVersion, 4);
  assert.deepEqual(await store.readArchive({slot: 'main', ref: third.archiveRef}), [...small, ...big, ...tail]);

  // Replacing the slot and pruning old generations removes compressed directories too.
  for (let i = 0; i < 6; i++) {
    await store.save({slot: 'main', snapshot: snapshot(2060 + i), options: {additions: rows(`r${i}`, 1)}});
  }
  const historyDirs = await fs.readdir(path.join(root, 'Dynasty 1', 'history'));
  assert.ok(!historyDirs.includes(second.archiveRef.id), 'old compressed generation pruned once unreferenced');

  // Corrupt .json.gz fails closed.
  const corruptRun = await store.save({slot: 'dynasty-2', snapshot: snapshot(2055), options: {additions: big}});
  const corruptGz = file('Dynasty 2', 'history', corruptRun.archiveRef.id, 0) + '.gz';
  const rawGz = await fs.readFile(corruptGz);
  rawGz[rawGz.length - 1] ^= 0xff;
  await fs.writeFile(corruptGz, rawGz);
  await assert.rejects(store.readArchive({slot: 'dynasty-2', ref: corruptRun.archiveRef}), /missing or damaged/i);

  // Future storageVersion is rejected cleanly.
  const dynasty2Path = path.join(root, 'Dynasty 2', 'dynasty.json');
  const future = JSON.parse(await fs.readFile(dynasty2Path, 'utf8'));
  future.core.storageVersion = 5;
  await fs.writeFile(dynasty2Path, JSON.stringify(future));
  await assert.rejects(store.load({slot: 'dynasty-2'}), /newer game version/i);
});

test('unchanged archive sizes stay stable across empty, plain and compressed checkpoints', async () => {
  for (const additions of [[],rows('small',2),[{id:'big',text:'é'.repeat(20000)}]]) {
    const initial = await store.save({slot:'main', snapshot:snapshot(), options:{additions, gameAdditions:additions}});
    const next = await store.save({slot:'main', snapshot:snapshot(), options:{
      expectedRevision:initial.revision, archiveRef:initial.archiveRef, gameRef:initial.gameRef,
    }});
    for (const key of ['archiveBytes','gameBytes','approximateBytes']) {
      assert.equal(next.meta[key],initial.meta[key],key+' should not grow on an unchanged save');
    }
  }
});

test('a locked leftover from an interrupted append cannot shadow a compressed retry', async () => {
  const first = await store.save({slot:'main',snapshot:snapshot(),options:{additions:rows('base',1)}});
  const orphan = file('Dynasty 1','history',first.archiveRef.id,1);
  await fs.writeFile(orphan, JSON.stringify(rows('stale',1)));
  const faulty = createDesktopStorage({rootDir:root,fsModule:{...fs,unlink:async target=>{
    if (target===orphan) throw Object.assign(new Error('locked history'),{code:'EBUSY'});
    return fs.unlink(target);
  }}});
  const additions=[{id:'current',notes:'x'.repeat(20000)}];
  const payload={slot:'main',snapshot:snapshot(2051),options:{
    expectedRevision:first.revision,archiveRef:first.archiveRef,gameRef:first.gameRef,additions,
  }};
  await assert.rejects(faulty.save(payload),/locked history/);
  assert.equal((await store.load({slot:'main'})).revision,first.revision);
  const next=await store.save(payload);
  assert.deepEqual(await store.readArchive({slot:'main',ref:next.archiveRef}),[...rows('base',1),...additions]);
  await assert.rejects(fs.stat(orphan),{code:'ENOENT'});
});

test('newer desktop formats stay intact and are identified in the slot list even with a valid backup', async () => {
  await store.save({slot:'main',snapshot:snapshot()});
  await store.save({slot:'main',snapshot:snapshot(2051)});
  const target=path.join(root,'Dynasty 1','dynasty.json');
  const current=JSON.parse(await fs.readFile(target,'utf8'));
  for(const future of [{...current,core:{...current.core,storageVersion:5}},{...current,formatVersion:2}]){
    const encoded=JSON.stringify(future);
    await fs.writeFile(target,encoded);
    const row=(await store.listSlots()).find(s=>s.slot==='main');
    assert.match(row.storageError,/newer game version/);
    await assert.rejects(store.load({slot:'main'}),/newer game version/);
    await assert.rejects(store.save({slot:'main',snapshot:snapshot(2052)}),/newer game version/);
    assert.equal(await fs.readFile(target,'utf8'),encoded);
  }
});

test('compressed backups survive a failed backup listing during pruning', async () => {
  const games=[{id:'saved',description:'x'.repeat(18000)}];
  await store.save({slot:'main',snapshot:snapshot(),options:{gameAdditions:games}});
  const faulty=createDesktopStorage({rootDir:root,fsModule:{...fs,readdir:async (dir, opts)=>{
    if (path.basename(dir)==='backups') throw Object.assign(new Error('busy'),{code:'EBUSY'});
    return fs.readdir(dir,opts);
  }}});
  await faulty.save({slot:'main',snapshot:snapshot(2051),options:{gameAdditions:rows('new',1)}});
  await fs.writeFile(path.join(root,'Dynasty 1','dynasty.json'),'{bad');
  const restored=await store.load({slot:'main'});
  assert.equal(restored.universe.year,2050);
  assert.deepEqual(await store.readGames({slot:'main',ref:restored.gameRef}),games);
});

test('damaged current save does not allow an older backup to supersede a newer format', async () => {
  for(const year of [2050,2051,2052])await store.save({slot:'main',snapshot:snapshot(year)});
  const dir=path.join(root,'Dynasty 1','backups');
  for(const name of await fs.readdir(dir)){
    const target=path.join(dir,name);
    const backup=JSON.parse(await fs.readFile(target,'utf8'));
    if(backup.core.universe.year===2051){
      backup.core.storageVersion=5;
      await fs.writeFile(target,JSON.stringify(backup));
      await fs.utimes(target,2000000000,2000000000);
    }
  }
  const current=path.join(root,'Dynasty 1','dynasty.json');
  await fs.writeFile(current,'{bad');
  await assert.rejects(store.load({slot:'main'}),/newer game version/);
  assert.equal(await fs.readFile(current,'utf8'),'{bad');
});
