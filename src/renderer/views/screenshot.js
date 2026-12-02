// Screenshot view: captures the instrument screen (HARDCopy) over RS-232,
// previews it, converts it to PNG and saves/copies it. Optionally repeats
// the capture automatically (slow screen mirror).

import { h, clear, card, field, button, select, segmented, toggle, progressBar, notice, base64ToBlob, dataUrlToBase64 } from '../lib/dom.js';
import { HARDCOPY_FORMATS, HARDCOPY_LAYOUTS, HARDCOPY_SIZE_ESTIMATE } from '../../shared/constants.js';
import { formatBytes, formatDuration, fileTimestamp } from '../../shared/format.js';
import { enumLabel, enumOptions } from '../i18n.js';

export function create(ctx) {
  const { t } = ctx;
  const cfg = { ...ctx.settings.screenshot };
  const gallery = [];
  let current = null;
  let rotation = 0;
  let capturing = false;
  let repeatTimer = null;

  const save = () => ctx.saveSettings({ screenshot: cfg });

  const formatSel = select(
    HARDCOPY_FORMATS.map((f) => ({ value: f.id, label: `${enumLabel('hcFormat', f.id)}${f.newerFirmware ? ` (${t('screenshot.newerFw')})` : ''}` })),
    cfg.format,
    (v) => {
      cfg.format = v;
      save();
      updateEstimate();
    }
  );
  const layoutSeg = segmented(enumOptions('layout', HARDCOPY_LAYOUTS), cfg.layout, (v) => {
    cfg.layout = v;
    save();
  });
  const inkToggle = toggle(cfg.inksaver, (v) => {
    cfg.inksaver = v;
    save();
  }, t('screenshot.inksaverLabel'));
  const saveAsSeg = segmented([{ value: 'png', label: 'PNG' }, { value: 'original', label: t('screenshot.original') }], cfg.saveAs, (v) => {
    cfg.saveAs = v;
    save();
  });
  const autoSaveToggle = toggle(cfg.autoSave, (v) => {
    cfg.autoSave = v;
    save();
  }, t('screenshot.autoSaveLabel'));
  const folderText = h('span', { class: 'mono muted', style: { fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis' } }, cfg.folder || t('screenshot.defaultFolder'));
  const folderBtn = button(t('screenshot.chooseFolder'), async () => {
    const dir = await ctx.api.chooseFolder(cfg.folder);
    if (dir) {
      cfg.folder = dir;
      folderText.textContent = dir;
      save();
      ctx.saveSettings({ screenshot: { folder: dir } });
    }
  }, { iconName: 'folder', small: true });
  const prefixInput = h('input', { type: 'text', value: cfg.prefix, onChange: (e) => {
    cfg.prefix = e.target.value.replace(/[^\w-]/g, '') || 'TDS3014';
    e.target.value = cfg.prefix;
    save();
  } });
  const repeatToggle = toggle(false, (v) => (v ? startRepeat() : stopRepeat()), t('screenshot.repeatLabel'));
  const repeatSel = select([0, 5, 10, 30, 60].map((s) => ({ value: s, label: s ? `${s} s` : t('screenshot.repeatImmediate') })), cfg.repeatSeconds, (v) => {
    cfg.repeatSeconds = v;
    save();
  });

  const captureBtn = button(t('screenshot.capture'), () => capture(), { variant: 'primary', iconName: 'camera', id: 'btn-capture' });
  const cancelBtn = button(t('common.cancel'), () => ctx.api.abort(), { iconName: 'close' });
  cancelBtn.style.display = 'none';
  const prog = progressBar();
  const progText = h('div', { class: 'muted', style: { fontSize: '12.5px', marginTop: '6px' } });
  const progBox = h('div', { style: { display: 'none', marginTop: '12px' } }, prog, progText);
  const estimate = h('div', { class: 'muted', style: { fontSize: '12.5px', marginTop: '8px' } });

  const preview = h('div', { class: 'preview-wrap', id: 'screenshot-preview' }, h('span', { class: 'muted' }, t('screenshot.noImage')));
  const meta = h('div', { class: 'muted', style: { fontSize: '12.5px' } });
  const galleryEl = h('div', { class: 'gallery' });

  const actionsRow = h('div', { class: 'row' },
    button('', () => rotate(-90), { iconName: 'rotateLeft', title: t('screenshot.rotateLeft') }),
    button('', () => rotate(90), { iconName: 'rotateRight', title: t('screenshot.rotateRight') }),
    h('span', { class: 'spacer' }),
    button(t('screenshot.copy'), () => copyImage(), { iconName: 'copy' }),
    button(t('screenshot.savePng'), () => saveImage('png'), { iconName: 'save', variant: 'primary' }),
    button(t('screenshot.saveOriginal'), () => saveImage('original'), { iconName: 'download' }));

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('screenshot.intro')),
    h('div', { class: 'grid', style: { gridTemplateColumns: 'minmax(330px, 390px) minmax(0, 1fr)' } },
      h('div', { class: 'stack' },
        card({ title: t('screenshot.settingsTitle') },
          field(t('screenshot.format'), formatSel),
          field(t('screenshot.layout'), layoutSeg, t('screenshot.layoutHint')),
          field(t('screenshot.inksaver'), inkToggle),
          estimate,
          h('div', { class: 'row', style: { marginTop: '12px' } }, captureBtn, cancelBtn),
          progBox),
        card({ title: t('screenshot.saveTitle') },
          field(t('screenshot.saveAs'), saveAsSeg),
          field(t('screenshot.prefix'), prefixInput),
          field(t('screenshot.folder'), h('div', { class: 'stack', style: { gap: '6px' } }, folderText, folderBtn)),
          field('', autoSaveToggle)),
        card({ title: t('screenshot.repeatTitle'), sub: t('screenshot.repeatSub') },
          field(t('screenshot.repeatPause'), repeatSel),
          field('', repeatToggle))),
      h('div', { class: 'stack' },
        preview,
        h('div', { class: 'row' }, meta),
        actionsRow,
        card({ title: t('screenshot.galleryTitle') }, galleryEl),
        notice(h('span', { html: t('screenshot.tips') }))))
  );

  function updateEstimate() {
    const baud = ctx.state.conn.baudRate || Number(ctx.settings.connection.baudRate) || 9600;
    const size = HARDCOPY_SIZE_ESTIMATE[cfg.format] || 100000;
    estimate.textContent = t('screenshot.estimate', { size: formatBytes(size), time: formatDuration((size * 10) / baud), baud });
  }

  const mimeFor = (type) => ({ bmp: 'image/bmp', png: 'image/png', tif: 'image/tiff' })[type] || 'application/octet-stream';

  /** Converts the captured image to a PNG data URL (with rotation). */
  async function toPng(item, rot = 0) {
    const blob = base64ToBlob(item.base64, mimeFor(item.type));
    const bitmap = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    const swap = Math.abs(rot) % 180 === 90;
    c.width = swap ? bitmap.height : bitmap.width;
    c.height = swap ? bitmap.width : bitmap.height;
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    g.rotate((rot * Math.PI) / 180);
    g.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    return c.toDataURL('image/png');
  }

  async function show(item) {
    current = item;
    rotation = item.rotation || 0;
    clear(preview);
    if (item.previewable) {
      item.pngUrl = await toPng(item, rotation);
      preview.append(h('img', { src: item.pngUrl, alt: 'Screenshot' }));
    } else {
      preview.append(h('span', { class: 'muted' }, t('screenshot.noPreview', { type: item.type.toUpperCase() })));
    }
    meta.textContent = t('screenshot.meta', {
      format: enumLabel('hcFormat', item.format),
      size: formatBytes(item.length),
      seconds: item.seconds.toFixed(1),
      time: new Date(item.time).toLocaleTimeString()
    });
    for (const img of galleryEl.querySelectorAll('img')) img.classList.toggle('active', img.dataset.id === String(item.id));
  }

  async function rotate(deg) {
    if (!current || !current.previewable) return;
    current.rotation = ((current.rotation || 0) + deg + 360) % 360;
    await show(current);
  }

  async function capture() {
    if (capturing || !ctx.connected) return;
    capturing = true;
    captureBtn.disabled = true;
    cancelBtn.style.display = '';
    progBox.style.display = '';
    prog.set(null);
    progText.textContent = t('screenshot.waiting');
    const t0 = performance.now();
    const off = ctx.on('progress', (p) => {
      if (p.method !== 'captureScreen') return;
      const elapsed = (performance.now() - t0) / 1000;
      const rate = p.received / Math.max(0.1, elapsed);
      if (p.total) {
        prog.set(p.received / p.total);
        progText.textContent = t('screenshot.progress', {
          got: formatBytes(p.received),
          total: formatBytes(p.total),
          rate: formatBytes(Math.round(rate)),
          eta: formatDuration((p.total - p.received) / Math.max(1, rate))
        });
      } else {
        prog.set(null);
        progText.textContent = t('screenshot.progressUnknown', { got: formatBytes(p.received), rate: formatBytes(Math.round(rate)) });
      }
    });
    try {
      const res = await ctx.call('captureScreen', { format: cfg.format, layout: cfg.layout, inksaver: cfg.inksaver });
      const fmt = HARDCOPY_FORMATS.find((f) => f.id === cfg.format);
      const item = {
        ...res,
        id: Date.now(),
        time: Date.now(),
        previewable: ['bmp', 'png'].includes(res.type),
        ext: res.type !== 'unknown' ? res.type : fmt ? fmt.ext : 'bin',
        rotation: 0
      };
      gallery.unshift(item);
      if (gallery.length > 20) gallery.pop();
      prog.set(1);
      progText.textContent = t('screenshot.done', { size: formatBytes(res.length), seconds: res.seconds.toFixed(1) });
      await show(item);
      renderGallery();
      if (cfg.autoSave) await saveImage(cfg.saveAs, true);
    } catch (err) {
      progText.textContent = err.message;
      stopRepeat();
    } finally {
      off();
      capturing = false;
      captureBtn.disabled = false;
      cancelBtn.style.display = 'none';
    }
  }

  function renderGallery() {
    clear(galleryEl);
    if (!gallery.length) {
      galleryEl.append(h('span', { class: 'muted' }, t('screenshot.galleryEmpty')));
      return;
    }
    for (const item of gallery) {
      if (item.previewable && item.pngUrl) {
        const img = h('img', { src: item.pngUrl, dataset: { id: String(item.id) }, onClick: () => show(item) });
        galleryEl.append(img);
      } else {
        galleryEl.append(button(item.ext.toUpperCase(), () => show(item), { small: true }));
      }
    }
  }

  async function saveImage(kind, direct = false) {
    if (!current) {
      ctx.toast(t('screenshot.noImage'), 'warn');
      return;
    }
    const usePng = kind === 'png' && current.previewable;
    const ext = usePng ? 'png' : current.ext;
    const name = `${cfg.prefix || 'TDS3014'}_${fileTimestamp(new Date(current.time))}.${ext}`;
    const data = usePng ? dataUrlToBase64(current.pngUrl || (await toPng(current, current.rotation))) : current.base64;
    const opts = { name, defaultName: name, data, encoding: 'base64', folder: cfg.folder, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] };
    const file = direct ? await ctx.api.saveFileDirect(opts) : await ctx.api.saveFile(opts);
    if (file) ctx.toast(t('common.savedTo', { file }), 'ok');
  }

  async function copyImage() {
    if (!current || !current.previewable) {
      ctx.toast(t('screenshot.noImage'), 'warn');
      return;
    }
    await ctx.api.copyImage(dataUrlToBase64(current.pngUrl));
    ctx.toast(t('common.copied'), 'ok');
  }

  async function repeatLoop(token) {
    while (repeatTimer === token && ctx.connected) {
      await capture();
      if (repeatTimer !== token) break;
      await new Promise((r) => setTimeout(r, (cfg.repeatSeconds || 0) * 1000));
    }
  }

  function startRepeat() {
    const token = Symbol('repeat');
    repeatTimer = token;
    ctx.setNavLive('screenshot', true);
    repeatLoop(token);
  }

  function stopRepeat() {
    repeatTimer = null;
    repeatToggle.setValue(false);
    ctx.setNavLive('screenshot', false);
  }

  ctx.on('connection', (c) => {
    if (!c.connected) stopRepeat();
    updateEstimate();
  });
  renderGallery();
  updateEstimate();

  return {
    el,
    onShow: updateEstimate,
    /** used by the documentation screenshot script */
    capture
  };
}
