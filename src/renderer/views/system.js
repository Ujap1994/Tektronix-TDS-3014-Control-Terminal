// System view: identification, date/time, front-panel lock, self test,
// reset, event queue and the instrument's RS-232 parameters.

import { h, clear, card, field, button, select, toggle, notice } from '../lib/dom.js';
import { BAUD_RATES } from '../../shared/constants.js';
import { groupForm } from '../lib/group-form.js';

export function create(ctx) {
  const { t } = ctx;
  const idBox = h('div');
  const clockBox = h('div', { class: 'big-value', style: { fontSize: '22px' } }, '—');
  const eventsBox = h('div');
  const lockToggle = toggle(false, async (v) => {
    try {
      await ctx.call('writeGroup', 'lock', { lock: v ? 'ALL' : 'NONe' });
      ctx.toast(v ? t('system.locked') : t('system.unlocked'), 'ok');
    } catch {
      lockToggle.setValue(!v);
    }
  }, t('system.lockLabel'));

  const rs232 = groupForm(ctx, {
    group: 'rs232',
    fields: [
      { key: 'hardFlagging', label: t('system.hardFlagging'), type: 'toggle', hint: t('system.hardFlaggingHint') },
      { key: 'terminator', label: t('system.terminator'), type: 'select', options: ['LF', 'CR', 'CRLf', 'LFCr'], hint: t('system.terminatorHint') }
    ]
  });
  let newBaud = 38400;
  const baudRow = h('div', { class: 'row' },
    select(BAUD_RATES.map((b) => ({ value: b, label: `${b} Bd` })), newBaud, (v) => (newBaud = v)),
    button(t('system.changeBaud'), () => changeBaud(), { iconName: 'bolt' }));

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('system.intro')),
    h('div', { class: 'grid grid-2' },
      h('div', { class: 'stack' },
        card({ title: t('system.idTitle'), actions: button('', () => readId(), { iconName: 'refresh', small: true }) }, idBox),
        card({ title: t('system.clockTitle'), sub: t('system.clockSub') }, clockBox,
          h('div', { class: 'row', style: { marginTop: '10px' } },
            button(t('system.syncClock'), async () => {
              const r = await ctx.call('syncDateTime');
              ctx.toast(t('system.clockSynced', r), 'ok');
              readClock();
            }, { iconName: 'clock', variant: 'primary' }),
            button(t('common.refresh'), () => readClock(), { iconName: 'refresh' }))),
        card({ title: t('system.panelTitle') }, field(t('system.lock'), lockToggle, t('system.lockHint'))),
        card({ title: t('system.rs232Title'), sub: t('system.rs232Sub') },
          notice(t('system.rs232Warning'), 'warn'),
          field(t('system.baud'), baudRow, t('system.baudHint')),
          ...rs232.els)),
      h('div', { class: 'stack' },
        card({ title: t('system.maintenanceTitle') },
          h('div', { class: 'row' },
            button(t('system.selfTest'), () => selfTest(), { iconName: 'check' }),
            button(t('system.clearStatus'), async () => {
              await ctx.call('clearStatus');
              ctx.toast(t('system.statusCleared'), 'ok');
              readEvents();
            }, { iconName: 'trash' }),
            button(t('system.deviceClear'), async () => {
              await ctx.api.abort();
              ctx.toast(t('terminal.breakSent'), 'ok');
            }, { iconName: 'bolt', title: t('terminal.breakHint') })),
          h('div', { class: 'row', style: { marginTop: '10px' } },
            button(t('system.reset'), async () => {
              if (!(await ctx.confirmDanger(t('system.resetConfirm')))) return;
              await ctx.call('reset');
              ctx.toast(t('system.resetDone'), 'ok');
              ctx.emit('instrument-changed');
            }, { iconName: 'refresh', variant: 'danger' }),
            button(t('dashboard.defaultSetup'), async () => {
              if (!(await ctx.confirmDanger(t('dashboard.defaultSetupConfirm')))) return;
              await ctx.call('factoryDefault');
              ctx.toast(t('setups.factoryDone'), 'ok');
              ctx.emit('instrument-changed');
            }, { iconName: 'refresh', variant: 'danger' }))),
        card({ title: t('system.eventsTitle'), sub: t('system.eventsSub'), actions: button('', () => readEvents(), { iconName: 'refresh', small: true }) }, eventsBox),
        notice(h('span', { html: t('system.tips') }))))
  );

  function readId() {
    clear(idBox);
    const idn = ctx.state.conn.idn;
    if (!idn) {
      idBox.append(h('p', { class: 'muted' }, t('connection.noDevice')));
      return;
    }
    idBox.append(h('dl', { class: 'kv' },
      h('dt', {}, '*IDN?'), h('dd', {}, idn.raw),
      h('dt', {}, t('connection.model')), h('dd', {}, idn.model),
      h('dt', {}, t('connection.firmware')), h('dd', {}, idn.firmware),
      h('dt', {}, t('connection.modules')), h('dd', {}, idn.modules.join(', ') || '—')));
  }

  async function readClock() {
    try {
      const r = await ctx.call('readGroup', 'datetime');
      clockBox.textContent = `${r.date || '—'}  ${r.time || ''}`;
    } catch {
      clockBox.textContent = '—';
    }
  }

  async function readEvents() {
    clear(eventsBox);
    try {
      const r = await ctx.call('readEvents');
      eventsBox.append(h('div', { class: 'muted', style: { marginBottom: '8px' } }, t('system.esr', { esr: r.esr })));
      if (!r.events.length) {
        eventsBox.append(h('p', { class: 'muted' }, t('system.noEvents')));
        return;
      }
      eventsBox.append(h('table', { class: 'data' },
        h('tr', {}, h('th', {}, t('system.code')), h('th', {}, t('system.message'))),
        r.events.map((e) => h('tr', {}, h('td', { class: 'mono' }, String(e.code)), h('td', {}, e.message)))));
    } catch {
      // toast shown
    }
  }

  async function selfTest() {
    ctx.toast(t('system.selfTestRunning'));
    const r = await ctx.call('selfTest');
    ctx.toast(r.passed ? t('system.selfTestPassed') : t('system.selfTestFailed', { code: r.code }), r.passed ? 'ok' : 'err');
  }

  async function changeBaud() {
    if (!(await ctx.confirmDanger(t('system.changeBaudConfirm', { baud: newBaud })))) return;
    try {
      await ctx.call('changeBaudRate', newBaud);
      await ctx.saveSettings({ connection: { baudRate: newBaud } });
      ctx.state.conn.baudRate = newBaud;
      ctx.toast(t('system.baudChanged', { baud: newBaud }), 'ok');
    } catch {
      ctx.toast(t('system.baudFailed'), 'err');
    }
  }

  async function readAll() {
    if (!ctx.connected) return;
    readId();
    await readClock();
    try {
      const l = await ctx.call('readGroup', 'lock');
      lockToggle.setValue(l.lock === 'ALL');
    } catch {
      // ignore
    }
    await rs232.read().catch(() => {});
    await readEvents();
  }

  ctx.on('connection', (c) => c.connected && readId());
  return { el, onShow: readAll };
}
