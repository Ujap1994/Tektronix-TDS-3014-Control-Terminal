// High-level API for the Tektronix TDS 3014 (and other TDS3000 models).
// All methods are serialised through ScpiClient.transaction().

import { GROUPS, header } from './command-map.js';
import { matchEnum } from '../../shared/constants.js';
import { toNR3 } from '../../shared/format.js';
import {
  splitResponse, stripHeader, unquote, parseBool, parseIdn, parseEvents, detectImageSize, sniffImageType
} from '../scpi/parsers.js';

/** Maximum number of queries combined into one compound message. */
const MAX_COMPOUND = 8;

/** Methods the renderer may call via IPC. */
export const PUBLIC_METHODS = [
  'identify', 'initialize', 'readGroup', 'writeGroup', 'readStatus',
  'readChannel', 'writeChannel', 'readAllChannels',
  'run', 'stop', 'single', 'autoset', 'forceTrigger', 'setLevel50', 'factoryDefault', 'reset',
  'readMeasurements', 'readMeasurementValues', 'immediateMeasurement',
  'captureScreen', 'getWaveforms', 'liveFrame', 'saveSetup', 'recallSetup', 'learnSetup', 'applySetup',
  'saveWaveformToRef', 'showMessage', 'syncDateTime', 'selfTest', 'clearStatus', 'readEvents',
  'write', 'query', 'queryBinary', 'deviceClear', 'changeBaudRate'
];

export class Tds3014 {
  /**
   * @param {import('../scpi/scpi-client.js').ScpiClient} client
   */
  constructor(client) {
    this.c = client;
  }

  // ------------------------------------------------------------------ basics

  /** Puts the instrument into a well-defined protocol state and identifies it. */
  initialize() {
    return this.c.transaction(async (io) => {
      // An empty line terminates any partial command left in the scope's input buffer.
      await io.write('');
      await io.delay(50);
      io.flush();
      await io.write('HEADer OFF');
      await io.write('VERBose ON');
      const idn = await io.query('*IDN?');
      return parseIdn(idn);
    });
  }

  identify(opts = {}) {
    return this.c.transaction(async (io) => parseIdn(await io.query('*IDN?', opts)), opts);
  }

  write(cmd) {
    return this.c.write(cmd);
  }

  query(cmd, opts = {}) {
    return this.c.query(cmd, opts);
  }

  async queryBinary(cmd) {
    const data = await this.c.transaction((io) => io.queryBlock(cmd));
    return { length: data.length, base64: data.toString('base64') };
  }

  // ------------------------------------------------------- generic groups

  /**
   * Reads all fields of a group from the command map.
   * Fields that fail (e.g. option module not installed) are reported in "_errors".
   */
  readGroup(group, n, opts = {}) {
    const fields = GROUPS[group];
    if (!fields) throw new Error(`Unknown group "${group}"`);
    return this.c.transaction((io) => this._readFields(io, fields, n), opts);
  }

  /** Writes the given values of a group. Only keys present in `values` are sent. */
  writeGroup(group, values, n) {
    const fields = GROUPS[group];
    if (!fields) throw new Error(`Unknown group "${group}"`);
    return this.c.transaction(async (io) => {
      for (const f of fields) {
        if (!(f.key in values) || f.readonly) continue;
        await io.write(`${header(f, n)} ${formatValue(f, values[f.key])}`);
      }
      return true;
    });
  }

  async _readFields(io, fields, n) {
    const result = { _errors: [] };
    for (let i = 0; i < fields.length; i += MAX_COMPOUND) {
      const chunk = fields.slice(i, i + MAX_COMPOUND);
      const msg = chunk.map((f, k) => `${k ? ':' : ''}${header(f, n)}?`).join(';');
      let parts = null;
      try {
        parts = splitResponse(await io.query(msg));
      } catch {
        parts = null;
      }
      if (parts && parts.length === chunk.length) {
        chunk.forEach((f, k) => {
          result[f.key] = parseValue(f, parts[k]);
        });
        continue;
      }
      // Fallback: query one by one so a single unsupported command does not spoil the rest.
      for (const f of chunk) {
        try {
          result[f.key] = parseValue(f, await io.query(`${header(f, n)}?`, { timeout: 2000 }));
        } catch (err) {
          result[f.key] = undefined;
          result._errors.push({ key: f.key, cmd: header(f, n), message: err.message });
        }
      }
    }
    return result;
  }

  readStatus(opts = {}) {
    return this.readGroup('status', undefined, opts);
  }

  readChannel(n) {
    return this.readGroup('channel', n);
  }

  writeChannel(n, values) {
    return this.writeGroup('channel', values, n);
  }

  async readAllChannels() {
    const out = {};
    for (let n = 1; n <= 4; n++) out[`CH${n}`] = await this.readChannel(n);
    out.math = await this.readGroup('math');
    out.refs = await this.readGroup('refs');
    return out;
  }

  // ------------------------------------------------------- front panel keys

  run() {
    return this.c.transaction(async (io) => {
      await io.write('ACQuire:STOPAfter RUNSTop');
      await io.write('ACQuire:STATE RUN');
    });
  }

  stop() {
    return this.c.write('ACQuire:STATE STOP');
  }

  single() {
    return this.c.transaction(async (io) => {
      await io.write('ACQuire:STOPAfter SEQuence');
      await io.write('ACQuire:STATE RUN');
    });
  }

  autoset() {
    return this.c.transaction(async (io) => {
      await io.write('AUTOSet EXECute');
      // Autoset takes a few seconds; *OPC? returns when it is done.
      await io.query('*OPC?', { timeout: 20000 });
    });
  }

  forceTrigger() {
    return this.c.write('TRIGger FORCe');
  }

  setLevel50() {
    return this.c.write('TRIGger:A SETLevel');
  }

  factoryDefault() {
    return this.c.transaction(async (io) => {
      await io.write('FACtory');
      await io.query('*OPC?', { timeout: 20000 });
      await io.write('HEADer OFF');
      await io.write('VERBose ON');
    });
  }

  reset() {
    return this.c.transaction(async (io) => {
      await io.write('*RST');
      await io.query('*OPC?', { timeout: 20000 });
      await io.write('HEADer OFF');
      await io.write('VERBose ON');
    });
  }

  // ------------------------------------------------------- measurements

  async readMeasurements() {
    const slots = [];
    for (let n = 1; n <= 4; n++) slots.push(await this.readGroup('measurement', n));
    return slots;
  }

  /** Reads the values of all four measurement slots in one compound query. */
  readMeasurementValues(opts = {}) {
    return this.c.transaction(async (io) => {
      const fields = [];
      for (let n = 1; n <= 4; n++) {
        for (const f of GROUPS.measurementValue) fields.push({ ...f, cmd: header(f, n), key: `${f.key}${n}` });
      }
      const r = await this._readFields(io, fields);
      return [1, 2, 3, 4].map((n) => ({ value: r[`value${n}`], units: r[`units${n}`] }));
    }, opts);
  }

  immediateMeasurement(type, source, source2) {
    return this.c.transaction(async (io) => {
      await io.write(`MEASUrement:IMMed:TYPe ${type}`);
      await io.write(`MEASUrement:IMMed:SOUrce1 ${source}`);
      if (source2) await io.write(`MEASUrement:IMMed:SOUrce2 ${source2}`);
      const value = parseFloat(stripHeader(await io.query('MEASUrement:IMMed:VALue?')));
      const units = unquote(stripHeader(await io.query('MEASUrement:IMMed:UNIts?')));
      return { value, units };
    });
  }

  // ------------------------------------------------------- hard copy

  /**
   * Captures the screen via HARDCopy STARt over the RS-232 interface.
   * @returns {{format, base64, length, type, seconds}}
   */
  captureScreen({ format = 'BMPColor', layout = 'PORTRait', inksaver = false, startTimeout = 30000 } = {}, onProgress) {
    return this.c.transaction(async (io) => {
      await io.write(`HARDCopy:FORMat ${format}`);
      await io.write(`HARDCopy:LAYout ${layout}`);
      await io.write(`HARDCopy:INKSaver ${inksaver ? 'ON' : 'OFF'}`);
      await io.write('HARDCopy:PORT RS232');
      await io.query('*OPC?', { timeout: 10000 });
      io.flush();
      const t0 = Date.now();
      await io.write('HARDCopy STARt');
      const data = await io.readRaw({ startTimeout, idleTimeout: 3000, detectSize: detectImageSize, onProgress });
      // Some firmware versions append a line terminator; give it time to arrive and drop it.
      await io.delay(200);
      io.flush();
      return {
        format,
        length: data.length,
        type: sniffImageType(data),
        seconds: (Date.now() - t0) / 1000,
        base64: data.toString('base64')
      };
    });
  }

  // ------------------------------------------------------- waveform data

  /**
   * Transfers waveforms (CURVe?) with their scaling (WFMPre).
   * @param {string[]} sources e.g. ["CH1","CH2"]
   * @param {object} opts { encoding: "RIBinary"|"ASCIi", width: 1|2, start, stop }
   */
  getWaveforms(sources, { encoding = 'RIBinary', width = 1, start = 1, stop = 10000, quiet = false } = {}, onProgress) {
    return this.c.transaction((io) => this._getWaveforms(io, sources, { encoding, width, start, stop }, onProgress), { quiet });
  }

  async _getWaveforms(io, sources, { encoding, width, start, stop }, onProgress) {
    const results = [];
    for (const src of sources) {
      // Inactive waveforms cannot be transferred.
      let active;
      try {
        active = parseBool(await io.query(`SELect:${src}?`));
      } catch {
        active = true; // unknown – try the transfer anyway
      }
      if (!active) {
        results.push({ source: src, skipped: true, reason: 'not displayed' });
        continue;
      }
      await io.write(`DATa:SOUrce ${src}`);
      await io.write(`DATa:ENCdg ${encoding}`);
      await io.write(`DATa:WIDth ${width}`);
      await io.write(`DATa:STARt ${start}`);
      await io.write(`DATa:STOP ${stop}`);
      const pre = await this._readPreamble(io);
      let raw;
      if (encoding.toUpperCase().startsWith('ASC')) {
        const line = await io.query('CURVe?', { timeout: 120000 });
        raw = stripHeader(line).split(',').filter((x) => x !== '').map((x) => parseInt(x, 10));
      } else {
        const block = await io.queryBlock('CURVe?', {
          timeout: 30000,
          onProgress: (got, total) => onProgress && onProgress({ source: src, received: got, total })
        });
        raw = decodeBinary(block, width);
      }
      const values = new Float64Array(raw.length);
      for (let i = 0; i < raw.length; i++) values[i] = (raw[i] - pre.yOff) * pre.yMult + pre.yZero;
      results.push({
        source: src,
        points: raw.length,
        x0: pre.xZero + (start - 1 - pre.ptOff) * pre.xIncr,
        dx: pre.xIncr,
        xUnit: pre.xUnit,
        yUnit: pre.yUnit,
        wfid: pre.wfid,
        preamble: pre,
        values
      });
    }
    return results;
  }

  /**
   * One frame of the live view: status, the waveforms of all displayed channels
   * and (optionally) the measurement values – in a single quiet transaction.
   */
  liveFrame({ maxPoints = 500, measurements = true } = {}) {
    return this.c.transaction(async (io) => {
      const status = await this._readFields(io, GROUPS.status);
      const sources = ['CH1', 'CH2', 'CH3', 'CH4'].filter((c) => status[c.toLowerCase()]);
      const extra = await this._readFields(io, [
        { key: 'math', cmd: 'SELect:MATH', type: 'bool' },
        ...[1, 2, 3, 4].flatMap((n) => [
          { key: `pos${n}`, cmd: `CH${n}:POSition`, type: 'number' },
          { key: `off${n}`, cmd: `CH${n}:OFFSet`, type: 'number' }
        ]),
        { key: 'trigPos', cmd: 'HORizontal:TRIGger:POSition', type: 'number' }
      ]);
      if (extra.math) sources.push('MATH');
      const recordLength = Number(status.recordLength) || 10000;
      const stop = Math.min(recordLength, maxPoints);
      const waves = sources.length
        ? await this._getWaveforms(io, sources, { encoding: 'RIBinary', width: 1, start: 1, stop })
        : [];
      let meas = null;
      if (measurements) {
        const fields = [];
        for (let n = 1; n <= 4; n++) {
          fields.push({ key: `state${n}`, cmd: `MEASUrement:MEAS${n}:STATE`, type: 'bool' });
          fields.push({ key: `type${n}`, cmd: `MEASUrement:MEAS${n}:TYPe`, type: 'string' });
          fields.push({ key: `source${n}`, cmd: `MEASUrement:MEAS${n}:SOUrce1`, type: 'string' });
          fields.push({ key: `value${n}`, cmd: `MEASUrement:MEAS${n}:VALue`, type: 'number' });
        }
        const r = await this._readFields(io, fields);
        meas = [1, 2, 3, 4].map((n) => ({
          state: r[`state${n}`],
          type: r[`type${n}`],
          source: r[`source${n}`],
          value: r[`value${n}`]
        }));
      }
      return { status, extra, waves, measurements: meas, partial: stop < recordLength, recordLength };
    }, { quiet: true });
  }

  async _readPreamble(io) {
    const fields = [
      { key: 'xIncr', cmd: 'WFMPre:XINcr', type: 'number' },
      { key: 'xZero', cmd: 'WFMPre:XZEro', type: 'number' },
      { key: 'ptOff', cmd: 'WFMPre:PT_Off', type: 'number' },
      { key: 'yMult', cmd: 'WFMPre:YMUlt', type: 'number' },
      { key: 'yOff', cmd: 'WFMPre:YOFf', type: 'number' },
      { key: 'yZero', cmd: 'WFMPre:YZEro', type: 'number' },
      { key: 'nrPt', cmd: 'WFMPre:NR_Pt', type: 'number' },
      { key: 'xUnit', cmd: 'WFMPre:XUNit', type: 'string' },
      { key: 'yUnit', cmd: 'WFMPre:YUNit', type: 'string' },
      { key: 'wfid', cmd: 'WFMPre:WFId', type: 'string' }
    ];
    const r = await this._readFields(io, fields);
    if (!Number.isFinite(r.xIncr) || !Number.isFinite(r.yMult)) {
      throw new Error('Could not read waveform preamble (WFMPre)');
    }
    return {
      xIncr: r.xIncr,
      xZero: r.xZero || 0,
      ptOff: r.ptOff || 0,
      yMult: r.yMult,
      yOff: r.yOff || 0,
      yZero: r.yZero || 0,
      nrPt: r.nrPt,
      xUnit: r.xUnit || 's',
      yUnit: r.yUnit || 'V',
      wfid: r.wfid || ''
    };
  }

  // ------------------------------------------------------- setups

  saveSetup(slot) {
    return this.c.write(`SAVe:SETUp ${Number(slot)}`);
  }

  recallSetup(slot) {
    const arg = String(slot).toUpperCase().startsWith('FAC') ? 'FACtory' : Number(slot);
    return this.c.transaction(async (io) => {
      await io.write(`RECAll:SETUp ${arg}`);
      await io.query('*OPC?', { timeout: 20000 });
    });
  }

  /** Returns the complete instrument setup as a command string (SET?). */
  learnSetup() {
    return this.c.transaction(async (io) => stripLearnHeader(await io.query('SET?', { timeout: 20000 })));
  }

  /** Sends a setup string obtained by learnSetup() back to the instrument. */
  applySetup(text) {
    const lines = String(text)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    return this.c.transaction(async (io) => {
      for (const line of lines) await io.write(line);
      await io.query('*OPC?', { timeout: 20000 });
      await io.write('HEADer OFF');
      await io.write('VERBose ON');
      return lines.length;
    });
  }

  saveWaveformToRef(source, ref) {
    return this.c.write(`SAVe:WAVEform ${source},${ref}`);
  }

  // ------------------------------------------------------- system

  showMessage(text, show = true) {
    return this.c.transaction(async (io) => {
      if (text !== undefined && text !== null) {
        await io.write(`MESSage:SHOW "${String(text).replace(/"/g, "'")}"`);
      }
      await io.write(`MESSage:STATE ${show ? 'ON' : 'OFF'}`);
    });
  }

  syncDateTime(date = new Date()) {
    const p = (x) => String(x).padStart(2, '0');
    const d = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
    const t = `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
    return this.c.transaction(async (io) => {
      await io.write(`DATE "${d}"`);
      await io.write(`TIME "${t}"`);
      return { date: d, time: t };
    });
  }

  selfTest() {
    return this.c.transaction(async (io) => {
      const r = stripHeader(await io.query('*TST?', { timeout: 120000 }));
      return { code: parseInt(r, 10), passed: parseInt(r, 10) === 0 };
    });
  }

  clearStatus() {
    return this.c.write('*CLS');
  }

  /** Reads the Standard Event Status Register and all queued events. */
  readEvents(opts = {}) {
    return this.c.transaction(async (io) => {
      const esr = parseInt(stripHeader(await io.query('*ESR?')), 10);
      const events = parseEvents(await io.query('ALLEv?'));
      return { esr, events };
    }, opts);
  }

  /** Sends BREAK (device clear). Not queued: it must also work while a transfer hangs. */
  async deviceClear() {
    this.c.abortPending(new Error('Aborted by user (device clear)'));
    await this.c.transport.sendBreak();
    await new Promise((r) => setTimeout(r, 300));
    this.c.flush();
    return true;
  }

  /**
   * Changes the baud rate on the instrument and then on the PC side.
   * Verifies the new connection with *IDN?.
   */
  changeBaudRate(baud) {
    return this.c.transaction(async (io) => {
      await io.write(`RS232:BAUd ${Number(baud)}`);
      await io.delay(600);
      await this.c.transport.updateBaudRate(Number(baud));
      await io.delay(300);
      io.flush();
      const idn = await io.query('*IDN?', { timeout: 3000 });
      return parseIdn(idn);
    });
  }
}

// ------------------------------------------------------------- helpers

export function parseValue(field, text) {
  const s = stripHeader(text);
  switch (field.type) {
    case 'number':
      return parseFloat(s);
    case 'bool':
      return parseBool(s);
    case 'enum':
      return matchEnum(s, field.options);
    case 'string':
    default:
      return unquote(s);
  }
}

export function formatValue(field, value) {
  switch (field.type) {
    case 'number':
      return toNR3(Number(value));
    case 'bool':
      if (field.writeMap) return field.writeMap[String(Boolean(value))];
      return value ? 'ON' : 'OFF';
    case 'enum':
      return String(value);
    case 'string':
    default:
      return `"${String(value).replace(/"/g, "'")}"`;
  }
}

/** Decodes RIBinary data (signed, MSB first). */
export function decodeBinary(buf, width = 1) {
  if (width === 2) {
    const n = Math.floor(buf.length / 2);
    const out = new Int16Array(n);
    for (let i = 0; i < n; i++) out[i] = buf.readInt16BE(i * 2);
    return out;
  }
  const out = new Int8Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i] > 127 ? buf[i] - 256 : buf[i];
  return out;
}

/** SET? may be answered with a leading header (":SET ") when HEADer is ON. */
function stripLearnHeader(text) {
  return String(text).trim().replace(/^:?SET\s+/i, '');
}
