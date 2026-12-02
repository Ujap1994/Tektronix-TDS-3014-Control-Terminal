// Translation completeness: both languages have the same keys and placeholders,
// and every key used in the renderer source exists.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import de from '../src/renderer/locales/de.js';
import en from '../src/renderer/locales/en.js';
import { t, setLanguage, detectLanguage, enumLabel, enumOptions } from '../src/renderer/i18n.js';
import {
  MEAS_TYPES, HARDCOPY_FORMATS, COUPLINGS, BANDWIDTHS, IMPEDANCES, ACQ_MODES, TRIG_MODES, TRIG_TYPES, TRIG_SLOPES,
  TRIG_COUPLINGS, GRATICULES, BACKLIGHT_LEVELS, XY_MODES, CURSOR_FUNCTIONS, STOP_AFTER, VIDEO_STANDARDS,
  VIDEO_FIELDS, PULSE_CLASSES, PULSE_WHEN, PULSE_POLARITY, HARDCOPY_LAYOUTS, DATA_ENCODINGS, CURSOR_VBAR_UNITS
} from '../src/shared/constants.js';
import { NAV_GROUPS, VIEWS } from '../src/renderer/views/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'locales' ? [] : sourceFiles(p);
    return p.endsWith('.js') ? [p] : [];
  });
}

const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('German and English have exactly the same keys', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
});

test('placeholders are identical in both languages', () => {
  for (const key of Object.keys(en)) assert.deepEqual(placeholders(de[key]), placeholders(en[key]), key);
});

test('no empty translations', () => {
  for (const [k, v] of Object.entries({ ...de, ...en })) assert.ok(String(v).trim().length, k);
});

test('every t("…") key used in the renderer exists', () => {
  const used = new Set();
  for (const file of sourceFiles(path.join(root, 'src', 'renderer'))) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/[^\w.]t\('([\w.]+)'/g)) used.add(m[1]);
  }
  assert.ok(used.size > 300, `found ${used.size} keys`);
  const missing = [...used].filter((k) => !(k in en));
  assert.deepEqual(missing, []);
});

test('navigation and dynamic keys exist', () => {
  for (const g of NAV_GROUPS) {
    assert.ok(`navGroup.${g.id}` in en, g.id);
    for (const v of g.views) {
      assert.ok(`nav.${v}` in en, v);
      assert.ok(VIEWS[v], `view ${v} is registered`);
    }
  }
  assert.equal(NAV_GROUPS.flatMap((g) => g.views).length, Object.keys(VIEWS).length, 'every view is in the navigation');
  for (const k of ['sample', 'peak', 'average', 'envelope']) assert.ok(`acquisition.explain.${k}` in en);
  for (const k of ['OFF', 'INFInite']) assert.ok(`display.persist.${k}` in en);
  for (const k of ['source', 'points', 'dt', 'min', 'max', 'pk2pk', 'mean', 'rms', 'freq']) assert.ok(`waveform.col.${k}` in en);
});

test('enumeration labels exist for all instrument options', () => {
  const groups = {
    coupling: COUPLINGS, bandwidth: BANDWIDTHS, impedance: IMPEDANCES, acqMode: ACQ_MODES, trigMode: TRIG_MODES,
    trigType: TRIG_TYPES, slope: TRIG_SLOPES, trigCoupling: TRIG_COUPLINGS, graticule: GRATICULES,
    backlight: BACKLIGHT_LEVELS, xyMode: XY_MODES, cursorFunction: CURSOR_FUNCTIONS, stopAfter: STOP_AFTER,
    videoStandard: VIDEO_STANDARDS, videoField: VIDEO_FIELDS, pulseClass: PULSE_CLASSES, when: PULSE_WHEN,
    polarity: PULSE_POLARITY, layout: HARDCOPY_LAYOUTS, encoding: DATA_ENCODINGS, vbarUnits: CURSOR_VBAR_UNITS,
    meas: MEAS_TYPES.map((m) => m.id), measShort: MEAS_TYPES.map((m) => m.id), hcFormat: HARDCOPY_FORMATS.map((f) => f.id)
  };
  for (const [group, values] of Object.entries(groups)) {
    for (const v of values) {
      assert.ok(`enum.${group}.${v}` in en, `en enum.${group}.${v}`);
      assert.ok(`enum.${group}.${v}` in de, `de enum.${group}.${v}`);
    }
  }
});

test('t() falls back and fills placeholders', () => {
  const html = { lang: '' };
  globalThis.document = { documentElement: html };
  try {
    setLanguage('de');
    assert.equal(html.lang, 'de');
    assert.equal(t('nav.connection'), 'Verbindung');
    assert.equal(t('common.savedTo', { file: 'x.png' }), 'Gespeichert: x.png');
    assert.equal(t('does.not.exist'), 'does.not.exist');
    assert.equal(enumLabel('coupling', 'GND'), 'Masse');
    assert.equal(enumLabel('unknownGroup', 'X'), 'X');
    assert.deepEqual(enumOptions('slope', ['RISe']), [{ value: 'RISe', label: 'Steigend' }]);
    setLanguage('xx');
    assert.equal(t('nav.connection'), 'Connection');
  } finally {
    delete globalThis.document;
  }
  assert.equal(detectLanguage('de-AT'), 'de');
  assert.equal(detectLanguage('en-US'), 'en');
  assert.equal(detectLanguage('fr-FR'), 'en');
  assert.equal(detectLanguage(undefined), 'en');
});
