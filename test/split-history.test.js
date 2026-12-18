'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameTree } = require('./helpers');
const { analyzeSplit, executeSplit } = require('../src/core/split');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const history = require('../src/core/history');

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

test('split moves JPG, HEIF, RAW and RAW sidecars; Undo restores', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'a.xmp');
  put(root, 'b.HIF'); put(root, 'b.cr3'); put(root, 'b.CR3.xmp');
  put(root, 'readme.txt'); put(root, 'sub/c.jpg');
  const before = snapshot(root);
  const plan = await analyzeSplit(root);
  assert.equal(plan.ok, true);
  assert.equal(plan.moves.length, 6);
  const res = await executeSplit(root, plan);
  assert.equal(res.ok, true);
  for (const f of ['JPG/a.jpg', 'RAW/a.arw', 'RAW/a.xmp', 'HEIF/b.HIF', 'RAW/b.cr3', 'RAW/b.CR3.xmp', 'readme.txt', 'sub/c.jpg']) {
    assert.ok(has(root, f), f);
  }
  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  const after = snapshot(root);
  // Empty JPG/RAW/HEIF folders may remain; files must be exactly back.
  assert.ok(sameTree(before, after));
}));

test('split: any name conflict blocks the whole split (no "_1" renames that break pairs)', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'JPG/a.jpg');
  const before = snapshot(root);
  const plan = await analyzeSplit(root);
  assert.equal(plan.ok, false);
  assert.deepEqual(plan.conflicts, ['JPG/a.jpg']);
  await assert.rejects(executeSplit(root, plan), { code: 'PLAN_INVALID' });
  assert.ok(sameTree(before, snapshot(root)));
}));

test('split: files changed after the analysis -> nothing moved', withSession(async root => {
  put(root, 'a.jpg');
  const plan = await analyzeSplit(root);
  put(root, 'b.jpg');
  const before = snapshot(root);
  await assert.rejects(executeSplit(root, plan), { code: 'CHANGED_SINCE_ANALYSIS' });
  assert.ok(sameTree(before, snapshot(root)));
}));

test('split uses the existing ARW folder from PhotoManager 1.x', withSession(async root => {
  fs.mkdirSync(path.join(root, 'ARW'));
  put(root, 'a.arw');
  const plan = await analyzeSplit(root);
  assert.equal(plan.moves[0].to, 'ARW/a.arw');
}));

test('Undo is last-in-first-out: only the newest operation, then the one before', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'b.arw');
  const s0 = snapshot(root);
  await executeSplit(root, await analyzeSplit(root));
  const s1 = snapshot(root);
  await executeCleanup(root, await analyzeCleanup(root));
  assert.ok(!has(root, 'RAW/b.arw'));

  const u1 = await history.undoLast(root);
  assert.equal(u1.operation, 'cleanup');
  assert.ok(sameTree(s1, snapshot(root)));
  const u2 = await history.undoLast(root);
  assert.equal(u2.operation, 'split');
  assert.ok(sameTree(s0, snapshot(root)));
  const u3 = await history.undoLast(root);
  assert.equal(u3.code, 'NOTHING_TO_UNDO');
}));

test('Undo never overwrites: if the original place is taken, the file stays in the trash', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw'); put(root, 'RAW/b.arw');
  await executeCleanup(root, await analyzeCleanup(root));
  const newFile = put(root, 'RAW/b.arw'); // user puts a different file at the same place
  const newContent = fs.readFileSync(newFile);
  const undo = await history.undoLast(root);
  assert.equal(undo.ok, false);
  assert.equal(undo.problems[0].code, 'ORIGINAL_OCCUPIED');
  assert.deepEqual(fs.readFileSync(newFile), newContent, 'the new file was not overwritten');
  const trashed = (await history.listHistory(root))[0];
  assert.ok(fs.existsSync(path.join(trashed.batchDir, 'RAW', 'b.arw')), 'the old file is still safe in the trash');
}));

test('manifest.csv is readable and lists every moved file', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw'); put(root, 'RAW/Ślub,1.arw');
  const res = await executeCleanup(root, await analyzeCleanup(root));
  const csv = fs.readFileSync(path.join(res.batchDir, 'manifest.csv'), 'utf8');
  assert.ok(csv.includes('"RAW/Ślub,1.arw"'));
  assert.ok(csv.includes('moved'));
}));

test('Undo of Split removes the JPG/RAW folders it created, but only when empty', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'a.arw'); put(root, 'b.jpg'); put(root, 'b.arw');
  const before = snapshot(root);
  await executeSplit(root, await analyzeSplit(root));
  assert.ok(has(root, 'JPG/a.jpg') && has(root, 'RAW/a.arw'));
  const u = await history.undoLast(root);
  assert.equal(u.ok, true);
  assert.ok(sameTree(before, snapshot(root)));
  assert.equal(fs.existsSync(path.join(root, 'JPG')), false, 'empty JPG folder removed');
  assert.equal(fs.existsSync(path.join(root, 'RAW')), false, 'empty RAW folder removed');

  // A folder that is not empty is NEVER removed: the user's own file must survive.
  await executeSplit(root, await analyzeSplit(root));
  put(root, 'RAW/users-own-file.txt');
  const u2 = await history.undoLast(root);
  assert.equal(u2.ok, true);
  assert.ok(has(root, 'RAW/users-own-file.txt'), 'file the user added is still there');
  assert.equal(fs.existsSync(path.join(root, 'JPG')), false);
}));

test('Undo of Split keeps a JPG folder that existed before the split', withSession(async root => {
  fs.mkdirSync(path.join(root, 'JPG'));
  put(root, 'a.jpg'); put(root, 'a.arw');
  await executeSplit(root, await analyzeSplit(root));
  await history.undoLast(root);
  assert.equal(fs.existsSync(path.join(root, 'JPG')), true, 'pre-existing folder kept');
  assert.equal(fs.existsSync(path.join(root, 'RAW')), false);
}));
