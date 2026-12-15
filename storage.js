// Browser saves use IndexedDB. The desktop shell supplies the same narrow storage
// contract through a preload bridge, while portable JSON remains complete and inlined.
// IndexedDB requests are queued inside request callbacks (never across awaits).
(function(root){
  'use strict';
  const CHUNK_SIZE = 128;
  const revisionOf = d => d ? (d.revision || `legacy:${d.savedAt || ''}`) : null;
  const token = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-');

  // v0.9.49: every slot owns its own rows. Chunk keys are namespaced by slot, so one
  // dynasty can never read or clear another's archives — the old bare-index keys and the
  // store-wide clear() below made that a real hazard the moment a second slot existed.
  const DEFAULT_SLOT = 'main';
  const SLOT_IDS = [DEFAULT_SLOT, 'dynasty-2', 'dynasty-3'];
  const slotKey = (slot, i) => `${slot}:${i}`;
  const IRONMAN_SLOT = 'ironman';
  const defaultLabel = id => id === IRONMAN_SLOT ? 'Ironman' : `Dynasty ${SLOT_IDS.indexOf(id) + 1}`;
  // Both storage engines check the same timeline against the committed row inside
  // the write transaction or per-slot queue. No UI check can close a two-tab race.
  function checkStamp(slot, snapshot) {
    const u = snapshot?.universe;
    const present = !!u && Object.prototype.hasOwnProperty.call(u, 'ironman');
    if (slot !== IRONMAN_SLOT) {
      if (present) throw new Error('Ironman stamps are only allowed in the Ironman slot.');
      return null;
    }
    const stamp = present && u.ironman;
    if (!stamp || typeof stamp !== 'object' || Array.isArray(stamp)
      || Object.keys(stamp).sort().join() !== 'id,step,version' || stamp.version !== 1
      || typeof stamp.id !== 'string' || !/^[0-9a-f]{32}$/.test(stamp.id)
      || !Number.isSafeInteger(stamp.step) || stamp.step < 1)
      throw new Error('Invalid Ironman stamp.');
    return stamp;
  }
  function checkTimelineWrite(slot, snapshot, prior, options) {
    const stamp = checkStamp(slot, snapshot);
    const {expectedRevision = null, replaceIronman = false, archiveRef, gameRef} = options;
    if (typeof replaceIronman !== 'boolean' || (replaceIronman && !stamp))
      throw new Error('Invalid Ironman replacement flag.');
    if (!stamp) return null;
    if (!prior) {
      if (expectedRevision !== null || replaceIronman || archiveRef || gameRef || stamp.step !== 1)
        throw new Error('A new Ironman run must start at step 1 with no previous save.');
    } else {
      if (!expectedRevision || expectedRevision !== prior.revision)
        throw new Error('Another session changed this Ironman run. Reopen the game to continue the latest checkpoint.');
      const previous = checkStamp(slot, prior);
      if (replaceIronman) {
        if (stamp.step !== 1 || archiveRef || gameRef || stamp.id === previous.id)
          throw new Error('Replacing Ironman requires a new run at step 1 with no previous history.');
      } else if (stamp.id !== previous.id || stamp.step !== previous.step + 1) {
        throw new Error('Ironman saves must continue the same run one step at a time.');
      } else {
        if (prior.archiveRef?.count && !archiveRef)
          throw new Error('Ironman cannot discard archived careers.');
        // At the offseason boundary the engine may replace every detailed game
        // with its compact record. It must still preserve the whole schedule.
        if (prior.gameRef?.count && !gameRef && !(options.rewriteGames === true
          && Array.isArray(options.gameAdditions) && options.gameAdditions.length >= prior.gameRef.count))
          throw new Error('Ironman cannot discard archived games.');
      }
    }
    return stamp;
  }
  function ironmanSummary(stamp, revision) {
    return {label: 'Ironman', revision, ironmanId: stamp.id, ironmanStep: stamp.step};
  }
  function previewScope(pathname) {
    try {
      const p = pathname === undefined ? (root.location?.pathname || '') : pathname;
      const m = String(p).match(/\/preview\/([^/]+)\//);
      return m ? decodeURIComponent(m[1]) : null;
    } catch { return null; }
  }
  function storageScopeKey(key, pathname) {
    const scope = previewScope(pathname);
    return scope ? `${key}:preview:${scope}` : key;
  }
  const defaultDbName = () => {
    const scope = previewScope();
    return scope ? `CallSheetDB-preview-${scope}` : 'CallSheetDB';
  };
  const byteSize = value => {
    const text = JSON.stringify(value);
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(text).length;
    return unescape(encodeURIComponent(text)).length;
  };

  // Cold archive chunks are immutable. Compress outside IndexedDB transactions,
  // and keep small or incompressible chunks in the original array format.
  const CHUNK_CODEC = 'gzip-json-v1';
  const MAX_CHUNK_BYTES = 8 * 1024 * 1024;
  const MIN_CHUNK_BYTES = 16 * 1024;
  async function readBounded(stream, limit) {
    const reader = stream.getReader(), parts = [];
    let size = 0;
    try {
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) throw new Error('Archive chunk exceeds its declared size.');
        parts.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
    return bytes;
  }
  const byteStream = bytes => new ReadableStream({start(controller) { controller.enqueue(bytes); controller.close(); }});
  async function encodeArchiveChunk(rows) {
    if (typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function'
      || typeof ReadableStream !== 'function' || typeof TextEncoder !== 'function'
      || typeof TextDecoder !== 'function') return rows;
    try {
      // Refuse values JSON cannot faithfully represent. IndexedDB otherwise
      // preserves these through structured clone, including undefined and -0.
      const json = JSON.stringify(rows, function(key, value) {
        const original = this[key];
        if (original === undefined || typeof original === 'bigint' || typeof original === 'function'
          || typeof original === 'symbol' || (typeof original === 'number' && (!Number.isFinite(original) || Object.is(original, -0)))
          || (original && typeof original === 'object' && typeof original.toJSON === 'function')
          || (Array.isArray(original) && (Object.keys(original).length !== original.length
            || Object.keys(original).some((k, i) => k !== String(i))))
          || (original && typeof original === 'object' && !Array.isArray(original)
            && (Object.prototype.toString.call(original) !== '[object Object]'
              || (Object.getPrototypeOf(original) !== null && Object.getPrototypeOf(Object.getPrototypeOf(original)) !== null))))
          throw new Error('Archive contains values that JSON cannot preserve.');
        return value;
      });
      const raw = new TextEncoder().encode(json);
      if (raw.length < MIN_CHUNK_BYTES || raw.length > MAX_CHUNK_BYTES) return rows;
      const stream = byteStream(raw).pipeThrough(new CompressionStream('gzip'));
      const packed = await readBounded(stream, raw.length);
      if (packed.length + 100 >= raw.length * .85) return rows;
      return {codec: CHUNK_CODEC, count: rows.length, rawBytes: raw.length, bytes: packed.buffer};
    } catch (_) { return rows; } // Compression is an optional space optimization.
  }
  async function decodeArchiveChunk(chunk) {
    if (Array.isArray(chunk)) return chunk; // v2/v3 and small v4 chunks
    const damaged = () => new Error('Archived history is missing or damaged. Use a complete JSON backup.');
    if (!chunk || chunk.codec !== CHUNK_CODEC || !Number.isSafeInteger(chunk.count)
      || chunk.count < 1 || chunk.count > CHUNK_SIZE || !Number.isSafeInteger(chunk.rawBytes)
      || chunk.rawBytes < 1 || chunk.rawBytes > MAX_CHUNK_BYTES
      || !(chunk.bytes instanceof ArrayBuffer) || chunk.bytes.byteLength > MAX_CHUNK_BYTES)
      throw damaged();
    if (typeof DecompressionStream !== 'function' || typeof TextDecoder !== 'function')
      throw new Error('This browser cannot open compressed history. Use a current browser or import a complete JSON backup.');
    try {
      const stream = byteStream(new Uint8Array(chunk.bytes)).pipeThrough(new DecompressionStream('gzip'));
      const bytes = await readBounded(stream, chunk.rawBytes);
      if (bytes.length !== chunk.rawBytes) throw damaged();
      const rows = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
      if (!Array.isArray(rows) || rows.length !== chunk.count) throw damaged();
      return rows;
    } catch (_) { throw damaged(); }
  }
  async function prepareChunks(rows) {
    const chunks = [];
    for (let i = 0; i < rows.length; i += CHUNK_SIZE)
      chunks.push(await encodeArchiveChunk(rows.slice(i, i + CHUNK_SIZE)));
    return chunks;
  }
  function storedChunkBytes(chunks, append) {
    if (!chunks.length) return append ? 0 : 2;
    // Slot sizes are estimates. Allow room for the compressed block's fields.
    return chunks.reduce((sum, chunk) => sum + (Array.isArray(chunk) ? byteSize(chunk) : chunk.bytes.byteLength + 100), 0);
  }
  async function unpackChunks(chunks, ref, games = false) {
    const rows = [];
    for (const chunk of chunks) {
      const decoded = await decodeArchiveChunk(chunk);
      if (!decoded.length || decoded.length > CHUNK_SIZE
        || decoded.some(p => !p || typeof p !== 'object' || (games && !p.id)))
        throw new Error(games ? 'Game archive is missing or damaged. Use a complete JSON backup.'
          : 'Archived careers are missing or damaged. Use a complete JSON backup.');
      rows.push(...decoded);
    }
    if (rows.length !== ref.count) throw new Error(games
      ? 'Game archive count does not match the saved dynasty.' : 'Archive count does not match the saved dynasty.');
    return rows;
  }

  function createBrowser({indexedDB = root.indexedDB, name = defaultDbName(), slot = DEFAULT_SLOT} = {}) {
    if (typeof slot !== 'string' || !slot || /[:;]/.test(slot))
      throw new Error(`Invalid save slot "${slot}".`);
    function open() {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open(name, 4);
        let cancelled = false;
        request.onblocked = () => {
          cancelled = true;
          reject(new Error('Close other Call Sheet tabs, then try again.'));
        };
        request.onupgradeneeded = () => {
          if (cancelled) { request.transaction.abort(); return; }
          const db = request.result;
          if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
          if (!db.objectStoreNames.contains('archives')) db.createObjectStore('archives');
          // v0.9.12: permanent box scores move out of the core row into their
          // own append-only chunks, so an ordinary save stops rewriting years
          // of history it never touched.
          if (!db.objectStoreNames.contains('games')) db.createObjectStore('games');
          // v0.9.49: slot summaries live apart from the dynasty itself, so a slot picker
          // can list programs, years and sizes without loading a whole save.
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
          // Chunks written before slots were bare indexes and all belonged to the default slot.
          if (request.transaction) migrateBareChunks(request.transaction, ['archives', 'games']);
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          if (cancelled) { db.close(); return; }
          db.onversionchange = () => db.close();
          resolve(db);
        };
      });
    }

    // Replacing a dynasty clears only this slot's chunks. The old code called clear() on the
    // whole store, which would have destroyed every other slot's history. Deletes are issued
    // for the known prior keys rather than driven by a cursor: a cursor is still walking the
    // store while the replacement puts are queued behind it, so it deletes the very rows just
    // written. clear() never had that problem because it is a single atomic request.
    function clearSlotChunks(store, slot, priorChunks) {
      for (let i = 0; i < (priorChunks || 0); i++) store.delete(slotKey(slot, i));
    }

    // Rewrites legacy numeric chunk keys as `main:<i>` in place. Runs inside the upgrade
    // transaction, so a failure aborts the version change and leaves the old layout intact.
    function migrateBareChunks(tx, stores) {
      for (const storeName of stores) {
        if (!tx.objectStoreNames.contains(storeName)) continue;
        const store = tx.objectStore(storeName);
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          if (typeof cursor.key === 'number') {
            store.put(cursor.value, slotKey(DEFAULT_SLOT, cursor.key));
            cursor.delete();
          }
          cursor.continue();
        };
      }
    }

    async function transact(stores, mode, work) {
      const db = await open();
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(stores, mode);
          let result, error;
          const fail = e => { error = e; tx.abort(); };
          tx.oncomplete = () => resolve(result);
          tx.onabort = () => reject(error || tx.error || new Error('Save transaction was cancelled.'));
          // Abort owns rejection: a request error is not a successful commit.
          tx.onerror = () => {};
          try { work(tx, value => { result = value; }, fail); }
          catch (e) { fail(e); }
        });
      } finally { db.close(); }
    }

    function validRef(ref) {
      return ref && typeof ref.id === 'string' && ref.id.length > 0
        && Number.isSafeInteger(ref.count) && ref.count >= 0
        && Number.isSafeInteger(ref.chunks) && ref.chunks >= 0
        && ref.chunks <= ref.count && (ref.count === 0) === (ref.chunks === 0);
    }

    function load() {
      return transact(['saves'], 'readonly', (tx, done, fail) => {
        const req = tx.objectStore('saves').get(slot);
        req.onsuccess = () => {
          const d = req.result;
          if (d?.storageVersion && d.storageVersion !== 2 && d.storageVersion !== 3 && d.storageVersion !== 4)
            return fail(new Error('This browser save needs a newer game version.'));
          if (d?.storageVersion >= 2 && (!validRef(d.archiveRef) || !d.revision))
            return fail(new Error('The saved archive reference is invalid. Use a complete JSON backup.'));
          if (d?.storageVersion >= 3 && !validRef(d.gameRef))
            return fail(new Error('The saved game archive reference is invalid. Use a complete JSON backup.'));
          try { if (d) checkStamp(slot, d); } catch (error) { return fail(error); }
          done(d);
        };
      });
    }

    // Slot summaries are intentionally separate from the save rows. The title screen can
    // list three careers without hydrating a league or either archive.
    function listSlots(options = {}) {
      const ids = options.includeIronman === true ? [...SLOT_IDS, IRONMAN_SLOT] : SLOT_IDS;
      return transact(['saves', 'meta'], 'readonly', (tx, done) => {
        const saves = tx.objectStore('saves'), meta = tx.objectStore('meta');
        const rows = new Array(ids.length);
        let remaining = ids.length;
        const finish = (i, row) => {
          rows[i] = row;
          if (--remaining === 0) done(rows);
        };
        ids.forEach((id, i) => {
          // The key and summary come from the same transaction. A get() on
          // saves would deserialize every career, even on an unopened slot.
          const info = meta.get(id), key = saves.getKey(id);
          key.onsuccess = () => {
            const row = info.result;
            if (key.result === undefined) {
              if (row && !row.empty) return finish(i, {...row, storageError: 'Missing save checkpoint.'});
              return finish(i, row || {slot: id, label: defaultLabel(id), empty: true});
            }
            // Summaries and checkpoints commit together. Loading and writing
            // still validate the full Ironman stamp against the actual save.
            if (row && !row.empty && (id !== IRONMAN_SLOT ||
                (row.revision && /^[0-9a-f]{32}$/.test(row.ironmanId) &&
                  Number.isSafeInteger(row.ironmanStep) && row.ironmanStep > 0))) return finish(i, row);
            const request = saves.get(id);
            request.onsuccess = () => {
              const saved = request.result;
              const summary = summaryFromSnapshot(id, saved, row);
              if (id === IRONMAN_SLOT) {
                try { Object.assign(summary, ironmanSummary(checkStamp(id, saved), saved.revision)); }
                catch { return finish(i, {slot: id, label: 'Ironman', empty: false, storageError: 'Invalid Ironman checkpoint.'}); }
              }
              finish(i, summary);
            };
          };
        });
      });
    }

    function rename(label) {
      if (slot === IRONMAN_SLOT) return Promise.reject(new Error('The Ironman slot cannot be renamed.'));
      const clean = String(label || '').trim().replace(/\s+/g, ' ');
      if (!clean || clean.length > 40) return Promise.reject(new Error('Save slot names must be 1–40 characters.'));
      return transact(['meta'], 'readwrite', (tx, done) => {
        const store = tx.objectStore('meta'), req = store.get(slot);
        req.onsuccess = () => {
          const row = {...(req.result || {slot, empty: true}), slot, label: clean};
          store.put(row, slot);done(row);
        };
      });
    }

    function summaryFromSnapshot(id, snapshot, prior, details = {}) {
      const u = snapshot?.universe || {}, program = snapshot?.userTeam || 'Unknown program';
      const team = Array.isArray(u.teams) ? u.teams.find(t => t.name === program) : null;
      const {playerArchive, gameArchive, ...coreUniverse} = u;
      const coreBytes = byteSize({...snapshot, universe: coreUniverse});
      const archiveBytes = details.archiveBytes ?? prior?.archiveBytes ?? 0;
      const gameBytes = details.gameBytes ?? prior?.gameBytes ?? 0;
      return {
        slot: id, label: details.label || prior?.label || defaultLabel(id), empty: false,
        program, year: u.year, week: u.week, phase: u.phase,
        record: team ? `${team.w || 0}-${team.l || 0}` : null,
        version: snapshot?.version || null, savedAt: snapshot?.savedAt || null,
        checkpointType: details.checkpointType || 'manual',
        approximateBytes: coreBytes + archiveBytes + gameBytes,
        coreBytes, archiveBytes, gameBytes,
      };
    }

    async function readArchive(ref) {
      if (!validRef(ref)) return Promise.reject(new Error('Invalid archive reference.'));
      const chunks = await transact(['saves', 'archives'], 'readonly', (tx, done, fail) => {
        const req = tx.objectStore('saves').get(slot);
        req.onsuccess = () => {
          const current = req.result?.archiveRef;
          if (!current || current.id !== ref.id || current.count < ref.count || current.chunks < ref.chunks)
            return fail(new Error('The browser save was replaced in another tab. Load it again before opening history.'));
          const chunks = new Array(ref.chunks);
          let remaining = ref.chunks;
          if (!remaining) { done([]); return; }
          for (let i = 0; i < ref.chunks; i++) {
            const r = tx.objectStore('archives').get(slotKey(slot, i));
            r.onsuccess = () => {
              chunks[i] = r.result;
              if (--remaining === 0) done(chunks);
            };
          }
        };
      });
      return unpackChunks(chunks, ref);
    }

    async function readGames(ref) {
      if (!validRef(ref)) return Promise.reject(new Error('Invalid game archive reference.'));
      const chunks = await transact(['saves', 'games'], 'readonly', (tx, done, fail) => {
        const req = tx.objectStore('saves').get(slot);
        req.onsuccess = () => {
          const current = req.result?.gameRef;
          if (!current || current.id !== ref.id || current.count < ref.count || current.chunks < ref.chunks)
            return fail(new Error('The browser save was replaced in another tab. Load it again before opening history.'));
          const chunks = new Array(ref.chunks);
          let remaining = ref.chunks;
          if (!remaining) { done([]); return; }
          for (let i = 0; i < ref.chunks; i++) {
            const r = tx.objectStore('games').get(slotKey(slot, i));
            r.onsuccess = () => {
              chunks[i] = r.result;
              if (--remaining === 0) done(chunks);
            };
          }
        };
      });
      return unpackChunks(chunks, ref, true);
    }

    // Archived careers are append-only. Ordinary saves write zero archive chunks.
    // A new/imported universe replaces both stores atomically; a loaded universe
    // must still match its last saved revision to avoid overwriting another tab.
    async function save(snapshot, {expectedRevision = null, archiveRef = null, additions = [],
                             gameRef = null, gameAdditions = [], checkpointType = 'manual', replaceIronman = false, rewriteGames = false} = {}) {
      if (archiveRef && !validRef(archiveRef)) return Promise.reject(new Error('Invalid archive reference.'));
      if (gameRef && !validRef(gameRef)) return Promise.reject(new Error('Invalid game archive reference.'));
      // Row objects belong to the checkpoint. Pin both lists before compression
      // yields so a caller reusing an array cannot change the committed counts.
      additions = additions.slice();
      gameAdditions = gameAdditions.slice();
      // Finish all asynchronous work before opening the write transaction. The
      // revision and Ironman checks still run inside that transaction.
      const playerChunks = await prepareChunks(additions);
      const preparedGames = await prepareChunks(gameAdditions);
      const compressed = [...playerChunks, ...preparedGames].some(chunk => !Array.isArray(chunk));
      return transact(['saves', 'archives', 'games', 'meta'], 'readwrite', (tx, done, fail) => {
        const saves = tx.objectStore('saves'), archives = tx.objectStore('archives'), games = tx.objectStore('games'), meta = tx.objectStore('meta');
        const req = saves.get(slot);
        req.onsuccess = () => {
          const metaReq = meta.get(slot);
          metaReq.onsuccess = () => {
          try {
            const stamp = checkTimelineWrite(slot, snapshot, req.result, {expectedRevision, replaceIronman, archiveRef, gameRef, gameAdditions, rewriteGames});
            if (expectedRevision !== null && revisionOf(req.result) !== expectedRevision)
              return fail(new Error('Another tab changed this browser save. Export this dynasty or reload before saving.'));
            if (archiveRef && (req.result?.archiveRef?.id !== archiveRef.id
              || req.result.archiveRef.count !== archiveRef.count || req.result.archiveRef.chunks !== archiveRef.chunks))
              return fail(new Error('The saved archive changed. Reload before saving.'));
            if (gameRef && (req.result?.gameRef?.id !== gameRef.id
              || req.result.gameRef.count !== gameRef.count || req.result.gameRef.chunks !== gameRef.chunks))
              return fail(new Error('The saved game archive changed. Reload before saving.'));
            let chunks = archiveRef?.chunks || 0;
            if (!archiveRef) clearSlotChunks(archives, slot, req.result?.archiveRef?.chunks);
            for (const chunk of playerChunks) archives.put(chunk, slotKey(slot, chunks++));
            const ref = {id: archiveRef?.id || token(), count: (archiveRef?.count || 0) + additions.length, chunks};
            let gameChunks = gameRef?.chunks || 0;
            if (!gameRef) clearSlotChunks(games, slot, req.result?.gameRef?.chunks);
            for (const chunk of preparedGames) games.put(chunk, slotKey(slot, gameChunks++));
            const gRef = {id: gameRef?.id || token(), count: (gameRef?.count || 0) + gameAdditions.length, chunks: gameChunks};
            const {playerArchive, gameArchive, ...core} = snapshot.universe;
            const data = {...snapshot, universe: core, storageVersion: compressed || ((archiveRef || gameRef) && req.result?.storageVersion === 4) ? 4 : 3, archiveRef: ref, gameRef: gRef, revision: token()};
            const priorMeta = metaReq.result || null;
            const archiveBytes = (archiveRef ? priorMeta?.archiveBytes || 0 : 0) + storedChunkBytes(playerChunks, archiveRef);
            const gameBytes = (gameRef ? priorMeta?.gameBytes || 0 : 0) + storedChunkBytes(preparedGames, gameRef);
            const summary = summaryFromSnapshot(slot, snapshot, priorMeta, {archiveBytes, gameBytes, checkpointType});
            if (stamp) Object.assign(summary, ironmanSummary(stamp, data.revision));
            saves.put(data, slot);
            meta.put(summary, slot);
            done({revision: data.revision, archiveRef: ref, gameRef: gRef, meta: summary});
          } catch (e) { fail(e); }
          };
        };
      });
    }
    return {load, readArchive, readGames, save, listSlots, rename, slot};
  }

  const migrationPromises = new Map();
  const MIGRATION_ERROR = 'An older desktop save could not be migrated. Restart Call Sheet or import a complete JSON backup.';
  async function migrateLegacyDesktopSlot(bridge, slot) {
    if (!root.indexedDB) return;
    const nativeSlots = await bridge.listSlots();
    const legacyIndex = createBrowser({indexedDB: root.indexedDB});
    const legacySlots = await legacyIndex.listSlots();
    const nativeMeta = nativeSlots.find(row => row.slot === slot);
    const legacyMeta = legacySlots.find(row => row.slot === slot);
    if (!nativeMeta?.empty || !legacyMeta) return;
    if (legacyMeta.label && legacyMeta.label !== nativeMeta.label)
      await bridge.rename({slot, label: legacyMeta.label});
    if (legacyMeta.empty !== false) return;
    const legacy = createBrowser({indexedDB: root.indexedDB, slot});
    const saved = await legacy.load();
    if (!saved) return;
    const playerArchive = saved.storageVersion >= 2
      ? await legacy.readArchive(saved.archiveRef)
      : saved.universe?.playerArchive || [];
    const gameArchive = saved.storageVersion >= 3
      ? await legacy.readGames(saved.gameRef)
      : saved.universe?.gameArchive || [];
    const {storageVersion, archiveRef, gameRef, revision, ...portable} = saved;
    portable.universe = {...(saved.universe || {}), playerArchive, gameArchive};
    await bridge.save({
      slot,
      snapshot: portable,
      options: {additions: playerArchive, gameAdditions: gameArchive, checkpointType: 'migration'},
    });
  }

  function ensureLegacyMigration(bridge, slot) {
    if (!migrationPromises.has(slot)) {
      const attempt = migrateLegacyDesktopSlot(bridge, slot).catch(() => {
        migrationPromises.delete(slot);
        throw new Error(MIGRATION_ERROR);
      });
      migrationPromises.set(slot, attempt);
    }
    return migrationPromises.get(slot);
  }

  async function listDesktopSlots(bridge, options) {
    const failed = new Set();
    for (const id of SLOT_IDS) {
      try { await ensureLegacyMigration(bridge, id); }
      catch { failed.add(id); }
    }
    const rows = await bridge.listSlots(options);
    return rows.map(row => failed.has(row.slot) && row.empty
      ? {...row, empty: false, migrationError: MIGRATION_ERROR}
      : row);
  }

  // One bridge call carrying a whole long dynasty takes many minutes (hundreds of megabytes, hundreds of thousands of
  // small objects, in a single message), so a save with many archive rows sends them, and the large parts of the core,
  // first in small staged messages and then commits once. Ordinary saves carry a few thousand rows at most and go
  // straight through, unchanged. See desktop/staging.js.
  const STAGE_AT_ROWS = 6000, STAGE_BATCH_ROWS = 2000, CORE_PART_OBJECTS = 40000;
  function countObjects(value, cap) {
    let n = 0;
    const stack = [value];
    while (stack.length) {
      const v = stack.pop();
      if (v && typeof v === 'object') {
        if (++n > cap) return n;
        if (Array.isArray(v)) for (let i = 0; i < v.length; i++) stack.push(v[i]);
        else for (const key in v) stack.push(v[key]);
      }
    }
    return n;
  }
  // Which top-level sections of the core go in the save message, and how the rest is cut into staged parts of bounded
  // size. The archives are not part of the core: storage saves them from `additions` and drops them from the universe.
  function planCoreParts(universe, limit = CORE_PART_OBJECTS) {
    const keys = [], remainder = {}, parts = [];
    let budget = limit;
    for (const key of Object.keys(universe || {})) {
      if (key === 'playerArchive' || key === 'gameArchive') continue;
      keys.push(key);
      const value = universe[key], size = countObjects(value, budget);
      if (size <= budget) { remainder[key] = value; budget -= size; continue; }
      if (!Array.isArray(value)) { parts.push({key, value}); continue; }
      let batch = [], weight = 0;
      for (const item of value) {
        const w = countObjects(item, limit);
        if (batch.length && (weight + w > limit || batch.length >= STAGE_BATCH_ROWS)) { parts.push({key, array: batch}); batch = []; weight = 0; }
        batch.push(item); weight += w;
      }
      parts.push({key, array: batch});   // an empty array still creates the key
    }
    return {keys, remainder, parts};
  }
  async function saveInBatches(bridge, slot, snapshot, options) {
    const additions = Array.isArray(options.additions) ? options.additions : [];
    const gameAdditions = Array.isArray(options.gameAdditions) ? options.gameAdditions : [];
    if (additions.length + gameAdditions.length < STAGE_AT_ROWS) return bridge.save({slot, snapshot, options});
    const plan = planCoreParts(snapshot && snapshot.universe);
    const {token} = await bridge.save({stage: 'begin'});
    try {
      for (const [kind, rows] of [['additions', additions], ['gameAdditions', gameAdditions]])
        for (let i = 0; i < rows.length; i += STAGE_BATCH_ROWS)
          await bridge.save({stage: 'add', token, kind, rows: rows.slice(i, i + STAGE_BATCH_ROWS)});
      for (const part of plan.parts) await bridge.save({stage: 'core', token, ...part});
    } catch (error) {
      await bridge.save({stage: 'discard', token}).catch(() => {});
      throw error;
    }
    const {additions: _additions, gameAdditions: _gameAdditions, ...rest} = options;
    return bridge.save({slot, snapshot: {...snapshot, universe: plan.remainder}, options: {...rest, stagedToken: token, universeKeys: plan.keys}});
  }

  function createDesktop(bridge, slot) {
    if (typeof slot !== 'string' || (slot !== IRONMAN_SLOT && !SLOT_IDS.includes(slot)))
      throw new Error(`Invalid save slot "${slot}".`);
    const afterMigration = action => slot === IRONMAN_SLOT ? action() : ensureLegacyMigration(bridge, slot).then(action);
    return {
      load: () => afterMigration(() => bridge.load({slot})),
      readArchive: ref => afterMigration(() => bridge.readArchive({slot, ref})),
      readGames: ref => afterMigration(() => bridge.readGames({slot, ref})),
      save: (snapshot, options = {}) => afterMigration(() => saveInBatches(bridge, slot, snapshot, options)),
      listSlots: options => listDesktopSlots(bridge, options),
      rename: label => afterMigration(() => bridge.rename({slot, label})),
      slot,
    };
  }

  function create(options = {}) {
    const bridge = root.DynastyDesktopStorage;
    const forceBrowser = options.forceBrowser || Object.prototype.hasOwnProperty.call(options, 'indexedDB');
    if (bridge && !forceBrowser) return createDesktop(bridge, options.slot || DEFAULT_SLOT);
    return createBrowser(options);
  }

  const api = {
    create,
    createBrowser,
    previewScope,
    storageScopeKey,
    revisionOf,
    planCoreParts,
    encodeArchiveChunk, decodeArchiveChunk,
    SLOT_IDS, IRONMAN_SLOT, checkStamp, checkTimelineWrite,
    get kind() { return root.DynastyDesktopStorage ? 'desktop' : 'browser'; },
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DynastyStorage = api;
})(typeof window === 'object' ? window : globalThis);
