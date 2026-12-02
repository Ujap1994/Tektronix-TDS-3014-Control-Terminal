import test from 'node:test';
import assert from 'node:assert/strict';
import { basicStats, highLow, crossings, measure, measurementUnit, summarize } from '../src/shared/measure.js';

const N = 10000;
const dt = 4e-7; // 4 ms window

function sine(freq, amp, offset = 0, phase = 0) {
  return Float64Array.from({ length: N }, (_, i) => offset + amp * Math.sin(2 * Math.PI * freq * i * dt + phase));
}

function square(freq, low, high, duty) {
  return Float64Array.from({ length: N }, (_, i) => {
    const ph = (i * dt * freq) % 1;
    return ph < duty ? high : low;
  });
}

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b} ± ${tol}`);

test('basic statistics of a sine', () => {
  const s = basicStats(sine(1000, 1.5));
  close(s.max, 1.5, 1e-3);
  close(s.min, -1.5, 1e-3);
  close(s.mean, 0, 1e-3);
  close(s.rms, 1.5 / Math.SQRT2, 1e-3);
  assert.equal(basicStats([]).max, 9.9e37);
});

test('frequency, period and peak-to-peak', () => {
  const v = sine(1000, 1.5);
  close(measure('FREQuency', v, dt), 1000, 0.5);
  close(measure('PERIod', v, dt), 1e-3, 1e-6);
  close(measure('PK2pk', v, dt), 3, 1e-3);
  close(measure('RMS', v, dt), 1.0607, 1e-3);
  close(measure('CRMs', v, dt), 1.0607, 2e-3);
  close(measure('MEAN', v, dt), 0, 1e-3);
});

test('square wave: high/low, duty cycle, widths', () => {
  const v = square(1000, 0, 3.3, 0.4);
  const hl = highLow(v);
  close(hl.high, 3.3, 0.02);
  close(hl.low, 0, 0.02);
  close(measure('AMPlitude', v, dt), 3.3, 0.03);
  close(measure('PDUty', v, dt), 40, 0.2);
  close(measure('NDUty', v, dt), 60, 0.2);
  close(measure('PWIdth', v, dt), 0.4e-3, 2e-6);
  close(measure('NWIdth', v, dt), 0.6e-3, 2e-6);
  close(measure('HIGH', v, dt), 3.3, 0.02);
  close(measure('LOW', v, dt), 0, 0.02);
});

test('rise and fall time of a ramped edge', () => {
  // 0 → 1 V ramp over 100 samples (40 µs): 10–90 % = 80 samples = 32 µs
  const v = new Float64Array(2000);
  for (let i = 0; i < 2000; i++) {
    if (i < 500) v[i] = 0;
    else if (i < 600) v[i] = (i - 500) / 100;
    else if (i < 1500) v[i] = 1;
    else if (i < 1600) v[i] = 1 - (i - 1500) / 100;
    else v[i] = 0;
  }
  close(measure('RISe', v, dt), 32e-6, 1e-6);
  close(measure('FALL', v, dt), 32e-6, 1e-6);
});

test('delay and phase between two signals', () => {
  const a = sine(1000, 1);
  const b = sine(1000, 1, 0, -Math.PI / 2); // lags by 90°
  close(measure('DELay', a, dt, b), 0.25e-3, 2e-6);
  close(measure('PHAse', a, dt, b), 90, 1);
  assert.equal(measure('DELay', a, dt), 9.9e37);
});

test('area, overshoot and burst', () => {
  const dc = new Float64Array(1000).fill(2);
  close(measure('AREa', dc, 1e-3), 2, 1e-9);
  const v = square(1000, 0, 1, 0.5);
  close(measure('POVershoot', v, dt), 0, 1);
  close(measure('NOVershoot', v, dt), 0, 1);
  assert.ok(measure('BURst', v, dt) > 3e-3);
  close(measure('CARea', v, dt), 0.5e-3, 2e-5);
  close(measure('CMEan', v, dt), 0.5, 0.01);
});

test('unmeasurable values return 9.9E37', () => {
  const flat = new Float64Array(100).fill(1);
  assert.equal(measure('FREQuency', flat, dt), 9.9e37);
  assert.equal(measure('RISe', flat, dt), 9.9e37);
  assert.equal(measure('UNKNOWN', sine(1000, 1), dt), 9.9e37);
  assert.equal(measure('FREQuency', [1], dt), 9.9e37);
});

test('crossings uses hysteresis against noise', () => {
  const v = sine(1000, 1).map((x, i) => x + (i % 2 ? 0.01 : -0.01));
  const c = crossings(v, 0, 0.1);
  assert.equal(c.rising.length, 4);
  assert.equal(c.falling.length, 4);
});

test('measurement units and summary', () => {
  assert.equal(measurementUnit('FREQUENCY'), 'Hz');
  assert.equal(measurementUnit('RISe'), 's');
  assert.equal(measurementUnit('PDUty'), '%');
  assert.equal(measurementUnit('AREa'), 'Vs');
  assert.equal(measurementUnit('PHAse'), '°');
  assert.equal(measurementUnit('PK2pk'), 'V');
  const s = summarize(sine(1000, 1), dt);
  assert.equal(s.points, N);
  close(s.pk2pk, 2, 1e-3);
  close(s.frequency, 1000, 0.5);
});
