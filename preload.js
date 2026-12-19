'use strict';

// The only bridge between the window and the file system. The window cannot touch files itself.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  appInfo: () => ipcRenderer.invoke('app:info'),
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),
  checkFolder: folderPath => ipcRenderer.invoke('folder:check', folderPath),
  confirmOneShoot: (folderPath, sure) => ipcRenderer.invoke('folder:confirmOneShoot', { folderPath, sure }),
  openTrash: folderPath => ipcRenderer.invoke('folder:openTrash', folderPath),

  analyzeCleanup: (folderPath, folders) => ipcRenderer.invoke('cleanup:analyze', { folderPath, folders }),
  executeCleanup: (planId, confirmation, exclude) => ipcRenderer.invoke('cleanup:execute', { planId, confirmation, exclude }),

  analyzeSplit: folderPath => ipcRenderer.invoke('split:analyze', folderPath),
  executeSplit: (planId, confirmation, exclude) => ipcRenderer.invoke('split:execute', { planId, confirmation, exclude }),

  analyzeRename: folderPath => ipcRenderer.invoke('rename:analyze', folderPath),
  prepareRename: (planId, options) => ipcRenderer.invoke('rename:prepare', { planId, options }),
  executeRename: (prepareId, confirmation) => ipcRenderer.invoke('rename:execute', { prepareId, confirmation }),

  undoLast: (folderPath, batch) => ipcRenderer.invoke('history:undo', { folderPath, batch, confirmation: true })
});
