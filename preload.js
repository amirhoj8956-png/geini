const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('memoraAPI', {
  isElectron: true,
  version: '2.0.0',
  platform: process.platform,
  notify: (title, body) => ipcRenderer.invoke('memora:notify', { title, body }),
  setMinimizeToTray: (enabled) => ipcRenderer.invoke('memora:set-minimize-to-tray', Boolean(enabled)),
  getMinimizeToTray: () => ipcRenderer.invoke('memora:get-minimize-to-tray')
});
