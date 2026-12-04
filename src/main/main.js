const { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, nativeImage } = require('electron');
const path = require('path');
const { ConfigStore } = require('./store');
const { getWidgetDefinition, listWidgetDefinitions } = require('../widgets/registry');

const APP_ROOT = path.resolve(__dirname, '..', '..');
const ICON_PNG = path.join(APP_ROOT, 'assets', 'icon.png');
const ICON_ICO = path.join(APP_ROOT, 'assets', 'icon.ico');

let store = null;
let appWindow = null;
let tray = null;
let isQuitting = false;
const widgetWindows = new Map(); // widgetId -> BrowserWindow
const boundsTimers = new Map(); // widgetId -> timeout

// Ensure single instance
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    openControlCenter();
  });
}

function getPrimaryWorkArea() {
  try {
    return screen.getPrimaryDisplay().workArea;
  } catch {
    return { x: 0, y: 0, width: 1440, height: 900 };
  }
}

function clampBoundsToDisplays(bounds, minW = 220, minH = 150) {
  const width = Math.max(minW, Math.round(bounds.width || 320));
  const height = Math.max(minH, Math.round(bounds.height || 320));
  let x = Math.round(bounds.x ?? 100);
  let y = Math.round(bounds.y ?? 100);

  try {
    const displays = screen.getAllDisplays();
    const visible = displays.some((d) => {
      const wa = d.workArea;
      const overlapX = Math.max(0, Math.min(x + width, wa.x + wa.width) - Math.max(x, wa.x));
      const overlapY = Math.max(0, Math.min(y + height, wa.y + wa.height) - Math.max(y, wa.y));
      return overlapX >= 40 && overlapY >= 40;
    });

    if (!visible) {
      const wa = getPrimaryWorkArea();
      x = Math.max(wa.x + 24, Math.min(x, wa.x + wa.width - width - 24));
      y = Math.max(wa.y + 24, Math.min(y, wa.y + wa.height - height - 24));
    }
  } catch {
    // Fallback to provided coordinates
  }

  return { x, y, width, height };
}

function broadcastStateToControlCenter() {
  if (appWindow && !appWindow.isDestroyed()) {
    appWindow.webContents.send('glassdesk:state-changed', getPublicState());
  }
  refreshTrayMenu();
}

function getPublicState() {
  const state = store.getState();
  return {
    ...state,
    registry: listWidgetDefinitions(),
    platform: process.platform
  };
}

function sendWidgetUpdate(widget) {
  const win = widgetWindows.get(widget.id);
  if (win && !win.isDestroyed()) {
    win.webContents.send('glassdesk:widget-updated', widget);
  }
}

function applyWindowBehavior(win, widget) {
  if (!win || win.isDestroyed()) return;
  const locked = Boolean(widget.locked);
  const onTop = Boolean(widget.alwaysOnTop);

  try {
    win.setMovable(!locked);
    win.setResizable(!locked);
    if (onTop) {
      win.setAlwaysOnTop(true, 'floating');
    } else {
      win.setAlwaysOnTop(false);
    }
  } catch (err) {
    console.warn('[Main] Could not apply window behavior:', err.message);
  }
}

function createWidgetWindow(widget) {
  const def = getWidgetDefinition(widget.type);
  if (!def) return null;

  const existing = widgetWindows.get(widget.id);
  if (existing && !existing.isDestroyed()) {
    existing.show();
    applyWindowBehavior(existing, widget);
    sendWidgetUpdate(widget);
    return existing;
  }

  const safeBounds = clampBoundsToDisplays(widget.bounds, def.minWidth, def.minHeight);

  const win = new BrowserWindow({
    x: safeBounds.x,
    y: safeBounds.y,
    width: safeBounds.width,
    height: safeBounds.height,
    minWidth: def.minWidth,
    minHeight: def.minHeight,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    skipTaskbar: true,
    resizable: !widget.locked,
    movable: !widget.locked,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: Boolean(widget.alwaysOnTop),
    show: false,
    icon: process.platform === 'win32' ? ICON_ICO : ICON_PNG,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (widget.alwaysOnTop) {
    win.setAlwaysOnTop(true, 'floating');
  }

  const entryPath = path.join(APP_ROOT, def.entry);
  win.loadFile(entryPath, { query: { widgetId: widget.id } });

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.showInactive();
    }
  });

  const scheduleBoundsSave = () => {
    const current = store.getWidget(widget.id);
    if (!current || current.locked || win.isDestroyed()) return;

    if (boundsTimers.has(widget.id)) {
      clearTimeout(boundsTimers.get(widget.id));
    }

    const timer = setTimeout(() => {
      boundsTimers.delete(widget.id);
      if (win.isDestroyed()) return;
      const latest = store.getWidget(widget.id);
      if (!latest || latest.locked) return;
      const b = win.getBounds();
      store.updateWidget(widget.id, { bounds: b });
      broadcastStateToControlCenter();
    }, 250);

    boundsTimers.set(widget.id, timer);
  };

  win.on('moved', scheduleBoundsSave);
  win.on('resized', scheduleBoundsSave);

  win.on('closed', () => {
    if (boundsTimers.has(widget.id)) {
      clearTimeout(boundsTimers.get(widget.id));
      boundsTimers.delete(widget.id);
    }
    widgetWindows.delete(widget.id);
  });

  widgetWindows.set(widget.id, win);
  return win;
}

function closeWidgetWindow(widgetId) {
  const win = widgetWindows.get(widgetId);
  if (win && !win.isDestroyed()) {
    win.destroy();
  }
  widgetWindows.delete(widgetId);
}

function syncAllWidgets() {
  const state = store.getState();
  const activeIds = new Set();

  for (const widget of state.widgets) {
    if (widget.enabled) {
      activeIds.add(widget.id);
      createWidgetWindow(widget);
    } else {
      closeWidgetWindow(widget.id);
    }
  }

  for (const existingId of Array.from(widgetWindows.keys())) {
    if (!activeIds.has(existingId)) {
      closeWidgetWindow(existingId);
    }
  }
}

function openControlCenter() {
  if (appWindow && !appWindow.isDestroyed()) {
    if (appWindow.isMinimized()) appWindow.restore();
    appWindow.show();
    appWindow.focus();
    return appWindow;
  }

  appWindow = new BrowserWindow({
    width: 980,
    height: 700,
    minWidth: 820,
    minHeight: 580,
    frame: false,
    backgroundColor: '#0b101b',
    icon: process.platform === 'win32' ? ICON_ICO : ICON_PNG,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  appWindow.loadFile(path.join(APP_ROOT, 'src', 'app', 'index.html'));

  appWindow.once('ready-to-show', () => {
    if (appWindow && !appWindow.isDestroyed()) {
      appWindow.show();
    }
  });

  appWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      appWindow.hide();
    }
  });

  appWindow.on('closed', () => {
    appWindow = null;
  });

  return appWindow;
}

function applyAutoStartSetting(enabled) {
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        path: process.execPath,
        args: app.isPackaged ? ['--hidden'] : [APP_ROOT, '--hidden']
      });
    }
  } catch (err) {
    console.warn('[Main] Failed to update login item settings:', err.message);
  }
}

function refreshTrayMenu() {
  if (!tray) return;
  const state = store.getState();
  const anyVisible = state.widgets.some((w) => w.enabled);
  const allLocked = state.widgets.length > 0 && state.widgets.every((w) => w.locked);

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open GlassDesk Control Center',
      click: () => openControlCenter()
    },
    { type: 'separator' },
    {
      label: anyVisible ? 'Hide All Widgets' : 'Show All Widgets',
      click: () => {
        const target = !anyVisible;
        for (const w of state.widgets) {
          store.updateWidget(w.id, { enabled: target });
        }
        syncAllWidgets();
        broadcastStateToControlCenter();
      }
    },
    {
      label: allLocked ? 'Unlock All Positions' : 'Lock All Positions',
      click: () => {
        const target = !allLocked;
        for (const w of state.widgets) {
          const updated = store.updateWidget(w.id, { locked: target });
          if (updated) {
            applyWindowBehavior(widgetWindows.get(w.id), updated);
            sendWidgetUpdate(updated);
          }
        }
        broadcastStateToControlCenter();
      }
    },
    { type: 'separator' },
    {
      label: 'Quit GlassDesk',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(menu);
}

function createTray() {
  const iconPath = process.platform === 'win32' ? ICON_ICO : ICON_PNG;
  let trayImage = nativeImage.createFromPath(iconPath);
  if (trayImage.isEmpty()) {
    trayImage = nativeImage.createFromPath(ICON_PNG);
  }

  tray = new Tray(trayImage);
  tray.setToolTip('GlassDesk — Desktop Widgets');
  tray.on('double-click', () => openControlCenter());
  refreshTrayMenu();
}

function registerIpcHandlers() {
  ipcMain.handle('glassdesk:get-state', () => getPublicState());

  ipcMain.handle('glassdesk:get-widget-config', (_event, widgetId) => {
    const widget = store.getWidget(widgetId);
    if (!widget) return null;
    return {
      widget,
      definition: getWidgetDefinition(widget.type)
    };
  });

  ipcMain.handle('glassdesk:add-widget', (_event, type) => {
    const instance = store.addWidget(type, getPrimaryWorkArea());
    createWidgetWindow(instance);
    broadcastStateToControlCenter();
    return instance;
  });

  ipcMain.handle('glassdesk:remove-widget', (_event, id) => {
    closeWidgetWindow(id);
    const removed = store.removeWidget(id);
    broadcastStateToControlCenter();
    return removed;
  });

  ipcMain.handle('glassdesk:update-widget', (_event, { id, patch }) => {
    const existing = store.getWidget(id);
    if (!existing) return null;

    // Handle sizeMode preset resize automatically
    if (patch?.options?.sizeMode && patch.options.sizeMode !== existing.options?.sizeMode) {
      const def = getWidgetDefinition(existing.type);
      const preset = def?.sizePresets?.[patch.options.sizeMode];
      if (preset) {
        patch.bounds = {
          ...(patch.bounds || existing.bounds),
          width: preset.width,
          height: preset.height
        };
      }
    }

    const updated = store.updateWidget(id, patch);
    if (!updated) return null;

    if (updated.enabled) {
      const win = createWidgetWindow(updated);
      if (win && !win.isDestroyed()) {
        if (patch.bounds) {
          const def = getWidgetDefinition(updated.type);
          const safe = clampBoundsToDisplays(updated.bounds, def?.minWidth, def?.minHeight);
          win.setResizable(true);
          win.setBounds(safe);
          win.setResizable(!updated.locked);
        }
        applyWindowBehavior(win, updated);
        sendWidgetUpdate(updated);
      }
    } else {
      closeWidgetWindow(updated.id);
    }

    broadcastStateToControlCenter();
    return updated;
  });

  ipcMain.handle('glassdesk:reset-widget-position', (_event, id) => {
    const updated = store.resetWidgetPosition(id, getPrimaryWorkArea());
    if (!updated) return null;

    const win = widgetWindows.get(id);
    if (win && !win.isDestroyed()) {
      win.setResizable(true);
      win.setMovable(true);
      win.setBounds(updated.bounds);
      applyWindowBehavior(win, updated);
      sendWidgetUpdate(updated);
    }
    broadcastStateToControlCenter();
    return updated;
  });

  ipcMain.handle('glassdesk:apply-theme-to-all', (_event, appearance) => {
    store.applyThemeToAll(appearance);
    const state = store.getState();
    for (const widget of state.widgets) {
      sendWidgetUpdate(widget);
    }
    broadcastStateToControlCenter();
    return getPublicState();
  });

  ipcMain.handle('glassdesk:set-auto-start', (_event, enabled) => {
    const value = store.setAutoStart(enabled);
    applyAutoStartSetting(value);
    broadcastStateToControlCenter();
    return value;
  });

  ipcMain.handle('glassdesk:toggle-all-widgets', (_event, visible) => {
    const state = store.getState();
    for (const w of state.widgets) {
      store.updateWidget(w.id, { enabled: Boolean(visible) });
    }
    syncAllWidgets();
    broadcastStateToControlCenter();
    return getPublicState();
  });

  ipcMain.handle('glassdesk:lock-all-widgets', (_event, locked) => {
    const state = store.getState();
    for (const w of state.widgets) {
      const updated = store.updateWidget(w.id, { locked: Boolean(locked) });
      if (updated) {
        applyWindowBehavior(widgetWindows.get(w.id), updated);
        sendWidgetUpdate(updated);
      }
    }
    broadcastStateToControlCenter();
    return getPublicState();
  });

  ipcMain.handle('glassdesk:focus-widget', (_event, id) => {
    const widget = store.getWidget(id);
    if (!widget) return false;
    if (!widget.enabled) {
      store.updateWidget(id, { enabled: true });
      createWidgetWindow(store.getWidget(id));
      broadcastStateToControlCenter();
    }
    const win = widgetWindows.get(id);
    if (win && !win.isDestroyed()) {
      win.show();
      win.focus();
      return true;
    }
    return false;
  });

  ipcMain.handle('glassdesk:save-widget-data', (_event, { widgetId, data }) => {
    const updated = store.updateWidget(widgetId, { data });
    return Boolean(updated);
  });

  ipcMain.handle('glassdesk:open-external', async (_event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.on('glassdesk:minimize-app', () => {
    if (appWindow && !appWindow.isDestroyed()) {
      appWindow.minimize();
    }
  });

  ipcMain.on('glassdesk:hide-app', () => {
    if (appWindow && !appWindow.isDestroyed()) {
      appWindow.hide();
    }
  });

  ipcMain.on('glassdesk:quit-app', () => {
    isQuitting = true;
    app.quit();
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.glassdesk.widgets');
  store = new ConfigStore(app.getPath('userData'), getPrimaryWorkArea());
  const state = store.load();
  applyAutoStartSetting(state.autoStart);

  registerIpcHandlers();
  createTray();
  syncAllWidgets();

  const startHidden = process.argv.includes('--hidden');
  if (!startHidden) {
    openControlCenter();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', (event) => {
  // Keep running in the system tray when windows are hidden
  if (!isQuitting) {
    event.preventDefault();
  }
});
