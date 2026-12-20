'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {promisify} = require('node:util');

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

const CHUNK_SIZE = 128;
const STORAGE_VERSION = 4;
const FORMAT_VERSION = 1;
const MIN_CHUNK_BYTES = 16 * 1024;
const MAX_CHUNK_BYTES = 8 * 1024 * 1024;
const BACKUP_LIMIT = 5;
const MAX_JSON_BYTES = 256 * 1024 * 1024;
const MAX_CHUNKS = 4096;
const MAX_ROWS = CHUNK_SIZE * MAX_CHUNKS;
const TOO_LARGE_ERROR = 'This dynasty has grown past the 256 MB desktop save limit. Your previous save is safe; export a JSON backup to keep this progress.';
const STORAGE_ERROR = 'This desktop save is damaged. Use another slot or import a complete JSON backup.';
const SLOT_DIRS = Object.freeze({
  main: 'Dynasty 1',
  'dynasty-2': 'Dynasty 2',
  'dynasty-3': 'Dynasty 3',
});
const SLOT_IDS = Object.freeze(Object.keys(SLOT_DIRS));
const {IRONMAN_SLOT, checkStamp, checkTimelineWrite} = require('../storage.js');
const IRONMAN_DIR = 'Ironman';
const IRONMAN_LABEL = 'Ironman';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isPlainObject = value => isObject(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const defaultLabel = slot => slot === IRONMAN_SLOT ? IRONMAN_LABEL : `Dynasty ${SLOT_IDS.indexOf(slot) + 1}`;
const token = () => crypto.randomUUID().replace(/-/g, '');
const revisionOf = value => value ? (value.revision || `legacy:${value.savedAt || ''}`) : null;
const byteSize = value => Buffer.byteLength(JSON.stringify(value));

// A newer format is valid data. Never replace it with an older backup.
class NewerSaveError extends Error {
  constructor() { super('This desktop save needs a newer game version.'); }
}

function invalid(message) {
  throw new Error(message);
}

function validateSlot(slot) {
  if (typeof slot !== 'string' || (slot !== IRONMAN_SLOT && !Object.prototype.hasOwnProperty.call(SLOT_DIRS, slot)))
    invalid(`Invalid save slot "${slot}".`);
  return slot;
}

function validateLabel(label) {
  const clean = String(label || '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 40)
    invalid('Save slot names must be 1–40 characters.');
  return clean;
}

function validateRef(ref, label = 'archive') {
  if (!isPlainObject(ref)
    || typeof ref.id !== 'string' || !/^[A-Za-z0-9_-]{1,200}$/.test(ref.id)
    || !Number.isSafeInteger(ref.count) || ref.count < 0 || ref.count > MAX_ROWS
    || !Number.isSafeInteger(ref.chunks) || ref.chunks < 0 || ref.chunks > MAX_CHUNKS
    || ref.chunks > ref.count || (ref.count === 0) !== (ref.chunks === 0))
    invalid(`Invalid ${label} reference.`);
  return ref;
}

function validateChunkRows(rows, label, allowEmpty = false) {
  if (!Array.isArray(rows) || (!allowEmpty && !rows.length) || rows.length > CHUNK_SIZE
    || rows.some(row => !isPlainObject(row)
      || (label === 'Archived games' && (typeof row.id !== 'string' || !row.id))))
    invalid(`${label} are missing or damaged. Use a complete JSON backup.`);
}

function validateCore(core) {
  if (!isPlainObject(core)) invalid('Saved dynasty data is missing or damaged.');
  if (core.storageVersion !== 2 && core.storageVersion !== 3 && core.storageVersion !== STORAGE_VERSION)
    invalid('Saved dynasty data is missing or damaged.');
  if (!isPlainObject(core.universe)) invalid('Saved dynasty data is missing or damaged.');
  if (typeof core.userTeam !== 'string' || typeof core.version !== 'string'
    || typeof core.savedAt !== 'string') invalid('Saved dynasty data is missing or damaged.');
  if (!core.revision || typeof core.revision !== 'string')
    invalid('Saved dynasty data is missing or damaged.');
  validateRef(core.archiveRef, 'archive');
  if (core.storageVersion >= 3) validateRef(core.gameRef, 'game archive');
  return core;
}

function validateWrapper(wrapper, slot) {
  if (wrapper?.formatVersion > FORMAT_VERSION || wrapper?.core?.storageVersion > STORAGE_VERSION)
    throw new NewerSaveError();
  if (!isPlainObject(wrapper) || wrapper.formatVersion !== FORMAT_VERSION || wrapper.slot !== slot
    || !isPlainObject(wrapper.meta) || wrapper.meta.slot !== slot || wrapper.meta.empty !== false)
    invalid('Saved dynasty data is missing or damaged.');
  validateCore(wrapper.core);
  return wrapper;
}

function validateSnapshot(snapshot) {
  if (!isPlainObject(snapshot) || !isPlainObject(snapshot.universe)
    || typeof snapshot.userTeam !== 'string' || typeof snapshot.version !== 'string'
    || typeof snapshot.savedAt !== 'string')
    invalid('Saved dynasty data is missing or damaged.');
  let bytes;
  try { bytes = byteSize(snapshot); }
  catch (error) { invalid(`Saved dynasty data is not valid JSON: ${error.message}`); }
  // Reported on its own: the save is valid, it has simply outgrown the desktop limit (soak D3).
  if (bytes > MAX_JSON_BYTES) invalid(TOO_LARGE_ERROR);
  return bytes;
}

function validateOptions(options = {}) {
  if (!isPlainObject(options)) invalid('Invalid desktop save options.');
  if (options.replaceIronman !== undefined && typeof options.replaceIronman !== 'boolean')
    invalid('Invalid Ironman replacement flag.');
  if (options.expectedRevision !== null && options.expectedRevision !== undefined
    && typeof options.expectedRevision !== 'string') invalid('Invalid save revision.');
  if (options.archiveRef !== null && options.archiveRef !== undefined)
    validateRef(options.archiveRef, 'archive');
  if (options.gameRef !== null && options.gameRef !== undefined)
    validateRef(options.gameRef, 'game archive');
  if (options.checkpointType !== undefined && (typeof options.checkpointType !== 'string'
    || !/^[A-Za-z0-9_-]{1,40}$/.test(options.checkpointType))) invalid('Invalid checkpoint type.');
  for (const [name, value] of [['additions', options.additions], ['gameAdditions', options.gameAdditions]]) {
    if (value !== undefined && (!Array.isArray(value) || value.some(row => !isPlainObject(row))))
      invalid(`Invalid ${name}.`);
  }
  return options;
}

function sameRef(a, b) {
  return !!a && !!b && a.id === b.id && a.count === b.count && a.chunks === b.chunks;
}

function jsonText(value) {
  let text;
  try { text = JSON.stringify(value); } catch (error) { invalid(`Saved dynasty data is not valid JSON: ${error.message}`); }
  if (Buffer.byteLength(text) > MAX_JSON_BYTES) invalid(TOO_LARGE_ERROR);
  return text;
}

async function closeQuietly(handle) {
  try { await handle.close(); } catch {}
}

function createDesktopStorage({rootDir, fsModule = fs, cryptoModule = crypto, now = () => Date.now()} = {}) {
  if (typeof rootDir !== 'string' || !rootDir) invalid('Desktop storage requires a root directory.');
  const io = fsModule;
  const root = path.resolve(rootDir);
  const queues = new Map();
  let backupSequence = 0;
  const makeToken = () => cryptoModule.randomUUID().replace(/-/g, '');

  function slotInfo(slot) {
    validateSlot(slot);
    const dir = path.join(root, SLOT_DIRS[slot] || IRONMAN_DIR);
    return {
      slot,
      dir,
      dynasty: path.join(dir, 'dynasty.json'),
      slotMeta: path.join(dir, 'slot.json'),
      backups: path.join(dir, 'backups'),
      history: path.join(dir, 'history'),
      games: path.join(dir, 'games'),
    };
  }

  async function ensureDir(dir) {
    await io.mkdir(dir, {recursive: true});
  }

  async function syncDirectory(dir) {
    // Directory fsync is supported on Unix. It is best-effort because Windows
    // does not permit opening a directory through every Node release.
    let handle;
    try { handle = await io.open(dir, 'r'); await handle.sync(); }
    catch {}
    finally { if (handle) await closeQuietly(handle); }
  }

  async function atomicWrite(file, value) {
    const isBuffer = Buffer.isBuffer(value);
    const payload = isBuffer ? value : (typeof value === 'string' ? value : jsonText(value));
    const dir = path.dirname(file);
    await ensureDir(dir);
    const temporary = path.join(dir, `.${path.basename(file)}.tmp-${process.pid}-${makeToken()}`);
    let handle;
    try {
      handle = await io.open(temporary, 'wx', 0o600);
      if (isBuffer) await handle.writeFile(payload);
      else await handle.writeFile(payload, 'utf8');
      await handle.sync();
      await closeQuietly(handle);
      handle = null;
      try {
        await io.rename(temporary, file);
      } catch (error) {
        if (!['EEXIST', 'EPERM', 'ENOTEMPTY'].includes(error.code)) throw error;
        // POSIX rename replaces atomically. Some Windows Node versions refuse
        // to replace an existing file; the recovery backup makes this fallback
        // recoverable even though the replacement itself has a small gap.
        try { await io.unlink(file); } catch (unlinkError) { if (unlinkError.code !== 'ENOENT') throw error; }
        await io.rename(temporary, file);
      }
      await syncDirectory(dir);
    } finally {
      if (handle) await closeQuietly(handle);
      try { await io.unlink(temporary); } catch {}
    }
  }

  async function readJson(file) {
    let text;
    try { text = await io.readFile(file, 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
    try { return JSON.parse(text); }
    catch { return null; }
  }

  async function writeNewJson(file, value) {
    if (await io.access(file).then(() => true).catch(() => false))
      invalid('Desktop history chunk already exists.');
    await atomicWrite(file, value);
  }

  async function readValidBackup(info) {
    let entries;
    try { entries = await io.readdir(info.backups, {withFileTypes: true}); }
    catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
    const files = [];
    for (const entry of entries) {
      if (!entry.isFile() || !/^backup-.+\.json$/.test(entry.name)) continue;
      const file = path.join(info.backups, entry.name);
      let stat;
      try { stat = await io.stat(file); } catch { continue; }
      files.push({file, mtimeMs: stat.mtimeMs, name: entry.name});
    }
    files.sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
    for (const item of files) {
      const wrapper = await readJson(item.file);
      try {
        if (wrapper) return validateWrapper(wrapper, info.slot);
      } catch (error) {
        if (error instanceof NewerSaveError) throw error;
      }
    }
    return undefined;
  }

  async function recoverCommitted(info, current) {
    const backup = await readValidBackup(info);
    if (!backup) {
      if (current === undefined) return undefined;
      invalid('Saved dynasty data is missing or damaged.');
    }
    await atomicWrite(info.dynasty, backup);
    return backup;
  }

  async function readCommitted(info) {
    const current = await readJson(info.dynasty);
    // The atomic rename is the only Ironman checkpoint. A failed write leaves
    // the last commit in place. An older run must never become a fallback.
    if (info.slot === IRONMAN_SLOT) return current === undefined ? undefined : validateWrapper(current, info.slot);
    if (current !== undefined) {
      try { return validateWrapper(current, info.slot); }
      catch (error) {
        if (error instanceof NewerSaveError) throw error;
        return recoverCommitted(info, current);
      }
    }
    return recoverCommitted(info, current);
  }

  async function readSlotMeta(info) {
    const value = await readJson(info.slotMeta);
    if (!value || value.formatVersion !== FORMAT_VERSION || value.slot !== info.slot) return null;
    try { return {slot: info.slot, label: validateLabel(value.label), empty: !!value.empty}; }
    catch { return null; }
  }

  function summaryFromSnapshot(slot, snapshot, prior, details = {}) {
    const u = snapshot.universe || {};
    const program = snapshot.userTeam || 'Unknown program';
    const team = Array.isArray(u.teams) ? u.teams.find(t => t && t.name === program) : null;
    const {playerArchive, gameArchive, ...coreUniverse} = u;
    const coreBytes = details.coreBytes ?? byteSize({...snapshot, universe: coreUniverse});
    const archiveBytes = details.archiveBytes ?? prior?.archiveBytes ?? 0;
    const gameBytes = details.gameBytes ?? prior?.gameBytes ?? 0;
    return {
      slot, label: details.label || prior?.label || defaultLabel(slot), empty: false,
      program, year: u.year, week: u.week, phase: u.phase,
      record: team ? `${team.w || 0}-${team.l || 0}` : null,
      version: snapshot.version || null, savedAt: snapshot.savedAt || null,
      checkpointType: details.checkpointType || 'manual',
      approximateBytes: coreBytes + archiveBytes + gameBytes,
      coreBytes, archiveBytes, gameBytes,
      ...(slot === IRONMAN_SLOT && details.stamp
        ? {revision: details.revision, ironmanId: details.stamp.id, ironmanStep: details.stamp.step} : {}),
    };
  }

  async function enqueue(slot, work) {
    const prior = queues.get(slot) || Promise.resolve();
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    queues.set(slot, gate);
    await prior;
    try { return await work(); }
    finally {
      release();
      if (queues.get(slot) === gate) queues.delete(slot);
    }
  }

  function historyBytes(previousRef, previousBytes, written) {
    if (previousRef?.count) return (previousBytes || 0) + written.bytes;
    return written.bytes || 2; // Empty JSON array until the first nonempty chunk.
  }

  async function writeChunks(info, kind, id, start, additions) {
    // Measure the same JSON array size used in the slot summary while writing
    // its chunks. Joining N nonempty plain arrays removes N-1 pairs of brackets
    // and adds N-1 commas, a net reduction of N-1 bytes. Large repetitive chunks
    // (>= 16 KB) are gzipped when doing so saves at least 15%.
    if (!additions.length) return {bytes: 0, compressed: false};
    const base = path.join(kind === 'archive' ? info.history : info.games, id);
    await ensureDir(base);
    let bytes = 0, chunks = 0, compressed = false;
    for (let offset = 0; offset < additions.length; offset += CHUNK_SIZE) {
      const index = start + Math.floor(offset / CHUNK_SIZE);
      const stem = String(index).padStart(8, '0');
      const plainFile = path.join(base, `${stem}.json`);
      const gzFile = path.join(base, `${stem}.json.gz`);
      const rows = additions.slice(offset, offset + CHUNK_SIZE);
      validateChunkRows(rows, kind === 'archive' ? 'Archived careers' : 'Archived games');
      const text = jsonText(rows);
      const rawBytes = Buffer.byteLength(text, 'utf8');
      let packed = null;
      if (rawBytes >= MIN_CHUNK_BYTES && rawBytes <= MAX_CHUNK_BYTES) {
        try {
          const candidate = await gzip(Buffer.from(text, 'utf8'));
          if (candidate.length + 100 < rawBytes * 0.85) packed = candidate;
        } catch {}
      }
      chunks++;
      // This index is not yet committed. A retry can change encodings, so
      // remove any orphan first or fail before updating dynasty.json.
      try { await io.unlink(packed ? plainFile : gzFile); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      await atomicWrite(packed ? gzFile : plainFile, packed || text);
      bytes += packed ? packed.length : rawBytes;
      if (packed) compressed = true;
    }
    return {bytes: compressed ? bytes : bytes - (chunks - 1), compressed};
  }

  // Backup names carry the chunk generations they reference, so pruning can tell which archive
  // directories a recoverable backup still needs without parsing a large backup file.
  const BACKUP_REFS = /\.g-([A-Za-z0-9_-]{1,200})\.a-([A-Za-z0-9_-]{1,200})\.json$/;
  function backupName(wrapper) {
    const base = `backup-${now()}-${backupSequence++}-${makeToken()}`;
    const g = wrapper?.core?.gameRef?.id, a = wrapper?.core?.archiveRef?.id;
    const safe = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(id);
    return safe(g) && safe(a) ? `${base}.g-${g}.a-${a}.json` : `${base}.json`;
  }

  async function listDirs(dir) {
    try { return (await io.readdir(dir, {withFileTypes: true})).filter(e => e.isDirectory()).map(e => e.name); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  }

  // Each save that starts a new game- or career-archive generation (the season compaction rewrite,
  // a replacement dynasty) used to leave the previous generation on disk forever: 65% of the game
  // chunk bytes at season 20 were unreachable (soak D2). After a commit, remove every generation
  // that neither the committed save nor a retained backup references. Best effort: a failure here
  // never fails the save that has already been committed.
  async function pruneGenerations(info, committed) {
    try {
      const keep = {games: new Set([committed.gameRef?.id]), history: new Set([committed.archiveRef?.id])};
      const dirs = {games: await listDirs(info.games), history: await listDirs(info.history)};
      const stray = kind => dirs[kind].filter(id => !keep[kind].has(id));
      if (!stray('games').length && !stray('history').length) return;
      // If the backup list is unavailable, its generations may still be needed.
      let entries = [];
      try { entries = await io.readdir(info.backups, {withFileTypes: true}); }
      catch (error) { if (error.code !== 'ENOENT') return; }
      for (const entry of entries) {
        if (!entry.isFile() || !/^backup-.+\.json$/.test(entry.name)) continue;
        const named = BACKUP_REFS.exec(entry.name);
        if (named) { keep.games.add(named[1]); keep.history.add(named[2]); continue; }
        // A backup written before refs were named: read it once to learn what it needs. If it
        // cannot be read, keep everything this round rather than risk breaking a recovery path.
        const wrapper = await readJson(path.join(info.backups, entry.name));
        if (wrapper === null) return;
        if (wrapper?.core?.gameRef?.id) keep.games.add(wrapper.core.gameRef.id);
        if (wrapper?.core?.archiveRef?.id) keep.history.add(wrapper.core.archiveRef.id);
      }
      for (const kind of ['games', 'history']) {
        for (const id of stray(kind)) {
          try { await io.rm(path.join(info[kind], id), {recursive: true, force: true}); } catch {}
        }
      }
    } catch {}
  }

  async function backUp(info, wrapper) {
    if (!wrapper) return;
    const name = backupName(wrapper);
    await writeNewJson(path.join(info.backups, name), wrapper);
    let entries;
    try { entries = await io.readdir(info.backups, {withFileTypes: true}); }
    catch { return; }
    const files = [];
    for (const entry of entries) {
      if (!entry.isFile() || !/^backup-.+\.json$/.test(entry.name)) continue;
      const file = path.join(info.backups, entry.name);
      try { files.push({file, mtimeMs: (await io.stat(file)).mtimeMs, name: entry.name}); } catch {}
    }
    files.sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
    for (const item of files.slice(BACKUP_LIMIT)) { try { await io.unlink(item.file); } catch {} }
  }

  async function load({slot}) {
    validateSlot(slot);
    return enqueue(slot, async () => {
      const wrapper = await readCommitted(slotInfo(slot));
      if (wrapper) checkStamp(slot, wrapper.core);
      return wrapper?.core;
    });
  }

  async function readHistory({slot, ref, kind}) {
    validateSlot(slot);
    validateRef(ref, kind === 'archive' ? 'archive' : 'game archive');
    return enqueue(slot, async () => {
      const info = slotInfo(slot);
      const wrapper = await readCommitted(info);
      const current = wrapper?.core?.[kind === 'archive' ? 'archiveRef' : 'gameRef'];
      if (!wrapper || !current || current.id !== ref.id || current.count < ref.count || current.chunks < ref.chunks)
        invalid(`The desktop save was replaced in another window. Load it again before opening history.`);
      const base = path.join(kind === 'archive' ? info.history : info.games, ref.id);
      const label = kind === 'archive' ? 'Archived careers' : 'Archived games';
      const damagedMessage = `${label} are missing or damaged. Use a complete JSON backup.`;
      const rows = [];
      for (let i = 0; i < ref.chunks; i++) {
        const stem = String(i).padStart(8, '0');
        const plainFile = path.join(base, `${stem}.json`);
        const gzFile = path.join(base, `${stem}.json.gz`);
        let chunk = await readJson(plainFile);
        if (chunk === undefined && wrapper.core.storageVersion >= 4) {
          let buf;
          try {
            const stat = await io.stat(gzFile);
            if (stat.size > MAX_CHUNK_BYTES) invalid(damagedMessage);
            buf = await io.readFile(gzFile);
          }
          catch { invalid(damagedMessage); }
          if (!Buffer.isBuffer(buf) || buf.length < 2 || buf[0] !== 0x1f || buf[1] !== 0x8b)
            invalid(damagedMessage);
          try {
            const raw = await gunzip(buf, {maxOutputLength: MAX_CHUNK_BYTES});
            chunk = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(raw));
          } catch {
            invalid(damagedMessage);
          }
        }
        try { validateChunkRows(chunk, label); }
        catch { invalid(damagedMessage); }
        rows.push(...chunk);
      }
      if (rows.length !== ref.count) invalid(kind === 'archive' ? 'Archive count does not match the saved dynasty.' : 'Game archive count does not match the saved dynasty.');
      return rows;
    });
  }

  async function save({slot, snapshot, options = {}}) {
    validateSlot(slot);
    const snapshotBytes = validateSnapshot(snapshot);
    validateOptions(options);
    const additions = options.additions || [];
    const gameAdditions = options.gameAdditions || [];
    return enqueue(slot, async () => {
      const info = slotInfo(slot);
      const priorWrapper = await readCommitted(info);
      const prior = priorWrapper?.core;
      const expected = options.expectedRevision ?? null;
      const stamp = checkTimelineWrite(slot, snapshot, prior, options);
      if (expected !== null && revisionOf(prior) !== expected)
        invalid('Another desktop save changed this dynasty. Export this dynasty or reload before saving.');
      const archiveRef = options.archiveRef ?? null;
      const gameRef = options.gameRef ?? null;
      if (archiveRef && (!prior || !sameRef(prior.archiveRef, archiveRef)))
        invalid('The saved archive changed. Reload before saving.');
      if (gameRef && (!prior || !sameRef(prior.gameRef, gameRef)))
        invalid('The saved game archive changed. Reload before saving.');

      const archiveId = archiveRef?.id || makeToken();
      const archiveStart = archiveRef?.chunks || 0;
      const nextArchiveRef = {id: archiveId, count: (archiveRef?.count || 0) + additions.length,
        chunks: archiveStart + Math.ceil(additions.length / CHUNK_SIZE)};
      const gameId = gameRef?.id || makeToken();
      const gameStart = gameRef?.chunks || 0;
      const nextGameRef = {id: gameId, count: (gameRef?.count || 0) + gameAdditions.length,
        chunks: gameStart + Math.ceil(gameAdditions.length / CHUNK_SIZE)};
      validateRef(nextArchiveRef, 'archive');
      validateRef(nextGameRef, 'game archive');
      const archiveWrite = await writeChunks(info, 'archive', archiveId, archiveStart, additions);
      const gameWrite = await writeChunks(info, 'game', gameId, gameStart, gameAdditions);

      const {playerArchive, gameArchive, ...coreUniverse} = snapshot.universe;
      const revision = makeToken();
      const storageVersion = (archiveWrite.compressed || gameWrite.compressed
        || ((archiveRef || gameRef) && prior?.storageVersion === STORAGE_VERSION)) ? STORAGE_VERSION : 3;
      const core = {...snapshot, universe: coreUniverse, storageVersion,
        archiveRef: nextArchiveRef, gameRef: nextGameRef, revision};
      validateCore(core);
      const priorMeta = priorWrapper?.meta;
      const slotMeta = await readSlotMeta(info);
      const meta = summaryFromSnapshot(slot, snapshot, priorMeta, {
        label: slotMeta?.label || priorMeta?.label || defaultLabel(slot),
        // Normal desktop snapshots already omit the two lazy archives, so
        // their validated size is also the core size. Imports may include them.
        coreBytes: !Object.hasOwn(snapshot.universe, 'playerArchive') && !Object.hasOwn(snapshot.universe, 'gameArchive')
          ? snapshotBytes : undefined,
        archiveBytes: historyBytes(archiveRef, priorMeta?.archiveBytes, archiveWrite),
        gameBytes: historyBytes(gameRef, priorMeta?.gameBytes, gameWrite),
        checkpointType: options.checkpointType || 'manual',
        stamp, revision,
      });
      const wrapper = {formatVersion: FORMAT_VERSION, slot, core, meta};
      await ensureDir(info.dir);
      if (!stamp) {
        await ensureDir(info.backups);
        await backUp(info, priorWrapper);
      }
      await atomicWrite(info.dynasty, wrapper);
      // The wrapper already contains the complete authoritative summary.
      // Ironman cannot be renamed, so it needs no extra slot file.
      if (!stamp) {
        try { await atomicWrite(info.slotMeta, {formatVersion: FORMAT_VERSION, slot, label: meta.label, empty: false}); }
        catch { /* The committed wrapper remains readable if the label cache is unavailable. */ }
      }
      await pruneGenerations(info, core);
      return {revision, archiveRef: nextArchiveRef, gameRef: nextGameRef, meta};
    });
  }

  async function listSlots(options) {
    const includeIronman = isObject(options) && options.includeIronman === true;
    const slots = includeIronman ? [...SLOT_IDS, IRONMAN_SLOT] : SLOT_IDS;
    return Promise.all(slots.map(slot => enqueue(slot, async () => {
      const info = slotInfo(slot);
      let wrapper;
      try { wrapper = await readCommitted(info); }
      catch (error) {
        const slotMeta = await readSlotMeta(info).catch(() => null);
        const storageError = error instanceof NewerSaveError ? error.message : STORAGE_ERROR;
        return {slot, label: slotMeta?.label || defaultLabel(slot), empty: false, storageError};
      }
      const slotMeta = await readSlotMeta(info);
      if (!wrapper) {
        if (slotMeta?.empty === false) {
          return {slot, label: slotMeta.label || defaultLabel(slot), empty: false, storageError: STORAGE_ERROR};
        }
        return {slot, label: slotMeta?.label || defaultLabel(slot), empty: true};
      }
      const row = {...wrapper.meta, slot, label: slotMeta?.label || wrapper.meta.label || defaultLabel(slot), empty: false};
      if (slot === IRONMAN_SLOT) {
        row.label = IRONMAN_LABEL;
        row.revision = wrapper.core.revision;
        try {
          const found = checkStamp(slot, wrapper.core);
          row.ironmanId = found.id;
          row.ironmanStep = found.step;
        } catch { return {slot, label: IRONMAN_LABEL, empty: false, storageError: 'Invalid Ironman checkpoint.'}; }
      }
      return row;
    })));
  }

  async function rename({slot, label}) {
    validateSlot(slot);
    if (slot === IRONMAN_SLOT) invalid('The Ironman slot cannot be renamed.');
    const clean = validateLabel(label);
    return enqueue(slot, async () => {
      const info = slotInfo(slot);
      const wrapper = await readCommitted(info);
      const row = {formatVersion: FORMAT_VERSION, slot, label: clean, empty: !wrapper};
      await atomicWrite(info.slotMeta, row);
      return row;
    });
  }

  return {
    load,
    readArchive: payload => readHistory({...payload, kind: 'archive'}),
    readGames: payload => readHistory({...payload, kind: 'game'}),
    save,
    listSlots,
    rename,
    slot: undefined,
  };
}

module.exports = {createDesktopStorage, CHUNK_SIZE, IRONMAN_SLOT, SLOT_IDS, SLOT_DIRS, FORMAT_VERSION, STORAGE_VERSION};
