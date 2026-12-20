'use strict';

/**
 * Operation history ("manifests") and Undo.
 *
 * Every operation that moves or renames files gets its own batch folder:
 *   <working folder>/_OrphanRawCleaner_Trash/<operation>_<date>_<time>/
 * containing history.json (read by the app) and history.csv (for humans / Excel). Batches made by
 * builds before 2026-12-19 use the names manifest.json / manifest.csv: they are still read, and
 * keep their names when updated.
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
const { TRASH_DIR_NAME, HISTORY_JSON, HISTORY_CSV, LEGACY_HISTORY_JSON, LEGACY_HISTORY_CSV, SKIPPED_DIR_NAMES } = require('./constants');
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

/**
 * The file names this batch uses: history.json/.csv, or manifest.json/.csv for a batch made by an
 * older build (only when it has the old file and not the new one), so one batch never has two
 * different records.
 */
async function recordNames(batchDir) {
  const legacy = !(await exists(path.join(batchDir, HISTORY_JSON))) && (await exists(path.join(batchDir, LEGACY_HISTORY_JSON)));
  return legacy ? { json: LEGACY_HISTORY_JSON, csv: LEGACY_HISTORY_CSV } : { json: HISTORY_JSON, csv: HISTORY_CSV };
}

/** Full path of the batch's spreadsheet list (history.csv, or manifest.csv in older batches). */
async function historyCsvPath(batchDir) {
  return path.join(batchDir, (await recordNames(batchDir)).csv);
}

/** Writes history.json safely (temp file + rename) and a human-readable history.csv. */
async function writeManifest(batchDir, manifest) {
  const names = await recordNames(batchDir);
  const jsonPath = path.join(batchDir, names.json);
  const tmpPath = jsonPath + '.writing';
  await fs.writeFile(tmpPath, JSON.stringify(manifest, null, 2), 'utf8');
  await fs.rm(jsonPath, { force: true }); // our own manifest file only
  await fs.rename(tmpPath, jsonPath);

  const lines = [['type', 'original_location', 'new_location', 'state', 'error'].join(',')];
  for (const e of manifest.entries) {
    lines.push([e.type, e.from, e.to, e.state, e.error || ''].map(csvCell).join(','));
  }
  // BOM so Excel opens Polish characters correctly.
  await fs.writeFile(path.join(batchDir, names.csv), '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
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

/**
 * Records each file's size in its manifest entry (before anything moves), so Undo can recognise
 * the file if it is later found somewhere else (A19). Manifests from before 2026-12-19 have no size.
 */
async function recordSizes(root, entries) {
  for (const e of entries) {
    if (e.type !== 'file') continue;
    try { e.size = (await fs.stat(fromPosixRel(root, e.from))).size; } catch (err) { /* checked again when moving */ }
  }
}

/**
 * Every file in the working folder by lower-case name, for finding moved files (A19). Includes
 * subfolders' own trash folders (a step there may have moved the file) and, since A23, this
 * folder's own trash: a RAW that a newer step set aside there (for example a Clean up whose history
 * file was deleted by hand) is then reported where it is, never as "not found". Read-only.
 */
async function indexFilesByName(root) {
  const index = new Map();
  async function visit(dir) {
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch (err) { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        const lower = e.name.toLowerCase();
        if (SKIPPED_DIR_NAMES.has(lower) && lower !== TRASH_DIR_NAME.toLowerCase()) continue; // system folders
        await visit(full);
      } else if (e.isFile()) {
        const key = e.name.toLowerCase();
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(full);
      }
    }
  }
  await visit(root);
  return index;
}

/** Where a file this operation lost track of is now: same name (old or new) and, if known, same size. */
async function findElsewhere(root, index, e) {
  const names = new Set([e.to, e.from, e.temp].filter(Boolean).map(r => path.posix.basename(r).toLowerCase()));
  for (const name of names) {
    for (const full of index.get(name) || []) {
      if (e.size !== undefined) {
        try { if ((await fs.stat(full)).size !== e.size) continue; } catch (err) { continue; }
      }
      return toPosixRel(path.relative(root, full));
    }
  }
  return null;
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
      const manifest = JSON.parse(await fs.readFile(path.join(batchDir, (await recordNames(batchDir)).json), 'utf8'));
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

// The name createBatch gives a step's folder: <operation>_<date>_<time>, maybe with _2, _3…
const BATCH_NAME = /^(rename|split|cleanup)_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(_\d+)?$/;

const RECORD_FILES = new Set([HISTORY_JSON, HISTORY_CSV, LEGACY_HISTORY_JSON, LEGACY_HISTORY_CSV].map(n => n.toLowerCase()));

/** The user's files in a step's folder (its own record files, history.csv etc., not counted). */
async function countFiles(dir) {
  let n = 0;
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch (err) { return 0; }
  for (const e of entries) {
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) n += await countFiles(path.join(dir, e.name));
    else if (e.isFile() && !RECORD_FILES.has(e.name.toLowerCase())) n++;
  }
  return n;
}

/**
 * L24: a step's folder in the trash whose history file is gone or unreadable (usually deleted by
 * hand). Undo can't reverse that step, so the window says so, and how many files the folder still
 * holds (for Clean up: the RAWs it set aside). Read-only, newest name first.
 */
async function findLostRecords(root) {
  const dir = trashRoot(root);
  if (!(await isDirectory(dir))) return [];
  const known = new Set((await listHistory(root)).map(h => path.basename(h.batchDir).toLowerCase()));
  const lost = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !BATCH_NAME.test(entry.name) || known.has(entry.name.toLowerCase())) continue;
    lost.push({ name: entry.name, operation: entry.name.split('_')[0], files: await countFiles(path.join(dir, entry.name)) });
  }
  return lost.sort((a, b) => (a.name < b.name ? 1 : -1));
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
  let alreadyHome = 0; // files that were found at their original place (never moved, or already back)
  const undoTag = `.orc-undo-${manifest.sequence}`;

  // Pass 1: move every file from wherever it is now to a unique temporary name next to it.
  // (Needed because renames can swap names: A->B and B->A.)
  const parked = [];
  let index = null; // built only when a file is missing (A19)
  // Rename works in two passes (original -> temporary name -> final name). Until the second pass
  // has started, a file is either at its original place or at its temporary name; its final name
  // may still belong to ANOTHER original file, so it must not be looked at.
  const secondPassStarted = manifest.phase === 'pass2' || manifest.phase === 'done';
  for (const e of fileEntries) {
    const candidates = e.temp
      ? (secondPassStarted ? [e.temp, e.to] : [e.temp])
      : [e.to];
    // A22: an earlier Undo of this operation may have stopped (crash, power cut, app closed)
    // between its two passes, leaving the file under its temporary Undo name. That name is unique
    // to this operation, so look for it first and finish moving the file home from there.
    let parkedAt = null;
    for (const c of candidates) {
      if (await exists(abs(c + undoTag))) { parkedAt = c; break; }
    }
    if (parkedAt) {
      parked.push({ e, current: parkedAt, parkedRel: parkedAt + undoTag });
      continue;
    }
    let current = null;
    for (const c of candidates) {
      if (await exists(abs(c))) { current = c; break; }
    }
    if (!current) {
      if (await exists(abs(e.from))) {
        e.state = 'restored'; // never moved, or already back
        delete e.error;
        delete e.foundAt;
        alreadyHome++;
        continue;
      }
      // A19: before calling a file missing, look for it in the whole folder. A later step (for
      // example in a subfolder) may have moved it. Then it is NOT reported as deleted, and this
      // Undo stays open, so it can be finished once the file is back.
      if (!index) index = await indexFilesByName(root);
      const foundAt = await findElsewhere(root, index, e);
      if (foundAt) {
        e.state = 'moved-elsewhere';
        e.foundAt = foundAt;
        e.error = 'found at ' + foundAt; // shown in history.csv
        problems.push({ code: 'FILE_MOVED_ELSEWHERE', file: e.from, foundAt });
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
      delete p.e.foundAt;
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
  // The missing files stay listed in the manifest (state 'missing') and in history.csv.
  const retryable = problems.filter(p => p.code !== 'FILE_MISSING');
  const finished = problems.length === 0 || (finishWhenOnlyMissing && retryable.length === 0);
  manifest.status = finished ? 'undone' : 'undo-partial';
  manifest.undoneAt = new Date().toISOString();
  manifest.undoneByVersion = appVersion || 'unknown';
  await writeManifest(batchDir, manifest);
  return { ok: problems.length === 0, finished, code: problems.length ? 'UNDO_PARTIAL' : 'UNDONE', operation: manifest.operation, restored, alreadyHome, problems, batchDir };
}

module.exports = {
  APP_NAME,
  historyCsvPath,
  trashRoot,
  createBatch,
  recordSizes,
  writeManifest,
  newManifest,
  listHistory,
  findLostRecords,
  getUndoable,
  getInterrupted,
  summarize,
  undoLast,
  toPosixRel
};
