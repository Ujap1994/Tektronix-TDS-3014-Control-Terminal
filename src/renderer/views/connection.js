// Connection view: serial port / simulator selection, connect, auto-detect.

import { h, clear, card, field, button, select, segmented, toggle, notice, setOptions, setSelectValue, progressBar } from '../lib/dom.js';
import { BAUD_RATES, EOL_MODES } from '../../shared/constants.js';

export function create(ctx) {
  const { t, api } = ctx;
  const cfg = { ...ctx.settings.connection };
  let ports = [];

  const save = () => ctx.saveSettings({ connection: cfg });

  // ---------------------------------------------------------------- controls
  const modeSeg = segmented(
    [
      { value: 'serial', label: t('connection.modeSerial') },
      { value: 'simulator', label: t('connection.modeSimulator') }
    ],
    cfg.mode,
    (v) => {
      cfg.mode = v;
      save();
      update();
    }
  );

  const portSelect = select([], cfg.path, (v) => {
    cfg.path = v;
    save();
    updateChecklist();
  });
  const refreshBtn = button('', () => refreshPorts(true), { iconName: 'refresh', title: t('connection.refreshPorts') });
  const baudSelect = select(BAUD_RATES.map((b) => ({ value: b, label: `${b} Bd` })), Number(cfg.baudRate), (v) => {
    cfg.baudRate = v;
    save();
    updateChecklist();
  });
  const flowToggle = toggle(cfg.rtscts, (v) => {
    cfg.rtscts = v;
    save();
    updateChecklist();
  }, t('connection.flowLabel'));
  const eolSelect = select(EOL_MODES.map((e) => ({ value: e.id, label: e.label })), cfg.eol, (v) => {
    cfg.eol = v;
    save();
    updateChecklist();
  });
  const timeoutSelect = select(
    [1000, 2000, 5000, 10000, 20000].map((ms) => ({ value: ms, label: `${ms / 1000} s` })),
    Number(cfg.timeout),
    (v) => {
      cfg.timeout = v;
      save();
    }
  );
  const realisticToggle = toggle(cfg.simRealistic, (v) => {
    cfg.simRealistic = v;
    save();
  }, t('connection.simRealistic'));
  const autoConnectToggle = toggle(cfg.autoConnect, (v) => {
    cfg.autoConnect = v;
    save();
  }, t('connection.autoConnect'));

  const connectBtn = button(t('connection.connect'), () => connect(), { variant: 'primary', iconName: 'plug', id: 'btn-connect' });
  const disconnectBtn = button(t('connection.disconnect'), () => disconnect(), { iconName: 'close', id: 'btn-disconnect' });
  const detectBtn = button(t('connection.autodetect'), () => autodetect(), { iconName: 'search' });
  const detectProgress = progressBar();
  const detectText = h('div', { class: 'muted', style: { fontSize: '12.5px', marginTop: '6px' } });
  const detectBox = h('div', { style: { display: 'none', marginTop: '12px' } }, detectProgress, detectText);

  const serialCard = card(
    { title: t('connection.serialTitle'), sub: t('connection.serialSub') },
    field(t('connection.port'), h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, portSelect, refreshBtn)),
    field(t('connection.baud'), baudSelect),
    field(t('connection.flow'), flowToggle, t('connection.flowHint')),
    field(t('connection.eol'), eolSelect, t('connection.eolHint')),
    field(t('connection.timeout'), timeoutSelect),
    detectBox
  );

  const simCard = card(
    { title: t('connection.simTitle'), sub: t('connection.simSub') },
    notice(t('connection.simInfo')),
    field(t('connection.baud'), select(BAUD_RATES.map((b) => ({ value: b, label: `${b} Bd` })), Number(cfg.baudRate), (v) => {
      cfg.baudRate = v;
      setSelectValue(baudSelect, v);
      save();
    })),
    field('', realisticToggle, t('connection.simRealisticHint'))
  );

  const deviceBox = h('div');
  const deviceCard = card({ title: t('connection.deviceTitle') }, deviceBox);
  const checklist = h('div');
  const checklistCard = card({ title: t('connection.checklistTitle'), sub: t('connection.checklistSub') }, checklist);

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('connection.intro')),
    h('div', { class: 'row', style: { marginBottom: '16px' } }, modeSeg, h('span', { class: 'spacer' }), autoConnectToggle),
    h(
      'div',
      { class: 'grid grid-2' },
      h('div', { class: 'stack' }, serialCard, simCard,
        h('div', { class: 'row' }, connectBtn, disconnectBtn, detectBtn)),
      h('div', { class: 'stack' }, deviceCard, checklistCard)
    )
  );

  // ---------------------------------------------------------------- logic
  function update() {
    const sim = cfg.mode === 'simulator';
    serialCard.style.display = sim ? 'none' : '';
    simCard.style.display = sim ? '' : 'none';
    checklistCard.style.display = sim ? 'none' : '';
    detectBtn.style.display = sim ? 'none' : '';
    const on = ctx.connected;
    connectBtn.disabled = on;
    disconnectBtn.disabled = !on;
    detectBtn.disabled = on;
    for (const c of [portSelect, baudSelect, eolSelect, timeoutSelect]) c.disabled = on;
    flowToggle.setDisabled(on);
    modeSeg.setDisabled(on);
    renderDevice();
    updateChecklist();
  }

  function renderDevice() {
    clear(deviceBox);
    const c = ctx.state.conn;
    if (!c.connected || !c.idn) {
      deviceBox.append(h('p', { class: 'muted' }, t('connection.noDevice')));
      return;
    }
    const idn = c.idn;
    deviceBox.append(
      h(
        'dl',
        { class: 'kv' },
        h('dt', {}, t('connection.manufacturer')), h('dd', {}, idn.manufacturer || '—'),
        h('dt', {}, t('connection.model')), h('dd', {}, idn.model || '—'),
        h('dt', {}, t('connection.serial')), h('dd', {}, idn.serial || '—'),
        h('dt', {}, t('connection.firmware')), h('dd', {}, idn.firmwareVersion ? `v${idn.firmwareVersion}` : idn.firmware || '—'),
        h('dt', {}, t('connection.modules')), h('dd', {}, idn.modules.length ? idn.modules.join(', ') : '—'),
        h('dt', {}, t('connection.link')), h('dd', {}, c.description || '—')
      )
    );
  }

  function updateChecklist() {
    clear(checklist);
    const eol = { LF: 'LF', CR: 'CR', CRLF: 'CR/LF', LFCR: 'LF/CR' }[cfg.eol] || 'LF';
    checklist.append(
      h(
        'ol',
        { style: { margin: '0', paddingLeft: '20px', lineHeight: '1.8' } },
        h('li', { html: t('connection.check1') }),
        h('li', { html: t('connection.check2') }),
        h('li', { html: t('connection.check3', { baud: cfg.baudRate }) }),
        h('li', { html: t('connection.check4', { flow: cfg.rtscts ? t('common.on') : t('common.off') }) }),
        h('li', { html: t('connection.check5', { eol }) }),
        h('li', { html: t('connection.check6') })
      )
    );
  }

  async function refreshPorts(showToast = false) {
    try {
      ports = await api.listPorts();
    } catch (err) {
      // e.g. missing system tools on minimal Linux installations – show "no ports" instead of an error
      console.warn('Listing serial ports failed:', err.message);
      ports = [];
    }
    const opts = ports.map((p) => ({
      value: p.path,
      label: [p.path, p.manufacturer || p.friendlyName].filter(Boolean).join(' — ')
    }));
    if (!opts.length) opts.push({ value: '', label: t('connection.noPorts') });
    if (cfg.path && !ports.some((p) => p.path === cfg.path)) opts.unshift({ value: cfg.path, label: `${cfg.path} (${t('connection.notFound')})` });
    setOptions(portSelect, opts, cfg.path || (ports[0] && ports[0].path) || '');
    if (!cfg.path && ports[0]) {
      cfg.path = ports[0].path;
      save();
    }
    if (showToast) ctx.toast(t('connection.portsFound', { n: ports.length }));
  }

  async function connect() {
    connectBtn.disabled = true;
    try {
      const state = await api.connect({ ...cfg });
      ctx.toast(t('connection.connectedToast', { model: state.idn ? state.idn.model : 'TDS' }), 'ok');
    } catch (err) {
      ctx.toast(err.message, 'err');
    } finally {
      update();
    }
  }

  async function disconnect() {
    await api.disconnect().catch(() => {});
    update();
  }

  async function autodetect() {
    if (!cfg.path) {
      ctx.toast(t('connection.selectPort'), 'warn');
      return;
    }
    detectBox.style.display = '';
    detectBtn.disabled = true;
    connectBtn.disabled = true;
    const off = ctx.on('progress', (p) => {
      if (p.method !== 'autodetect') return;
      detectProgress.set(p.step / p.total);
      detectText.textContent = t('connection.detecting', { baud: p.baudRate, flow: p.rtscts ? 'RTS/CTS' : t('common.off') });
    });
    try {
      const res = await api.autodetect({ path: cfg.path, eol: cfg.eol });
      if (res) {
        cfg.baudRate = res.baudRate;
        cfg.rtscts = res.rtscts;
        setSelectValue(baudSelect, res.baudRate);
        flowToggle.setValue(res.rtscts);
        save();
        detectText.textContent = t('connection.detected', { baud: res.baudRate, flow: res.rtscts ? 'RTS/CTS' : t('common.off') });
        ctx.toast(t('connection.detected', { baud: res.baudRate, flow: res.rtscts ? 'RTS/CTS' : t('common.off') }), 'ok');
        await connect();
      } else {
        detectText.textContent = t('connection.detectFailed');
        ctx.toast(t('connection.detectFailed'), 'err');
      }
    } catch (err) {
      ctx.toast(err.message, 'err');
      detectText.textContent = err.message;
    } finally {
      off();
      update();
    }
  }

  ctx.on('connection', () => update());
  ctx.on('auto-connect', ({ simulator }) => {
    if (simulator) {
      cfg.mode = 'simulator';
      modeSeg.setValue('simulator');
    }
    if (!ctx.connected) connect();
  });

  refreshPorts();
  update();

  return {
    el,
    onShow() {
      update();
      if (!ctx.connected) refreshPorts();
    }
  };
}
