// Renderer entry point: application shell (navigation, top bar, status bar,
// dialogs) and the shared context that is handed to every view.

import { h, clear, button, notice } from './lib/dom.js';
import { icon } from './lib/icons.js';
import { t, setLanguage, getLanguage, detectLanguage } from './i18n.js';
import { showUpdateDialog } from './components/update-dialog.js';
import { VIEWS, NAV_GROUPS } from './views/index.js';

const api = window.api;

const state = {
  info: null,
  settings: null,
  conn: { connected: false },
  current: null,
  busy: 0,
  lastLog: ''
};

const listeners = new Map();
const views = new Map();

// ---------------------------------------------------------------- context

const ctx = {
  api,
  t,
  state,
  get connected() {
    return state.conn.connected;
  },
  get settings() {
    return state.settings;
  },

  /** Calls an instrument method with busy indicator and error toast. */
  async call(method, ...args) {
    setBusy(1);
    try {
      return await api.call(method, ...args);
    } catch (err) {
      toast(err.message, 'err');
      throw err;
    } finally {
      setBusy(-1);
    }
  },

  /** Instrument call without UI side effects (for background polling). */
  callQuiet(method, ...args) {
    return api.call(method, ...args);
  },

  async saveSettings(patch) {
    state.settings = await api.setSettings(patch);
    return state.settings;
  },

  toast,
  confirm,
  navigate,
  on(event, cb) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(cb);
    return () => listeners.get(event).delete(cb);
  },
  emit,
  setNavLive(id, live) {
    const item = document.querySelector(`.nav-item[data-view="${id}"]`);
    if (item) item.classList.toggle('live', Boolean(live));
  },
  /** Asks for confirmation when "confirm dangerous actions" is enabled. */
  async confirmDanger(message) {
    if (!state.settings.confirmDangerous) return true;
    return confirm({ title: t('common.confirmTitle'), message, okLabel: t('common.continue'), danger: true });
  }
};

function emit(event, payload) {
  for (const cb of listeners.get(event) || []) {
    try {
      cb(payload);
    } catch (err) {
      console.error(err);
    }
  }
}

// ---------------------------------------------------------------- ui helpers

function setBusy(delta) {
  state.busy = Math.max(0, state.busy + delta);
  const el = document.querySelector('.busy-indicator');
  if (el) el.classList.toggle('on', state.busy > 0);
}

function toast(message, type = '') {
  const el = h('div', { class: `toast ${type}` }, message);
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), type === 'err' ? 7000 : 3500);
}

function confirm({ title, message, okLabel, cancelLabel, danger = false }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const close = (v) => {
      clear(root);
      resolve(v);
    };
    const modal = h(
      'div',
      { class: 'modal-backdrop', onClick: (e) => e.target === e.currentTarget && close(false) },
      h(
        'div',
        { class: 'modal', style: { width: 'min(480px, calc(100vw - 60px))' } },
        h('div', { class: 'modal-head' }, h('h2', {}, title)),
        h('div', { class: 'modal-body' }, message),
        h(
          'div',
          { class: 'modal-foot' },
          button(cancelLabel || t('common.cancel'), () => close(false)),
          button(okLabel || t('common.ok'), () => close(true), { variant: danger ? 'danger solid' : 'primary' })
        )
      )
    );
    root.append(modal);
  });
}

// ---------------------------------------------------------------- layout

function renderNav() {
  const nav = clear(document.getElementById('nav'));
  for (const group of NAV_GROUPS) {
    nav.append(h('div', { class: 'nav-group' }, t(`navGroup.${group.id}`)));
    for (const id of group.views) {
      const v = VIEWS[id];
      nav.append(
        h(
          'button',
          { class: `nav-item ${state.current === id ? 'active' : ''}`, dataset: { view: id }, onClick: () => navigate(id) },
          icon(v.icon),
          h('span', {}, t(`nav.${id}`)),
          h('span', { class: 'nav-dot' })
        )
      );
    }
  }
}

function renderTopbar() {
  const bar = clear(document.getElementById('topbar'));
  const pill = h('div', { class: `conn-pill ${state.conn.connected ? 'on' : ''}`, id: 'conn-pill' }, h('span', { class: 'dot' }), connText());
  pill.addEventListener('click', () => navigate('connection'));
  pill.style.cursor = 'pointer';
  const dis = !state.conn.connected;
  const quick = async (fn) => {
    try {
      await fn();
      emit('instrument-changed');
    } catch {
      // toast already shown
    }
  };
  bar.append(
    h('div', { class: 'page-title' }, state.current ? t(`nav.${state.current}`) : ''),
    pill,
    button('', () => quick(() => ctx.call('run')), { iconName: 'play', title: t('quick.run'), disabled: dis, id: 'quick-run' }),
    button('', () => quick(() => ctx.call('stop')), { iconName: 'stop', title: t('quick.stop'), disabled: dis, id: 'quick-stop' }),
    button('', () => quick(() => ctx.call('single')), { iconName: 'single', title: t('quick.single'), disabled: dis }),
    button('', () => quick(() => ctx.call('autoset')), { iconName: 'autoset', title: t('quick.autoset'), disabled: dis }),
    button('', () => navigate('screenshot'), { iconName: 'camera', title: t('quick.screenshot'), disabled: dis }),
    h('span', { style: { width: '6px' } }),
    button(getLanguage().toUpperCase(), () => switchLanguage(getLanguage() === 'de' ? 'en' : 'de'), {
      iconName: 'globe',
      title: t('quick.language'),
      small: true
    }),
    button('', toggleTheme, { iconName: state.settings.theme === 'dark' ? 'sun' : 'moon', title: t('quick.theme') })
  );
}

function connText() {
  const c = state.conn;
  if (!c.connected) return t('conn.disconnected');
  const model = c.idn && c.idn.model ? c.idn.model : 'TDS';
  if (c.kind === 'simulator') return t('conn.connectedSim', { model });
  return t('conn.connectedTo', { model, port: c.path, baud: c.baudRate });
}

function renderStatusbar() {
  const bar = clear(document.getElementById('statusbar'));
  bar.append(
    h('span', { class: 'busy-indicator' }, h('span', { class: 'spinner' }), t('status.busy')),
    h('span', { class: 'last-log', id: 'last-log' }, state.lastLog),
    h('span', {}, `v${state.info ? state.info.version : ''}`)
  );
  setBusy(0);
}

function buildViews() {
  const content = clear(document.getElementById('content'));
  for (const v of views.values()) if (v.destroy) v.destroy();
  views.clear();
  for (const [id, def] of Object.entries(VIEWS)) {
    const inst = def.create(ctx);
    const banner = def.needsConnection
      ? h('div', { class: 'disconnected-banner' }, notice(
        h('span', {}, t('common.notConnected'), ' ', h('a', { class: 'link', onClick: () => navigate('connection') }, t('common.goToConnection'))),
        'warn'
      ))
      : null;
    const body = h('div', { class: 'view-body' }, inst.el);
    const wrap = h('div', { class: 'view', dataset: { view: id } }, banner, body);
    content.append(wrap);
    views.set(id, { ...inst, def, wrap, banner, body });
  }
  applyConnectionState();
}

function applyConnectionState() {
  for (const v of views.values()) {
    if (!v.def.needsConnection) continue;
    v.banner.style.display = state.conn.connected ? 'none' : '';
    v.body.classList.toggle('locked', !state.conn.connected);
  }
}

function navigate(id) {
  if (!VIEWS[id]) return;
  const prev = state.current ? views.get(state.current) : null;
  if (prev && prev.onHide && state.current !== id) prev.onHide();
  state.current = id;
  for (const [vid, v] of views) v.wrap.classList.toggle('active', vid === id);
  document.querySelectorAll('.nav-item').forEach((el) => el.classList.toggle('active', el.dataset.view === id));
  const title = document.querySelector('#topbar .page-title');
  if (title) title.textContent = t(`nav.${id}`);
  const v = views.get(id);
  if (v && v.onShow) v.onShow();
  document.getElementById('content').scrollTop = 0;
}

/** Switches the UI language; `stored` is what is persisted ('' = follow the OS). */
async function switchLanguage(lang, stored = lang) {
  await ctx.saveSettings({ language: stored });
  setLanguage(lang);
  const current = state.current;
  renderNav();
  renderTopbar();
  renderStatusbar();
  buildViews();
  navigate(current || 'connection');
}

async function toggleTheme() {
  const theme = state.settings.theme === 'dark' ? 'light' : 'dark';
  await ctx.saveSettings({ theme });
  document.documentElement.dataset.theme = theme;
  renderTopbar();
  emit('theme', theme);
}

ctx.switchLanguage = switchLanguage;
ctx.applyTheme = async (theme) => {
  await ctx.saveSettings({ theme });
  document.documentElement.dataset.theme = theme;
  renderTopbar();
};

// ---------------------------------------------------------------- events

function onConnectionState(conn) {
  const was = state.conn.connected;
  state.conn = conn;
  renderTopbar();
  applyConnectionState();
  if (was !== conn.connected) emit('connection', conn);
}

function onLog(entry) {
  if (!entry.quiet) {
    const prefix = { tx: '→', rx: '←', error: '✖', info: 'ℹ' }[entry.dir] || '';
    state.lastLog = `${prefix} ${entry.text}`.slice(0, 300);
    const el = document.getElementById('last-log');
    if (el) el.textContent = state.lastLog;
  }
  emit('log', entry);
}

// ---------------------------------------------------------------- start

async function start() {
  state.info = await api.appInfo();
  state.settings = await api.getSettings();
  setLanguage(state.settings.language || detectLanguage(state.info.locale));
  document.documentElement.dataset.theme = state.settings.theme || 'dark';
  state.conn = await api.connectionState();

  api.on('conn:state', onConnectionState);
  api.on('conn:log', onLog);
  api.on('tds:progress', (p) => emit('progress', p));
  api.on('update:available', (result) => showUpdateDialog(ctx, result));

  renderNav();
  renderTopbar();
  renderStatusbar();
  buildViews();
  navigate('connection');

  const auto = state.info.args.simulator || (state.settings.connection.autoConnect && state.settings.connection.mode);
  if (auto) emit('auto-connect', { simulator: state.info.args.simulator });

  // Hooks for the automated documentation screenshots and end-to-end tests.
  window.__tds = { ctx, navigate, switchLanguage, showUpdateDialog: (result) => showUpdateDialog(ctx, result) };
}

start().catch((err) => {
  document.getElementById('content').append(notice(`Startup failed: ${err.message}`, 'err'));
  console.error(err);
});
