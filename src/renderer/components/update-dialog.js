// Update notifier dialog: shows the changes between the installed version and
// the newest release, with "Cancel", "Download update" and "Skip this version".

import { h, clear, button } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { markdownToHtml } from '../lib/markdown.js';

/**
 * @param {object} ctx app context
 * @param {object} result result of the update check (see shared/update-utils.js)
 */
export function showUpdateDialog(ctx, result) {
  const { t } = ctx;
  const root = document.getElementById('modal-root');
  const close = () => clear(root);
  const latest = result.latest;

  const notes = h('div', { class: 'release-notes' });
  for (const rel of result.changes) {
    const date = rel.publishedAt ? new Date(rel.publishedAt).toLocaleDateString() : '';
    notes.append(h('h3', {}, `v${rel.version}`, h('span', { class: 'muted', style: { fontWeight: 400, fontSize: '12px' } }, date)));
    const body = h('div', { html: markdownToHtml(rel.body || t('update.noNotes')) });
    notes.append(body);
  }
  notes.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-href]');
    if (a) {
      e.preventDefault();
      ctx.api.openExternal(a.dataset.href);
    }
  });

  const download = async () => {
    await ctx.api.openExternal(latest.url);
    close();
  };
  const skip = async () => {
    await ctx.api.skipVersion(latest.version);
    ctx.toast(t('update.skipped', { version: latest.version }));
    close();
  };

  root.append(
    h(
      'div',
      { class: 'modal-backdrop', onClick: (e) => e.target === e.currentTarget && close() },
      h(
        'div',
        { class: 'modal', id: 'update-dialog' },
        h(
          'div',
          { class: 'modal-head' },
          h('h2', { class: 'row' }, icon('update', 22), t('update.title')),
          h(
            'p',
            { class: 'muted', style: { margin: '8px 0 0' } },
            t('update.versions', { current: result.currentVersion, latest: latest.version })
          )
        ),
        h(
          'div',
          { class: 'modal-body' },
          h('div', { style: { fontWeight: 600, margin: '4px 0 8px' } }, t('update.changes')),
          notes,
          latest.asset ? h('p', { class: 'muted', style: { fontSize: '12.5px' } }, t('update.assetHint', { file: latest.asset.name })) : null
        ),
        h(
          'div',
          { class: 'modal-foot' },
          button(t('update.skip'), skip, { id: 'update-skip' }),
          h('span', { class: 'spacer' }),
          button(t('common.cancel'), close, { id: 'update-cancel' }),
          button(t('update.download'), download, { variant: 'primary', iconName: 'download', id: 'update-download' })
        )
      )
    )
  );
}
