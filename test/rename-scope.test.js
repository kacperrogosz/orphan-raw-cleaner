'use strict';

// A19 / A20 (2026-12-19): what Rename touches.
//  - Without "Gather": only photos directly in the working folder and in its own JPG/HEIF/RAW
//    folders. Photos in other subfolders (e.g. Day1, Day2) are never touched.
//  - Hand-split folders with other names (JPEG + NEF) keep one number per shot (A20).

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeSession, removeSession, put, has, snapshot, sameTree } = require('./helpers');
const { analyzeRename, prepareRename, executeRename } = require('../src/core/rename');
const { analyzeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

const d = (s, ms = 0) => new Date(2026, 5, 14, 12, 0, s, ms);
const opts = merge => ({ prefix: 'W', startNumber: 1, sortOrder: 'name', merge });

/** Files under `folder` (relative paths) with their content hashes. */
function filesIn(root, folder) {
  return new Map([...snapshot(root)].filter(([rel]) => rel.startsWith(folder + '/')));
}

test('without Gather: photos only in subfolders (Day1, Day2) are left alone; nothing to rename', withSession(async root => {
  put(root, 'Day1/DSC1.jpg', { date: d(1) }); put(root, 'Day1/DSC1.arw', { date: d(1) });
  put(root, 'Day2/DSC1.jpg', { date: d(2) }); put(root, 'Day2/DSC1.arw', { date: d(2) }); put(root, 'Day2/DSC1.xmp');
  const before = snapshot(root);

  const analysis = await analyzeRename(root, { merge: false });
  assert.equal(analysis.totalGroups, 0);
  assert.equal(analysis.totalFiles, 0);
  assert.deepEqual(analysis.outside, { files: 4, folders: ['Day1', 'Day2'] });
  const prepared = await prepareRename(root, analysis, opts(false));
  assert.equal(prepared.entries.length, 0);
  await assert.rejects(executeRename(root, analysis, prepared), { code: 'NOTHING_TO_DO' });
  assert.ok(sameTree(before, snapshot(root)), 'nothing changed');
  assert.equal(await history.getUndoable(root), null, 'no history was written');
}));

test('without Gather: the main folder and its own JPG/RAW folders are renamed, Day1 is untouched byte-for-byte; Undo restores', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) });
  put(root, 'JPG/b.jpg', { date: d(2) }); put(root, 'RAW/b.arw', { date: d(2) }); put(root, 'RAW/b.ARW.xmp');
  put(root, 'Day1/a.jpg', { date: d(3) }); put(root, 'Day1/a.arw', { date: d(3) });
  put(root, 'Day1/JPG/c.jpg', { date: d(4) }); put(root, 'Day1/RAW/c.arw', { date: d(4) });
  const before = snapshot(root);
  const day1 = filesIn(root, 'Day1');

  const analysis = await analyzeRename(root, { merge: false });
  assert.equal(analysis.totalGroups, 2);
  assert.equal(analysis.pairs, 2);
  assert.deepEqual(analysis.outside, { files: 4, folders: ['Day1'] });
  const prepared = await prepareRename(root, analysis, opts(false));
  assert.ok(prepared.entries.every(e => !e.from.startsWith('Day1/') && !e.to.startsWith('Day1/')), 'no entry touches Day1');
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  for (const f of ['W_1.jpg', 'W_1.arw', 'JPG/W_2.jpg', 'RAW/W_2.arw', 'RAW/W_2.ARW.xmp']) assert.ok(has(root, f), f);
  assert.ok(sameTree(day1, filesIn(root, 'Day1')), 'Day1 unchanged, byte for byte');

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true, JSON.stringify(undo.problems));
  assert.ok(sameTree(before, snapshot(root)), 'everything back');
}));

test('with Gather: photos from Day1 and Day2 are moved here and renamed; clashing names stay apart', withSession(async root => {
  put(root, 'Day1/DSC1.jpg', { date: d(1) }); put(root, 'Day1/DSC1.arw', { date: d(1) });
  put(root, 'Day2/DSC1.jpg', { date: d(2) }); put(root, 'Day2/DSC1.arw', { date: d(2) });
  const before = snapshot(root);
  const analysis = await analyzeRename(root, { merge: true });
  assert.equal(analysis.totalGroups, 2);
  assert.deepEqual(analysis.outside, { files: 0, folders: [] });
  const prepared = await prepareRename(root, analysis, { ...opts(true), sortOrder: 'date' });
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  for (const f of ['W_1.jpg', 'W_1.arw', 'W_2.jpg', 'W_2.arw']) assert.ok(has(root, f), f);
  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true, JSON.stringify(undo.problems));
  assert.ok(sameTree(before, snapshot(root)));
}));

test('a different Gather choice than the analysis is refused', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) });
  const without = await analyzeRename(root, { merge: false });
  await assert.rejects(prepareRename(root, without, opts(true)), { code: 'PLAN_INVALID' });
  const withGather = await analyzeRename(root, { merge: true });
  await assert.rejects(prepareRename(root, withGather, opts(false)), { code: 'PLAN_INVALID' });
}));

for (const merge of [false, true]) {
  test(`A20: hand-split JPEG + NEF folders keep one number per shot (${merge ? 'with' : 'without'} Gather); Cleanup then finds no orphans`, withSession(async root => {
    put(root, 'JPEG/DSC1.jpg', { date: d(1) }); put(root, 'NEF/DSC1.nef', { date: d(1) });
    put(root, 'JPEG/DSC2.jpg', { date: d(2) }); put(root, 'NEF/DSC2.nef', { date: d(2) }); put(root, 'NEF/DSC2.xmp');
    const before = snapshot(root);
    const analysis = await analyzeRename(root, { merge });
    assert.equal(analysis.totalGroups, 2);
    assert.equal(analysis.pairs, 2);
    const prepared = await prepareRename(root, analysis, opts(merge));
    const res = await executeRename(root, analysis, prepared);
    assert.equal(res.ok, true);
    const expected = merge
      ? ['W_1.jpg', 'W_1.nef', 'W_2.jpg', 'W_2.nef', 'W_2.xmp']
      : ['JPEG/W_1.jpg', 'NEF/W_1.nef', 'JPEG/W_2.jpg', 'NEF/W_2.nef', 'NEF/W_2.xmp'];
    for (const f of expected) assert.ok(has(root, f), f);
    if (!merge) {
      const plan = await analyzeCleanup(root);
      assert.equal(plan.orphans.length, 0, 'every RAW still has its JPG');
    }
    const undo = await history.undoLast(root);
    assert.equal(undo.ok, true, JSON.stringify(undo.problems));
    assert.ok(sameTree(before, snapshot(root)));
  }));
}

test('A20 with Gather: Day1/JPEG + Day1/NEF stay paired, Day2 (mixed) stays separate', withSession(async root => {
  put(root, 'Day1/JPEG/DSC1.jpg', { date: d(1) }); put(root, 'Day1/NEF/DSC1.nef', { date: d(1) });
  put(root, 'Day2/DSC1.jpg', { date: d(2) }); put(root, 'Day2/DSC1.nef', { date: d(2) });
  const analysis = await analyzeRename(root, { merge: true });
  assert.equal(analysis.totalGroups, 2);
  assert.equal(analysis.pairs, 2);
  const prepared = await prepareRename(root, analysis, { ...opts(true), sortOrder: 'date' });
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  for (const f of ['W_1.jpg', 'W_1.nef', 'W_2.jpg', 'W_2.nef']) assert.ok(has(root, f), f);
}));
