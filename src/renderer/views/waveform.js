// Waveform view: transfer waveform data (CURVe?), plot, statistics, export.

import { h, clear, card, button, select, segmented, siInput, progressBar, notice, textToBase64, dataUrlToBase64 } from '../lib/dom.js';
import { drawWaveformPlot } from '../lib/scope-canvas.js';
import { wavesToCsv, wavesToJson } from '../lib/export.js';
import { WAVE_SOURCES, TRACE_COLORS, DATA_ENCODINGS } from '../../shared/constants.js';
import { formatSI, formatBytes, fileTimestamp } from '../../shared/format.js';
import { summarize } from '../../shared/measure.js';
import { enumOptions } from '../i18n.js';

export function create(ctx) {
  const { t } = ctx;
  const cfg = { ...ctx.settings.waveform, start: 1, stop: 10000 };
  let waves = [];
  let view = null;

  const sourceBoxes = WAVE_SOURCES.map((src) => {
    const input = h('input', { type: 'checkbox', checked: cfg.sources.includes(src) });
    input.addEventListener('change', () => {
      cfg.sources = WAVE_SOURCES.filter((s, i) => sourceBoxes[i].input.checked);
      ctx.saveSettings({ waveform: { sources: cfg.sources } });
      updateEstimate();
    });
    const el = h('label', { class: 'check-chip', style: { '--ch-color': TRACE_COLORS[src] } }, input, src);
    el.input = input;
    return el;
  });

  const encSeg = segmented(enumOptions('encoding', DATA_ENCODINGS), cfg.encoding, (v) => {
    cfg.encoding = v;
    ctx.saveSettings({ waveform: { encoding: v } });
    updateEstimate();
  });
  const widthSeg = segmented([{ value: 1, label: t('waveform.width1') }, { value: 2, label: t('waveform.width2') }], cfg.width, (v) => {
    cfg.width = v;
    ctx.saveSettings({ waveform: { width: v } });
    updateEstimate();
  });
  const startIn = siInput(cfg.start, '', (v) => {
    cfg.start = Math.max(1, Math.round(v));
    updateEstimate();
  }, { digits: 6 });
  const stopIn = siInput(cfg.stop, '', (v) => {
    cfg.stop = Math.max(1, Math.round(v));
    updateEstimate();
  }, { digits: 6 });
  const rangeSel = select(
    [
      { value: 'all', label: t('waveform.rangeAll') },
      { value: 'first500', label: t('waveform.rangeFirst500') },
      { value: 'custom', label: t('waveform.rangeCustom') }
    ],
    'all',
    (v) => {
      if (v === 'all') {
        cfg.start = 1;
        cfg.stop = 10000;
      } else if (v === 'first500') {
        cfg.start = 1;
        cfg.stop = 500;
      }
      startIn.setValue(cfg.start);
      stopIn.setValue(cfg.stop);
      customRow.style.display = v === 'custom' ? '' : 'none';
      updateEstimate();
    }
  );
  const customRow = h('div', { class: 'row', style: { display: 'none' } },
    h('span', { class: 'muted' }, t('waveform.start')), startIn,
    h('span', { class: 'muted' }, t('waveform.stop')), stopIn);

  const fetchBtn = button(t('waveform.fetch'), () => fetchWaves(), { variant: 'primary', iconName: 'download', id: 'wave-fetch' });
  const cancelBtn = button(t('common.cancel'), () => ctx.api.abort(), { iconName: 'close' });
  cancelBtn.style.display = 'none';
  const prog = progressBar();
  const progText = h('div', { class: 'muted', style: { fontSize: '12.5px', marginTop: '6px' } });
  const progBox = h('div', { style: { display: 'none', marginTop: '10px' } }, prog, progText);
  const estimate = h('div', { class: 'muted', style: { fontSize: '12.5px' } });

  const canvas = h('canvas', { id: 'wave-canvas' });
  const statsBox = h('div');

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('waveform.intro')),
    h('div', { class: 'grid', style: { gridTemplateColumns: 'minmax(330px, 380px) minmax(0, 1fr)' } },
      h('div', { class: 'stack' },
        card({ title: t('waveform.transferTitle') },
          h('div', { class: 'field wide' }, h('label', {}, t('waveform.sources')), h('div', { class: 'checkbox-list' }, sourceBoxes)),
          h('div', { class: 'field wide' }, h('label', {}, t('waveform.encoding')), encSeg),
          h('div', { class: 'field wide' }, h('label', {}, t('waveform.width')), widthSeg),
          h('div', { class: 'field wide' }, h('label', {}, t('waveform.range')), rangeSel),
          customRow,
          estimate,
          h('div', { class: 'row', style: { marginTop: '12px' } }, fetchBtn, cancelBtn),
          progBox),
        card({ title: t('waveform.exportTitle') },
          h('div', { class: 'row' },
            button('CSV', () => exportFile('csv'), { iconName: 'download' }),
            button('JSON', () => exportFile('json'), { iconName: 'download' }),
            button('PNG', () => exportFile('png'), { iconName: 'save' }),
            button(t('waveform.copyCsv'), async () => {
              await ctx.api.copyText(wavesToCsv(waves, '\t'));
              ctx.toast(t('common.copied'), 'ok');
            }, { iconName: 'copy' }))),
        notice(h('span', { html: t('waveform.tips') }))),
      h('div', { class: 'stack' },
        h('div', { class: 'scope-wrap' }, canvas,
          h('div', { class: 'row', style: { position: 'absolute', right: '16px', top: '14px' } },
            button('', () => zoom(0.5), { iconName: 'search', small: true, title: t('waveform.zoomIn') }),
            button('1:1', () => {
              view = null;
              draw();
            }, { small: true, title: t('waveform.zoomReset') }))),
        card({ title: t('waveform.statsTitle') }, statsBox)))
  );

  canvas.addEventListener('wheel', (e) => {
    if (!waves.length) return;
    e.preventDefault();
    zoom(e.deltaY < 0 ? 0.8 : 1.25, e.offsetX / canvas.clientWidth);
  }, { passive: false });

  function zoom(factor, anchor = 0.5) {
    const r = drawWaveformPlot(canvas, waves, { view, emptyText: t('waveform.empty') });
    if (!r) return;
    const span = (r.tMax - r.tMin) * factor;
    const center = r.tMin + (r.tMax - r.tMin) * anchor;
    view = { x0: center - span * anchor, x1: center + span * (1 - anchor) };
    draw();
  }

  function draw() {
    drawWaveformPlot(canvas, waves, { view, emptyText: t('waveform.empty') });
  }

  function updateEstimate() {
    const baud = ctx.state.conn.baudRate || 9600;
    const pts = Math.max(1, cfg.stop - cfg.start + 1);
    const bytesPer = cfg.encoding === 'ASCIi' ? 4.5 : cfg.width;
    const total = pts * bytesPer * Math.max(1, cfg.sources.length);
    estimate.textContent = t('waveform.estimate', { size: formatBytes(Math.round(total)), seconds: Math.ceil((total * 10) / baud) });
  }

  function renderStats() {
    clear(statsBox);
    const valid = waves.filter((w) => !w.skipped);
    if (!waves.length) {
      statsBox.append(h('p', { class: 'muted' }, t('waveform.noData')));
      return;
    }
    const table = h('table', { class: 'data' },
      h('tr', {}, ...['source', 'points', 'dt', 'min', 'max', 'pk2pk', 'mean', 'rms', 'freq'].map((k) => h('th', {}, t(`waveform.col.${k}`)))));
    for (const w of valid) {
      const s = summarize(w.values, w.dx);
      table.append(h('tr', {},
        h('td', {}, h('span', { class: 'ch-badge', style: { '--ch-color': TRACE_COLORS[w.source] } }, w.source)),
        h('td', {}, String(s.points)),
        h('td', {}, formatSI(w.dx, 's', 3)),
        h('td', {}, formatSI(s.min, w.yUnit, 4)),
        h('td', {}, formatSI(s.max, w.yUnit, 4)),
        h('td', {}, formatSI(s.pk2pk, w.yUnit, 4)),
        h('td', {}, formatSI(s.mean, w.yUnit, 4)),
        h('td', {}, formatSI(s.rms, w.yUnit, 4)),
        h('td', {}, formatSI(s.frequency, 'Hz', 5))));
    }
    statsBox.append(table);
    for (const w of waves.filter((x) => x.skipped)) {
      statsBox.append(h('p', { class: 'muted', style: { fontSize: '12.5px' } }, t('waveform.skipped', { src: w.source })));
    }
  }

  async function fetchWaves() {
    if (!cfg.sources.length) {
      ctx.toast(t('waveform.noSources'), 'warn');
      return;
    }
    fetchBtn.disabled = true;
    cancelBtn.style.display = '';
    progBox.style.display = '';
    prog.set(null);
    progText.textContent = t('waveform.transferring');
    const off = ctx.on('progress', (p) => {
      if (p.method !== 'getWaveforms') return;
      prog.set(p.total ? p.received / p.total : null);
      progText.textContent = `${p.source}: ${formatBytes(p.received)} / ${formatBytes(p.total)}`;
    });
    const t0 = performance.now();
    try {
      waves = await ctx.call('getWaveforms', cfg.sources, { encoding: cfg.encoding, width: cfg.width, start: cfg.start, stop: cfg.stop });
      view = null;
      draw();
      renderStats();
      prog.set(1);
      progText.textContent = t('waveform.done', { seconds: ((performance.now() - t0) / 1000).toFixed(1) });
    } catch (err) {
      progText.textContent = err.message;
    } finally {
      off();
      fetchBtn.disabled = false;
      cancelBtn.style.display = 'none';
    }
  }

  async function exportFile(kind) {
    if (!waves.some((w) => !w.skipped)) {
      ctx.toast(t('waveform.noData'), 'warn');
      return;
    }
    const base = `${ctx.settings.screenshot.prefix || 'TDS3014'}_waveform_${fileTimestamp()}`;
    let data;
    let filters;
    if (kind === 'csv') {
      data = textToBase64(wavesToCsv(waves));
      filters = [{ name: 'CSV', extensions: ['csv'] }];
    } else if (kind === 'json') {
      const idn = ctx.state.conn.idn || {};
      data = textToBase64(wavesToJson(waves, { instrument: idn.model, exported: new Date().toISOString() }));
      filters = [{ name: 'JSON', extensions: ['json'] }];
    } else {
      data = dataUrlToBase64(canvas.toDataURL('image/png'));
      filters = [{ name: 'PNG', extensions: ['png'] }];
    }
    const file = await ctx.api.saveFile({ defaultName: `${base}.${kind}`, filters, data, encoding: 'base64', folder: ctx.settings.screenshot.folder });
    if (file) ctx.toast(t('common.savedTo', { file }), 'ok');
  }

  ctx.on('theme', draw);
  draw();
  renderStats();

  return {
    el,
    onShow() {
      updateEstimate();
      draw();
    }
  };
}
