'use strict';

// In-app texts (public/app.js): singular forms (U22) and the "10 of 12" total (U21).
// Reads the TRANSLATIONS table and the t() function straight from app.js, without a window.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Line endings normalised: a Windows checkout (git core.autocrlf) has CRLF.
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8').replace(/\r\n/g, '\n');

function load(lang) {
  const table = src.slice(src.indexOf('const TRANSLATIONS = {'), src.indexOf('\n};\n', src.indexOf('const TRANSLATIONS = {')) + 3);
  const tStart = src.indexOf('function t(key, params = {}) {');
  const tFn = src.slice(tStart, src.indexOf('\n}\n', tStart) + 2);
  const ctx = { getLang: () => lang };
  vm.createContext(ctx);
  vm.runInContext(`${table}\n${tFn}\nthis.TRANSLATIONS = TRANSLATIONS; this.t = t;`, ctx);
  return ctx;
}

const placeholders = s => (s.match(/\{\w+\}/g) || []).filter(p => p !== '{n}' && p !== '{count}').sort();

test('every singular text belongs to a normal text with the same placeholders', () => {
  const { TRANSLATIONS } = load('en');
  for (const lang of ['en', 'pl']) {
    for (const key of Object.keys(TRANSLATIONS[lang]).filter(k => k.endsWith('#one'))) {
      const base = key.slice(0, -4);
      assert.ok(TRANSLATIONS[lang][base], `${lang}: ${key} has no ${base}`);
      assert.deepEqual(placeholders(TRANSLATIONS[lang][key]), placeholders(TRANSLATIONS[lang][base]), key);
    }
  }
});

test('English never says "1 files" (or similar) for the texts seen in the app', () => {
  const { t } = load('en');
  assert.equal(t('confirm-cleanup-ok', { count: 1 }), 'Move 1 file');
  assert.equal(t('confirm-cleanup-ok', { count: 2 }), 'Move 2 files');
  assert.equal(t('notice-RAW_OUTSIDE_RAW_FOLDER', { n: 1, raw: 'RAW' }), 'ℹ️ 1 RAW file outside the "RAW" folder was ignored and will not be touched.');
  assert.equal(t('confirm-left-out-cleanup', { n: 1 }), '1 unticked RAW file stays where it is.');
  assert.equal(t('confirm-left-out-cleanup', { n: 3 }), '3 unticked RAW files stay where they are.');
  for (const key of ['confirm-split-ok', 'confirm-rename-ok', 'log-undo-success', 'status-cleanup-done']) {
    assert.doesNotMatch(t(key, { count: 1, n: 1 }), /\b1 (RAW )?files\b/, key);
  }
});

test('Polish keeps its "Pliki: 1" style and has the "10 z 12" total', () => {
  const { t } = load('pl');
  assert.equal(t('confirm-cleanup-ok', { count: 1 }), 'Przenieś pliki (1)');
  assert.equal(t('stat-of', { n: 10, total: 12 }), '10 z 12');
  assert.equal(load('en').t('stat-of', { n: 10, total: 12 }), '10 of 12');
});

test('every English key also exists in Polish (singular forms excepted)', () => {
  const { TRANSLATIONS } = load('en');
  const missing = Object.keys(TRANSLATIONS.en).filter(k => !k.endsWith('#one') && !(k in TRANSLATIONS.pl));
  assert.deepEqual(missing, []);
});
