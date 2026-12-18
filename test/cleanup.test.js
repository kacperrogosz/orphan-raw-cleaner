'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameContents, sameTree } = require('./helpers');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');
const { TRASH_DIR_NAME } = require('../src/core/constants');

function withSession(fn) {
  return async () => {
    const root = makeSession();
    try { await fn(root); } finally { removeSession(root); }
  };
}

test('THE CORE GUARANTEE: a RAW with a matching JPG/HEIF is never moved', withSession(async root => {
  // Matching keepers in many forms: different letter case, .jpeg, HEIF, sub-folders of JPG.
  put(root, 'JPG/A_1.jpg');       put(root, 'RAW/A_1.arw');
  put(root, 'JPG/a_2.JPG');       put(root, 'RAW/A_2.ARW');
  put(root, 'JPG/A_3.jpeg');      put(root, 'RAW/A_3.nef');
  put(root, 'JPG/Best/A_4.jpg');  put(root, 'RAW/A_4.cr3');
  put(root, 'HEIF/A_5.HIF');      put(root, 'RAW/A_5.arw');
  put(root, 'JPG/A_6.heic');      put(root, 'RAW/sub/A_6.dng');
  // One true orphan
  put(root, 'RAW/A_7.arw');

  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['RAW/A_7.arw']);

  const res = await executeCleanup(root, plan);
  assert.equal(res.ok, true);
  assert.equal(res.moved, 1);
  for (const kept of ['RAW/A_1.arw', 'RAW/A_2.ARW', 'RAW/A_3.nef', 'RAW/A_4.cr3', 'RAW/A_5.arw', 'RAW/sub/A_6.dng']) {
    assert.ok(has(root, kept), `${kept} must still be in place`);
  }
  assert.ok(!has(root, 'RAW/A_7.arw'));
}));

test('orphans go to the trash folder with a manifest, and Undo restores them exactly', withSession(async root => {
  put(root, 'JPG/x1.jpg'); put(root, 'RAW/x1.arw');
  put(root, 'RAW/x2.arw'); put(root, 'RAW/x2.xmp'); put(root, 'RAW/x3.arw'); put(root, 'RAW/x3.ARW.xmp');
  const before = snapshot(root);

  const plan = await analyzeCleanup(root);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['RAW/x2.arw', 'RAW/x3.arw']);
  assert.equal(plan.sidecars.length, 2, 'sidecar .xmp files travel with their RAW');
  const res = await executeCleanup(root, plan);
  assert.equal(res.moved, 2);

  const after = snapshot(root);
  assert.ok(sameContents(before, after), 'no file content lost or duplicated');
  assert.ok(res.batchDir.includes(TRASH_DIR_NAME));
  assert.ok(fs.existsSync(path.join(res.batchDir, 'manifest.json')));
  assert.ok(fs.existsSync(path.join(res.batchDir, 'manifest.csv')));
  assert.ok(fs.existsSync(path.join(res.batchDir, 'RAW', 'x2.arw')));

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)), 'every file is back at its exact original place');
}));

test('cleanup is BLOCKED when the JPG folder is empty (all RAWs would look orphaned)', withSession(async root => {
  fs.mkdirSync(path.join(root, 'JPG'));
  put(root, 'RAW/a.arw'); put(root, 'RAW/b.arw');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, false);
  assert.ok(plan.blockers.includes('NO_KEEPERS'));
  await assert.rejects(executeCleanup(root, plan), { code: 'PLAN_INVALID' });
  assert.ok(has(root, 'RAW/a.arw') && has(root, 'RAW/b.arw'));
}));

test('cleanup is blocked without JPG/HEIF or RAW folder', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'b.arw');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, false);
  assert.ok(plan.blockers.includes('NO_KEEPER_FOLDER'));
  assert.ok(plan.blockers.includes('NO_RAW_FOLDER'));
}));

test('more than 50% orphans requires typed confirmation', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw');
  put(root, 'RAW/b.arw'); put(root, 'RAW/c.arw');
  const plan = await analyzeCleanup(root);
  assert.ok(plan.warnings.includes('HIGH_ORPHAN_RATIO'));
  assert.equal(plan.requiresTypedConfirmation, true);
}));

test('if anything changed after the analysis, NOTHING is moved', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw'); put(root, 'RAW/b.arw');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.orphans.length, 1);

  // The user deletes another JPG after analyzing: a.arw is now also orphaned but was never shown.
  fs.rmSync(path.join(root, 'JPG', 'a.jpg'));
  put(root, 'JPG/other.jpg');
  const before = snapshot(root);
  await assert.rejects(executeCleanup(root, plan), { code: 'CHANGED_SINCE_ANALYSIS' });
  assert.ok(sameTree(before, snapshot(root)), 'folder untouched');
}));

test('RAW files outside the RAW folder are never touched', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw');
  put(root, 'loose.arw'); put(root, 'Other/old.nef');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.orphans.length, 0);
  assert.equal(plan.rawElsewhere, 2);
  assert.ok(plan.warnings.includes('RAW_OUTSIDE_RAW_FOLDER'));
}));

test('trash folders (new and old PhotoManager "Recycle.Bin") are never scanned', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw');
  put(root, `RAW/${TRASH_DIR_NAME}/x.arw`);
  put(root, 'RAW/Recycle.Bin/y.arw');
  put(root, `JPG/${TRASH_DIR_NAME}/z.jpg`);
  const plan = await analyzeCleanup(root);
  assert.equal(plan.rawCount, 1);
  assert.equal(plan.keeperCount, 1);
  assert.equal(plan.orphans.length, 0);
}));

test('a RAW with a differently named JPG shot at the same moment is kept (safety net)', withSession(async root => {
  const t = new Date(2026, 5, 14, 15, 30, 1);
  put(root, 'JPG/Edited_shot.jpg', { date: t, subSec: '120' });
  put(root, 'RAW/DSC0001.arw', { date: t, subSec: '120' });
  put(root, 'RAW/DSC0002.arw', { date: new Date(2026, 5, 14, 15, 31, 0), subSec: '000' });
  const plan = await analyzeCleanup(root);
  assert.equal(plan.rescuedByTime, 1);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['RAW/DSC0002.arw']);
}));

test('legacy "ARW" folder name from PhotoManager 1.x still works', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'ARW/a.arw'); put(root, 'ARW/b.arw');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['ARW/b.arw']);
}));
