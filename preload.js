const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  // Send desktop notification
  sendNotification: (title, body) => {
    return ipcRenderer.invoke('send-notification', { title, body });
  },

  // Update tray tooltip and icon color
  updateTray: (tooltip, isBreak) => {
    ipcRenderer.send('update-tray', { tooltip, isBreak });
  },

  // Flash the taskbar if window is not focused
  flashFrame: () => {
    ipcRenderer.send('flash-frame');
  },

  // Listen for tray menu actions
  onTrayToggle: (callback) => {
    ipcRenderer.on('tray-toggle', () => callback());
  },

  onTrayReset: (callback) => {
    ipcRenderer.on('tray-reset', () => callback());
  },

  // Clean up listeners
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('tray-toggle');
    ipcRenderer.removeAllListeners('tray-reset');
  },
});
