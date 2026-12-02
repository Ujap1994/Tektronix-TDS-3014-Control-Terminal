// Measurements view: four measurement slots with live values, immediate
// measurement and a data logger with CSV export.

import { h, card, button, select, toggle, notice, textToBase64 } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { enumLabel } from '../i18n.js';
import { MEAS_TYPES, WAVE_SOURCES, TRACE_COLORS } from '../../shared/constants.js';
import { formatSI, fileTimestamp } from '../../shared/format.js';
import { measurementUnit } from '../../shared/measure.js';
import { measurementLogToCsv } from '../lib/export.js';

export function create(ctx) {
  const { t } = ctx;
  let timer = null;
  let visible = false;
  let logging = false;
  const log = [];
  const forms = [];
  const valueEls = [];

  const typeOptions = MEAS_TYPES.map((m) => ({ value: m.id, label: enumLabel('meas', m.id) }));
  const sourceOptions = WAVE_SOURCES;

  const slotCard = (n) => {
    const value = h('div', { class: 'big-value', id: `meas-value-${n}` }, '—');
    valueEls.push(value);
    const form = groupForm(ctx, {
      group: 'measurement',
      n,
      fields: [
        { key: 'state', label: t('measurements.state'), type: 'toggle' },
        { key: 'type', label: t('measurements.type'), type: 'select', options: typeOptions },
        { key: 'source', label: t('measurements.source'), type: 'select', options: sourceOptions },
        { key: 'source2', label: t('measurements.source2'), type: 'select', options: sourceOptions, hint: t('measurements.source2Hint') }
      ],
      onChange: (_k, _v, values) => {
        styleCard(values);
        poll();
      }
    });
    forms.push(form);
    const c = h('div', { class: 'card channel' },
      h('div', { class: 'card-head' }, h('div', { class: 'card-title' }, t('measurements.slot', { n }))),
      value,
      h('div', { class: 'muted', style: { marginBottom: '12px', fontSize: '12px' } }, t('measurements.valueSub')),
      ...form.els);
    const styleCard = (values) => {
      c.style.setProperty('--ch-color', TRACE_COLORS[values.source] || 'var(--accent)');
      form.rows.source2.style.display = /^(DEL|PHA)/i.test(values.type || '') ? '' : 'none';
    };
    form.styleCard = styleCard;
    return c;
  };

  // immediate measurement
  let immType = 'FREQuency';
  let immSource = 'CH1';
  const immValue = h('div', { class: 'big-value' }, '—');
  const immCard = card(
    { title: t('measurements.immTitle'), sub: t('measurements.immSub') },
    h('div', { class: 'row' },
      select(typeOptions, immType, (v) => (immType = v)),
      select(sourceOptions, immSource, (v) => (immSource = v)),
      button(t('measurements.measure'), async () => {
        const r = await ctx.call('immediateMeasurement', immType, immSource, 'CH2');
        immValue.textContent = formatSI(r.value, r.units || measurementUnit(immType), 5);
      }, { variant: 'primary', iconName: 'measure' })),
    immValue
  );

  // poll & log
  const pollSel = select([250, 500, 1000, 2000, 5000].map((ms) => ({ value: ms, label: `${ms} ms` })), ctx.settings.measurements.pollMs, (v) => {
    ctx.saveSettings({ measurements: { pollMs: v } });
    restart();
  });
  const liveToggle = toggle(true, (v) => (v ? restart() : stopPolling()), t('measurements.live'));
  const logCount = h('span', { class: 'muted' }, t('measurements.logCount', { n: 0 }));
  const logBtn = button(t('measurements.startLog'), () => {
    logging = !logging;
    logBtn.lastChild.textContent = logging ? t('measurements.stopLog') : t('measurements.startLog');
    logBtn.classList.toggle('primary', logging);
  }, { iconName: 'clock' });
  const logCard = card(
    { title: t('measurements.logTitle'), sub: t('measurements.logSub') },
    h('div', { class: 'row' },
      logBtn,
      button(t('measurements.exportCsv'), () => exportLog(), { iconName: 'download' }),
      button(t('measurements.clearLog'), () => {
        log.length = 0;
        logCount.textContent = t('measurements.logCount', { n: 0 });
      }, { iconName: 'trash' }),
      logCount)
  );

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('measurements.intro')),
      h('span', { class: 'spacer' }),
      liveToggle,
      pollSel,
      button(t('common.readFromDevice'), () => readAll(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' }, slotCard(1), slotCard(2), slotCard(3), slotCard(4)),
    h('div', { class: 'grid grid-2', style: { marginTop: '16px' } }, immCard, logCard),
    h('div', { style: { marginTop: '16px' } }, notice(h('span', { html: t('measurements.tips') })))
  );

  async function poll() {
    if (!ctx.connected) return;
    try {
      const vals = await ctx.callQuiet('readMeasurementValues', { quiet: true });
      vals.forEach((v, i) => {
        const type = forms[i].values.type;
        const on = forms[i].values.state;
        valueEls[i].textContent = on || on === undefined ? formatSI(v.value, v.units || measurementUnit(type), 4) : t('measurements.off');
        valueEls[i].style.opacity = on === false ? 0.45 : 1;
      });
      if (logging) {
        log.push({
          time: Date.now(),
          values: vals.map((v, i) => ({
            label: `M${i + 1} ${forms[i].values.source || ''} ${enumLabel('meas', forms[i].values.type)}`,
            unit: v.units || measurementUnit(forms[i].values.type),
            value: v.value
          }))
        });
        logCount.textContent = t('measurements.logCount', { n: log.length });
      }
    } catch {
      // ignore polling errors
    }
  }

  function restart() {
    stopPolling();
    if (!visible || !liveToggle.input.checked) return;
    timer = setInterval(poll, ctx.settings.measurements.pollMs || 1000);
  }

  function stopPolling() {
    clearInterval(timer);
    timer = null;
  }

  async function readAll() {
    if (!ctx.connected) return;
    for (const f of forms) {
      try {
        const v = await f.read();
        f.styleCard(v);
      } catch {
        // toast shown
      }
    }
    poll();
  }

  async function exportLog() {
    if (!log.length) {
      ctx.toast(t('measurements.logEmpty'), 'warn');
      return;
    }
    const file = await ctx.api.saveFile({
      defaultName: `${ctx.settings.screenshot.prefix || 'TDS3014'}_measurements_${fileTimestamp()}.csv`,
      filters: [{ name: 'CSV', extensions: ['csv'] }],
      data: textToBase64(measurementLogToCsv(log)),
      encoding: 'base64',
      folder: ctx.settings.screenshot.folder
    });
    if (file) ctx.toast(t('common.savedTo', { file }), 'ok');
  }

  ctx.on('connection', (c) => {
    if (c.connected && visible) readAll();
    if (!c.connected) stopPolling();
  });

  return {
    el,
    onShow() {
      visible = true;
      readAll();
      restart();
    },
    onHide() {
      visible = false;
      if (!logging) stopPolling();
    }
  };
}
