// Electron main process entry point.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, Menu, shell } from 'electron';
import { SettingsStore } from './settings-store.js';
import { ConnectionManager } from './connection.js';
import { registerIpc } from './ipc.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotMode = process.argv.includes('--screenshot-mode');

// Allow the screenshot/e2e scripts to use an isolated profile.
const userDataArg = process.argv.find((a) => a.startsWith('--user-data-dir='));
if (userDataArg) app.setPath('userData', userDataArg.split('=')[1]);

let mainWindow = null;
const connection = new ConnectionManager();

function createWindow() {
  const win = new BrowserWindow({
    width: screenshotMode ? 1360 : 1440,
    height: screenshotMode ? 860 : 920,
    minWidth: 1100,
    minHeight: 700,
    title: 'TDS3014 Control Terminal',
    backgroundColor: '#11151c',
    icon: path.join(__dirname, '..', 'renderer', 'assets', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  win.once('ready-to-show', () => win.show());

  // Never navigate away from the app; open web links in the default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      role: 'help',
      submenu: [
        {
          label: 'Documentation',
          click: () => shell.openExternal('https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal#readme')
        },
        {
          label: 'Releases',
          click: () => shell.openExternal('https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases')
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  const settings = new SettingsStore(app.getPath('userData'));
  buildMenu();
  mainWindow = createWindow();
  const ipc = registerIpc({ getWindow: () => mainWindow, settings, connection });

  mainWindow.webContents.once('did-finish-load', () => {
    if (!screenshotMode && !process.argv.includes('--no-update-check')) {
      setTimeout(() => ipc.autoCheck(), 2500);
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
  });

  app.on('before-quit', () => settings.flush());
});

app.on('window-all-closed', async () => {
  await connection.close().catch(() => {});
  if (process.platform !== 'darwin') app.quit();
});
