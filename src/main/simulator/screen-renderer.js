// Renders the simulator's virtual 640×480 screen into an indexed image,
// imitating the layout of a TDS3000 display (graticule, traces, readouts).

import { glyph } from './font5x7.js';
import { formatSI, formatScale } from '../../shared/format.js';

export const W = 640;
export const H = 480;
const GX = 8;
const GY = 26;
const DIV = 50;
const GW = DIV * 10;
const GH = DIV * 8;

export const C = {
  BG: 0, GRID: 1, TEXT: 2, WHITE: 3, CH1: 4, CH2: 5, CH3: 6, CH4: 7,
  MATH: 8, REF: 9, PANEL: 10, TRIG: 11, DIM: 12, CURSOR: 13, BOX: 14, BLACK: 15
};

const PALETTE_NORMAL = [
  [0, 0, 0], [78, 78, 78], [205, 205, 205], [255, 255, 255],
  [242, 215, 43], [56, 198, 244], [244, 95, 178], [85, 224, 143],
  [255, 92, 92], [232, 232, 232], [22, 38, 92], [255, 158, 27],
  [140, 140, 140], [255, 255, 255], [38, 38, 38], [0, 0, 0]
];

const PALETTE_INKSAVER = [
  [255, 255, 255], [185, 185, 185], [40, 40, 40], [0, 0, 0],
  [170, 132, 0], [0, 116, 186], [186, 28, 116], [0, 134, 58],
  [200, 0, 0], [90, 90, 90], [222, 230, 246], [205, 105, 0],
  [120, 120, 120], [0, 0, 0], [236, 236, 236], [0, 0, 0]
];

class IndexedCanvas {
  constructor(w, h, bg) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h).fill(bg);
  }

  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }

  hline(x0, x1, y, c, dash = 0) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      if (!dash || Math.floor(x / dash) % 2 === 0) this.set(x, y, c);
    }
  }

  vline(x, y0, y1, c, dash = 0) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
      if (!dash || Math.floor(y / dash) % 2 === 0) this.set(x, y, c);
    }
  }

  fillRect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }

  rect(x, y, w, h, c) {
    this.hline(x, x + w - 1, y, c);
    this.hline(x, x + w - 1, y + h - 1, c);
    this.vline(x, y, y + h - 1, c);
    this.vline(x + w - 1, y, y + h - 1, c);
  }

  /** Draws text with the 5×7 font; scale 2 gives 10×14 pixel glyphs on a 12 px grid. */
  text(x, y, str, c, scale = 2) {
    let cx = x;
    for (const ch of String(str)) {
      const cols = glyph(ch);
      for (let col = 0; col < 5; col++) {
        const bits = cols[col];
        for (let row = 0; row < 8; row++) {
          if (bits & (1 << row)) this.fillRect(cx + col * scale, y + row * scale, scale, scale, c);
        }
      }
      cx += 6 * scale;
    }
    return cx;
  }
}

const CH_COLORS = [C.CH1, C.CH2, C.CH3, C.CH4];

/** Converts a voltage to a screen y coordinate. */
function yOf(v, scale, position, offset = 0) {
  const div = (v - offset) / scale + position;
  return GY + GH / 2 - div * DIV;
}

function drawGraticule(cv, style) {
  const right = GX + GW;
  const bottom = GY + GH;
  cv.rect(GX, GY, GW + 1, GH + 1, C.GRID);
  if (style === 'FRAme') return;
  const cxm = GX + GW / 2;
  const cym = GY + GH / 2;
  if (style === 'FULl' || style === 'GRId') {
    for (let i = 1; i < 10; i++) {
      const x = GX + i * DIV;
      for (let y = GY; y <= bottom; y += 5) cv.set(x, y, C.GRID);
    }
    for (let j = 1; j < 8; j++) {
      const y = GY + j * DIV;
      for (let x = GX; x <= right; x += 5) cv.set(x, y, C.GRID);
    }
  }
  if (style === 'FULl' || style === 'CROSSHair') {
    for (let y = GY; y <= bottom; y += 2) cv.set(cxm, y, C.GRID);
    for (let x = GX; x <= right; x += 2) cv.set(x, cym, C.GRID);
    // minor ticks (5 per division) on the centre lines
    for (let x = GX; x <= right; x += DIV / 5) cv.vline(x, cym - 3, cym + 3, C.GRID);
    for (let y = GY; y <= bottom; y += DIV / 5) cv.hline(cxm - 3, cxm + 3, y, C.GRID);
  }
}

/** Draws a record (volts) as a YT trace using min/max per pixel column. */
function drawTrace(cv, rec, color, scale, position, offset, dotsOnly) {
  const n = rec.length;
  if (!n) return;
  let prevTop = null;
  let prevBot = null;
  const clip = (y) => Math.max(GY, Math.min(GY + GH, y));
  for (let px = 0; px < GW; px++) {
    const i0 = Math.floor((px * n) / GW);
    const i1 = Math.max(i0 + 1, Math.floor(((px + 1) * n) / GW));
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = i0; i < i1 && i < n; i++) {
      const y = yOf(rec[i], scale, position, offset);
      if (y < mn) mn = y;
      if (y > mx) mx = y;
    }
    if (!Number.isFinite(mn)) continue;
    const x = GX + px;
    if (dotsOnly) {
      cv.set(x, clip(mn), color);
      cv.set(x, clip(mx), color);
      continue;
    }
    let top = mn;
    let bot = mx;
    if (prevTop !== null) {
      top = Math.min(top, prevBot);
      bot = Math.max(bot, prevTop);
    }
    cv.vline(x, Math.round(clip(top)), Math.round(clip(bot)), color);
    prevTop = mn;
    prevBot = mx;
  }
}

function drawGroundMarker(cv, y, color, label) {
  if (y < GY || y > GY + GH) return;
  for (let k = 0; k < 6; k++) cv.vline(GX + 1 + k, Math.round(y) - (5 - k), Math.round(y) + (5 - k), color);
  cv.text(GX + 9, Math.round(y) - 4, label, color, 1);
}

function drawTriggerMarkers(cv, model) {
  const tx = GX + (model.hor.triggerPosition / 100) * GW;
  // small "T" style marker at the top of the graticule
  for (let k = 0; k < 6; k++) cv.hline(Math.round(tx) - (5 - k), Math.round(tx) + (5 - k), GY + 1 + k, C.TRIG);
  const src = model.channels.find((c) => `CH${c.n}` === model.trig.source);
  if (src && src.display) {
    const y = Math.round(yOf(model.trig.level, src.scale, src.position, src.offset));
    if (y >= GY && y <= GY + GH) {
      for (let k = 0; k < 6; k++) cv.vline(GX + GW - 1 - k, y - (5 - k), y + (5 - k), C.TRIG);
    }
  }
}

function drawCursors(cv, model) {
  const cur = model.cursor;
  if (!cur || cur.function === 'OFF') return;
  const srcCh = model.channels.find((c) => `CH${c.n}` === cur.source) || model.channels[0];
  if (cur.function === 'HBArs') {
    for (const v of [cur.hbar1, cur.hbar2]) {
      const y = Math.round(yOf(v, srcCh.scale, srcCh.position, srcCh.offset));
      if (y >= GY && y <= GY + GH) cv.hline(GX, GX + GW, y, C.CURSOR, 3);
    }
  } else if (cur.function === 'VBArs') {
    const tdiv = model.hor.scale;
    const t0 = -(model.hor.triggerPosition / 100) * 10 * tdiv;
    for (const t of [cur.vbar1, cur.vbar2]) {
      const x = Math.round(GX + ((t - t0) / (10 * tdiv)) * GW);
      if (x >= GX && x <= GX + GW) cv.vline(x, GY, GY + GH, C.CURSOR, 3);
    }
  }
}

function drawPanel(cv, model) {
  const px = 516;
  cv.fillRect(px, GY, 120, GH + 1, C.PANEL);
  let y = GY + 6;
  for (const m of model.measurements) {
    if (!m.state) continue;
    const color = CH_COLORS[Number(String(m.source).replace(/\D/g, '')) - 1] ?? C.MATH;
    cv.text(px + 6, y, `${m.source.replace('CH', 'Ch')} ${m.label}`, color, 1);
    cv.text(px + 6, y + 12, m.text, C.WHITE, 2);
    y += 44;
    cv.hline(px + 4, px + 115, y - 8, C.DIM);
  }
  const cur = model.cursor;
  if (cur && cur.function !== 'OFF') {
    y = Math.max(y, GY + 290);
    cv.text(px + 6, y, cur.function === 'HBArs' ? 'H Bars' : 'V Bars', C.WHITE, 1);
    cv.text(px + 6, y + 12, `Δ${cur.deltaText}`, C.WHITE, 2);
    cv.text(px + 6, y + 34, `@${cur.posText}`, C.WHITE, 2);
  }
}

function drawStatusBar(cv, model) {
  cv.text(8, 4, 'Tek', C.WHITE, 2);
  let status;
  if (!model.running) status = 'Stop';
  else if (model.stopAfter === 'SEQuence') status = 'Single';
  else status = 'Run';
  const trig = { TRIGGER: "Trig'd", AUTO: 'Auto', READY: 'Ready', ARMED: 'Armed', SAVE: '' }[model.triggerState] || '';
  cv.text(60, 4, status, model.running ? C.CH4 : C.MATH, 2);
  cv.text(140, 4, trig, C.TRIG, 2);
  const acq = model.numAcq >= 1000 ? `${(model.numAcq / 1000).toFixed(2)}k` : String(model.numAcq);
  cv.text(240, 8, `${acq} Acqs`, C.TEXT, 1);
  if (model.clock) cv.text(400, 8, model.dateTime, C.TEXT, 1);
}

function drawBottom(cv, model) {
  let x = 8;
  const y1 = GY + GH + 8;
  for (const ch of model.channels) {
    if (!ch.display) continue;
    const color = CH_COLORS[ch.n - 1];
    cv.fillRect(x, y1, 14, 16, color);
    cv.text(x + 2, y1 + 1, String(ch.n), C.BG, 2);
    let label = formatScale(ch.scale, 'V').replace(' ', '');
    if (ch.coupling === 'AC') label += '~';
    if (ch.coupling === 'GND') label += ' GND';
    if (ch.bandwidth === 'TWEnty') label += 'B';
    cv.text(x + 18, y1 + 1, label, color, 2);
    x += 124;
  }
  const y2 = y1 + 22;
  cv.text(8, y2, `M ${formatScale(model.hor.scale, 's').replace(' ', '')}`, C.WHITE, 2);
  const slope = model.trig.slope === 'FALL' ? '\\' : '/';
  const src = model.trig.source.replace('CH', 'Ch');
  cv.text(160, y2, `A ${src} ${slope} ${formatSI(model.trig.level, 'V', 3).replace(' ', '')}`, C.TRIG, 2);
  if (model.math.display) cv.text(420, y2, `M ${model.math.define}`, C.MATH, 1);
}

function drawMessage(cv, model) {
  const msg = model.message;
  if (!msg || !msg.state || !msg.text) return;
  const lines = String(msg.text).split(/\\n|\n/).slice(0, 4);
  const w = Math.min(GW - 40, Math.max(...lines.map((l) => l.length)) * 12 + 20);
  const h = lines.length * 18 + 14;
  const x = GX + Math.round((GW - w) / 2);
  const y = GY + 40;
  cv.fillRect(x, y, w, h, C.BOX);
  cv.rect(x, y, w, h, C.WHITE);
  lines.forEach((l, i) => cv.text(x + 10, y + 8 + i * 18, l.slice(0, Math.floor((w - 20) / 12)), C.WHITE, 2));
}

function drawXY(cv, model) {
  const x = model.channels[0];
  const y = model.channels.find((c) => `CH${c.n}` === model.display.xyYChannel) || model.channels[1];
  const n = Math.min(x.record.length, y.record.length);
  for (let i = 0; i < n; i += 2) {
    const dx = (x.record[i] - x.offset) / x.scale + x.position;
    const dy = (y.record[i] - y.offset) / y.scale + y.position;
    const px = GX + GW / 2 + dx * DIV;
    const py = GY + GH / 2 - dy * DIV;
    if (px >= GX && px <= GX + GW && py >= GY && py <= GY + GH) cv.set(px, py, C.CH1);
  }
}

/**
 * Renders the screen model into an indexed image.
 * @param {object} model see TdsSimulator._screenModel()
 * @param {boolean} inksaver white background palette
 */
export function renderScreen(model, inksaver = false) {
  const cv = new IndexedCanvas(W, H, C.BG);
  drawStatusBar(cv, model);
  drawGraticule(cv, model.display.graticule);

  if (model.display.xyMode && model.display.xyMode !== 'OFF') {
    drawXY(cv, model);
  } else {
    model.refs.forEach((r) => {
      if (r.display && r.record) drawTrace(cv, r.record, C.REF, r.scale, r.position, r.offset, model.display.dotsOnly);
    });
    if (model.math.display && model.math.record) {
      drawTrace(cv, model.math.record, C.MATH, model.math.scale, 0, 0, model.display.dotsOnly);
    }
    for (const ch of [...model.channels].reverse()) {
      if (!ch.display) continue;
      drawTrace(cv, ch.record, CH_COLORS[ch.n - 1], ch.scale, ch.position, ch.offset, model.display.dotsOnly);
    }
    for (const ch of model.channels) {
      if (ch.display) drawGroundMarker(cv, yOf(ch.offset, ch.scale, ch.position, ch.offset), CH_COLORS[ch.n - 1], String(ch.n));
    }
    drawTriggerMarkers(cv, model);
    drawCursors(cv, model);
  }
  drawPanel(cv, model);
  drawBottom(cv, model);
  drawMessage(cv, model);

  const palette = (inksaver ? PALETTE_INKSAVER : PALETTE_NORMAL).slice();
  while (palette.length < 256) palette.push([0, 0, 0]);
  return { width: W, height: H, pixels: cv.px, palette };
}
