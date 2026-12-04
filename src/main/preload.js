const { contextBridge, ipcRenderer } = require('electron');

/**
 * Secure preload bridge exposed as window.glassdesk to both Control Center
 * and desktop widget windows with nodeIntegration disabled.
 */
contextBridge.exposeInMainWorld('glassdesk', {
  // Control Center & State APIs
  getState: () => ipcRenderer.invoke('glassdesk:get-state'),
  addWidget: (type) => ipcRenderer.invoke('glassdesk:add-widget', type),
  removeWidget: (id) => ipcRenderer.invoke('glassdesk:remove-widget', id),
  updateWidget: (id, patch) => ipcRenderer.invoke('glassdesk:update-widget', { id, patch }),
  resetWidgetPosition: (id) => ipcRenderer.invoke('glassdesk:reset-widget-position', id),
  applyThemeToAll: (appearance) => ipcRenderer.invoke('glassdesk:apply-theme-to-all', appearance),
  setAutoStart: (enabled) => ipcRenderer.invoke('glassdesk:set-auto-start', enabled),
  toggleAllWidgets: (visible) => ipcRenderer.invoke('glassdesk:toggle-all-widgets', visible),
  lockAllWidgets: (locked) => ipcRenderer.invoke('glassdesk:lock-all-widgets', locked),
  focusWidget: (id) => ipcRenderer.invoke('glassdesk:focus-widget', id),

  // Widget-specific APIs
  getWidgetConfig: (widgetId) => ipcRenderer.invoke('glassdesk:get-widget-config', widgetId),
  saveWidgetData: (widgetId, data) => ipcRenderer.invoke('glassdesk:save-widget-data', { widgetId, data }),

  // Window / App controls
  minimizeAppWindow: () => ipcRenderer.send('glassdesk:minimize-app'),
  hideAppWindow: () => ipcRenderer.send('glassdesk:hide-app'),
  quitApp: () => ipcRenderer.send('glassdesk:quit-app'),
  openExternal: (url) => ipcRenderer.invoke('glassdesk:open-external', url),

  // Live event listeners
  onWidgetUpdate: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('glassdesk:widget-updated', handler);
    return () => ipcRenderer.removeListener('glassdesk:widget-updated', handler);
  },

  onStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('glassdesk:state-changed', handler);
    return () => ipcRenderer.removeListener('glassdesk:state-changed', handler);
  }
});
