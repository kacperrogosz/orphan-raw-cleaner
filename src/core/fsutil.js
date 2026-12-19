'use strict';

const fs = require('fs').promises;
const path = require('path');
const { SKIPPED_DIR_NAMES } = require('./constants');

/** An expected, user-explainable refusal. `code` is translated by the UI. */
class SafetyError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.name = 'SafetyError';
    this.code = code;
    this.details = details;
  }
}

/** Windows paths are case-insensitive, so compare them that way. */
function normalizeForCompare(p) {
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * Key for comparing file NAMES (not paths): one Unicode form + ignore case.
 * "Ś" can be stored as one character (Windows) or as "S" + accent (files copied from a Mac);
 * both must count as the same name, or a RAW could lose its JPG pair.
 */
function nameKey(name) {
  return String(name).normalize('NFC').toLowerCase();
}

function samePath(a, b) {
  return normalizeForCompare(a) === normalizeForCompare(b);
}

/** True if `child` is `parent` itself or somewhere inside it. */
function isInsideOrEqual(child, parent) {
  const rel = path.relative(normalizeForCompare(parent), normalizeForCompare(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function isStrictlyInside(child, parent) {
  return isInsideOrEqual(child, parent) && !samePath(child, parent);
}

/** Does anything (file, folder, link) exist at this path? Other errors are re-thrown. */
async function exists(p) {
  try {
    await fs.lstat(p);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return false;
    throw err;
  }
}

async function isDirectory(p) {
  try {
    return (await fs.lstat(p)).isDirectory();
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return false;
    throw err;
  }
}

function isSkippedDirName(name) {
  return name.startsWith('.') || SKIPPED_DIR_NAMES.has(name.toLowerCase());
}

/**
 * Lists regular files below `dir`, recursively.
 * Never follows symbolic links or junctions (so a scan can never leave the folder) and never
 * enters skipped folders (our trash, hidden folders, Windows system folders).
 * `includeHidden: true` also enters dot-named folders (our trash and system folders stay skipped).
 */
async function walkFiles(dir, { recursive = true, includeHidden = false } = {}) {
  const result = [];
  const skip = name => (includeHidden ? SKIPPED_DIR_NAMES.has(name.toLowerCase()) : isSkippedDirName(name));
  async function visit(current) {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (recursive && !skip(entry.name)) await visit(full);
      } else if (entry.isFile()) {
        result.push(full);
      }
    }
  }
  await visit(dir);
  return result;
}

/** Finds a direct sub-folder by name, ignoring case. Returns its real path or null. */
async function findChildDir(parent, name) {
  const entries = await fs.readdir(parent, { withFileTypes: true });
  const match = entries.find(e => e.isDirectory() && !e.isSymbolicLink() && e.name.toLowerCase() === name.toLowerCase());
  return match ? path.join(parent, match.name) : null;
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Moves a file or folder WITHOUT ever overwriting anything.
 * - Refuses if the destination already exists (DEST_EXISTS).
 * - Refuses to move between drives (CROSS_DRIVE), because that would need copy + delete.
 * - Retries briefly when Windows (antivirus, indexer, thumbnail cache) holds a lock.
 */
async function safeMove(src, dest) {
  if (samePath(src, dest)) throw new SafetyError('SAME_PATH', { src, dest });
  if (!(await exists(src))) throw new SafetyError('SOURCE_MISSING', { src });
  if (await exists(dest)) throw new SafetyError('DEST_EXISTS', { dest });
  await fs.mkdir(path.dirname(dest), { recursive: true });

  const attempts = 6;
  for (let i = 0; i < attempts; i++) {
    // Re-check right before the move: fs.rename silently replaces existing files on Windows.
    if (await exists(dest)) throw new SafetyError('DEST_EXISTS', { dest });
    try {
      await fs.rename(src, dest);
      return;
    } catch (err) {
      if (err.code === 'EXDEV') throw new SafetyError('CROSS_DRIVE', { src, dest });
      if ((err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES') && i < attempts - 1) {
        await sleep(150 * (i + 1));
        continue;
      }
      throw err;
    }
  }
}

async function fileFingerprint(p) {
  const st = await fs.stat(p);
  return { size: st.size, mtimeMs: Math.round(st.mtimeMs) };
}

function toPosixRel(rel) {
  return rel.split(path.sep).join('/');
}

function fromPosixRel(root, rel) {
  return path.join(root, ...rel.split('/'));
}

module.exports = {
  SafetyError,
  normalizeForCompare,
  nameKey,
  samePath,
  isInsideOrEqual,
  isStrictlyInside,
  exists,
  isDirectory,
  isSkippedDirName,
  walkFiles,
  findChildDir,
  safeMove,
  fileFingerprint,
  toPosixRel,
  fromPosixRel
};
