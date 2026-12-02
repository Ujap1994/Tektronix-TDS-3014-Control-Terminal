// Horizontal view: time base, trigger position, record length, delay.

import { h, card, button, notice, clear } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { TIME_SCALES, RECORD_LENGTHS } from '../../shared/constants.js';
import { formatScale, formatSI } from '../../shared/format.js';

export function create(ctx) {
  const { t } = ctx;
  const info = h('div');

  const form = groupForm(ctx, {
    group: 'horizontal',
    fields: [
      {
        key: 'scale',
        label: t('horizontal.scale'),
        type: 'select',
        options: TIME_SCALES.map((v) => ({ value: v, label: `${formatScale(v, 's')}/div` })),
        hint: t('horizontal.scaleHint')
      },
      { key: 'triggerPosition', label: t('horizontal.triggerPosition'), type: 'slider', min: 0, max: 100, step: 1, unit: ' %', format: (v) => v.toFixed(0), hint: t('horizontal.triggerPositionHint') },
      {
        key: 'recordLength',
        label: t('horizontal.recordLength'),
        type: 'segmented',
        options: RECORD_LENGTHS.map((v) => ({ value: v, label: v === 500 ? t('horizontal.fast') : t('horizontal.normal') })),
        hint: t('horizontal.recordLengthHint')
      },
      { key: 'delayState', label: t('horizontal.delay'), type: 'toggle', hint: t('horizontal.delayHint') },
      { key: 'delayTime', label: t('horizontal.delayTime'), type: 'si', unit: 's' }
    ],
    onChange: (_k, _v, values) => renderInfo(values)
  });

  function renderInfo(v) {
    clear(info);
    if (!Number.isFinite(v.scale)) return;
    const window = v.scale * 10;
    const points = Number(v.recordLength) || 10000;
    const rate = Math.min(points / window, points === 500 ? 1.25e9 : 1e9);
    info.append(
      h('dl', { class: 'kv' },
        h('dt', {}, t('horizontal.window')), h('dd', {}, formatSI(window, 's', 4)),
        h('dt', {}, t('horizontal.sampleRate')), h('dd', {}, `≈ ${formatSI(rate, 'S/s', 3)}`),
        h('dt', {}, t('horizontal.resolution')), h('dd', {}, formatSI(window / points, 's', 3)),
        h('dt', {}, t('horizontal.pretrigger')), h('dd', {}, formatSI((window * v.triggerPosition) / 100, 's', 3)))
    );
  }

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('horizontal.intro')),
      h('span', { class: 'spacer' }),
      button(t('common.readFromDevice'), () => read(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' },
      card({ title: t('horizontal.title') }, ...form.els),
      h('div', { class: 'stack' },
        card({ title: t('horizontal.derived'), sub: t('horizontal.derivedSub') }, info),
        notice(h('span', { html: t('horizontal.tips') }))))
  );

  async function read() {
    if (!ctx.connected) return;
    try {
      renderInfo(await form.read());
    } catch {
      // toast shown
    }
  }

  ctx.on('connection', (c) => c.connected && read());
  return { el, onShow: read };
}
