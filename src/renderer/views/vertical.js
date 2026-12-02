// Vertical view: channel settings (CH1–CH4), math waveform and references.

import { h, card, button, select, notice } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { enumOptions } from '../i18n.js';
import { formatScale } from '../../shared/format.js';
import {
  VOLT_SCALES, COUPLINGS, BANDWIDTHS, IMPEDANCES, PROBE_FACTORS, TRACE_COLORS, MATH_EXPRESSIONS, CHANNELS, REFS
} from '../../shared/constants.js';

export function create(ctx) {
  const { t } = ctx;
  const forms = [];

  const channelCard = (n) => {
    const form = groupForm(ctx, {
      group: 'channel',
      n,
      fields: [
        { key: 'display', label: t('vertical.display'), type: 'toggle' },
        {
          key: 'scale',
          label: t('vertical.scale'),
          type: 'select',
          options: VOLT_SCALES.map((v) => ({ value: v, label: `${formatScale(v, 'V')}/div` })),
          hint: t('vertical.scaleHint')
        },
        { key: 'position', label: t('vertical.position'), type: 'slider', min: -5, max: 5, step: 0.02, unit: ' div', format: (v) => v.toFixed(2) },
        { key: 'offset', label: t('vertical.offset'), type: 'si', unit: 'V' },
        { key: 'coupling', label: t('vertical.coupling'), type: 'segmented', options: enumOptions('coupling', COUPLINGS) },
        { key: 'bandwidth', label: t('vertical.bandwidth'), type: 'segmented', options: enumOptions('bandwidth', BANDWIDTHS) },
        { key: 'impedance', label: t('vertical.impedance'), type: 'segmented', options: enumOptions('impedance', IMPEDANCES), hint: t('vertical.impedanceHint') },
        { key: 'invert', label: t('vertical.invert'), type: 'toggle' },
        { key: 'probe', label: t('vertical.probe'), type: 'select', options: PROBE_FACTORS.map((p) => ({ value: p, label: `${p}×` })) }
      ],
      onChange: (key) => key === 'display' && ctx.emit('instrument-changed')
    });
    forms.push(form);
    const color = TRACE_COLORS[`CH${n}`];
    return h(
      'div',
      { class: 'card channel', style: { '--ch-color': color } },
      h('div', { class: 'card-head' }, h('span', { class: 'ch-badge', style: { '--ch-color': color } }, `CH${n}`),
        h('div', { class: 'card-sub' }, t('vertical.channelSub', { n }))),
      ...form.els
    );
  };

  // math & references
  const mathForm = groupForm(ctx, {
    group: 'math',
    fields: [
      { key: 'display', label: t('vertical.mathDisplay'), type: 'toggle' },
      { key: 'define', label: t('vertical.mathDefine'), type: 'select', options: MATH_EXPRESSIONS.map((e) => ({ value: e, label: e })), hint: t('vertical.mathHint') }
    ]
  });
  const refForm = groupForm(ctx, {
    group: 'refs',
    fields: [1, 2, 3, 4].map((i) => ({ key: `ref${i}`, label: `REF${i}`, type: 'toggle' }))
  });
  forms.push(mathForm, refForm);

  let saveSrc = 'CH1';
  let saveRef = 'REF1';
  const saveRow = h('div', { class: 'row' },
    select(CHANNELS, saveSrc, (v) => (saveSrc = v)),
    h('span', {}, '→'),
    select(REFS, saveRef, (v) => (saveRef = v)),
    button(t('vertical.saveToRef'), async () => {
      await ctx.call('saveWaveformToRef', saveSrc, saveRef);
      ctx.toast(t('vertical.savedToRef', { src: saveSrc, ref: saveRef }), 'ok');
      await refForm.read();
    }, { iconName: 'save' }));

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('vertical.intro')),
      h('span', { class: 'spacer' }),
      button(t('common.readFromDevice'), () => readAll(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' }, channelCard(1), channelCard(2), channelCard(3), channelCard(4)),
    h('div', { class: 'grid grid-2', style: { marginTop: '16px' } },
      card({ title: t('vertical.mathTitle'), sub: t('vertical.mathSub') }, ...mathForm.els),
      card({ title: t('vertical.refTitle'), sub: t('vertical.refSub') },
        h('div', { class: 'grid grid-2' }, ...refForm.els),
        h('div', { style: { marginTop: '8px' } }, saveRow))),
    h('div', { style: { marginTop: '16px' } }, notice(h('span', { html: t('vertical.tips') })))
  );

  async function readAll() {
    if (!ctx.connected) return;
    for (const f of forms) {
      try {
        await f.read();
      } catch {
        // error shown via toast
      }
    }
  }

  ctx.on('connection', (c) => c.connected && readAll());
  ctx.on('instrument-changed-external', readAll);

  return { el, onShow: readAll };
}
