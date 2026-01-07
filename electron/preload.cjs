const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Platform and version info
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
  // Get environment variable from main process
  getEnv: (key) => ipcRenderer.invoke('get-env', key),
  // Window control methods
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowRestore: () => ipcRenderer.invoke('window-restore'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  // Tray Navigation Listeners
  onNavigateToFeature: (callback) => {
    const subscription = (event, feature) => callback(feature);
    ipcRenderer.on('navigate-to-feature', subscription);
    return () => ipcRenderer.removeListener('navigate-to-feature', subscription);
  },
  onLogout: (callback) => {
    const subscription = () => callback();
    ipcRenderer.on('logout', subscription);
    return () => ipcRenderer.removeListener('logout', subscription);
  },
  // Cookie Management
  setCookie: (token) => ipcRenderer.invoke('cookie-set', token),
  getCookie: () => ipcRenderer.invoke('cookie-get'),
  removeCookie: () => ipcRenderer.invoke('cookie-remove'),
  
});
