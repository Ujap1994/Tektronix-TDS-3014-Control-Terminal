// Renders build/icon.svg into all icon files needed by electron-builder and the app.
// Requires Playwright (Chromium) for rendering and ImageMagick ("convert") for the .ico file.
// Usage: node scripts/make-icon.mjs

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(root, 'build', 'icon.svg'), 'utf8');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('playwright-core'));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
const png = await page.locator('svg').screenshot({ omitBackground: true });
await browser.close();

const out = path.join(root, 'build', 'icon.png');
fs.writeFileSync(out, png);
fs.mkdirSync(path.join(root, 'build', 'icons'), { recursive: true });
for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
  execFileSync('convert', [out, '-resize', `${size}x${size}`, path.join(root, 'build', 'icons', `${size}x${size}.png`)]);
}
execFileSync('convert', [out, '-resize', '256x256', path.join(root, 'src', 'renderer', 'assets', 'icon.png')]);
execFileSync('convert', [out, '-define', 'icon:auto-resize=256,128,64,48,32,24,16', path.join(root, 'build', 'icon.ico')]);
console.log('Icons written to build/ and src/renderer/assets/');
