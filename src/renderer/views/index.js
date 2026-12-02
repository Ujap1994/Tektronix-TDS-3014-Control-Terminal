// View registry and navigation structure.

import * as connection from './connection.js';
import * as dashboard from './dashboard.js';
import * as live from './live.js';
import * as vertical from './vertical.js';
import * as horizontal from './horizontal.js';
import * as trigger from './trigger.js';
import * as acquisition from './acquisition.js';
import * as display from './display.js';
import * as measurements from './measurements.js';
import * as cursors from './cursors.js';
import * as waveform from './waveform.js';
import * as screenshot from './screenshot.js';
import * as setups from './setups.js';
import * as terminal from './terminal.js';
import * as system from './system.js';
import * as settings from './settings.js';

export const VIEWS = {
  connection: { icon: 'plug', needsConnection: false, create: connection.create },
  dashboard: { icon: 'dashboard', needsConnection: true, create: dashboard.create },
  live: { icon: 'live', needsConnection: true, create: live.create },
  vertical: { icon: 'channels', needsConnection: true, create: vertical.create },
  horizontal: { icon: 'horizontal', needsConnection: true, create: horizontal.create },
  trigger: { icon: 'trigger', needsConnection: true, create: trigger.create },
  acquisition: { icon: 'acquisition', needsConnection: true, create: acquisition.create },
  display: { icon: 'display', needsConnection: true, create: display.create },
  measurements: { icon: 'measure', needsConnection: true, create: measurements.create },
  cursors: { icon: 'cursor', needsConnection: true, create: cursors.create },
  waveform: { icon: 'waveform', needsConnection: true, create: waveform.create },
  screenshot: { icon: 'camera', needsConnection: true, create: screenshot.create },
  setups: { icon: 'setups', needsConnection: true, create: setups.create },
  terminal: { icon: 'terminal', needsConnection: false, create: terminal.create },
  system: { icon: 'system', needsConnection: true, create: system.create },
  settings: { icon: 'settings', needsConnection: false, create: settings.create }
};

export const NAV_GROUPS = [
  { id: 'device', views: ['connection', 'dashboard', 'live'] },
  { id: 'setup', views: ['vertical', 'horizontal', 'trigger', 'acquisition', 'display'] },
  { id: 'analysis', views: ['measurements', 'cursors', 'waveform'] },
  { id: 'data', views: ['screenshot', 'setups'] },
  { id: 'tools', views: ['terminal', 'system', 'settings'] }
];
