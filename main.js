'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme } = require('electron');
const path = require('path');
const crypto = require('crypto');

const { SafetyError } = require('./src/core/fsutil');
const { validateWorkingFolder, defaultProtectedFolders } = require('./src/core/folder-guard');
const history = require('./src/core/history');
const cleanup = require('./src/core/cleanup');
const split = require('./src/core/split');
const rename = require('./src/core/rename');

// Only one copy of the app at a time, so two windows can never work on the same folder at once.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let mainWindow = null;
const INDEX_FILE = path.join(__dirname, 'public', 'index.html');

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
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    event.preventDefault();
    if (url.startsWith('https://')) shell.openExternal(url);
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

async function requireFolder(folderPath) {
  const check = await validateWorkingFolder(folderPath, protectedFolders());
  if (!check.ok) throw new SafetyError('FOLDER_' + check.code);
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

handle('dialog:selectFolder', async () => {
  if (!mainWindow) return { ok: true, cancelled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select the working folder (one photo session)',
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
  const undoable = history.summarize(await history.getUndoable(root));
  const interrupted = history.summarize(await history.getInterrupted(root));
  return { ok: true, resolved: root, undoable, interrupted };
});

handle('folder:openTrash', async folderPath => {
  const root = await requireFolder(folderPath);
  const trash = history.trashRoot(root);
  const error = await shell.openPath(trash);
  return error ? { ok: false, code: 'TRASH_NOT_FOUND' } : { ok: true };
});

// --- Cleanup ---
handle('cleanup:analyze', async folderPath => {
  const root = await requireFolder(folderPath);
  const plan = await cleanup.analyzeCleanup(root);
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
    orphans: (plan.orphans || []).map(o => o.rel),
    sidecarCount: (plan.sidecars || []).length,
    folders: plan.folders,
    requiresTypedConfirmation: !!plan.requiresTypedConfirmation
  };
}, { exclusive: true });

handle('cleanup:execute', async ({ planId, confirmation }) => {
  const stored = plans.cleanup;
  if (!stored || stored.planId !== planId) throw new SafetyError('PLAN_EXPIRED');
  if (!confirmationMatches(stored.plan.requiresTypedConfirmation, stored.plan.orphans.length, confirmation)) {
    throw new SafetyError('CONFIRMATION_MISMATCH');
  }
  const root = await requireFolder(stored.root);
  clearPlans();
  const result = await cleanup.executeCleanup(root, stored.plan, { appVersion: appVersion() });
  return { ...result, ok: true, hadFailures: !result.ok };
}, { exclusive: true });

// --- Split ---
handle('split:analyze', async folderPath => {
  const root = await requireFolder(folderPath);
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
    requiresTypedConfirmation: plan.requiresTypedConfirmation
  };
}, { exclusive: true });

handle('split:execute', async ({ planId, confirmation }) => {
  const stored = plans.split;
  if (!stored || stored.planId !== planId) throw new SafetyError('PLAN_EXPIRED');
  if (!confirmationMatches(stored.plan.requiresTypedConfirmation, stored.plan.moves.length, confirmation)) {
    throw new SafetyError('CONFIRMATION_MISMATCH');
  }
  const root = await requireFolder(stored.root);
  clearPlans();
  const result = await split.executeSplit(root, stored.plan, { appVersion: appVersion() });
  return { ...result, ok: true, hadFailures: !result.ok };
}, { exclusive: true });

// --- Rename ---
handle('rename:analyze', async folderPath => {
  const root = await requireFolder(folderPath);
  const analysis = await rename.analyzeRename(root);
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
    leftoverTemps: analysis.leftoverTemps
  };
}, { exclusive: true });

handle('rename:prepare', async ({ planId, options }) => {
  const stored = plans.rename;
  if (!stored || stored.planId !== planId) throw new SafetyError('PLAN_EXPIRED');
  const opts = {
    prefix: typeof options.prefix === 'string' ? options.prefix.trim() : '',
    startNumber: Number(options.startNumber),
    sortOrder: options.sortOrder === 'name' ? 'name' : 'date',
    merge: options.merge === true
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
    unchanged: prepared.unchanged,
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
  const root = await requireFolder(stored.root);
  clearPlans();
  const result = await rename.executeRename(root, stored.analysis, stored.prepared, { appVersion: appVersion() });
  if (!result.ok) return { ok: false, code: result.code, details: { error: result.error, problems: result.undo && result.undo.problems } };
  return result;
}, { exclusive: true });

// --- Undo ---
handle('history:undo', async ({ folderPath, batch, confirmation }) => {
  const root = await requireFolder(folderPath);
  const undoable = history.summarize(await history.getUndoable(root));
  if (!undoable || undoable.batch !== batch) throw new SafetyError('PLAN_EXPIRED');
  if (confirmation !== true) throw new SafetyError('CONFIRMATION_MISMATCH');
  clearPlans();
  const result = await history.undoLast(root, { appVersion: appVersion() });
  return { ok: true, undoOk: result.ok, operation: result.operation, restored: result.restored, problems: result.problems || [] };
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
