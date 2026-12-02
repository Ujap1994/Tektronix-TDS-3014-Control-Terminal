// Checks GitHub Releases for a newer version of the application.
// Only anonymous GET requests to the public GitHub API are made;
// no personal data is transmitted.

import { evaluateUpdate } from '../shared/update-utils.js';

export const REPO = 'Ujap1994/Tektronix-TDS-3014-Control-Terminal';
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
const API_LIST_URL = `https://api.github.com/repos/${REPO}/releases?per_page=30`;
const API_LATEST_URL = `https://api.github.com/repos/${REPO}/releases/latest`;

const HEADERS = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'TDS3014-Control-Terminal-Update-Check'
};

async function getJson(fetchImpl, url, { allowNotFound = false } = {}) {
  const res = await fetchImpl(url, { headers: HEADERS });
  if (allowNotFound && res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub API answered with HTTP ${res.status}`);
  return res.json();
}

/**
 * @param {object} ctx { currentVersion, skippedVersion, platform, arch, manual }
 * @param {Function} fetchImpl fetch-compatible function (Electron's net.fetch in the app)
 */
export async function checkForUpdates(ctx, fetchImpl = globalThis.fetch) {
  const list = await getJson(fetchImpl, API_LIST_URL);
  const releases = Array.isArray(list) ? [...list] : [];
  // The list endpoint is cached by GitHub and can lag behind for a few minutes
  // after a release is published – "latest" is always up to date.
  const latest = await getJson(fetchImpl, API_LATEST_URL, { allowNotFound: true }).catch(() => null);
  if (latest && latest.tag_name && !releases.some((r) => r.tag_name === latest.tag_name)) releases.push(latest);
  return evaluateUpdate(releases, ctx);
}
