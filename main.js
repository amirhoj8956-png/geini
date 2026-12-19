const { app, BrowserWindow, ipcMain, Notification, globalShortcut, Tray, Menu, nativeImage } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let isQuitting = false;
let minimizeToTray = true;

app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('high-dpi-support', '1');

// Tiny 16x16 indigo PNG icon embedded so zero external .ico file is needed
const TRAY_ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAWElEQVR42mP8z8BQz0BAwMRAEmBiIA0wMRAHmBgQA0wMxAEGBiIDRgYigxgwMRAYMP4nw2B8/p8B4Q50A1B0M6LrJgbgM4AR3QBiXQCyW8gwAFlhNAAAN8YRCZ2oC1MAAAAASUVORK5CYII=';

function createTray() {
  try {
    const icon = nativeImage.createFromDataURL(TRAY_ICON_DATA_URL);
    tray = new Tray(icon);
    tray.setToolTip('MEMORA — هوشمندسازی یادگیری');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Open MEMORA',
        click: () => showMainWindow()
      },
      {
        label: 'Minimize to Tray on Close',
        type: 'checkbox',
        checked: minimizeToTray,
        click: (item) => {
          minimizeToTray = Boolean(item.checked);
        }
      },
      { type: 'separator' },
      {
        label: 'Quit MEMORA',
        click: () => {
          isQuitting = true;
          app.quit();
        }
      }
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => showMainWindow());
  } catch (_err) {
    tray = null;
  }
}

function showMainWindow() {
  if (!mainWindow) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 920,
    minHeight: 620,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0B1120',
    title: 'MEMORA — هوشمندسازی یادگیری',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'app', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && minimizeToTray && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC: Native Windows Notifications
ipcMain.handle('memora:notify', (_event, payload) => {
  try {
    if (!Notification.isSupported()) {
      return { ok: false, reason: 'unsupported' };
    }
    const title = String((payload && payload.title) || 'MEMORA');
    const body = String((payload && payload.body) || '');
    const notif = new Notification({ title, body, silent: false });
    notif.on('click', () => showMainWindow());
    notif.show();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err && err.message ? err.message : 'error' };
  }
});

// IPC: Tray preference sync
ipcMain.handle('memora:set-minimize-to-tray', (_event, enabled) => {
  minimizeToTray = Boolean(enabled);
  return { ok: true, minimizeToTray };
});

ipcMain.handle('memora:get-minimize-to-tray', () => {
  return { ok: true, minimizeToTray };
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showMainWindow());

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.memora.desktop');
    }

    createMainWindow();
    createTray();

    try {
      globalShortcut.register('CommandOrControl+Alt+Space', () => {
        if (!mainWindow) {
          createMainWindow();
          return;
        }
        if (mainWindow.isVisible() && mainWindow.isFocused()) {
          mainWindow.minimize();
        } else {
          showMainWindow();
        }
      });
    } catch (_err) {
      // Ignore shortcut conflicts
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (tray) {
      tray.destroy();
      tray = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !minimizeToTray) {
      app.quit();
    }
  });
}
