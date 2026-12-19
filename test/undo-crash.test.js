'use strict';

// A22 (pre-release audit 2026-12-19): the app or PC dies in the middle of an UNDO.
// Undo works in two passes (every file to a temporary ".orc-undo-<n>" name, then home). If it stops
// between them, the next Undo must find the files under that temporary name and finish the job,
// instead of calling them "missing" and marking the step as undone.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { makeSession, removeSession, put, snapshot, sameTree } = require('./helpers');
const { analyzeRename, prepareRename, executeRename } = require('../src/core/rename');
const { analyzeSplit, executeSplit } = require('../src/core/split');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');

const d = s => new Date(2026, 5, 14, 12, 0, s);
const USER_UNDO = { finishWhenOnlyMissing: true }; // what the Undo button uses (main.js)

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

/**
 * Starts an Undo and "kills the app" at the n-th file move: that move and every later one never
 * finish (the promise never settles, like a process that is gone). History records still write.
 */
async function undoThatDies(t, root, dieAt) {
  const realRename = fs.promises.rename;
  let calls = 0;
  let dead = false;
  t.mock.method(fs.promises, 'rename', async (a, b) => {
    if (String(b).endsWith('.json')) return realRename(a, b);
    if (dead || ++calls === dieAt) { dead = true; return new Promise(() => {}); }
    return realRename(a, b);
  });
  history.undoLast(root, USER_UNDO); // never finishes
  for (let i = 0; i < 200 && !dead; i++) await new Promise(r => setTimeout(r, 5));
  t.mock.restoreAll();
  assert.equal(dead, true, 'the simulated crash happened');
}

function leftovers(root) {
  return [...snapshot(root).keys()].filter(k => k.includes('.orc-undo-'));
}

async function cleanupSession(root) {
  put(root, 'JPG/DSC1.JPG'); put(root, 'JPG/DSC2.JPG');
  for (let i = 1; i <= 5; i++) put(root, `RAW/DSC${i}.ARW`);
  put(root, 'RAW/DSC4.xmp');
  const before = snapshot(root);
  const res = await executeCleanup(root, await analyzeCleanup(root));
  assert.equal(res.moved, 3);
  return before;
}

async function splitSession(root) {
  for (let i = 1; i <= 4; i++) { put(root, `DSC${i}.JPG`); put(root, `DSC${i}.ARW`); }
  const before = snapshot(root);
  assert.equal((await executeSplit(root, await analyzeSplit(root))).ok, true);
  return before;
}

async function swapRenameSession(root) {
  // Every new name is another file's old name (reverse capture order), the hardest case for Undo.
  for (let i = 1; i <= 4; i++) put(root, `W_${i}.jpg`, { date: d(10 - i) });
  const before = snapshot(root);
  const analysis = await analyzeRename(root);
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: false });
  assert.equal((await executeRename(root, analysis, prepared)).ok, true);
  return before;
}

const cases = [
  { name: 'Cleanup', make: cleanupSession, files: 4 },
  { name: 'Split', make: splitSession, files: 8 },
  { name: 'Rename (swapped names)', make: swapRenameSession, files: 4 }
];

for (const c of cases) {
  // dieAt 2: during pass 1 (some files parked, some not). files + 2: during pass 2 (some already home).
  for (const where of ['pass 1', 'pass 2']) {
    test(`A22: ${c.name}: crash during Undo (${where}); the next Undo puts every file back`, withSession(async (root, t) => {
      const before = await c.make(root);
      await undoThatDies(t, root, where === 'pass 1' ? 2 : c.files + 2);
      assert.ok(leftovers(root).length > 0, 'the crash left files under their temporary Undo names');

      // Next start: the half-done Undo blocks new steps, and Undo finishes the job.
      assert.notEqual(await history.getInterrupted(root), null);
      const undo = await history.undoLast(root, USER_UNDO);
      assert.equal(undo.ok, true, JSON.stringify(undo.problems));
      assert.equal(undo.finished, true);
      assert.deepEqual(leftovers(root), [], 'no file left under a temporary name');
      const after = snapshot(root);
      for (const [rel, hash] of before) assert.equal(after.get(rel), hash, `${rel} back at its place with its content`);
      assert.equal([...after.keys()].filter(k => !k.startsWith('_OrphanRawCleaner_Trash/')).length, before.size, 'nothing extra outside the trash');
    }));
  }
}

test('A22: a file parked by an earlier Undo whose original place was taken is not called "restored"', withSession(async (root, t) => {
  const before = await cleanupSession(root);
  // First Undo: DSC3.ARW's original place is taken by another file, AND moving it back where it was
  // fails too, so it stays under its temporary Undo name.
  const intruder = put(root, 'RAW/DSC3.ARW');
  const realRename = fs.promises.rename;
  t.mock.method(fs.promises, 'rename', async (a, b) => {
    // Moving the parked file back into the trash fails (EIO: no retries, so the test stays fast).
    if (String(a).includes('DSC3.ARW.orc-undo-') && String(b).includes('_OrphanRawCleaner_Trash')) throw Object.assign(new Error('disk error'), { code: 'EIO' });
    return realRename(a, b);
  });
  const first = await history.undoLast(root, USER_UNDO);
  t.mock.restoreAll();
  assert.equal(first.finished, false);
  assert.ok(first.problems.some(p => p.code === 'ORIGINAL_OCCUPIED'));

  // The user moves the other file away and tries again: the parked RAW comes home.
  fs.rmSync(intruder);
  const second = await history.undoLast(root, USER_UNDO);
  assert.equal(second.ok, true, JSON.stringify(second.problems));
  assert.deepEqual(leftovers(root), []);
  assert.ok(sameTree(new Map([...snapshot(root)].filter(([k]) => !k.startsWith('_OrphanRawCleaner_Trash/'))), before));
}));
