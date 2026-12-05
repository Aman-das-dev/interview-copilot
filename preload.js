const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getDesktopSources: (types) => ipcRenderer.invoke('GET_SOURCES', types),
});
