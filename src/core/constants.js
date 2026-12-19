'use strict';

// "Keepers" are the preview files the photographer culls. A RAW is kept as long as a keeper with
// the same name exists. HEIF counts as a keeper because many cameras shoot HEIF instead of JPG.
const JPG_EXTENSIONS = new Set(['.jpg', '.jpeg']);
const HEIF_EXTENSIONS = new Set(['.heic', '.heif', '.hif']);
const KEEPER_EXTENSIONS = new Set([...JPG_EXTENSIONS, ...HEIF_EXTENSIONS]);
const RAW_EXTENSIONS = new Set(['.arw', '.cr2', '.cr3', '.nef', '.raf', '.rw2', '.orf', '.dng']);
const SIDECAR_EXTENSIONS = new Set(['.xmp']);

// Folder names used by the Split step and recognised by Cleanup (compared case-insensitively).
const JPG_DIR = 'JPG';
const HEIF_DIR = 'HEIF';
const RAW_DIR = 'RAW';
const LEGACY_RAW_DIR = 'ARW';
const TYPE_DIR_NAMES = new Set(['jpg', 'heif', 'raw', 'arw']);

// Everything the app moves "away" goes here, inside the working folder. Nothing is ever deleted.
const TRASH_DIR_NAME = '_OrphanRawCleaner_Trash';
// Folders that are never scanned: our trash, the trash of PhotoManager 1.x, Windows system folders.
const SKIPPED_DIR_NAMES = new Set([
  TRASH_DIR_NAME.toLowerCase(),
  'recycle.bin',
  '$recycle.bin',
  'system volume information'
]);

// Each step's record of changes. The JSON file is what Undo reads; the CSV is the same list for
// people (opens in Excel). Kacper 2026-12-19: called "history", not "manifest".
const HISTORY_JSON = 'history.json';
const HISTORY_CSV = 'history.csv';
// Names used by builds before 2026-12-19. Still read, so older trash folders keep working.
const LEGACY_HISTORY_JSON = 'manifest.json';
const LEGACY_HISTORY_CSV = 'manifest.csv';
const TEMP_SUFFIX = '.orc-tmp';

// Two files with different names are treated as one shot only if their EXIF capture times are
// within this many milliseconds AND the match is unique on both sides.
const PAIRING_TOLERANCE_MS = 90;

// Above these limits the user must type the number of files to confirm.
const LARGE_OPERATION_FILES = 1000;
const ORPHAN_RATIO_WARNING = 0.5;

module.exports = {
  JPG_EXTENSIONS,
  HEIF_EXTENSIONS,
  KEEPER_EXTENSIONS,
  RAW_EXTENSIONS,
  SIDECAR_EXTENSIONS,
  JPG_DIR,
  HEIF_DIR,
  RAW_DIR,
  LEGACY_RAW_DIR,
  TYPE_DIR_NAMES,
  TRASH_DIR_NAME,
  SKIPPED_DIR_NAMES,
  HISTORY_JSON,
  HISTORY_CSV,
  LEGACY_HISTORY_JSON,
  LEGACY_HISTORY_CSV,
  TEMP_SUFFIX,
  PAIRING_TOLERANCE_MS,
  LARGE_OPERATION_FILES,
  ORPHAN_RATIO_WARNING
};
