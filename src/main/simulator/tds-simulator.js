// Virtual Tektronix TDS 3014.
//
// The simulator understands the same command set as the GUI uses (see
// ../tds/command-map.js) plus the common IEEE-488.2 commands, waveform
// transfer (CURVe?/WFMPre), measurements and hard copies. It is used for
// demos, screenshots and automated tests – no hardware required.

import { EventEmitter } from 'node:events';
import { GROUPS } from '../tds/command-map.js';
import {
  keywordMatches, shortForm, longForm, matchEnum, MEAS_TYPES, WAVE_SOURCES, TIME_SCALES
} from '../../shared/constants.js';
import { toNR3, formatSI } from '../../shared/format.js';
import { measure, measurementUnit } from '../../shared/measure.js';
import { splitResponse, unquote } from '../scpi/parsers.js';
import { SIGNALS, createRng, gaussian, findTriggerOffset } from './signals.js';
import { renderScreen } from './screen-renderer.js';
import { encodeBmp8, encodeBmp1, encodePng8, encodeTiff8, rotate90 } from './image-encoders.js';

export const SIM_IDN = 'TEKTRONIX,TDS 3014,0,CF:91.1CT FV:v3.41 TDS3GM:v1.00';

const EVENT_TEXT = {
  102: 'Syntax error',
  113: 'Undefined header; Command not found',
  220: 'Parameter error',
  222: 'Data out of range',
  221: 'Settings conflict',
  241: 'Hardware missing'
};
const ESR_OPC = 0x01;
const ESR_EXE = 0x10;
const ESR_CME = 0x20;

/** Settings that exist only in the simulator (not in the GUI command map). */
const EXTRA_FIELDS = [
  { key: 'header', cmd: 'HEADer', type: 'bool' },
  { key: 'verbose', cmd: 'VERBose', type: 'bool' },
  { key: 'immType', cmd: 'MEASUrement:IMMed:TYPe', type: 'enum', options: MEAS_TYPES.map((m) => m.id) },
  { key: 'immSource', cmd: 'MEASUrement:IMMed:SOUrce1', type: 'enum', options: WAVE_SOURCES },
  { key: 'immSource2', cmd: 'MEASUrement:IMMed:SOUrce2', type: 'enum', options: WAVE_SOURCES },
  { key: 'dataSource', cmd: 'DATa:SOUrce', type: 'enum', options: WAVE_SOURCES },
  { key: 'dataEncoding', cmd: 'DATa:ENCdg', type: 'enum', options: ['ASCIi', 'RIBinary', 'RPBinary', 'SRIbinary', 'SRPbinary'] },
  { key: 'dataWidth', cmd: 'DATa:WIDth', type: 'enum', options: [1, 2] },
  { key: 'dataStart', cmd: 'DATa:STARt', type: 'number' },
  { key: 'dataStop', cmd: 'DATa:STOP', type: 'number' },
  { key: 'messageText', cmd: 'MESSage:SHOW', type: 'string' },
  { key: 'messageState', cmd: 'MESSage:STATE', type: 'bool' },
  { key: 'mathScale', cmd: 'MATH:VERTical:SCAle', type: 'number' }
];

/** Valid ranges for numeric settings ("{n}" = any channel). Out-of-range values are clamped. */
const LIMITS = {
  'CH{n}:SCAle': [1e-3, 10],
  'CH{n}:POSition': [-5, 5],
  'CH{n}:OFFSet': [-100, 100],
  'CH{n}:PRObe': [1e-3, 1e4],
  'HORizontal:MAIn:SCAle': [4e-9, 10],
  'HORizontal:TRIGger:POSition': [0, 100],
  'HORizontal:DELay:TIMe': [-10, 50],
  'TRIGger:A:LEVel': [-1000, 1000],
  'TRIGger:A:HOLDoff:TIMe': [250.8e-9, 10],
  'TRIGger:A:PULse:WIDth:WIDth': [2e-9, 10],
  'DATa:STARt': [1, 10000],
  'DATa:STOP': [1, 10000]
};

const MEAS_LABEL = {
  FREQuency: 'Freq', PERIod: 'Period', PK2pk: 'Pk-Pk', AMPlitude: 'Ampl', MEAN: 'Mean', CMEan: 'CycMean',
  RMS: 'RMS', CRMs: 'CycRMS', MAXimum: 'Max', MINImum: 'Min', HIGH: 'High', LOW: 'Low', RISe: 'Rise',
  FALL: 'Fall', PWIdth: '+Width', NWIdth: '-Width', PDUty: '+Duty', NDUty: '-Duty', POVershoot: '+Over',
  NOVershoot: '-Over', BURst: 'Burst', AREa: 'Area', CARea: 'CycArea', DELay: 'Delay', PHAse: 'Phase'
};

// ------------------------------------------------------------ header matching

function splitKeyword(word) {
  const m = String(word).match(/^(.*?)(\d*)$/);
  return { base: m[1], digits: m[2] };
}

/** Compiles "CH{n}:SCAle" into node matchers. */
function compilePattern(cmd) {
  return cmd.split(':').map((node) => {
    if (node.endsWith('{n}')) return { base: node.slice(0, -3), suffix: true };
    const { base, digits } = splitKeyword(node);
    return { base, digits, suffix: false };
  });
}

/** Matches header tokens against compiled nodes. Returns captured numbers or null. */
function matchNodes(nodes, tokens) {
  if (nodes.length !== tokens.length) return null;
  const nums = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const { base, digits } = splitKeyword(tokens[i]);
    if (!base || !keywordMatches(base, node.base)) return null;
    if (node.suffix) {
      nums.push(digits ? parseInt(digits, 10) : 1);
    } else if ((digits || '') !== (node.digits || '')) {
      return null;
    }
  }
  return nums;
}

function longHeader(cmd, n) {
  return `:${cmd
    .split(':')
    .map((node) => longForm(node.replace('{n}', n !== undefined ? String(n) : '')))
    .join(':')}`;
}

// ------------------------------------------------------------ simulator

export class TdsSimulator extends EventEmitter {
  constructor({ idn = SIM_IDN, seed = 42, demo = true } = {}) {
    super();
    this.idn = idn;
    this.rng = createRng(seed);
    this.inBuf = '';
    this.queue = [];
    this.processing = false;
    this.generation = 0;
    this.events = [];
    this.esr = 0;
    this.clockOffset = 0;
    this.setups = {};
    this.refData = {};
    this.records = null;
    this.lastAcq = 0;
    this.numAcq = 0;
    this.triggerState = 'TRIGGER';
    this.locked = false;
    this.fields = this._buildFieldTable();
    this.settings = {};
    this.reset(demo);
  }

  // ---------------------------------------------------------- public API

  /** Feeds bytes received from the controller. */
  receive(buf) {
    this.inBuf += Buffer.from(buf).toString('latin1');
    let idx;
    while ((idx = this.inBuf.search(/[\r\n]/)) >= 0) {
      const line = this.inBuf.slice(0, idx);
      this.inBuf = this.inBuf.slice(idx + 1);
      if (line.trim()) this.queue.push(line);
    }
    if (!this.processing) this._processQueue();
  }

  /** RS-232 BREAK: clears input, pending output and aborts running operations. */
  deviceClear() {
    this.inBuf = '';
    this.queue = [];
    this.generation++;
  }

  /** Factory defaults (demo=true sets up an interesting screen instead). */
  reset(demo = false) {
    const s = {};
    for (const f of this.fields) {
      if (f.cmd.includes('{n}')) {
        for (const n of f.range) s[f.cmd.replace('{n}', n)] = f.defaultFor(n);
      } else {
        s[f.cmd] = f.defaultFor();
      }
    }
    // keep interface and protocol settings across *RST
    for (const k of ['RS232:BAUd', 'RS232:HARDFlagging', 'RS232:TRANsmit:TERMinator', 'HEADer', 'VERBose']) {
      if (this.settings[k] !== undefined) s[k] = this.settings[k];
    }
    this.settings = s;
    if (demo) this._applyDemo();
    this.records = null;
    this.numAcq = 0;
    this.lastAcq = 0;
  }

  // ---------------------------------------------------------- field table

  _buildFieldTable() {
    const seen = new Set();
    const list = [];
    const add = (f) => {
      if (f.readonly || seen.has(f.cmd)) return;
      seen.add(f.cmd);
      const range = f.cmd.startsWith('MEASUrement:MEAS') || f.cmd.startsWith('CH') || f.cmd.startsWith('SELect:CH')
        ? [1, 2, 3, 4]
        : [];
      list.push({ ...f, nodes: compilePattern(f.cmd), range, defaultFor: (n) => defaultValue(f.cmd, n) });
    };
    for (const group of Object.values(GROUPS)) group.forEach(add);
    EXTRA_FIELDS.forEach(add);
    return list;
  }

  _applyDemo() {
    const s = this.settings;
    Object.assign(s, {
      'SELect:CH1': true, 'CH1:SCAle': 1, 'CH1:POSition': 1.6,
      'SELect:CH2': true, 'CH2:SCAle': 2, 'CH2:POSition': -3.8,
      'SELect:CH3': true, 'CH3:SCAle': 0.5, 'CH3:POSition': -0.9,
      'SELect:CH4': false, 'CH4:SCAle': 0.2, 'CH4:POSition': 0,
      'HORizontal:MAIn:SCAle': 400e-6, 'HORizontal:TRIGger:POSition': 50,
      'TRIGger:A:LEVel': 0, 'TRIGger:A:EDGE:SOUrce': 'CH1',
      'MEASUrement:MEAS1:TYPe': 'FREQuency', 'MEASUrement:MEAS1:SOUrce1': 'CH1', 'MEASUrement:MEAS1:STATE': true,
      'MEASUrement:MEAS2:TYPe': 'PK2pk', 'MEASUrement:MEAS2:SOUrce1': 'CH1', 'MEASUrement:MEAS2:STATE': true,
      'MEASUrement:MEAS3:TYPe': 'PDUty', 'MEASUrement:MEAS3:SOUrce1': 'CH2', 'MEASUrement:MEAS3:STATE': true,
      'MEASUrement:MEAS4:TYPe': 'RMS', 'MEASUrement:MEAS4:SOUrce1': 'CH3', 'MEASUrement:MEAS4:STATE': true
    });
  }

  // ---------------------------------------------------------- processing

  async _processQueue() {
    this.processing = true;
    try {
      while (this.queue.length) {
        const line = this.queue.shift();
        const gen = this.generation;
        const out = await this._processLine(line);
        if (gen !== this.generation) continue; // aborted by device clear
        if (out.binary) this.emit('output', out.binary);
        if (out.text.length) this.emit('output', Buffer.from(out.text.join(';') + this._eol(), 'latin1'));
      }
    } finally {
      this.processing = false;
    }
  }

  _eol() {
    const t = String(this.settings['RS232:TRANsmit:TERMinator'] || 'LF').toUpperCase();
    return { LF: '\n', CR: '\r', CRLF: '\r\n', LFCR: '\n\r' }[t] || '\n';
  }

  async _processLine(line) {
    const out = { text: [], binary: null };
    let prefix = [];
    const commands = splitResponse(line, ';').filter((c) => c.length);
    for (let i = 0; i < commands.length; i++) {
      let cmd = commands[i].trim();
      let absolute = i === 0;
      if (cmd.startsWith(':')) {
        cmd = cmd.slice(1);
        absolute = true;
      }
      const sp = cmd.search(/\s/);
      const head = sp >= 0 ? cmd.slice(0, sp) : cmd;
      const argText = sp >= 0 ? cmd.slice(sp + 1).trim() : '';
      const isQuery = head.endsWith('?');
      let tokens = (isQuery ? head.slice(0, -1) : head).split(':').filter(Boolean);
      if (!head.startsWith('*') && !absolute && prefix.length) tokens = [...prefix, ...tokens];
      if (!head.startsWith('*')) prefix = tokens.slice(0, -1);
      const args = argText ? splitResponse(argText, ',').map((a) => a.trim()) : [];
      try {
        const res = await this._execute(tokens, isQuery, args, head);
        if (res === undefined || res === null) continue;
        if (Buffer.isBuffer(res)) {
          out.binary = out.binary ? Buffer.concat([out.binary, res]) : res;
        } else {
          out.text.push(res);
        }
      } catch (err) {
        this._addEvent(err.code || 102, err.message);
      }
    }
    return out;
  }

  _addEvent(code, detail = '') {
    const text = EVENT_TEXT[code] || 'Execution error';
    this.events.push({ code, message: detail && !detail.startsWith(text) ? `${text}; ${detail}` : text });
    if (this.events.length > 32) this.events.shift();
    this.esr |= code >= 200 && code < 300 ? ESR_EXE : ESR_CME;
  }

  _fmtHeader(text, cmd, n) {
    return this.settings.HEADer ? `${longHeader(cmd, n)} ${text}` : text;
  }

  // ---------------------------------------------------------- dispatcher

  async _execute(tokens, isQuery, args, head) {
    const H = tokens.map((t) => t.toUpperCase()).join(':');
    const q = isQuery;
    const arg0 = args[0] !== undefined ? args[0] : '';
    const is = (pattern) => matchNodes(compilePattern(pattern), tokens);

    // --- IEEE 488.2 common commands
    if (head.startsWith('*')) return this._common(head.toUpperCase().replace('?', ''), q);

    if (is('ID') && q) return `TEK/TDS 3014,CF:91.1CT,FV:v3.41`;
    if (is('HARDCopy') && !q) return this._hardcopy(arg0);
    if (is('AUTOSet') && !q) {
      await sleep(400);
      this._autoset();
      return null;
    }
    if (is('FACtory') && !q) {
      await sleep(300);
      this.reset(false);
      return null;
    }
    if (is('TRIGger') && !q && keywordMatches(arg0, 'FORCe')) {
      this._acquire(true);
      return null;
    }
    if (is('TRIGger:A') && !q && keywordMatches(arg0, 'SETLevel')) {
      this._setLevel50();
      return null;
    }
    if (is('TRIGger:STATE') && q) {
      this._acquire();
      return this._fmtHeader(this.triggerState, 'TRIGger:STATE');
    }
    if (is('ACQuire:NUMACq') && q) {
      this._acquire();
      return this._fmtHeader(String(this.numAcq), 'ACQuire:NUMACq');
    }
    if (is('BUSY') && q) return '0';
    if (is('EVENT') && q) {
      const e = this.events.shift();
      return String(e ? e.code : 0);
    }
    if (is('EVMsg') && q) {
      const e = this.events.shift();
      return e ? `${e.code},"${e.message}"` : '0,"No events to report - queue empty"';
    }
    if (is('ALLEv') && q) {
      if (!this.events.length) return '0,"No events to report - queue empty"';
      const all = this.events.map((e) => `${e.code},"${e.message}"`).join(',');
      this.events = [];
      return all;
    }
    if (is('SET') && q) return this._learn();
    if (is('LOCk')) {
      if (q) return this.locked ? 'ALL' : 'NONE';
      this.locked = keywordMatches(arg0, 'ALL');
      return null;
    }
    if (is('UNLock') && !q) {
      this.locked = false;
      return null;
    }
    if (is('DATE') || is('TIME')) return this._clock(H.startsWith('DAT') ? 'date' : 'time', q, arg0);
    if (is('SAVe:SETUp') && !q) {
      const n = parseInt(arg0, 10);
      if (!(n >= 1 && n <= 10)) throw evt(222, `SAVE:SETUP ${arg0}`);
      this.setups[n] = { ...this.settings };
      return null;
    }
    if (is('RECAll:SETUp') && !q) {
      await sleep(150);
      if (keywordMatches(arg0, 'FACtory')) {
        this.reset(false);
        return null;
      }
      const n = parseInt(arg0, 10);
      if (!this.setups[n]) throw evt(221, `setup ${arg0} is empty`);
      Object.assign(this.settings, this.setups[n]);
      this.records = null;
      return null;
    }
    if (is('SAVe:WAVEform') && !q) {
      const src = matchEnum(args[0], WAVE_SOURCES);
      const ref = matchEnum(args[1], ['REF1', 'REF2', 'REF3', 'REF4']);
      const rec = this._recordFor(src);
      if (!rec) throw evt(221, `${src} is not active`);
      this.refData[ref] = { ...rec, record: Float64Array.from(rec.record) };
      return null;
    }
    if (is('MESSage:BOX') && !q) return null;
    if (is('MEASUrement:MEAS{n}:VALue') && q) {
      const n = is('MEASUrement:MEAS{n}:VALue')[0];
      return this._fmtHeader(toNR3(this._measurementValue(`MEASUrement:MEAS${n}`)), 'MEASUrement:MEAS{n}:VALue', n);
    }
    if (is('MEASUrement:MEAS{n}:UNIts') && q) {
      const n = is('MEASUrement:MEAS{n}:UNIts')[0];
      return `"${measurementUnit(this.settings[`MEASUrement:MEAS${n}:TYPe`])}"`;
    }
    if (is('MEASUrement:IMMed:VALue') && q) return toNR3(this._measurementValue('MEASUrement:IMMed'));
    if (is('MEASUrement:IMMed:UNIts') && q) return `"${measurementUnit(this.settings['MEASUrement:IMMed:TYPe'])}"`;
    if (is('CURSor:HBArs:DELTa') && q) return toNR3(this._cursorDelta('H'));
    if (is('CURSor:VBArs:DELTa') && q) return toNR3(this._cursorDelta('V'));
    if (is('CURVe') && q) return this._curve();
    if (is('WFMPre') && q) return this._preamble(null);
    if (tokens.length === 2 && matchNodes(compilePattern('WFMPre'), tokens.slice(0, 1)) && q) {
      return this._preamble(tokens[1]);
    }
    if (is('HORizontal:SCAle')) tokens = ['HORizontal', 'MAIn', 'SCAle'];

    // --- generic settings from the command map
    for (const f of this.fields) {
      const nums = matchNodes(f.nodes, tokens);
      if (!nums) continue;
      const n = nums[0];
      if (f.range.length && n !== undefined && !f.range.includes(n)) throw evt(222, `${H} suffix out of range`);
      const key = n !== undefined ? f.cmd.replace('{n}', n) : f.cmd;
      if (q) return this._fmtHeader(this._formatSetting(f, this.settings[key]), f.cmd, n);
      if (!args.length) throw evt(102, `${H} needs an argument`);
      this._setSetting(f, key, arg0);
      return null;
    }

    // --- branch queries such as "CH1?" or "TRIGger?"
    if (q) {
      const parts = [];
      for (const f of this.fields) {
        if (f.nodes.length <= tokens.length) continue;
        const nums = matchNodes(f.nodes.slice(0, tokens.length), tokens);
        if (!nums) continue;
        const n = nums[0];
        const key = n !== undefined ? f.cmd.replace('{n}', n) : f.cmd;
        parts.push(`${longHeader(f.cmd, n)} ${this._formatSetting(f, this.settings[key])}`);
      }
      if (parts.length) return parts.join(';');
    }
    throw evt(113, `${H}${q ? '?' : ''}`);
  }

  _common(cmd, q) {
    switch (cmd) {
      case '*IDN':
        if (q) return this.idn;
        break;
      case '*RST':
        if (!q) {
          this.reset(false);
          return null;
        }
        break;
      case '*CLS':
        if (!q) {
          this.events = [];
          this.esr = 0;
          return null;
        }
        break;
      case '*ESR':
        if (q) {
          const v = this.esr;
          this.esr = 0;
          return String(v);
        }
        break;
      case '*STB':
        if (q) return String(this.esr ? 0x20 : 0);
        break;
      case '*OPC':
        if (q) return '1';
        this.esr |= ESR_OPC;
        return null;
      case '*WAI':
        return null;
      case '*TST':
        if (q) return sleep(1500).then(() => '0');
        break;
      case '*LRN':
        if (q) return this._learn();
        break;
      case '*ESE':
      case '*SRE':
      case '*PSC':
        return q ? '0' : null;
      default:
        break;
    }
    throw evt(113, `${cmd}${q ? '?' : ''}`);
  }

  // ---------------------------------------------------------- settings

  _formatSetting(f, v) {
    if (v === undefined || v === null) return '0';
    switch (f.type) {
      case 'number':
        return toNR3(Number(v));
      case 'bool':
        return v ? '1' : '0';
      case 'enum':
        if (typeof v === 'number') return Number.isInteger(v) ? String(v) : toNR3(v);
        return this.settings.VERBose === false ? shortForm(v).toUpperCase() : longForm(v);
      default:
        return `"${String(v)}"`;
    }
  }

  _setSetting(f, key, raw) {
    let v;
    switch (f.type) {
      case 'number': {
        v = parseFloat(raw);
        if (!Number.isFinite(v)) throw evt(220, `${key} ${raw}`);
        const lim = LIMITS[f.cmd];
        if (lim && (v < lim[0] || v > lim[1])) {
          this._addEvent(222, `${key} ${raw}`);
          v = Math.min(lim[1], Math.max(lim[0], v));
        }
        if (f.cmd === 'HORizontal:MAIn:SCAle') v = nearest(TIME_SCALES, v);
        if (f.cmd === 'CH{n}:SCAle' && this.settings[key.replace('SCAle', 'IMPedance')] === 'FIFty') v = Math.min(v, 1);
        break;
      }
      case 'bool': {
        const s = String(raw).toUpperCase();
        if (['ON', '1', 'RUN'].includes(s)) v = true;
        else if (['OFF', '0', 'STOP'].includes(s)) v = false;
        else throw evt(220, `${key} ${raw}`);
        break;
      }
      case 'enum': {
        v = matchEnum(raw, f.options);
        if (!f.options.includes(v)) throw evt(220, `${key} ${raw}`);
        break;
      }
      default:
        v = unquote(raw);
    }
    this.settings[key] = v;
    if (key === 'ACQuire:STATE' && v) {
      this.lastAcq = 0;
      if (this.settings['ACQuire:STOPAfter'] === 'SEQuence') this.records = null;
    }
    if (!/^(MEASU|CURS|DATa|HARDC|RS232|HEAD|VERB|MESS|LOCk)/i.test(key)) this._invalidate();
  }

  _invalidate() {
    // Settings that affect the acquisition force a new record (if running).
    if (this.settings['ACQuire:STATE']) this.lastAcq = 0;
    else if (this.records) this.records = this._generate(this.records.tau);
  }

  _learn() {
    const skip = /^(RS232|HEAD|VERB|DATE|TIME|MESSage:SHOW)/;
    const parts = [':HEADER 1', ':VERBOSE 1'];
    for (const f of this.fields) {
      if (skip.test(f.cmd)) continue;
      const ns = f.cmd.includes('{n}') ? f.range : [undefined];
      for (const n of ns) {
        const key = n !== undefined ? f.cmd.replace('{n}', n) : f.cmd;
        parts.push(`${longHeader(f.cmd, n)} ${this._formatSetting(f, this.settings[key])}`);
      }
    }
    return parts.join(';');
  }

  _clock(which, q, arg) {
    const now = new Date(Date.now() + this.clockOffset);
    const p = (x) => String(x).padStart(2, '0');
    if (q) {
      return which === 'date'
        ? `"${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}"`
        : `"${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}"`;
    }
    const s = unquote(arg);
    const target = new Date(now);
    if (which === 'date') {
      const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (!m) throw evt(220, `DATE ${arg}`);
      target.setFullYear(+m[1], +m[2] - 1, +m[3]);
    } else {
      const m = s.match(/^(\d{1,2}):(\d{2}):(\d{2})$/);
      if (!m) throw evt(220, `TIME ${arg}`);
      target.setHours(+m[1], +m[2], +m[3]);
    }
    this.clockOffset += target.getTime() - now.getTime();
    return null;
  }

  // ---------------------------------------------------------- acquisition

  _channel(n) {
    const s = this.settings;
    return {
      n,
      display: Boolean(s[`SELect:CH${n}`]),
      scale: s[`CH${n}:SCAle`],
      position: s[`CH${n}:POSition`],
      offset: s[`CH${n}:OFFSet`],
      coupling: s[`CH${n}:COUPling`],
      bandwidth: s[`CH${n}:BANdwidth`],
      invert: Boolean(s[`CH${n}:INVert`])
    };
  }

  /** Signal of channel n as seen after coupling and inversion (noise-free). */
  _conditioned(n) {
    const sig = SIGNALS[n];
    const ch = this._channel(n);
    let dc = 0;
    if (ch.coupling === 'AC') {
      const N = 400;
      for (let i = 0; i < N; i++) dc += sig.fn(i / N / 1000);
      dc /= N;
    }
    const inv = ch.invert ? -1 : 1;
    if (ch.coupling === 'GND') return () => 0;
    return (t) => inv * (sig.fn(t) - dc);
  }

  /** Generates new records for all channels. */
  _generate(forcedTau) {
    const s = this.settings;
    const N = Number(s['HORizontal:RECOrdlength']) || 10000;
    const tdiv = s['HORizontal:MAIn:SCAle'];
    const dt = (10 * tdiv) / N;
    const x0 = -(s['HORizontal:TRIGger:POSition'] / 100) * 10 * tdiv + (s['HORizontal:DELay:STATe'] ? s['HORizontal:DELay:TIMe'] : 0);
    let tau = forcedTau;
    let state = 'TRIGGER';
    if (tau === undefined) {
      const srcName = s['TRIGger:A:EDGE:SOUrce'];
      const n = Number(String(srcName).replace(/\D/g, ''));
      if (srcName === 'LINE' || !SIGNALS[n]) {
        tau = this.rng() * 0.02;
      } else {
        const fn = this._conditioned(n);
        tau = findTriggerOffset(fn, SIGNALS[n].freq, s['TRIGger:A:LEVel'], s['TRIGger:A:EDGE:SLOpe'] !== 'FALL');
        if (tau === null) {
          if (s['TRIGger:A:MODe'] === 'NORMal' && this.records) {
            this.triggerState = 'READY';
            return this.records;
          }
          tau = this.rng() * 0.001;
          state = 'AUTO';
        }
      }
    }
    const mode = s['ACQuire:MODe'];
    const noiseFactor = mode === 'AVErage' ? 1 / Math.sqrt(Number(s['ACQuire:NUMAVg']) || 16) : 1;
    const channels = {};
    for (let n = 1; n <= 4; n++) {
      const ch = this._channel(n);
      const fn = this._conditioned(n);
      const rec = new Float64Array(N);
      const noise = SIGNALS[n].noise * noiseFactor;
      const lo = (-5.12 - ch.position) * ch.scale + ch.offset;
      const hi = (5.12 - ch.position) * ch.scale + ch.offset;
      for (let i = 0; i < N; i++) {
        const v = fn(x0 + i * dt + tau) + noise * gaussian(this.rng);
        rec[i] = Math.min(hi, Math.max(lo, v));
      }
      channels[`CH${n}`] = { ...ch, record: rec };
    }
    this.triggerState = state;
    return { tau, dt, x0, N, channels };
  }

  /** Advances the acquisition system (called whenever data is requested). */
  _acquire(force = false) {
    const s = this.settings;
    const now = Date.now();
    if (!s['ACQuire:STATE']) {
      if (!this.records) this.records = this._generate();
      this.triggerState = 'SAVE';
      return;
    }
    if (!force && this.records && now - this.lastAcq < 30) return;
    const elapsed = this.lastAcq ? now - this.lastAcq : 33;
    this.records = force ? this._generate(this.records ? this.records.tau : 0) : this._generate();
    this.lastAcq = now;
    if (this.triggerState !== 'READY') this.numAcq += Math.max(1, Math.round((elapsed / 1000) * 30));
    if (s['ACQuire:STOPAfter'] === 'SEQuence' && this.triggerState !== 'READY') {
      s['ACQuire:STATE'] = false;
    }
  }

  /** Record + scaling of a waveform source, or null if inactive. */
  _recordFor(src) {
    this._acquire();
    const s = this.settings;
    const name = String(src).toUpperCase();
    if (name.startsWith('CH')) {
      const ch = this.records.channels[name];
      if (!ch || !s[`SELect:${name}`]) return null;
      return { ...ch, dt: this.records.dt, x0: this.records.x0 };
    }
    if (name === 'MATH') {
      if (!s['SELect:MATH']) return null;
      return this._math();
    }
    if (name.startsWith('REF')) {
      if (!s[`SELect:${name}`] || !this.refData[name]) return null;
      return this.refData[name];
    }
    return null;
  }

  _math() {
    const def = String(this.settings['MATH:DEFINE'] || '').toUpperCase().replace(/\s/g, '');
    const m = def.match(/^(CH[1-4])([-+*])(CH[1-4])$/);
    if (!m) return null;
    const a = this.records.channels[m[1]];
    const b = this.records.channels[m[3]];
    const rec = new Float64Array(a.record.length);
    for (let i = 0; i < rec.length; i++) {
      const x = a.record[i];
      const y = b.record[i];
      rec[i] = m[2] === '+' ? x + y : m[2] === '-' ? x - y : x * y;
    }
    const scale = this.settings['MATH:VERTical:SCAle'] || (m[2] === '*' ? a.scale * b.scale : Math.max(a.scale, b.scale));
    return { n: 'M', display: true, scale, position: 0, offset: 0, record: rec, dt: this.records.dt, x0: this.records.x0 };
  }

  _measurementValue(prefix) {
    const s = this.settings;
    const type = s[`${prefix}:TYPe`];
    const a = this._recordFor(s[`${prefix}:SOUrce1`]);
    if (!a) return 9.9e37;
    const b = /^(DEL|PHA)/i.test(type) ? this._recordFor(s[`${prefix}:SOUrce2`]) : null;
    return measure(type, a.record, a.dt, b ? b.record : undefined);
  }

  _cursorDelta(which) {
    const s = this.settings;
    if (which === 'H') return Math.abs(s['CURSor:HBArs:POSITION2'] - s['CURSor:HBArs:POSITION1']);
    const d = Math.abs(s['CURSor:VBArs:POSITION2'] - s['CURSor:VBArs:POSITION1']);
    return s['CURSor:VBArs:UNIts'] === 'HERtz' ? (d ? 1 / d : 9.9e37) : d;
  }

  _setLevel50() {
    const src = this.settings['TRIGger:A:EDGE:SOUrce'];
    const n = Number(String(src).replace(/\D/g, ''));
    if (!SIGNALS[n]) return;
    const fn = this._conditioned(n);
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = 0; i < 500; i++) {
      const v = fn(i / 500 / SIGNALS[n].freq);
      mn = Math.min(mn, v);
      mx = Math.max(mx, v);
    }
    this.settings['TRIGger:A:LEVel'] = Number(((mn + mx) / 2).toPrecision(3));
    this._invalidate();
  }

  _autoset() {
    const s = this.settings;
    const active = [1, 2, 3, 4].filter((n) => s[`SELect:CH${n}`]);
    if (!active.length) {
      s['SELect:CH1'] = true;
      active.push(1);
    }
    const steps = [1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1, 2, 5, 10];
    for (const n of active) {
      const fn = SIGNALS[n].fn;
      let mn = Infinity;
      let mx = -Infinity;
      for (let i = 0; i < 500; i++) {
        const v = fn(i / 500 / SIGNALS[n].freq);
        mn = Math.min(mn, v);
        mx = Math.max(mx, v);
      }
      const pp = mx - mn;
      s[`CH${n}:SCAle`] = steps.find((x) => pp / x <= 5) || 10;
      s[`CH${n}:POSition`] = -((mn + mx) / 2) / s[`CH${n}:SCAle`];
      s[`CH${n}:OFFSet`] = 0;
      s[`CH${n}:COUPling`] = 'DC';
    }
    const trig = active[0];
    s['TRIGger:A:EDGE:SOUrce'] = `CH${trig}`;
    s['TRIGger:A:MODe'] = 'AUTO';
    s['TRIGger:A:TYPe'] = 'EDGe';
    s['HORizontal:MAIn:SCAle'] = nearest(TIME_SCALES, 2.5 / SIGNALS[trig].freq / 10, true);
    s['HORizontal:TRIGger:POSition'] = 50;
    s['ACQuire:STATE'] = true;
    s['ACQuire:STOPAfter'] = 'RUNSTop';
    this._setLevel50();
    this.records = null;
  }

  // ---------------------------------------------------------- waveform transfer

  _dataSource() {
    const src = this.settings['DATa:SOUrce'];
    const rec = this._recordFor(src);
    if (!rec) throw evt(221, `${src} is not active`);
    return { src, rec };
  }

  _scaling(rec) {
    const width = Number(this.settings['DATa:WIDth']) || 1;
    const counts = width === 2 ? 6400 : 25;
    return { width, counts, yMult: rec.scale / counts, yOff: rec.position * counts, yZero: rec.offset || 0 };
  }

  _preamble(field) {
    const { src, rec } = this._dataSource();
    const sc = this._scaling(rec);
    const s = this.settings;
    const start = Math.max(1, Math.min(rec.record.length, Math.round(s['DATa:STARt'])));
    const stop = Math.max(start, Math.min(rec.record.length, Math.round(s['DATa:STOP'])));
    const enc = String(s['DATa:ENCdg']);
    const binary = !enc.toUpperCase().startsWith('ASC');
    const tdiv = s['HORizontal:MAIn:SCAle'];
    const wfid = `"${src.replace('CH', 'Ch')}, ${rec.coupling || 'DC'} coupling, ${toNR3(rec.scale)} V/div, ${toNR3(tdiv)} s/div, ${rec.record.length} points, Sample mode"`;
    const values = {
      BYT_NR: String(sc.width),
      BIT_NR: String(sc.width * 8),
      ENCDG: binary ? 'BIN' : 'ASC',
      BN_FMT: /^RP|^SRP/i.test(enc) ? 'RP' : 'RI',
      BYT_OR: /^SR/i.test(enc) ? 'LSB' : 'MSB',
      NR_PT: String(stop - start + 1),
      WFID: wfid,
      PT_FMT: 'Y',
      XINCR: toNR3(rec.dt),
      PT_OFF: '0',
      XZERO: toNR3(rec.x0),
      XUNIT: '"s"',
      YMULT: toNR3(sc.yMult),
      YZERO: toNR3(sc.yZero),
      YOFF: toNR3(sc.yOff),
      YUNIT: rec.n === 'M' && /\*/.test(String(s['MATH:DEFINE'])) ? '"VV"' : '"V"'
    };
    if (!field) return Object.values(values).join(';');
    const keys = {
      BYT_Nr: 'BYT_NR', BIT_Nr: 'BIT_NR', ENCdg: 'ENCDG', BN_Fmt: 'BN_FMT', BYT_Or: 'BYT_OR', NR_Pt: 'NR_PT',
      WFId: 'WFID', PT_Fmt: 'PT_FMT', XINcr: 'XINCR', PT_Off: 'PT_OFF', XZEro: 'XZERO', XUNit: 'XUNIT',
      YMUlt: 'YMULT', YZEro: 'YZERO', YOFf: 'YOFF', YUNit: 'YUNIT'
    };
    for (const [kw, k] of Object.entries(keys)) {
      if (keywordMatches(field, kw)) return values[k];
    }
    throw evt(113, `WFMPRE:${field}`);
  }

  _curve() {
    const { rec } = this._dataSource();
    const sc = this._scaling(rec);
    const s = this.settings;
    const start = Math.max(1, Math.min(rec.record.length, Math.round(s['DATa:STARt'])));
    const stop = Math.max(start, Math.min(rec.record.length, Math.round(s['DATa:STOP'])));
    const enc = String(s['DATa:ENCdg']).toUpperCase();
    const max = sc.width === 2 ? 32767 : 127;
    const min = sc.width === 2 ? -32768 : -128;
    const raw = new Int32Array(stop - start + 1);
    for (let i = start - 1, k = 0; i < stop; i++, k++) {
      const v = Math.round((rec.record[i] - sc.yZero) / sc.yMult + sc.yOff);
      raw[k] = Math.min(max, Math.max(min, v));
    }
    if (enc.startsWith('ASC')) return Array.from(raw).join(',');
    const positive = enc.startsWith('RP') || enc.startsWith('SRP');
    const little = enc.startsWith('SR');
    const data = Buffer.alloc(raw.length * sc.width);
    for (let k = 0; k < raw.length; k++) {
      let v = raw[k];
      if (positive) v += sc.width === 2 ? 32768 : 128;
      if (sc.width === 1) data[k] = v & 0xff;
      else if (little) data.writeUInt16LE(v & 0xffff, k * 2);
      else data.writeUInt16BE(v & 0xffff, k * 2);
    }
    const len = String(data.length);
    return Buffer.concat([Buffer.from(`#${len.length}${len}`, 'latin1'), data, Buffer.from(this._eol(), 'latin1')]);
  }

  // ---------------------------------------------------------- hard copy

  _screenModel() {
    this._acquire();
    const s = this.settings;
    const channels = [1, 2, 3, 4].map((n) => ({ ...this.records.channels[`CH${n}`], ...this._channel(n) }));
    const measurements = [1, 2, 3, 4].map((n) => {
      const type = s[`MEASUrement:MEAS${n}:TYPe`];
      const value = this._measurementValue(`MEASUrement:MEAS${n}`);
      return {
        state: Boolean(s[`MEASUrement:MEAS${n}:STATE`]),
        source: s[`MEASUrement:MEAS${n}:SOUrce1`],
        label: MEAS_LABEL[type] || type,
        text: formatSI(value, measurementUnit(type), 4).replace(' ', '')
      };
    });
    const cf = s['CURSor:FUNCtion'];
    const cursor = {
      function: cf,
      source: s['CURSor:SELect:SOUrce'],
      hbar1: s['CURSor:HBArs:POSITION1'],
      hbar2: s['CURSor:HBArs:POSITION2'],
      vbar1: s['CURSor:VBArs:POSITION1'],
      vbar2: s['CURSor:VBArs:POSITION2'],
      deltaText: cf === 'HBArs'
        ? formatSI(this._cursorDelta('H'), 'V', 3).replace(' ', '')
        : formatSI(this._cursorDelta('V'), s['CURSor:VBArs:UNIts'] === 'HERtz' ? 'Hz' : 's', 3).replace(' ', ''),
      posText: cf === 'HBArs'
        ? formatSI(s['CURSor:HBArs:POSITION2'], 'V', 3).replace(' ', '')
        : formatSI(s['CURSor:VBArs:POSITION2'], 's', 3).replace(' ', '')
    };
    const now = new Date(Date.now() + this.clockOffset);
    const p = (x) => String(x).padStart(2, '0');
    const math = this.records ? this._math() : null;
    return {
      running: Boolean(s['ACQuire:STATE']),
      stopAfter: s['ACQuire:STOPAfter'],
      triggerState: this.triggerState,
      numAcq: this.numAcq,
      channels,
      math: { ...(math || {}), display: Boolean(s['SELect:MATH']) && Boolean(math), define: s['MATH:DEFINE'] },
      refs: ['REF1', 'REF2', 'REF3', 'REF4'].map((r) => ({ ...(this.refData[r] || {}), display: Boolean(s[`SELect:${r}`]) })),
      hor: { scale: s['HORizontal:MAIn:SCAle'], triggerPosition: s['HORizontal:TRIGger:POSition'] },
      trig: { source: s['TRIGger:A:EDGE:SOUrce'], level: s['TRIGger:A:LEVel'], slope: s['TRIGger:A:EDGE:SLOpe'] },
      measurements,
      cursor,
      display: {
        graticule: s['DISplay:GRAticule'],
        dotsOnly: Boolean(s['DISplay:STYle:DOTsonly']),
        xyMode: s['DISplay:XY'],
        xyYChannel: s['DISplay:XY:YCHannel']
      },
      clock: Boolean(s['DISplay:CLOCk']),
      dateTime: `${p(now.getDate())}.${p(now.getMonth() + 1)}.${now.getFullYear()} ${p(now.getHours())}:${p(now.getMinutes())}`,
      message: { state: Boolean(s['MESSage:STATE']), text: s['MESSage:SHOW'] }
    };
  }

  async _hardcopy(arg) {
    if (keywordMatches(arg, 'ABOrt') || keywordMatches(arg, 'STOP')) return null;
    if (!keywordMatches(arg, 'STARt')) throw evt(220, `HARDCOPY ${arg}`);
    await sleep(250); // the real instrument needs a moment to render
    const s = this.settings;
    const inksaver = Boolean(s['HARDCopy:INKSaver']);
    let img = renderScreen(this._screenModel(), inksaver);
    if (s['HARDCopy:LAYout'] === 'LANdscape') img = rotate90(img);
    const fmt = String(s['HARDCopy:FORMat']);
    if (fmt === 'BMP') return encodeBmp1(img, 0, inksaver);
    if (fmt === 'PNG') return encodePng8(img);
    if (fmt === 'TIFf') return encodeTiff8(img);
    // Other printer formats are not simulated – deliver a colour BMP instead.
    return encodeBmp8(img);
  }
}

// ------------------------------------------------------------------ helpers

function evt(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function nearest(list, v, atLeast = false) {
  if (atLeast) return list.find((x) => x >= v * 0.999) ?? list[list.length - 1];
  let best = list[0];
  for (const x of list) if (Math.abs(Math.log(x / v)) < Math.abs(Math.log(best / v))) best = x;
  return best;
}

/** Factory default value for a setting. */
function defaultValue(cmd, n) {
  const D = {
    'SELect:CH{n}': n === 1,
    'CH{n}:SCAle': 0.1,
    'CH{n}:POSition': 0,
    'CH{n}:OFFSet': 0,
    'CH{n}:COUPling': 'DC',
    'CH{n}:BANdwidth': 'FULl',
    'CH{n}:IMPedance': 'MEG',
    'CH{n}:INVert': false,
    'CH{n}:PRObe': 10,
    'SELect:MATH': false,
    'MATH:DEFINE': 'CH1-CH2',
    'SELect:REF1': false,
    'SELect:REF2': false,
    'SELect:REF3': false,
    'SELect:REF4': false,
    'HORizontal:MAIn:SCAle': 400e-6,
    'HORizontal:TRIGger:POSition': 10,
    'HORizontal:RECOrdlength': 10000,
    'HORizontal:DELay:STATe': false,
    'HORizontal:DELay:TIMe': 0,
    'TRIGger:A:MODe': 'AUTO',
    'TRIGger:A:TYPe': 'EDGe',
    'TRIGger:A:LEVel': 0,
    'TRIGger:A:HOLDoff:TIMe': 250.8e-9,
    'TRIGger:A:EDGE:SOUrce': 'CH1',
    'TRIGger:A:EDGE:SLOpe': 'RISe',
    'TRIGger:A:EDGE:COUPling': 'DC',
    'TRIGger:A:VIDeo:SOUrce': 'CH1',
    'TRIGger:A:VIDeo:STANdard': 'NTSc',
    'TRIGger:A:VIDeo:FIELD': 'ALLFields',
    'TRIGger:A:PULse:SOUrce': 'CH1',
    'TRIGger:A:PULse:CLAss': 'WIDth',
    'TRIGger:A:PULse:WIDth:POLarity': 'POSITIVe',
    'TRIGger:A:PULse:WIDth:WHEN': 'LESSthan',
    'TRIGger:A:PULse:WIDth:WIDth': 1e-6,
    'ACQuire:STATE': true,
    'ACQuire:MODe': 'SAMple',
    'ACQuire:NUMAVg': 16,
    'ACQuire:NUMEnv': 16,
    'ACQuire:STOPAfter': 'RUNSTop',
    'MEASUrement:MEAS{n}:TYPe': ['FREQuency', 'PK2pk', 'RMS', 'PERIod'][(n || 1) - 1],
    'MEASUrement:MEAS{n}:SOUrce1': 'CH1',
    'MEASUrement:MEAS{n}:SOUrce2': 'CH2',
    'MEASUrement:MEAS{n}:STATE': false,
    'CURSor:FUNCtion': 'OFF',
    'CURSor:SELect:SOUrce': 'CH1',
    'CURSor:HBArs:POSITION1': 1,
    'CURSor:HBArs:POSITION2': -1,
    'CURSor:VBArs:POSITION1': -1e-3,
    'CURSor:VBArs:POSITION2': 1e-3,
    'CURSor:VBArs:UNIts': 'SEConds',
    'DISplay:GRAticule': 'FULl',
    'DISplay:STYle:DOTsonly': false,
    'DISplay:PERSistence': 'OFF',
    'DISplay:INTENSITy:BACKLight': 'HIGH',
    'DISplay:XY': 'OFF',
    'DISplay:XY:YCHannel': 'CH2',
    'DISplay:CLOCk': true,
    'HARDCopy:FORMat': 'BMPColor',
    'HARDCopy:LAYout': 'PORTRait',
    'HARDCopy:INKSaver': false,
    'HARDCopy:PORT': 'RS232',
    'RS232:BAUd': 9600,
    'RS232:HARDFlagging': true,
    'RS232:TRANsmit:TERMinator': 'LF',
    DATE: '',
    TIME: '',
    LOCk: 'NONe',
    HEADer: true,
    VERBose: true,
    'MEASUrement:IMMed:TYPe': 'FREQuency',
    'MEASUrement:IMMed:SOUrce1': 'CH1',
    'MEASUrement:IMMed:SOUrce2': 'CH2',
    'DATa:SOUrce': 'CH1',
    'DATa:ENCdg': 'RIBinary',
    'DATa:WIDth': 1,
    'DATa:STARt': 1,
    'DATa:STOP': 10000,
    'MESSage:SHOW': '',
    'MESSage:STATE': false,
    'MATH:VERTical:SCAle': 0
  };
  return D[cmd];
}
