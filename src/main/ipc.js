// IPC bridge between the renderer (GUI) and the main process.
// Every handler returns { ok: true, result } or { ok: false, error } so the
// GUI can show clean error messages.

import fs from 'node:fs/promises';
import path from 'node:path';
import { app, ipcMain, dialog, shell, clipboard, nativeImage, net } from 'electron';
import { SerialTransport } from './transport/serial-transport.js';
import { PUBLIC_METHODS } from './tds/tds3014.js';
import { checkForUpdates, RELEASES_URL, REPO } from './update-checker.js';

/** Methods that accept a progress callback, and the index of that argument. */
const PROGRESS_ARG = { captureScreen: 1, getWaveforms: 2 };

function wrap(fn) {
  return async (event, ...args) => {
    try {
      return { ok: true, result: await fn(event, ...args) };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  };
}

function isSafeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Registers all IPC handlers.
 * @param {object} ctx { getWindow, settings, connection }
 */
export function registerIpc({ getWindow, settings, connection }) {
  const send = (channel, payload) => {
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  };

  connection.on('log', (entry) => send('conn:log', entry));
  connection.on('state', (state) => send('conn:state', state));

  // ---------------------------------------------------------------- app
  ipcMain.handle('app:info', wrap(() => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    locale: app.getLocale(),
    repo: REPO,
    releasesUrl: RELEASES_URL,
    args: {
      simulator: process.argv.includes('--simulator'),
      screenshotMode: process.argv.includes('--screenshot-mode')
    }
  })));

  ipcMain.handle('settings:get', wrap(() => settings.get()));
  ipcMain.handle('settings:set', wrap((_e, patch) => settings.set(patch)));

  // ---------------------------------------------------------------- connection
  ipcMain.handle('serial:list', wrap(() => {
    // Demo port list for documentation screenshots (never set in normal use).
    if (process.env.TDS_DEMO_PORTS) return JSON.parse(process.env.TDS_DEMO_PORTS);
    return SerialTransport.list();
  }));
  ipcMain.handle('conn:open', wrap((_e, opts) => connection.open(opts)));
  ipcMain.handle('conn:close', wrap(() => connection.close()));
  ipcMain.handle('conn:state', wrap(() => connection.state()));
  ipcMain.handle('conn:autodetect', wrap((_e, opts) =>
    connection.autodetect(opts, (p) => send('tds:progress', { method: 'autodetect', ...p }))
  ));

  ipcMain.handle('tds:call', wrap(async (_e, method, args = []) => {
    if (!PUBLIC_METHODS.includes(method)) throw new Error(`Method not allowed: ${method}`);
    if (!connection.connected) throw new Error('Not connected');
    const tds = connection.tds;
    const callArgs = Array.isArray(args) ? [...args] : [];
    const progressIndex = PROGRESS_ARG[method];
    if (progressIndex !== undefined) {
      let last = 0;
      while (callArgs.length < progressIndex) callArgs.push(undefined);
      callArgs[progressIndex] = (a, b) => {
        const now = Date.now();
        const payload = typeof a === 'object' ? a : { received: a, total: b };
        if (now - last > 80 || (payload.total && payload.received >= payload.total)) {
          last = now;
          send('tds:progress', { method, ...payload });
        }
      };
    }
    return tds[method](...callArgs);
  }));

  // BREAK / device clear must bypass the command queue.
  ipcMain.handle('tds:abort', wrap(() => (connection.connected ? connection.tds.deviceClear() : false)));

  // ---------------------------------------------------------------- files
  ipcMain.handle('file:save', wrap(async (_e, { defaultName, filters, data, encoding = 'utf8', folder }) => {
    const win = getWindow();
    const defaultPath = path.join(folder || app.getPath('documents'), defaultName || 'export.txt');
    const res = await dialog.showSaveDialog(win, { defaultPath, filters });
    if (res.canceled || !res.filePath) return null;
    await fs.writeFile(res.filePath, Buffer.from(data, encoding));
    return res.filePath;
  }));

  ipcMain.handle('file:saveDirect', wrap(async (_e, { folder, name, data, encoding = 'utf8' }) => {
    const dir = folder || path.join(app.getPath('documents'), 'TDS3014');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, path.basename(name));
    await fs.writeFile(file, Buffer.from(data, encoding));
    return file;
  }));

  ipcMain.handle('file:open', wrap(async (_e, { filters, encoding = 'utf8' } = {}) => {
    const res = await dialog.showOpenDialog(getWindow(), { properties: ['openFile'], filters });
    if (res.canceled || !res.filePaths.length) return null;
    const data = await fs.readFile(res.filePaths[0]);
    return { path: res.filePaths[0], name: path.basename(res.filePaths[0]), data: data.toString(encoding) };
  }));

  ipcMain.handle('dialog:folder', wrap(async (_e, current) => {
    const res = await dialog.showOpenDialog(getWindow(), {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: current || app.getPath('documents')
    });
    return res.canceled ? null : res.filePaths[0];
  }));

  ipcMain.handle('shell:openExternal', wrap(async (_e, url) => {
    if (!isSafeUrl(url)) throw new Error('Only http(s) links can be opened');
    await shell.openExternal(url);
    return true;
  }));

  ipcMain.handle('shell:showItem', wrap((_e, file) => {
    shell.showItemInFolder(file);
    return true;
  }));

  ipcMain.handle('clipboard:image', wrap((_e, pngBase64) => {
    clipboard.writeImage(nativeImage.createFromBuffer(Buffer.from(pngBase64, 'base64')));
    return true;
  }));

  ipcMain.handle('clipboard:text', wrap((_e, text) => {
    clipboard.writeText(String(text));
    return true;
  }));

  // ---------------------------------------------------------------- updates
  ipcMain.handle('update:check', wrap((_e, { manual = false } = {}) =>
    runUpdateCheck({ settings, manual })
  ));

  ipcMain.handle('update:skip', wrap((_e, version) => {
    settings.set({ updates: { skippedVersion: String(version || '') } });
    return true;
  }));

  return {
    /** Automatic check after start-up; pushes the result to the renderer if relevant. */
    async autoCheck() {
      if (!settings.get().updates.autoCheck) return;
      try {
        const result = await runUpdateCheck({ settings, manual: false });
        if (result.updateAvailable && result.show) send('update:available', result);
      } catch (err) {
        send('conn:log', { time: Date.now(), dir: 'info', text: `Update check failed: ${err.message}`, quiet: true });
      }
    }
  };
}

function runUpdateCheck({ settings, manual }) {
  return checkForUpdates(
    {
      currentVersion: app.getVersion(),
      skippedVersion: settings.get().updates.skippedVersion,
      platform: process.platform,
      arch: process.arch,
      manual
    },
    (url, opts) => net.fetch(url, opts)
  );
}
