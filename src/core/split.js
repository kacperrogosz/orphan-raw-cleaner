'use strict';

/**
 * Step 2: Split JPG / RAW.
 * Moves files lying directly in the working folder (not in subfolders):
 *   JPG -> JPG/, HEIF -> HEIF/, RAW -> RAW/ (or the existing ARW/ folder from older versions),
 *   .xmp sidecars of RAW files -> next to their RAW.
 * If any destination name is already taken, NOTHING is moved (renaming one file of a pair
 * with a suffix would break the pair and make its RAW look orphaned later).
 */

const fs = require('fs').promises;
const path = require('path');
const C = require('./constants');
const { findChildDir, nameKey, fileFingerprint, safeMove, exists, toPosixRel, fromPosixRel, SafetyError } = require('./fsutil');
const history = require('./history');
const { excludedSet } = require('./selection');

async function analyzeSplit(root) {
  const blockers = [];
  if (await history.getInterrupted(root)) blockers.push('INTERRUPTED_OPERATION');

  const jpgDir = (await findChildDir(root, C.JPG_DIR)) || path.join(root, C.JPG_DIR);
  const heifDir = (await findChildDir(root, C.HEIF_DIR)) || path.join(root, C.HEIF_DIR);
  const rawDir = (await findChildDir(root, C.RAW_DIR)) || (await findChildDir(root, C.LEGACY_RAW_DIR)) || path.join(root, C.RAW_DIR);

  const entries = await fs.readdir(root, { withFileTypes: true });
  const files = entries.filter(e => e.isFile()).map(e => e.name);
  const rawStems = new Set(files.filter(n => C.RAW_EXTENSIONS.has(path.extname(n).toLowerCase()))
    .map(n => nameKey(path.parse(n).name)));
  const rawNames = new Set(files.filter(n => C.RAW_EXTENSIONS.has(path.extname(n).toLowerCase())).map(nameKey));

  const moves = [];
  let jpgCount = 0, heifCount = 0, rawCount = 0, sidecarCount = 0;
  for (const name of files) {
    const ext = path.extname(name).toLowerCase();
    let destDir = null;
    // One shot = files with the same name (JPG, HEIF, RAW, and the RAW's .xmp). The user ticks or
    // unticks whole shots, so a pair is never split up by the selection.
    let shot = nameKey(path.parse(name).name);
    if (C.JPG_EXTENSIONS.has(ext)) { destDir = jpgDir; jpgCount++; }
    else if (C.HEIF_EXTENSIONS.has(ext)) { destDir = heifDir; heifCount++; }
    else if (C.RAW_EXTENSIONS.has(ext)) { destDir = rawDir; rawCount++; }
    else if (C.SIDECAR_EXTENSIONS.has(ext)) {
      const base = nameKey(name.slice(0, -ext.length));
      if (rawNames.has(base)) { destDir = rawDir; sidecarCount++; shot = nameKey(path.parse(base).name); }
      else if (rawStems.has(shot)) { destDir = rawDir; sidecarCount++; }
    }
    if (!destDir) continue;
    const src = path.join(root, name);
    moves.push({
      shot,
      from: toPosixRel(name),
      to: toPosixRel(path.relative(root, path.join(destDir, name))),
      ...(await fileFingerprint(src))
    });
  }
  moves.sort((a, b) => a.from.localeCompare(b.from));

  const conflicts = [];
  for (const m of moves) {
    if (await exists(fromPosixRel(root, m.to))) conflicts.push(m.to);
  }
  if (conflicts.length) blockers.push('NAME_CONFLICTS');

  return {
    ok: blockers.length === 0,
    blockers,
    conflicts,
    jpgCount,
    heifCount,
    rawCount,
    sidecarCount,
    moves,
    requiresTypedConfirmation: moves.length > C.LARGE_OPERATION_FILES
  };
}

function sameMoves(a, b) {
  return a.length === b.length &&
    a.every((x, i) => x.from === b[i].from && x.to === b[i].to && x.size === b[i].size && x.mtimeMs === b[i].mtimeMs);
}

/** The shots of a split plan, for the review list: [{ id, files: [file names] }]. */
function splitShots(plan) {
  const shots = new Map();
  for (const m of plan.moves) {
    if (!shots.has(m.shot)) shots.set(m.shot, { id: m.shot, files: [] });
    shots.get(m.shot).files.push(m.from);
  }
  return [...shots.values()].sort((a, b) => a.files[0].localeCompare(b.files[0], undefined, { numeric: true }));
}

/**
 * Moves the files of `plan`, minus the shots the user unticked (`exclude`, a list of shot ids
 * from the plan). Re-analyzes first: if anything changed in the meantime, nothing is moved.
 */
async function executeSplit(root, plan, { appVersion, exclude } = {}) {
  if (!plan || !plan.ok) throw new SafetyError('PLAN_INVALID');
  const skip = excludedSet(plan.moves.map(m => m.shot), exclude);
  const fresh = await analyzeSplit(root);
  if (!fresh.ok || !sameMoves(fresh.moves, plan.moves)) throw new SafetyError('CHANGED_SINCE_ANALYSIS');
  const chosen = plan.moves.filter(m => !skip.has(m.shot));
  if (chosen.length === 0) throw new SafetyError('NOTHING_TO_DO');

  const batch = await history.createBatch(root, 'split');
  const entries = chosen.map(m => ({ type: 'file', from: m.from, to: m.to, state: 'planned' }));
  await history.recordSizes(root, entries);
  const manifest = history.newManifest(root, batch, 'split', entries, appVersion, { leftOutByUser: skip.size });
  // Remember which destination folders (JPG/HEIF/RAW) do not exist yet, so Undo can remove them
  // again (only if they are empty).
  manifest.createdDirs = [];
  for (const d of new Set(entries.map(e => path.posix.dirname(e.to)))) {
    if (d !== '.' && !(await exists(fromPosixRel(root, d)))) manifest.createdDirs.push(d);
  }
  await history.writeManifest(batch.dir, manifest);

  const failures = [];
  for (const e of entries) {
    try {
      await safeMove(fromPosixRel(root, e.from), fromPosixRel(root, e.to));
      e.state = 'moved';
    } catch (err) {
      e.state = 'failed';
      e.error = err.code || err.message;
      failures.push({ file: e.from, code: err.code || 'MOVE_FAILED' });
    }
  }
  manifest.status = failures.length ? 'done-with-errors' : 'done';
  manifest.finishedAt = new Date().toISOString();
  await history.writeManifest(batch.dir, manifest);
  return {
    ok: failures.length === 0,
    movedJpg: entries.filter(e => e.state === 'moved' && C.JPG_EXTENSIONS.has(path.extname(e.from).toLowerCase())).length,
    movedHeif: entries.filter(e => e.state === 'moved' && C.HEIF_EXTENSIONS.has(path.extname(e.from).toLowerCase())).length,
    movedRaw: entries.filter(e => e.state === 'moved' && C.RAW_EXTENSIONS.has(path.extname(e.from).toLowerCase())).length,
    skipped: skip.size,
    failures,
    batchDir: batch.dir
  };
}

module.exports = { analyzeSplit, executeSplit, splitShots };
