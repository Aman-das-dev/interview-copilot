const { contextBridge, ipcRenderer } = require('electron');

/**
 * Expose safe IPC helpers to the renderer process under `window.electronAPI`.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  /**
   * Fetch available desktop capture sources matching the requested types.
   * @param {string[]} types - Capture source types (e.g., ['window', 'screen']).
   * @returns {Promise<Array<{id: string, name: string, thumbnail: string}>>}
   */
  getDesktopSources: (types) => ipcRenderer.invoke('GET_SOURCES', types),
});
