import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVersion, compareVersions, newerReleases, pickAsset, evaluateUpdate } from '../src/shared/update-utils.js';
import { checkForUpdates } from '../src/main/update-checker.js';

const releases = [
  { tag_name: 'v1.0.0', name: 'v1.0.0', html_url: 'u100', body: 'first', draft: false, prerelease: false, assets: [] },
  { tag_name: 'v1.2.0', name: 'v1.2.0', html_url: 'u120', body: '- B', draft: false, prerelease: false,
    assets: [
      { name: 'TDS3014-Control-Terminal-1.2.0-win-x64-setup.exe', browser_download_url: 'x', size: 1 },
      { name: 'TDS3014-Control-Terminal-1.2.0-win-x64-portable.exe', browser_download_url: 'x', size: 1 },
      { name: 'TDS3014-Control-Terminal-1.2.0-mac-arm64.dmg', browser_download_url: 'x', size: 1 },
      { name: 'TDS3014-Control-Terminal-1.2.0-mac-x64.dmg', browser_download_url: 'x', size: 1 },
      { name: 'TDS3014-Control-Terminal-1.2.0-linux-x86_64.AppImage', browser_download_url: 'x', size: 1 },
      { name: 'TDS3014-Control-Terminal-1.2.0-linux-amd64.deb', browser_download_url: 'x', size: 1 }
    ] },
  { tag_name: 'v1.1.0', name: 'v1.1.0', html_url: 'u110', body: '- A', draft: false, prerelease: false, assets: [] },
  { tag_name: 'v1.3.0-beta.1', name: 'beta', html_url: 'ub', body: '', draft: false, prerelease: true, assets: [] },
  { tag_name: 'v2.0.0', name: 'draft', html_url: 'ud', body: '', draft: true, prerelease: false, assets: [] },
  { tag_name: 'nightly', name: 'nightly', html_url: 'un', body: '', draft: false, prerelease: false, assets: [] }
];

test('parseVersion and compareVersions', () => {
  assert.deepEqual(parseVersion('v1.2.3-beta.1'), { major: 1, minor: 2, patch: 3, pre: 'beta.1' });
  assert.deepEqual(parseVersion('2'), { major: 2, minor: 0, patch: 0, pre: '' });
  assert.equal(parseVersion('nightly'), null);
  assert.ok(compareVersions('1.10.0', '1.9.9') > 0);
  assert.ok(compareVersions('v1.0.0', '1.0.1') < 0);
  assert.equal(compareVersions('1.0.0', 'v1.0.0'), 0);
  assert.ok(compareVersions('1.0.0', '1.0.0-rc.1') > 0);
  assert.ok(compareVersions('1.0.0-rc.2', '1.0.0-rc.10') < 0);
  assert.equal(compareVersions('x', '1.0.0'), 0);
});

test('newerReleases filters drafts, pre-releases and invalid tags and sorts newest first', () => {
  const r = newerReleases(releases, '1.0.0');
  assert.deepEqual(r.map((x) => x.version), ['1.2.0', '1.1.0']);
  assert.equal(r[0].url, 'u120');
  const withPre = newerReleases(releases, '1.0.0', true);
  assert.deepEqual(withPre.map((x) => x.version), ['1.3.0-beta.1', '1.2.0', '1.1.0']);
  assert.deepEqual(newerReleases(null, '1.0.0'), []);
});

test('pickAsset chooses the installer for the platform', () => {
  const assets = newerReleases(releases, '1.0.0')[0].assets;
  assert.match(pickAsset(assets, 'win32', 'x64').name, /setup\.exe$/);
  assert.match(pickAsset(assets, 'darwin', 'arm64').name, /arm64\.dmg$/);
  assert.match(pickAsset(assets, 'darwin', 'x64').name, /x64\.dmg$/);
  assert.match(pickAsset(assets, 'linux', 'x64').name, /AppImage$/);
  assert.equal(pickAsset(assets, 'sunos', 'x64'), null);
  assert.equal(pickAsset([], 'win32', 'x64'), null);
});

test('evaluateUpdate: available, skipped and up-to-date', () => {
  const ctx = { currentVersion: '1.0.0', platform: 'win32', arch: 'x64' };
  const r = evaluateUpdate(releases, ctx);
  assert.equal(r.updateAvailable, true);
  assert.equal(r.show, true);
  assert.equal(r.latest.version, '1.2.0');
  assert.equal(r.changes.length, 2);
  assert.match(r.latest.asset.name, /setup/);

  const skipped = evaluateUpdate(releases, { ...ctx, skippedVersion: '1.2.0' });
  assert.equal(skipped.show, false);
  assert.equal(skipped.skipped, true);
  assert.equal(evaluateUpdate(releases, { ...ctx, skippedVersion: '1.2.0', manual: true }).show, true);
  // a release newer than the skipped one is shown again
  assert.equal(evaluateUpdate(releases, { ...ctx, skippedVersion: '1.1.0' }).show, true);

  assert.equal(evaluateUpdate(releases, { ...ctx, currentVersion: '1.2.0' }).updateAvailable, false);
});

test('checkForUpdates calls the GitHub API and evaluates the answer', async () => {
  const called = [];
  const fetchOk = async (url, opts) => {
    called.push(url);
    assert.ok(opts.headers['User-Agent']);
    const body = url.endsWith('/latest') ? releases[1] : releases;
    return { ok: true, status: 200, json: async () => body };
  };
  const r = await checkForUpdates({ currentVersion: '1.1.0', platform: 'linux', arch: 'x64' }, fetchOk);
  assert.match(called[0], /api\.github\.com\/repos\/.+\/releases\?per_page=30/);
  assert.match(called[1], /\/releases\/latest$/);
  assert.equal(r.latest.version, '1.2.0');
  assert.equal(r.changes.length, 1, 'latest is not added twice');

  const fetchFail = async () => ({ ok: false, status: 403, json: async () => ({}) });
  await assert.rejects(() => checkForUpdates({ currentVersion: '1.0.0' }, fetchFail), /HTTP 403/);
});

test('release bodies are cut at the downloads marker', async () => {
  const { releaseBody, DOWNLOADS_MARKER } = await import('../src/shared/update-utils.js');
  assert.equal(releaseBody(`### Added\n- x\n\n${DOWNLOADS_MARKER}\n\n| table |`), '### Added\n- x');
  assert.equal(releaseBody(null), '');
  const r = newerReleases([{ tag_name: 'v3.0.0', body: `- y\n${DOWNLOADS_MARKER}\nfiles`, assets: [] }], '1.0.0');
  assert.equal(r[0].body, '- y');
});

test('release notes are built from the CHANGELOG', async () => {
  const { changelogSection, releaseNotes } = await import('../scripts/release-notes.mjs');
  const changelog = '# Changelog\n\n## [1.1.0] - 2027-01-01\n\n### Fixed\n- a\n\n## [1.0.0] - 2026-12-02\n\n- first\n\n[1.0.0]: https://example.org\n';
  assert.equal(changelogSection(changelog, 'v1.1.0'), '### Fixed\n- a');
  assert.equal(changelogSection(changelog, '1.0.0'), '- first');
  assert.equal(changelogSection(changelog, '9.9.9'), '');
  const notes = releaseNotes(changelog, '1.1.0');
  assert.match(notes, /^### Fixed\n- a/);
  assert.match(notes, /TDS3014-Control-Terminal-1\.1\.0-win-x64-setup\.exe/);
  assert.match(notes, /<!-- downloads -->/);
});

test('checkForUpdates falls back to /releases/latest when the list is still cached empty', async () => {
  const fetchLagging = async (url) => ({
    ok: true,
    status: 200,
    json: async () => (url.endsWith('/latest') ? releases[1] : [])
  });
  const r = await checkForUpdates({ currentVersion: '1.0.0', platform: 'win32', arch: 'x64' }, fetchLagging);
  assert.equal(r.updateAvailable, true);
  assert.equal(r.latest.version, '1.2.0');

  const noReleases = async (url) => (url.endsWith('/latest')
    ? { ok: false, status: 404, json: async () => ({}) }
    : { ok: true, status: 200, json: async () => [] });
  assert.equal((await checkForUpdates({ currentVersion: '1.0.0' }, noReleases)).updateAvailable, false);
});
