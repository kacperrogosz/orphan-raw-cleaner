const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');

let mainWindow = null;
process.env.IS_ELECTRON = 'true';

const serverModule = require('./server.js');

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    autoHideMenuBar: true,
    title: 'Orphan Raw Cleaner',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const appUrl = `http://localhost:${port}`;
  mainWindow.loadURL(appUrl);

  // Links (e.g. "Report a bug") open in the default web browser, never inside the app window.
  // Only https links are allowed to leave the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appUrl)) {
      event.preventDefault();
      if (url.startsWith('https://')) shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Native folder picker, always shown on top of the main window
ipcMain.handle('dialog:selectFolder', async () => {
  if (!mainWindow) return { cancelled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select the working folder (one photo session)',
    properties: ['openDirectory', 'dontAddToRecent']
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { cancelled: true };
  }
  return { cancelled: false, folderPath: result.filePaths[0] };
});

app.whenReady().then(() => {
  let port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  serverModule.startServer(port, (activePort) => {
    createWindow(activePort);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(port);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
