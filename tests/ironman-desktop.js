'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const {test, beforeEach, afterEach} = require('node:test');
const {createDesktopStorage, SLOT_IDS} = require('../desktop/storage.js');

let root;
let store;

const runId = n => n.toString(16).padStart(32, '0');
const stamp = (n, step) => ({version: 1, id: runId(n), step});
const snap = (ironman, year = 2028) => {
  const universe = {year, week: 1, phase: 'regular', teams: [{id: 1, name: 'Chicago Metropolitan', w: 0, l: 0}]};
  if (ironman !== undefined) universe.ironman = ironman;
  return {version: '0.11.9', savedAt: '2026-09-08T00:00:00.000Z', userTeam: 'Chicago Metropolitan', universe};
};
const rows = (prefix, count) => Array.from({length: count}, (_, i) => ({id: `${prefix}-${i}`}));
const saveIron = (snapshot, options) => store.save({slot: 'ironman', snapshot, options});

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'dynasty-lab-ironman-desktop-'));
  store = createDesktopStorage({rootDir: root});
});

afterEach(async () => {
  await fs.rm(root, {recursive: true, force: true});
});

test('default listing keeps three ordinary slots and includeIronman adds a fourth', async () => {
  assert.deepEqual(SLOT_IDS, ['main', 'dynasty-2', 'dynasty-3']);
  assert.deepEqual((await store.listSlots()).map(row => row.slot), SLOT_IDS);
  assert.deepEqual((await store.listSlots({})).map(row => row.slot), SLOT_IDS);
  assert.deepEqual((await store.listSlots({includeIronman: false})).map(row => row.slot), SLOT_IDS);
  const all = await store.listSlots({includeIronman: true});
  assert.deepEqual(all.map(row => row.slot), [...SLOT_IDS, 'ironman']);
  assert.equal(all[3].label, 'Ironman');
  assert.equal(all[3].empty, true);
});

test('ordinary slots reject the stamp and the ironman slot requires a valid one', async () => {
  await assert.rejects(() => store.save({slot: 'main', snapshot: snap(stamp(1, 1))}), /only allowed/);
  await assert.rejects(() => store.save({slot: 'dynasty-2', snapshot: snap({bad: true})}), /only allowed/);
  const bad = [
    undefined, null, {}, [],
    {version: 1, id: runId(1).toUpperCase().replace(/0/g, 'A'), step: 1},
    {version: 1, id: 'abc', step: 1},
    {version: 1, id: runId(1), step: 0},
    {version: 1, id: runId(1), step: 1.5},
    {version: 1, id: runId(1), step: 2 ** 53},
    {version: 2, id: runId(1), step: 1},
    {version: 1, id: runId(1), step: 1, extra: true},
  ];
  for (const value of bad)
    await assert.rejects(() => saveIron(snap(value)), /Ironman stamp/);
  const listed = await store.listSlots({includeIronman: true});
  assert.equal(listed[3].empty, true);
  assert.equal(listed[0].empty, true);
});

test('the first ironman save must be step 1 with no revision and no refs', async () => {
  await assert.rejects(() => saveIron(snap(stamp(1, 2))), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 1)), {expectedRevision: 'ghost'}), /Ironman/);
  const ref = {id: 'abc', count: 1, chunks: 1};
  await assert.rejects(() => saveIron(snap(stamp(1, 1)), {archiveRef: ref}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 1)), {gameRef: ref}), /Ironman/);
  assert.equal((await store.listSlots({includeIronman: true}))[3].empty, true);
  assert.equal(await store.load({slot: 'ironman'}), undefined);
  const first = await saveIron(snap(stamp(1, 1)), {additions: rows('c', 2)});
  assert.equal(first.meta.label, 'Ironman');
  assert.equal(first.meta.revision, first.revision);
  assert.equal(first.meta.ironmanId, runId(1));
  assert.equal(first.meta.ironmanStep, 1);
  const dirs = await fs.readdir(root);
  assert.ok(dirs.includes('Ironman'));
  assert.ok(!dirs.includes('Dynasty 1'));
});

test('a continuing run advances exactly one step with the exact revision', async () => {
  const first = await saveIron(snap(stamp(1, 1)), {additions: rows('c', 2), checkpointType: 'week'});
  const second = await saveIron(snap(stamp(1, 2), 2029), {
    expectedRevision: first.revision, archiveRef: first.archiveRef, additions: rows('d', 1),
  });
  assert.equal(second.meta.ironmanStep, 2);
  assert.equal(second.archiveRef.id, first.archiveRef.id);
  const base = {archiveRef: second.archiveRef};
  await assert.rejects(() => saveIron(snap(stamp(1, 3)), base), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 3)), {...base, expectedRevision: null}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 3)), {...base, expectedRevision: first.revision}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 2)), {...base, expectedRevision: second.revision}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 4)), {...base, expectedRevision: second.revision}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 1)), {...base, expectedRevision: second.revision}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 3)), {...base, expectedRevision: second.revision}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {...base, expectedRevision: second.revision}), /Ironman/);
  assert.equal((await store.load({slot: 'ironman'})).revision, second.revision);
  const third = await saveIron(snap(stamp(1, 3), 2030), {expectedRevision: second.revision, archiveRef: second.archiveRef});
  assert.equal(third.meta.ironmanStep, 3);
  const row = (await store.listSlots({includeIronman: true}))[3];
  assert.equal(row.slot, 'ironman');
  assert.equal(row.label, 'Ironman');
  assert.equal(row.revision, third.revision);
  assert.equal(row.ironmanId, runId(1));
  assert.equal(row.ironmanStep, 3);
  assert.equal(row.empty, false);
});

test('replacing a run needs the explicit flag, the current revision, a fresh id, step 1 and no refs', async () => {
  const first = await saveIron(snap(stamp(1, 1)), {additions: rows('c', 1), gameAdditions: rows('g', 1)});
  const second = await saveIron(snap(stamp(1, 2)), {
    expectedRevision: first.revision, archiveRef: first.archiveRef, gameRef: first.gameRef,
  });
  const rev = second.revision;
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {expectedRevision: rev}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {expectedRevision: rev, replaceIronman: 'yes'}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {replaceIronman: true}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {expectedRevision: first.revision, replaceIronman: true}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 1)), {expectedRevision: rev, replaceIronman: true}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 2)), {expectedRevision: rev, replaceIronman: true}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {expectedRevision: rev, replaceIronman: true, archiveRef: second.archiveRef}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(2, 1)), {expectedRevision: rev, replaceIronman: true, gameRef: second.gameRef}), /Ironman/);
  await assert.rejects(() => store.save({slot: 'main', snapshot: snap(), options: {replaceIronman: true}}), /Ironman/);
  assert.equal((await store.load({slot: 'ironman'})).revision, rev);

  const replaced = await saveIron(snap(stamp(2, 1)), {expectedRevision: rev, replaceIronman: true});
  assert.equal(replaced.meta.ironmanId, runId(2));
  assert.equal(replaced.meta.ironmanStep, 1);
  assert.notEqual(replaced.archiveRef.id, second.archiveRef.id);
  await assert.rejects(() => saveIron(snap(stamp(3, 1)), {expectedRevision: rev, replaceIronman: true}), /Ironman/);
  await assert.rejects(() => saveIron(snap(stamp(1, 3)), {expectedRevision: replaced.revision}), /Ironman/);
  const next = await saveIron(snap(stamp(2, 2)), {expectedRevision: replaced.revision});
  assert.equal(next.meta.ironmanId, runId(2));
  assert.equal(next.meta.ironmanStep, 2);
});

test('the ironman slot cannot be renamed and ordinary slots are untouched', async () => {
  await assert.rejects(() => store.rename({slot: 'ironman', label: 'Hardcore'}), /cannot be renamed/);
  const renamed = await store.rename({slot: 'main', label: 'Plain'});
  assert.equal(renamed.label, 'Plain');
  await saveIron(snap(stamp(1, 1)));
  assert.equal((await store.listSlots({includeIronman: true}))[3].label, 'Ironman');
  const saved = await store.save({slot: 'main', snapshot: snap()});
  assert.equal(saved.meta.ironmanId, undefined);
  assert.equal(saved.meta.revision, undefined);
});

test('preload forwards the includeIronman flag to the list-slots handler', () => {
  const calls = [];
  const exposed = {};
  const original = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'electron') {
      return {
        contextBridge: {exposeInMainWorld: (name, api) => { exposed[name] = api; }},
        ipcRenderer: {invoke: (channel, payload) => { calls.push([channel, payload]); return Promise.resolve([]); }},
      };
    }
    return original.call(this, request, ...rest);
  };
  const file = require.resolve('../desktop/preload.js');
  delete require.cache[file];
  try { require(file); }
  finally { Module._load = original; delete require.cache[file]; }
  exposed.DynastyDesktopStorage.listSlots({includeIronman: true});
  exposed.DynastyDesktopStorage.listSlots();
  assert.deepEqual(calls[0], ['dynasty-storage:list-slots', {includeIronman: true}]);
  assert.equal(calls[1][0], 'dynasty-storage:list-slots');
  assert.equal(calls[1][1], undefined);
});

test('a continuing checkpoint cannot drop histories and a replaced run never becomes a fallback', async () => {
  const first = await saveIron(snap(stamp(1, 1)), {additions: rows('p', 2), gameAdditions: rows('g', 2)});
  const opts = {expectedRevision: first.revision, archiveRef: first.archiveRef};
  await assert.rejects(saveIron(snap(stamp(1, 2)), {...opts, archiveRef: null, gameRef: first.gameRef}), /archived careers/);
  await assert.rejects(saveIron(snap(stamp(1, 2)), opts), /archived games/);
  await assert.rejects(saveIron(snap(stamp(1, 2)), {...opts, rewriteGames: true, gameAdditions: rows('g', 1)}), /archived games/);
  const compact = await saveIron(snap(stamp(1, 2)), {...opts, rewriteGames: true, gameAdditions: rows('g', 2)});
  assert.equal(compact.gameRef.count, 2);
  await saveIron(snap(stamp(2, 1)), {replaceIronman: true, expectedRevision: compact.revision});
  await fs.writeFile(path.join(root, 'Ironman', 'dynasty.json'), '{incomplete');
  await assert.rejects(store.load({slot: 'ironman'}), /damaged/);
  const row = (await store.listSlots({includeIronman: true}))[3];
  assert.ok(row.storageError && !row.empty);
});
