'use strict';

/**
 * A19 (decided 2026-12-19): one shoot folder = one history. Read-only: nothing here moves files.
 *
 * A folder has a history when its _OrphanRawCleaner_Trash holds at least one of our manifests.
 * Two histories must never cover the same files, because each Undo only knows its own record:
 *  - "outer": a folder ABOVE the chosen one has a history (e.g. Shoot, when Day1 is chosen);
 *  - "inner": a folder BELOW the chosen one has a history (e.g. Day1, when Shoot is chosen).
 * In both cases new operations are refused (main.js). Undo and "open trash" stay allowed, so
 * files can always be put back.
 * Once the user deletes a trash folder (work finished, nothing left to undo), that folder no
 * longer counts.
 */

const fs = require('fs').promises;
const path = require('path');
const C = require('./constants');
const history = require('./history');

const MAX_INNER = 10;

async function hasHistory(dir) {
  try {
    return (await history.listHistory(dir)).length > 0;
  } catch (err) {
    return false; // unreadable: treated as no history
  }
}

/** The nearest folder above `root` that has a history, or null. */
async function findOuterSession(root) {
  let dir = path.dirname(root);
  while (dir && dir !== path.dirname(dir)) {
    if (await hasHistory(dir)) return dir;
    dir = path.dirname(dir);
  }
  if (dir && dir !== root && await hasHistory(dir)) return dir; // drive root
  return null;
}

/** Folders below `root` that have their own history (relative paths, at most MAX_INNER). */
async function findInnerSessions(root) {
  const found = [];
  async function visit(dir) {
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch (err) { return; }
    for (const e of entries) {
      if (found.length >= MAX_INNER) return;
      if (!e.isDirectory() || e.isSymbolicLink()) continue;
      if (C.SKIPPED_DIR_NAMES.has(e.name.toLowerCase())) continue; // our trash, system folders
      const full = path.join(dir, e.name);
      if (await hasHistory(full)) found.push(path.relative(root, full).split(path.sep).join('/'));
      await visit(full);
    }
  }
  await visit(root);
  return found.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/**
 * { ok: true } when no other history overlaps this folder, else
 * { ok: false, code: 'INSIDE_SESSION', outer: <full path> } or
 * { ok: false, code: 'CONTAINS_SESSION', inner: [relative paths] }.
 */
async function checkNesting(root) {
  const outer = await findOuterSession(root);
  if (outer) return { ok: false, code: 'INSIDE_SESSION', outer };
  const inner = await findInnerSessions(root);
  if (inner.length) return { ok: false, code: 'CONTAINS_SESSION', inner };
  return { ok: true };
}

module.exports = { checkNesting, findOuterSession, findInnerSessions };
