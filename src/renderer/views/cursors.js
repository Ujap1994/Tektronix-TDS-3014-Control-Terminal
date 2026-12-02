// Cursors view: horizontal/vertical bar cursors and their read-outs.

import { h, card, button, notice } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { enumOptions } from '../i18n.js';
import { CURSOR_FUNCTIONS, CURSOR_VBAR_UNITS, WAVE_SOURCES } from '../../shared/constants.js';
import { formatSI } from '../../shared/format.js';

export function create(ctx) {
  const { t } = ctx;
  let timer = null;
  const hDelta = h('div', { class: 'big-value' }, '—');
  const vDelta = h('div', { class: 'big-value' }, '—');

  const form = groupForm(ctx, {
    group: 'cursor',
    fields: [
      { key: 'function', label: t('cursors.function'), type: 'segmented', options: enumOptions('cursorFunction', CURSOR_FUNCTIONS) },
      { key: 'source', label: t('cursors.source'), type: 'select', options: WAVE_SOURCES },
      { key: 'hbar1', label: t('cursors.hbar1'), type: 'si', unit: 'V' },
      { key: 'hbar2', label: t('cursors.hbar2'), type: 'si', unit: 'V' },
      { key: 'vbar1', label: t('cursors.vbar1'), type: 'si', unit: 's' },
      { key: 'vbar2', label: t('cursors.vbar2'), type: 'si', unit: 's' },
      { key: 'vbarUnits', label: t('cursors.vbarUnits'), type: 'segmented', options: enumOptions('vbarUnits', CURSOR_VBAR_UNITS) }
    ],
    onChange: (_k, _v, values) => {
      showFn(values.function);
      poll();
    }
  });

  function showFn(fn) {
    const hb = fn === 'HBArs';
    const vb = fn === 'VBArs';
    form.rows.hbar1.style.display = hb ? '' : 'none';
    form.rows.hbar2.style.display = hb ? '' : 'none';
    form.rows.vbar1.style.display = vb ? '' : 'none';
    form.rows.vbar2.style.display = vb ? '' : 'none';
    form.rows.vbarUnits.style.display = vb ? '' : 'none';
  }

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('cursors.intro')),
      h('span', { class: 'spacer' }),
      button(t('common.readFromDevice'), () => read(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' },
      card({ title: t('cursors.title') }, ...form.els),
      h('div', { class: 'stack' },
        card({ title: t('cursors.readout'), sub: t('cursors.readoutSub') },
          h('div', { class: 'grid grid-2' },
            h('div', {}, h('div', { class: 'muted' }, t('cursors.hDelta')), hDelta),
            h('div', {}, h('div', { class: 'muted' }, t('cursors.vDelta')), vDelta))),
        notice(h('span', { html: t('cursors.tips') }))))
  );

  async function poll() {
    try {
      const r = await ctx.callQuiet('readGroup', 'cursorReadout', undefined, { quiet: true });
      hDelta.textContent = formatSI(r.hDelta, 'V', 4);
      vDelta.textContent = formatSI(r.vDelta, form.values.vbarUnits === 'HERtz' ? 'Hz' : 's', 4);
    } catch {
      // ignore
    }
  }

  async function read() {
    if (!ctx.connected) return;
    try {
      const v = await form.read();
      showFn(v.function);
      poll();
    } catch {
      // toast shown
    }
  }

  ctx.on('connection', (c) => c.connected && read());
  showFn('OFF');

  return {
    el,
    onShow() {
      read();
      clearInterval(timer);
      timer = setInterval(() => ctx.connected && poll(), 1500);
    },
    onHide() {
      clearInterval(timer);
    }
  };
}
