'use strict';

// Fixes from Kacper's manual test run of the built app (2026-12-19):
//  - the AppData folder itself is refused (only Roaming and Local were);
//  - an empty JPG folder shows only the red block, not also the "100% would be moved" warning;
//  - each step's record is called history.json / history.csv, and records written by older builds
//    (manifest.json / manifest.csv) are still found and undone, keeping their names.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameTree } = require('./helpers');
const { validateWorkingFolder } = require('../src/core/folder-guard');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');

function withSession(fn) {
  return async () => {
    const root = makeSession();
    try { await fn(root); } finally { removeSession(root); }
  };
}

test('default guards refuse the AppData folder itself, and Roaming / Local inside it', async () => {
  if (process.platform !== 'win32') return;
  const appData = path.join(process.env.USERPROFILE, 'AppData');
  for (const p of [appData, path.join(appData, 'Local'), path.join(appData, 'Roaming'), path.join(appData, 'LocalLow')]) {
    if (!fs.existsSync(p)) continue;
    assert.equal((await validateWorkingFolder(p)).code, 'SYSTEM_FOLDER', p);
  }
});

test('empty JPG folder: blocked, and no extra "most RAWs would be moved" warning', withSession(async root => {
  fs.mkdirSync(path.join(root, 'JPG'));
  for (let i = 1; i <= 5; i++) put(root, `RAW/a_${i}.arw`);
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, false);
  assert.ok(plan.blockers.includes('NO_KEEPERS'));
  assert.ok(!plan.warnings.includes('HIGH_ORPHAN_RATIO'));
  await assert.rejects(executeCleanup(root, plan), { code: 'PLAN_INVALID' });
  for (let i = 1; i <= 5; i++) assert.ok(has(root, `RAW/a_${i}.arw`));
}));

test('most JPGs culled (but not all): the warning and the typed number are still required', withSession(async root => {
  put(root, 'JPG/a_1.jpg');
  for (let i = 1; i <= 5; i++) put(root, `RAW/a_${i}.arw`);
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, true);
  assert.ok(plan.warnings.includes('HIGH_ORPHAN_RATIO'));
  assert.equal(plan.requiresTypedConfirmation, true);
}));

test('a new step writes history.json and history.csv (and no manifest files)', withSession(async root => {
  put(root, 'JPG/a_1.jpg'); put(root, 'RAW/a_1.arw'); put(root, 'RAW/a_2.arw');
  const res = await executeCleanup(root, await analyzeCleanup(root));
  const names = fs.readdirSync(res.batchDir);
  assert.ok(names.includes('history.json'));
  assert.ok(names.includes('history.csv'));
  assert.ok(!names.includes('manifest.json') && !names.includes('manifest.csv'));
  assert.equal(await history.historyCsvPath(res.batchDir), path.join(res.batchDir, 'history.csv'));
}));

test('a step recorded by an older build (manifest.json) is still listed and undone, and keeps its names', withSession(async root => {
  put(root, 'JPG/a_1.jpg'); put(root, 'RAW/a_1.arw'); put(root, 'RAW/a_2.arw'); put(root, 'RAW/a_3.arw');
  const before = snapshot(root);
  const res = await executeCleanup(root, await analyzeCleanup(root));
  assert.equal(res.moved, 2);
  // Turn it into what an older build left behind.
  fs.renameSync(path.join(res.batchDir, 'history.json'), path.join(res.batchDir, 'manifest.json'));
  fs.renameSync(path.join(res.batchDir, 'history.csv'), path.join(res.batchDir, 'manifest.csv'));

  const listed = await history.listHistory(root);
  assert.equal(listed.length, 1);
  assert.equal(await history.historyCsvPath(res.batchDir), path.join(res.batchDir, 'manifest.csv'));

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.equal(undo.restored, 2);
  assert.ok(sameTree(before, snapshot(root)), 'every file is back at its exact original place');

  // The old batch was updated under its own names: one record, never two.
  const names = fs.readdirSync(res.batchDir);
  assert.ok(names.includes('manifest.json') && names.includes('manifest.csv'));
  assert.ok(!names.includes('history.json') && !names.includes('history.csv'));
  const record = JSON.parse(fs.readFileSync(path.join(res.batchDir, 'manifest.json'), 'utf8'));
  assert.equal(record.status, 'undone');
  assert.equal((await history.getUndoable(root)), null);
}));
