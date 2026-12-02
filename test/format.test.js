import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSI, formatScale, parseSI, toNR3, formatDuration, formatBytes, fileTimestamp, isValidNumber
} from '../src/shared/format.js';

test('isValidNumber rejects NaN, Infinity and the 9.9E37 marker', () => {
  assert.equal(isValidNumber(1.5), true);
  assert.equal(isValidNumber(0), true);
  assert.equal(isValidNumber(NaN), false);
  assert.equal(isValidNumber(Infinity), false);
  assert.equal(isValidNumber(9.9e37), false);
  assert.equal(isValidNumber('1'), false);
});

test('formatSI picks the right prefix', () => {
  assert.equal(formatSI(0.0021, 'V'), '2.10 mV');
  assert.equal(formatSI(1000, 'Hz', 4), '1.000 kHz');
  assert.equal(formatSI(4e-4, 's'), '400 µs');
  assert.equal(formatSI(12345678, 'Hz', 4), '12.35 MHz');
  assert.equal(formatSI(-0.5, 'V'), '-500 mV');
  assert.equal(formatSI(0, 'V'), '0 V');
  assert.equal(formatSI(9.9e37, 'V'), '—');
});

test('formatSI carries rounding over to the next prefix', () => {
  assert.equal(formatSI(999.96, 'Hz', 4), '1.000 kHz');
  assert.equal(formatSI(999.4, 'Hz', 4), '999.4 Hz');
});

test('formatScale removes trailing zeros', () => {
  assert.equal(formatScale(0.002, 'V'), '2 mV');
  assert.equal(formatScale(0.5, 'V'), '500 mV');
  assert.equal(formatScale(1, 'V'), '1 V');
  assert.equal(formatScale(4e-9, 's'), '4 ns');
  assert.equal(formatScale(2.5e-6, 's'), '2.5 µs');
  assert.equal(formatScale(NaN, 's'), '—');
});

test('parseSI understands prefixes, units, commas and exponents', () => {
  assert.equal(parseSI('1.5m'), 0.0015);
  assert.equal(parseSI('2u'), 2e-6);
  assert.equal(parseSI('2µ'), 2e-6);
  assert.equal(parseSI('10 mV'), 0.01);
  assert.equal(parseSI('-0,5'), -0.5);
  assert.equal(parseSI('1e-3'), 0.001);
  assert.equal(parseSI('4k'), 4000);
  assert.equal(parseSI('3M'), 3e6);
  assert.equal(parseSI('250n'), 250e-9);
  assert.equal(parseSI(42), 42);
  assert.ok(Number.isNaN(parseSI('abc')));
  assert.ok(Number.isNaN(parseSI('')));
  assert.ok(Number.isNaN(parseSI(null)));
});

test('toNR3 produces Tek NR3 notation', () => {
  assert.equal(toNR3(0.001), '1.0E-3');
  assert.equal(toNR3(1), '1.0E0');
  assert.equal(toNR3(0), '0.0E0');
  assert.equal(toNR3(-2.5e-6), '-2.5E-6');
  assert.equal(toNR3(1234.5), '1.2345E3');
  assert.equal(parseFloat(toNR3(400e-6)), 400e-6);
  assert.throws(() => toNR3(NaN));
});

test('formatDuration and formatBytes', () => {
  assert.equal(formatDuration(0.25), '250 ms');
  assert.equal(formatDuration(12.34), '12.3 s');
  assert.equal(formatDuration(80.4), '1 min 20 s');
  assert.equal(formatDuration(NaN), '—');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KiB');
  assert.equal(formatBytes(3 * 1024 * 1024), '3.00 MiB');
});

test('fileTimestamp formats local time for file names', () => {
  assert.equal(fileTimestamp(new Date(2026, 11, 2, 9, 5, 7)), '20261202_090507');
});
