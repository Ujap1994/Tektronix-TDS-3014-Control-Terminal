// Application settings and "About" information, including the update check.

import { h, clear, card, field, button, select, segmented, toggle, notice } from '../lib/dom.js';
import { LANGUAGE_NAMES, detectLanguage } from '../i18n.js';
import { showUpdateDialog } from '../components/update-dialog.js';

export function create(ctx) {
  const { t } = ctx;
  const s = ctx.settings;
  const info = ctx.state.info;
  const updateStatus = h('div', { class: 'muted', style: { fontSize: '12.5px', marginTop: '8px' } });

  const langSel = select(
    [{ value: '', label: t('settings.languageAuto') }, ...Object.entries(LANGUAGE_NAMES).map(([value, label]) => ({ value, label }))],
    s.language || '',
    async (v) => {
      ctx.switchLanguage(v || detectLanguage(info.locale), v);
    }
  );
  const themeSeg = segmented([{ value: 'dark', label: t('settings.dark') }, { value: 'light', label: t('settings.light') }], s.theme, (v) => ctx.applyTheme(v));
  const confirmToggle = toggle(s.confirmDangerous, (v) => ctx.saveSettings({ confirmDangerous: v }), t('settings.confirmLabel'));
  const autoUpdate = toggle(s.updates.autoCheck, (v) => ctx.saveSettings({ updates: { autoCheck: v } }), t('settings.autoUpdateLabel'));
  const skippedText = h('span', { class: 'muted' });
  const renderSkipped = () => {
    clear(skippedText);
    const v = ctx.settings.updates.skippedVersion;
    skippedText.append(v ? t('settings.skippedVersion', { v }) : t('settings.noSkipped'));
  };

  async function checkNow() {
    updateStatus.textContent = t('settings.checking');
    try {
      const r = await ctx.api.checkForUpdates({ manual: true });
      if (r.updateAvailable) {
        updateStatus.textContent = t('settings.updateFound', { v: r.latest.version });
        showUpdateDialog(ctx, r);
      } else {
        updateStatus.textContent = t('settings.upToDate', { v: r.currentVersion });
      }
    } catch (err) {
      updateStatus.textContent = t('settings.updateError', { msg: err.message });
    }
  }

  const link = (label, url) => h('a', { class: 'link', onClick: () => ctx.api.openExternal(url) }, label);
  const repoUrl = `https://github.com/${info.repo}`;

  const el = h(
    'div',
    {},
    h('p', { class: 'view-intro' }, t('settings.intro')),
    h('div', { class: 'grid grid-2' },
      h('div', { class: 'stack' },
        card({ title: t('settings.appearance') },
          field(t('settings.language'), langSel),
          field(t('settings.theme'), themeSeg),
          field(t('settings.confirm'), confirmToggle)),
        card({ title: t('settings.updatesTitle'), sub: t('settings.updatesSub') },
          field(t('settings.autoUpdate'), autoUpdate),
          field(t('settings.skipped'), h('div', { class: 'row' }, skippedText,
            button(t('settings.resetSkipped'), async () => {
              await ctx.api.skipVersion('');
              await ctx.saveSettings({ updates: { skippedVersion: '' } });
              renderSkipped();
            }, { small: true }))),
          h('div', { class: 'row', style: { marginTop: '6px' } },
            button(t('settings.checkNow'), checkNow, { iconName: 'update', variant: 'primary', id: 'btn-check-updates' }),
            button(t('settings.openReleases'), () => ctx.api.openExternal(info.releasesUrl), { iconName: 'external' })),
          updateStatus,
          h('p', { class: 'muted', style: { fontSize: '12px', marginBottom: 0 } }, t('settings.privacy')))),
      h('div', { class: 'stack' },
        card({ title: t('settings.aboutTitle') },
          h('dl', { class: 'kv' },
            h('dt', {}, t('settings.version')), h('dd', {}, `v${info.version}`),
            h('dt', {}, 'Electron'), h('dd', {}, info.electron),
            h('dt', {}, 'Chromium'), h('dd', {}, info.chrome),
            h('dt', {}, 'Node.js'), h('dd', {}, info.node),
            h('dt', {}, t('settings.platform')), h('dd', {}, `${info.platform} (${info.arch})`),
            h('dt', {}, t('settings.license')), h('dd', {}, 'MIT')),
          h('div', { class: 'row', style: { marginTop: '14px' } },
            link(t('settings.docs'), `${repoUrl}#readme`),
            link('GitHub', repoUrl),
            link(t('settings.issues'), `${repoUrl}/issues`))),
        notice(t('settings.disclaimer'))))
  );

  renderSkipped();
  return { el, onShow: renderSkipped };
}
