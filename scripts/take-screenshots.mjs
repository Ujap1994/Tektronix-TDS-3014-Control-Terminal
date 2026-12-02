// Generates the screenshots used in the documentation (docs/screenshots/).
// The app runs against the built-in simulator, so no hardware and no personal
// data (paths, serial numbers, port names) end up in the images.
//
// Usage (Linux without display: xvfb-run -a -s "-screen 0 3000x2000x24" …):
//   node scripts/take-screenshots.mjs

import fs from 'node:fs';
import path from 'node:path';
import { launchApp, waitConnected, openView, ROOT } from './lib/launch.mjs';
import { TdsSimulator } from '../src/main/simulator/tds-simulator.js';
import { renderScreen } from '../src/main/simulator/screen-renderer.js';
import { encodePng8 } from '../src/main/simulator/image-encoders.js';

const OUT = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const DEMO_PORTS = JSON.stringify([
  { path: 'COM3', manufacturer: 'FTDI', vendorId: '0403', productId: '6001', friendlyName: 'USB Serial Port (COM3)' },
  { path: 'COM1', manufacturer: '(Standard port types)', vendorId: '', productId: '', friendlyName: 'Communications Port (COM1)' }
]);

const shot = async (page, name) => {
  // remove notifications so they do not cover the content
  await page.evaluate(() => document.getElementById('toasts').replaceChildren());
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file });
  console.log('  ✓', path.relative(ROOT, file));
};

async function englishTour() {
  const { page, close, errors } = await launchApp({ scale: 2, language: 'en', env: { TDS_DEMO_PORTS: DEMO_PORTS } });
  await waitConnected(page);
  await page.waitForTimeout(800);

  await openView(page, 'connection');
  await shot(page, 'connection-simulator');
  // serial mode (demo port list) – only the form, not connected
  await page.click('#btn-disconnect');
  await page.waitForTimeout(400);
  await page.click('.view.active .segmented button:has-text("Serial port")');
  await page.waitForTimeout(600);
  await shot(page, 'connection-serial');
  await page.click('.view.active .segmented button:has-text("Simulator")');
  await page.click('#btn-connect');
  await waitConnected(page);
  await page.waitForTimeout(600);

  await openView(page, 'dashboard', 2500);
  await shot(page, 'dashboard');

  await openView(page, 'live', 500);
  await page.click('.view.active button:has-text("Switch to 500 points")');
  await page.waitForTimeout(600);
  await page.click('#live-start');
  await page.waitForTimeout(3500);
  await shot(page, 'live-view');
  await page.click('.nav-item[data-view="vertical"]');
  await page.waitForTimeout(1500);
  await shot(page, 'channels');

  await openView(page, 'horizontal', 1200);
  await shot(page, 'horizontal');
  await openView(page, 'trigger', 1800);
  await shot(page, 'trigger');
  await openView(page, 'acquisition', 1800);
  await shot(page, 'acquisition');
  await openView(page, 'display', 1200);
  await page.fill('#message-text', 'Test bench 3 - PSU ripple');
  await page.click('.view.active button:has-text("Show")');
  await page.waitForTimeout(400);
  await shot(page, 'display');

  await openView(page, 'measurements', 2500);
  await shot(page, 'measurements');

  await openView(page, 'cursors', 400);
  await page.evaluate(() => window.__tds.ctx.call('writeGroup', 'cursor', { function: 'VBArs', vbar1: -0.0005, vbar2: 0.0005 }));
  await page.click('.nav-item[data-view="dashboard"]');
  await openView(page, 'cursors', 2200);
  await shot(page, 'cursors');

  await openView(page, 'waveform', 500);
  await page.click('#wave-fetch');
  await page.waitForSelector('table.data tr:nth-child(2)', { timeout: 20000 });
  await page.waitForTimeout(800);
  await shot(page, 'waveform');

  await openView(page, 'screenshot', 500);
  await page.click('#btn-capture');
  await page.waitForSelector('#screenshot-preview img', { timeout: 30000 });
  await page.waitForTimeout(800);
  await shot(page, 'screenshot');

  await openView(page, 'setups', 500);
  await page.click('.view.active button:has-text("Read")');
  await page.waitForTimeout(1200);
  await shot(page, 'setups');

  await openView(page, 'terminal', 300);
  for (const cmd of ['*IDN?', 'HORizontal:MAIn:SCAle?', 'CH1:SCAle 0.5', 'CH1:SCAle?', 'MEASUrement:MEAS1:VALue?', 'FOO:BAR?']) {
    await page.fill('#terminal-input', cmd);
    await page.press('#terminal-input', 'Enter');
    await page.waitForTimeout(cmd === 'FOO:BAR?' ? 5600 : 350);
  }
  await page.fill('#terminal-input', 'ALLEv?');
  await page.press('#terminal-input', 'Enter');
  await page.waitForTimeout(500);
  await page.fill('#terminal-input', 'CH1:SCAle 1');
  await page.press('#terminal-input', 'Enter');
  await page.waitForTimeout(400);
  await page.fill('#terminal-input', '');
  await shot(page, 'terminal');

  await openView(page, 'system', 2000);
  await shot(page, 'system');

  await openView(page, 'settings', 600);
  await shot(page, 'settings');

  // update dialog with example data
  await page.evaluate(() =>
    window.__tds.showUpdateDialog({
      updateAvailable: true,
      show: true,
      currentVersion: '1.0.0',
      latest: {
        version: '1.2.0',
        url: 'https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases',
        asset: { name: 'TDS3014-Control-Terminal-1.2.0-win-x64-setup.exe' }
      },
      changes: [
        {
          version: '1.2.0',
          publishedAt: '2027-03-01T10:00:00Z',
          body: '### New\n- Example: new feature A\n- Example: new feature B\n\n### Fixed\n- Example: bug fix C'
        },
        { version: '1.1.0', publishedAt: '2027-01-15T10:00:00Z', body: '### Improved\n- Example: faster waveform transfer' }
      ]
    })
  );
  await page.waitForTimeout(500);
  await shot(page, 'update-dialog');
  await page.click('#update-cancel');

  // light theme example
  await page.evaluate(() => window.__tds.ctx.applyTheme('light'));
  await openView(page, 'dashboard', 2500);
  await shot(page, 'dashboard-light');
  await page.evaluate(() => window.__tds.ctx.applyTheme('dark'));

  if (errors.length) console.warn('Renderer errors:', errors);
  await close();
}

async function germanTour() {
  const { page, close } = await launchApp({ scale: 2, language: 'de' });
  await waitConnected(page);
  await openView(page, 'dashboard', 2500);
  await shot(page, 'dashboard-de');
  await openView(page, 'live', 500);
  await page.click('.view.active button:has-text("Auf 500 Punkte umschalten")');
  await page.waitForTimeout(600);
  await page.click('#live-start');
  await page.waitForTimeout(3000);
  await shot(page, 'live-view-de');
  await close();
}

function simulatorHardcopy() {
  const sim = new TdsSimulator();
  sim._acquire();
  const png = encodePng8(renderScreen(sim._screenModel(), false));
  fs.writeFileSync(path.join(OUT, 'simulator-hardcopy.png'), png);
  const ink = encodePng8(renderScreen(sim._screenModel(), true));
  fs.writeFileSync(path.join(OUT, 'simulator-hardcopy-inksaver.png'), ink);
  console.log('  ✓ docs/screenshots/simulator-hardcopy*.png');
}

console.log('Taking documentation screenshots …');
simulatorHardcopy();
await englishTour();
await germanTour();
console.log('Done.');
