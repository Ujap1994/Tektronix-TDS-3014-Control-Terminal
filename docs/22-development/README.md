# 22 – Development

[← Troubleshooting](../21-troubleshooting/README.md) · [Documentation overview](../README.md)

This chapter is for developers who want to understand, change or extend the application.

## Contents

- [Technology](#technology)
- [Getting started](#getting-started)
- [npm scripts](#npm-scripts)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Communication layer](#communication-layer)
- [Adding a new instrument setting](#adding-a-new-instrument-setting)
- [User interface and translations](#user-interface-and-translations)
- [Code quality: lint and tests](#code-quality-lint-and-tests)
- [Documentation screenshots](#documentation-screenshots)
- [Continuous integration](#continuous-integration)
- [Releasing a new version](#releasing-a-new-version)

## Technology

| Part | Technology |
| --- | --- |
| Desktop framework | [Electron](https://www.electronjs.org/) 45 (Chromium + Node.js) |
| Serial port | [serialport](https://serialport.io/) 13 (N-API prebuilds for Windows, macOS, Linux) |
| User interface | plain HTML/CSS/JavaScript (ES modules), no framework, no bundler |
| Tests | Node.js built-in test runner (`node:test`), Playwright (Electron) for end-to-end tests |
| Lint | ESLint 10 (flat config) |
| Packaging | [electron-builder](https://www.electron.build/) |
| CI/CD | GitHub Actions |

## Getting started

```bash
git clone https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal.git
cd Tektronix-TDS-3014-Control-Terminal
npm install
npm run start:sim
```

Requirements: Node.js ≥ 20 (CI uses Node.js 22) and git. No compiler is needed because serialport ships prebuilt
binaries.

## npm scripts

| Script | Description |
| --- | --- |
| `npm start` | start the application |
| `npm run start:sim` | start and connect to the simulator |
| `npm run lint` / `npm run lint:fix` | ESLint check / auto-fix |
| `npm test` | all unit tests (`test/*.test.js`) |
| `npm run test:e2e` | end-to-end smoke test with the real Electron app (Linux without display: `xvfb-run -a npm run test:e2e`) |
| `npm run check` | lint + unit tests |
| `npm run screenshots` | regenerate the documentation screenshots (`docs/screenshots/`) |
| `npm run icons` | regenerate the icons from `build/icon.svg` (needs Playwright + ImageMagick) |
| `npm run pack` | build an unpacked app into `dist/` (quick packaging check) |
| `npm run dist` | build installers for the current operating system |
| `npm run dist:win` / `dist:mac` / `dist:linux` | build installers for one platform |

## Architecture

```mermaid
flowchart LR
  subgraph Renderer["Renderer (sandboxed, UI)"]
    Views["views/*.js<br/>16 pages"] --> Ctx["app context<br/>call(), toast(), i18n"]
  end
  Ctx -- "window.api (preload.cjs)" --> IPC
  subgraph Main["Main process (Node.js)"]
    IPC["ipc.js"] --> CM["ConnectionManager"]
    IPC --> UPD["update-checker.js"]
    IPC --> SET["settings-store.js"]
    CM --> TDS["Tds3014<br/>high-level API"]
    TDS --> SCPI["ScpiClient<br/>queue, lines, blocks, raw"]
    SCPI --> SER["SerialTransport<br/>(serialport)"]
    SCPI --> SIM["SimTransport"] --> SIMU["TdsSimulator"]
  end
  SER -- RS-232 --> Scope[("TDS 3014")]
  UPD -- HTTPS --> GH[("GitHub API")]
```

- The **renderer** never talks to the serial port directly. It calls whitelisted methods of the `Tds3014` class via
  IPC (`window.api.call(method, ...args)`). Every IPC answer has the form `{ ok, result | error }`.
- Security: `contextIsolation`, `sandbox` and a strict Content-Security-Policy are enabled; external links open in the
  system browser; navigation away from the app is blocked.
- The **transport** is exchangeable: the serial port and the simulator offer the same interface (`write`, `data` events,
  `sendBreak`, `updateBaudRate`), so all protocol code is tested against the simulator.

## Project structure

```text
├── .github/workflows/      ci.yml (lint, tests, e2e, packaging) · release.yml (installers + GitHub release)
├── build/                  app icons (svg source, png, ico, Linux sizes)
├── docs/                   documentation chapters + screenshots
├── scripts/                e2e smoke test, screenshot generator, icon generator, release notes
├── src/
│   ├── main/               Electron main process
│   │   ├── main.js             window, menu, start-up
│   │   ├── ipc.js              IPC handlers (instrument, files, clipboard, updates)
│   │   ├── connection.js       ConnectionManager (open/close/auto-detect)
│   │   ├── settings-store.js   persistent settings (settings.json)
│   │   ├── update-checker.js   GitHub release check
│   │   ├── scpi/               ScpiClient + response parsers
│   │   ├── tds/                Tds3014 API + command map
│   │   ├── transport/          SerialTransport, SimTransport
│   │   └── simulator/          TdsSimulator, signals, screen renderer, image encoders, font
│   ├── preload/preload.cjs  the bridge between renderer and main process
│   ├── renderer/           user interface
│   │   ├── app.js              shell: navigation, top bar, dialogs, context
│   │   ├── views/              one module per page
│   │   ├── lib/                DOM helpers, canvas drawing, markdown, export, icons
│   │   ├── components/         update dialog
│   │   └── locales/            de.js, en.js
│   └── shared/             code used by main and renderer (constants, formatting, measurements, update logic)
└── test/                   unit tests
```

## Communication layer

`ScpiClient` (`src/main/scpi/scpi-client.js`) implements the RS-232 protocol details:

- **Serialisation:** `transaction(fn)` runs one transaction at a time. Background polling (dashboard, live view) can
  never interleave with a user command.
- **Lines:** answers end with LF, CR, CR+LF or LF+CR – all are accepted.
- **Binary blocks:** `#<n><length><data>` (IEEE-488.2) with progress callback; the trailing terminator is discarded.
- **Raw data:** hard copies have no framing; the end is detected from the BMP/PNG header or by an idle timeout.
- **Timeouts:** after a timeout, late answers are discarded so that the next query gets the right answer.
- **Abort:** `abortPending()` + RS-232 BREAK cancel hanging transfers.
- **Log:** every sent/received line is emitted as a log event (shown in the SCPI terminal); background traffic is marked
  as *quiet*.

`Tds3014` (`src/main/tds/tds3014.js`) builds the instrument functions on top: generic `readGroup`/`writeGroup` for all
settings, compound queries (up to eight per message) with automatic fallback to single queries, waveform transfer with
scaling, hard copies, setups, events, live frames.

## Adding a new instrument setting

1. Add the field to the right group in [`src/main/tds/command-map.js`](../../src/main/tds/command-map.js):

   ```js
   { key: 'deskew', cmd: 'CH{n}:DESKew', type: 'number' },
   ```

2. The simulator registers every command of the command map automatically – add a factory default value in
   `defaultValue()` of `src/main/simulator/tds-simulator.js` (and a range in `LIMITS` if needed).
3. Show the field in the view, e.g. in `src/renderer/views/vertical.js`:

   ```js
   { key: 'deskew', label: t('vertical.deskew'), type: 'si', unit: 's' },
   ```

4. Add the label to **both** `src/renderer/locales/en.js` and `de.js`.
5. `npm run check` – the tests verify that the group can be read back without errors and that all translation keys exist.

## User interface and translations

- Pages are created by `create(ctx)` functions in `src/renderer/views/` and registered in `views/index.js`.
- `ctx.call(method, ...args)` calls the instrument with busy indicator and error toast; `ctx.callQuiet` is used for polling.
- `groupForm()` (`lib/group-form.js`) builds bound form fields for a command-map group in a few lines.
- Texts are referenced with `t('key')`; enumerations of the instrument with `enumLabel(group, value)`.
- The test `test/i18n.test.js` fails if a key is missing, if German and English differ in keys or placeholders, or if
  an instrument option has no label.

## Code quality: lint and tests

```bash
npm run lint    # ESLint (flat config: eslint.config.js), zero warnings policy
npm test        # 115 unit tests
npm run test:e2e
```

| Test file | Covers |
| --- | --- |
| `format.test.js`, `constants.test.js` | SI formatting/parsing, NR3, keyword matching, value tables |
| `parsers.test.js` | block headers, compound answers, IDN, events, image size detection, byte queue |
| `scpi-client.test.js` | queue, terminators, timeouts, binary blocks, raw transfers, abort, logging |
| `simulator.test.js` | command parser, errors, limits, setups, CURVe?/WFMPre, measurements, trigger, hard copies |
| `tds3014.test.js` | the complete instrument API against the simulator |
| `measure.test.js` | all measurement algorithms |
| `image-encoders.test.js` | PNG (CRC, zlib), BMP 8/1 bit, TIFF, rotation |
| `update.test.js` | version comparison, release filtering, asset selection, update check, release notes |
| `app-modules.test.js` | connection manager, settings store, command map, markdown, CSV/JSON export, Linux port fallback |
| `i18n.test.js` | translation completeness |
| `docs.test.js` | all links, anchors and images in the documentation |

The **end-to-end test** (`scripts/e2e-smoke.mjs`) starts the real Electron app against the simulator, opens every page in
both languages, transfers a screenshot and waveforms, checks the terminal and the update dialog and fails on any
renderer error.

## Documentation screenshots

```bash
xvfb-run -a -s "-screen 0 3000x2000x24" npm run screenshots   # Linux without display
npm run screenshots                                         # Windows/macOS
```

The script starts the app with the simulator and an empty temporary profile, uses demo port names and takes all
images at 2× resolution – so the screenshots never contain personal data such as file paths, user names or serial
numbers.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

1. **Lint & unit tests** on Ubuntu, Windows and macOS,
2. **End-to-end smoke test** on Ubuntu (virtual display),
3. **Packaging check** (`electron-builder --dir`) on all three systems.

## Releasing a new version

Releases are fully automated by `.github/workflows/release.yml`:

1. Update the version: `npm version <x.y.z> --no-git-tag-version` (changes `package.json` and `package-lock.json`).
2. Add a section `## [x.y.z] - YYYY-MM-DD` to `CHANGELOG.md`.
3. Commit and push to the default branch.

The release workflow notices that no release exists for the new version and then

- verifies lint and unit tests,
- builds the installers on Windows (NSIS setup, portable, zip), macOS (dmg + zip for x64 and arm64) and Linux
  (AppImage, deb, rpm, tar.gz),
- creates `SHA256SUMS.txt`,
- creates the tag `vX.Y.Z` and publishes the GitHub release with the CHANGELOG section and a download table
  (`scripts/release-notes.mjs`).

Pushes without a version change do not create a release. Alternatively a release can be triggered by pushing a tag
`vX.Y.Z` (must match `package.json`) or manually via *Actions → Release → Run workflow*.

Running applications then show the [update dialog](../18-settings-and-updates/README.md#update-notifier) with the new
CHANGELOG section.

---

[← Troubleshooting](../21-troubleshooting/README.md) · [Documentation overview](../README.md)
