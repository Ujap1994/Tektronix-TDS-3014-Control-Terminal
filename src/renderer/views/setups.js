// Setups view: internal setup memories 1–10, factory setup, export/import
// of the complete instrument setup (SET?) as a text file.

import { h, card, button, notice, textToBase64 } from '../lib/dom.js';
import { fileTimestamp } from '../../shared/format.js';

export function create(ctx) {
  const { t } = ctx;
  const preview = h('textarea', { rows: 14, readOnly: true, id: 'setup-preview', placeholder: t('setups.previewEmpty') });
  let lastSetup = '';

  const slots = h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' } });
  for (let n = 1; n <= 10; n++) {
    slots.append(
      h('div', { class: 'tile', style: { padding: '12px' } },
        h('div', { class: 'label' }, t('setups.slot', { n })),
        h('div', { class: 'row', style: { marginTop: '10px', gap: '6px' } },
          button(t('setups.save'), async () => {
            if (!(await ctx.confirmDanger(t('setups.saveConfirm', { n })))) return;
            await ctx.call('saveSetup', n);
            ctx.toast(t('setups.saved', { n }), 'ok');
          }, { small: true, iconName: 'save' }),
          button(t('setups.recall'), async () => {
            if (!(await ctx.confirmDanger(t('setups.recallConfirm', { n })))) return;
            await ctx.call('recallSetup', n);
            ctx.toast(t('setups.recalled', { n }), 'ok');
            ctx.emit('instrument-changed');
          }, { small: true, iconName: 'upload' })))
    );
  }

  async function learn() {
    lastSetup = await ctx.call('learnSetup');
    preview.value = lastSetup.split(';').join(';\n');
    return lastSetup;
  }

  async function exportSetup() {
    const text = lastSetup || (await learn());
    const idn = ctx.state.conn.idn || {};
    const content = [
      `# TDS3014 Control Terminal – instrument setup`,
      `# Instrument: ${idn.model || 'unknown'} (firmware ${idn.firmwareVersion || '?'})`,
      `# Exported: ${new Date().toISOString()}`,
      text
    ].join('\n');
    const file = await ctx.api.saveFile({
      defaultName: `${ctx.settings.screenshot.prefix || 'TDS3014'}_setup_${fileTimestamp()}.set`,
      filters: [{ name: t('setups.fileType'), extensions: ['set', 'txt'] }],
      data: textToBase64(`${content}\n`),
      encoding: 'base64',
      folder: ctx.settings.screenshot.folder
    });
    if (file) ctx.toast(t('common.savedTo', { file }), 'ok');
  }

  async function importSetup() {
    const f = await ctx.api.openFile({ filters: [{ name: t('setups.fileType'), extensions: ['set', 'txt'] }] });
    if (!f) return;
    preview.value = f.data;
    if (!(await ctx.confirmDanger(t('setups.importConfirm', { name: f.name })))) return;
    const n = await ctx.call('applySetup', f.data);
    ctx.toast(t('setups.imported', { n }), 'ok');
    ctx.emit('instrument-changed');
  }

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('setups.intro')),
    card({ title: t('setups.slotsTitle'), sub: t('setups.slotsSub') }, slots,
      h('div', { class: 'row', style: { marginTop: '14px' } },
        button(t('setups.factory'), async () => {
          if (!(await ctx.confirmDanger(t('dashboard.defaultSetupConfirm')))) return;
          await ctx.call('recallSetup', 'FACtory');
          ctx.toast(t('setups.factoryDone'), 'ok');
          ctx.emit('instrument-changed');
        }, { iconName: 'refresh', variant: 'danger' }))),
    h('div', { class: 'grid grid-2', style: { marginTop: '16px' } },
      card({ title: t('setups.fileTitle'), sub: t('setups.fileSub') },
        h('div', { class: 'row', style: { marginBottom: '12px' } },
          button(t('setups.read'), () => learn(), { iconName: 'refresh' }),
          button(t('setups.export'), () => exportSetup(), { iconName: 'download', variant: 'primary' }),
          button(t('setups.import'), () => importSetup(), { iconName: 'upload' })),
        preview),
      notice(h('span', { html: t('setups.tips') })))
  );

  return { el };
}
