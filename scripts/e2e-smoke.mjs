// End-to-end smoke test: starts the real Electron app against the simulator,
// visits every view in both languages, transfers a screenshot and waveforms
// and fails on any renderer error.
//
// Usage (Linux without display: xvfb-run -a node scripts/e2e-smoke.mjs)

import assert from 'node:assert/strict';
import { launchApp, waitConnected, openView } from './lib/launch.mjs';
import { VIEWS } from '../src/renderer/views/index.js';

const step = (msg) => console.log(`• ${msg}`);

async function run() {
  const { page, close, errors } = await launchApp({ language: 'en' });
  try {
    step('waiting for the simulator connection');
    await waitConnected(page);
    assert.match(await page.textContent('#conn-pill'), /TDS 3014/);

    for (const id of Object.keys(VIEWS)) {
      step(`view ${id}`);
      await openView(page, id, 600);
      assert.equal(await page.getAttribute('.view.active', 'data-view'), id);
    }

    step('waveform transfer');
    await openView(page, 'waveform', 300);
    await page.click('#wave-fetch');
    await page.waitForSelector('.view.active table.data tr:nth-child(2)', { timeout: 20000 });

    step('screenshot transfer');
    await openView(page, 'screenshot', 300);
    await page.click('#btn-capture');
    await page.waitForSelector('#screenshot-preview img', { timeout: 30000 });

    step('terminal query');
    await openView(page, 'terminal', 300);
    await page.fill('#terminal-input', '*IDN?');
    await page.press('#terminal-input', 'Enter');
    await page.waitForFunction(() => document.querySelector('#terminal-log').textContent.includes('TEKTRONIX'));

    step('live view');
    await openView(page, 'live', 300);
    await page.click('#live-start');
    await page.waitForTimeout(1500);
    await openView(page, 'dashboard', 300);

    step('update dialog buttons');
    await page.evaluate(() =>
      window.__tds.showUpdateDialog({
        updateAvailable: true,
        currentVersion: '1.0.0',
        latest: { version: '9.9.9', url: 'https://example.org' },
        changes: [{ version: '9.9.9', body: '- test' }]
      })
    );
    await page.waitForSelector('#update-dialog');
    await page.click('#update-cancel');
    assert.equal(await page.$('#update-dialog'), null);

    step('switch language to German');
    await page.evaluate(() => window.__tds.switchLanguage('de'));
    await page.waitForTimeout(500);
    assert.equal(await page.textContent('.nav-item[data-view="connection"] span'), 'Verbindung');
    for (const id of Object.keys(VIEWS)) {
      await openView(page, id, 250);
    }

    assert.deepEqual(errors, [], 'no renderer errors');
    console.log('\nE2E smoke test passed.');
  } finally {
    await close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
