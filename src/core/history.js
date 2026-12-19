'use strict';

/**
 * Operation history ("manifests") and Undo.
 *
 * Every operation that moves or renames files gets its own batch folder:
 *   <working folder>/_OrphanRawCleaner_Trash/<operation>_<date>_<time>/
 * containing manifest.json (read by the app) and manifest.csv (for humans / Excel).
 * Files moved away by Cleanup (and empty folders left by Rename & Merge) are stored inside
 * that same batch folder.
 *
 * The manifest is written BEFORE anything is moved, so even if the app or PC crashes halfway,
 * the manifest says what was planned and Undo can put every file back.
 * Paths in the manifest are relative to the working folder, so Undo still works if the whole
 * session folder is moved or the drive letter changes.
 */

const fs = require('fs').promises;
const path = require('path');
const { TRASH_DIR_NAME, MANIFEST_JSON, MANIFEST_CSV } = require('./constants');
const { exists, safeMove, isDirectory, fromPosixRel, toPosixRel, isStrictlyInside, isInsideOrEqual } = require('./fsutil');

const APP_NAME = 'Orphan Raw Cleaner';
let lastSequence = 0;

function pad(n, len = 2) {
  return String(n).padStart(len, '0');
}

function batchStamp(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_` +
    `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

function trashRoot(root) {
  return path.join(root, TRASH_DIR_NAME);
}

/** Creates a new, empty batch folder. Never reuses an existing one. */
async function createBatch(root, operation) {
  const now = new Date();
  // Strictly increasing sequence, so the order of operations is unambiguous.
  const sequence = Math.max(now.getTime(), lastSequence + 1);
  lastSequence = sequence;
  const base = `${operation}_${batchStamp(now)}`;
  await fs.mkdir(trashRoot(root), { recursive: true });
  for (let n = 1; n < 1000; n++) {
    const name = n === 1 ? base : `${base}_${n}`;
    const dir = path.join(trashRoot(root), name);
    try {
      await fs.mkdir(dir); // fails if it already exists
      return { dir, name, sequence, createdAt: now.toISOString() };
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
  }
  throw new Error('Could not create a batch folder');
}

function csvCell(v) {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Writes manifest.json safely (temp file + rename) and a human-readable manifest.csv. */
async function writeManifest(batchDir, manifest) {
  const jsonPath = path.join(batchDir, MANIFEST_JSON);
  const tmpPath = jsonPath + '.writing';
  await fs.writeFile(tmpPath, JSON.stringify(manifest, null, 2), 'utf8');
  await fs.rm(jsonPath, { force: true }); // our own manifest file only
  await fs.rename(tmpPath, jsonPath);

  const lines = [['type', 'original_location', 'new_location', 'state', 'error'].join(',')];
  for (const e of manifest.entries) {
    lines.push([e.type, e.from, e.to, e.state, e.error || ''].map(csvCell).join(','));
  }
  // BOM so Excel opens Polish characters correctly.
  await fs.writeFile(path.join(batchDir, MANIFEST_CSV), '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
}

function newManifest(root, batch, operation, entries, appVersion, details = {}) {
  return {
    app: APP_NAME,
    appVersion: appVersion || 'unknown',
    operation,
    batch: batch.name,
    sequence: batch.sequence,
    createdAt: batch.createdAt,
    workingFolder: root,
    status: 'in-progress',
    details,
    entries
  };
}

/** All operations recorded in this working folder, newest first. Unreadable manifests are skipped. */
async function listHistory(root) {
  const dir = trashRoot(root);
  if (!(await isDirectory(dir))) return [];
  const items = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const batchDir = path.join(dir, entry.name);
    try {
      const manifest = JSON.parse(await fs.readFile(path.join(batchDir, MANIFEST_JSON), 'utf8'));
      if (manifest && manifest.app === APP_NAME && Array.isArray(manifest.entries)) {
        items.push({ batchDir, manifest });
      }
    } catch (err) {
      // not one of ours, or damaged: ignore
    }
  }
  items.sort((a, b) => (b.manifest.sequence || 0) - (a.manifest.sequence || 0));
  return items;
}

function summarize(item) {
  if (!item) return null;
  const m = item.manifest;
  return {
    batch: m.batch,
    operation: m.operation,
    status: m.status,
    createdAt: m.createdAt,
    fileCount: m.entries.filter(e => e.type === 'file').length,
    batchDir: item.batchDir
  };
}

/** The newest operation that has not been undone yet (the only one Undo may act on). */
async function getUndoable(root) {
  const history = await listHistory(root);
  return history.find(h => h.manifest.status !== 'undone') || null;
}

/**
 * An earlier operation that did not finish (crash, power loss, or a failed rename whose automatic
 * revert could not complete). It must be undone before anything else is done in this folder.
 */
const UNFINISHED = new Set(['in-progress', 'undo-in-progress', 'failed']);
async function getInterrupted(root) {
  const history = await listHistory(root);
  return history.find(h => UNFINISHED.has(h.manifest.status)) || null;
}

/**
 * Undo the newest not-yet-undone operation. Works no matter how far the operation got:
 * for each file it checks where the file actually is now (new location, temporary name,
 * or still at the original place) and moves it back. Never overwrites: if the original
 * location is taken, that file stays where it is and is reported.
 */
async function undoLast(root, { appVersion, finishWhenOnlyMissing = false } = {}) {
  const item = await getUndoable(root);
  if (!item) return { ok: false, code: 'NOTHING_TO_UNDO' };
  const { batchDir, manifest } = item;
  manifest.status = 'undo-in-progress';
  await writeManifest(batchDir, manifest);

  const abs = rel => fromPosixRel(root, rel);
  const fileEntries = manifest.entries.filter(e => e.type === 'file');
  const dirEntries = manifest.entries.filter(e => e.type === 'dir');
  const problems = [];
  let restored = 0;
  const undoTag = `.orc-undo-${manifest.sequence}`;

  // Pass 1: move every file from wherever it is now to a unique temporary name next to it.
  // (Needed because renames can swap names: A->B and B->A.)
  const parked = [];
  // Rename works in two passes (original -> temporary name -> final name). Until the second pass
  // has started, a file is either at its original place or at its temporary name; its final name
  // may still belong to ANOTHER original file, so it must not be looked at.
  const secondPassStarted = manifest.phase === 'pass2' || manifest.phase === 'done';
  for (const e of fileEntries) {
    const candidates = e.temp
      ? (secondPassStarted ? [e.temp, e.to] : [e.temp])
      : [e.to];
    let current = null;
    for (const c of candidates) {
      if (await exists(abs(c))) { current = c; break; }
    }
    if (!current) {
      if (await exists(abs(e.from))) {
        e.state = 'restored'; // never moved, or already back
      } else {
        e.state = 'missing';
        problems.push({ code: 'FILE_MISSING', file: e.from });
      }
      continue;
    }
    const parkedRel = current + undoTag;
    try {
      await safeMove(abs(current), abs(parkedRel));
      parked.push({ e, current, parkedRel });
    } catch (err) {
      e.state = 'undo-failed';
      e.error = err.code || err.message;
      problems.push({ code: err.code || 'MOVE_FAILED', file: e.from });
    }
  }

  // Pass 2: temporary name -> original location (or back where it was, if the original is taken).
  for (const p of parked) {
    try {
      await safeMove(abs(p.parkedRel), abs(p.e.from));
      p.e.state = 'restored';
      delete p.e.error;
      restored++;
    } catch (err) {
      try { await safeMove(abs(p.parkedRel), abs(p.current)); } catch (err2) { /* leave parked; reported */ }
      p.e.state = 'undo-skipped';
      p.e.error = err.code || err.message;
      problems.push({ code: err.code === 'DEST_EXISTS' ? 'ORIGINAL_OCCUPIED' : (err.code || 'MOVE_FAILED'), file: p.e.from });
    }
  }

  // Folders: put back empty folders that were moved to the trash (if the place is free).
  for (const e of [...dirEntries].reverse()) {
    if (await exists(abs(e.from))) { e.state = 'restored'; continue; }
    if (await exists(abs(e.to))) {
      try {
        await safeMove(abs(e.to), abs(e.from));
        e.state = 'restored';
      } catch (err) {
        e.state = 'undo-skipped';
        e.error = err.code || err.message;
      }
    }
  }

  // Remove folders the operation created (e.g. JPG/ and RAW/ made by Split), but ONLY if they are
  // completely empty. fs.rmdir is not recursive: Windows refuses to remove a folder that still
  // contains anything, so this can never delete a file.
  const created = (manifest.createdDirs || [])
    .filter(d => typeof d === 'string' && d && !d.split('/').includes('..') && !path.isAbsolute(d))
    .sort((a, b) => b.split('/').length - a.split('/').length);
  for (const d of created) {
    const dir = abs(d);
    if (!isStrictlyInside(dir, root) || isInsideOrEqual(dir, trashRoot(root))) continue;
    try { await fs.rmdir(dir); } catch (err) { /* not empty or in use: leave it */ }
  }

  // A14: a file that is missing everywhere (typically a JPG the user deleted while culling) can never
  // be restored, so trying this Undo again can't help. With finishWhenOnlyMissing (the user's Undo
  // button), such an operation counts as finished, and the next Undo moves on to the older operation.
  // Problems the user CAN fix (original place taken, a file locked) keep it 'undo-partial' for a retry.
  // The missing files stay listed in the manifest (state 'missing') and in manifest.csv.
  const retryable = problems.filter(p => p.code !== 'FILE_MISSING');
  const finished = problems.length === 0 || (finishWhenOnlyMissing && retryable.length === 0);
  manifest.status = finished ? 'undone' : 'undo-partial';
  manifest.undoneAt = new Date().toISOString();
  manifest.undoneByVersion = appVersion || 'unknown';
  await writeManifest(batchDir, manifest);
  return { ok: problems.length === 0, finished, code: problems.length ? 'UNDO_PARTIAL' : 'UNDONE', operation: manifest.operation, restored, problems, batchDir };
}

module.exports = {
  APP_NAME,
  trashRoot,
  createBatch,
  writeManifest,
  newManifest,
  listHistory,
  getUndoable,
  getInterrupted,
  summarize,
  undoLast,
  toPosixRel
};
