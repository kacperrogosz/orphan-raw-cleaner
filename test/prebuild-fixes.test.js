'use strict';

// Fixes made before the first build (SAFETY_CHECKLIST A12a–f, UX_BACKLOG U16).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameTree, exifBytes } = require('./helpers');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const { analyzeRename, prepareRename, executeRename } = require('../src/core/rename');
const { analyzeSplit } = require('../src/core/split');
const { parseExifDate } = require('../src/core/exif');
const history = require('../src/core/history');

function withSession(fn) {
  return async () => {
    const root = makeSession();
    try { await fn(root); } finally { removeSession(root); }
  };
}

const d = (s, ms = 0) => new Date(2026, 5, 14, 12, 0, s, ms);
const NFD = s => s.normalize('NFD');
const NFC = s => s.normalize('NFC');
const orphanNames = plan => plan.orphans.map(o => path.posix.basename(o.rel)).sort();

// ---------- A12a: accented letters in two Unicode forms ----------

test('A12a: Polish JPG name from a Mac (decomposed) still protects its RAW (composed)', withSession(async root => {
  put(root, `JPG/${NFD('Ślub_001')}.jpg`); // exported JPG without EXIF: only the name can pair it
  put(root, `RAW/${NFC('Ślub_001')}.ARW`, { date: d(1) });
  put(root, `RAW/${NFC('Ślub_002')}.ARW`, { date: d(2) }); // culled
  const plan = await analyzeCleanup(root);
  assert.deepEqual(orphanNames(plan), [NFC('Ślub_002') + '.ARW']);
}));

test('A12a: Rename joins a decomposed-name JPG with its composed-name RAW', withSession(async root => {
  put(root, `${NFD('Żółw_01')}.JPG`);
  put(root, `${NFC('Żółw_01')}.ARW`, { date: d(1) });
  const a = await analyzeRename(root);
  assert.equal(a.totalGroups, 1);
  assert.equal(a.pairs, 1);
}));

test('A12a: Split sends a decomposed-name .xmp to the RAW folder with its RAW', withSession(async root => {
  put(root, `${NFC('Ćma')}.ARW`); put(root, `${NFD('Ćma')}.xmp`);
  const plan = await analyzeSplit(root);
  assert.equal(plan.sidecarCount, 1);
}));

// ---------- A12b / A12d: picks outside the JPG folder ----------

test('A12b: a RAW whose JPG was moved to "Selects" is kept and listed; the culled RAW is still found', withSession(async root => {
  put(root, 'JPG/A.jpg'); put(root, 'Selects/B.jpg');
  put(root, 'RAW/A.ARW'); put(root, 'RAW/B.ARW'); put(root, 'RAW/C.ARW');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(orphanNames(plan), ['C.ARW']);
  assert.deepEqual(plan.keptByKeeperElsewhere, [{ raw: 'RAW/B.ARW', keeper: 'Selects/B.jpg' }]);
  assert.ok(plan.warnings.includes('KEEPER_OUTSIDE_JPG_FOLDER'));
  const before = snapshot(root);
  const res = await executeCleanup(root, plan);
  assert.equal(res.moved, 1);
  assert.ok(has(root, 'RAW/B.ARW'), 'B.ARW must stay');
  assert.equal(snapshot(root).get('Selects/B.jpg'), before.get('Selects/B.jpg'), 'the JPG outside is never touched');
}));

test('A12b: a JPG left inside the RAW folder keeps the RAW next to it', withSession(async root => {
  put(root, 'JPG/A.jpg'); put(root, 'RAW/A.ARW');
  put(root, 'RAW/B.jpg'); put(root, 'RAW/B.ARW');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(orphanNames(plan), []);
  assert.equal(plan.keptByKeeperElsewhere.length, 1);
}));

test('A12d: JPGs in a hidden sub-folder of JPG (JPG/.picks) count as keepers', withSession(async root => {
  put(root, 'JPG/A.jpg'); put(root, 'JPG/.picks/B.jpg');
  put(root, 'RAW/A.ARW'); put(root, 'RAW/B.ARW'); put(root, 'RAW/C.ARW');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(orphanNames(plan), ['C.ARW']);
}));

test('A12b: a JPG inside the trash folder does NOT protect a RAW (the trash is never scanned)', withSession(async root => {
  put(root, 'JPG/A.jpg'); put(root, 'RAW/A.ARW'); put(root, 'RAW/B.ARW');
  put(root, '_OrphanRawCleaner_Trash/old/B.jpg');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(orphanNames(plan), ['B.ARW']);
}));

// ---------- A12c: zeroed EXIF date ----------

test('A12c: impossible EXIF dates mean "unknown"', () => {
  assert.equal(parseExifDate('0000:00:00 00:00:00'), null);
  assert.equal(parseExifDate('1899:11:30 00:00:00'), null);
  assert.equal(parseExifDate('2026:00:14 12:00:00'), null);
  assert.equal(parseExifDate('    :  :     :  :  '), null);
  assert.notEqual(parseExifDate('2026:06:14 12:00:00'), null);
});

test('A12c: two unrelated files with a zeroed date are not joined by Rename', withSession(async root => {
  const zero = () => {
    const b = exifBytes(d(1));
    b.write('0000:00:00 00:00:00', 68, 'ascii'); // DateTimeOriginal sits at offset 12 + 56
    return b;
  };
  fs.writeFileSync(path.join(root, 'IMG_0001.JPG'), Buffer.concat([zero(), Buffer.from('jpg')]));
  fs.writeFileSync(path.join(root, 'DSC_0999.ARW'), Buffer.concat([zero(), Buffer.from('raw')]));
  const a = await analyzeRename(root);
  assert.equal(a.pairedByTime, 0);
  assert.equal(a.totalGroups, 2);
}));

// ---------- Capture time from Canon CR3, Olympus ORF, Panasonic RW2 ----------
// Checked 2026-12-19 against public samples from raw.pixls.us (first 256 KB only). These tests
// rebuild the same header layouts from scratch, so no camera file is stored in the repo.

/** A little-endian TIFF block. ifd0: [[tag, ascii]] entries; exif: entries of a separate EXIF directory. */
function tiffBlock(magic, ifd0, exif = null) {
  const entries0 = exif ? [...ifd0, [0x8769, null]] : ifd0;
  const dirSize = n => 2 + 12 * n + 4;
  const ifd0At = 8, exifAt = ifd0At + dirSize(entries0.length);
  let dataAt = exifAt + (exif ? dirSize(exif.length) : 0);
  const out = Buffer.alloc(dataAt + 200);
  out.write(magic, 0, 'latin1'); out.writeUInt32LE(ifd0At, 4);
  const writeDir = (at, list) => {
    out.writeUInt16LE(list.length, at);
    list.forEach(([tag, val], i) => {
      const e = at + 2 + 12 * i;
      out.writeUInt16LE(tag, e);
      if (val === null) { out.writeUInt16LE(4, e + 2); out.writeUInt32LE(1, e + 4); out.writeUInt32LE(exifAt, e + 8); return; }
      const b = Buffer.from(val + '\0', 'ascii');
      out.writeUInt16LE(2, e + 2); out.writeUInt32LE(b.length, e + 4);
      if (b.length <= 4) b.copy(out, e + 8); else { out.writeUInt32LE(dataAt, e + 8); b.copy(out, dataAt); dataAt += b.length; }
    });
  };
  writeDir(ifd0At, entries0);
  if (exif) writeDir(exifAt, exif);
  return out;
}

test('capture time is read from Olympus ORF ("IIRO") and Panasonic RW2 ("IIU") headers', () => {
  const { readExifDates } = require('../src/core/exif');
  const exif = [[0x9003, '2020:03:16 14:47:28'], [0x9291, '12']];
  for (const magic of ['IIRO', 'IIRS', 'IIU\0']) {
    const r = readExifDates(tiffBlock(magic, [[0x0132, '2020:03:16 13:47:28']], exif));
    assert.equal(r && r.dateTimeOriginal, '2020:03:16 14:47:28', magic);
    assert.equal(r.subSec, '12');
  }
});

test('capture time is read from Canon CR3 (EXIF directory stored as its own block after the first)', () => {
  const { readExifDates } = require('../src/core/exif');
  // "ftyp...crx" box, then CMT1 (IFD0 without a capture time), then CMT2 (EXIF directory as IFD0).
  const cr3 = Buffer.concat([
    Buffer.from('\0\0\0\x18ftypcrx \0\0\0\x01crx isom', 'latin1'),
    Buffer.from('CMT1', 'latin1'), tiffBlock('II*\0', [[0x010F, 'Canon'], [0x0132, '2025:05:05 17:15:08']]),
    Buffer.from('CMT2', 'latin1'), tiffBlock('II*\0', [[0x9003, '2025:05:05 17:15:08'], [0x9291, '89']])
  ]);
  const r = readExifDates(cr3);
  assert.equal(r && r.dateTimeOriginal, '2025:05:05 17:15:08');
  assert.equal(r.subSec, '89');
});

test('random bytes that look like a TIFF header never give a fake date', () => {
  const { readExifDates } = require('../src/core/exif');
  const junk = Buffer.alloc(4096, 0x41);
  for (let i = 0; i < 4000; i += 97) junk.write('II*\0', i, 'latin1');
  assert.equal(readExifDates(junk), null);
});

// ---------- A12e: JPG renamed to another shot's name ----------

test('A12e: a JPG renamed to another shot\'s name still protects its own RAW by capture time', withSession(async root => {
  // Shot X_2's JPG was renamed to X_1.jpg; shot X_1's own JPG was culled.
  put(root, 'JPG/X_1.jpg', { date: d(2) });
  put(root, 'RAW/X_1.ARW', { date: d(0) });
  put(root, 'RAW/X_2.ARW', { date: d(2) });
  const plan = await analyzeCleanup(root);
  assert.ok(!orphanNames(plan).includes('X_2.ARW'), 'X_2.ARW must be kept');
}));

test('A12e fix stays precise in a 20 fps burst: culled frames are still found', withSession(async root => {
  for (let i = 1; i <= 5; i++) put(root, `RAW/F${i}.ARW`, { date: d(0, 50 * (i - 1)), subSec: String(50 * (i - 1)).padStart(3, '0') });
  put(root, 'JPG/F1.jpg', { date: d(0, 0), subSec: '000' });
  put(root, 'JPG/Best.jpg', { date: d(0, 50), subSec: '050' });
  put(root, 'JPG/F3.jpg', { date: d(0, 100), subSec: '100' });
  const plan = await analyzeCleanup(root);
  assert.deepEqual(orphanNames(plan), ['F4.ARW', 'F5.ARW']);
}));

// ---------- A12f + U16: Rename keeps the extension case and counts files only ----------

test('A12f: Rename keeps the camera\'s extension case, also for .xmp sidecars; Undo restores', withSession(async root => {
  put(root, 'C.ARW', { date: d(1) }); put(root, 'C.JPG', { date: d(1) });
  put(root, 'D.arw', { date: d(2) }); put(root, 'D.jpg', { date: d(2) }); put(root, 'D.ARW.xmp');
  const before = snapshot(root);
  const analysis = await analyzeRename(root, { merge: true });
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: true });
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  const names = fs.readdirSync(root).filter(n => n.startsWith('W_')).sort();
  // The full-name sidecar follows its RAW's new name exactly: D.arw + D.ARW.xmp -> W_2.arw + W_2.arw.xmp.
  assert.deepEqual(names, ['W_1.ARW', 'W_1.JPG', 'W_2.arw', 'W_2.arw.xmp', 'W_2.jpg'].sort());
  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)));
}));

test('U16: "Renamed N files" counts files only, not the empty folders moved away', withSession(async root => {
  put(root, 'CamA/a.jpg', { date: d(1) }); put(root, 'CamA/a.arw', { date: d(1) });
  put(root, 'CamB/b.jpg', { date: d(2) }); put(root, 'CamB/b.arw', { date: d(2) });
  const analysis = await analyzeRename(root, { merge: true });
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: true });
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  assert.equal(res.renamed, 4);
  assert.equal(res.movedDirs.length, 2);
}));
