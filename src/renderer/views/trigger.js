// Trigger view: mode, type, edge/video/pulse settings, level, holdoff.

import { h, card, button, notice } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { enumOptions, enumLabel } from '../i18n.js';
import {
  TRIG_MODES, TRIG_TYPES, TRIG_SOURCES, TRIG_SLOPES, TRIG_COUPLINGS, CHANNELS,
  VIDEO_STANDARDS, VIDEO_FIELDS, PULSE_CLASSES, PULSE_WHEN, PULSE_POLARITY
} from '../../shared/constants.js';

export function create(ctx) {
  const { t } = ctx;
  let timer = null;
  const stateChip = h('span', { class: 'chip', id: 'trigger-state' }, '—');

  const main = groupForm(ctx, {
    group: 'trigger',
    fields: [
      { key: 'type', label: t('trigger.type'), type: 'segmented', options: enumOptions('trigType', TRIG_TYPES), hint: t('trigger.typeHint') },
      { key: 'mode', label: t('trigger.mode'), type: 'segmented', options: enumOptions('trigMode', TRIG_MODES), hint: t('trigger.modeHint') },
      { key: 'level', label: t('trigger.level'), type: 'si', unit: 'V' },
      { key: 'holdoff', label: t('trigger.holdoff'), type: 'si', unit: 's', hint: t('trigger.holdoffHint') },
      { key: 'edgeSource', label: t('trigger.source'), type: 'select', options: TRIG_SOURCES.map((s) => ({ value: s, label: enumLabel('trigSource', s) })) },
      { key: 'edgeSlope', label: t('trigger.slope'), type: 'segmented', options: enumOptions('slope', TRIG_SLOPES) },
      { key: 'edgeCoupling', label: t('trigger.coupling'), type: 'select', options: enumOptions('trigCoupling', TRIG_COUPLINGS), hint: t('trigger.couplingHint') }
    ],
    onChange: (key, v) => key === 'type' && showType(v)
  });
  const edgeKeys = ['edgeSource', 'edgeSlope', 'edgeCoupling', 'level'];

  const video = groupForm(ctx, {
    group: 'triggerVideo',
    fields: [
      { key: 'videoSource', label: t('trigger.source'), type: 'select', options: CHANNELS },
      { key: 'videoStandard', label: t('trigger.videoStandard'), type: 'segmented', options: enumOptions('videoStandard', VIDEO_STANDARDS) },
      { key: 'videoField', label: t('trigger.videoField'), type: 'select', options: enumOptions('videoField', VIDEO_FIELDS) }
    ]
  });
  const pulse = groupForm(ctx, {
    group: 'triggerPulse',
    fields: [
      { key: 'pulseSource', label: t('trigger.source'), type: 'select', options: CHANNELS },
      { key: 'pulseClass', label: t('trigger.pulseClass'), type: 'segmented', options: enumOptions('pulseClass', PULSE_CLASSES) },
      { key: 'pulsePolarity', label: t('trigger.polarity'), type: 'segmented', options: enumOptions('polarity', PULSE_POLARITY) },
      { key: 'pulseWhen', label: t('trigger.when'), type: 'select', options: enumOptions('when', PULSE_WHEN) },
      { key: 'pulseWidth', label: t('trigger.width'), type: 'si', unit: 's' }
    ]
  });

  const videoCard = card({ title: t('trigger.videoTitle'), sub: t('trigger.videoSub') }, ...video.els);
  const pulseCard = card({ title: t('trigger.pulseTitle'), sub: t('trigger.pulseSub') },
    notice(t('trigger.moduleHint'), 'warn'), ...pulse.els);
  const logicCard = card({ title: t('trigger.logicTitle') }, notice(h('span', { html: t('trigger.logicHint') }), 'warn'));

  function showType(type) {
    const tp = String(type || 'EDGe');
    const isEdge = tp === 'EDGe';
    for (const k of edgeKeys) main.rows[k].style.display = isEdge || k === 'level' ? '' : 'none';
    videoCard.style.display = tp === 'VIDeo' ? '' : 'none';
    pulseCard.style.display = tp === 'PULse' ? '' : 'none';
    logicCard.style.display = tp === 'LOGIc' ? '' : 'none';
    if (tp === 'VIDeo') video.read().catch(() => {});
    if (tp === 'PULse') pulse.read().catch(() => {});
  }

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('trigger.intro')),
      h('span', { class: 'spacer' }),
      button(t('common.readFromDevice'), () => read(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' },
      card({ title: t('trigger.title'), actions: [h('span', { class: 'muted', style: { fontSize: '12px' } }, t('trigger.state')), stateChip] },
        ...main.els,
        h('div', { class: 'row', style: { marginTop: '6px' } },
          button(t('dashboard.level50'), async () => {
            await ctx.call('setLevel50');
            await main.read();
          }, { iconName: 'trigger' }),
          button(t('dashboard.force'), () => ctx.call('forceTrigger'), { iconName: 'bolt' }))),
      h('div', { class: 'stack' }, videoCard, pulseCard, logicCard,
        notice(h('span', { html: t('trigger.tips') }))))
  );

  async function pollState() {
    try {
      const s = await ctx.callQuiet('readStatus', { quiet: true });
      stateChip.textContent = enumLabel('trigState', s.triggerState);
      stateChip.className = `chip ${s.triggerState === 'TRIGGER' ? 'ok' : s.triggerState === 'READY' || s.triggerState === 'ARMED' ? 'warn' : ''}`;
    } catch {
      // ignore
    }
  }

  async function read() {
    if (!ctx.connected) return;
    try {
      const v = await main.read();
      showType(v.type);
      pollState();
    } catch {
      // toast shown
    }
  }

  ctx.on('connection', (c) => c.connected && read());
  showType('EDGe');

  return {
    el,
    onShow() {
      read();
      clearInterval(timer);
      timer = setInterval(() => ctx.connected && pollState(), 1500);
    },
    onHide() {
      clearInterval(timer);
    }
  };
}
