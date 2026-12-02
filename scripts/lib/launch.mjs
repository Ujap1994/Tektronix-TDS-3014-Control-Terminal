// Shared helper: launches the Electron app with Playwright for screenshots and e2e tests.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function loadElectronLauncher() {
  try {
    return require('playwright-core')._electron;
  } catch {
    return require('playwright')._electron;
  }
}

/**
 * Starts the app with an isolated, empty profile.
 * @param {object} opts { simulator, scale, language, env }
 */
export async function launchApp({ simulator = true, scale = 1, language = 'en', env = {}, theme = 'dark' } = {}) {
  const electron = loadElectronLauncher();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tds3014-profile-'));
  fs.writeFileSync(
    path.join(profile, 'settings.json'),
    JSON.stringify({ language, theme, updates: { autoCheck: false }, connection: { mode: simulator ? 'simulator' : 'serial' } })
  );
  const args = [ROOT, '--screenshot-mode', '--no-update-check', `--user-data-dir=${profile}`];
  if (simulator) args.push('--simulator');
  if (scale !== 1) args.push(`--force-device-scale-factor=${scale}`);
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await electron.launch({
    args,
    cwd: ROOT,
    env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1', ...env }
  });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.waitForSelector('.nav-item');
  return {
    app,
    page,
    errors,
    profile,
    async close() {
      await app.close();
      fs.rmSync(profile, { recursive: true, force: true });
    }
  };
}

/** Waits until the simulator connection is established. */
export async function waitConnected(page, timeout = 15000) {
  await page.waitForSelector('#conn-pill.on', { timeout });
}

export async function openView(page, id, settle = 900) {
  await page.click(`.nav-item[data-view="${id}"]`);
  await page.waitForTimeout(settle);
}
