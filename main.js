const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let isQuitting = false;

// --- Tray icon generation (programmatic, no external file needed) ---
function createTrayIcon(isBreak = false) {
  // Create a simple 16x16 PNG for the tray
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);
  const color = isBreak ? [81, 207, 102, 255] : [255, 107, 107, 255]; // green or red

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Simple circle
      const cx = size / 2, cy = size / 2, r = 6;
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      if (dist <= r) {
        canvas[idx] = color[0];
        canvas[idx + 1] = color[1];
        canvas[idx + 2] = color[2];
        canvas[idx + 3] = color[3];
      }
    }
  }

  return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

// --- Window creation ---
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 600,
    resizable: false,
    frame: false,
    transparent: false,
    backgroundColor: '#1e1e2e',
    icon: createTrayIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Minimize to tray on close instead of quitting
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

// --- System Tray ---
function createTray() {
  tray = new Tray(createTrayIcon());

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    { type: 'separator' },
    {
      label: '开始 / 暂停',
      click: () => {
        mainWindow.webContents.send('tray-toggle');
      },
    },
    {
      label: '重置',
      click: () => {
        mainWindow.webContents.send('tray-reset');
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip('🍅 番茄钟 - 就绪');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    mainWindow.show();
    mainWindow.focus();
  });
}

// --- IPC Handlers ---
ipcMain.handle('send-notification', async (event, { title, body }) => {
  if (Notification.isSupported()) {
    const notification = new Notification({ title, body, icon: createTrayIcon() });
    notification.show();
    return true;
  }
  return false;
});

ipcMain.on('update-tray', (event, { tooltip, isBreak }) => {
  if (tray) {
    tray.setToolTip(tooltip);
    tray.setImage(createTrayIcon(isBreak));
  }
});

ipcMain.on('flash-frame', () => {
  if (mainWindow && !mainWindow.isFocused()) {
    mainWindow.flashFrame(true);
  }
});

// --- App lifecycle ---
app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  // Don't quit on window close (minimized to tray)
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show();
  }
});
