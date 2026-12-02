// Helpers for parsing instrument responses.

/**
 * Parses an IEEE-488.2 block header at buf[offset] ("#" + n + n digits of length).
 * @returns {{length: number|null, dataStart: number}|null} null if incomplete,
 *          length === null for indefinite-length blocks ("#0").
 */
export function parseBlockHeader(buf, offset = 0) {
  if (buf.length < offset + 2) return null;
  if (buf[offset] !== 0x23) throw new Error('Block does not start with "#"');
  const n = buf[offset + 1] - 0x30;
  if (n < 0 || n > 9) throw new Error('Invalid block header');
  if (n === 0) return { length: null, dataStart: offset + 2 };
  if (buf.length < offset + 2 + n) return null;
  const lenText = buf.subarray(offset + 2, offset + 2 + n).toString('latin1');
  const length = parseInt(lenText, 10);
  if (!Number.isFinite(length)) throw new Error(`Invalid block length "${lenText}"`);
  return { length, dataStart: offset + 2 + n };
}

/**
 * Splits a compound response "a;b;"c;d"" at semicolons/commas outside quotes.
 */
export function splitResponse(text, sep = ';') {
  const out = [];
  let cur = '';
  let quote = null;
  for (const ch of String(text)) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === sep) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.length || out.length) out.push(cur.trim());
  return out;
}

/** Removes surrounding quotes from a string response. */
export function unquote(text) {
  const s = String(text ?? '').trim();
  if (s.length >= 2 && ((s[0] === '"' && s.at(-1) === '"') || (s[0] === "'" && s.at(-1) === "'"))) {
    return s.slice(1, -1).replace(/""/g, '"');
  }
  return s;
}

/** Strips a response header like ":CH1:SCALE 1.0E0" -> "1.0E0" (when HEADer ON). */
export function stripHeader(text) {
  const s = String(text ?? '').trim();
  if (s.startsWith(':')) {
    const i = s.indexOf(' ');
    return i >= 0 ? s.slice(i + 1).trim() : '';
  }
  return s;
}

/** Parses booleans returned as 1/0/ON/OFF. */
export function parseBool(text) {
  const s = stripHeader(text).toUpperCase();
  return s === '1' || s === 'ON';
}

/** Parses an NR1/NR2/NR3 number. Returns NaN for garbage. */
export function parseNumber(text) {
  return parseFloat(stripHeader(text));
}

/**
 * Parses an *IDN? response "TEKTRONIX,TDS 3014,0,CF:91.1CT FV:v3.41 …".
 */
export function parseIdn(text) {
  const parts = splitResponse(stripHeader(text), ',');
  const [manufacturer = '', model = '', serial = '', ...rest] = parts;
  const firmware = rest.join(',');
  const fv = firmware.match(/FV:\s*v?([\d.]+)/i);
  return {
    raw: String(text).trim(),
    manufacturer: manufacturer.trim(),
    model: model.trim(),
    serial: serial.trim(),
    firmware: firmware.trim(),
    firmwareVersion: fv ? fv[1] : '',
    modules: (firmware.match(/TDS3\w+:v?[\d.]+/gi) || []).map((m) => m.toUpperCase())
  };
}

/** Parses an ALLEv? response into a list of { code, message }. */
export function parseEvents(text) {
  const parts = splitResponse(stripHeader(text), ',');
  const events = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const code = parseInt(parts[i], 10);
    events.push({ code, message: unquote(parts[i + 1]) });
  }
  if (!events.length && parts.length === 1 && parts[0]) {
    events.push({ code: parseInt(parts[0], 10) || 0, message: '' });
  }
  return events.filter((e) => e.code !== 0 && e.code !== 1);
}

/**
 * Detects the total size of a hard copy from its first bytes, if the format
 * carries it. Returns null if unknown (then idle-timeout detection is used).
 */
export function detectImageSize(buf) {
  if (buf.length >= 6 && buf[0] === 0x42 && buf[1] === 0x4d) {
    // BMP: total file size at offset 2 (little endian)
    const size = buf.readUInt32LE(2);
    if (size > 54 && size < 16 * 1024 * 1024) return size;
  }
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    // PNG: complete when the IEND chunk has arrived
    const iend = buf.indexOf(Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]));
    if (iend >= 0) return iend + 8;
  }
  return null;
}

/** Guesses the image type of a buffer by its magic bytes. */
export function sniffImageType(buf) {
  if (!buf || buf.length < 4) return 'unknown';
  if (buf[0] === 0x42 && buf[1] === 0x4d) return 'bmp';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'png';
  if ((buf[0] === 0x49 && buf[1] === 0x49) || (buf[0] === 0x4d && buf[1] === 0x4d)) return 'tif';
  if (buf[0] === 0x0a) return 'pcx';
  if (buf[0] === 0x25 && buf[1] === 0x21) return 'eps';
  if (buf[0] === 0x1f && buf[1] === 0x8b) return 'gz';
  return 'unknown';
}

/** Growable receive buffer with cheap append/consume. */
export class ByteQueue {
  constructor(capacity = 4096) {
    this.buf = Buffer.alloc(capacity);
    this.length = 0;
  }

  append(chunk) {
    const need = this.length + chunk.length;
    if (need > this.buf.length) {
      let cap = this.buf.length * 2;
      while (cap < need) cap *= 2;
      const nb = Buffer.alloc(cap);
      this.buf.copy(nb, 0, 0, this.length);
      this.buf = nb;
    }
    chunk.copy(this.buf, this.length);
    this.length = need;
  }

  /** Current content (a view, valid until the next append/consume). */
  view() {
    return this.buf.subarray(0, this.length);
  }

  consume(n) {
    const k = Math.min(n, this.length);
    this.buf.copyWithin(0, k, this.length);
    this.length -= k;
  }

  clear() {
    this.length = 0;
    if (this.buf.length > 1024 * 1024) this.buf = Buffer.alloc(4096);
  }
}
