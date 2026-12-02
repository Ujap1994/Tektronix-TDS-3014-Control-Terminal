// Dashboard: instrument status at a glance and front-panel quick actions.

import { h, clear, card, button, toggle } from '../lib/dom.js';
import { formatScale, formatSI } from '../../shared/format.js';
import { TRACE_COLORS } from '../../shared/constants.js';
import { enumLabel } from '../i18n.js';

export function create(ctx) {
  const { t } = ctx;
  let timer = null;
  let visible = false;
  let status = null;

  const tiles = h('div', { class: 'grid grid-4' });
  const channels = h('div', { class: 'grid grid-4', style: { marginTop: '16px' } });
  const autoToggle = toggle(true, (v) => (v ? startPolling() : stopPolling()), t('dashboard.autoRefresh'));

  const act = (label, iconName, fn, variant = '') =>
    button(label, async () => {
      try {
        await fn();
        await refresh();
      } catch {
        // toast shown by ctx.call
      }
    }, { iconName, variant });

  const actions = card(
    { title: t('dashboard.quickActions'), sub: t('dashboard.quickActionsSub') },
    h(
      'div',
      { class: 'row' },
      act(t('quick.run'), 'play', () => ctx.call('run'), 'primary'),
      act(t('quick.stop'), 'stop', () => ctx.call('stop')),
      act(t('quick.single'), 'single', () => ctx.call('single')),
      act(t('quick.autoset'), 'autoset', () => ctx.call('autoset')),
      act(t('dashboard.force'), 'bolt', () => ctx.call('forceTrigger')),
      act(t('dashboard.level50'), 'trigger', () => ctx.call('setLevel50')),
      act(t('dashboard.defaultSetup'), 'refresh', async () => {
        if (await ctx.confirmDanger(t('dashboard.defaultSetupConfirm'))) await ctx.call('factoryDefault');
      }, 'danger')
    )
  );

  const el = h(
    'div',
    {},
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('p', { class: 'view-intro', style: { margin: 0 } }, t('dashboard.intro')),
      h('span', { class: 'spacer' }),
      autoToggle,
      button(t('common.refresh'), () => refresh(), { iconName: 'refresh', small: true })),
    tiles,
    channels,
    h('div', { style: { marginTop: '16px' } }, actions)
  );

  function tile(label, value, sub, color) {
    return h('div', { class: 'tile' },
      h('div', { class: 'label' }, label),
      h('div', { class: 'value', style: color ? { color } : {} }, value),
      sub ? h('div', { class: 'sub' }, sub) : null);
  }

  function render() {
    clear(tiles);
    clear(channels);
    if (!status) return;
    const s = status;
    const runText = s.running
      ? (s.stopAfter === 'SEQuence' ? t('dashboard.single') : t('dashboard.running'))
      : t('dashboard.stopped');
    tiles.append(
      tile(t('dashboard.acquisition'), runText, `${enumLabel('acqMode', s.acqMode)} · ${s.numAcq ?? '—'} ${t('dashboard.acqs')}`,
        s.running ? 'var(--ok)' : 'var(--err)'),
      tile(t('dashboard.triggerState'), enumLabel('trigState', s.triggerState),
        `${s.trigSource} · ${enumLabel('slope', s.trigSlope)} · ${formatSI(s.trigLevel, 'V', 3)}`, 'var(--warn)'),
      tile(t('dashboard.timebase'), `${formatScale(s.timeScale, 's')}/div`,
        `${s.recordLength} ${t('dashboard.points')} · ${formatScale((s.timeScale * 10), 's')} ${t('dashboard.window')}`),
      tile(t('dashboard.triggerMode'), enumLabel('trigMode', s.trigMode), t('dashboard.triggerModeSub'))
    );
    for (let n = 1; n <= 4; n++) {
      const on = s[`ch${n}`];
      const color = TRACE_COLORS[`CH${n}`];
      const tog = toggle(on, async (v) => {
        try {
          await ctx.call('writeGroup', 'channel', { display: v }, n);
          await refresh();
        } catch {
          tog.setValue(!v);
        }
      });
      channels.append(
        h('div', { class: 'card channel', style: { '--ch-color': color, opacity: on ? 1 : 0.6 } },
          h('div', { class: 'card-head', style: { marginBottom: '8px' } },
            h('span', { class: 'ch-badge', style: { '--ch-color': color } }, `CH${n}`),
            h('div', { class: 'actions' }, tog)),
          h('div', { class: 'big-value' }, `${formatScale(s[`ch${n}Scale`], 'V')}/div`),
          h('div', { class: 'muted' }, `${t('vertical.coupling')}: ${enumLabel('coupling', s[`ch${n}Coupling`])}`))
      );
    }
  }

  async function refresh() {
    if (!ctx.connected) return;
    try {
      status = await ctx.callQuiet('readStatus', { quiet: true });
      render();
    } catch {
      // ignore polling errors (shown in log)
    }
  }

  function startPolling() {
    stopPolling();
    if (!visible || !autoToggle.input.checked) return;
    timer = setInterval(refresh, 2000);
  }

  function stopPolling() {
    clearInterval(timer);
    timer = null;
  }

  ctx.on('instrument-changed', () => visible && refresh());
  ctx.on('connection', (c) => {
    if (!c.connected) {
      stopPolling();
      status = null;
      render();
    } else if (visible) {
      refresh();
      startPolling();
    }
  });

  return {
    el,
    onShow() {
      visible = true;
      refresh();
      startPolling();
    },
    onHide() {
      visible = false;
      stopPolling();
    }
  };
}
