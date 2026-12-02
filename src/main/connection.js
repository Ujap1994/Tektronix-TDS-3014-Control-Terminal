// Owns the active connection (transport + SCPI client + instrument API).

import { EventEmitter } from 'node:events';
import { SerialTransport } from './transport/serial-transport.js';
import { SimTransport } from './transport/sim-transport.js';
import { ScpiClient } from './scpi/scpi-client.js';
import { Tds3014 } from './tds/tds3014.js';
import { TdsSimulator } from './simulator/tds-simulator.js';
import { parseIdn } from './scpi/parsers.js';
import { EOL_MODES } from '../shared/constants.js';

/** Baud rates in the order they are tried by the auto detection. */
export const AUTODETECT_ORDER = [9600, 38400, 19200, 4800, 2400, 1200];

export class ConnectionManager extends EventEmitter {
  constructor() {
    super();
    this.transport = null;
    this.client = null;
    this.tds = null;
    this.idn = null;
    this.simulator = null; // kept across connections so the simulated state survives reconnects
  }

  get connected() {
    return Boolean(this.transport && this.transport.isOpen && this.tds);
  }

  state() {
    return {
      connected: this.connected,
      kind: this.transport ? this.transport.kind : null,
      description: this.transport ? this.transport.description : '',
      path: this.transport ? this.transport.path : '',
      baudRate: this.transport ? this.transport.baudRate : null,
      idn: this.idn
    };
  }

  _createTransport(opts) {
    if (opts.mode === 'simulator') {
      if (!this.simulator) this.simulator = new TdsSimulator();
      return new SimTransport({ baudRate: opts.baudRate, realisticTiming: opts.simRealistic, simulator: this.simulator });
    }
    if (!opts.path) throw new Error('No serial port selected');
    return new SerialTransport({ path: opts.path, baudRate: Number(opts.baudRate), rtscts: Boolean(opts.rtscts) });
  }

  /**
   * Opens a connection and identifies the instrument.
   * @param {object} opts { mode, path, baudRate, rtscts, eol, timeout, simRealistic }
   */
  async open(opts) {
    await this.close();
    const transport = this._createTransport(opts);
    await transport.open();
    const eol = (EOL_MODES.find((e) => e.id === opts.eol) || EOL_MODES[0]).chars;
    const client = new ScpiClient(transport, { eol, timeout: Number(opts.timeout) || 5000 });
    client.on('log', (entry) => this.emit('log', entry));
    transport.on('error', (err) => this.emit('log', { time: Date.now(), dir: 'error', text: err.message }));
    transport.on('close', () => {
      if (this.transport === transport) {
        this._cleanup();
        this.emit('state', this.state());
      }
    });
    this.transport = transport;
    this.client = client;
    this.tds = new Tds3014(client);
    try {
      this.idn = await this.tds.initialize();
    } catch (err) {
      await this.close();
      throw new Error(
        `No answer from the instrument (${err.message}). Check cable, baud rate, flow control and the RS-232 settings of the scope.`,
        { cause: err }
      );
    }
    this.emit('state', this.state());
    return this.state();
  }

  async close() {
    const t = this.transport;
    this._cleanup();
    if (t) await t.close().catch(() => {});
    this.emit('state', this.state());
  }

  _cleanup() {
    if (this.client) this.client.dispose();
    this.transport = null;
    this.client = null;
    this.tds = null;
    this.idn = null;
  }

  /**
   * Tries all baud rates (and both flow control settings) until *IDN? is answered.
   * @returns {Promise<{baudRate:number, rtscts:boolean, idn:object}|null>}
   */
  async autodetect({ path, eol = 'LF' }, onProgress = () => {}) {
    await this.close();
    const eolChars = (EOL_MODES.find((e) => e.id === eol) || EOL_MODES[0]).chars;
    let step = 0;
    const total = AUTODETECT_ORDER.length * 2;
    for (const rtscts of [true, false]) {
      for (const baudRate of AUTODETECT_ORDER) {
        step++;
        onProgress({ step, total, baudRate, rtscts });
        const transport = new SerialTransport({ path, baudRate, rtscts });
        try {
          await transport.open();
        } catch (err) {
          throw new Error(`Cannot open ${path}: ${err.message}`, { cause: err });
        }
        const client = new ScpiClient(transport, { eol: eolChars, timeout: 1200 });
        client.on('log', (entry) => this.emit('log', { ...entry, quiet: true }));
        try {
          const idn = parseIdn(
            await client.transaction(async (io) => {
              await io.write('');
              await io.delay(100);
              io.flush();
              return io.query('*IDN?');
            })
          );
          if (/TEK|TDS/i.test(idn.raw)) return { baudRate, rtscts, idn };
        } catch {
          // no answer at this setting – try the next one
        } finally {
          client.dispose();
          await transport.close().catch(() => {});
        }
      }
    }
    return null;
  }
}
