'use strict';

// The only bridge between the window and the file system. The window cannot touch files itself.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  appInfo: () => ipcRenderer.invoke('app:info'),
  copyText: text => ipcRenderer.invoke('app:copyText', text),
  selectFolder: lastFolder => ipcRenderer.invoke('dialog:selectFolder', typeof lastFolder === 'string' ? lastFolder : null),
  checkFolder: folderPath => ipcRenderer.invoke('folder:check', folderPath),
  confirmOneShoot: (folderPath, sure) => ipcRenderer.invoke('folder:confirmOneShoot', { folderPath, sure }),
  openTrash: folderPath => ipcRenderer.invoke('folder:openTrash', folderPath),

  analyzeCleanup: (folderPath, folders) => ipcRenderer.invoke('cleanup:analyze', { folderPath, folders }),
  executeCleanup: (planId, confirmation, exclude) => ipcRenderer.invoke('cleanup:execute', { planId, confirmation, exclude }),

  analyzeSplit: folderPath => ipcRenderer.invoke('split:analyze', folderPath),
  executeSplit: (planId, confirmation, exclude) => ipcRenderer.invoke('split:execute', { planId, confirmation, exclude }),

  // merge: "Gather photos from subfolders". It is part of the analysis (A19).
  analyzeRename: (folderPath, merge) => ipcRenderer.invoke('rename:analyze', { folderPath, merge: merge === true }),
  prepareRename: (planId, options) => ipcRenderer.invoke('rename:prepare', { planId, options }),
  executeRename: (prepareId, confirmation) => ipcRenderer.invoke('rename:execute', { prepareId, confirmation }),

  listHistory: folderPath => ipcRenderer.invoke('history:list', folderPath),
  historyDetails: (folderPath, batch) => ipcRenderer.invoke('history:details', { folderPath, batch }),
  openHistoryList: (folderPath, batch) => ipcRenderer.invoke('history:openList', { folderPath, batch }),
  undoLast: (folderPath, batch) => ipcRenderer.invoke('history:undo', { folderPath, batch, confirmation: true })
});
