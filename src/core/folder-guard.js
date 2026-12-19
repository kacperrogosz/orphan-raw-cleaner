'use strict';

const fs = require('fs').promises;
const path = require('path');
const { TRASH_DIR_NAME, SKIPPED_DIR_NAMES } = require('./constants');
const { samePath, isInsideOrEqual, normalizeForCompare } = require('./fsutil');

/**
 * Folders the user must never pick as a working folder.
 *  - exact: the folder itself is refused, but a session folder inside it is fine
 *    (e.g. "Pictures" is refused, "Pictures\2026-06-14 Wedding" is allowed).
 *  - trees: the folder AND everything inside it is refused (Windows, Program Files, AppData...).
 * `extra` lets the Electron side add folders it knows (home, desktop, the app's own folder...).
 */
function defaultProtectedFolders(extra = {}) {
  const env = process.env;
  const home = env.USERPROFILE || env.HOME || '';
  const exact = [
    home,
    home && path.join(home, 'Desktop'),
    home && path.join(home, 'Documents'),
    home && path.join(home, 'Pictures'),
    home && path.join(home, 'Downloads'),
    home && path.join(home, 'Videos'),
    home && path.join(home, 'Music'),
    env.OneDrive,
    env.PUBLIC,
    home && path.dirname(home), // C:\Users
    ...(extra.exact || [])
  ];
  const trees = [
    env.SystemRoot || env.windir,
    env.ProgramFiles,
    env['ProgramFiles(x86)'],
    env.ProgramData,
    env.APPDATA,
    env.LOCALAPPDATA,
    // The AppData folder itself (holds Roaming, Local and LocalLow). Kacper's manual test 2026-12-19.
    env.APPDATA && path.dirname(env.APPDATA),
    env.LOCALAPPDATA && path.dirname(env.LOCALAPPDATA),
    home && path.join(home, 'AppData'),
    ...(extra.trees || [])
  ];
  const clean = list => [...new Set(list.filter(Boolean).map(p => path.resolve(p)))];
  return { exact: clean(exact), trees: clean(trees) };
}

function isDriveOrShareRoot(resolved) {
  const parsed = path.parse(resolved);
  if (samePath(parsed.root, resolved)) return true;
  // \\server\share counts as a root too.
  if (/^\\\\[^\\]+\\[^\\]+\\?$/.test(resolved)) return true;
  return false;
}

/**
 * Checks that a folder is a reasonable working folder (one photo session).
 * Returns { ok: true, resolved } or { ok: false, code, resolved }.
 */
async function validateWorkingFolder(input, protectedFolders = defaultProtectedFolders()) {
  if (typeof input !== 'string' || input.trim() === '') return { ok: false, code: 'EMPTY_PATH' };
  const trimmed = input.trim().replace(/^"(.*)"$/, '$1');
  if (!path.isAbsolute(trimmed)) return { ok: false, code: 'NOT_ABSOLUTE' };
  const resolved = path.resolve(trimmed);

  let stat;
  try {
    stat = await fs.stat(resolved);
  } catch (err) {
    return { ok: false, code: 'NOT_FOUND', resolved };
  }
  if (!stat.isDirectory()) return { ok: false, code: 'NOT_DIR', resolved };

  // Use the real path so links/junctions can't sneak around the checks.
  let real = resolved;
  try { real = await fs.realpath(resolved); } catch (err) { /* keep resolved */ }

  for (const candidate of [resolved, real]) {
    if (isDriveOrShareRoot(candidate)) return { ok: false, code: 'DRIVE_ROOT', resolved };
    if (protectedFolders.trees.some(t => isInsideOrEqual(candidate, t))) return { ok: false, code: 'SYSTEM_FOLDER', resolved };
    if (protectedFolders.exact.some(e => samePath(candidate, e))) return { ok: false, code: 'PROFILE_FOLDER', resolved };
    const parts = normalizeForCompare(candidate).split(path.sep);
    if (parts.some(p => SKIPPED_DIR_NAMES.has(p.toLowerCase()) || p.toLowerCase() === TRASH_DIR_NAME.toLowerCase())) {
      return { ok: false, code: 'INSIDE_TRASH', resolved };
    }
  }
  return { ok: true, resolved };
}

module.exports = { validateWorkingFolder, defaultProtectedFolders, isDriveOrShareRoot };
