// Acquisition view: acquisition mode, averaging/envelope count, run/stop.

import { h, card, button, notice, clear } from '../lib/dom.js';
import { groupForm } from '../lib/group-form.js';
import { enumOptions } from '../i18n.js';
import { ACQ_MODES, AVG_COUNTS, ENV_COUNTS, STOP_AFTER } from '../../shared/constants.js';

export function create(ctx) {
  const { t } = ctx;
  let timer = null;
  const counter = h('div', { class: 'big-value', id: 'acq-counter' }, '—');
  const runState = h('span', { class: 'chip' }, '—');
  const modeInfo = h('div');

  const form = groupForm(ctx, {
    group: 'acquire',
    fields: [
      { key: 'mode', label: t('acquisition.mode'), type: 'segmented', options: enumOptions('acqMode', ACQ_MODES) },
      { key: 'numAvg', label: t('acquisition.numAvg'), type: 'select', options: AVG_COUNTS, hint: t('acquisition.numAvgHint') },
      { key: 'numEnv', label: t('acquisition.numEnv'), type: 'select', options: ENV_COUNTS.map((v) => ({ value: v, label: v === 'INFInite' ? '∞' : String(v) })) },
      { key: 'stopAfter', label: t('acquisition.stopAfter'), type: 'segmented', options: enumOptions('stopAfter', STOP_AFTER) }
    ],
    onChange: (_k, _v, values) => renderMode(values.mode)
  });

  function renderMode(mode) {
    clear(modeInfo);
    const key = { SAMple: 'sample', PEAKdetect: 'peak', AVErage: 'average', ENVelope: 'envelope' }[mode];
    if (key) modeInfo.append(h('p', { style: { margin: 0, lineHeight: 1.55 } }, t(`acquisition.explain.${key}`)));
    form.rows.numAvg.style.display = mode === 'AVErage' ? '' : 'none';
    form.rows.numEnv.style.display = mode === 'ENVelope' ? '' : 'none';
  }

  const act = (label, iconName, method, variant) => button(label, async () => {
    await ctx.call(method);
    await read();
  }, { iconName, variant });

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('acquisition.intro')),
      h('span', { class: 'spacer' }),
      button(t('common.readFromDevice'), () => read(), { iconName: 'refresh', small: true })),
    h('div', { class: 'grid grid-2' },
      card({ title: t('acquisition.title') }, ...form.els),
      h('div', { class: 'stack' },
        card({ title: t('acquisition.control'), actions: runState },
          h('div', { class: 'muted' }, t('acquisition.count')),
          counter,
          h('div', { class: 'row', style: { marginTop: '10px' } },
            act(t('quick.run'), 'play', 'run', 'primary'),
            act(t('quick.stop'), 'stop', 'stop'),
            act(t('quick.single'), 'single', 'single'))),
        card({ title: t('acquisition.modeExplainTitle') }, modeInfo),
        notice(h('span', { html: t('acquisition.tips') }))))
  );

  async function poll() {
    try {
      const s = await ctx.callQuiet('readStatus', { quiet: true });
      counter.textContent = Number.isFinite(s.numAcq) ? String(s.numAcq) : '—';
      runState.textContent = s.running ? t('dashboard.running') : t('dashboard.stopped');
      runState.className = `chip ${s.running ? 'ok' : 'err'}`;
    } catch {
      // ignore
    }
  }

  async function read() {
    if (!ctx.connected) return;
    try {
      const v = await form.read();
      renderMode(v.mode);
      poll();
    } catch {
      // toast shown
    }
  }

  ctx.on('connection', (c) => c.connected && read());
  renderMode('SAMple');

  return {
    el,
    onShow() {
      read();
      clearInterval(timer);
      timer = setInterval(() => ctx.connected && poll(), 1000);
    },
    onHide() {
      clearInterval(timer);
    }
  };
}
