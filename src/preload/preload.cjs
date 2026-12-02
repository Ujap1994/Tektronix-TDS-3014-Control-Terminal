// Preload script: exposes a small, explicit API to the sandboxed renderer.
// (CommonJS because sandboxed preload scripts cannot be ES modules.)

const { contextBridge, ipcRenderer } = require('electron');

const EVENTS = ['conn:log', 'conn:state', 'tds:progress', 'update:available'];

async function invoke(channel, ...args) {
  const res = await ipcRenderer.invoke(channel, ...args);
  if (!res || !res.ok) throw new Error(res && res.error ? res.error : 'Unknown error');
  return res.result;
}

contextBridge.exposeInMainWorld('api', {
  appInfo: () => invoke('app:info'),
  getSettings: () => invoke('settings:get'),
  setSettings: (patch) => invoke('settings:set', patch),

  listPorts: () => invoke('serial:list'),
  connect: (opts) => invoke('conn:open', opts),
  disconnect: () => invoke('conn:close'),
  connectionState: () => invoke('conn:state'),
  autodetect: (opts) => invoke('conn:autodetect', opts),

  /** Calls a method of the instrument API (see src/main/tds/tds3014.js). */
  call: (method, ...args) => invoke('tds:call', method, args),
  abort: () => invoke('tds:abort'),

  saveFile: (opts) => invoke('file:save', opts),
  saveFileDirect: (opts) => invoke('file:saveDirect', opts),
  openFile: (opts) => invoke('file:open', opts),
  chooseFolder: (current) => invoke('dialog:folder', current),
  openExternal: (url) => invoke('shell:openExternal', url),
  showItemInFolder: (file) => invoke('shell:showItem', file),
  copyImage: (pngBase64) => invoke('clipboard:image', pngBase64),
  copyText: (text) => invoke('clipboard:text', text),

  checkForUpdates: (opts) => invoke('update:check', opts),
  skipVersion: (version) => invoke('update:skip', version),

  on: (channel, callback) => {
    if (!EVENTS.includes(channel)) throw new Error(`Unknown event: ${channel}`);
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  }
});
