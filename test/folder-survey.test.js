'use strict';

// "Does this folder look like ONE photo shoot?" (SAFETY_CHECKLIST A13)

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { makeSession, removeSession, put } = require('./helpers');
const { surveyFolder } = require('../src/core/folder-survey');

function withSession(fn) {
  return async () => {
    const root = makeSession();
    try { await fn(root); } finally { removeSession(root); }
  };
}

const codes = s => s.reasons.map(r => r.code).sort();
const day = (dd, mm = 6, yyyy = 2026) => new Date(yyyy, mm - 1, dd, 12, 0, 0);

test('a normal shoot (two cards, split folders, a few extras) passes with no warning', withSession(async root => {
  for (let i = 1; i <= 30; i++) {
    const card = i <= 15 ? 'Card A' : 'Card B';
    put(root, `${card}/DSC${i}.JPG`, { date: day(14) }); put(root, `${card}/DSC${i}.ARW`, { date: day(14) });
  }
  put(root, 'JPG/X.jpg', { date: day(15) }); put(root, 'RAW/X.ARW', { date: day(15) }); put(root, 'RAW/X.xmp');
  put(root, 'clip.MP4'); put(root, 'notes.txt'); put(root, 'desktop.ini');
  const s = await surveyFolder(root);
  assert.equal(s.blocked, null);
  assert.deepEqual(codes(s), []);
  assert.equal(s.stats.subfolders, 2, 'JPG/RAW folders are part of the shoot, not separate subfolders');
  assert.equal(s.stats.shots, 31);
}));

test('a code or software project folder is refused outright', withSession(async root => {
  put(root, 'Shoot/a.jpg');
  fs.mkdirSync(path.join(root, 'app', '.git'), { recursive: true });
  const s = await surveyFolder(root);
  assert.equal(s.blocked, 'CODE_FOLDER');
  assert.equal(s.marker, 'app/.git');
}));

test('node_modules or package.json anywhere inside also means a code folder', withSession(async root => {
  put(root, 'Shoot/a.jpg'); put(root, 'tool/src/package.json');
  assert.equal((await surveyFolder(root)).blocked, 'CODE_FOLDER');
  removeSession(root); fs.mkdirSync(root);
  put(root, 'a.jpg'); fs.mkdirSync(path.join(root, 'x', 'node_modules'), { recursive: true });
  assert.equal((await surveyFolder(root)).blocked, 'CODE_FOLDER');
}));

test('a Lightroom catalog or Capture One session is refused outright', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'Catalog/Main.lrcat');
  const s = await surveyFolder(root);
  assert.equal(s.blocked, 'PHOTO_CATALOG');
  assert.equal(s.marker, 'Catalog/Main.lrcat');
  removeSession(root); fs.mkdirSync(root);
  put(root, 'a.jpg'); fs.mkdirSync(path.join(root, 'Main Previews.lrdata'));
  assert.equal((await surveyFolder(root)).blocked, 'PHOTO_CATALOG');
  removeSession(root); fs.mkdirSync(root);
  put(root, 'Capture/a.ARW'); put(root, 'Wedding.cosessiondb');
  assert.equal((await surveyFolder(root)).blocked, 'PHOTO_CATALOG');
}));

test('a "projects" folder (many subfolders, many documents) gets a warning, not a refusal', withSession(async root => {
  for (let p = 1; p <= 12; p++) {
    put(root, `Project ${p}/report.docx`); put(root, `Project ${p}/budget.xlsx`); put(root, `Project ${p}/notes.pdf`);
    put(root, `Project ${p}/photo.jpg`, { date: day(1, p) });
  }
  const s = await surveyFolder(root);
  assert.equal(s.blocked, null);
  assert.deepEqual(codes(s), ['LONG_DATE_RANGE', 'MANY_OTHER_FILES', 'MANY_SUBFOLDERS']);
  const other = s.reasons.find(r => r.code === 'MANY_OTHER_FILES');
  assert.equal(other.n, 36);
  assert.equal(other.percent, 75);
}));

test('a few documents in a shoot are fine (fewer than 20 or under 20%)', withSession(async root => {
  for (let i = 1; i <= 50; i++) put(root, `DSC${i}.JPG`, { date: day(14) });
  for (let i = 1; i <= 15; i++) put(root, `contract-${i}.pdf`);
  assert.deepEqual(codes(await surveyFolder(root)), []);
}));

test('photos spread over more than two weeks get a warning with the date range', withSession(async root => {
  put(root, 'a.jpg', { date: day(1, 6, 2019) }); put(root, 'b.jpg', { date: day(14, 6, 2026) });
  const s = await surveyFolder(root);
  assert.deepEqual(codes(s), ['LONG_DATE_RANGE']);
  const r = s.reasons[0];
  assert.equal(r.from, day(1, 6, 2019).getTime());
  assert.equal(r.to, day(14, 6, 2026).getTime());
}));

test('file dates are not used for the date range (copying changes them)', withSession(async root => {
  put(root, 'a.jpg'); put(root, 'b.jpg');
  const old = new Date(2015, 0, 1);
  fs.utimesSync(path.join(root, 'a.jpg'), old, old);
  assert.deepEqual(codes(await surveyFolder(root)), []);
}));

test('very many shots, or more entries than the survey reads, get a warning', withSession(async root => {
  for (let i = 1; i <= 6; i++) put(root, `DSC${i}.JPG`);
  assert.deepEqual(codes(await surveyFolder(root, { shots: 5 })), ['MANY_SHOTS']);
  assert.deepEqual(codes(await surveyFolder(root, { maxEntries: 3 })), ['TOO_MANY_FILES']);
}));

test('the survey never changes anything', withSession(async root => {
  put(root, 'P1/a.docx'); put(root, 'P2/b.jpg', { date: day(1) });
  const before = JSON.stringify(fs.readdirSync(root, { recursive: true }).sort());
  await surveyFolder(root);
  assert.equal(JSON.stringify(fs.readdirSync(root, { recursive: true }).sort()), before);
}));
