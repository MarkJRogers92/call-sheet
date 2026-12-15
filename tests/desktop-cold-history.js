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
