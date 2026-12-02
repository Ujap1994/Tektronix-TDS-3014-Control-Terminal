// Transport that talks to the built-in TDS3014 simulator instead of a serial port.
// It behaves like a serial port: bytes go in, bytes come out (optionally throttled
// to the configured baud rate so that progress bars and timing feel realistic).

import { EventEmitter } from 'node:events';
import { TdsSimulator } from '../simulator/tds-simulator.js';

export class SimTransport extends EventEmitter {
  /**
   * @param {object} opts
   * @param {number} opts.baudRate       Nominal baud rate (only used when throttling)
   * @param {boolean} opts.realisticTiming Throttle output to baudRate/10 bytes per second
   * @param {TdsSimulator} [opts.simulator] Existing simulator instance (keeps state between connections)
   */
  constructor({ baudRate = 38400, realisticTiming = false, simulator } = {}) {
    super();
    this.kind = 'simulator';
    this.path = 'SIMULATOR';
    this.baudRate = baudRate;
    this.realisticTiming = realisticTiming;
    this.sim = simulator || new TdsSimulator();
    this._open = false;
    this._queue = [];
    this._pumping = false;
    this._onOutput = (buf) => this._enqueue(buf);
  }

  get isOpen() {
    return this._open;
  }

  get description() {
    return `Simulator (TDS 3014) @ ${this.baudRate} Bd${this.realisticTiming ? ', realistic timing' : ''}`;
  }

  async open() {
    this.sim.on('output', this._onOutput);
    this._open = true;
  }

  async close() {
    this.sim.off('output', this._onOutput);
    this._open = false;
    this._queue = [];
    this.emit('close');
  }

  async write(data) {
    if (!this._open) throw new Error('Port is not open');
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'latin1');
    if (this.realisticTiming) await delay((buf.length * 10 * 1000) / this.baudRate);
    // Let the simulator process asynchronously, like a real device.
    setImmediate(() => this.sim.receive(buf));
  }

  async sendBreak() {
    if (!this._open) throw new Error('Port is not open');
    this._queue = [];
    this.sim.deviceClear();
  }

  async updateBaudRate(baudRate) {
    this.baudRate = baudRate;
  }

  _enqueue(buf) {
    this._queue.push(buf);
    if (!this._pumping) this._pump();
  }

  async _pump() {
    this._pumping = true;
    try {
      while (this._queue.length && this._open) {
        const buf = this._queue.shift();
        if (!this.realisticTiming) {
          // Split large payloads into chunks so the receiver sees progress.
          for (let i = 0; i < buf.length; i += 16384) {
            this.emit('data', buf.subarray(i, i + 16384));
            if (buf.length > 16384) await delay(1);
          }
          continue;
        }
        const bytesPerSecond = this.baudRate / 10;
        const chunk = Math.max(16, Math.round(bytesPerSecond / 20)); // ~50 ms chunks
        for (let i = 0; i < buf.length && this._open; i += chunk) {
          const part = buf.subarray(i, i + chunk);
          await delay((part.length / bytesPerSecond) * 1000);
          this.emit('data', part);
        }
      }
    } finally {
      this._pumping = false;
    }
  }
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
