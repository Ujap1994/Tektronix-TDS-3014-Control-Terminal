import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shortForm, longForm, keywordMatches, matchEnum, TIME_SCALES, VOLT_SCALES, BAUD_RATES, TRIG_SOURCES,
  HARDCOPY_FORMATS, MEAS_TYPES, HARDCOPY_SIZE_ESTIMATE
} from '../src/shared/constants.js';

test('short and long forms of Tek keywords', () => {
  assert.equal(shortForm('PEAKdetect'), 'PEAK');
  assert.equal(shortForm('HORizontal'), 'HOR');
  assert.equal(shortForm('RS232'), 'RS232');
  assert.equal(longForm('PEAKdetect'), 'PEAKDETECT');
});

test('keywordMatches accepts every length between short and long form', () => {
  assert.ok(keywordMatches('HOR', 'HORizontal'));
  assert.ok(keywordMatches('horiz', 'HORizontal'));
  assert.ok(keywordMatches('HORIZONTAL', 'HORizontal'));
  assert.ok(!keywordMatches('HO', 'HORizontal'));
  assert.ok(!keywordMatches('HORIZONTALX', 'HORizontal'));
});

test('matchEnum maps verbose and short responses to options', () => {
  assert.equal(matchEnum('PEAKDETECT', ['SAMple', 'PEAKdetect']), 'PEAKdetect');
  assert.equal(matchEnum('PEAK', ['SAMple', 'PEAKdetect']), 'PEAKdetect');
  assert.equal(matchEnum('"FULL"', ['FULl', 'TWEnty']), 'FULl');
  assert.equal(matchEnum('16', [2, 4, 16]), 16);
  assert.equal(matchEnum('5.0E-1', ['OFF', 0.5, 1]), 0.5);
  assert.equal(matchEnum('UNKNOWN', ['A', 'B']), 'UNKNOWN');
  assert.equal(matchEnum(undefined, ['A']), undefined);
});

test('time base matches the TDS 3014 range (4 ns … 10 s, 1-2-4 sequence)', () => {
  assert.equal(TIME_SCALES[0], 4e-9);
  assert.equal(TIME_SCALES.at(-1), 10);
  assert.ok(TIME_SCALES.includes(400e-6));
  assert.ok(TIME_SCALES.includes(1e-3));
  assert.ok(!TIME_SCALES.includes(5e-3), 'no 5-steps in a 1-2-4 sequence');
  for (let i = 1; i < TIME_SCALES.length; i++) assert.ok(TIME_SCALES[i] > TIME_SCALES[i - 1]);
});

test('vertical scales, baud rates and trigger sources', () => {
  assert.equal(VOLT_SCALES[0], 1e-3);
  assert.equal(VOLT_SCALES.at(-1), 10);
  assert.deepEqual(BAUD_RATES, [1200, 2400, 4800, 9600, 19200, 38400]);
  assert.ok(!TRIG_SOURCES.includes('EXT'), 'TDS 3014 has no external trigger input');
});

test('every hard copy format has an extension and a size estimate', () => {
  for (const f of HARDCOPY_FORMATS) {
    assert.ok(f.ext, f.id);
    assert.ok(HARDCOPY_SIZE_ESTIMATE[f.id] > 0, f.id);
  }
  assert.equal(new Set(MEAS_TYPES.map((m) => m.id)).size, MEAS_TYPES.length);
});
