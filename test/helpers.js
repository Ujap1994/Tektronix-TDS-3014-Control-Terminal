// Test helpers shared by several test files.

import { EventEmitter } from 'node:events';
import { SimTransport } from '../src/main/transport/sim-transport.js';
import { ScpiClient } from '../src/main/scpi/scpi-client.js';
import { Tds3014 } from '../src/main/tds/tds3014.js';
import { TdsSimulator } from '../src/main/simulator/tds-simulator.js';

/**
 * Sends one line to a simulator and resolves with the next output chunk(s)
 * (text responses are returned as string without terminator).
 */
export function ask(sim, line, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let timer = null;
    const done = () => {
      sim.off('output', onOut);
      const buf = Buffer.concat(chunks);
      resolve(buf);
    };
    const onOut = (buf) => {
      chunks.push(buf);
      clearTimeout(timer);
      timer = setTimeout(done, 30);
    };
    sim.on('output', onOut);
    sim.receive(Buffer.from(`${line}\n`, 'latin1'));
    setTimeout(() => {
      if (!chunks.length) {
        sim.off('output', onOut);
        reject(new Error(`no answer to ${line}`));
      }
    }, timeout);
  });
}

/** Like ask(), but returns the text response without line terminator. */
export async function askText(sim, line) {
  return (await ask(sim, line)).toString('latin1').replace(/[\r\n]+$/, '');
}

/** Sends a command that produces no output and waits until it was processed. */
export async function send(sim, line) {
  sim.receive(Buffer.from(`${line}\n`, 'latin1'));
  // *OPC? is answered after all previous commands are processed
  await ask(sim, '*OPC?');
}

/** Creates a simulator-backed instrument API (as used by the app). */
export async function createSimInstrument(opts = {}) {
  const simulator = new TdsSimulator(opts);
  const transport = new SimTransport({ simulator });
  await transport.open();
  const client = new ScpiClient(transport, { timeout: 2000 });
  const tds = new Tds3014(client);
  await tds.initialize();
  return { simulator, transport, client, tds };
}

/**
 * Fake transport that answers writes via a handler function:
 * handler(text) -> string | Buffer | null (null = no answer)
 */
export class FakeTransport extends EventEmitter {
  constructor(handler) {
    super();
    this.handler = handler;
    this.isOpen = true;
    this.written = [];
    this.breaks = 0;
  }

  async write(buf) {
    const text = buf.toString('latin1');
    this.written.push(text);
    const answer = this.handler(text.replace(/[\r\n]+$/, ''));
    if (answer !== null && answer !== undefined) {
      setImmediate(() => this.emit('data', Buffer.isBuffer(answer) ? answer : Buffer.from(answer, 'latin1')));
    }
  }

  async sendBreak() {
    this.breaks++;
  }

  /** Emits data as if it was received from the instrument. */
  push(data) {
    this.emit('data', Buffer.isBuffer(data) ? data : Buffer.from(data, 'latin1'));
  }
}
