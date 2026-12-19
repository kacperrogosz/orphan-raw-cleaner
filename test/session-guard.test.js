'use strict';

// A19: one shoot folder = one history. A folder above or below with its own history is found,
// so new operations can be refused before two histories cover the same files.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put } = require('./helpers');
const { checkNesting } = require('../src/core/session-guard');
const { analyzeSplit, executeSplit } = require('../src/core/split');
const { TRASH_DIR_NAME } = require('../src/core/constants');

function withSession(fn) {
  return async t => {
    const root = makeSession();
    try { await fn(root, t); } finally { removeSession(root); }
  };
}

/** Gives `dir` a real history: a Split of one file. */
async function giveHistory(dir) {
  put(dir, 'x.jpg');
  const plan = await analyzeSplit(dir);
  const res = await executeSplit(dir, plan);
  assert.equal(res.ok, true);
}

test('a shoot folder with no other history around it is fine', withSession(async root => {
  const shoot = path.join(root, 'Shoot');
  put(shoot, 'Day1/a.jpg'); put(shoot, 'Day2/b.jpg');
  assert.deepEqual(await checkNesting(shoot), { ok: true });
  await giveHistory(shoot);
  assert.deepEqual(await checkNesting(shoot), { ok: true }, 'its own history does not count');
}));

test('Kacper\'s test (A19): Day1 inside Shoot, which has a history, is refused and names Shoot', withSession(async root => {
  const shoot = path.join(root, 'Shoot');
  put(shoot, 'Day1/a.jpg');
  await giveHistory(shoot);
  const res = await checkNesting(path.join(shoot, 'Day1'));
  assert.equal(res.ok, false);
  assert.equal(res.code, 'INSIDE_SESSION');
  assert.equal(res.outer, shoot);
  // Deeper folders too.
  put(shoot, 'Day1/Best/b.jpg');
  assert.equal((await checkNesting(path.join(shoot, 'Day1', 'Best'))).outer, shoot);
}));

test('a folder whose subfolders have their own history is refused and lists them', withSession(async root => {
  const shoot = path.join(root, 'Shoot');
  put(shoot, 'Day1/a.jpg'); put(shoot, 'Day2/b.jpg'); put(shoot, 'Day3/c.jpg');
  await giveHistory(path.join(shoot, 'Day1'));
  await giveHistory(path.join(shoot, 'Day2'));
  const res = await checkNesting(shoot);
  assert.equal(res.ok, false);
  assert.equal(res.code, 'CONTAINS_SESSION');
  assert.deepEqual(res.inner, ['Day1', 'Day2']);
  // Each day on its own is fine (they are next to each other, not inside each other).
  assert.deepEqual(await checkNesting(path.join(shoot, 'Day3')), { ok: true });
  assert.deepEqual(await checkNesting(path.join(shoot, 'Day1')), { ok: true });
}));

test('an empty trash folder, or one with foreign files, is not a history', withSession(async root => {
  const shoot = path.join(root, 'Shoot');
  put(shoot, 'Day1/a.jpg');
  fs.mkdirSync(path.join(shoot, TRASH_DIR_NAME));
  put(shoot, `${TRASH_DIR_NAME}/something/notes.txt`);
  assert.deepEqual(await checkNesting(path.join(shoot, 'Day1')), { ok: true });
}));

test('after the user deletes the trash folder (work finished), the folder no longer counts', withSession(async root => {
  const shoot = path.join(root, 'Shoot');
  put(shoot, 'Day1/a.jpg');
  await giveHistory(shoot);
  assert.equal((await checkNesting(path.join(shoot, 'Day1'))).ok, false);
  fs.rmSync(path.join(shoot, TRASH_DIR_NAME), { recursive: true });
  assert.deepEqual(await checkNesting(path.join(shoot, 'Day1')), { ok: true });
}));
