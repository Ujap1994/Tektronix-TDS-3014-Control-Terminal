// Pure helpers for the update notifier (version comparison, release filtering).

/** Everything after this marker in a release body (the download table) is not shown in the app. */
export const DOWNLOADS_MARKER = '<!-- downloads -->';

/** Returns the changelog part of a release body. */
export function releaseBody(body) {
  return String(body || '').split(DOWNLOADS_MARKER)[0].trim();
}

/**
 * Parses "v1.2.3", "1.2.3-beta.1" into comparable parts.
 * @returns {{major:number, minor:number, patch:number, pre:string}|null}
 */
export function parseVersion(text) {
  const m = String(text || '').trim().match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/);
  if (!m) return null;
  return { major: +m[1], minor: +(m[2] || 0), patch: +(m[3] || 0), pre: m[4] || '' };
}

/**
 * Compares two version strings.
 * @returns {number} >0 if a is newer, <0 if b is newer, 0 if equal
 */
export function compareVersions(a, b) {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (!va || !vb) return 0;
  for (const k of ['major', 'minor', 'patch']) {
    if (va[k] !== vb[k]) return va[k] - vb[k];
  }
  // A release without pre-release suffix is newer than one with suffix.
  if (va.pre === vb.pre) return 0;
  if (!va.pre) return 1;
  if (!vb.pre) return -1;
  return va.pre.localeCompare(vb.pre, 'en', { numeric: true });
}

/**
 * Selects all published releases that are newer than the current version,
 * newest first.
 * @param {object[]} releases GitHub API release objects
 * @param {string} currentVersion
 * @param {boolean} includePrereleases
 */
export function newerReleases(releases, currentVersion, includePrereleases = false) {
  return (Array.isArray(releases) ? releases : [])
    .filter((r) => r && !r.draft && (includePrereleases || !r.prerelease))
    .filter((r) => parseVersion(r.tag_name) && compareVersions(r.tag_name, currentVersion) > 0)
    .sort((a, b) => compareVersions(b.tag_name, a.tag_name))
    .map((r) => ({
      version: String(r.tag_name).replace(/^v/, ''),
      tag: r.tag_name,
      name: r.name || r.tag_name,
      url: r.html_url,
      publishedAt: r.published_at,
      body: releaseBody(r.body),
      assets: (r.assets || []).map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size }))
    }));
}

/**
 * Picks the installer asset that fits the running platform (for display only;
 * the download button opens the release page).
 */
export function pickAsset(assets, platform, arch) {
  const list = assets || [];
  const by = (re) => list.find((a) => re.test(a.name));
  if (platform === 'win32') return by(/setup.*\.exe$/i) || by(/\.exe$/i) || null;
  if (platform === 'darwin') {
    return by(new RegExp(`${arch === 'arm64' ? 'arm64' : 'x64'}.*\\.dmg$`, 'i')) || by(/\.dmg$/i) || null;
  }
  if (platform === 'linux') return by(/\.AppImage$/i) || by(/\.deb$/i) || null;
  return null;
}

/**
 * Builds the result object for the renderer.
 * @param {object[]} releases GitHub API response
 * @param {object} ctx { currentVersion, skippedVersion, platform, arch, manual }
 */
export function evaluateUpdate(releases, { currentVersion, skippedVersion = '', platform, arch, manual = false }) {
  const newer = newerReleases(releases, currentVersion);
  if (!newer.length) return { updateAvailable: false, currentVersion };
  const latest = newer[0];
  const skipped = Boolean(skippedVersion) && compareVersions(latest.version, skippedVersion) === 0;
  return {
    updateAvailable: true,
    show: manual || !skipped,
    skipped,
    currentVersion,
    latest: { ...latest, asset: pickAsset(latest.assets, platform, arch) },
    changes: newer.map(({ version, name, url, publishedAt, body }) => ({ version, name, url, publishedAt, body }))
  };
}
