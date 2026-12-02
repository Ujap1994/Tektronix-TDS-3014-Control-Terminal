// Tests for application modules: connection manager, settings store,
// command map, sim transport timing, markdown, export helpers.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ConnectionManager, AUTODETECT_ORDER } from '../src/main/connection.js';
import { SettingsStore, deepMerge, DEFAULT_SETTINGS } from '../src/main/settings-store.js';
import { GROUPS, header } from '../src/main/tds/command-map.js';
import { SimTransport } from '../src/main/transport/sim-transport.js';
import { markdownToHtml } from '../src/renderer/lib/markdown.js';
import { wavesToCsv, wavesToJson, measurementLogToCsv } from '../src/renderer/lib/export.js';

test('ConnectionManager connects to the simulator and reports state', async () => {
  const cm = new ConnectionManager();
  const states = [];
  cm.on('state', (s) => states.push(s.connected));
  const st = await cm.open({ mode: 'simulator', baudRate: 9600, eol: 'LF', timeout: 2000 });
  assert.equal(st.connected, true);
  assert.equal(st.kind, 'simulator');
  assert.equal(st.idn.model, 'TDS 3014');
  assert.equal((await cm.tds.readChannel(1)).scale, 1);
  await cm.close();
  assert.equal(cm.connected, false);
  assert.ok(states.includes(true) && states.at(-1) === false);
  // the simulated instrument keeps its state between connections
  await cm.open({ mode: 'simulator', baudRate: 9600 });
  await cm.tds.writeChannel(1, { scale: 0.5 });
  await cm.close();
  await cm.open({ mode: 'simulator', baudRate: 9600 });
  assert.equal((await cm.tds.readChannel(1)).scale, 0.5);
  await cm.close();
});

test('ConnectionManager requires a port for serial connections', async () => {
  const cm = new ConnectionManager();
  await assert.rejects(() => cm.open({ mode: 'serial', path: '' }), /No serial port/);
  assert.deepEqual(AUTODETECT_ORDER.slice(0, 2), [9600, 38400]);
});

test('SimTransport throttles to the baud rate when realistic timing is on', async () => {
  const t = new SimTransport({ baudRate: 9600, realisticTiming: true });
  await t.open();
  const chunks = [];
  t.on('data', (b) => chunks.push(b));
  const t0 = Date.now();
  await t.write('*IDN?\n');
  await new Promise((r) => setTimeout(r, 250));
  const text = Buffer.concat(chunks).toString();
  assert.match(text, /TEKTRONIX/);
  assert.ok(Date.now() - t0 >= 50, 'took time like a real 9600 Bd link');
  await t.close();
  await assert.rejects(() => t.write('x'), /not open/);
});

test('settings: deep merge and persistence', () => {
  assert.deepEqual(deepMerge({ a: { b: 1, c: 2 }, d: [1] }, { a: { b: 3 }, d: [2] }), { a: { b: 3, c: 2 }, d: [2] });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tds-settings-'));
  try {
    const s1 = new SettingsStore(dir);
    assert.equal(s1.get().connection.baudRate, DEFAULT_SETTINGS.connection.baudRate);
    s1.set({ language: 'de', connection: { baudRate: 38400 } });
    s1.flush();
    const s2 = new SettingsStore(dir);
    assert.equal(s2.get().language, 'de');
    assert.equal(s2.get().connection.baudRate, 38400);
    assert.equal(s2.get().connection.rtscts, true, 'defaults are kept for missing keys');
    fs.writeFileSync(path.join(dir, 'settings.json'), '{ broken');
    assert.equal(new SettingsStore(dir).get().theme, 'dark', 'corrupt files fall back to defaults');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('command map: unique keys, options for enums, header substitution', () => {
  for (const [name, fields] of Object.entries(GROUPS)) {
    const keys = fields.map((f) => f.key);
    assert.equal(new Set(keys).size, keys.length, `duplicate key in ${name}`);
    for (const f of fields) {
      assert.ok(['number', 'bool', 'enum', 'string'].includes(f.type), `${name}.${f.key}`);
      if (f.type === 'enum') assert.ok(Array.isArray(f.options) && f.options.length, `${name}.${f.key} options`);
    }
  }
  assert.equal(header({ cmd: 'CH{n}:SCAle' }, 3), 'CH3:SCAle');
  assert.equal(header({ cmd: 'DATE' }), 'DATE');
});

test('markdown renderer: structure and escaping', () => {
  const html = markdownToHtml('## Title\n\nSome **bold** and `code`.\n\n- one\n- two\n\n1. first\n\n```\n<raw>\n```\n\n[link](https://example.org) <script>alert(1)</script>');
  assert.match(html, /<h4>Title<\/h4>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<ul>\n<li>one<\/li>\n<li>two<\/li>\n<\/ul>/);
  assert.match(html, /<ol>\n<li>first<\/li>/);
  assert.match(html, /<pre><code>&lt;raw&gt;<\/code><\/pre>/);
  assert.match(html, /<a href="#" data-href="https:\/\/example.org">link<\/a>/);
  assert.ok(!html.includes('<script>'), 'HTML is escaped');
  assert.ok(!markdownToHtml('[x](javascript:alert(1))').includes('data-href'), 'only http(s) links');
  assert.equal(markdownToHtml(''), '');
});

test('CSV/JSON export of waveforms and measurement logs', () => {
  const w = (source, values, x0 = 0, dx = 1e-3) => ({ source, values: Float64Array.from(values), x0, dx, xUnit: 's', yUnit: 'V' });
  const same = wavesToCsv([w('CH1', [1, 2]), w('CH2', [3, 4]), { source: 'CH4', skipped: true }]);
  assert.equal(same, 'Time (s),CH1 (V),CH2 (V)\n0,1,3\n0.001,2,4\n');
  const diff = wavesToCsv([w('CH1', [1, 2]), w('REF1', [5], 0.5)], ';');
  assert.equal(diff, 'CH1 time (s);CH1 (V);REF1 time (s);REF1 (V)\n0;1;0.5;5\n0.001;2;;\n');
  assert.equal(wavesToCsv([]), '');
  const json = JSON.parse(wavesToJson([w('CH1', [1.123456789])], { instrument: 'TDS 3014' }));
  assert.equal(json.instrument, 'TDS 3014');
  assert.deepEqual(json.waveforms[0].values, [1.123457]);
  const log = measurementLogToCsv([
    { time: Date.UTC(2026, 0, 1), values: [{ label: 'M1 Freq', unit: 'Hz', value: 1000 }, { label: 'M2', unit: '', value: 9.9e37 }] }
  ]);
  assert.equal(log, 'Timestamp,M1 Freq (Hz),M2\n2026-01-01T00:00:00.000Z,1000,\n');
  assert.equal(measurementLogToCsv([]), '');
});

test('Linux fallback lists typical serial device nodes', async () => {
  const { listLinuxDevices } = await import('../src/main/transport/serial-transport.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tds-dev-'));
  try {
    for (const n of ['ttyUSB1', 'ttyUSB0', 'ttyS10', 'ttyS2', 'tty0', 'null', 'ttyACM0']) fs.writeFileSync(path.join(dir, n), '');
    assert.deepEqual(listLinuxDevices(dir).map((p) => path.basename(p.path)), ['ttyACM0', 'ttyS2', 'ttyS10', 'ttyUSB0', 'ttyUSB1']);
    assert.deepEqual(listLinuxDevices(path.join(dir, 'missing')), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
