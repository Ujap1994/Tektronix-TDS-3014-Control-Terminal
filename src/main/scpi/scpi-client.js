// SCPI/Tek command client on top of a byte transport (serial port or simulator).
//
// Responsibilities:
//  * serialise all access to the instrument (one transaction at a time)
//  * append the line terminator to outgoing commands
//  * read text responses (any of LF, CR, CRLF, LFCR terminates a line)
//  * read IEEE-488.2 definite-length binary blocks (#<n><len><data>)
//  * read raw, unframed data (hard copies) with progress reporting
//  * emit a log of everything that is sent and received

import { EventEmitter } from 'node:events';
import { parseBlockHeader, ByteQueue } from './parsers.js';

export class TimeoutError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TimeoutError';
  }
}

const CR = 0x0d;
const LF = 0x0a;

export class ScpiClient extends EventEmitter {
  /**
   * @param {object} transport  object with write(), on('data'), isOpen
   * @param {object} [opts]
   * @param {string} [opts.eol="\n"]       terminator appended to outgoing commands
   * @param {number} [opts.timeout=5000]   default response timeout in ms
   */
  constructor(transport, { eol = '\n', timeout = 5000 } = {}) {
    super();
    this.transport = transport;
    this.eol = eol;
    this.timeout = timeout;
    this.rx = new ByteQueue();
    this._waiter = null;
    this._chain = Promise.resolve();
    this._quiet = false;
    this._closed = false;
    this._onData = (buf) => this._handleData(buf);
    this._onClose = () => this._handleClose();
    transport.on('data', this._onData);
    transport.on('close', this._onClose);

    // Unlocked I/O primitives, used inside transaction().
    this.io = {
      write: (cmd) => this._write(cmd),
      query: (cmd, opts) => this._query(cmd, opts),
      queryNumber: async (cmd, opts) => parseFloat(await this._query(cmd, opts)),
      queryBlock: (cmd, opts) => this._queryBlock(cmd, opts),
      readLine: (opts) => this._readLine(opts),
      readRaw: (opts) => this._readRaw(opts),
      flush: () => this.flush(),
      delay: (ms) => new Promise((r) => setTimeout(r, ms)),
      log: (dir, text) => this._log(dir, text)
    };
  }

  dispose() {
    this.transport.off('data', this._onData);
    this.transport.off('close', this._onClose);
    this._rejectWaiter(new Error('Connection closed'));
  }

  /**
   * Runs fn(io) exclusively. All instrument access must go through here so that
   * background polling never interleaves with user commands.
   */
  transaction(fn, { quiet = false } = {}) {
    const run = async () => {
      if (this._closed) throw new Error('Not connected');
      const prevQuiet = this._quiet;
      this._quiet = quiet;
      try {
        return await fn(this.io);
      } finally {
        this._quiet = prevQuiet;
      }
    };
    const p = this._chain.then(run, run);
    this._chain = p.catch(() => {});
    return p;
  }

  write(cmd, opts) {
    return this.transaction((io) => io.write(cmd), opts);
  }

  query(cmd, opts) {
    return this.transaction((io) => io.query(cmd, opts), opts);
  }

  /** Aborts the read operation that is currently waiting for data (if any). */
  abortPending(err = new Error('Aborted')) {
    this._rejectWaiter(err);
  }

  /** Discards everything that has been received but not yet consumed. */
  flush() {
    this.rx.clear();
  }

  // ---------------------------------------------------------------- internals

  _log(dir, text) {
    this.emit('log', { time: Date.now(), dir, text, quiet: this._quiet });
  }

  async _write(cmd) {
    const text = String(cmd);
    this._log('tx', text);
    await this.transport.write(Buffer.from(text + this.eol, 'latin1'));
  }

  async _query(cmd, { timeout } = {}) {
    // Drop stale bytes (e.g. late answers after a timeout) before asking.
    this._stripLeadingTerminators();
    if (this.rx.length) {
      this._log('info', `Discarding ${this.rx.length} unexpected byte(s)`);
      this.flush();
    }
    await this._write(cmd);
    try {
      return await this._readLine({ timeout, context: cmd });
    } catch (err) {
      if (err instanceof TimeoutError) {
        // Wait briefly for a late answer, then throw it away.
        await new Promise((r) => setTimeout(r, 150));
        this.flush();
      }
      throw err;
    }
  }

  async _readLine({ timeout, context } = {}) {
    const line = await this._waitFor(
      (buf) => {
        let start = 0;
        while (start < buf.length && (buf[start] === CR || buf[start] === LF)) start++;
        for (let i = start; i < buf.length; i++) {
          if (buf[i] === LF || buf[i] === CR) {
            let end = i + 1;
            // Consume the second character of CRLF / LFCR as well.
            if (end < buf.length && (buf[end] === CR || buf[end] === LF) && buf[end] !== buf[i]) end++;
            return { consume: end, value: buf.subarray(start, i).toString('latin1') };
          }
        }
        return null;
      },
      timeout ?? this.timeout,
      context
    );
    this._log('rx', line);
    return line;
  }

  async _queryBlock(cmd, { timeout, onProgress } = {}) {
    this._stripLeadingTerminators();
    if (this.rx.length) this.flush();
    await this._write(cmd);
    const started = Date.now();
    const data = await this._waitFor(
      (buf) => {
        let start = 0;
        while (start < buf.length && (buf[start] === CR || buf[start] === LF)) start++;
        if (start >= buf.length) return null;
        if (buf[start] !== 0x23 /* # */) {
          // Not a block: the instrument answered with text (e.g. an error string).
          const nl = buf.indexOf(LF, start);
          if (nl < 0) return null;
          throw new Error(`Expected binary block, got "${buf.subarray(start, nl).toString('latin1').trim()}"`);
        }
        const header = parseBlockHeader(buf, start);
        if (!header) return null;
        if (header.length === null) {
          // Indefinite-length block (#0…<LF>), terminated by LF.
          const end = buf.indexOf(LF, header.dataStart);
          if (end < 0) return null;
          return { consume: end + 1, value: Buffer.from(buf.subarray(header.dataStart, end)) };
        }
        const available = buf.length - header.dataStart;
        if (onProgress) onProgress(Math.min(available, header.length), header.length);
        if (available < header.length) return null;
        const end = header.dataStart + header.length;
        return { consume: end, value: Buffer.from(buf.subarray(header.dataStart, end)) };
      },
      timeout ?? Math.max(this.timeout, 60000),
      cmd,
      true
    );
    this._log('rx', `[binary block, ${data.length} bytes, ${((Date.now() - started) / 1000).toFixed(1)} s]`);
    return data;
  }

  /**
   * Reads unframed data (e.g. a hard copy) until it is complete.
   * Completion is detected by detectSize(buf) (returns expected total length or null)
   * or by idleTimeout ms without new bytes after the first byte arrived.
   */
  async _readRaw({ startTimeout = 30000, idleTimeout = 2500, detectSize, onProgress, maxBytes = 8 * 1024 * 1024 } = {}) {
    const started = Date.now();
    return new Promise((resolve, reject) => {
      let lastLen = -1;
      let expected = null;
      let idleTimer = null;
      let startTimer = null;

      const finish = (err) => {
        clearTimeout(idleTimer);
        clearTimeout(startTimer);
        this._waiter = null;
        if (err) {
          reject(err);
          return;
        }
        const total = expected ? Math.min(expected, this.rx.length) : this.rx.length;
        const out = Buffer.from(this.rx.view().subarray(0, total));
        this.rx.consume(total);
        this._log('rx', `[raw data, ${out.length} bytes, ${((Date.now() - started) / 1000).toFixed(1)} s]`);
        resolve(out);
      };

      const check = () => {
        const len = this.rx.length;
        if (len === lastLen) return;
        lastLen = len;
        if (len > 0) clearTimeout(startTimer);
        if (detectSize && expected === null) expected = detectSize(this.rx.view());
        if (onProgress) onProgress(len, expected);
        if ((expected && len >= expected) || len >= maxBytes) {
          finish();
          return;
        }
        clearTimeout(idleTimer);
        if (len > 0) idleTimer = setTimeout(() => finish(), idleTimeout);
      };

      startTimer = setTimeout(
        () => finish(new TimeoutError(`No data received within ${Math.round(startTimeout / 1000)} s`)),
        startTimeout
      );
      this._waiter = { check, reject: (err) => finish(err) };
      check();
    });
  }

  _stripLeadingTerminators() {
    const v = this.rx.view();
    let i = 0;
    while (i < v.length && (v[i] === CR || v[i] === LF)) i++;
    if (i) this.rx.consume(i);
  }

  /**
   * Waits until predicate(rxBuffer) returns {consume, value}.
   * The predicate may throw to abort with an error.
   */
  _waitFor(predicate, timeout, context, binary = false) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const check = () => {
        let res;
        try {
          res = predicate(this.rx.view());
        } catch (err) {
          clearTimeout(timer);
          this._waiter = null;
          this.flush();
          reject(err);
          return;
        }
        if (res) {
          clearTimeout(timer);
          this._waiter = null;
          this.rx.consume(res.consume);
          resolve(res.value);
        }
      };
      const onTimeout = () => {
        this._waiter = null;
        const what = context ? ` waiting for answer to "${context}"` : '';
        const got = !binary && this.rx.length ? ` (partial: "${this.rx.view().toString('latin1').slice(0, 60)}")` : '';
        reject(new TimeoutError(`Timeout after ${(timeout / 1000).toFixed(1)} s${what}${got}`));
      };
      // Restart the timer whenever data arrives (long binary transfers stay alive).
      const rearm = () => {
        clearTimeout(timer);
        timer = setTimeout(onTimeout, timeout);
      };
      this._waiter = {
        check: () => {
          rearm();
          check();
        },
        reject: (err) => {
          clearTimeout(timer);
          this._waiter = null;
          reject(err);
        }
      };
      rearm();
      check();
    });
  }

  _handleData(buf) {
    this.rx.append(buf);
    if (this._waiter) this._waiter.check();
  }

  _handleClose() {
    this._closed = true;
    this._rejectWaiter(new Error('Connection closed'));
  }

  _rejectWaiter(err) {
    if (this._waiter) this._waiter.reject(err);
  }
}
