'use strict';

// A19: Undo looks for a file before calling it missing. A file moved by a later step (for example
// a Split in a subfolder, as in Kacper's test) is reported with the place it was found, is never
// called "deleted", and the operation stays open so it can be finished once the file is back.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameTree } = require('./helpers');
const { analyzeRename, prepareRename, executeRename } = require('../src/core/rename');
const { analyzeSplit, executeSplit } = require('../src/core/split');
const history = require('../src/core/history');

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

const d = s => new Date(2026, 5, 14, 12, 0, s);

async function renameHere(root) {
  const analysis = await analyzeRename(root, { merge: false });
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: false });
  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
}

const move = (root, from, to) => {
  fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true });
  fs.renameSync(path.join(root, from), path.join(root, to));
};

test('a renamed file moved into a subfolder later is found there, not called deleted; Undo stays open and finishes once it is back', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) });
  put(root, 'b.jpg', { date: d(2) }); put(root, 'b.arw', { date: d(2) });
  const before = snapshot(root);
  await renameHere(root);
  // A later step elsewhere (here: by hand, as a Split in Day1 would) moves W_2.jpg into Day1/JPG.
  move(root, 'W_2.jpg', 'Day1/JPG/W_2.jpg');

  const undo = await history.undoLast(root, { finishWhenOnlyMissing: true });
  assert.equal(undo.ok, false);
  assert.equal(undo.finished, false, 'not marked finished: the file still exists');
  assert.deepEqual(undo.problems, [{ code: 'FILE_MOVED_ELSEWHERE', file: 'b.jpg', foundAt: 'Day1/JPG/W_2.jpg' }]);
  assert.equal(undo.restored, 3);
  assert.equal((await history.getUndoable(root)).manifest.status, 'undo-partial');

  // The user puts it back; the next Undo finishes the same operation.
  move(root, 'Day1/JPG/W_2.jpg', 'W_2.jpg');
  fs.rmSync(path.join(root, 'Day1'), { recursive: true });
  const again = await history.undoLast(root, { finishWhenOnlyMissing: true });
  assert.equal(again.ok, true, JSON.stringify(again.problems));
  assert.ok(sameTree(before, snapshot(root)), 'everything back with its original name');
}));

test('Kacper\'s sequence without the guard: a Split in a subfolder with its own history; Undo in the parent names the files, keeps the step open', withSession(async root => {
  // Photos directly in the parent, renamed there.
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) });
  await renameHere(root);
  // An older build let the user gather them into Day1 by hand and Split there (own history).
  const day1 = path.join(root, 'Day1');
  move(root, 'W_1.jpg', 'Day1/W_1.jpg'); move(root, 'W_1.arw', 'Day1/W_1.arw');
  const plan = await analyzeSplit(day1);
  assert.equal((await executeSplit(day1, plan)).ok, true);

  const undo = await history.undoLast(root, { finishWhenOnlyMissing: true });
  assert.equal(undo.finished, false);
  assert.deepEqual(undo.problems.map(p => [p.code, p.foundAt]).sort(), [
    ['FILE_MOVED_ELSEWHERE', 'Day1/JPG/W_1.jpg'],
    ['FILE_MOVED_ELSEWHERE', 'Day1/RAW/W_1.arw']
  ]);
  // Nothing was lost or moved by this Undo.
  assert.ok(has(root, 'Day1/JPG/W_1.jpg') && has(root, 'Day1/RAW/W_1.arw'));
}));

test('a file found in a subfolder\'s own trash folder counts as found', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) });
  await renameHere(root);
  move(root, 'W_1.arw', 'Day1/_OrphanRawCleaner_Trash/cleanup_x/RAW/W_1.arw');
  const undo = await history.undoLast(root, { finishWhenOnlyMissing: true });
  assert.deepEqual(undo.problems, [{ code: 'FILE_MOVED_ELSEWHERE', file: 'a.arw', foundAt: 'Day1/_OrphanRawCleaner_Trash/cleanup_x/RAW/W_1.arw' }]);
}));

test('a different file with the same name (different size) is not mistaken for it: still missing, A14 still finishes', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) }); put(root, 'a.arw', { date: d(1) });
  await renameHere(root);
  fs.rmSync(path.join(root, 'W_1.jpg')); // culled: really gone
  put(root, 'Other/W_1.jpg'); // another shoot's file, same name, other content and size
  fs.appendFileSync(path.join(root, 'Other/W_1.jpg'), 'x'.repeat(500));
  const undo = await history.undoLast(root, { finishWhenOnlyMissing: true });
  assert.deepEqual(undo.problems, [{ code: 'FILE_MISSING', file: 'a.jpg' }]);
  assert.equal(undo.finished, true);
  assert.ok(has(root, 'a.arw'));
}));

test('manifests record each file\'s size', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) });
  const size = fs.statSync(path.join(root, 'a.jpg')).size;
  await renameHere(root);
  const { manifest } = await history.getUndoable(root);
  assert.equal(manifest.entries[0].size, size);
}));
