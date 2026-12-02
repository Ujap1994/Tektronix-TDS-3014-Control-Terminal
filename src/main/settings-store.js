// Persistent application settings (JSON file in the user data directory).

import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_SETTINGS = {
  language: '', // '' = follow the operating system
  theme: 'dark',
  confirmDangerous: true,
  connection: {
    mode: 'serial', // 'serial' | 'simulator'
    path: '',
    baudRate: 9600,
    rtscts: true,
    eol: 'LF',
    timeout: 5000,
    simRealistic: false,
    autoConnect: false
  },
  screenshot: {
    format: 'BMPColor',
    layout: 'PORTRait',
    inksaver: false,
    autoSave: false,
    folder: '',
    prefix: 'TDS3014',
    saveAs: 'png',
    repeat: false,
    repeatSeconds: 5
  },
  waveform: {
    encoding: 'RIBinary',
    width: 1,
    sources: ['CH1', 'CH2']
  },
  live: {
    points: 500,
    intervalMs: 200,
    showMeasurements: true
  },
  measurements: {
    pollMs: 1000
  },
  terminal: {
    history: [],
    checkErrors: false,
    showBackground: false,
    script: '*IDN?\n# wait 200\nACQuire:STATE?\nHORizontal:MAIn:SCAle?'
  },
  updates: {
    autoCheck: true,
    skippedVersion: ''
  }
};

function isObject(x) {
  return x && typeof x === 'object' && !Array.isArray(x);
}

/** Deep merge: values from `patch` override `base`; arrays are replaced. */
export function deepMerge(base, patch) {
  const out = { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    out[k] = isObject(v) && isObject(base[k]) ? deepMerge(base[k], v) : v;
  }
  return out;
}

export class SettingsStore {
  constructor(dir) {
    this.file = path.join(dir, 'settings.json');
    this.data = deepMerge(DEFAULT_SETTINGS, this._load());
    this._timer = null;
  }

  _load() {
    try {
      return JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      return {};
    }
  }

  get() {
    return this.data;
  }

  set(patch) {
    this.data = deepMerge(this.data, patch);
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 300);
    return this.data;
  }

  flush() {
    clearTimeout(this._timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('Could not save settings:', err.message);
    }
  }
}
