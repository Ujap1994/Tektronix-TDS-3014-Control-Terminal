// SCPI terminal: send any command, see the complete communication log,
// command history, autocomplete and a simple script runner.

import { h, clear, card, button, toggle, notice, textToBase64 } from '../lib/dom.js';
import { COMMON_COMMANDS } from '../../shared/constants.js';
import { fileTimestamp } from '../../shared/format.js';

const MAX_LINES = 3000;

export function create(ctx) {
  const { t } = ctx;
  const cfg = { ...ctx.settings.terminal };
  const history = [...(cfg.history || [])];
  let histPos = history.length;
  const lines = [];

  const logEl = h('div', { class: 'terminal-log', id: 'terminal-log' });
  const datalist = h('datalist', { id: 'scpi-commands' }, COMMON_COMMANDS.map((c) => h('option', { value: c })));
  const input = h('input', { type: 'text', list: 'scpi-commands', placeholder: t('terminal.placeholder'), spellcheck: false, id: 'terminal-input' });
  const sendBtn = button(t('terminal.send'), () => send(), { variant: 'primary', iconName: 'send' });
  const errToggle = toggle(cfg.checkErrors, (v) => {
    cfg.checkErrors = v;
    ctx.saveSettings({ terminal: { checkErrors: v } });
  }, t('terminal.checkErrors'));
  const bgToggle = toggle(cfg.showBackground, (v) => {
    cfg.showBackground = v;
    ctx.saveSettings({ terminal: { showBackground: v } });
    rerender();
  }, t('terminal.showBackground'));
  const script = h('textarea', { rows: 9, spellcheck: false, id: 'terminal-script' });
  script.value = cfg.script || '';
  script.addEventListener('change', () => ctx.saveSettings({ terminal: { script: script.value } }));
  const runBtn = button(t('terminal.runScript'), () => runScript(), { iconName: 'play' });

  const quick = ['*IDN?', '*ESR?', 'ALLEv?', '*CLS', 'ACQuire:STATE?', 'HORizontal:MAIn:SCAle?', 'TRIGger:STATE?', 'SET?'];

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') send();
    else if (e.key === 'ArrowUp') {
      if (histPos > 0) histPos--;
      input.value = history[histPos] || '';
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      if (histPos < history.length) histPos++;
      input.value = history[histPos] || '';
      e.preventDefault();
    }
  });

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('terminal.intro')),
    h('div', { class: 'grid', style: { gridTemplateColumns: 'minmax(0, 1fr) minmax(300px, 360px)' } },
      h('div', {},
        h('div', { class: 'row', style: { marginBottom: '10px' } },
          ...quick.map((q) => button(q, () => send(q), { small: true })),
          h('span', { class: 'spacer' }),
          button('', () => exportLog(), { iconName: 'download', small: true, title: t('terminal.exportLog') }),
          button('', () => {
            lines.length = 0;
            rerender();
          }, { iconName: 'trash', small: true, title: t('terminal.clear') })),
        logEl,
        h('div', { class: 'terminal-input' }, input, sendBtn, datalist),
        h('div', { class: 'row', style: { marginTop: '10px' } }, errToggle, bgToggle,
          h('span', { class: 'spacer' }),
          button(t('terminal.break'), async () => {
            await ctx.api.abort();
            ctx.toast(t('terminal.breakSent'), 'ok');
          }, { iconName: 'bolt', small: true, title: t('terminal.breakHint') }))),
      h('div', { class: 'stack' },
        card({ title: t('terminal.scriptTitle'), sub: t('terminal.scriptSub') }, script,
          h('div', { class: 'row', style: { marginTop: '10px' } }, runBtn)),
        notice(h('span', { html: t('terminal.tips') }))))
  );

  function fmtTime(ts) {
    const d = new Date(ts);
    return `${d.toLocaleTimeString()}.${String(d.getMilliseconds()).padStart(3, '0')}`;
  }

  function lineEl(entry) {
    const prefix = { tx: '→ ', rx: '← ', error: '✖ ', info: '· ' }[entry.dir] || '';
    return h('div', { class: `ln ${entry.dir} ${entry.quiet ? 'quiet' : ''}` }, h('span', { class: 't' }, fmtTime(entry.time)), prefix + entry.text);
  }

  function addLine(entry) {
    lines.push(entry);
    if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
    if (entry.quiet && !cfg.showBackground) return;
    const atBottom = logEl.scrollTop + logEl.clientHeight >= logEl.scrollHeight - 30;
    logEl.append(lineEl(entry));
    while (logEl.childNodes.length > MAX_LINES) logEl.removeChild(logEl.firstChild);
    if (atBottom) logEl.scrollTop = logEl.scrollHeight;
  }

  function rerender() {
    clear(logEl);
    for (const e of lines) if (!e.quiet || cfg.showBackground) logEl.append(lineEl(e));
    logEl.scrollTop = logEl.scrollHeight;
  }

  function remember(cmd) {
    if (history[history.length - 1] !== cmd) history.push(cmd);
    if (history.length > 100) history.splice(0, history.length - 100);
    histPos = history.length;
    ctx.saveSettings({ terminal: { history } });
  }

  async function execute(cmd) {
    // A query contains a "?" outside of quoted strings.
    const isQuery = /\?/.test(cmd.replace(/"[^"]*"/g, ''));
    if (/^(CURVe\?)/i.test(cmd.trim())) {
      const r = await ctx.callQuiet('queryBinary', cmd);
      addLine({ time: Date.now(), dir: 'info', text: t('terminal.binaryReceived', { n: r.length }) });
    } else if (isQuery) {
      await ctx.callQuiet('query', cmd, { timeout: Math.max(5000, ctx.settings.connection.timeout || 5000) });
    } else {
      await ctx.callQuiet('write', cmd);
    }
    if (cfg.checkErrors) {
      const ev = await ctx.callQuiet('readEvents');
      if (ev.events.length) {
        for (const e of ev.events) addLine({ time: Date.now(), dir: 'error', text: `${e.code}: ${e.message}` });
      } else {
        addLine({ time: Date.now(), dir: 'info', text: t('terminal.noErrors', { esr: ev.esr }) });
      }
    }
  }

  async function send(text) {
    const cmd = (text ?? input.value).trim();
    if (!cmd) return;
    if (!ctx.connected) {
      ctx.toast(t('common.notConnected'), 'warn');
      return;
    }
    remember(cmd);
    if (text === undefined) input.value = '';
    try {
      await execute(cmd);
    } catch (err) {
      addLine({ time: Date.now(), dir: 'error', text: err.message });
    }
    input.focus();
  }

  async function runScript() {
    if (!ctx.connected) {
      ctx.toast(t('common.notConnected'), 'warn');
      return;
    }
    runBtn.disabled = true;
    const cmds = script.value.split(/\r?\n/);
    try {
      for (const raw of cmds) {
        const line = raw.trim();
        if (!line) continue;
        const wait = line.match(/^#\s*wait\s+(\d+)/i);
        if (wait) {
          addLine({ time: Date.now(), dir: 'info', text: `wait ${wait[1]} ms` });
          await new Promise((r) => setTimeout(r, Number(wait[1])));
          continue;
        }
        if (line.startsWith('#')) continue;
        try {
          await execute(line);
        } catch (err) {
          addLine({ time: Date.now(), dir: 'error', text: err.message });
        }
      }
    } finally {
      runBtn.disabled = false;
    }
  }

  async function exportLog() {
    const text = lines.map((e) => `${new Date(e.time).toISOString()}\t${e.dir}\t${e.text}`).join('\n');
    const file = await ctx.api.saveFile({
      defaultName: `${ctx.settings.screenshot.prefix || 'TDS3014'}_terminal_${fileTimestamp()}.log`,
      filters: [{ name: 'Log', extensions: ['log', 'txt'] }],
      data: textToBase64(`${text}\n`),
      encoding: 'base64',
      folder: ctx.settings.screenshot.folder
    });
    if (file) ctx.toast(t('common.savedTo', { file }), 'ok');
  }

  ctx.on('log', addLine);

  return {
    el,
    onShow() {
      logEl.scrollTop = logEl.scrollHeight;
      setTimeout(() => input.focus(), 50);
    }
  };
}
