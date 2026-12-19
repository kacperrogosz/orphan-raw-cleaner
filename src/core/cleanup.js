'use strict';

/**
 * Step 3: Clean up orphaned RAWs.
 *
 * Only two places are compared (which folders: see folders.js, U19):
 *   keepers: every JPG/HEIF file anywhere inside the JPG folder(s) ("JPG", "HEIF", or found by content)
 *   RAWs:    every RAW file anywhere inside the one RAW folder ("RAW"/"ARW", found, or picked by the user)
 * A RAW is kept if ANY keeper has the same file name (ignoring extension, letter case and the
 * Unicode form of accented letters). Extra safety nets, which only ever keep MORE files:
 *  - a JPG/HEIF with the same name ANYWHERE else in the working folder (e.g. "Selects/",
 *    "JPG/.picks/", or left inside "RAW/") keeps the RAW too; those RAWs are listed for the user;
 *  - a keeper whose capture time is within 90 ms of the RAW keeps it, when that keeper has no
 *    same-named RAW, or its same-named RAW was shot at a different moment (a renamed JPG).
 * Files outside the RAW folder are never touched.
 */

const path = require('path');
const C = require('./constants');
const { walkFiles, nameKey, fileFingerprint, safeMove, toPosixRel, fromPosixRel, SafetyError } = require('./fsutil');
const { getCaptureTime, mapLimit } = require('./exif');
const history = require('./history');
const { excludedSet } = require('./selection');
const { resolveFolders } = require('./folders');

const stemKey = file => nameKey(path.parse(file).name);
const isKeeper = f => C.KEEPER_EXTENSIONS.has(path.extname(f).toLowerCase());
const isRaw = f => C.RAW_EXTENSIONS.has(path.extname(f).toLowerCase());

/**
 * `folders` ({ jpg, raw }: folder names) is the user's pick when the app could not tell which
 * folders to compare. Without it the folders are found automatically.
 */
async function analyzeCleanup(root, { folders } = {}) {
  const blockers = [];
  const interrupted = await history.getInterrupted(root);
  if (interrupted) blockers.push('INTERRUPTED_OPERATION');

  const found = await resolveFolders(root, folders);
  if (found.status === 'missing') return { ok: false, blockers: [...blockers, ...found.blockers] };
  if (found.status === 'unclear') return { ok: false, blockers: [...blockers, 'FOLDERS_UNCLEAR'], pickFolders: found.choice };
  const { keeperDirs, rawDir } = found;

  const keeperFiles = [];
  for (const dir of keeperDirs) {
    // Hidden sub-folders (e.g. "JPG/.picks") count too: a keeper is a keeper wherever it sits.
    for (const f of await walkFiles(dir, { includeHidden: true })) {
      if (isKeeper(f)) keeperFiles.push(f);
    }
  }
  const rawFiles = (await walkFiles(rawDir)).filter(isRaw);

  // Everything else in the working folder: RAWs there are reported but never touched, and
  // JPG/HEIF files there (picks moved to "Selects", a JPG left in "RAW"...) protect their RAW.
  const keeperSet = new Set(keeperFiles);
  const rawSet = new Set(rawFiles);
  const everything = await walkFiles(root, { includeHidden: true });
  const rawElsewhere = everything.filter(f => isRaw(f) && !rawSet.has(f)).length;
  const outsideKeepers = new Map(); // stem -> first file found
  for (const f of everything) {
    if (isKeeper(f) && !keeperSet.has(f) && !outsideKeepers.has(stemKey(f))) outsideKeepers.set(stemKey(f), f);
  }

  if (keeperFiles.length === 0) blockers.push('NO_KEEPERS');

  const keeperStems = new Set(keeperFiles.map(stemKey));
  let candidates = rawFiles.filter(f => !keeperStems.has(stemKey(f)));

  // Safety net 1: a same-named JPG/HEIF elsewhere in the working folder keeps the RAW.
  const keptByKeeperElsewhere = [];
  candidates = candidates.filter(f => {
    const other = outsideKeepers.get(stemKey(f));
    if (!other) return true;
    keptByKeeperElsewhere.push({ raw: toPosixRel(path.relative(root, f)), keeper: toPosixRel(path.relative(root, other)) });
    return false;
  });
  keptByKeeperElsewhere.sort((a, b) => a.raw.localeCompare(b.raw, undefined, { numeric: true }));

  // Safety net 2 (capture time): a keeper may be the JPG of a candidate RAW under another name.
  // Keepers checked: those with no same-named RAW, and those whose same-named RAW was shot at a
  // different moment (the JPG was renamed to another shot's name). A keeper that matches its own
  // RAW in time is that RAW's JPG, so it is not used (this keeps bursts precise).
  let rescuedByTime = 0;
  if (candidates.length > 0) {
    const rawByStem = new Map();
    for (const f of rawFiles) {
      const k = stemKey(f);
      if (!rawByStem.has(k)) rawByStem.set(k, []);
      rawByStem.get(k).push(f);
    }
    const near = (a, b) => Math.abs(a - b) < C.PAIRING_TOLERANCE_MS;
    const timeOf = new Map();
    const timesFor = async files => {
      const todo = files.filter(f => !timeOf.has(f));
      (await mapLimit(todo, 16, getCaptureTime)).forEach((t, i) => timeOf.set(todo[i], t));
    };
    const lonely = keeperFiles.filter(f => !rawByStem.has(stemKey(f)));
    await timesFor([...candidates, ...keeperFiles]);
    const candTimes = candidates.map(c => timeOf.get(c).time);
    // Only keepers shot at the same moment as some candidate can matter; read just their RAWs.
    const named = keeperFiles.filter(f => rawByStem.has(stemKey(f)) && candTimes.some(ct => near(ct, timeOf.get(f).time)));
    await timesFor(named.flatMap(f => rawByStem.get(stemKey(f))));
    const suspect = named.filter(k => {
      const kt = timeOf.get(k);
      if (!kt.fromExif) return false;
      return rawByStem.get(stemKey(k)).every(r => timeOf.get(r).fromExif && !near(timeOf.get(r).time, kt.time));
    });
    const keeperTimes = [...lonely, ...suspect].map(f => timeOf.get(f).time);
    const keep = new Set(candidates.filter(c => keeperTimes.some(kt => near(kt, timeOf.get(c).time))));
    rescuedByTime = keep.size;
    candidates = candidates.filter(f => !keep.has(f));
  }

  const orphans = [];
  for (const f of candidates) {
    orphans.push({ rel: toPosixRel(path.relative(root, f)), ...(await fileFingerprint(f)) });
  }
  orphans.sort((a, b) => a.rel.localeCompare(b.rel, undefined, { numeric: true }));

  // Sidecar files (.xmp edits) of orphaned RAWs travel with them: "DSC1.xmp" and "DSC1.ARW.xmp".
  // `owners` lists the orphaned RAW(s) a sidecar belongs to: if the user leaves one of them out,
  // the sidecar stays with it.
  const relOf = f => toPosixRel(path.relative(root, f));
  const orphanKeys = new Map(); // folder + name without extension -> orphan RAWs
  const orphanNames = new Map(); // full name -> orphan RAW
  for (const f of candidates) {
    const key = path.join(path.dirname(f), stemKey(f)).toLowerCase();
    if (!orphanKeys.has(key)) orphanKeys.set(key, []);
    orphanKeys.get(key).push(relOf(f));
    orphanNames.set(nameKey(f), relOf(f));
  }
  const sidecars = [];
  for (const f of await walkFiles(rawDir)) {
    if (!C.SIDECAR_EXTENSIONS.has(path.extname(f).toLowerCase())) continue;
    const withoutExt = nameKey(f.slice(0, -path.extname(f).length));
    const key = path.join(path.dirname(f), stemKey(f)).toLowerCase();
    const owners = new Set(orphanKeys.get(key) || []);
    if (orphanNames.has(withoutExt)) owners.add(orphanNames.get(withoutExt));
    if (owners.size) {
      sidecars.push({ rel: relOf(f), owners: [...owners].sort(), ...(await fileFingerprint(f)) });
    }
  }
  sidecars.sort((a, b) => a.rel.localeCompare(b.rel));

  const orphanRatio = rawFiles.length ? orphans.length / rawFiles.length : 0;
  const warnings = [];
  // Not when there are no JPG/HEIF files at all: then the red NO_KEEPERS block already stops
  // the cleanup, and a second "100% would be moved" warning only confuses (manual test 2026-12-19).
  if (keeperFiles.length > 0 && orphanRatio > C.ORPHAN_RATIO_WARNING) warnings.push('HIGH_ORPHAN_RATIO');
  if (orphans.length > C.LARGE_OPERATION_FILES) warnings.push('LARGE_OPERATION');
  if (rawElsewhere > 0) warnings.push('RAW_OUTSIDE_RAW_FOLDER');
  if (keptByKeeperElsewhere.length > 0) warnings.push('KEEPER_OUTSIDE_JPG_FOLDER');

  return {
    ok: blockers.length === 0,
    blockers,
    warnings,
    folders: {
      jpg: path.basename(keeperDirs[0]),
      keepers: keeperDirs.map(d => path.basename(d)),
      raw: path.basename(rawDir),
      source: found.source
    },
    // The user's pick, kept so the re-check before moving compares the very same folders.
    folderChoice: folders ? { jpg: folders.jpg, raw: folders.raw } : null,
    keeperCount: keeperFiles.length,
    rawCount: rawFiles.length,
    rawElsewhere,
    rescuedByTime,
    keptByKeeperElsewhere,
    orphans,
    sidecars,
    orphanRatio,
    requiresTypedConfirmation: warnings.includes('HIGH_ORPHAN_RATIO') || warnings.includes('LARGE_OPERATION')
  };
}

function sameOrphanList(a, b) {
  if (a.length !== b.length) return false;
  return a.every((x, i) => x.rel === b[i].rel && x.size === b[i].size && x.mtimeMs === b[i].mtimeMs);
}

/**
 * Which files of `plan` move when the user leaves out (unticks) the orphans in `exclude`.
 * A sidecar moves only if none of its RAWs was left out.
 */
function selectCleanup(plan, exclude) {
  const skip = excludedSet(plan.orphans.map(o => o.rel), exclude);
  return {
    skipped: skip.size,
    orphans: plan.orphans.filter(o => !skip.has(o.rel)),
    sidecars: plan.sidecars.filter(s => (s.owners || []).every(o => !skip.has(o)))
  };
}

/**
 * Moves exactly the orphans that `plan` (an earlier analyzeCleanup result) showed to the user,
 * minus the ones the user unticked (`exclude`, a list of orphan paths from the plan).
 * Re-analyzes first: if anything changed in the meantime, nothing is moved.
 */
async function executeCleanup(root, plan, { appVersion, exclude } = {}) {
  if (!plan || !plan.ok) throw new SafetyError('PLAN_INVALID');
  const chosen = selectCleanup(plan, exclude);
  const fresh = await analyzeCleanup(root, { folders: plan.folderChoice || undefined });
  if (!fresh.ok) throw new SafetyError('CHANGED_SINCE_ANALYSIS', { blockers: fresh.blockers });
  if (!plan.folders || fresh.folders.keepers.join('/') !== plan.folders.keepers.join('/') || fresh.folders.raw !== plan.folders.raw) {
    throw new SafetyError('CHANGED_SINCE_ANALYSIS');
  }
  if (fresh.keeperCount !== plan.keeperCount || fresh.rawCount !== plan.rawCount || !sameOrphanList(fresh.orphans, plan.orphans) || !sameOrphanList(fresh.sidecars, plan.sidecars)) {
    throw new SafetyError('CHANGED_SINCE_ANALYSIS');
  }
  if (chosen.orphans.length === 0) throw new SafetyError('NOTHING_TO_DO');

  const batch = await history.createBatch(root, 'cleanup');
  const batchRel = toPosixRel(path.relative(root, batch.dir));
  const entries = [...chosen.orphans, ...chosen.sidecars].map(o => ({ type: 'file', from: o.rel, to: `${batchRel}/${o.rel}`, state: 'planned' }));
  await history.recordSizes(root, entries);
  const manifest = history.newManifest(root, batch, 'cleanup', entries, appVersion, {
    keeperCount: plan.keeperCount, rawCount: plan.rawCount, leftOutByUser: chosen.skipped
  });
  await history.writeManifest(batch.dir, manifest);

  let moved = 0;
  const failures = [];
  for (const e of entries) {
    try {
      await safeMove(fromPosixRel(root, e.from), fromPosixRel(root, e.to));
      e.state = 'moved';
      if (C.RAW_EXTENSIONS.has(path.extname(e.from).toLowerCase())) moved++;
    } catch (err) {
      e.state = 'failed';
      e.error = err.code || err.message;
      failures.push({ file: e.from, code: err.code || 'MOVE_FAILED' });
    }
  }
  manifest.status = failures.length ? 'done-with-errors' : 'done';
  manifest.finishedAt = new Date().toISOString();
  await history.writeManifest(batch.dir, manifest);
  return { ok: failures.length === 0, moved, skipped: chosen.skipped, failures, batchDir: batch.dir };
}

module.exports = { analyzeCleanup, executeCleanup, selectCleanup };
