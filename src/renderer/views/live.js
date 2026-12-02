// Live view: continuously transfers the displayed waveforms (CURVe?) and draws
// them like the instrument's screen. This is the fastest way to "see" the
// scope over RS-232 – a real screen image (hard copy) takes 10–80 s.

import { h, card, button, select, toggle, notice, dataUrlToBase64 } from '../lib/dom.js';
import { drawLiveScreen } from '../lib/scope-canvas.js';
import { fileTimestamp } from '../../shared/format.js';
import { measurementUnit } from '../../shared/measure.js';
import { enumLabel } from '../i18n.js';
import { MEAS_TYPES, matchEnum } from '../../shared/constants.js';

const MEAS_IDS = MEAS_TYPES.map((m) => m.id);

export function create(ctx) {
  const { t } = ctx;
  const cfg = { ...ctx.settings.live };
  let running = false;
  let frame = null;
  let fps = 0;
  let lastFrameTime = 0;
  let loopToken = 0;

  const canvas = h('canvas', { id: 'live-canvas' });
  const startBtn = button(t('live.start'), () => start(), { variant: 'primary', iconName: 'play', id: 'live-start' });
  const stopBtn = button(t('live.stop'), () => stop(), { iconName: 'stop' });
  const pointsSel = select(
    [500, 1000, 2500, 10000].map((p) => ({ value: p, label: `${p} ${t('live.pointsUnit')}` })),
    cfg.points,
    (v) => {
      cfg.points = v;
      ctx.saveSettings({ live: cfg });
    }
  );
  const intervalSel = select(
    [0, 100, 200, 500, 1000, 2000].map((ms) => ({ value: ms, label: ms ? `${ms} ms` : t('live.asFastAsPossible') })),
    cfg.intervalMs,
    (v) => {
      cfg.intervalMs = v;
      ctx.saveSettings({ live: cfg });
    }
  );
  const measToggle = toggle(cfg.showMeasurements, (v) => {
    cfg.showMeasurements = v;
    ctx.saveSettings({ live: cfg });
  }, t('live.showMeasurements'));
  const info = h('div', { class: 'muted', style: { fontSize: '12.5px' } });
  const fastBtn = button(t('live.switchFast'), async () => {
    await ctx.call('writeGroup', 'horizontal', { recordLength: 500 });
    ctx.toast(t('live.switchedFast'), 'ok');
  }, { small: true });
  const hint = notice(h('span', {}, t('live.speedHint'), ' ', fastBtn));

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('live.intro')),
    hint,
    h('div', { class: 'row', style: { marginBottom: '12px' } },
      startBtn, stopBtn,
      h('span', { class: 'muted' }, t('live.points')), pointsSel,
      h('span', { class: 'muted' }, t('live.interval')), intervalSel,
      measToggle,
      h('span', { class: 'spacer' }),
      button(t('live.savePng'), () => savePng(), { iconName: 'save' })),
    h('div', { class: 'scope-wrap' }, canvas),
    h('div', { class: 'row', style: { marginTop: '10px' } }, info),
    h('div', { style: { marginTop: '16px' } },
      card({ title: t('live.whyTitle') }, h('p', { class: 'muted', style: { margin: 0, lineHeight: 1.55 }, html: t('live.whyText') })))
  );

  const labels = () => ({ run: 'Run', stop: 'Stop', single: 'Single', partial: t('live.partial') });

  function draw() {
    drawLiveScreen(canvas, frame, {
      fps,
      labels: labels(),
      emptyText: t('live.empty'),
      measurementLabel: (type) => enumLabel('measShort', matchEnum(String(type), MEAS_IDS)),
      measurementUnit
    });
  }

  function updateButtons() {
    startBtn.disabled = running || !ctx.connected;
    stopBtn.disabled = !running;
    ctx.setNavLive('live', running);
  }

  async function loop(token) {
    while (running && token === loopToken) {
      const t0 = performance.now();
      try {
        frame = await ctx.callQuiet('liveFrame', { maxPoints: cfg.points, measurements: cfg.showMeasurements });
        const now = performance.now();
        if (lastFrameTime) fps = fps ? fps * 0.7 + (1000 / (now - lastFrameTime)) * 0.3 : 1000 / (now - lastFrameTime);
        lastFrameTime = now;
        draw();
        info.textContent = t('live.stats', {
          ms: Math.round(now - t0),
          fps: fps.toFixed(1),
          n: (frame.waves || []).filter((w) => !w.skipped).length
        });
      } catch (err) {
        info.textContent = err.message;
        if (!ctx.connected) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      const wait = cfg.intervalMs - (performance.now() - t0);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
  }

  function start() {
    if (running || !ctx.connected) return;
    running = true;
    fps = 0;
    lastFrameTime = 0;
    loopToken++;
    updateButtons();
    loop(loopToken);
  }

  function stop() {
    running = false;
    loopToken++;
    updateButtons();
  }

  async function savePng() {
    const name = `${ctx.settings.screenshot.prefix || 'TDS3014'}_live_${fileTimestamp()}.png`;
    const data = dataUrlToBase64(canvas.toDataURL('image/png'));
    const file = await ctx.api.saveFile({ defaultName: name, filters: [{ name: 'PNG', extensions: ['png'] }], data, encoding: 'base64', folder: ctx.settings.screenshot.folder });
    if (file) ctx.toast(t('common.savedTo', { file }), 'ok');
  }

  ctx.on('connection', (c) => {
    if (!c.connected) stop();
    updateButtons();
  });
  ctx.on('theme', draw);

  draw();
  updateButtons();

  return {
    el,
    onShow() {
      draw();
      updateButtons();
    },
    // keep running in the background only while visible
    onHide() {
      stop();
    }
  };
}
