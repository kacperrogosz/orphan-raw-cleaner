'use strict';

// "Untick to leave out": the user reviews the list of files of an operation and may untick some.
// The guarantees tested here:
//  - unticked files are never touched, ticked files are handled exactly as before;
//  - a shot (JPG + RAW + .xmp) is never split up by the selection, and a .xmp stays with its RAW;
//  - a selection can only leave files OUT: anything not in the reviewed plan refuses the operation;
//  - "changed since analysis" and Undo work as before.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameContents, sameTree } = require('./helpers');
const { analyzeCleanup, executeCleanup, selectCleanup } = require('../src/core/cleanup');
const { analyzeSplit, executeSplit, splitShots } = require('../src/core/split');
const { analyzeRename, prepareRename, executeRename, renameShots } = require('../src/core/rename');
const history = require('../src/core/history');
const { TRASH_DIR_NAME } = require('../src/core/constants');

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

const d = (s, ms = 0) => new Date(2026, 5, 14, 12, 0, s, ms);
const trashExists = root => fs.existsSync(path.join(root, TRASH_DIR_NAME));

// ---------------------------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------------------------

test('cleanup: an unticked orphan and its .xmp stay; the ticked ones move; Undo restores exactly', withSession(async root => {
  put(root, 'JPG/k1.jpg'); put(root, 'RAW/k1.arw');
  put(root, 'RAW/o1.arw'); put(root, 'RAW/o1.xmp');
  put(root, 'RAW/o2.arw'); put(root, 'RAW/o2.ARW.xmp');
  put(root, 'RAW/o3.arw');
  const before = snapshot(root);

  const plan = await analyzeCleanup(root);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['RAW/o1.arw', 'RAW/o2.arw', 'RAW/o3.arw']);
  const res = await executeCleanup(root, plan, { exclude: ['RAW/o2.arw'] });
  assert.equal(res.ok, true);
  assert.equal(res.moved, 2);
  assert.equal(res.skipped, 1);
  for (const f of ['RAW/k1.arw', 'RAW/o2.arw', 'RAW/o2.ARW.xmp', 'JPG/k1.jpg']) assert.ok(has(root, f), `${f} must stay`);
  for (const f of ['RAW/o1.arw', 'RAW/o1.xmp', 'RAW/o3.arw']) assert.ok(!has(root, f), `${f} must be moved`);
  assert.ok(fs.existsSync(path.join(res.batchDir, 'RAW', 'o1.xmp')), 'the .xmp of a ticked RAW goes with it');
  assert.ok(sameContents(before, snapshot(root)), 'no file content lost or duplicated');

  const manifest = JSON.parse(fs.readFileSync(path.join(res.batchDir, 'history.json'), 'utf8'));
  assert.equal(manifest.entries.length, 3, 'the manifest lists only the files that moved');
  assert.equal(manifest.details.leftOutByUser, 1);

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)), 'Undo puts every moved file back');
}));

test('cleanup: with nothing ticked, nothing moves and no trash folder is made', withSession(async root => {
  put(root, 'JPG/k1.jpg'); put(root, 'RAW/k1.arw'); put(root, 'RAW/o1.arw'); put(root, 'RAW/o2.arw');
  const before = snapshot(root);
  const plan = await analyzeCleanup(root);
  await assert.rejects(executeCleanup(root, plan, { exclude: ['RAW/o1.arw', 'RAW/o2.arw'] }), { code: 'NOTHING_TO_DO' });
  assert.ok(sameTree(before, snapshot(root)));
  assert.ok(!trashExists(root));
}));

test('cleanup: a selection can only leave orphans out, never add a file', withSession(async root => {
  put(root, 'JPG/k1.jpg'); put(root, 'RAW/k1.arw'); put(root, 'RAW/o1.arw'); put(root, 'notes.txt');
  const before = snapshot(root);
  const plan = await analyzeCleanup(root);
  // A kept RAW, a keeper, a path outside the folder, a non-string, a non-list: all refused.
  for (const bad of [['RAW/k1.arw'], ['JPG/k1.jpg'], ['../outside.arw'], ['notes.txt'], [42], [null], 'RAW/o1.arw', { 0: 'RAW/o1.arw' }]) {
    await assert.rejects(executeCleanup(root, plan, { exclude: bad }), { code: 'SELECTION_INVALID' }, JSON.stringify(bad));
  }
  assert.ok(sameTree(before, snapshot(root)), 'nothing changed');
  assert.ok(!trashExists(root));
  // No selection at all = everything in the plan (as before this feature).
  const res = await executeCleanup(root, plan, {});
  assert.equal(res.moved, 1);
}));

test('cleanup: a .xmp shared by two orphaned RAWs stays if either RAW is unticked', withSession(async root => {
  put(root, 'JPG/k1.jpg'); put(root, 'RAW/k1.arw');
  put(root, 'RAW/DSC1.ARW'); put(root, 'RAW/DSC1.DNG'); put(root, 'RAW/DSC1.xmp');
  const plan = await analyzeCleanup(root);
  const shared = plan.sidecars.find(s => s.rel === 'RAW/DSC1.xmp');
  assert.deepEqual(shared.owners, ['RAW/DSC1.ARW', 'RAW/DSC1.DNG']);
  assert.equal(selectCleanup(plan, ['RAW/DSC1.DNG']).sidecars.length, 0);
  assert.equal(selectCleanup(plan, []).sidecars.length, 1);

  const res = await executeCleanup(root, plan, { exclude: ['RAW/DSC1.DNG'] });
  assert.equal(res.moved, 1);
  assert.ok(!has(root, 'RAW/DSC1.ARW'));
  assert.ok(has(root, 'RAW/DSC1.DNG') && has(root, 'RAW/DSC1.xmp'), 'the unticked RAW keeps its .xmp');
}));

test('cleanup: a folder change after the analysis still stops everything, even with a selection', withSession(async root => {
  put(root, 'JPG/k1.jpg'); put(root, 'RAW/k1.arw'); put(root, 'RAW/o1.arw'); put(root, 'RAW/o2.arw');
  const plan = await analyzeCleanup(root);
  fs.rmSync(path.join(root, 'RAW', 'o2.arw')); // the unticked file disappears
  const before = snapshot(root);
  await assert.rejects(executeCleanup(root, plan, { exclude: ['RAW/o2.arw'] }), { code: 'CHANGED_SINCE_ANALYSIS' });
  assert.ok(sameTree(before, snapshot(root)));
}));

// ---------------------------------------------------------------------------------------------
// Split
// ---------------------------------------------------------------------------------------------

test('split: shots keep JPG, RAW and both .xmp styles together', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'a.xmp');
  put(root, 'B.HIF'); put(root, 'b.CR3'); put(root, 'b.CR3.xmp');
  put(root, 'c.jpg');
  const plan = await analyzeSplit(root);
  const shots = splitShots(plan);
  assert.deepEqual(shots.map(s => [s.id, s.files.slice().sort()]), [
    ['a', ['a.arw', 'a.jpg', 'a.xmp']],
    ['b', ['B.HIF', 'b.CR3', 'b.CR3.xmp']],
    ['c', ['c.jpg']]
  ]);
}));

test('split: an unticked shot stays where it is; the rest moves; Undo restores exactly', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'a.xmp');
  put(root, 'b.jpg'); put(root, 'b.arw'); put(root, 'b.ARW.xmp');
  const before = snapshot(root);
  const plan = await analyzeSplit(root);
  const res = await executeSplit(root, plan, { exclude: ['b'] });
  assert.equal(res.ok, true);
  assert.equal(res.skipped, 1);
  for (const f of ['JPG/a.jpg', 'RAW/a.arw', 'RAW/a.xmp', 'b.jpg', 'b.arw', 'b.ARW.xmp']) assert.ok(has(root, f), f);

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)), 'Undo puts every moved file back (and removes the new folders)');
}));

test('split: nothing ticked or an unknown shot id: nothing moves', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw');
  const before = snapshot(root);
  const plan = await analyzeSplit(root);
  await assert.rejects(executeSplit(root, plan, { exclude: ['a'] }), { code: 'NOTHING_TO_DO' });
  await assert.rejects(executeSplit(root, plan, { exclude: ['zzz'] }), { code: 'SELECTION_INVALID' });
  await assert.rejects(executeSplit(root, plan, { exclude: ['a.jpg'] }), { code: 'SELECTION_INVALID' });
  assert.ok(sameTree(before, snapshot(root)));
  assert.ok(!trashExists(root));
}));

// ---------------------------------------------------------------------------------------------
// Rename
// ---------------------------------------------------------------------------------------------

async function prepare(root, options) {
  const analysis = await analyzeRename(root);
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: false, ...options });
  return { analysis, prepared };
}

test('rename: unticked shots keep their names and are left out of the numbering; Undo restores', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) }); put(root, 'a.xmp');
  put(root, 'b.jpg', { date: d(2) }); put(root, 'b.arw', { date: d(2) }); put(root, 'b.ARW.xmp');
  put(root, 'c.jpg', { date: d(3) }); put(root, 'c.arw', { date: d(3) });
  const before = snapshot(root);

  const analysis = await analyzeRename(root);
  const shots = renameShots(root, analysis);
  assert.equal(shots.length, 3);
  const b = shots.find(s => s.files.includes('b.jpg'));
  assert.deepEqual(b.files.slice().sort(), ['b.ARW.xmp', 'b.arw', 'b.jpg'], 'a shot lists its JPG, RAW and .xmp');

  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: false, exclude: [b.id] });
  assert.equal(prepared.ok, true);
  assert.equal(prepared.skipped, 1);
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  for (const f of ['W_1.jpg', 'W_1.arw', 'W_1.xmp', 'W_2.jpg', 'W_2.arw', 'b.jpg', 'b.arw', 'b.ARW.xmp']) assert.ok(has(root, f), f);
  assert.ok(!has(root, 'W_3.jpg'), 'numbers stay continuous: the unticked shot takes no number');

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)));
}));

test('rename: a new name that would land on an unticked file is a conflict, nothing changes', withSession(async root => {
  put(root, 'W_1.jpg', { date: d(9) }); // an older file the user wants to keep as it is
  put(root, 'a.jpg', { date: d(1) });
  const before = snapshot(root);
  const analysis = await analyzeRename(root);
  const keep = renameShots(root, analysis).find(s => s.files.includes('W_1.jpg'));
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: false, exclude: [keep.id] });
  assert.equal(prepared.ok, false);
  assert.deepEqual(prepared.conflicts.map(c => [c.type, c.file]), [['TARGET_EXISTS', 'W_1.jpg']]);
  await assert.rejects(executeRename(root, analysis, prepared), { code: 'PLAN_INVALID' });
  assert.ok(sameTree(before, snapshot(root)));
}));

test('rename + gather: an unticked shot stays in its subfolder, which is not moved away', withSession(async root => {
  put(root, 'CamA/x.jpg', { date: d(1) }); put(root, 'CamA/x.arw', { date: d(1) });
  put(root, 'CamB/y.jpg', { date: d(2) }); put(root, 'CamB/y.arw', { date: d(2) });
  const analysis = await analyzeRename(root, { merge: true });
  const y = renameShots(root, analysis).find(s => s.files.includes('CamB/y.jpg'));
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: true, exclude: [y.id] });
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  for (const f of ['W_1.jpg', 'W_1.arw', 'CamB/y.jpg', 'CamB/y.arw']) assert.ok(has(root, f), f);
  assert.deepEqual(res.movedDirs, ['CamA'], 'only the emptied folder goes to the trash');
}));

test('rename: unknown shot ids are refused; ticking nothing leaves nothing to do', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) });
  const { analysis } = await prepare(root);
  await assert.rejects(prepareRename(root, analysis, { prefix: 'W', startNumber: 1, exclude: ['.|nope'] }), { code: 'SELECTION_INVALID' });
  await assert.rejects(prepareRename(root, analysis, { prefix: 'W', startNumber: 1, exclude: 'a' }), { code: 'SELECTION_INVALID' });
  const all = renameShots(root, analysis).map(s => s.id);
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, exclude: all });
  assert.equal(prepared.entries.length, 0);
  await assert.rejects(executeRename(root, analysis, prepared), { code: 'NOTHING_TO_DO' });
  assert.ok(has(root, 'a.jpg'));
}));
