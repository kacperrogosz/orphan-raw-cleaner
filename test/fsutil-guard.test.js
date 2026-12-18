'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put } = require('./helpers');
const { safeMove, walkFiles } = require('../src/core/fsutil');
const { validateWorkingFolder } = require('../src/core/folder-guard');

test('safeMove never overwrites an existing file', async () => {
  const root = makeSession();
  try {
    const a = put(root, 'a.arw');
    const b = put(root, 'b.arw');
    const bBefore = fs.readFileSync(b);
    await assert.rejects(safeMove(a, b), { code: 'DEST_EXISTS' });
    assert.deepEqual(fs.readFileSync(b), bBefore);
    assert.ok(fs.existsSync(a));
    // Different letter case is the same file on Windows: still refused.
    if (process.platform === 'win32') await assert.rejects(safeMove(a, path.join(root, 'B.ARW')), { code: 'DEST_EXISTS' });
  } finally { removeSession(root); }
});

test('walkFiles skips hidden folders, trash folders and links', async () => {
  const root = makeSession();
  try {
    put(root, 'a.jpg');
    put(root, '.hidden/b.jpg');
    put(root, '_OrphanRawCleaner_Trash/c.jpg');
    put(root, 'Recycle.Bin/d.jpg');
    put(root, 'sub/e.jpg');
    const files = (await walkFiles(root)).map(f => path.relative(root, f).split(path.sep).join('/')).sort();
    assert.deepEqual(files, ['a.jpg', 'sub/e.jpg']);
  } finally { removeSession(root); }
});

test('folder guard refuses drive roots, system folders, profile folders and trash folders', async () => {
  const root = makeSession();
  try {
    const guards = { exact: [root], trees: [path.join(root, 'System')] };
    fs.mkdirSync(path.join(root, 'System', 'deep'), { recursive: true });
    fs.mkdirSync(path.join(root, 'Session', '_OrphanRawCleaner_Trash'), { recursive: true });
    fs.mkdirSync(path.join(root, 'Session', 'Recycle.Bin'), { recursive: true });
    put(root, 'file.txt');

    const drive = path.parse(root).root;
    assert.equal((await validateWorkingFolder(drive, guards)).code, 'DRIVE_ROOT');
    assert.equal((await validateWorkingFolder(path.join(root, 'System', 'deep'), guards)).code, 'SYSTEM_FOLDER');
    assert.equal((await validateWorkingFolder(root, guards)).code, 'PROFILE_FOLDER');
    assert.equal((await validateWorkingFolder(path.join(root, 'Session', '_OrphanRawCleaner_Trash'), guards)).code, 'INSIDE_TRASH');
    assert.equal((await validateWorkingFolder(path.join(root, 'Session', 'Recycle.Bin'), guards)).code, 'INSIDE_TRASH');
    assert.equal((await validateWorkingFolder(path.join(root, 'missing'), guards)).code, 'NOT_FOUND');
    assert.equal((await validateWorkingFolder(path.join(root, 'file.txt'), guards)).code, 'NOT_DIR');
    assert.equal((await validateWorkingFolder('relative\\path', guards)).code, 'NOT_ABSOLUTE');
    assert.equal((await validateWorkingFolder('', guards)).code, 'EMPTY_PATH');

    const ok = await validateWorkingFolder(path.join(root, 'Session'), guards);
    assert.equal(ok.ok, true);
  } finally { removeSession(root); }
});

test('default guards refuse the Windows folder and the user profile', async () => {
  if (process.platform !== 'win32') return;
  assert.equal((await validateWorkingFolder(process.env.SystemRoot)).code, 'SYSTEM_FOLDER');
  assert.equal((await validateWorkingFolder(process.env.USERPROFILE)).code, 'PROFILE_FOLDER');
  assert.equal((await validateWorkingFolder('C:\\')).code, 'DRIVE_ROOT');
});
