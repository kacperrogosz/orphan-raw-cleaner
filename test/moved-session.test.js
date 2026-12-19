'use strict';

// Does Undo still work after the user moves or renames the whole session folder?
// The manifest stores paths relative to the session folder, so it should. These tests prove it.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameTree } = require('./helpers');
const { analyzeRename, prepareRename, executeRename } = require('../src/core/rename');
const { analyzeSplit, executeSplit } = require('../src/core/split');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');

const d = (s, ms = 0) => new Date(2026, 5, 14, 12, 0, s, ms);

/**
 * A two-card shoot: Rename (with Gather) → Split → Cleanup. The orphans are two RAW-only shots,
 * so no JPG is deleted and every file can come back. (Undo after culling is a separate case: A14.)
 * Returns the snapshot before anything happened.
 */
async function runFullWorkflow(root) {
  put(root, 'card1/A1.jpg', { date: d(1) }); put(root, 'card1/A1.arw', { date: d(1) }); put(root, 'card1/A1.xmp');
  put(root, 'card1/A2.arw', { date: d(2) });
  put(root, 'card2/B1.jpg', { date: d(3) }); put(root, 'card2/B1.arw', { date: d(3) });
  put(root, 'card2/B2.arw', { date: d(4) });
  put(root, 'card2/clip.mp4');
  const before = snapshot(root);

  const analysis = await analyzeRename(root, { merge: true });
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: true });
  assert.equal((await executeRename(root, analysis, prepared)).ok, true);
  assert.equal((await executeSplit(root, await analyzeSplit(root))).ok, true);
  const cleanup = await analyzeCleanup(root);
  assert.equal(cleanup.orphans.length, 2);
  assert.equal((await executeCleanup(root, cleanup)).ok, true);
  assert.ok(!has(root, 'RAW/W_2.arw') && !has(root, 'RAW/W_4.arw'));
  return before;
}

/** Undo three times in the folder's new place; every file must be back where it was, byte-for-byte. */
async function undoAllAndCheck(newRoot, before) {
  for (const op of ['cleanup', 'split', 'rename']) {
    const res = await history.undoLast(newRoot);
    assert.equal(res.ok, true, `undo ${op} complete`); // ok = no problems reported
    assert.deepEqual(res.problems, []);
    assert.equal(res.operation, op);
  }
  assert.equal((await history.undoLast(newRoot)).code, 'NOTHING_TO_UNDO');
  const after = snapshot(newRoot);
  for (const rel of after.keys()) if (rel.startsWith('_OrphanRawCleaner_Trash/')) after.delete(rel);
  assert.ok(sameTree(before, after), 'every file back at its original place, byte-for-byte');
}

test('Undo works after the session folder was RENAMED', async () => {
  const parent = makeSession();
  try {
    const root = path.join(parent, 'Shoot');
    fs.mkdirSync(root);
    const before = await runFullWorkflow(root);
    const renamed = path.join(parent, 'Shoot 2026-06-14 renamed');
    fs.renameSync(root, renamed);
    await undoAllAndCheck(renamed, before);
  } finally {
    removeSession(parent);
  }
});

test('Undo works after the session folder was MOVED into another folder', async () => {
  const parent = makeSession();
  try {
    const root = path.join(parent, 'Shoot');
    fs.mkdirSync(root);
    const before = await runFullWorkflow(root);
    fs.mkdirSync(path.join(parent, 'Archive', '2026'), { recursive: true });
    const moved = path.join(parent, 'Archive', '2026', 'Shoot');
    fs.renameSync(root, moved);
    await undoAllAndCheck(moved, before);
  } finally {
    removeSession(parent);
  }
});

test('Undo after moving: nothing outside the session folder is touched', async () => {
  const parent = makeSession();
  try {
    const root = path.join(parent, 'Shoot');
    fs.mkdirSync(root);
    await runFullWorkflow(root);
    const moved = path.join(parent, 'Moved');
    fs.renameSync(root, moved);
    // A new folder with the OLD name and files with the same names: Undo must ignore it completely.
    put(root, 'card1/A1.jpg'); put(root, 'RAW/W_2.arw');
    const decoy = snapshot(root);
    await history.undoLast(moved);
    await history.undoLast(moved);
    await history.undoLast(moved);
    assert.ok(sameTree(decoy, snapshot(root)), 'the folder at the old path is unchanged');
  } finally {
    removeSession(parent);
  }
});
