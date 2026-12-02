import test from 'node:test';
import assert from 'node:assert/strict';
import { ScpiClient, TimeoutError } from '../src/main/scpi/scpi-client.js';
import { detectImageSize } from '../src/main/scpi/parsers.js';
import { FakeTransport } from './helpers.js';

test('query appends the terminator and reads one line', async () => {
  const t = new FakeTransport((cmd) => (cmd === '*IDN?' ? 'TEKTRONIX,TDS 3014,0,FV:v3.41\n' : null));
  const c = new ScpiClient(t, { eol: '\n', timeout: 500 });
  assert.equal(await c.query('*IDN?'), 'TEKTRONIX,TDS 3014,0,FV:v3.41');
  assert.equal(t.written[0], '*IDN?\n');
});

test('every line terminator variant is accepted', async () => {
  for (const eol of ['\n', '\r', '\r\n', '\n\r']) {
    const t = new FakeTransport(() => `1.0E0${eol}`);
    const c = new ScpiClient(t, { timeout: 500 });
    assert.equal(await c.query('CH1:SCAle?'), '1.0E0');
    assert.equal(await c.query('CH1:SCAle?'), '1.0E0', `second query with ${JSON.stringify(eol)}`);
  }
});

test('custom command terminator (CR+LF)', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { eol: '\r\n' });
  await c.write('ACQuire:STATE RUN');
  assert.equal(t.written[0], 'ACQuire:STATE RUN\r\n');
});

test('answers split into several chunks are joined', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 500 });
  const p = c.query('X?');
  setTimeout(() => t.push('12'), 5);
  setTimeout(() => t.push('34\n'), 15);
  assert.equal(await p, '1234');
});

test('timeouts reject with TimeoutError and late answers are discarded', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 100 });
  await assert.rejects(() => c.query('SLOW?'), TimeoutError);
  t.push('late answer\n');
  t.handler = () => 'fresh\n';
  assert.equal(await c.query('FAST?'), 'fresh');
});

test('transactions are serialised', async () => {
  const order = [];
  const t = new FakeTransport((cmd) => {
    order.push(cmd);
    return `${cmd}-ok\n`;
  });
  const c = new ScpiClient(t, { timeout: 500 });
  const results = await Promise.all([
    c.transaction(async (io) => [await io.query('A1?'), await io.query('A2?')]),
    c.query('B?'),
    c.transaction(async (io) => io.query('C?'))
  ]);
  assert.deepEqual(order, ['A1?', 'A2?', 'B?', 'C?']);
  assert.deepEqual(results, [['A1?-ok', 'A2?-ok'], 'B?-ok', 'C?-ok']);
});

test('a failing transaction does not block the queue', async () => {
  const t = new FakeTransport(() => 'ok\n');
  const c = new ScpiClient(t, { timeout: 200 });
  await assert.rejects(() => c.transaction(async () => {
    throw new Error('boom');
  }), /boom/);
  assert.equal(await c.query('X?'), 'ok');
});

test('binary blocks are read completely, with progress', async () => {
  const data = Buffer.from([1, 2, 3, 0x0a, 5, 0xff, 7, 8, 9, 10]);
  const block = Buffer.concat([Buffer.from('#210'), data, Buffer.from('\n')]);
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 500 });
  const progress = [];
  const p = c.transaction((io) => io.queryBlock('CURVe?', { onProgress: (a, b) => progress.push([a, b]) }));
  setTimeout(() => t.push(block.subarray(0, 7)), 5);
  setTimeout(() => t.push(block.subarray(7)), 15);
  const out = await p;
  assert.deepEqual([...out], [...data]);
  assert.deepEqual(progress.at(-1), [10, 10]);
  // the trailing LF must not disturb the next query
  t.handler = () => 'next\n';
  assert.equal(await c.query('N?'), 'next');
});

test('text instead of a binary block raises a clear error', async () => {
  const t = new FakeTransport(() => '1,2,3\n');
  const c = new ScpiClient(t, { timeout: 500 });
  await assert.rejects(() => c.transaction((io) => io.queryBlock('CURVe?')), /Expected binary block/);
});

test('readRaw stops at the size given in a BMP header', async () => {
  const bmp = Buffer.alloc(3000, 7);
  bmp.write('BM', 0, 'latin1');
  bmp.writeUInt32LE(3000, 2);
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 500 });
  const seen = [];
  const p = c.transaction((io) =>
    io.readRaw({ startTimeout: 1000, idleTimeout: 2000, detectSize: detectImageSize, onProgress: (got, total) => seen.push([got, total]) })
  );
  for (let i = 0; i < 3000; i += 1000) setTimeout(() => t.push(bmp.subarray(i, i + 1000)), 5 + i / 100);
  const t0 = Date.now();
  const out = await p;
  assert.equal(out.length, 3000);
  assert.ok(Date.now() - t0 < 1000, 'finished without waiting for the idle timeout');
  assert.deepEqual(seen.at(-1), [3000, 3000]);
});

test('readRaw ends after the idle timeout if the size is unknown', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 500 });
  const p = c.transaction((io) => io.readRaw({ startTimeout: 1000, idleTimeout: 80 }));
  setTimeout(() => t.push(Buffer.from('%!PS-Adobe-3.0 EPSF')), 5);
  const out = await p;
  assert.equal(out.toString(), '%!PS-Adobe-3.0 EPSF');
});

test('readRaw rejects if nothing arrives', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 500 });
  await assert.rejects(() => c.transaction((io) => io.readRaw({ startTimeout: 60 })), TimeoutError);
});

test('abortPending cancels a waiting read', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 5000 });
  const p = c.query('HANG?');
  setTimeout(() => c.abortPending(new Error('aborted')), 20);
  await assert.rejects(() => p, /aborted/);
});

test('log events mark background (quiet) traffic', async () => {
  const t = new FakeTransport(() => '1\n');
  const c = new ScpiClient(t, { timeout: 500 });
  const log = [];
  c.on('log', (e) => log.push(e));
  await c.query('A?');
  await c.query('B?', { quiet: true });
  assert.deepEqual(log.map((e) => [e.dir, e.text, e.quiet]), [
    ['tx', 'A?', false], ['rx', '1', false], ['tx', 'B?', true], ['rx', '1', true]
  ]);
});

test('closing the transport rejects pending and further requests', async () => {
  const t = new FakeTransport(() => null);
  const c = new ScpiClient(t, { timeout: 5000 });
  const p = c.query('X?');
  setTimeout(() => t.emit('close'), 10);
  await assert.rejects(() => p, /closed/);
  await assert.rejects(() => c.query('Y?'), /Not connected/);
});
