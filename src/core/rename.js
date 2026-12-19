'use strict';

/**
 * Step 1: Rename & Merge.
 * Gives every shot the name <prefix>_<number>, keeping JPG, HEIF, RAW and .xmp sidecars of one shot
 * together. What is renamed depends on "Gather" (A19, decided 2026-12-19):
 *  - without Gather: only photos directly in the working folder and in its own JPG/HEIF/RAW folders
 *    (by name, or found by content like JPEG/NEF). Other subfolders are never touched.
 *  - with Gather: photos from all subfolders are moved into the working folder and renamed.
 * The choice is part of the analysis, so the review list shows exactly what will change.
 *
 * Safety:
 *  - the prefix may only contain letters, digits, spaces, "-", "_" and "." (no path tricks)
 *  - every new name is checked BEFORE anything is renamed; any conflict -> nothing changes
 *  - a manifest (journal) is written first; if anything fails, all changes are reverted
 *  - files with different names are paired by capture time only when the match is unique
 */

const fs = require('fs').promises;
const path = require('path');
const C = require('./constants');
const { walkFiles, fileFingerprint, safeMove, exists, samePath, isStrictlyInside, isDirectory,
  normalizeForCompare, nameKey, toPosixRel, fromPosixRel, SafetyError } = require('./fsutil');
const { getCaptureTime, mapLimit } = require('./exif');
const history = require('./history');
const { excludedSet } = require('./selection');
const { resolveFolders } = require('./folders');

const PREFIX_RE = /^[\p{L}\p{N}](?:[\p{L}\p{N} _.-]{0,78}[\p{L}\p{N}_-])?$/u;

function validatePrefix(prefix) {
  return typeof prefix === 'string' && PREFIX_RE.test(prefix);
}

function validateStartNumber(n) {
  return Number.isInteger(n) && n >= 0 && n <= 9999999;
}

const isPhoto = ext => C.KEEPER_EXTENSIONS.has(ext) || C.RAW_EXTENSIONS.has(ext);

/**
 * The "type folders" (JPG / HEIF / RAW of one shoot) under the given parent folders: by name
 * (JPG, HEIF, RAW, ARW) or found by content (e.g. JPEG + NEF, the same rule Cleanup uses, U19).
 * Files in a type folder belong to the parent's shots, so JPEG/DSC1.jpg and NEF/DSC1.nef stay one
 * shot with one number (A20: before, they got different numbers and the pair was broken).
 */
async function typeFolders(parents) {
  const set = new Set();
  for (const parent of parents) {
    let found = null;
    try { found = await resolveFolders(parent); } catch (err) { found = null; }
    if (found && found.status === 'ok') {
      for (const d of [...found.keeperDirs, found.rawDir]) set.add(normalizeForCompare(d));
    }
  }
  return set;
}

/** options.merge ("Gather"): rename photos from all subfolders (moving them here), or only this folder's. */
async function analyzeRename(root, { merge = false } = {}) {
  merge = merge === true;
  const blockers = [];
  if (await history.getInterrupted(root)) blockers.push('INTERRUPTED_OPERATION');

  const all = await walkFiles(root);
  const allPhotoPaths = all.filter(f => isPhoto(path.extname(f).toLowerCase()));
  const sidecarPaths = all.filter(f => C.SIDECAR_EXTENSIONS.has(path.extname(f).toLowerCase()));
  const leftoverTemps = all.filter(f => f.toLowerCase().includes(C.TEMP_SUFFIX)).length;

  // Which folder's shot each photo belongs to (a type folder counts as its parent folder).
  const photoDirs = [...new Set(allPhotoPaths.map(p => path.dirname(p)))];
  const parents = [...new Set(photoDirs.filter(d => isStrictlyInside(d, root)).map(d => path.dirname(d)))];
  const typed = await typeFolders(parents);
  const shotDir = dir => {
    const isType = C.TYPE_DIR_NAMES.has(path.basename(dir).toLowerCase()) || typed.has(normalizeForCompare(dir));
    return isType && isStrictlyInside(dir, root) ? path.dirname(dir) : dir;
  };

  // Without Gather, photos in other subfolders are left alone (counted, so the user can be told).
  const outsideFolders = new Set();
  let outsideFiles = 0;
  const photoPaths = [];
  for (const p of allPhotoPaths) {
    if (merge || samePath(shotDir(path.dirname(p)), root)) { photoPaths.push(p); continue; }
    outsideFiles++;
    outsideFolders.add(path.relative(root, p).split(path.sep)[0]);
  }

  const times = await mapLimit(photoPaths, 16, getCaptureTime);
  const photos = photoPaths.map((p, i) => ({
    path: p,
    ext: path.extname(p).toLowerCase(),
    origExt: path.extname(p), // the new name keeps the camera's letter case (.ARW stays .ARW)
    time: times[i].time,
    fromExif: times[i].fromExif
  }));

  // 1) Group by folder + file name. JPG/HEIF/RAW/ARW subfolders count as their parent folder,
  //    so JPG/DSC1.jpg and RAW/DSC1.arw are one shot.
  const groups = new Map();
  for (const ph of photos) {
    const parsed = path.parse(ph.path);
    const groupDir = shotDir(parsed.dir);
    const key = `${normalizeForCompare(groupDir)}|${nameKey(parsed.name)}`;
    if (!groups.has(key)) groups.set(key, { key, dir: groupDir, stem: parsed.name, files: [], time: Infinity, pairedByTime: false });
    const g = groups.get(key);
    g.files.push(ph);
    g.time = Math.min(g.time, ph.time);
  }

  // 2) Pair a JPG-only shot with a RAW-only shot by EXIF capture time, but only when it is
  //    unambiguous: exactly one candidate on each side. Ambiguous cases stay separate.
  const byDir = new Map();
  for (const g of groups.values()) {
    const d = normalizeForCompare(g.dir);
    if (!byDir.has(d)) byDir.set(d, []);
    byDir.get(d).push(g);
  }
  const hasKeeper = g => g.files.some(f => C.KEEPER_EXTENSIONS.has(f.ext));
  const hasRaw = g => g.files.some(f => C.RAW_EXTENSIONS.has(f.ext));
  const exifTime = g => (g.files.every(f => f.fromExif) ? g.time : null);
  let pairedByTime = 0;
  for (const list of byDir.values()) {
    const keeperOnly = list.filter(g => hasKeeper(g) && !hasRaw(g) && exifTime(g) !== null);
    const rawOnly = list.filter(g => hasRaw(g) && !hasKeeper(g) && exifTime(g) !== null);
    if (!keeperOnly.length || !rawOnly.length) continue;
    const near = (a, b) => Math.abs(a.time - b.time) < C.PAIRING_TOLERANCE_MS;
    for (const k of keeperOnly) {
      const rs = rawOnly.filter(r => near(k, r));
      if (rs.length !== 1) continue;
      const r = rs[0];
      if (keeperOnly.filter(k2 => near(k2, r)).length !== 1) continue;
      if (!groups.has(r.key)) continue;
      k.files.push(...r.files);
      k.time = Math.min(k.time, r.time);
      k.pairedByTime = true;
      groups.delete(r.key);
      pairedByTime++;
    }
  }

  // 3) Attach .xmp sidecars ("DSC1.xmp" or "DSC1.ARW.xmp") to the shot they belong to.
  const sidecarIndex = new Map();
  for (const s of sidecarPaths) sidecarIndex.set(normalizeForCompare(s), s);
  const usedSidecars = new Set();
  for (const g of groups.values()) {
    g.sidecars = [];
    for (const f of g.files) {
      const parsed = path.parse(f.path);
      const options = [
        { p: path.join(parsed.dir, parsed.name + '.xmp'), style: 'stem' },
        { p: f.path + '.xmp', style: 'full', photoExt: f.origExt }
      ];
      for (const o of options) {
        const key = normalizeForCompare(o.p);
        if (sidecarIndex.has(key) && !usedSidecars.has(key)) {
          usedSidecars.add(key);
          const real = sidecarIndex.get(key);
          g.sidecars.push({ path: real, style: o.style, photoExt: o.photoExt, ext: path.extname(real) });
        }
      }
    }
  }

  const groupList = [...groups.values()];
  // Stable id of each shot (folder + name), used when the user unticks shots in the review list.
  for (const g of groupList) g.id = `${toPosixRel(path.relative(root, g.dir)) || '.'}|${nameKey(g.stem)}`;
  let pairs = 0, keeperOnlyCount = 0, rawOnlyCount = 0;
  for (const g of groupList) {
    if (hasKeeper(g) && hasRaw(g)) pairs++;
    else if (hasKeeper(g)) keeperOnlyCount++;
    else rawOnlyCount++;
  }

  // Fingerprint of every file involved, to detect changes before executing.
  const involved = [...photoPaths, ...usedSidecars].map(p => sidecarIndex.get(p) || p);
  const fingerprint = [];
  for (const p of involved.sort()) fingerprint.push({ rel: toPosixRel(path.relative(root, p)), ...(await fileFingerprint(p)) });

  return {
    ok: blockers.length === 0,
    blockers,
    merge,
    // Without Gather: photos in other subfolders that are left as they are.
    outside: { files: outsideFiles, folders: [...outsideFolders].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) },
    totalGroups: groupList.length,
    totalFiles: photoPaths.length,
    sidecarCount: usedSidecars.size,
    pairs,
    keeperOnly: keeperOnlyCount,
    rawOnly: rawOnlyCount,
    pairedByTime,
    leftoverTemps,
    groups: groupList,
    fingerprint
  };
}

/** Builds the full list of renames for the given options and checks it for conflicts. */
async function prepareRename(root, analysis, options) {
  const { prefix, startNumber, sortOrder, merge } = options || {};
  if (!validatePrefix(prefix)) throw new SafetyError('INVALID_PREFIX');
  if (!validateStartNumber(startNumber)) throw new SafetyError('INVALID_START_NUMBER');
  if (!analysis || !analysis.ok) throw new SafetyError('PLAN_INVALID');
  // The analysis was made for one Gather choice; a different choice needs a new analysis.
  if ((merge === true) !== (analysis.merge === true)) throw new SafetyError('PLAN_INVALID');

  // Shots the user unticked keep their names, are not numbered, and stay where they are. They
  // are not in `originals` below, so a new name that would land on one of them is a conflict.
  const skip = excludedSet(analysis.groups.map(g => g.id), options.exclude);
  const groups = analysis.groups.filter(g => !skip.has(g.id));
  if (sortOrder === 'name') {
    groups.sort((a, b) => a.dir.localeCompare(b.dir) ||
      a.stem.localeCompare(b.stem, undefined, { numeric: true, sensitivity: 'base' }));
  } else {
    groups.sort((a, b) => (a.time - b.time) || a.key.localeCompare(b.key));
  }

  const moves = [];
  let n = startNumber;
  for (const g of groups) {
    const base = `${prefix}_${n++}`;
    for (const f of g.files) {
      const dir = merge ? root : path.dirname(f.path);
      moves.push({ from: f.path, to: path.join(dir, base + f.origExt) });
    }
    for (const s of g.sidecars) {
      const dir = merge ? root : path.dirname(s.path);
      const name = s.style === 'full' ? `${base}${s.photoExt}${s.ext}` : `${base}${s.ext}`;
      moves.push({ from: s.path, to: path.join(dir, name) });
    }
  }

  const active = moves.filter(m => !samePath(m.from, m.to));
  const originals = new Set(moves.map(m => normalizeForCompare(m.from)));
  const conflicts = [];
  const seen = new Map();
  for (const m of moves) {
    const key = normalizeForCompare(m.to);
    if (seen.has(key)) conflicts.push({ type: 'DUPLICATE_TARGET', file: toPosixRel(path.relative(root, m.to)) });
    seen.set(key, m);
  }
  for (const m of active) {
    if (!originals.has(normalizeForCompare(m.to)) && await exists(m.to)) {
      conflicts.push({ type: 'TARGET_EXISTS', file: toPosixRel(path.relative(root, m.to)) });
    }
    if (await exists(m.from + C.TEMP_SUFFIX)) {
      conflicts.push({ type: 'TEMP_EXISTS', file: toPosixRel(path.relative(root, m.from + C.TEMP_SUFFIX)) });
    }
  }

  const rel = p => toPosixRel(path.relative(root, p));
  // With "gather", how many different sub-folders files will be taken out of (shown to the user).
  const fromFolders = merge
    ? new Set(active.map(m => path.dirname(m.from)).filter(d => !samePath(d, root)).map(normalizeForCompare)).size
    : 0;
  return {
    fromFolders,
    ok: conflicts.length === 0,
    conflicts: conflicts.slice(0, 50),
    conflictCount: conflicts.length,
    options: { prefix, startNumber, sortOrder: sortOrder === 'name' ? 'name' : 'date', merge: !!merge, exclude: [...skip].sort() },
    skipped: skip.size,
    entries: active.map(m => ({ from: rel(m.from), to: rel(m.to) })),
    unchanged: moves.length - active.length,
    preview: active.slice(0, 8).map(m => ({ from: rel(m.from), to: rel(m.to) })),
    requiresTypedConfirmation: active.length > C.LARGE_OPERATION_FILES
  };
}

function sameFingerprint(a, b) {
  return a.length === b.length && a.every((x, i) => x.rel === b[i].rel && x.size === b[i].size && x.mtimeMs === b[i].mtimeMs);
}

function sameEntries(a, b) {
  return a.length === b.length && a.every((x, i) => x.from === b[i].from && x.to === b[i].to);
}

async function executeRename(root, analysis, prepared, { appVersion } = {}) {
  if (!prepared || !prepared.ok) throw new SafetyError('PLAN_INVALID');
  // Re-check everything right before starting.
  const fresh = await analyzeRename(root, { merge: analysis.merge });
  if (!fresh.ok || !sameFingerprint(fresh.fingerprint, analysis.fingerprint)) throw new SafetyError('CHANGED_SINCE_ANALYSIS');
  const again = await prepareRename(root, fresh, prepared.options);
  if (!again.ok || !sameEntries(again.entries, prepared.entries)) throw new SafetyError('CHANGED_SINCE_ANALYSIS');
  if (prepared.entries.length === 0) throw new SafetyError('NOTHING_TO_DO');

  const batch = await history.createBatch(root, 'rename');
  const entries = prepared.entries.map(e => ({ type: 'file', from: e.from, temp: e.from + C.TEMP_SUFFIX, to: e.to, state: 'planned' }));
  await history.recordSizes(root, entries);
  const { exclude, ...details } = prepared.options;
  const manifest = history.newManifest(root, batch, 'rename', entries, appVersion, { ...details, leftOutByUser: exclude.length });
  manifest.phase = 'pass1';
  await history.writeManifest(batch.dir, manifest);
  const abs = r => fromPosixRel(root, r);

  try {
    // Pass 1: every file to a temporary name (so names can be swapped safely).
    for (const e of entries) {
      await safeMove(abs(e.from), abs(e.temp));
      e.state = 'temp';
    }
    // Pass 2: temporary name -> final name. Recorded first, so Undo knows which pass was running.
    manifest.phase = 'pass2';
    await history.writeManifest(batch.dir, manifest);
    for (const e of entries) {
      await safeMove(abs(e.temp), abs(e.to));
      e.state = 'moved';
    }
  } catch (err) {
    manifest.status = 'failed';
    manifest.error = err.code || err.message;
    await history.writeManifest(batch.dir, manifest);
    const undo = await history.undoLast(root, { appVersion });
    return { ok: false, code: undo.ok ? 'FAILED_AND_REVERTED' : 'FAILED_REVERT_INCOMPLETE', error: err.code || err.message, undo };
  }

  // Count files now: the folder entries added below share this list (manifest.entries).
  const renamedFiles = entries.length;

  // Merge: folders that are now empty are moved into this operation's trash folder.
  const movedDirs = [];
  if (prepared.options.merge) {
    const candidates = new Set();
    for (const e of entries) {
      let d = path.dirname(abs(e.from));
      while (isStrictlyInside(d, root)) {
        candidates.add(d);
        d = path.dirname(d);
      }
    }
    const ordered = [...candidates].sort((a, b) => b.split(path.sep).length - a.split(path.sep).length);
    for (const d of ordered) {
      try {
        if (!(await isDirectory(d))) continue;
        if ((await fs.readdir(d)).length !== 0) continue;
        const relDir = toPosixRel(path.relative(root, d));
        const target = `${toPosixRel(path.relative(root, batch.dir))}/folders/${relDir}`;
        await safeMove(d, abs(target));
        manifest.entries.push({ type: 'dir', from: relDir, to: target, state: 'moved' });
        movedDirs.push(relDir);
      } catch (err) {
        // A folder that can't be moved simply stays where it is.
      }
    }
  }

  manifest.status = 'done';
  manifest.phase = 'done';
  manifest.finishedAt = new Date().toISOString();
  await history.writeManifest(batch.dir, manifest);
  return { ok: true, renamed: renamedFiles, movedDirs, batchDir: batch.dir };
}

/** The shots of a rename analysis, for the review list: [{ id, files: [paths relative to root] }]. */
function renameShots(root, analysis) {
  return analysis.groups
    .map(g => ({ id: g.id, files: [...g.files.map(f => f.path), ...g.sidecars.map(s => s.path)].map(p => toPosixRel(path.relative(root, p))) }))
    .sort((a, b) => a.files[0].localeCompare(b.files[0], undefined, { numeric: true }));
}

module.exports = { analyzeRename, prepareRename, executeRename, renameShots, validatePrefix, validateStartNumber };
