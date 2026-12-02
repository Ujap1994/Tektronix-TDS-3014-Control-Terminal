import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { crc32, encodePng8, encodeBmp8, encodeBmp1, encodeTiff8, rotate90 } from '../src/main/simulator/image-encoders.js';

const img = {
  width: 3,
  height: 2,
  pixels: Uint8Array.from([0, 1, 2, 3, 4, 5]),
  palette: [[0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [255, 255, 255]]
};

test('crc32 matches the reference value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('PNG: signature, chunks and decodable pixel data', () => {
  const png = encodePng8(img);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 3);
  assert.equal(png.readUInt32BE(20), 2);
  assert.equal(png[25], 3, 'indexed colour');
  // find and inflate IDAT
  let p = 8;
  let idat = null;
  while (p < png.length) {
    const len = png.readUInt32BE(p);
    const type = png.subarray(p + 4, p + 8).toString('latin1');
    const data = png.subarray(p + 8, p + 8 + len);
    assert.equal(png.readUInt32BE(p + 8 + len), crc32(png.subarray(p + 4, p + 8 + len)), `CRC of ${type}`);
    if (type === 'IDAT') idat = data;
    p += 12 + len;
  }
  const raw = zlib.inflateSync(idat);
  assert.deepEqual([...raw], [0, 0, 1, 2, 0, 3, 4, 5]);
});

test('8-bit BMP: header, palette and bottom-up rows', () => {
  const bmp = encodeBmp8(img);
  assert.equal(bmp.toString('latin1', 0, 2), 'BM');
  assert.equal(bmp.readUInt32LE(2), bmp.length);
  assert.equal(bmp.readInt32LE(18), 3);
  assert.equal(bmp.readInt32LE(22), 2);
  assert.equal(bmp.readUInt16LE(28), 8);
  const off = bmp.readUInt32LE(10);
  // first stored row is the bottom row (3, 4, 5), padded to 4 bytes
  assert.deepEqual([...bmp.subarray(off, off + 3)], [3, 4, 5]);
  assert.deepEqual([...bmp.subarray(off + 4, off + 7)], [0, 1, 2]);
  // palette entry 1 = red, stored as BGR0
  assert.deepEqual([...bmp.subarray(58, 62)], [0, 0, 255, 0]);
});

test('1-bit BMP marks non-background pixels', () => {
  const bmp = encodeBmp1(img, 0, false);
  assert.equal(bmp.readUInt16LE(28), 1);
  const off = bmp.readUInt32LE(10);
  assert.equal(bmp[off] & 0xe0, 0xe0, 'bottom row: all three pixels set');
  assert.equal(bmp[off + 4] & 0xe0, 0x60, 'top row: first pixel is background');
});

test('TIFF: little-endian header and image data', () => {
  const tif = encodeTiff8(img);
  assert.equal(tif.toString('latin1', 0, 2), 'II');
  assert.equal(tif.readUInt16LE(2), 42);
  assert.deepEqual([...tif.subarray(8, 14)], [0, 1, 2, 3, 4, 5]);
  const ifd = tif.readUInt32LE(4);
  assert.ok(tif.readUInt16LE(ifd) >= 10, 'IFD entries');
});

test('rotate90 swaps width and height (clockwise)', () => {
  const r = rotate90(img);
  assert.equal(r.width, 2);
  assert.equal(r.height, 3);
  // original rows: [0 1 2] / [3 4 5] -> rotated rows: [3 0] / [4 1] / [5 2]
  assert.deepEqual([...r.pixels], [3, 0, 4, 1, 5, 2]);
});
