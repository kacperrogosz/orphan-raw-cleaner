'use strict';

// Test helpers: build fake photo sessions in a temporary folder.
// Every fake file gets unique content, so tests can prove no file was lost or mixed up.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { HISTORY_JSON, HISTORY_CSV, LEGACY_HISTORY_JSON, LEGACY_HISTORY_CSV } = require('../src/core/constants');
const RECORD_FILES = new Set([HISTORY_JSON, HISTORY_CSV, LEGACY_HISTORY_JSON, LEGACY_HISTORY_CSV]);

let counter = 0;

function makeSession() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'orc-test-'));
}

function removeSession(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Minimal JPEG/TIFF bytes with EXIF DateTimeOriginal (+ SubSecTimeOriginal). */
function exifBytes(date, subSec = '000') {
  const pad = n => String(n).padStart(2, '0');
  const dt = `${date.getFullYear()}:${pad(date.getMonth() + 1)}:${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}\0`;
  const tiff = Buffer.alloc(80);
  tiff.write('II', 0, 'ascii');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  // IFD0: one entry pointing to the EXIF IFD at 26
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x8769, 10); tiff.writeUInt16LE(4, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt32LE(26, 18);
  tiff.writeUInt32LE(0, 22);
  // EXIF IFD: DateTimeOriginal (offset 56) + SubSecTimeOriginal (inline)
  tiff.writeUInt16LE(2, 26);
  tiff.writeUInt16LE(0x9003, 28); tiff.writeUInt16LE(2, 30); tiff.writeUInt32LE(20, 32); tiff.writeUInt32LE(56, 36);
  tiff.writeUInt16LE(0x9291, 40); tiff.writeUInt16LE(2, 42); tiff.writeUInt32LE(4, 44);
  tiff.write((subSec + '\0').slice(0, 4), 48, 'ascii');
  tiff.writeUInt32LE(0, 52);
  tiff.write(dt, 56, 'ascii');
  return Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE1, 0x00, 0x58]), Buffer.from('Exif\0\0', 'ascii'), tiff]);
}

/** Creates a file (and its folders). `opts.date` adds EXIF capture time. */
function put(root, rel, opts = {}) {
  const full = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const unique = Buffer.from(`\n#unique ${rel} ${++counter} ${crypto.randomUUID()}\n`);
  const content = opts.date ? Buffer.concat([exifBytes(opts.date, opts.subSec), unique]) : unique;
  fs.writeFileSync(full, content);
  return full;
}

function has(root, rel) {
  return fs.existsSync(path.join(root, ...rel.split('/')));
}

/** All files under root (including the trash), relative, with a content hash. History records excluded. */
function snapshot(root) {
  const out = new Map();
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (!RECORD_FILES.has(e.name)) {
        const rel = path.relative(root, full).split(path.sep).join('/');
        out.set(rel, crypto.createHash('sha1').update(fs.readFileSync(full)).digest('hex'));
      }
    }
  })(root);
  return out;
}

/** Same set of file contents (ignoring where they are)? Proves nothing was lost or duplicated. */
function sameContents(a, b) {
  const sa = [...a.values()].sort();
  const sb = [...b.values()].sort();
  return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
}

/** Exactly the same files at exactly the same places? */
function sameTree(a, b) {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v) return false;
  return true;
}

module.exports = { makeSession, removeSession, put, has, snapshot, sameContents, sameTree, exifBytes };
