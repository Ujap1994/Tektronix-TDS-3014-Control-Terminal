// Builds the GitHub release text for a version: the matching CHANGELOG section
// followed by a download table. The update notifier inside the app only shows
// the part before the DOWNLOADS_MARKER.
//
// Usage: node scripts/release-notes.mjs 1.0.0 > notes.md

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOWNLOADS_MARKER } from '../src/shared/update-utils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Extracts the "## [version]" section of a Keep-a-Changelog file. */
export function changelogSection(changelog, version) {
  const v = String(version).replace(/^v/, '');
  const lines = String(changelog).split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith(`## [${v}]`));
  if (start < 0) return '';
  let end = lines.findIndex((l, i) => i > start && /^## \[/.test(l));
  if (end < 0) end = lines.length;
  return lines
    .slice(start + 1, end)
    .filter((l) => !/^\[[^\]]+\]:\s*https?:/.test(l))
    .join('\n')
    .trim();
}

export function releaseNotes(changelog, version) {
  const v = String(version).replace(/^v/, '');
  const file = (os, arch, ext, suffix = '') => `TDS3014-Control-Terminal-${v}-${os}-${arch}${suffix}.${ext}`;
  const section = changelogSection(changelog, v) || '_See CHANGELOG.md for details._';
  return `${section}

${DOWNLOADS_MARKER}

---

## Downloads

| System | File | Notes |
| --- | --- | --- |
| Windows 10/11 (64-bit) | \`${file('win', 'x64', 'exe', '-setup')}\` | Installer (recommended) |
| Windows 10/11 (64-bit) | \`${file('win', 'x64', 'exe', '-portable')}\` | Portable, no installation |
| Windows 10/11 (64-bit) | \`${file('win', 'x64', 'zip')}\` | ZIP archive |
| macOS (Apple Silicon) | \`${file('mac', 'arm64', 'dmg')}\` | Disk image |
| macOS (Intel) | \`${file('mac', 'x64', 'dmg')}\` | Disk image |
| Linux (x64) | \`${file('linux', 'x86_64', 'AppImage')}\` | Runs on most distributions |
| Debian / Ubuntu | \`${file('linux', 'amd64', 'deb')}\` | \`sudo apt install ./<file>.deb\` |
| Fedora / openSUSE | \`${file('linux', 'x86_64', 'rpm')}\` | \`sudo dnf install ./<file>.rpm\` |
| Linux (x64) | \`${file('linux', 'x64', 'tar.gz')}\` | Archive |

\`SHA256SUMS.txt\` contains the checksums of all files.
The macOS builds are not notarized: open the app the first time with right-click → *Open*.
See the [installation guide](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/blob/HEAD/docs/01-installation/README.md) for details.
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = process.argv[2] || JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  process.stdout.write(releaseNotes(changelog, version));
}
