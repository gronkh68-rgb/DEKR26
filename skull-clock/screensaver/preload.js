const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('saver', { quit: () => ipcRenderer.send('saver-quit') });
