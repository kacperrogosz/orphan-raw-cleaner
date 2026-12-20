'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, clipboard } = require('electron');
const path = require('path');
const crypto = require('crypto');

const { SafetyError, samePath, isDirectory } = require('./src/core/fsutil');
const { validateWorkingFolder, defaultProtectedFolders } = require('./src/core/folder-guard');
const { surveyFolder } = require('./src/core/folder-survey');
const history = require('./src/core/history');
const cleanup = require('./src/core/cleanup');
const split = require('./src/core/split');
const { splitLayout } = require('./src/core/folders');
const rename = require('./src/core/rename');
const { excludedSet } = require('./src/core/selection');
const { checkNesting } = require('./src/core/session-guard');

// Only one copy of the app at a time, so two windows can never work on the same folder at once.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let mainWindow = null;
const INDEX_FILE = path.join(__dirname, 'public', 'index.html');
// The only non-https link the window may open (About: contact for people without GitHub). Same address as CONTACT_EMAIL in app.js.
const CONTACT_MAILTO = 'mailto:hello.krogosz@gmail.com';

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    autoHideMenuBar: true,
    title: 'Orphan Raw Cleaner',
    icon: path.join(__dirname, 'public', 'icon.ico'),
    // Same colour as the page, so there is no flash while it loads (it follows the Windows light/dark setting).
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#13161b' : '#f5f6f8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(INDEX_FILE);

  // Links (e.g. "Report a bug") open in the default web browser, never inside the app window.
  // Allowed: https:// pages, and exactly one mailto link (the project's contact address in About).
  const openLink = url => {
    if (url.startsWith('https://') || url === CONTACT_MAILTO) shell.openExternal(url);
  };
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openLink(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    event.preventDefault();
    openLink(url);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// ---------------------------------------------------------------------------
// Safety state
// ---------------------------------------------------------------------------

function protectedFolders() {
  const p = name => { try { return app.getPath(name); } catch (e) { return null; } };
  return defaultProtectedFolders({
    exact: [p('home'), p('desktop'), p('documents'), p('pictures'), p('downloads'), p('videos'), p('music')],
    trees: [path.dirname(app.getPath('exe')), p('userData'), app.getAppPath()]
  });
}

// One operation at a time.
let busy = false;
// Plans shown to the user. "Execute" may only run a plan the user has seen, and only once.
let plans = {};

function newId() {
  return crypto.randomUUID();
}

function clearPlans() {
  plans = {};
}

// "Does this folder look like one photo shoot?" for the current folder (SAFETY_CHECKLIST A13).
// sure: the user ticked "I'm sure this is one shoot" for this folder.
let folderSurvey = null; // { root, survey, sure }

async function surveyFor(root, { fresh = false } = {}) {
  const same = folderSurvey && samePath(folderSurvey.root, root);
  if (same && !fresh) return folderSurvey;
  folderSurvey = { root, survey: await surveyFolder(root), sure: same ? folderSurvey.sure : false };
  return folderSurvey;
}

/**
 * Validates the folder. With `survey`, it must also not be a code folder or a photo catalog,
 * and if it does not look like one shoot, the user must have confirmed it, and no other history may
 * overlap it (A19). Undo and "open trash" skip these checks, so files can always be put back.
 */
async function requireFolder(folderPath, { survey = false } = {}) {
  const check = await validateWorkingFolder(folderPath, protectedFolders());
  if (!check.ok) throw new SafetyError('FOLDER_' + check.code);
  if (survey) {
    const s = await surveyFor(check.resolved);
    if (s.survey.blocked) throw new SafetyError('FOLDER_' + s.survey.blocked, { marker: s.survey.marker });
    if (s.survey.reasons.length && !s.sure) throw new SafetyError('FOLDER_NOT_CONFIRMED');
    // A19: one shoot folder = one history. No new operation where another history overlaps.
    const nesting = await checkNesting(check.resolved);
    if (!nesting.ok) throw new SafetyError('FOLDER_' + nesting.code, { outer: nesting.outer, inner: nesting.inner });
  }
  return check.resolved;
}

function confirmationMatches(requiresTyped, expectedCount, confirmation) {
  if (requiresTyped) return String(confirmation).trim() === String(expectedCount);
  return confirmation === true;
}

/** Wraps every IPC handler: one at a time, and errors become { ok:false, code }. */
function handle(channel, fn, { exclusive = false } = {}) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (event.senderFrame && !event.senderFrame.url.startsWith('file://')) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    if (exclusive && busy) return { ok: false, code: 'BUSY' };
    if (exclusive) busy = true;
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof SafetyError) return { ok: false, code: err.code, details: err.details };
      console.error(err);
      return { ok: false, code: 'UNEXPECTED', message: err.message };
    } finally {
      if (exclusive) busy = false;
    }
  });
}

const appVersion = () => app.getVersion();

// ---------------------------------------------------------------------------
// IPC API (see preload.js)
// ---------------------------------------------------------------------------

handle('app:info', async () => ({ ok: true, version: appVersion() }));

// Report a bug: copies the contact address or the app version (short plain text only).
handle('app:copyText', async text => {
  if (typeof text !== 'string' || text.length === 0 || text.length > 200) return { ok: false, code: 'BAD_REQUEST' };
  clipboard.writeText(text);
  return { ok: true };
});

// lastFolder: the folder the user worked in last (kept by the window). The picker then opens in the
// folder that contains it, so the next shoot next to it is one click away. It only sets where the
// Windows picker starts; anything odd is ignored and the picker opens in its usual place.
handle('dialog:selectFolder', async lastFolder => {
  if (!mainWindow) return { ok: true, cancelled: true };
  let defaultPath;
  if (typeof lastFolder === 'string' && lastFolder.length < 1000 && path.isAbsolute(lastFolder)) {
    const parent = path.dirname(path.resolve(lastFolder));
    if (await isDirectory(parent)) defaultPath = parent;
  }
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select the working folder (one photo session)',
    ...(defaultPath ? { defaultPath } : {}),
    properties: ['openDirectory', 'dontAddToRecent']
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) return { ok: true, cancelled: true };
  return { ok: true, cancelled: false, folderPath: result.filePaths[0] };
});

handle('folder:check', async folderPath => {
  clearPlans();
  const check = await validateWorkingFolder(folderPath, protectedFolders());
  if (!check.ok) return { ok: false, code: 'FOLDER_' + check.code, resolved: check.resolved };
  const root = check.resolved;
  const s = await surveyFor(root, { fresh: true });
  if (s.survey.blocked) {
    return { ok: false, code: 'FOLDER_' + s.survey.blocked, details: { marker: s.survey.marker }, resolved: root };
  }
  const undoable = history.summarize(await history.getUndoable(root));
  const interrupted = history.summarize(await history.getInterrupted(root));
  // U20: read-only, so step 2 can say "Already split" without an analysis.
  const layout = await splitLayout(root);
  // A19: another history above or below this folder locks the steps (Undo stays available).
  const nesting = await checkNesting(root);
  // L24: steps whose history file is gone (Undo can't reverse them; the window says so).
  const lostRecords = await history.findLostRecords(root);
  return { ok: true, resolved: root, undoable, interrupted, layout, survey: { reasons: s.survey.reasons, stats: s.survey.stats }, sure: s.sure, nesting: nesting.ok ? null : nesting, lostRecords };
});

handle('folder:confirmOneShoot', async ({ folderPath, sure }) => {
  const check = await validateWorkingFolder(folderPath, protectedFolders());
  if (!check.ok) return { ok: false, code: 'FOLDER_' + check.code };
  const s = await surveyFor(check.resolved);
  if (s.survey.blocked) return { ok: false, code: 'FOLDER_' + s.survey.blocked, details: { marker: s.survey.marker } };
  clearPlans();
  s.sure = sure === true;
  return { ok: true };
});

handle('folder:openTrash', async folderPath => {
  const root = await requireFolder(folderPath);
  const trash = history.trashRoot(root);
  const error = await shell.openPath(trash);
  return error ? { ok: false, code: 'TRASH_NOT_FOUND' } : { ok: true };
});

// --- Cleanup ---
// `folders` ({ jpg, raw }: folder names) only when the user picked the folders (U19);
// cleanup.js checks that both are real, different sub-folders of this session.
handle('cleanup:analyze', async ({ folderPath, folders } = {}) => {
  const root = await requireFolder(folderPath, { survey: true });
  const plan = await cleanup.analyzeCleanup(root, { folders: folders || undefined });
  const planId = newId();
  plans.cleanup = { planId, root, plan };
  return {
    ok: true,
    planId,
    canExecute: plan.ok && plan.orphans.length > 0,
    blockers: plan.blockers,
    warnings: plan.warnings || [],
    keeperCount: plan.keeperCount || 0,
    rawCount: plan.rawCount || 0,
    rawElsewhere: plan.rawElsewhere || 0,
    rescuedByTime: plan.rescuedByTime || 0,
    keptByKeeperElsewhere: (plan.keptByKeeperElsewhere || []).slice(0, 200),
    orphans: (plan.orphans || []).map(o => o.rel),
    // For the review list: the orphaned RAW(s) each .xmp file belongs to.
    sidecarOwners: (plan.sidecars || []).map(s => s.owners),
    sidecarCount: (plan.sidecars || []).length,
    folders: plan.folders,
    pickFolders: plan.pickFolders || null,
    requiresTypedConfirmation: !!plan.requiresTypedConfirmation
  };
}, { exclusive: true });

// `exclude`: orphans the user unticked in the review list. They stay where they are.
handle('cleanup:execute', async ({ planId, confirmation, exclude }) => {
  const stored = plans.cleanup;
  if (!stored || stored.planId !== planId) throw new SafetyError('PLAN_EXPIRED');
  const chosen = cleanup.selectCleanup(stored.plan, exclude);
  if (!confirmationMatches(stored.plan.requiresTypedConfirmation, chosen.orphans.length, confirmation)) {
    throw new SafetyError('CONFIRMATION_MISMATCH');
  }
  const root = await requireFolder(stored.root, { survey: true });
  clearPlans();
  const result = await cleanup.executeCleanup(root, stored.plan, { appVersion: appVersion(), exclude });
  return { ...result, ok: true, hadFailures: !result.ok };
}, { exclusive: true });

// --- Split ---
handle('split:analyze', async folderPath => {
  const root = await requireFolder(folderPath, { survey: true });
  const plan = await split.analyzeSplit(root);
  const planId = newId();
  plans.split = { planId, root, plan };
  return {
    ok: true,
    planId,
    canExecute: plan.ok && plan.moves.length > 0,
    blockers: plan.blockers,
    conflicts: plan.conflicts,
    jpgCount: plan.jpgCount,
    heifCount: plan.heifCount,
    rawCount: plan.rawCount,
    sidecarCount: plan.sidecarCount,
    total: plan.moves.length,
    shots: split.splitShots(plan),
    requiresTypedConfirmation: plan.requiresTypedConfirmation
  };
}, { exclusive: true });

// `exclude`: shots the user unticked in the review list. Their files stay where they are.
handle('split:execute', async ({ planId, confirmation, exclude }) => {
  const stored = plans.split;
  if (!stored || stored.planId !== planId) throw new SafetyError('PLAN_EXPIRED');
  const skip = excludedSet(stored.plan.moves.map(m => m.shot), exclude);
  const fileCount = stored.plan.moves.filter(m => !skip.has(m.shot)).length;
  if (!confirmationMatches(stored.plan.requiresTypedConfirmation, fileCount, confirmation)) {
    throw new SafetyError('CONFIRMATION_MISMATCH');
  }
  const root = await requireFolder(stored.root, { survey: true });
  clearPlans();
  const result = await split.executeSplit(root, stored.plan, { appVersion: appVersion(), exclude });
  return { ...result, ok: true, hadFailures: !result.ok };
}, { exclusive: true });

// --- Rename ---
// merge ("Gather"): without it, only photos directly in this folder (and its own JPG/HEIF/RAW
// folders) are renamed; other subfolders are never touched (A19).
handle('rename:analyze', async ({ folderPath, merge } = {}) => {
  const root = await requireFolder(folderPath, { survey: true });
  const analysis = await rename.analyzeRename(root, { merge: merge === true });
  const planId = newId();
  plans.rename = { planId, root, analysis };
  return {
    ok: true,
    planId,
    canExecute: analysis.ok && analysis.totalGroups > 0,
    blockers: analysis.blockers,
    totalGroups: analysis.totalGroups,
    totalFiles: analysis.totalFiles,
    sidecarCount: analysis.sidecarCount,
    pairs: analysis.pairs,
    keeperOnly: analysis.keeperOnly,
    rawOnly: analysis.rawOnly,
    pairedByTime: analysis.pairedByTime,
    leftoverTemps: analysis.leftoverTemps,
    merge: analysis.merge,
    outside: analysis.outside,
    shots: rename.renameShots(root, analysis)
  };
}, { exclusive: true });

handle('rename:prepare', async ({ planId, options }) => {
  const stored = plans.rename;
  if (!stored || stored.planId !== planId) throw new SafetyError('PLAN_EXPIRED');
  const opts = {
    prefix: typeof options.prefix === 'string' ? options.prefix.trim() : '',
    startNumber: Number(options.startNumber),
    sortOrder: options.sortOrder === 'name' ? 'name' : 'date',
    merge: options.merge === true,
    // Shots the user unticked in the review list: they keep their names.
    exclude: options.exclude
  };
  const prepared = await rename.prepareRename(stored.root, stored.analysis, opts);
  const prepareId = newId();
  stored.prepared = prepared;
  stored.prepareId = prepareId;
  return {
    ok: true,
    prepareId,
    canExecute: prepared.ok && prepared.entries.length > 0,
    conflicts: prepared.conflicts,
    conflictCount: prepared.conflictCount,
    total: prepared.entries.length,
    skipped: prepared.skipped,
    unchanged: prepared.unchanged,
    fromFolders: prepared.fromFolders,
    preview: prepared.preview,
    requiresTypedConfirmation: prepared.requiresTypedConfirmation
  };
}, { exclusive: true });

handle('rename:execute', async ({ prepareId, confirmation }) => {
  const stored = plans.rename;
  if (!stored || !stored.prepared || stored.prepareId !== prepareId) throw new SafetyError('PLAN_EXPIRED');
  if (!confirmationMatches(stored.prepared.requiresTypedConfirmation, stored.prepared.entries.length, confirmation)) {
    throw new SafetyError('CONFIRMATION_MISMATCH');
  }
  const root = await requireFolder(stored.root, { survey: true });
  clearPlans();
  const result = await rename.executeRename(root, stored.analysis, stored.prepared, { appVersion: appVersion() });
  if (!result.ok) return { ok: false, code: result.code, details: { error: result.error, problems: result.undo && result.undo.problems } };
  return result;
}, { exclusive: true });

// --- History (read-only, from the manifests in this folder's trash folder) ---
const HISTORY_DETAIL_LIMIT = 200;
const PROBLEM_STATES = new Set(['missing', 'moved-elsewhere', 'undo-failed', 'undo-skipped', 'failed']);

// Why a file was not moved or not put back, as a short code the window translates
// (only these three values; never raw error text from the record).
function problemReason(e) {
  if (!['undo-failed', 'undo-skipped', 'failed'].includes(e.state) || !e.error) return null;
  if (e.error === 'DEST_EXISTS') return 'OCCUPIED';
  if (['EBUSY', 'EPERM', 'EACCES'].includes(e.error)) return 'LOCKED';
  return 'OTHER';
}

/** One operation of this folder, by its batch name. The window never sends a path. */
async function historyItem(root, batch) {
  const item = (await history.listHistory(root)).find(h => h.manifest.batch === batch);
  if (!item) throw new SafetyError('HISTORY_NOT_FOUND');
  return item;
}

handle('history:list', async folderPath => {
  const root = await requireFolder(folderPath);
  const items = (await history.listHistory(root)).map(h => {
    const { batchDir, ...summary } = history.summarize(h);
    const files = h.manifest.entries.filter(e => e.type === 'file');
    return { ...summary, undoneAt: h.manifest.undoneAt || null, problemCount: files.filter(e => PROBLEM_STATES.has(e.state)).length };
  });
  return { ok: true, items };
});

handle('history:details', async ({ folderPath, batch }) => {
  const root = await requireFolder(folderPath);
  const { manifest } = await historyItem(root, batch);
  const files = manifest.entries.filter(e => e.type === 'file');
  return {
    ok: true,
    total: files.length,
    entries: files.slice(0, HISTORY_DETAIL_LIMIT).map(e => ({ from: e.from, to: e.to, state: e.state, foundAt: e.state === 'moved-elsewhere' ? e.foundAt || null : null, reason: problemReason(e) }))
  };
});

// Opens the operation's history.csv (every file, old and new place) in the user's spreadsheet app.
handle('history:openList', async ({ folderPath, batch }) => {
  const root = await requireFolder(folderPath);
  const { batchDir } = await historyItem(root, batch);
  const error = await shell.openPath(await history.historyCsvPath(batchDir));
  return error ? { ok: false, code: 'LIST_NOT_OPENED' } : { ok: true };
});

// --- Undo ---
handle('history:undo', async ({ folderPath, batch, confirmation }) => {
  const root = await requireFolder(folderPath);
  const undoable = history.summarize(await history.getUndoable(root));
  if (!undoable || undoable.batch !== batch) {
    // L24: say what happened instead of "out of date". Nothing is moved: the window reloads the
    // history and shows which step Undo would reverse now.
    const stillListed = (await history.listHistory(root)).some(h => h.manifest.batch === batch);
    throw new SafetyError(stillListed ? 'HISTORY_CHANGED' : 'HISTORY_GONE');
  }
  if (confirmation !== true) throw new SafetyError('CONFIRMATION_MISMATCH');
  clearPlans();
  const result = await history.undoLast(root, { appVersion: appVersion(), finishWhenOnlyMissing: true });
  return { ok: true, undoOk: result.ok, finished: !!result.finished, operation: result.operation, restored: result.restored, alreadyHome: result.alreadyHome || 0, problems: result.problems || [] };
}, { exclusive: true });

// ---------------------------------------------------------------------------

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
