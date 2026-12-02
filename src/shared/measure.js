// Waveform measurements on sampled data.
// Used by the simulator (to answer MEASUrement queries) and by the GUI
// (statistics for transferred waveforms). All functions are pure.

import { INVALID_MEASUREMENT } from './constants.js';

const INVALID = INVALID_MEASUREMENT;

/** Basic statistics: min, max, mean, rms. */
export function basicStats(v) {
  const n = v.length;
  if (!n) return { min: INVALID, max: INVALID, mean: INVALID, rms: INVALID };
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let sq = 0;
  for (let i = 0; i < n; i++) {
    const x = v[i];
    if (x < min) min = x;
    if (x > max) max = x;
    sum += x;
    sq += x * x;
  }
  return { min, max, mean: sum / n, rms: Math.sqrt(sq / n) };
}

/**
 * Determines top (high) and base (low) levels with the histogram method,
 * falling back to max/min if no clear plateau exists (e.g. sine waves).
 */
export function highLow(v) {
  const { min, max } = basicStats(v);
  if (!(max > min)) return { high: max, low: min };
  const bins = 256;
  const hist = new Uint32Array(bins);
  const scale = (bins - 1) / (max - min);
  for (let i = 0; i < v.length; i++) hist[Math.round((v[i] - min) * scale)]++;
  const half = bins >> 1;
  let hiBin = half;
  let loBin = 0;
  for (let i = half; i < bins; i++) if (hist[i] > hist[hiBin]) hiBin = i;
  for (let i = 0; i < half; i++) if (hist[i] > hist[loBin]) loBin = i;
  const threshold = v.length * 0.05;
  const high = hist[hiBin] >= threshold ? min + hiBin / scale : max;
  const low = hist[loBin] >= threshold ? min + loBin / scale : min;
  return { high, low };
}

/**
 * Finds level crossings with hysteresis.
 * @returns {{rising: number[], falling: number[]}} fractional sample indices
 */
export function crossings(v, level, hysteresis) {
  const rising = [];
  const falling = [];
  if (v.length < 2) return { rising, falling };
  const hi = level + hysteresis;
  const lo = level - hysteresis;
  let state = v[0] > level ? 1 : -1;
  for (let i = 1; i < v.length; i++) {
    const x = v[i];
    if (state < 0 && x > hi) {
      rising.push(interpolateCrossing(v, i, level, 1));
      state = 1;
    } else if (state > 0 && x < lo) {
      falling.push(interpolateCrossing(v, i, level, -1));
      state = -1;
    }
  }
  return { rising, falling };
}

/** Walks back from index i to the sample pair that brackets `level` and interpolates. */
function interpolateCrossing(v, i, level, dir) {
  let j = i;
  while (j > 0 && (dir > 0 ? v[j - 1] > level : v[j - 1] < level)) j--;
  if (j === 0) return 0;
  const a = v[j - 1];
  const b = v[j];
  return b === a ? j : j - 1 + (level - a) / (b - a);
}

function avgDiff(arr) {
  if (arr.length < 2) return INVALID;
  return (arr[arr.length - 1] - arr[0]) / (arr.length - 1);
}

/** Time between the low and high reference levels on the first edge of the given direction. */
function edgeTime(v, low, high, dir) {
  const amp = high - low;
  const l10 = low + 0.1 * amp;
  const l90 = low + 0.9 * amp;
  const a = crossings(v, dir > 0 ? l10 : l90, amp * 0.02);
  const b = crossings(v, dir > 0 ? l90 : l10, amp * 0.02);
  const startList = dir > 0 ? a.rising : a.falling;
  const endList = dir > 0 ? b.rising : b.falling;
  for (const s of startList) {
    const e = endList.find((x) => x > s);
    if (e !== undefined) return e - s;
  }
  return INVALID;
}

/**
 * Computes one measurement.
 * @param {string} type  Tek measurement keyword (e.g. "FREQuency" or "FREQ")
 * @param {ArrayLike<number>} v  samples (volts)
 * @param {number} dt   sample interval (s)
 * @param {ArrayLike<number>} [v2] second source (for DELay / PHAse)
 * @returns {number} value or 9.9E37 if not measurable
 */
export function measure(type, v, dt, v2) {
  const t = String(type).toUpperCase();
  if (!v || v.length < 2) return INVALID;
  const st = basicStats(v);
  const { high, low } = highLow(v);
  const amp = high - low;
  const mid = (high + low) / 2;
  const hyst = Math.max(amp * 0.1, 1e-12);
  const cr = crossings(v, mid, hyst);
  const periodSamples = avgDiff(cr.rising) !== INVALID ? avgDiff(cr.rising) : avgDiff(cr.falling);
  const period = periodSamples === INVALID ? INVALID : periodSamples * dt;

  const pwidth = () => {
    for (const r of cr.rising) {
      const f = cr.falling.find((x) => x > r);
      if (f !== undefined) return (f - r) * dt;
    }
    return INVALID;
  };
  const nwidth = () => {
    for (const f of cr.falling) {
      const r = cr.rising.find((x) => x > f);
      if (r !== undefined) return (r - f) * dt;
    }
    return INVALID;
  };
  const cycle = () => {
    // Samples of the first complete cycle (rising edge to rising edge).
    if (cr.rising.length < 2) return null;
    return Array.prototype.slice.call(v, Math.ceil(cr.rising[0]), Math.floor(cr.rising[1]) + 1);
  };

  if (t.startsWith('FREQ')) return period === INVALID ? INVALID : 1 / period;
  if (t.startsWith('PERI')) return period;
  if (t.startsWith('PK2')) return st.max - st.min;
  if (t.startsWith('AMP')) return amp;
  if (t.startsWith('MAX')) return st.max;
  if (t.startsWith('MINI')) return st.min;
  if (t === 'HIGH') return high;
  if (t === 'LOW') return low;
  if (t === 'MEAN') return st.mean;
  if (t.startsWith('CME')) {
    const c = cycle();
    return c ? basicStats(c).mean : INVALID;
  }
  if (t === 'RMS') return st.rms;
  if (t.startsWith('CRM')) {
    const c = cycle();
    return c ? basicStats(c).rms : INVALID;
  }
  if (t.startsWith('RIS')) {
    const s = edgeTime(v, low, high, 1);
    return s === INVALID ? INVALID : s * dt;
  }
  if (t === 'FALL') {
    const s = edgeTime(v, low, high, -1);
    return s === INVALID ? INVALID : s * dt;
  }
  if (t.startsWith('PWI')) return pwidth();
  if (t.startsWith('NWI')) return nwidth();
  if (t.startsWith('PDU')) {
    const w = pwidth();
    return w === INVALID || period === INVALID ? INVALID : (w / period) * 100;
  }
  if (t.startsWith('NDU')) {
    const w = nwidth();
    return w === INVALID || period === INVALID ? INVALID : (w / period) * 100;
  }
  if (t.startsWith('POV')) return amp > 0 ? Math.max(0, ((st.max - high) / amp) * 100) : INVALID;
  if (t.startsWith('NOV')) return amp > 0 ? Math.max(0, ((low - st.min) / amp) * 100) : INVALID;
  if (t.startsWith('BUR')) {
    const all = [...cr.rising, ...cr.falling].sort((a, b) => a - b);
    return all.length >= 2 ? (all[all.length - 1] - all[0]) * dt : INVALID;
  }
  if (t.startsWith('ARE')) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i];
    return s * dt;
  }
  if (t.startsWith('CAR')) {
    const c = cycle();
    if (!c) return INVALID;
    let s = 0;
    for (const x of c) s += x;
    return s * dt;
  }
  if (t.startsWith('DEL') || t.startsWith('PHA')) {
    if (!v2 || cr.rising.length < 1) return INVALID;
    const hl2 = highLow(v2);
    const cr2 = crossings(v2, (hl2.high + hl2.low) / 2, Math.max((hl2.high - hl2.low) * 0.1, 1e-12));
    const r2 = cr2.rising.find((x) => x >= cr.rising[0]);
    if (r2 === undefined) return INVALID;
    const delay = (r2 - cr.rising[0]) * dt;
    if (t.startsWith('DEL')) return delay;
    return period === INVALID ? INVALID : (delay / period) * 360;
  }
  return INVALID;
}

/** Unit string for a measurement type. */
export function measurementUnit(type) {
  const t = String(type).toUpperCase();
  if (t.startsWith('FREQ')) return 'Hz';
  if (/^(PERI|RIS|FALL|PWI|NWI|BUR|DEL)/.test(t)) return 's';
  if (/^(PDU|NDU|POV|NOV)/.test(t)) return '%';
  if (/^(ARE|CAR)/.test(t)) return 'Vs';
  if (t.startsWith('PHA')) return '°';
  return 'V';
}

/** Summary statistics for the waveform table in the GUI. */
export function summarize(v, dt) {
  const st = basicStats(v);
  return {
    points: v.length,
    min: st.min,
    max: st.max,
    pk2pk: st.max - st.min,
    mean: st.mean,
    rms: st.rms,
    frequency: measure('FREQuency', v, dt),
    period: measure('PERIod', v, dt)
  };
}
