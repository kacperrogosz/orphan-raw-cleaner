'use strict';

// L24 / A23: a step's history file (history.json) deleted by hand. Undo can't reverse that step, so:
// - findLostRecords names the step's folder and how many files it still holds (the window says so);
// - Undo of an OLDER step never calls a file "not found" when it lies in this folder's own trash
//   (for example a RAW the lost Clean up set aside): it says where it is and keeps the step open.
// L23: the numbers Undo reports (restored / already in place / not found) match what happened.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameContents } = require('./helpers');
const { analyzeSplit, executeSplit } = require('../src/core/split');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');

const d = s => new Date(2026, 5, 14, 12, 0, s);
const USER_UNDO = { finishWhenOnlyMissing: true }; // what the Undo button uses (main.js)

function withSession(fn) {
  return async () => {
    const root = makeSession();
    try { await fn(root); } finally { removeSession(root); }
  };
}

/** Split → the user culls a.jpg → Clean up (moves a.arw + a.xmp to the trash). Returns the Clean up's folder. */
async function splitCullCleanup(root) {
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) }); put(root, 'a.xmp');
  put(root, 'b.jpg', { date: d(2) }); put(root, 'b.arw', { date: d(2) });
  assert.equal((await executeSplit(root, await analyzeSplit(root))).ok, true);
  fs.rmSync(path.join(root, 'JPG', 'a.jpg')); // culled
  const plan = await analyzeCleanup(root);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['RAW/a.arw']);
  const res = await executeCleanup(root, plan);
  assert.equal(res.ok, true);
  return res.batchDir;
}

test('L24: a Clean up whose history.json was deleted is listed as lost, with the files its folder still holds', withSession(async root => {
  const batchDir = await splitCullCleanup(root);
  assert.deepEqual(await history.findLostRecords(root), []);
  fs.rmSync(path.join(batchDir, 'history.json'));
  const lost = await history.findLostRecords(root);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].name, path.basename(batchDir));
  assert.equal(lost[0].operation, 'cleanup');
  assert.equal(lost[0].files, 2, 'a.arw + a.xmp are still in that folder (history.csv is not counted)');
  // The step Undo would reverse now is the older Split.
  assert.equal((await history.getUndoable(root)).manifest.operation, 'split');
}));

test('A23: Undo of the older Split finds the RAWs the lost Clean up set aside in the trash: reported where they are, step stays open, nothing lost', withSession(async root => {
  const batchDir = await splitCullCleanup(root);
  fs.rmSync(path.join(batchDir, 'history.json'));
  const before = snapshot(root);

  const undo = await history.undoLast(root, USER_UNDO);
  const rel = p => path.relative(root, p).split(path.sep).join('/');
  const byFile = Object.fromEntries(undo.problems.map(p => [p.file, p]));
  assert.equal(byFile['a.jpg'].code, 'FILE_MISSING', 'the culled JPG is really gone');
  assert.equal(byFile['a.arw'].code, 'FILE_MOVED_ELSEWHERE', 'never "not found": it is in the trash');
  assert.equal(byFile['a.arw'].foundAt, rel(path.join(batchDir, 'RAW', 'a.arw')));
  assert.equal(byFile['a.xmp'].code, 'FILE_MOVED_ELSEWHERE');
  assert.equal(undo.finished, false, 'the step stays open, so it can be finished once the files are back');
  assert.equal(undo.restored, 2, 'b.jpg and b.arw went home');
  assert.ok(has(root, 'b.jpg') && has(root, 'b.arw'));
  assert.ok(has(root, rel(path.join(batchDir, 'RAW', 'a.arw'))), 'the RAW was not moved by this Undo');
  assert.ok(sameContents(before, snapshot(root)), 'no file lost or duplicated');

  // The user moves them back by hand to where the Split put them (this Undo removed the empty RAW
  // folder); the next Undo finishes the Split (only the culled JPG is missing).
  fs.mkdirSync(path.join(root, 'RAW'));
  fs.renameSync(path.join(batchDir, 'RAW', 'a.arw'), path.join(root, 'RAW', 'a.arw'));
  fs.renameSync(path.join(batchDir, 'RAW', 'a.xmp'), path.join(root, 'RAW', 'a.xmp'));
  const again = await history.undoLast(root, USER_UNDO);
  assert.equal(again.finished, true);
  assert.deepEqual(again.problems.map(p => p.code), ['FILE_MISSING']);
  assert.equal(again.restored, 2);
  assert.ok(has(root, 'a.arw') && has(root, 'a.xmp'));
}));

test('L23: Undo of a Clean up whose RAW was deleted from the trash by hand reports what came back and 1 not found, and closes the step', withSession(async root => {
  const batchDir = await splitCullCleanup(root);
  fs.rmSync(path.join(batchDir, 'RAW', 'a.arw')); // deleted by hand
  const undo = await history.undoLast(root, USER_UNDO);
  assert.equal(undo.ok, false);
  assert.equal(undo.finished, true, 'nothing left to retry');
  assert.equal(undo.restored, 1, 'only a.xmp came back');
  assert.deepEqual(undo.problems, [{ code: 'FILE_MISSING', file: 'RAW/a.arw' }]);
  assert.equal((await history.getUndoable(root)).manifest.operation, 'split', 'the next Undo goes to the step before');
}));

test('L23: files already back in their original place are counted apart from the ones Undo moved', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'b.jpg'); put(root, 'b.arw');
  assert.equal((await executeSplit(root, await analyzeSplit(root))).ok, true);
  fs.renameSync(path.join(root, 'JPG', 'a.jpg'), path.join(root, 'a.jpg')); // put back by hand
  const undo = await history.undoLast(root, USER_UNDO);
  assert.equal(undo.ok, true);
  assert.equal(undo.restored, 3);
  assert.equal(undo.alreadyHome, 1);
}));

test('findLostRecords: no trash, other folders and readable steps are not listed', withSession(async root => {
  assert.deepEqual(await history.findLostRecords(root), []);
  put(root, 'a.jpg'); put(root, 'a.arw');
  assert.equal((await executeSplit(root, await analyzeSplit(root))).ok, true);
  fs.mkdirSync(path.join(root, '_OrphanRawCleaner_Trash', 'my notes'));
  fs.mkdirSync(path.join(root, '_OrphanRawCleaner_Trash', 'split_2026'));
  assert.deepEqual(await history.findLostRecords(root), []);
}));
