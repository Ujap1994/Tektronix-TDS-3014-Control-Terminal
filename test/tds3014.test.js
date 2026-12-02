import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimInstrument } from './helpers.js';
import { parseValue, formatValue, decodeBinary, PUBLIC_METHODS, Tds3014 } from '../src/main/tds/tds3014.js';
import { GROUPS } from '../src/main/tds/command-map.js';

test('initialize switches headers off and identifies the scope', async () => {
  const { tds, simulator } = await createSimInstrument();
  assert.equal(simulator.settings.HEADer, false);
  const idn = await tds.identify();
  assert.equal(idn.model, 'TDS 3014');
});

test('readGroup / writeGroup for channels', async () => {
  const { tds } = await createSimInstrument();
  const ch = await tds.readChannel(1);
  assert.equal(ch.display, true);
  assert.equal(ch.scale, 1);
  assert.equal(ch.coupling, 'DC');
  assert.equal(ch.bandwidth, 'FULl');
  assert.deepEqual(ch._errors, []);
  await tds.writeChannel(1, { scale: 0.2, coupling: 'AC', invert: true, bandwidth: 'TWEnty' });
  const ch2 = await tds.readChannel(1);
  assert.equal(ch2.scale, 0.2);
  assert.equal(ch2.coupling, 'AC');
  assert.equal(ch2.invert, true);
  assert.equal(ch2.bandwidth, 'TWEnty');
});

test('every non-readonly group can be read back without errors', async () => {
  const { tds } = await createSimInstrument();
  for (const [name, fields] of Object.entries(GROUPS)) {
    const n = fields.some((f) => f.cmd.includes('{n}')) ? 2 : undefined;
    const r = await tds.readGroup(name, n);
    assert.deepEqual(r._errors, [], `group ${name}`);
    for (const f of fields) assert.notEqual(r[f.key], undefined, `${name}.${f.key}`);
  }
});

test('unsupported commands are reported per field instead of failing the group', async () => {
  const { tds, simulator } = await createSimInstrument();
  // make the simulator "forget" the probe command
  simulator.fields = simulator.fields.filter((f) => f.cmd !== 'CH{n}:PRObe');
  const ch = await tds.readChannel(1);
  assert.equal(ch.scale, 1);
  assert.equal(ch.probe, undefined);
  assert.deepEqual(ch._errors.map((e) => e.key), ['probe']);
});

test('run / stop / single / force / 50 % level', async () => {
  const { tds } = await createSimInstrument();
  await tds.stop();
  assert.equal((await tds.readStatus()).running, false);
  await tds.run();
  assert.equal((await tds.readStatus()).running, true);
  await tds.writeGroup('trigger', { level: 30 });
  assert.equal((await tds.readStatus()).triggerState, 'AUTO');
  await tds.setLevel50();
  const st = await tds.readStatus();
  assert.equal(st.triggerState, 'TRIGGER');
  assert.ok(Math.abs(st.trigLevel) < 0.05);
  await tds.forceTrigger();
  await tds.single();
  await tds.getWaveforms(['CH1'], { stop: 10 });
  assert.equal((await tds.readStatus()).running, false);
});

test('autoset, factory default and reset', async () => {
  const { tds } = await createSimInstrument();
  await tds.factoryDefault();
  assert.equal((await tds.readChannel(1)).scale, 0.1);
  await tds.autoset();
  assert.equal((await tds.readChannel(1)).scale, 1);
  await tds.reset();
  assert.equal((await tds.readChannel(1)).scale, 0.1);
});

test('getWaveforms returns correctly scaled values', async () => {
  const { tds, simulator } = await createSimInstrument();
  const [w1, w4] = await tds.getWaveforms(['CH1', 'CH4']);
  assert.equal(w4.skipped, true);
  assert.equal(w1.points, 10000);
  assert.equal(w1.dx, 4e-7);
  assert.ok(Math.abs(w1.x0 + 2e-3) < 1e-9, 'trigger at 50 %');
  // compare with the simulator's internal record (quantised to 1/25 div)
  const rec = simulator.records.channels.CH1.record;
  let maxErr = 0;
  for (let i = 0; i < 10000; i += 97) maxErr = Math.max(maxErr, Math.abs(w1.values[i] - rec[i]));
  assert.ok(maxErr <= 0.021, `max error ${maxErr}`);
});

test('ASCII, 16-bit and partial transfers', async () => {
  const { tds } = await createSimInstrument();
  const [a] = await tds.getWaveforms(['CH2'], { encoding: 'ASCIi', start: 101, stop: 200 });
  assert.equal(a.points, 100);
  assert.ok(Math.abs(a.x0 - (-2e-3 + 100 * 4e-7)) < 1e-12);
  const [b] = await tds.getWaveforms(['CH2'], { width: 2, stop: 500 });
  assert.equal(b.points, 500);
  assert.ok(Math.max(...b.values) > 3 && Math.max(...b.values) < 3.5);
});

test('progress callback during binary transfers', async () => {
  const { tds } = await createSimInstrument();
  const seen = [];
  await tds.getWaveforms(['CH1'], {}, (p) => seen.push(p));
  assert.ok(seen.length > 0);
  assert.equal(seen.at(-1).received, 10000);
  assert.equal(seen.at(-1).source, 'CH1');
});

test('captureScreen delivers a BMP over the "serial" link', async () => {
  const { tds } = await createSimInstrument();
  const progress = [];
  const r = await tds.captureScreen({ format: 'BMPColor' }, (got, total) => progress.push([got, total]));
  assert.equal(r.type, 'bmp');
  assert.equal(r.length, 308278);
  assert.equal(Buffer.from(r.base64, 'base64').length, 308278);
  assert.deepEqual(progress.at(-1), [308278, 308278]);
  const png = await tds.captureScreen({ format: 'PNG', inksaver: true });
  assert.equal(png.type, 'png');
  // the connection keeps working after a hard copy
  assert.equal((await tds.identify()).model, 'TDS 3014');
});

test('measurements and immediate measurement', async () => {
  const { tds } = await createSimInstrument();
  const slots = await tds.readMeasurements();
  assert.equal(slots.length, 4);
  assert.equal(slots[0].type, 'FREQuency');
  const values = await tds.readMeasurementValues();
  assert.ok(Math.abs(values[0].value - 1000) < 2);
  assert.equal(values[0].units, 'Hz');
  const imm = await tds.immediateMeasurement('PK2pk', 'CH2');
  assert.ok(Math.abs(imm.value - 3.3) < 0.1);
  assert.equal(imm.units, 'V');
});

test('setups: save/recall, learn/apply', async () => {
  const { tds } = await createSimInstrument();
  await tds.writeChannel(3, { scale: 0.05 });
  await tds.saveSetup(1);
  await tds.writeChannel(3, { scale: 2 });
  await tds.recallSetup(1);
  assert.equal((await tds.readChannel(3)).scale, 0.05);
  const text = await tds.learnSetup();
  await tds.recallSetup('FACtory');
  assert.equal((await tds.readChannel(3)).scale, 0.1);
  const lines = await tds.applySetup(`# comment\n${text}\n`);
  assert.equal(lines, 1);
  assert.equal((await tds.readChannel(3)).scale, 0.05);
  assert.equal(tds.c.transport.sim.settings.HEADer, false, 'headers are switched off again');
});

test('events, clear status, self test, date/time, message, references', async () => {
  const { tds } = await createSimInstrument();
  await tds.write('NOT:A:COMMAND');
  const ev = await tds.readEvents();
  assert.equal(ev.esr, 32);
  assert.equal(ev.events[0].code, 113);
  await tds.clearStatus();
  assert.deepEqual((await tds.readEvents()).events, []);
  assert.deepEqual(await tds.selfTest(), { code: 0, passed: true });
  const dt = await tds.syncDateTime(new Date(2031, 4, 6, 7, 8, 9));
  assert.deepEqual(dt, { date: '2031-05-06', time: '07:08:09' });
  assert.equal((await tds.readGroup('datetime')).date, '2031-05-06');
  await tds.showMessage('Hello "world"', true);
  await tds.query('*OPC?'); // wait until the simulator has processed the commands
  assert.equal(tds.c.transport.sim.settings['MESSage:SHOW'], "Hello 'world'");
  await tds.saveWaveformToRef('CH1', 'REF3');
  await tds.writeGroup('refs', { ref3: true });
  const [ref] = await tds.getWaveforms(['REF3'], { stop: 50 });
  assert.equal(ref.points, 50);
});

test('liveFrame bundles status, waveforms and measurements', async () => {
  const { tds } = await createSimInstrument();
  const f = await tds.liveFrame({ maxPoints: 500 });
  assert.equal(f.waves.length, 3);
  assert.equal(f.waves[0].points, 500);
  assert.equal(f.partial, true);
  assert.equal(f.measurements.length, 4);
  assert.ok(Math.abs(f.measurements[0].value - 1000) < 2);
  await tds.writeGroup('horizontal', { recordLength: 500 });
  const g = await tds.liveFrame({ measurements: false });
  assert.equal(g.partial, false);
  assert.equal(g.measurements, null);
});

test('raw query, binary query and baud rate change', async () => {
  const { tds } = await createSimInstrument();
  assert.equal(await tds.query('HORizontal:MAIn:SCAle?'), '4.0E-4');
  await tds.write('DATa:SOUrce CH1;:DATa:STOP 8');
  const bin = await tds.queryBinary('CURVe?');
  assert.equal(bin.length, 8);
  const idn = await tds.changeBaudRate(38400);
  assert.equal(idn.model, 'TDS 3014');
  assert.equal(tds.c.transport.baudRate, 38400);
});

test('deviceClear aborts a running transfer', async () => {
  const { tds, simulator } = await createSimInstrument();
  // make the simulator swallow the next query
  const orig = simulator._execute.bind(simulator);
  simulator._execute = async (tokens, q, args, head) => (head.startsWith('HANG') ? new Promise(() => {}) : orig(tokens, q, args, head));
  const p = tds.query('HANG?', { timeout: 10000 });
  setTimeout(() => tds.deviceClear(), 50);
  await assert.rejects(() => p, /Aborted/);
});

test('helper functions and API surface', () => {
  assert.equal(parseValue({ type: 'number' }, ':X 1.5E0'), 1.5);
  assert.equal(parseValue({ type: 'bool' }, '1'), true);
  assert.equal(parseValue({ type: 'enum', options: ['SAMple', 'AVErage'] }, 'AVERAGE'), 'AVErage');
  assert.equal(parseValue({ type: 'string' }, '"abc"'), 'abc');
  assert.equal(formatValue({ type: 'number' }, 0.5), '5.0E-1');
  assert.equal(formatValue({ type: 'bool' }, true), 'ON');
  assert.equal(formatValue({ type: 'bool', writeMap: { true: 'RUN', false: 'STOP' } }, false), 'STOP');
  assert.equal(formatValue({ type: 'string' }, 'a"b'), '"a\'b"');
  assert.deepEqual([...decodeBinary(Buffer.from([0, 127, 128, 255]))], [0, 127, -128, -1]);
  assert.deepEqual([...decodeBinary(Buffer.from([0x80, 0x00, 0x00, 0x01]), 2)], [-32768, 1]);
  for (const m of PUBLIC_METHODS) assert.equal(typeof Tds3014.prototype[m], 'function', m);
});
