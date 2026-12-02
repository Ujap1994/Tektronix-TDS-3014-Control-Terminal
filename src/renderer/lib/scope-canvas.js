// Canvas drawing for the live view (scope-like screen) and the waveform plot.

import { TRACE_COLORS } from '../../shared/constants.js';
import { formatSI, formatScale, isValidNumber } from '../../shared/format.js';

const GRID = '#3c3c3c';
const GRID_STRONG = '#5a5a5a';
const TEXT = '#d0d0d0';
const MUTED = '#8a8a8a';
const ORANGE = '#ff9e1b';

/** Prepares a canvas for crisp drawing at the device pixel ratio. */
export function setupCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function drawGraticule(ctx, x0, y0, div) {
  const w = div * 10;
  const h = div * 8;
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 4]);
  ctx.beginPath();
  for (let i = 1; i < 10; i++) {
    ctx.moveTo(x0 + i * div + 0.5, y0);
    ctx.lineTo(x0 + i * div + 0.5, y0 + h);
  }
  for (let j = 1; j < 8; j++) {
    ctx.moveTo(x0, y0 + j * div + 0.5);
    ctx.lineTo(x0 + w, y0 + j * div + 0.5);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = GRID_STRONG;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, w, h);
  // centre axes with minor ticks
  ctx.beginPath();
  const cx = x0 + w / 2;
  const cy = y0 + h / 2;
  for (let x = x0; x <= x0 + w; x += div / 5) {
    ctx.moveTo(Math.round(x) + 0.5, cy - 4);
    ctx.lineTo(Math.round(x) + 0.5, cy + 4);
  }
  for (let y = y0; y <= y0 + h; y += div / 5) {
    ctx.moveTo(cx - 4, Math.round(y) + 0.5);
    ctx.lineTo(cx + 4, Math.round(y) + 0.5);
  }
  ctx.stroke();
}

/**
 * Draws one frame of the live view.
 * @param {HTMLCanvasElement} canvas
 * @param {object} frame result of Tds3014.liveFrame()
 * @param {object} opts { labels: {run, stop, single, partial}, fps, measurementLabel(type) }
 */
export function drawLiveScreen(canvas, frame, opts = {}) {
  const W = 1000;
  const H = 748;
  const ctx = setupCanvas(canvas, W, H);
  const DIV = 80;
  const GX = 10;
  const GY = 34;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  drawGraticule(ctx, GX, GY, DIV);
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';

  if (!frame) {
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.fillText(opts.emptyText || '', GX + DIV * 5, GY + DIV * 4);
    ctx.textAlign = 'left';
    return;
  }
  const st = frame.status || {};
  const ex = frame.extra || {};
  const recordLength = frame.recordLength || 10000;

  // --- top status line
  ctx.fillStyle = TEXT;
  ctx.fillText('Tek', 12, 17);
  let run = opts.labels?.stop || 'Stop';
  if (st.running) run = st.stopAfter === 'SEQuence' ? opts.labels?.single || 'Single' : opts.labels?.run || 'Run';
  ctx.fillStyle = st.running ? '#55e08f' : '#ff5c5c';
  ctx.fillText(run, 56, 17);
  ctx.fillStyle = ORANGE;
  const trigText = { TRIGGER: "Trig'd", AUTO: 'Auto', READY: 'Ready', ARMED: 'Armed', SAVE: '' }[st.triggerState] ?? '';
  ctx.fillText(trigText, 140, 17);
  ctx.fillStyle = MUTED;
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  if (isValidNumber(st.numAcq)) ctx.fillText(`${st.numAcq} Acqs`, 230, 17);
  if (opts.fps) ctx.fillText(`${opts.fps.toFixed(1)} fps`, 360, 17);
  if (frame.partial && opts.labels?.partial) {
    ctx.fillStyle = '#f5b942';
    ctx.fillText(opts.labels.partial, 470, 17);
  }

  // --- traces
  ctx.save();
  ctx.beginPath();
  ctx.rect(GX, GY, DIV * 10, DIV * 8);
  ctx.clip();
  for (const w of frame.waves || []) {
    if (w.skipped || !w.values) continue;
    const p = w.preamble;
    const countsPerDiv = 25;
    ctx.strokeStyle = TRACE_COLORS[w.source] || '#fff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const n = w.values.length;
    for (let i = 0; i < n; i++) {
      const div = ((w.values[i] - p.yZero) / p.yMult + p.yOff) / countsPerDiv;
      const x = GX + (i / recordLength) * DIV * 10;
      const y = GY + DIV * 4 - div * DIV;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // --- ground markers
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  for (let n = 1; n <= 4; n++) {
    if (!st[`ch${n}`]) continue;
    const pos = ex[`pos${n}`] || 0;
    const y = GY + DIV * 4 - pos * DIV;
    if (y < GY || y > GY + DIV * 8) continue;
    ctx.fillStyle = TRACE_COLORS[`CH${n}`];
    ctx.beginPath();
    ctx.moveTo(GX, y - 7);
    ctx.lineTo(GX + 12, y);
    ctx.lineTo(GX, y + 7);
    ctx.fill();
    ctx.fillText(String(n), GX + 15, y);
  }

  // --- trigger markers
  if (isValidNumber(ex.trigPos)) {
    const tx = GX + (ex.trigPos / 100) * DIV * 10;
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    ctx.moveTo(tx - 7, GY);
    ctx.lineTo(tx + 7, GY);
    ctx.lineTo(tx, GY + 10);
    ctx.fill();
  }
  const tsrc = String(st.trigSource || '');
  const tn = Number(tsrc.replace(/\D/g, ''));
  if (tn >= 1 && tn <= 4 && st[`ch${tn}`] && isValidNumber(st.trigLevel)) {
    const scale = st[`ch${tn}Scale`];
    const div = (st.trigLevel - (ex[`off${tn}`] || 0)) / scale + (ex[`pos${tn}`] || 0);
    const y = GY + DIV * 4 - div * DIV;
    if (y >= GY && y <= GY + DIV * 8) {
      ctx.fillStyle = ORANGE;
      ctx.beginPath();
      ctx.moveTo(GX + DIV * 10, y - 7);
      ctx.lineTo(GX + DIV * 10 - 12, y);
      ctx.lineTo(GX + DIV * 10, y + 7);
      ctx.fill();
    }
  }

  // --- right panel: measurements
  const PX = GX + DIV * 10 + 12;
  ctx.fillStyle = '#16264f';
  ctx.fillRect(PX, GY, W - PX - 8, DIV * 8);
  let my = GY + 22;
  for (const m of frame.measurements || []) {
    if (!m || !m.state) continue;
    const src = String(m.source || '').toUpperCase();
    ctx.fillStyle = TRACE_COLORS[src] || TEXT;
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${src} ${opts.measurementLabel ? opts.measurementLabel(m.type) : m.type}`, PX + 12, my);
    ctx.fillStyle = '#fff';
    ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(formatSI(m.value, opts.measurementUnit ? opts.measurementUnit(m.type) : '', 4), PX + 12, my + 26);
    my += 70;
  }

  // --- bottom readouts
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  let bx = GX;
  const by = GY + DIV * 8 + 20;
  for (let n = 1; n <= 4; n++) {
    if (!st[`ch${n}`]) continue;
    const color = TRACE_COLORS[`CH${n}`];
    ctx.fillStyle = color;
    ctx.fillRect(bx, by - 10, 22, 20);
    ctx.fillStyle = '#000';
    ctx.fillText(String(n), bx + 7, by);
    ctx.fillStyle = color;
    let txt = formatScale(st[`ch${n}Scale`], 'V');
    if (st[`ch${n}Coupling`] === 'AC') txt += ' ~';
    ctx.fillText(txt, bx + 28, by);
    bx += 150;
  }
  const by2 = by + 28;
  ctx.fillStyle = TEXT;
  ctx.fillText(`M ${formatScale(st.timeScale, 's')}`, GX, by2);
  ctx.fillStyle = ORANGE;
  const slope = st.trigSlope === 'FALL' ? '↘' : '↗';
  ctx.fillText(`A ${tsrc} ${slope} ${formatSI(st.trigLevel, 'V', 3)}`, GX + 150, by2);
  ctx.fillStyle = MUTED;
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${recordLength} pts`, GX + 420, by2);
}

/** "Nice" tick spacing for an axis range. */
export function niceStep(range, targetTicks = 8) {
  if (!(range > 0)) return 1;
  const raw = range / targetTicks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return step * mag;
}

/**
 * Plots transferred waveforms with real time/voltage axes.
 * @param {HTMLCanvasElement} canvas
 * @param {object[]} waves results of getWaveforms()
 * @param {object} opts { width, height, xUnit, emptyText, view: {x0, x1} }
 */
export function drawWaveformPlot(canvas, waves, opts = {}) {
  const W = opts.width || 1100;
  const H = opts.height || 520;
  const ctx = setupCanvas(canvas, W, H);
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, W, H);
  const L = 78;
  const R = 16;
  const T = 14;
  const B = 40;
  const pw = W - L - R;
  const ph = H - T - B;
  const valid = (waves || []).filter((w) => w && !w.skipped && w.values && w.values.length);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  if (!valid.length) {
    ctx.strokeStyle = GRID;
    ctx.strokeRect(L + 0.5, T + 0.5, pw, ph);
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.fillText(opts.emptyText || '', L + pw / 2, T + ph / 2);
    ctx.textAlign = 'left';
    return;
  }
  let tMin = Infinity;
  let tMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const w of valid) {
    tMin = Math.min(tMin, w.x0);
    tMax = Math.max(tMax, w.x0 + (w.values.length - 1) * w.dx);
    for (let i = 0; i < w.values.length; i++) {
      const v = w.values[i];
      if (v < vMin) vMin = v;
      if (v > vMax) vMax = v;
    }
  }
  if (opts.view) {
    tMin = opts.view.x0;
    tMax = opts.view.x1;
  }
  if (vMax - vMin < 1e-9) {
    vMax += 0.5;
    vMin -= 0.5;
  }
  const pad = (vMax - vMin) * 0.08;
  vMin -= pad;
  vMax += pad;
  const xOf = (t) => L + ((t - tMin) / (tMax - tMin)) * pw;
  const yOf = (v) => T + (1 - (v - vMin) / (vMax - vMin)) * ph;

  // grid + labels
  ctx.strokeStyle = GRID;
  ctx.fillStyle = MUTED;
  ctx.lineWidth = 1;
  const xs = niceStep(tMax - tMin, 10);
  ctx.textAlign = 'center';
  ctx.beginPath();
  for (let t = Math.ceil(tMin / xs) * xs; t <= tMax + xs * 1e-6; t += xs) {
    const x = Math.round(xOf(t)) + 0.5;
    ctx.moveTo(x, T);
    ctx.lineTo(x, T + ph);
    ctx.fillText(formatSI(t, opts.xUnit || 's', 3), x, T + ph + 18);
  }
  const ys = niceStep(vMax - vMin, 8);
  ctx.textAlign = 'right';
  for (let v = Math.ceil(vMin / ys) * ys; v <= vMax + ys * 1e-6; v += ys) {
    const y = Math.round(yOf(v)) + 0.5;
    ctx.moveTo(L, y);
    ctx.lineTo(L + pw, y);
    ctx.fillText(formatSI(Math.abs(v) < ys * 1e-6 ? 0 : v, valid[0].yUnit || 'V', 3), L - 8, y + 4);
  }
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.strokeStyle = GRID_STRONG;
  ctx.strokeRect(L + 0.5, T + 0.5, pw, ph);
  // zero / trigger lines
  ctx.strokeStyle = 'rgba(255,158,27,0.6)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  if (tMin < 0 && tMax > 0) {
    ctx.moveTo(Math.round(xOf(0)) + 0.5, T);
    ctx.lineTo(Math.round(xOf(0)) + 0.5, T + ph);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // traces (min/max decimation per pixel column)
  ctx.save();
  ctx.beginPath();
  ctx.rect(L, T, pw, ph);
  ctx.clip();
  for (const w of valid) {
    ctx.strokeStyle = TRACE_COLORS[w.source] || '#fff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const n = w.values.length;
    const i0 = Math.max(0, Math.floor((tMin - w.x0) / w.dx));
    const i1 = Math.min(n - 1, Math.ceil((tMax - w.x0) / w.dx));
    const samplesPerPx = (i1 - i0) / pw;
    if (samplesPerPx <= 2) {
      for (let i = i0; i <= i1; i++) {
        const x = xOf(w.x0 + i * w.dx);
        const y = yOf(w.values[i]);
        if (i === i0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    } else {
      for (let px = 0; px < pw; px++) {
        const a = i0 + Math.floor(px * samplesPerPx);
        const b = Math.min(i1, i0 + Math.floor((px + 1) * samplesPerPx));
        let mn = Infinity;
        let mx = -Infinity;
        for (let i = a; i <= b; i++) {
          const v = w.values[i];
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
        if (px === 0) ctx.moveTo(L + px, yOf(mx));
        ctx.lineTo(L + px, yOf(mx));
        ctx.lineTo(L + px, yOf(mn));
      }
    }
    ctx.stroke();
  }
  ctx.restore();

  // legend
  let lx = L + 10;
  for (const w of valid) {
    ctx.fillStyle = TRACE_COLORS[w.source] || '#fff';
    ctx.fillRect(lx, T + 10, 14, 4);
    ctx.fillText(w.source, lx + 20, T + 16);
    lx += 70;
  }
  return { tMin, tMax };
}
