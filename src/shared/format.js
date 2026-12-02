// Formatting and parsing of values with SI prefixes.

import { INVALID_MEASUREMENT } from './constants.js';

const PREFIXES = [
  { exp: 9, sym: 'G' },
  { exp: 6, sym: 'M' },
  { exp: 3, sym: 'k' },
  { exp: 0, sym: '' },
  { exp: -3, sym: 'm' },
  { exp: -6, sym: 'µ' },
  { exp: -9, sym: 'n' },
  { exp: -12, sym: 'p' }
];

/** Is the value a valid measurement (not 9.9E37 / NaN)? */
export function isValidNumber(v) {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < INVALID_MEASUREMENT / 10;
}

/**
 * Formats a number with an SI prefix, e.g. 0.0021 -> "2.10 m".
 * @param {number} value
 * @param {string} unit   unit, e.g. "V"
 * @param {number} digits significant digits
 */
export function formatSI(value, unit = '', digits = 3) {
  if (!isValidNumber(value)) return '—';
  if (value === 0) return `0 ${unit}`.trim();
  const abs = Math.abs(value);
  let idx = PREFIXES.length - 1;
  for (let i = 0; i < PREFIXES.length; i++) {
    if (abs >= 10 ** PREFIXES[i].exp) {
      idx = i;
      break;
    }
  }
  let text = (value / 10 ** PREFIXES[idx].exp).toPrecision(digits);
  // Rounding may carry over to the next prefix (999.96 -> "1000" -> "1.000 k").
  if (Math.abs(Number(text)) >= 1000 && idx > 0) {
    idx--;
    text = (value / 10 ** PREFIXES[idx].exp).toPrecision(digits);
  }
  if (text.includes('e')) text = String(Number(text));
  return `${text} ${PREFIXES[idx].sym}${unit}`.trim();
}

/** Compact form for scale values: 0.002 -> "2 mV" (no trailing zeros). */
export function formatScale(value, unit = '') {
  if (!isValidNumber(value)) return '—';
  const s = formatSI(value, unit, 4);
  return s.replace(/(\.\d*?[1-9])0+(?=\s)/, '$1').replace(/\.0+(?=\s)/, '');
}

const PREFIX_EXPONENTS = { G: 9, M: 6, k: 3, K: 3, m: -3, u: -6, µ: -6, μ: -6, n: -9, p: -12 };

/**
 * Parses text into a number. Accepts "1.5m", "2u", "1e-3", "10 mV", "-0,5".
 * @returns {number} NaN for invalid input
 */
export function parseSI(text) {
  if (typeof text === 'number') return text;
  if (text === undefined || text === null) return NaN;
  const s = String(text).trim().replace(',', '.');
  if (!s) return NaN;
  const m = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*([GMkKmuµμnp]?)\s*([a-zA-Z%°/]*)$/);
  if (!m) return NaN;
  const exp = m[2] ? PREFIX_EXPONENTS[m[2]] : 0;
  // Shift the decimal exponent instead of multiplying to avoid rounding errors (250n -> 2.5e-7).
  if (!exp) return parseFloat(m[1]);
  return /e/i.test(m[1]) ? parseFloat(m[1]) * 10 ** exp : Number(`${m[1]}e${exp}`);
}

/** Number in Tek NR3 notation (e.g. 1.0E-3) for commands. */
export function toNR3(value) {
  if (!Number.isFinite(value)) throw new Error(`Invalid number: ${value}`);
  if (value === 0) return '0.0E0';
  const [mant, exp] = value.toExponential(6).split('e');
  const m = String(Number(mant));
  return `${m.includes('.') ? m : `${m}.0`}E${Number(exp)}`;
}

/** Human readable duration (for transfer time estimates). */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`;
  if (seconds < 60) return `${seconds.toFixed(1)} s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m} min ${String(s).padStart(2, '0')} s`;
}

/** Human readable byte count. */
export function formatBytes(n) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / 1024 / 1024).toFixed(2)} MiB`;
}

/** Timestamp for file names: 20261202_154512 */
export function fileTimestamp(d = new Date()) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
