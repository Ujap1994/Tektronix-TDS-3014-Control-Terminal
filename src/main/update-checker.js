// Checks GitHub Releases for a newer version of the application.
// Only a single anonymous GET request to the public GitHub API is made;
// no personal data is transmitted.

import { evaluateUpdate } from '../shared/update-utils.js';

export const REPO = 'Ujap1994/Tektronix-TDS-3014-Control-Terminal';
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
const API_URL = `https://api.github.com/repos/${REPO}/releases?per_page=30`;

/**
 * @param {object} ctx { currentVersion, skippedVersion, platform, arch, manual }
 * @param {Function} fetchImpl fetch-compatible function (Electron's net.fetch in the app)
 */
export async function checkForUpdates(ctx, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl(API_URL, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'TDS3014-Control-Terminal-Update-Check'
    }
  });
  if (!res.ok) throw new Error(`GitHub API answered with HTTP ${res.status}`);
  const releases = await res.json();
  return evaluateUpdate(releases, ctx);
}
