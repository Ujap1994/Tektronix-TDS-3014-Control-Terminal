// Serial (RS-232) transport based on the "serialport" package.
// The TDS3000 RS-232 interface always uses 8 data bits, no parity and 1 stop bit.
// Hard flagging on the scope corresponds to RTS/CTS hardware flow control.

import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { SerialPort } from 'serialport';

export class SerialTransport extends EventEmitter {
  /**
   * @param {object} opts
   * @param {string} opts.path      Port name, e.g. "COM3" or "/dev/ttyUSB0"
   * @param {number} opts.baudRate  1200 … 38400
   * @param {boolean} opts.rtscts   Hardware flow control (scope: "Hard Flagging")
   */
  constructor({ path, baudRate = 9600, rtscts = true }) {
    super();
    this.kind = 'serial';
    this.path = path;
    this.baudRate = baudRate;
    this.rtscts = rtscts;
    this.port = null;
  }

  get isOpen() {
    return Boolean(this.port && this.port.isOpen);
  }

  get description() {
    return `${this.path} @ ${this.baudRate} Bd, 8N1, ${this.rtscts ? 'RTS/CTS' : 'no flow control'}`;
  }

  open() {
    return new Promise((resolve, reject) => {
      const port = new SerialPort({
        path: this.path,
        baudRate: this.baudRate,
        dataBits: 8,
        parity: 'none',
        stopBits: 1,
        rtscts: this.rtscts,
        autoOpen: false
      });
      port.on('data', (buf) => this.emit('data', buf));
      port.on('error', (err) => this.emit('error', err));
      port.on('close', () => this.emit('close'));
      port.open((err) => {
        if (err) {
          reject(err);
          return;
        }
        this.port = port;
        // Assert DTR/RTS so that adapters and the scope see an active controller.
        port.set({ dtr: true, rts: true }, () => resolve());
      });
    });
  }

  close() {
    return new Promise((resolve) => {
      if (!this.port || !this.port.isOpen) {
        resolve();
        return;
      }
      this.port.close(() => resolve());
    });
  }

  write(data) {
    return new Promise((resolve, reject) => {
      if (!this.isOpen) {
        reject(new Error('Port is not open'));
        return;
      }
      this.port.write(data, (err) => {
        if (err) {
          reject(err);
          return;
        }
        this.port.drain((err2) => (err2 ? reject(err2) : resolve()));
      });
    });
  }

  /**
   * Sends a BREAK condition. On the TDS3000 a break acts like a GPIB "device clear":
   * the output queue is cleared and pending operations are aborted.
   */
  sendBreak(durationMs = 300) {
    return new Promise((resolve, reject) => {
      if (!this.isOpen) {
        reject(new Error('Port is not open'));
        return;
      }
      this.port.set({ brk: true }, (err) => {
        if (err) {
          reject(err);
          return;
        }
        setTimeout(() => {
          this.port.set({ brk: false }, (err2) => (err2 ? reject(err2) : resolve()));
        }, durationMs);
      });
    });
  }

  /** Changes the baud rate of the open port (used after changing the scope's baud rate). */
  updateBaudRate(baudRate) {
    return new Promise((resolve, reject) => {
      if (!this.isOpen) {
        reject(new Error('Port is not open'));
        return;
      }
      this.port.update({ baudRate }, (err) => {
        if (err) {
          reject(err);
          return;
        }
        this.baudRate = baudRate;
        resolve();
      });
    });
  }

  static async list() {
    let ports;
    try {
      ports = await SerialPort.list();
    } catch (err) {
      // Minimal Linux systems may lack udevadm, which serialport uses for listing.
      if (process.platform !== 'linux') throw err;
      ports = listLinuxDevices();
    }
    return ports.map((p) => ({
      path: p.path,
      manufacturer: p.manufacturer || '',
      vendorId: p.vendorId || '',
      productId: p.productId || '',
      friendlyName: p.friendlyName || ''
    }));
  }
}

/** Fallback for Linux: lists typical serial device nodes in /dev. */
export function listLinuxDevices(dir = '/dev') {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((n) => /^tty(USB|ACM|S|AMA|XRUSB)\d+$/.test(n))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((n) => ({ path: `${dir}/${n}`, manufacturer: '' }));
}
