'use strict';

/**
 * "Does this folder look like ONE photo shoot?" (SAFETY_CHECKLIST A13)
 *
 * The folder guard only knows fixed places (drive roots, system folders, Desktop itself...).
 * A folder like "Desktop\Projects" passes it, although it holds many projects, documents and
 * code. This survey looks inside (read-only: names, sizes of lists, and a sample of capture
 * dates) and reports:
 *  - blocked: a clear non-photo folder that the app refuses outright
 *      CODE_FOLDER   (.git, node_modules, package.json, Visual Studio solutions...)
 *      PHOTO_CATALOG (Lightroom / Capture One catalogs, Apple Photos libraries)
 *  - reasons: signs that it is not one shoot. The user may continue only after ticking
 *    "I'm sure this is one shoot" (enforced in main.js, not only in the window).
 * Nothing is ever changed here.
 */

const fs = require('fs').promises;
const path = require('path');
const C = require('./constants');
const { getCaptureTime, mapLimit } = require('./exif');
const { toPosixRel } = require('./fsutil');

const LIMITS = {
  maxEntries: 200000,   // stop looking after this many files + folders (and say so)
  subfolders: 10,       // more sub-folders than this
  otherShare: 0.2,      // more than 20% of the files are not photos/videos/sidecars...
  otherMin: 20,         // ...and at least this many (a few notes.txt are fine)
  daySpan: 14,          // photos taken over more than this many days
  shots: 3000,          // more shots than this
  dateSample: 300       // capture dates read from at most this many photos
};

const CODE_DIRS = new Set(['.git', '.svn', '.hg', 'node_modules']);
const CODE_FILES = new Set(['package.json', 'pom.xml', 'cargo.toml', 'pyproject.toml']);
const CODE_EXTS = new Set(['.sln', '.csproj', '.vcxproj']);
const CATALOG_EXTS = new Set(['.lrcat', '.lrdata', '.cocatalog', '.cocatalogdb', '.cosessiondb', '.photoslibrary']);

// Files that belong in a photo session folder and do not count as "other".
const MEDIA_EXTS = new Set([
  '.mp4', '.mov', '.avi', '.mts', '.m2ts', '.mkv', '.wav', '.mp3', '.insv', '.insp', '.lrv', '.thm',
  '.tif', '.tiff', '.psd', '.psb', '.png', '.gif', '.bmp', '.webp', '.avif',
  '.dop', '.pp3', '.on1', '.cos', '.comask', '.acr', '.xmp'
]);
const IGNORED_FILES = new Set(['desktop.ini', 'thumbs.db', '.ds_store', 'icon\r']);

const isPhoto = ext => C.KEEPER_EXTENSIONS.has(ext) || C.RAW_EXTENSIONS.has(ext);

async function surveyFolder(root, limits = LIMITS) {
  const L = { ...LIMITS, ...limits };
  const stats = { subfolders: 0, maxDepth: 0, photos: 0, shots: 0, other: 0, media: 0, truncated: false };
  let blocked = null;
  let marker = null;
  const shotKeys = new Set();
  const photoPaths = [];
  let entries = 0;

  const block = (code, full) => {
    if (!blocked) { blocked = code; marker = toPosixRel(path.relative(root, full)) || path.basename(full); }
  };

  async function visit(dir, depth) {
    if (blocked || stats.truncated) return;
    let list;
    try { list = await fs.readdir(dir, { withFileTypes: true }); } catch (err) { return; }
    for (const e of list) {
      if (blocked || stats.truncated) return;
      if (++entries > L.maxEntries) { stats.truncated = true; return; }
      const full = path.join(dir, e.name);
      const lower = e.name.toLowerCase();
      const ext = path.extname(lower);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (CODE_DIRS.has(lower)) { block('CODE_FOLDER', full); return; }
        if (CATALOG_EXTS.has(ext)) { block('PHOTO_CATALOG', full); return; }
        if (lower.startsWith('.') || C.SKIPPED_DIR_NAMES.has(lower)) continue;
        // JPG / RAW / HEIF folders are part of a split shoot, not separate sub-folders.
        if (!C.TYPE_DIR_NAMES.has(lower)) {
          stats.subfolders++;
          stats.maxDepth = Math.max(stats.maxDepth, depth + 1);
        }
        await visit(full, depth + 1);
      } else if (e.isFile()) {
        if (CODE_FILES.has(lower) || CODE_EXTS.has(ext)) { block('CODE_FOLDER', full); return; }
        if (CATALOG_EXTS.has(ext)) { block('PHOTO_CATALOG', full); return; }
        if (IGNORED_FILES.has(lower)) continue;
        if (isPhoto(ext)) {
          stats.photos++;
          photoPaths.push(full);
          let groupDir = dir;
          if (C.TYPE_DIR_NAMES.has(path.basename(groupDir).toLowerCase())) groupDir = path.dirname(groupDir);
          shotKeys.add(`${groupDir.toLowerCase()}|${path.parse(lower).name.normalize('NFC')}`);
        } else if (MEDIA_EXTS.has(ext)) {
          stats.media++;
        } else {
          stats.other++;
        }
      }
    }
  }

  await visit(root, 0);
  stats.shots = shotKeys.size;
  if (blocked) return { blocked, marker, reasons: [], stats };

  // Capture dates: an evenly spread sample, EXIF dates only (file dates change when copying).
  let firstDate = null;
  let lastDate = null;
  if (photoPaths.length > 1) {
    const step = Math.max(1, Math.ceil(photoPaths.length / L.dateSample));
    const sample = photoPaths.filter((_, i) => i % step === 0);
    const times = (await mapLimit(sample, 16, getCaptureTime)).filter(t => t.fromExif).map(t => t.time);
    if (times.length > 1) {
      firstDate = Math.min(...times);
      lastDate = Math.max(...times);
    }
  }
  stats.firstDate = firstDate;
  stats.lastDate = lastDate;
  stats.daySpan = firstDate === null ? 0 : (lastDate - firstDate) / 86400000;

  const reasons = [];
  const counted = stats.photos + stats.media + stats.other;
  if (stats.truncated) reasons.push({ code: 'TOO_MANY_FILES', n: L.maxEntries });
  if (stats.subfolders > L.subfolders) reasons.push({ code: 'MANY_SUBFOLDERS', n: stats.subfolders });
  if (stats.other >= L.otherMin && counted > 0 && stats.other / counted > L.otherShare) {
    reasons.push({ code: 'MANY_OTHER_FILES', n: stats.other, percent: Math.round((stats.other / counted) * 100) });
  }
  if (stats.daySpan > L.daySpan) reasons.push({ code: 'LONG_DATE_RANGE', from: firstDate, to: lastDate, days: Math.round(stats.daySpan) });
  if (stats.shots > L.shots) reasons.push({ code: 'MANY_SHOTS', n: stats.shots });

  return { blocked: null, marker: null, reasons, stats };
}

module.exports = { surveyFolder, LIMITS };
