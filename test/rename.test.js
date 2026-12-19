'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put, has, snapshot, sameContents, sameTree } = require('./helpers');
const { analyzeRename, prepareRename, executeRename, validatePrefix } = require('../src/core/rename');
const history = require('../src/core/history');

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

const d = (s, ms = 0) => new Date(2026, 5, 14, 12, 0, s, ms);

async function run(root, options) {
  const analysis = await analyzeRename(root, { merge: !(options && options.merge === false) });
  const prepared = await prepareRename(root, analysis, { prefix: 'W', startNumber: 1, sortOrder: 'date', merge: true, ...options });
  return { analysis, prepared };
}

test('prefix validation blocks path tricks and Windows-forbidden characters', () => {
  for (const bad of ['', ' ', '..\\x', '../x', 'a/b', 'a\\b', 'a:b', 'x*', 'x?', 'a"b', 'a<b', 'a|b', '.hidden', 'trailing.', 'trailing ', 'x'.repeat(81)]) {
    assert.equal(validatePrefix(bad), false, `"${bad}" must be rejected`);
  }
  for (const good of ['W', 'Wedding', 'Ślub 2026', 'Session_A-1', 'Anna.Tom_2026', '2026']) {
    assert.equal(validatePrefix(good), true, `"${good}" must be accepted`);
  }
});

test('invalid prefix is refused before anything happens', withSession(async root => {
  put(root, 'a.jpg');
  const analysis = await analyzeRename(root);
  await assert.rejects(prepareRename(root, analysis, { prefix: '..\\evil', startNumber: 1 }), { code: 'INVALID_PREFIX' });
  await assert.rejects(prepareRename(root, analysis, { prefix: 'ok', startNumber: -1 }), { code: 'INVALID_START_NUMBER' });
  await assert.rejects(prepareRename(root, analysis, { prefix: 'ok', startNumber: 1.5 }), { code: 'INVALID_START_NUMBER' });
}));

test('two cameras with clashing names: merged, numbered, pairs and sidecars stay together, Undo restores', withSession(async root => {
  put(root, 'CamA/DSC0001.JPG', { date: d(1) }); put(root, 'CamA/DSC0001.ARW', { date: d(1) }); put(root, 'CamA/DSC0001.xmp');
  put(root, 'CamB/DSC0001.JPG', { date: d(2) }); put(root, 'CamB/DSC0001.ARW', { date: d(2) }); put(root, 'CamB/DSC0001.ARW.xmp');
  put(root, 'CamB/notes.txt');
  const before = snapshot(root);

  const { analysis, prepared } = await run(root);
  assert.equal(analysis.totalGroups, 2);
  assert.equal(analysis.pairs, 2);
  assert.equal(analysis.sidecarCount, 2);
  assert.equal(prepared.ok, true);

  const res = await executeRename(root, analysis, prepared);
  assert.equal(res.ok, true);
  for (const f of ['W_1.JPG', 'W_1.ARW', 'W_1.xmp', 'W_2.JPG', 'W_2.ARW', 'W_2.ARW.xmp', 'CamB/notes.txt']) assert.ok(has(root, f), f);
  assert.ok(!has(root, 'CamA'), 'empty folder moved to trash');
  assert.ok(sameContents(before, snapshot(root)), 'no content lost');
  // Right pairing: W_1.JPG and W_1.ARW both came from CamA (the camera's extension case is kept).
  const snap = snapshot(root);
  assert.equal(snap.get('W_1.JPG'), before.get('CamA/DSC0001.JPG'));
  assert.equal(snap.get('W_1.ARW'), before.get('CamA/DSC0001.ARW'));

  const undo = await history.undoLast(root);
  assert.equal(undo.ok, true);
  assert.ok(sameTree(before, snapshot(root)), 'everything back exactly as before');
}));

test('without merge, files stay in their folders (JPG/ and RAW/ keep one number per shot)', withSession(async root => {
  put(root, 'JPG/DSC1.jpg', { date: d(1) }); put(root, 'RAW/DSC1.arw', { date: d(1) });
  put(root, 'JPG/DSC2.jpg', { date: d(2) }); put(root, 'RAW/DSC2.arw', { date: d(2) });
  const { analysis, prepared } = await run(root, { merge: false });
  await executeRename(root, analysis, prepared);
  for (const f of ['JPG/W_1.jpg', 'RAW/W_1.arw', 'JPG/W_2.jpg', 'RAW/W_2.arw']) assert.ok(has(root, f), f);
}));

test('swapping names works safely (two-pass rename)', withSession(async root => {
  put(root, 'W_1.jpg', { date: d(5) });
  put(root, 'W_2.jpg', { date: d(1) });
  const before = snapshot(root);
  const { analysis, prepared } = await run(root);
  await executeRename(root, analysis, prepared);
  const after = snapshot(root);
  assert.equal(after.get('W_1.jpg'), before.get('W_2.jpg'));
  assert.equal(after.get('W_2.jpg'), before.get('W_1.jpg'));
  await history.undoLast(root);
  assert.ok(sameTree(before, snapshot(root)));
}));

test('a name conflict means NOTHING is renamed', withSession(async root => {
  put(root, 'a.jpg', { date: d(1) });
  put(root, 'b.jpg', { date: d(2) });
  fs.mkdirSync(path.join(root, 'W_2.jpg')); // something not renamable already has a target name
  const before = snapshot(root);
  const { analysis, prepared } = await run(root);
  assert.equal(prepared.ok, false);
  assert.equal(prepared.conflicts[0].type, 'TARGET_EXISTS');
  await assert.rejects(executeRename(root, analysis, prepared), { code: 'PLAN_INVALID' });
  assert.ok(sameTree(before, snapshot(root)));
}));

test('two files that would get the same name are reported, nothing renamed', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'JPG/a.jpg'); // same shot name, merge would put both at W_1.jpg
  const { prepared } = await run(root);
  assert.equal(prepared.ok, false);
  assert.ok(prepared.conflicts.some(c => c.type === 'DUPLICATE_TARGET'));
}));

test('files changed after the analysis: nothing renamed', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'b.jpg');
  const { analysis, prepared } = await run(root);
  put(root, 'c.jpg');
  const before = snapshot(root);
  await assert.rejects(executeRename(root, analysis, prepared), { code: 'CHANGED_SINCE_ANALYSIS' });
  assert.ok(sameTree(before, snapshot(root)));
}));

test('time pairing only when unambiguous', withSession(async root => {
  // Unique: one JPG and one RAW 10 ms apart with different names -> paired.
  put(root, 'A/IMG_1.jpg', { date: d(1), subSec: '100' });
  put(root, 'A/RAW_9.arw', { date: d(1), subSec: '110' });
  // Ambiguous: one JPG, two RAWs within 90 ms -> not paired.
  put(root, 'B/IMG_2.jpg', { date: d(3), subSec: '100' });
  put(root, 'B/RAW_7.arw', { date: d(3), subSec: '110' });
  put(root, 'B/RAW_8.arw', { date: d(3), subSec: '120' });
  const analysis = await analyzeRename(root, { merge: true });
  assert.equal(analysis.pairedByTime, 1);
  assert.equal(analysis.pairs, 1);
  assert.equal(analysis.rawOnly, 2);
}));

test('a failure halfway is reverted automatically', withSession(async (root, t) => {
  for (let i = 1; i <= 5; i++) put(root, `S/IMG_${i}.jpg`, { date: d(i) });
  const before = snapshot(root);
  const { analysis, prepared } = await run(root);
  const realRename = fs.promises.rename;
  let calls = 0;
  t.mock.method(fs.promises, 'rename', async (a, b) => {
    // let manifest writes through; fail the 8th photo move (in pass 2)
    if (!String(b).endsWith('.json') && ++calls === 8) throw Object.assign(new Error('disk error'), { code: 'EIO' });
    return realRename(a, b);
  });
  const res = await executeRename(root, analysis, prepared);
  t.mock.restoreAll();
  assert.equal(res.ok, false);
  assert.equal(res.code, 'FAILED_AND_REVERTED');
  assert.ok(sameTree(before, snapshot(root)), 'all files back with original names');
}));

for (const failAt of [3, 8]) {
  test(`a CRASH during pass ${failAt < 6 ? 1 : 2} leaves a manifest; Undo restores everything`, withSession(async (root, t) => {
    for (let i = 1; i <= 5; i++) put(root, `S/IMG_${i}.jpg`, { date: d(i) });
    const before = snapshot(root);
    const { analysis, prepared } = await run(root);
    const realRename = fs.promises.rename;
    let calls = 0;
    t.mock.method(fs.promises, 'rename', async (a, b) => {
      if (!String(b).endsWith('.json') && ++calls === failAt) throw Object.assign(new Error('power loss'), { code: 'EIO' });
      return realRename(a, b);
    });
    // Simulate the app dying: the automatic revert never runs.
    t.mock.method(history, 'undoLast', async () => ({ ok: false, problems: [] }));
    await executeRename(root, analysis, prepared);
    t.mock.restoreAll();

    // Next start: the interrupted operation is detected and blocks new operations...
    assert.notEqual(await history.getInterrupted(root), null);
    const again = await analyzeRename(root);
    assert.ok(again.blockers.includes('INTERRUPTED_OPERATION'));
    // ...and Undo puts every file back.
    const undo = await history.undoLast(root);
    assert.equal(undo.ok, true, JSON.stringify(undo.problems));
    assert.ok(sameTree(before, snapshot(root)), 'every file restored to its original name and place');
  }));
}

for (const failAt of [3, 8]) {
  test(`a CRASH while SWAPPING names (pass ${failAt < 6 ? 1 : 2}): Undo never mixes files up`, withSession(async (root, t) => {
    // Files already named W_1..W_5 but in reverse capture order: every new name is another file's old name.
    for (let i = 1; i <= 5; i++) put(root, `W_${i}.jpg`, { date: d(10 - i) });
    const before = snapshot(root);
    const { analysis, prepared } = await run(root, { merge: false });
    const realRename = fs.promises.rename;
    let calls = 0;
    t.mock.method(fs.promises, 'rename', async (a, b) => {
      if (!String(b).endsWith('.json') && ++calls === failAt) throw Object.assign(new Error('power loss'), { code: 'EIO' });
      return realRename(a, b);
    });
    t.mock.method(history, 'undoLast', async () => ({ ok: false, problems: [] }));
    await executeRename(root, analysis, prepared);
    t.mock.restoreAll();

    const undo = await history.undoLast(root);
    assert.equal(undo.ok, true, JSON.stringify(undo.problems));
    assert.ok(sameTree(before, snapshot(root)), 'each file has exactly its own original name again');
  }));
}
