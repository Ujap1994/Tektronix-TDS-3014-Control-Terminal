// Display view: graticule, persistence, backlight, XY mode, clock, on-screen message.

import { h, card, button, notice } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { enumOptions } from '../i18n.js';
import { GRATICULES, PERSISTENCE, BACKLIGHT_LEVELS, XY_MODES, XY_YCHANNELS } from '../../shared/constants.js';

export function create(ctx) {
  const { t } = ctx;
  const form = groupForm(ctx, {
    group: 'display',
    fields: [
      { key: 'graticule', label: t('display.graticule'), type: 'segmented', options: enumOptions('graticule', GRATICULES) },
      { key: 'dotsOnly', label: t('display.dotsOnly'), type: 'toggle', hint: t('display.dotsOnlyHint') },
      {
        key: 'persistence',
        label: t('display.persistence'),
        type: 'select',
        options: PERSISTENCE.map((p) => ({ value: p, label: typeof p === 'number' ? `${p} s` : t(`display.persist.${p}`) }))
      },
      { key: 'backlight', label: t('display.backlight'), type: 'segmented', options: enumOptions('backlight', BACKLIGHT_LEVELS) },
      { key: 'xyMode', label: t('display.xy'), type: 'segmented', options: enumOptions('xyMode', XY_MODES), hint: t('display.xyHint') },
      { key: 'xyYChannel', label: t('display.xyY'), type: 'segmented', options: XY_YCHANNELS },
      { key: 'clock', label: t('display.clock'), type: 'toggle' }
    ]
  });

  const msgInput = h('textarea', { rows: 3, placeholder: t('display.messagePlaceholder'), id: 'message-text' });
  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('display.intro')),
      h('span', { class: 'spacer' }),
      button(t('common.readFromDevice'), () => read(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' },
      card({ title: t('display.title') }, ...form.els),
      h('div', { class: 'stack' },
        card({ title: t('display.messageTitle'), sub: t('display.messageSub') },
          msgInput,
          h('div', { class: 'row', style: { marginTop: '10px' } },
            button(t('display.showMessage'), () => ctx.call('showMessage', msgInput.value, true), { variant: 'primary', iconName: 'display' }),
            button(t('display.hideMessage'), () => ctx.call('showMessage', null, false), { iconName: 'close' }))),
        notice(h('span', { html: t('display.tips') }))))
  );

  async function read() {
    if (!ctx.connected) return;
    try {
      await form.read();
    } catch {
      // toast shown
    }
  }

  ctx.on('connection', (c) => c.connected && read());
  return { el, onShow: read };
}
