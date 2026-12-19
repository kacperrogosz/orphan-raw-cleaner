'use strict';

// U19: Cleanup finds the JPG and RAW folders by their contents when they have other names
// (JPEG, NEF, "Raw files"...), and lets the user pick when it is unclear.
// U20: "Already split" is detected without moving anything.
// Safety focus: only the one RAW folder is ever touched; unclear cases never guess.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameContents, sameTree } = require('./helpers');
const { analyzeCleanup, executeCleanup } = require('../src/core/cleanup');
const { resolveFolders, splitLayout } = require('../src/core/folders');
const history = require('../src/core/history');
const { TRASH_DIR_NAME } = require('../src/core/constants');

function withSession(fn) {
  return async () => {
    const root = makeSession();
    try { await fn(root); } finally { removeSession(root); }
  };
}

test('U19: folders named JPEG and NEF are found by their contents; only the orphan moves; Undo restores', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'NEF/a.nef');
  put(root, 'JPEG/b.jpg'); put(root, 'NEF/b.nef'); put(root, 'NEF/b.xmp');
  put(root, 'NEF/c.nef'); put(root, 'NEF/c.xmp');
  const before = snapshot(root);

  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.folders, { jpg: 'JPEG', keepers: ['JPEG'], raw: 'NEF', source: 'content' });
  assert.deepEqual(plan.orphans.map(o => o.rel), ['NEF/c.nef']);

  const res = await executeCleanup(root, plan);
  assert.equal(res.moved, 1);
  assert.ok(!has(root, 'NEF/c.nef') && !has(root, 'NEF/c.xmp'), 'the orphan and its .xmp moved');
  for (const kept of ['JPEG/a.jpg', 'JPEG/b.jpg', 'NEF/a.nef', 'NEF/b.nef', 'NEF/b.xmp']) assert.ok(has(root, kept), kept);
  assert.ok(sameContents(before, snapshot(root)), 'nothing lost or duplicated');

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)), 'everything back in place');
}));

test('U19: folders named JPG and RAW still win; another RAW-only folder is never touched', withSession(async root => {
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw'); put(root, 'RAW/b.arw');
  put(root, 'Backup/x.arw'); put(root, 'Backup/y.arw');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.folders.source, 'name');
  assert.deepEqual(plan.orphans.map(o => o.rel), ['RAW/b.arw']);
  await executeCleanup(root, plan);
  assert.ok(has(root, 'Backup/x.arw') && has(root, 'Backup/y.arw'));
}));

test('U19: two RAW-only folders are unclear: nothing is guessed, the user picks, only the picked folder is cleaned', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'NEF/a.nef'); put(root, 'NEF/b.nef');
  put(root, 'Old RAWs/z.nef');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, false);
  assert.deepEqual(plan.blockers, ['FOLDERS_UNCLEAR']);
  assert.deepEqual(plan.pickFolders.subfolders, ['JPEG', 'NEF', 'Old RAWs']);
  assert.deepEqual(plan.pickFolders.suggested, { jpg: 'JPEG', raw: null });
  await assert.rejects(executeCleanup(root, plan), { code: 'PLAN_INVALID' });

  const picked = await analyzeCleanup(root, { folders: { jpg: 'JPEG', raw: 'NEF' } });
  assert.equal(picked.ok, true);
  assert.equal(picked.folders.source, 'chosen');
  assert.deepEqual(picked.orphans.map(o => o.rel), ['NEF/b.nef']);
  const res = await executeCleanup(root, picked);
  assert.equal(res.moved, 1);
  assert.ok(has(root, 'Old RAWs/z.nef'), 'the other RAW folder is untouched');
  assert.ok(has(root, 'NEF/a.nef'));
}));

test('U19: a RAW folder that also holds a JPG is not used automatically (the user picks)', withSession(async root => {
  put(root, 'Photos/a.jpg'); put(root, 'Mixed/a.nef'); put(root, 'Mixed/b.nef'); put(root, 'Mixed/stray.jpg');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(plan.blockers, ['FOLDERS_UNCLEAR']);
  assert.deepEqual(plan.pickFolders.suggested, { jpg: 'Photos', raw: null });
}));

test('U19: the user\'s pick is checked: only two different real sub-folders of this session', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'NEF/a.nef'); put(root, 'NEF2/b.nef');
  fs.mkdirSync(path.join(root, TRASH_DIR_NAME));
  fs.mkdirSync(path.join(root, '.hidden'));
  const outside = path.join(path.dirname(root), path.basename(root) + '-outside');
  fs.mkdirSync(outside);
  try {
    for (const folders of [
      { jpg: 'JPEG', raw: 'JPEG' },
      { jpg: 'JPEG', raw: 'jpeg' },
      { jpg: 'JPEG', raw: 'Missing' },
      { jpg: 'JPEG', raw: '..' },
      { jpg: 'JPEG', raw: '../' + path.basename(outside) },
      { jpg: 'JPEG', raw: outside },
      { jpg: 'JPEG', raw: 'NEF/sub' },
      { jpg: 'JPEG', raw: TRASH_DIR_NAME },
      { jpg: 'JPEG', raw: '.hidden' },
      { jpg: 'JPEG', raw: 5 },
      { jpg: 'JPEG' }
    ]) {
      await assert.rejects(analyzeCleanup(root, { folders }), { code: 'FOLDER_CHOICE_INVALID' }, JSON.stringify(folders));
    }
  } finally {
    fs.rmSync(outside, { recursive: true, force: true });
  }
  assert.ok(has(root, 'NEF/a.nef') && has(root, 'NEF2/b.nef'));
}));

test('U19: several JPG-only folders all count as JPG folders (they can only keep more RAWs)', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'Selects/b.jpg'); put(root, 'HEIC/c.heic');
  put(root, 'Raw files/a.cr3'); put(root, 'Raw files/b.cr3'); put(root, 'Raw files/c.cr3'); put(root, 'Raw files/d.cr3');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.folders.keepers, ['HEIC', 'JPEG', 'Selects']);
  assert.equal(plan.folders.raw, 'Raw files');
  assert.equal(plan.keeperCount, 3);
  assert.deepEqual(plan.orphans.map(o => o.rel), ['Raw files/d.cr3']);
}));

test('U19: an empty JPG-like folder never makes every RAW an orphan', withSession(async root => {
  fs.mkdirSync(path.join(root, 'JPEG'));
  put(root, 'NEF/a.nef'); put(root, 'NEF/b.nef');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.ok, false);
  assert.deepEqual(plan.blockers, ['NO_KEEPER_FOLDER']);
}));

test('U19: missing folders are reported as before', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'a.nef');
  const plan = await analyzeCleanup(root);
  assert.deepEqual(plan.blockers, ['NO_RAW_FOLDER']);
}));

test('U19: if the folders found change between Analyze and Move, nothing moves', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'NEF/a.nef'); put(root, 'NEF/b.nef');
  const plan = await analyzeCleanup(root);
  assert.equal(plan.folders.raw, 'NEF');
  put(root, 'More RAWs/q.nef'); // now there are two RAW-only folders
  const before = snapshot(root);
  await assert.rejects(executeCleanup(root, plan), { code: 'CHANGED_SINCE_ANALYSIS' });
  assert.ok(sameTree(before, snapshot(root)), 'nothing moved');
}));

test('U19: a picked plan is re-checked with the same pick before moving', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'NEF/a.nef'); put(root, 'NEF/b.nef'); put(root, 'Old/z.nef');
  const plan = await analyzeCleanup(root, { folders: { jpg: 'JPEG', raw: 'NEF' } });
  fs.renameSync(path.join(root, 'NEF'), path.join(root, 'NEF-renamed'));
  const before = snapshot(root);
  await assert.rejects(executeCleanup(root, plan), { code: 'FOLDER_CHOICE_INVALID' });
  assert.ok(sameTree(before, snapshot(root)), 'nothing moved');
}));

test('U20: "already split" only when both folders are found and no photo lies loose', withSession(async root => {
  assert.deepEqual(await splitLayout(root), { alreadySplit: false });
  put(root, 'JPG/a.jpg'); put(root, 'RAW/a.arw');
  assert.deepEqual(await splitLayout(root), { alreadySplit: true, jpg: ['JPG'], raw: 'RAW' });
  put(root, 'notes.txt');
  assert.equal((await splitLayout(root)).alreadySplit, true, 'other files do not matter');
  put(root, 'b.ARW');
  assert.deepEqual(await splitLayout(root), { alreadySplit: false }, 'a loose RAW means Split has work to do');
}));

test('U20: hand-split folders with other names count as split; unclear ones do not', withSession(async root => {
  put(root, 'JPEG/a.jpg'); put(root, 'NEF/a.nef');
  assert.deepEqual(await splitLayout(root), { alreadySplit: true, jpg: ['JPEG'], raw: 'NEF' });
  put(root, 'Old/z.nef');
  assert.deepEqual(await splitLayout(root), { alreadySplit: false });
  assert.equal((await resolveFolders(root)).status, 'unclear');
}));
