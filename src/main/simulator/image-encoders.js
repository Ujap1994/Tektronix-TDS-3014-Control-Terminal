// Minimal image encoders used by the simulator to produce realistic hard copies.
// Input is always an indexed image: { width, height, pixels: Uint8Array, palette: [[r,g,b], …] }.

import zlib from 'node:zlib';

/** Rotates an indexed image by 90° clockwise (used for LANdscape layout). */
export function rotate90(img) {
  const { width: w, height: h, pixels } = img;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // (x, y) -> (h - 1 - y, x) in a h × w image
      out[x * h + (h - 1 - y)] = pixels[y * w + x];
    }
  }
  return { width: h, height: w, pixels: out, palette: img.palette };
}

/** 8-bit palette BMP (Windows bitmap, bottom-up rows). */
export function encodeBmp8(img) {
  const { width: w, height: h, pixels, palette } = img;
  const rowSize = Math.ceil(w / 4) * 4;
  const paletteSize = 256 * 4;
  const dataOffset = 14 + 40 + paletteSize;
  const fileSize = dataOffset + rowSize * h;
  const buf = Buffer.alloc(fileSize);
  writeBmpHeaders(buf, { w, h, bpp: 8, fileSize, dataOffset, colors: 256, imageSize: rowSize * h });
  for (let i = 0; i < 256; i++) {
    const [r, g, b] = palette[i] || [0, 0, 0];
    buf[54 + i * 4] = b;
    buf[54 + i * 4 + 1] = g;
    buf[54 + i * 4 + 2] = r;
  }
  for (let y = 0; y < h; y++) {
    const dst = dataOffset + (h - 1 - y) * rowSize;
    buf.set(pixels.subarray(y * w, y * w + w), dst);
  }
  return buf;
}

/**
 * 1-bit BMP. Every pixel that differs from the background index becomes foreground.
 * @param {number} bgIndex palette index treated as background
 * @param {boolean} whiteBackground true: black on white (ink saver), false: white on black
 */
export function encodeBmp1(img, bgIndex = 0, whiteBackground = false) {
  const { width: w, height: h, pixels } = img;
  const rowSize = Math.ceil(w / 32) * 4;
  const dataOffset = 14 + 40 + 8;
  const fileSize = dataOffset + rowSize * h;
  const buf = Buffer.alloc(fileSize);
  writeBmpHeaders(buf, { w, h, bpp: 1, fileSize, dataOffset, colors: 2, imageSize: rowSize * h });
  const bg = whiteBackground ? 255 : 0;
  const fg = 255 - bg;
  buf.set([bg, bg, bg, 0, fg, fg, fg, 0], 54);
  for (let y = 0; y < h; y++) {
    const dst = dataOffset + (h - 1 - y) * rowSize;
    for (let x = 0; x < w; x++) {
      if (pixels[y * w + x] !== bgIndex) buf[dst + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return buf;
}

function writeBmpHeaders(buf, { w, h, bpp, fileSize, dataOffset, colors, imageSize }) {
  buf.write('BM', 0, 'latin1');
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(0, 6);
  buf.writeUInt32LE(dataOffset, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(w, 18);
  buf.writeInt32LE(h, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(bpp, 28);
  buf.writeUInt32LE(0, 30);
  buf.writeUInt32LE(imageSize, 34);
  buf.writeInt32LE(3780, 38); // 96 dpi
  buf.writeInt32LE(3780, 42);
  buf.writeUInt32LE(colors, 46);
  buf.writeUInt32LE(0, 50);
}

// ------------------------------------------------------------------ PNG

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

/** 8-bit palette PNG (color type 3). */
export function encodePng8(img) {
  const { width: w, height: h, pixels, palette } = img;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // indexed colour
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const used = Math.max(1, Math.min(256, palette.length));
  const plte = Buffer.alloc(used * 3);
  for (let i = 0; i < used; i++) plte.set(palette[i], i * 3);
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0; // filter: none
    raw.set(pixels.subarray(y * w, y * w + w), y * (w + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('PLTE', plte),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

// ------------------------------------------------------------------ TIFF

/** Uncompressed 8-bit palette TIFF (little endian). */
export function encodeTiff8(img) {
  const { width: w, height: h, pixels, palette } = img;
  const entries = [];
  const imageOffset = 8;
  const imageSize = w * h;
  const colorMapOffset = imageOffset + imageSize;
  const colorMapSize = 3 * 256 * 2;
  const resOffset = colorMapOffset + colorMapSize;
  const ifdOffset = resOffset + 16;

  // tag, type (3=SHORT, 4=LONG, 5=RATIONAL), count, value
  entries.push([256, 4, 1, w]);
  entries.push([257, 4, 1, h]);
  entries.push([258, 3, 1, 8]);
  entries.push([259, 3, 1, 1]);
  entries.push([262, 3, 1, 3]);
  entries.push([273, 4, 1, imageOffset]);
  entries.push([277, 3, 1, 1]);
  entries.push([278, 4, 1, h]);
  entries.push([279, 4, 1, imageSize]);
  entries.push([282, 5, 1, resOffset]);
  entries.push([283, 5, 1, resOffset + 8]);
  entries.push([296, 3, 1, 2]);
  entries.push([320, 3, 3 * 256, colorMapOffset]);

  const ifdSize = 2 + entries.length * 12 + 4;
  const buf = Buffer.alloc(ifdOffset + ifdSize);
  buf.write('II', 0, 'latin1');
  buf.writeUInt16LE(42, 2);
  buf.writeUInt32LE(ifdOffset, 4);
  buf.set(pixels.subarray(0, imageSize), imageOffset);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < 256; i++) {
      const v = (palette[i] || [0, 0, 0])[c];
      buf.writeUInt16LE(v * 257, colorMapOffset + (c * 256 + i) * 2);
    }
  }
  buf.writeUInt32LE(96, resOffset);
  buf.writeUInt32LE(1, resOffset + 4);
  buf.writeUInt32LE(96, resOffset + 8);
  buf.writeUInt32LE(1, resOffset + 12);

  let p = ifdOffset;
  buf.writeUInt16LE(entries.length, p);
  p += 2;
  for (const [tag, type, count, value] of entries) {
    buf.writeUInt16LE(tag, p);
    buf.writeUInt16LE(type, p + 2);
    buf.writeUInt32LE(count, p + 4);
    if (type === 3 && count === 1) buf.writeUInt16LE(value, p + 8);
    else buf.writeUInt32LE(value, p + 8);
    p += 12;
  }
  buf.writeUInt32LE(0, p);
  return buf;
}
