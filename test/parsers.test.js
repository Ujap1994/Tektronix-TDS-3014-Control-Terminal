import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBlockHeader, splitResponse, unquote, stripHeader, parseBool, parseNumber, parseIdn, parseEvents,
  detectImageSize, sniffImageType, ByteQueue
} from '../src/main/scpi/parsers.js';

test('parseBlockHeader handles complete, incomplete and indefinite headers', () => {
  assert.deepEqual(parseBlockHeader(Buffer.from('#41000xyz')), { length: 1000, dataStart: 6 });
  assert.deepEqual(parseBlockHeader(Buffer.from('ab#3123'), 2), { length: 123, dataStart: 7 });
  assert.equal(parseBlockHeader(Buffer.from('#4')), null);
  assert.equal(parseBlockHeader(Buffer.from('#41')), null);
  assert.deepEqual(parseBlockHeader(Buffer.from('#0abc')), { length: null, dataStart: 2 });
  assert.throws(() => parseBlockHeader(Buffer.from('X41000')));
  assert.throws(() => parseBlockHeader(Buffer.from('#A')));
});

test('splitResponse respects quotes', () => {
  assert.deepEqual(splitResponse('1;2;"a;b";4'), ['1', '2', '"a;b"', '4']);
  assert.deepEqual(splitResponse('113,"Undefined, header"', ','), ['113', '"Undefined, header"']);
  assert.deepEqual(splitResponse(''), []);
  assert.deepEqual(splitResponse('single'), ['single']);
});

test('unquote, stripHeader, parseBool, parseNumber', () => {
  assert.equal(unquote('"Ch1"'), 'Ch1');
  assert.equal(unquote("'x'"), 'x');
  assert.equal(unquote('plain'), 'plain');
  assert.equal(stripHeader(':CH1:SCALE 1.0E0'), '1.0E0');
  assert.equal(stripHeader('1.0E0'), '1.0E0');
  assert.equal(parseBool('1'), true);
  assert.equal(parseBool('ON'), true);
  assert.equal(parseBool(':SELECT:CH1 0'), false);
  assert.equal(parseNumber(':HORIZONTAL:MAIN:SCALE 4.0E-4'), 4e-4);
});

test('parseIdn splits manufacturer, model, serial, firmware and modules', () => {
  const idn = parseIdn('TEKTRONIX,TDS 3014,0,CF:91.1CT FV:v3.41 TDS3GM:v1.00 TDS3FFT:v1.00');
  assert.equal(idn.manufacturer, 'TEKTRONIX');
  assert.equal(idn.model, 'TDS 3014');
  assert.equal(idn.serial, '0');
  assert.equal(idn.firmwareVersion, '3.41');
  assert.deepEqual(idn.modules, ['TDS3GM:V1.00', 'TDS3FFT:V1.00']);
});

test('parseEvents ignores the "queue empty" entries', () => {
  assert.deepEqual(parseEvents('0,"No events to report - queue empty"'), []);
  assert.deepEqual(parseEvents('113,"Undefined header",222,"Data out of range"'), [
    { code: 113, message: 'Undefined header' },
    { code: 222, message: 'Data out of range' }
  ]);
});

test('detectImageSize reads BMP headers and finds the PNG end', () => {
  const bmp = Buffer.alloc(100);
  bmp.write('BM', 0, 'latin1');
  bmp.writeUInt32LE(308278, 2);
  assert.equal(detectImageSize(bmp), 308278);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(20),
    Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82])
  ]);
  assert.equal(detectImageSize(png), png.length);
  assert.equal(detectImageSize(png.subarray(0, 20)), null);
  assert.equal(detectImageSize(Buffer.from('II*\0')), null);
});

test('sniffImageType recognises the hard copy formats', () => {
  assert.equal(sniffImageType(Buffer.from('BM\0\0')), 'bmp');
  assert.equal(sniffImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47])), 'png');
  assert.equal(sniffImageType(Buffer.from('II*\0')), 'tif');
  assert.equal(sniffImageType(Buffer.from('MM\0*')), 'tif');
  assert.equal(sniffImageType(Buffer.from([0x0a, 5, 1, 8])), 'pcx');
  assert.equal(sniffImageType(Buffer.from('%!PS')), 'eps');
  assert.equal(sniffImageType(Buffer.from([0x1f, 0x8b, 8, 0])), 'gz');
  assert.equal(sniffImageType(Buffer.from('xyzw')), 'unknown');
  assert.equal(sniffImageType(null), 'unknown');
});

test('ByteQueue appends, grows and consumes', () => {
  const q = new ByteQueue(4);
  q.append(Buffer.from('hello'));
  q.append(Buffer.from(' world'));
  assert.equal(q.length, 11);
  assert.equal(q.view().toString(), 'hello world');
  q.consume(6);
  assert.equal(q.view().toString(), 'world');
  q.consume(100);
  assert.equal(q.length, 0);
  q.append(Buffer.from('x'));
  q.clear();
  assert.equal(q.length, 0);
});
