'use strict';

// A14: after culling, the JPGs the user deleted are missing everywhere. Undo of Split/Rename reports
// them, and must then move on to the older operation instead of repeating the same one forever.
// Problems the user CAN fix (an original place that is taken) must still allow a retry.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameTree } = require('./helpers');
const { analyzeRename, prepareRename, executeRename } = require('../src/core/rename');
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

/** Rename (Gather) → Split → the user culls two JPGs → Cleanup. Returns the snapshot before anything. */
async function workflowWithCull(root) {
  put(root, 'card1/A1.jpg', { date: d(1) }); put(root, 'card1/A1.arw', { date: d(1) }); put(root, 'card1/A1.xmp');
  put(root, 'card1/A2.jpg', { date: d(2) }); put(root, 'card1/A2.arw', { date: d(2) });
  put(root, 'card2/B1.jpg', { date: d(3) }); put(root, 'card2/B1.arw', { date: d(3) });
  put(root, 'card2/B2.jpg', { date: d(4) }); put(root, 'card2/B2.arw', { date: d(4) });
  put(root, 'card2/clip.mp4');
  const before = snapshot(root);
  const analysis = await analyzeRename(root, { merge: true });
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: true });
  assert.equal((await executeRename(root, analysis, prepared)).ok, true);
  assert.equal((await executeSplit(root, await analyzeSplit(root))).ok, true);
  fs.rmSync(path.join(root, 'JPG', 'W_2.jpg')); // culled by the user
  fs.rmSync(path.join(root, 'JPG', 'W_4.jpg'));
  const cleanup = await analyzeCleanup(root);
  assert.equal(cleanup.orphans.length, 2);
  assert.equal((await executeCleanup(root, cleanup)).ok, true);
  return before;
}

const missingFiles = res => res.problems.map(p => { assert.equal(p.code, 'FILE_MISSING'); return p.file; }).sort();

test('A14: after culling, Undo ×3 goes Cleanup → Split → Rename and restores everything except the culled JPGs', withSession(async root => {
  const before = await workflowWithCull(root);

  const u1 = await history.undoLast(root, USER_UNDO);
  assert.equal(u1.operation, 'cleanup');
  assert.equal(u1.ok, true);

  const u2 = await history.undoLast(root, USER_UNDO);
  assert.equal(u2.operation, 'split');
  assert.equal(u2.ok, false);          // problems were reported...
  assert.equal(u2.finished, true);     // ...but only missing files: the operation is finished
  assert.deepEqual(missingFiles(u2), ['W_2.jpg', 'W_4.jpg']); // Split's original places

  const u3 = await history.undoLast(root, USER_UNDO);
  assert.equal(u3.operation, 'rename'); // before the fix this was 'split' again, forever
  assert.equal(u3.finished, true);
  assert.deepEqual(missingFiles(u3), ['card1/A2.jpg', 'card2/B2.jpg']);

  assert.equal((await history.undoLast(root, USER_UNDO)).code, 'NOTHING_TO_UNDO');

  const expected = new Map(before);
  expected.delete('card1/A2.jpg');
  expected.delete('card2/B2.jpg');
  const after = snapshot(root);
  for (const rel of [...after.keys()]) if (rel.startsWith('_OrphanRawCleaner_Trash/')) after.delete(rel);
  assert.ok(sameTree(expected, after), 'every other file back at its original place, byte-for-byte');
}));

test('A14: the missing files stay recorded in history.json and history.csv', withSession(async root => {
  await workflowWithCull(root);
  await history.undoLast(root, USER_UNDO);
  const u2 = await history.undoLast(root, USER_UNDO);
  const manifest = JSON.parse(fs.readFileSync(path.join(u2.batchDir, 'history.json'), 'utf8'));
  assert.equal(manifest.status, 'undone');
  assert.deepEqual(manifest.entries.filter(e => e.state === 'missing').map(e => e.from).sort(), ['W_2.jpg', 'W_4.jpg']);
  const csv = fs.readFileSync(path.join(u2.batchDir, 'history.csv'), 'utf8');
  assert.match(csv, /W_2\.jpg,JPG\/W_2\.jpg,missing/);
}));

test('A14: without the option (automatic revert inside Rename), the old behaviour stays: undo-partial', withSession(async root => {
  await workflowWithCull(root);
  await history.undoLast(root);
  const u2 = await history.undoLast(root);
  assert.equal(u2.operation, 'split');
  assert.equal(u2.finished, false);
  assert.equal((await history.getUndoable(root)).manifest.operation, 'split');
}));

test('A14: a problem the user can fix (original place taken) still allows a retry', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'b.jpg'); put(root, 'b.arw');
  const before = snapshot(root);
  await executeSplit(root, await analyzeSplit(root));
  fs.rmSync(path.join(root, 'JPG', 'b.jpg'));            // culled
  const blocker = put(root, 'a.jpg');                      // a new file now sits where JPG/a.jpg came from

  const u1 = await history.undoLast(root, USER_UNDO);
  assert.equal(u1.finished, false, 'an occupied place keeps the Undo open for a retry');
  assert.ok(u1.problems.some(p => p.code === 'ORIGINAL_OCCUPIED' && p.file === 'a.jpg'));
  assert.ok(has(root, 'JPG/a.jpg'), 'the file that could not go back stays safely where it was');
  assert.equal((await history.getUndoable(root)).manifest.operation, 'split');

  fs.rmSync(blocker);                                      // the user frees the place
  const u2 = await history.undoLast(root, USER_UNDO);
  assert.equal(u2.operation, 'split');
  assert.equal(u2.finished, true);
  assert.deepEqual(missingFiles(u2), ['b.jpg']);
  const expected = new Map(before);
  expected.delete('b.jpg');
  const after = snapshot(root);
  for (const rel of [...after.keys()]) if (rel.startsWith('_OrphanRawCleaner_Trash/')) after.delete(rel);
  assert.ok(sameTree(expected, after));
  assert.equal((await history.undoLast(root, USER_UNDO)).code, 'NOTHING_TO_UNDO');
}));
