'use strict';

/**
 * Which sub-folders of the session hold the JPG/HEIF files ("keepers") and which one holds the
 * RAWs (U19), and whether the session is already split (U20). Read-only: nothing here moves files.
 *
 *  1. Folders named JPG / HEIF / RAW (or ARW), any letter case, are used first, as before.
 *  2. Otherwise the app looks inside the direct sub-folders: a folder with RAWs and no JPG/HEIF
 *     is a RAW folder, a folder with JPG/HEIF and no RAWs is a JPG folder. They are used only
 *     when there is exactly ONE such RAW folder and at least one such JPG folder.
 *  3. Otherwise the result is "unclear" and the user picks one JPG folder and one RAW folder.
 *
 * Why this is safe: Cleanup only ever moves files out of the one RAW folder, and a JPG/HEIF
 * with the same name anywhere in the session still keeps its RAW (safety net in cleanup.js).
 * Counting more folders as JPG folders can only keep more RAWs, never fewer.
 */

const fs = require('fs').promises;
const path = require('path');
const C = require('./constants');
const { walkFiles, findChildDir, isSkippedDirName, SafetyError } = require('./fsutil');

const ext = f => path.extname(f).toLowerCase();
const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/** Direct sub-folders a user may pick: no hidden, trash or system folders, no links. */
async function listSubfolders(root) {
  const entries = await fs.readdir(root, { withFileTypes: true });
  return entries
    .filter(e => e.isDirectory() && !e.isSymbolicLink() && !isSkippedDirName(e.name))
    .map(e => e.name)
    .sort(byName);
}

/** How many JPG/HEIF and RAW files each sub-folder holds (including its own sub-folders). */
async function describeSubfolders(root) {
  const out = [];
  for (const name of await listSubfolders(root)) {
    let keepers = 0;
    let raws = 0;
    for (const f of await walkFiles(path.join(root, name), { includeHidden: true })) {
      if (C.KEEPER_EXTENSIONS.has(ext(f))) keepers++;
      else if (C.RAW_EXTENSIONS.has(ext(f))) raws++;
    }
    out.push({ name, keepers, raws });
  }
  return out;
}

/** The user's own pick: two different direct sub-folders of the session. */
async function checkChoice(root, choice) {
  const valid = choice && typeof choice === 'object' && typeof choice.jpg === 'string' && typeof choice.raw === 'string';
  if (!valid) throw new SafetyError('FOLDER_CHOICE_INVALID');
  const names = await listSubfolders(root);
  // Exact names from the list only: no "..", no paths, no folders outside the session.
  if (!names.includes(choice.jpg) || !names.includes(choice.raw) || choice.jpg.toLowerCase() === choice.raw.toLowerCase()) {
    throw new SafetyError('FOLDER_CHOICE_INVALID');
  }
  return { status: 'ok', source: 'chosen', keeperDirs: [path.join(root, choice.jpg)], rawDir: path.join(root, choice.raw) };
}

/**
 * Finds the folders to compare.
 * Returns one of:
 *   { status: 'ok', source: 'name' | 'content' | 'chosen', keeperDirs: [full paths], rawDir }
 *   { status: 'missing', blockers: ['NO_KEEPER_FOLDER' and/or 'NO_RAW_FOLDER'] }
 *   { status: 'unclear', choice: { subfolders: [names], suggested: { jpg, raw } } }
 * `choice` ({ jpg, raw }: folder names) is the user's pick; it is checked, never trusted.
 */
async function resolveFolders(root, choice) {
  if (choice) return checkChoice(root, choice);

  const jpg = await findChildDir(root, C.JPG_DIR);
  const heif = await findChildDir(root, C.HEIF_DIR);
  const namedRaw = (await findChildDir(root, C.RAW_DIR)) || (await findChildDir(root, C.LEGACY_RAW_DIR));
  const namedKeepers = [jpg, heif].filter(Boolean);
  if (namedKeepers.length && namedRaw) return { status: 'ok', source: 'name', keeperDirs: namedKeepers, rawDir: namedRaw };

  const subs = await describeSubfolders(root);
  const rawOnly = subs.filter(s => s.raws > 0 && s.keepers === 0);
  const keeperOnly = subs.filter(s => s.keepers > 0 && s.raws === 0);
  const rawDir = namedRaw || (rawOnly.length === 1 ? path.join(root, rawOnly[0].name) : null);
  const keeperDirs = (namedKeepers.length ? namedKeepers : keeperOnly.map(s => path.join(root, s.name)))
    .filter(d => d !== rawDir);
  if (rawDir && keeperDirs.length) return { status: 'ok', source: 'content', keeperDirs, rawDir };

  // Nothing to pick from: say what is missing, as before.
  const blockers = [];
  if (!keeperDirs.length && !subs.some(s => s.keepers > 0)) blockers.push('NO_KEEPER_FOLDER');
  if (!rawDir && !subs.some(s => s.raws > 0)) blockers.push('NO_RAW_FOLDER');
  if (blockers.length) return { status: 'missing', blockers };

  return {
    status: 'unclear',
    choice: {
      subfolders: subs.map(s => s.name),
      suggested: {
        jpg: keeperDirs.length === 1 ? path.basename(keeperDirs[0]) : null,
        raw: rawDir ? path.basename(rawDir) : null
      }
    }
  };
}

/**
 * U20: is the session already split? True when the JPG and RAW folders are found (by name or
 * by content) and no JPG/HEIF/RAW file lies directly in the session folder, so Split has
 * nothing to do.
 */
async function splitLayout(root) {
  const entries = await fs.readdir(root, { withFileTypes: true });
  const loose = entries.some(e => e.isFile() && (C.KEEPER_EXTENSIONS.has(ext(e.name)) || C.RAW_EXTENSIONS.has(ext(e.name))));
  if (loose) return { alreadySplit: false };
  const found = await resolveFolders(root);
  if (found.status !== 'ok') return { alreadySplit: false };
  return { alreadySplit: true, jpg: found.keeperDirs.map(d => path.basename(d)), raw: path.basename(found.rawDir) };
}

module.exports = { resolveFolders, splitLayout, listSubfolders };
